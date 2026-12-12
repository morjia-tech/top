-- MORJIA 管理ページ用。既存の管理者・閲覧パスワード・公開サイトの内容は変更しません。
-- Supabase SQL Editorで一度実行。繰り返しても公開内容を上書きしません。
begin;
do $$ begin
  if not exists(select 1 from public.portfolio_content where id='main' and owner_id is not null) then
    raise exception 'Existing MORJIA owner not found';
  end if;
end $$;

create table if not exists public.morjia_room_content (
  id text primary key check(id='main'), owner_id uuid not null,
  content jsonb not null check(jsonb_typeof(content)='object'),
  revision bigint not null default 0, updated_at timestamptz not null default now()
);
create table if not exists public.morjia_manager_drafts (
  target text primary key check(target in ('site','room')), owner_id uuid not null,
  content jsonb not null, revision bigint not null default 0,
  base_revision bigint not null, updated_at timestamptz not null default now()
);
create table if not exists public.morjia_manager_history (
  id bigint generated always as identity primary key,
  target text not null check(target in ('site','room')), owner_id uuid not null,
  content jsonb not null, revision bigint not null, saved_at timestamptz not null default now()
);
alter table public.morjia_room_content enable row level security;
alter table public.morjia_manager_drafts enable row level security;
alter table public.morjia_manager_history enable row level security;
revoke all on public.morjia_room_content,public.morjia_manager_drafts,public.morjia_manager_history from public,anon,authenticated;
grant select on public.morjia_room_content to anon,authenticated;
grant select on public.morjia_manager_drafts,public.morjia_manager_history to authenticated;
drop policy if exists morjia_room_read on public.morjia_room_content;
create policy morjia_room_read on public.morjia_room_content for select to anon,authenticated using(true);
drop policy if exists morjia_draft_owner on public.morjia_manager_drafts;
create policy morjia_draft_owner on public.morjia_manager_drafts for select to authenticated using(
  owner_id=(select auth.uid()) and exists(select 1 from public.portfolio_content where id='main' and owner_id=(select auth.uid()))
);
drop policy if exists morjia_history_owner on public.morjia_manager_history;
create policy morjia_history_owner on public.morjia_manager_history for select to authenticated using(
  owner_id=(select auth.uid()) and exists(select 1 from public.portfolio_content where id='main' and owner_id=(select auth.uid()))
);

create or replace function public.morjia_manager_check(p_target text,p_content jsonb)
returns void language plpgsql security definer set search_path='' as $$
begin
  if auth.uid() is null or not exists(select 1 from public.portfolio_content where id='main' and owner_id=auth.uid()) then
    raise exception 'Site owner only' using errcode='42501';
  end if;
  if p_target not in ('site','room') or p_target is null or p_content is null or jsonb_typeof(p_content)<>'object' or octet_length(p_content::text)>12000000 then
    raise exception 'Invalid content' using errcode='22023';
  end if;
  if p_target='site' and (jsonb_typeof(p_content->'site') is distinct from 'object' or jsonb_typeof(p_content->'works') is distinct from 'array' or jsonb_typeof(p_content->'gallery') is distinct from 'array' or jsonb_typeof(p_content->'links') is distinct from 'object') then
    raise exception 'Invalid site content' using errcode='22023';
  end if;
  if p_target='room' and (p_content->>'version' is distinct from '1' or jsonb_typeof(p_content->'objects') is distinct from 'object' or jsonb_typeof(p_content->'games') is distinct from 'array') then
    raise exception 'Invalid room content' using errcode='22023';
  end if;
end $$;

