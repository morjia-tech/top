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
