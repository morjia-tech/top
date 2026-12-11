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
select 'main',owner_id,$morjia_seed${"version":1,"room":{"title":"モルジアのへや","speaker":"MORJIA","welcome":"ここは モルジアの へや。\nきになる ものを しらべてみよう。","idle":"きになる ものを しらべてみよう。","walking":"とことこ…","blocked":"そこへは いけないみたいだ。"},"objects":{"console":{"name":"ゲームき","message":"ゲームきだ！ なにを あそぼう？"},"bookshelf":{"name":"ほんだな","message":"モルジアのことがかいてある…\n\nゲームをするのが　好き　みたい！"},"notebook":{"name":"せいさくノート","message":"アイデアが かきこまれた ノートだ。"},"plant":{"name":"かんようしょくぶつ","message":"すくすく そだっている。 みずやりは ばっちり。"},"window":{"name":"まど","message":"まどの そとを ながめた。 きょうも のんびり いこう。"},"door":{"name":"でぐち","message":"ここは モルジアの へや。 もうすこし ゆっくり していこう。"},"bed":{"name":"ベッド","enter":"ぴょん。 ベッドで ひとやすみ…","sleep":"すやすや…\n床を えらぶと おきるよ。","wake":"よく ねた。 また あるこう。"},"bookshelf2":{"name":"もうひとつの ほんだな","message":"モルジアのことがかいてある…\n\nゲームをつくるのに　ハマってる　みたい！"},"window2":{"name":"まんなかの まど","message":"やわらかい ひかりが はいってくる。"},"window3":{"name":"みぎの まど","message":"きょうは いい てんき。"},"tv1":{"name":"リビングの テレビ","message":"テレビで　えいがを　やってる！\n\nおとこのこが４にん\nせんろのうえを　あるいてる…\n\n…ぼくも　もう　いかなきゃ！"},"stairsUp":{"name":"2かいへの かいだん","message":"2かいへ あがろう。"},"stairsDown":{"name":"1かいへの かいだん","message":"1かいへ おりよう。"},"table":{"name":"テーブル","message":"みんなで かこめる テーブルだ。"},"trinket":{"name":"テーブルの こもの","message":"ちいさな カップが おいてある。"},"chair1":{"name":"ひだりうえの いす","message":"ここで ひとやすみ できそう。"},"chair2":{"name":"みぎうえの いす","message":"テーブルを むいた いすだ。"},"chair3":{"name":"ひだりしたの いす","message":"すわりごこちは よさそうだ。"},"chair4":{"name":"みぎしたの いす","message":"ちいさな いすが ならんでいる。"},"mat":{"name":"いりぐちマット","message":"おかえり。 ゆっくり していこう。"},"computer":{"name":"パソコン","message":"モルジアは　パソコンの\nスイッチ　をいれた！"},"desk":{"name":"つくえ","message":"ひろい つくえで アイデアを かこう。"},"windowUp1":{"name":"2かいの ひだりの まど","message":"まどから そとを ながめた。"},"windowUp2":{"name":"2かいの みぎの まど","message":"そよかぜが きもちいい。"},"tv2":{"name":"へやの テレビ","message":"ゲームきと つながっている。"},"controller":{"name":"コントローラー","message":"ボタンを おすと わくわくする。"},"mother":{"name":"おかあさん","message":"…　そうね\n\nおとこのこは　いつか\nたびに　でるもの　なのよ"},"ps5":{"name":"PS5","message":"モルジアは\nPS5をしてる！\n\n…　…　よし！\n\nそろそろ　でかけよう！"},"ps5Controller":{"name":"PS5の コントローラー","message":"モルジアは\nPS5をしてる！\n\n…　…　よし！\n\nそろそろ　でかけよう！"},"mouse":{"name":"マウス","message":"ちいさな マウスだ。ころころ、かちっ。"}},"pages":{"console":{"title":"","body":""},"bookshelf":{"title":"どの ほんを よもう？","body":"せいさくの はなしと　モルジアの こと。"},"notes":{"title":"せいさくノート","body":"この部屋で大切にしたい、小さな遊び心。"}},"games":[],"articles":[],"notes":[],"settings":{"battle":{"enabled":true,"playerHp":24,"playerDamageMin":5,"playerDamageMax":8,"enemyName":"モルジアスライム","enemyHp":14,"enemyDamageMin":2,"enemyDamageMax":4,"enemyImage":"assets/enemies/morjia-slime-blue-v1.png","background":"assets/backgrounds/mountain-meadow-v2-simple.png","firstDistance":72,"minDistance":150,"maxDistance":220},"portal":{"url":"https://morjia-tech.github.io/top/"},"sound":{"musicFile":"assets/audio/8bit-game-menu.mp3","musicVolume":0.22,"footstepVolume":1.25},"computer":{"stages":[]}}}$morjia_seed$::jsonb from public.portfolio_content where id='main'
on conflict(id) do nothing;
commit;