create or replace function public.morjia_manager_save(p_target text,p_content jsonb,p_expected_revision bigint,p_base_revision bigint)
returns jsonb language plpgsql security definer set search_path='' as $$
declare d public.morjia_manager_drafts; current_revision bigint;
begin
  perform public.morjia_manager_check(p_target,p_content);
  perform pg_catalog.pg_advisory_xact_lock(74191,pg_catalog.hashtext(p_target));
  select * into d from public.morjia_manager_drafts where target=p_target for update;
  if found then
    if d.revision is distinct from p_expected_revision then raise exception 'Draft conflict' using errcode='40001'; end if;
    update public.morjia_manager_drafts set content=p_content,revision=revision+1,updated_at=now(),owner_id=auth.uid() where target=p_target returning * into d;
  else
    if p_expected_revision is distinct from -1::bigint then raise exception 'Draft conflict' using errcode='40001'; end if;
    if p_target='site' then select revision into current_revision from public.portfolio_content where id='main';
    else select revision into current_revision from public.morjia_room_content where id='main'; end if;
    if current_revision is null or current_revision is distinct from p_base_revision then raise exception 'Published content changed' using errcode='40001'; end if;
    insert into public.morjia_manager_drafts(target,owner_id,content,base_revision) values(p_target,auth.uid(),p_content,current_revision) returning * into d;
  end if;
  return jsonb_build_object('revision',d.revision,'base_revision',d.base_revision,'updated_at',d.updated_at);
end $$;

create or replace function public.morjia_manager_publish(p_target text,p_expected_revision bigint)
returns jsonb language plpgsql security definer set search_path='' as $$
declare d public.morjia_manager_drafts; old_content jsonb; current_revision bigint;
begin
  perform public.morjia_manager_check(p_target,'{}'::jsonb||case when p_target='site' then '{"site":{},"works":[],"gallery":[],"links":{}}'::jsonb else '{"version":1,"objects":{},"games":[]}'::jsonb end);
  perform pg_catalog.pg_advisory_xact_lock(74191,pg_catalog.hashtext(p_target));
  select * into d from public.morjia_manager_drafts where target=p_target for update;
  if not found or d.revision is distinct from p_expected_revision then raise exception 'Draft conflict' using errcode='40001'; end if;
  perform public.morjia_manager_check(p_target,d.content);
  if p_target='site' then
    select content,revision into old_content,current_revision from public.portfolio_content where id='main' for update;
  else
    select content,revision into old_content,current_revision from public.morjia_room_content where id='main' for update;
  end if;
  if current_revision is null or current_revision is distinct from d.base_revision then raise exception 'Published content changed' using errcode='40001'; end if;
  insert into public.morjia_manager_history(target,owner_id,content,revision) values(p_target,auth.uid(),old_content,current_revision);
  if p_target='site' then update public.portfolio_content set content=d.content,revision=current_revision+1 where id='main';
  else update public.morjia_room_content set content=d.content,revision=current_revision+1,updated_at=now(),owner_id=auth.uid() where id='main'; end if;
  update public.morjia_manager_drafts set base_revision=current_revision+1,revision=revision+1,updated_at=now() where target=p_target returning * into d;
  delete from public.morjia_manager_history where target=p_target and id not in (select id from public.morjia_manager_history where target=p_target order by id desc limit 10);
  return jsonb_build_object('revision',d.revision,'base_revision',d.base_revision,'updated_at',d.updated_at);
end $$;

create or replace function public.morjia_manager_reset(p_target text,p_expected_revision bigint)
returns jsonb language plpgsql security definer set search_path='' as $$
declare d public.morjia_manager_drafts; c jsonb; r bigint;
begin
  perform public.morjia_manager_check(p_target,case when p_target='site' then '{"site":{},"works":[],"gallery":[],"links":{}}'::jsonb else '{"version":1,"objects":{},"games":[]}'::jsonb end);
  perform pg_catalog.pg_advisory_xact_lock(74191,pg_catalog.hashtext(p_target));
  select * into d from public.morjia_manager_drafts where target=p_target for update;
  if (found and d.revision is distinct from p_expected_revision) or (not found and p_expected_revision is distinct from -1::bigint) then raise exception 'Draft conflict' using errcode='40001'; end if;
  if p_target='site' then select content,revision into c,r from public.portfolio_content where id='main';
  else select content,revision into c,r from public.morjia_room_content where id='main'; end if;
  if c is null then raise exception 'Published content missing' using errcode='22023'; end if;
  insert into public.morjia_manager_drafts(target,owner_id,content,base_revision) values(p_target,auth.uid(),c,r)
  on conflict(target) do update set content=excluded.content,owner_id=excluded.owner_id,base_revision=excluded.base_revision,revision=morjia_manager_drafts.revision+1,updated_at=now() returning * into d;
  return jsonb_build_object('content',d.content,'revision',d.revision,'base_revision',d.base_revision,'updated_at',d.updated_at);
end $$;
revoke all on function public.morjia_manager_check(text,jsonb) from public,anon,authenticated;
revoke all on function public.morjia_manager_save(text,jsonb,bigint,bigint),public.morjia_manager_publish(text,bigint),public.morjia_manager_reset(text,bigint) from public,anon;
grant execute on function public.morjia_manager_save(text,jsonb,bigint,bigint),public.morjia_manager_publish(text,bigint),public.morjia_manager_reset(text,bigint) to authenticated;
notify pgrst,'reload schema';

-- 初回のみ、現在公開中の部屋を登録（再実行時は変更しない）。
insert into public.morjia_room_content(id,owner_id,content)
select 'main',owner_id,$morjia_seed${"version":1,"room":{"title":"モルジアのへや","speaker":"MORJIA","welcome":"ここは モルジアの へや。\nきになる ものを しらべてみよう。","idle":"きになる ものを しらべてみよう。","walking":"とことこ…","blocked":"そこへは いけないみたいだ。"},"objects":{"console":{"name":"ゲームき","message":"ゲームきだ！ なにを あそぼう？"},"bookshelf":{"name":"ほんだな","message":"モルジアのことがかいてある…\n\nゲームをするのが　好き　みたい！"},"notebook":{"name":"せいさくノート","message":"アイデアが かきこまれた ノートだ。"},"plant":{"name":"かんようしょくぶつ","message":"すくすく そだっている。 みずやりは ばっちり。"},"window":{"name":"まど","message":"まどの そとを ながめた。 きょうも のんびり いこう。"},"door":{"name":"でぐち","message":"ここは モルジアの へや。 もうすこし ゆっくり していこう。"},"bed":{"name":"ベッド","enter":"ぴょん。 ベッドで ひとやすみ…","sleep":"すやすや…\n床を えらぶと おきるよ。","wake":"よく ねた。 また あるこう。"},"bookshelf2":{"name":"もうひとつの ほんだな","message":"モルジアのことがかいてある…\n\nゲームをつくるのに　ハマってる　みたい！"},"window2":{"name":"まんなかの まど","message":"やわらかい ひかりが はいってくる。"},"window3":{"name":"みぎの まど","message":"きょうは いい てんき。"},"tv1":{"name":"リビングの テレビ","message":"テレビで　えいがを　やってる！\n\nおとこのこが４にん\nせんろのうえを　あるいてる…\n\n…ぼくも　もう　いかなきゃ！"},"stairsUp":{"name":"2かいへの かいだん","message":"2かいへ あがろう。"},"stairsDown":{"name":"1かいへの かいだん","message":"1かいへ おりよう。"},"table":{"name":"テーブル","message":"みんなで かこめる テーブルだ。"},"trinket":{"name":"テーブルの こもの","message":"ちいさな カップが おいてある。"},"chair1":{"name":"ひだりうえの いす","message":"ここで ひとやすみ できそう。"},"chair2":{"name":"みぎうえの いす","message":"テーブルを むいた いすだ。"},"chair3":{"name":"ひだりしたの いす","message":"すわりごこちは よさそうだ。"},"chair4":{"name":"みぎしたの いす","message":"ちいさな いすが ならんでいる。"},"mat":{"name":"いりぐちマット","message":"おかえり。 ゆっくり していこう。"},"computer":{"name":"パソコン","message":"モルジアは　パソコンの\nスイッチ　をいれた！"},"desk":{"name":"つくえ","message":"ひろい つくえで アイデアを かこう。"},"windowUp1":{"name":"2かいの ひだりの まど","message":"まどから そとを ながめた。"},"windowUp2":{"name":"2かいの みぎの まど","message":"そよかぜが きもちいい。"},"tv2":{"name":"へやの テレビ","message":"ゲームきと つながっている。"},"controller":{"name":"コントローラー","message":"ボタンを おすと わくわくする。"},"mother":{"name":"おかあさん","message":"…　そうね\n\nおとこのこは　いつか\nたびに　でるもの　なのよ"},"ps5":{"name":"PS5","message":"モルジアは\nPS5をしてる！\n\n…　…　よし！\n\nそろそろ　でかけよう！"},"ps5Controller":{"name":"PS5の コントローラー","message":"モルジアは\nPS5をしてる！\n\n…　…　よし！\n\nそろそろ　でかけよう！"},"mouse":{"name":"マウス","message":"ちいさな マウスだ。ころころ、かちっ。"}},"pages":{"console":{"title":"","body":""},"bookshelf":{"title":"どの ほんを よもう？","body":"せいさくの はなしと　モルジアの こと。"},"notes":{"title":"せいさくノート","body":"この部屋で大切にしたい、小さな遊び心。"}},"games":[],"articles":[],"notes":[],"settings":{"battle":{"enabled":true,"playerHp":24,"playerDamageMin":5,"playerDamageMax":8,"enemyName":"モルジアスライム","enemyHp":14,"enemyDamageMin":2,"enemyDamageMax":4,"enemyImage":"assets/enemies/morjia-slime-blue-v1.png","background":"assets/backgrounds/mountain-meadow-v2-simple.png","firstDistance":72,"minDistance":150,"maxDistance":220},"portal":{"url":"https://morjia-tech.github.io/top/"},"sound":{"musicFile":"assets/audio/picopico-disco-8bit.mp3","roomMusicFile":"assets/audio/picopico-disco-8bit.mp3","fieldMusicFile":"assets/audio/asayake-8bit.mp3","battleMusicFile":"assets/audio/witch-level-up-8bit.mp3","musicVolume":0.22,"footstepVolume":1.25},"computer":{"stages":[]}}}$morjia_seed$::jsonb from public.portfolio_content where id='main'
on conflict(id) do nothing;
commit;

-- MORJIA 問い合わせフォーム。問い合わせ本文はサイト所有者だけが閲覧できます。
begin;
create schema if not exists morjia_contact_private;
revoke all on schema morjia_contact_private from public,anon,authenticated;
create table if not exists morjia_contact_private.settings(id boolean primary key default true check(id),salt text not null default gen_random_uuid()::text);
insert into morjia_contact_private.settings(id) values(true) on conflict do nothing;
create table if not exists morjia_contact_private.rate(day date not null,token text not null,sent integer not null,last_sent_at timestamptz not null,primary key(day,token));
alter table morjia_contact_private.settings enable row level security;
alter table morjia_contact_private.rate enable row level security;
revoke all on all tables in schema morjia_contact_private from public,anon,authenticated;

create table if not exists public.morjia_contact_messages(
  id uuid primary key, name text not null default '' check(length(name)<=80),
  email text not null check(length(email)<=254),subject text not null default '' check(length(subject)<=120),
  message text not null check(length(message) between 1 and 5000),
  created_at timestamptz not null default now(),read_at timestamptz,archived_at timestamptz
);
create index if not exists morjia_contact_created on public.morjia_contact_messages(created_at desc);
alter table public.morjia_contact_messages enable row level security;
revoke all on public.morjia_contact_messages from public,anon,authenticated;
grant select on public.morjia_contact_messages to authenticated;
drop policy if exists morjia_contact_owner on public.morjia_contact_messages;
create policy morjia_contact_owner on public.morjia_contact_messages for select to authenticated using(
  exists(select 1 from public.portfolio_content where id='main' and owner_id=(select auth.uid()))
);

create or replace function public.morjia_contact_state()
returns boolean language sql stable security definer set search_path='' as $$
  select exists(select 1 from public.portfolio_content where id='main' and coalesce(content#>>'{contact,formEnabled}','true')<>'false')
$$;

create or replace function public.morjia_contact_submit(p_id uuid,p_name text,p_email text,p_subject text,p_message text,p_website text default '')
returns jsonb language plpgsql security definer set search_path='' as $$
declare h jsonb;address text;fingerprint text;daily_count integer;last_sent timestamptz;
begin
  if not public.morjia_contact_state() then raise exception 'Form unavailable' using errcode='P0001'; end if;
  h:=coalesce(nullif(current_setting('request.headers',true),'')::jsonb,'{}'::jsonb);
  if h->>'origin' is distinct from 'https://morjia-tech.github.io' then raise exception 'Origin not allowed' using errcode='42501'; end if;
  if coalesce(p_website,'')<>'' then return '{"ok":true}'::jsonb; end if;
  p_name:=btrim(coalesce(p_name,''));p_email:=btrim(coalesce(p_email,''));p_subject:=btrim(coalesce(p_subject,''));p_message:=btrim(coalesce(p_message,''));
  if p_id is null or length(p_name)>80 or length(p_email)>254 or p_email!~'^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' or length(p_subject)>120 or length(p_message) not between 1 and 5000 then
    raise exception 'Invalid form' using errcode='22023';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(74192,1);
  -- 同じ送信IDの再試行は二重登録しない。問い合わせ内容は返さない。
  if exists(select 1 from public.morjia_contact_messages where id=p_id) then return '{"ok":true}'::jsonb; end if;
  if (select count(*) from public.morjia_contact_messages where created_at>=current_date)>=100 or (select count(*) from public.morjia_contact_messages)>=5000 then
    raise sqlstate 'PT429' using message='Please try later';
  end if;
  address:=coalesce(nullif(btrim(split_part(h->>'x-forwarded-for',',',1)),''),nullif(h->>'cf-connecting-ip',''),'unknown');
  select md5(address||salt||current_date::text) into fingerprint from morjia_contact_private.settings where id=true;
  select sent,last_sent_at into daily_count,last_sent from morjia_contact_private.rate where day=current_date and token=fingerprint;
  if coalesce(daily_count,0)>=10 or last_sent>now()-interval '30 seconds' then raise sqlstate 'PT429' using message='Please try later'; end if;
  insert into public.morjia_contact_messages(id,name,email,subject,message) values(p_id,p_name,p_email,p_subject,p_message);
  insert into morjia_contact_private.rate(day,token,sent,last_sent_at) values(current_date,fingerprint,1,now())
    on conflict(day,token) do update set sent=rate.sent+1,last_sent_at=excluded.last_sent_at;
  -- 送信制限用の短期データだけを整理。問い合わせ本文には触れない。
  delete from morjia_contact_private.rate where day<current_date-1;
  return '{"ok":true}'::jsonb;
end $$;

create or replace function public.morjia_contact_inbox(p_filter text default 'all',p_offset integer default 0)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare items jsonb;total_count integer;unread_count integer;
begin
  if auth.uid() is null or not exists(select 1 from public.portfolio_content where id='main' and owner_id=auth.uid()) then raise exception 'Site owner only' using errcode='42501'; end if;
  if p_filter not in ('all','unread','read','archived') or p_filter is null or p_offset is null or p_offset<0 or p_offset>5000 then raise exception 'Invalid filter' using errcode='22023'; end if;
  select count(*) into unread_count from public.morjia_contact_messages where read_at is null and archived_at is null;
  select count(*) into total_count from public.morjia_contact_messages where
    case when p_filter='archived' then archived_at is not null else archived_at is null and (p_filter='all' or (p_filter='unread' and read_at is null) or (p_filter='read' and read_at is not null)) end;
  select coalesce(jsonb_agg(to_jsonb(t)),'[]'::jsonb) into items from (
    select id,name,email,subject,message,created_at,read_at,archived_at from public.morjia_contact_messages where
      case when p_filter='archived' then archived_at is not null else archived_at is null and (p_filter='all' or (p_filter='unread' and read_at is null) or (p_filter='read' and read_at is not null)) end
      order by created_at desc,id limit 20 offset p_offset
  ) t;
  return jsonb_build_object('items',items,'total',total_count,'unread',unread_count);
end $$;

create or replace function public.morjia_contact_mark(p_id uuid,p_action text)
returns jsonb language plpgsql security definer set search_path='' as $$
begin
  if auth.uid() is null or not exists(select 1 from public.portfolio_content where id='main' and owner_id=auth.uid()) then raise exception 'Site owner only' using errcode='42501'; end if;
  if p_action not in ('read','unread','archive','restore') or p_action is null then raise exception 'Invalid action' using errcode='22023'; end if;
  update public.morjia_contact_messages set
    read_at=case when p_action='read' then now() when p_action='unread' then null else read_at end,
    archived_at=case when p_action='archive' then now() when p_action='restore' then null else archived_at end where id=p_id;
  if not found then raise exception 'Message not found' using errcode='22023'; end if;
  return '{"ok":true}'::jsonb;
end $$;
revoke all on function public.morjia_contact_state(),public.morjia_contact_submit(uuid,text,text,text,text,text),public.morjia_contact_inbox(text,integer),public.morjia_contact_mark(uuid,text) from public,anon,authenticated;
grant execute on function public.morjia_contact_state(),public.morjia_contact_submit(uuid,text,text,text,text,text) to anon,authenticated;
grant execute on function public.morjia_contact_inbox(text,integer),public.morjia_contact_mark(uuid,text) to authenticated;
notify pgrst,'reload schema';
commit;

-- Keep retired private fields out of public content, including legacy editors.
-- Existing administrator authentication, RLS and viewer passwords are unchanged.
begin;
create or replace function public.morjia_clean_public_site_fields()
returns trigger language plpgsql security invoker set search_path='' as $$
begin
  if tg_table_name='morjia_manager_drafts' then
    if new.target<>'site' then return new; end if;
  end if;
  new.content:=new.content-'auth';
  if pg_catalog.jsonb_typeof(new.content->'contact')='object' then
    new.content:=new.content#-'{contact,email}';
  end if;
  return new;
end $$;
revoke all on function public.morjia_clean_public_site_fields() from public,anon,authenticated;
drop trigger if exists morjia_clean_site_fields on public.portfolio_content;
create trigger morjia_clean_site_fields before insert or update of content on public.portfolio_content
for each row execute function public.morjia_clean_public_site_fields();
drop trigger if exists morjia_clean_site_fields on public.morjia_manager_drafts;
create trigger morjia_clean_site_fields before insert or update of content on public.morjia_manager_drafts
for each row execute function public.morjia_clean_public_site_fields();

do $$
declare previous public.portfolio_content; current_revision bigint;
begin
  select * into previous from public.portfolio_content where id='main' for update;
  current_revision:=previous.revision;
  if previous.content?'auth' or (previous.content->'contact')?'email' then
    -- Recovery copy stays in the existing owner-only history, never public.
    insert into public.morjia_manager_history(target,owner_id,content,revision)
      values('site',previous.owner_id,previous.content,previous.revision);
    update public.portfolio_content set content=content,revision=revision+1 where id='main'
      returning revision into current_revision;
  end if;
  update public.morjia_manager_drafts set content=content,revision=revision+1,
    base_revision=case when base_revision=previous.revision then current_revision else base_revision end
    where target='site' and (content?'auth' or (content->'contact')?'email');
end $$;
notify pgrst,'reload schema';
commit;
