-- m328 (8 Dec 2026, founder): admin gets (1) a per-visitor list with SOURCE + COUNTRY, (2) a member's face-check photos, (3) a member's chat history.
-- NOT APPLIED to live (branch admin-8dec). READ-ONLY: nothing here changes member data. Undo: m328_admin_visitors_faces_chats_UNDO.sql.
-- Why the visitor source/country was missing: kr8_gt_visits() already knew each visitor's country/source, but kr8_admin_growth_track only
-- sent the totals (top-10 countries, source keys), never one row per visitor, and the Visitors sheet drew only totals.
-- Admin check = the one every kr8_admin_* uses: kr8_is_admin(). Every view of a member's chats / face photos is written to kr8_admin_view_log.
begin;

create table if not exists public.kr8_admin_view_log (
  id bigint generated always as identity primary key,
  admin uuid not null, member uuid not null, what text not null, at timestamptz not null default now());
alter table public.kr8_admin_view_log enable row level security;           -- no policy at all: only SECURITY DEFINER code (and service role) can touch it
revoke all on public.kr8_admin_view_log from public, anon, authenticated;
create index if not exists kr8_admin_view_log_member_idx on public.kr8_admin_view_log (member, at desc);

-- 1 · visitors, one row per new visitor (same population as the Growth tab: real, new, not members, not test, robots dropped)
create or replace function public.kr8_admin_visitors(p_view text default 'today') returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  v text := case when lower(coalesce(p_view, '')) in ('7d', 'prev7') then lower(p_view) else 'today' end;
  today date := (now() at time zone 'Asia/Bangkok')::date;
  t0 timestamptz := today::timestamp at time zone 'Asia/Bangkok';
  t_from timestamptz; t_to timestamptz; r jsonb;
begin
  if auth.uid() is null then raise exception 'unauthenticated'; end if;
  if not public.kr8_is_admin() then raise exception 'KR8_ADMIN_ONLY'; end if;
  if v = 'today' then t_from := t0; t_to := now();
  elsif v = '7d' then t_from := t0 - interval '6 days'; t_to := now();
  else t_from := t0 - interval '13 days'; t_to := t0 - interval '6 days'; end if;
  select jsonb_build_object('view', v, 'visitors', coalesce(jsonb_agg(jsonb_build_object(
      'sid', x.sid, 'at', x.at, 'country', x.country, 'pages', x.pages, 'ref', f.ref, 'path', f.path, 'referrer', f.referrer) order by x.at desc), '[]'::jsonb))
    into r
    from (select * from public.kr8_gt_visits(t_from, t_to) g where not g.robot order by g.at desc limit 500) x
    left join lateral (select l.ref, l.path, left(l.referrer, 200) referrer from public.link_visits l
                        where l.session_id = x.sid and not coalesce(l.is_test, false) order by l.created_at, l.id limit 1) f on true;
  return r;
end $$;

-- 2 · face-check photos of one member (paths only; the page signs them for 2 minutes, bucket kr8-verify is admin-read only)
create or replace function public.kr8_admin_member_faces(p_user uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'unauthenticated'; end if;
  if not public.kr8_is_admin() then raise exception 'KR8_ADMIN_ONLY'; end if;
  if p_user is null then raise exception 'KR8_NO_PERSON'; end if;
  insert into public.kr8_admin_view_log (admin, member, what) values (auth.uid(), p_user, 'face_photos');
  return coalesce((select jsonb_agg(jsonb_build_object('id', v.id, 'status', v.status, 'at', v.created_at, 'reason', v.reject_reason, 'selfie_path', v.selfie_path)
                   order by v.created_at desc)
                     from (select * from public.kr8_verifications where user_id = p_user and selfie_path is not null and selfie_deleted_at is null
                            order by created_at desc limit 6) v), '[]'::jsonb);
end $$;

-- 3a · a member's chat threads
create or replace function public.kr8_admin_member_chats(p_user uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'unauthenticated'; end if;
  if not public.kr8_is_admin() then raise exception 'KR8_ADMIN_ONLY'; end if;
  if p_user is null then raise exception 'KR8_NO_PERSON'; end if;
  insert into public.kr8_admin_view_log (admin, member, what) values (auth.uid(), p_user, 'chat_list');
  return coalesce((select jsonb_agg(jsonb_build_object(
      'thread', t.id, 'other', o.uid, 'name', coalesce(m.first_name, 'Member'), 'no', m.member_no, 'photo', m.photo,
      'kind', case when public.kr8_is_team(o.uid) then 'help' when t.twin_day is not null then 'twin' when t.secret then 'secret'
                   when t.reel_post is not null then 'reel' else 'chat' end,
      'last_at', coalesce(t.last_at, t.created_at), 'n', (select count(*) from public.kr8_messages x where x.thread_id = t.id),
      'last', (select left(x.body, 80) from public.kr8_messages x where x.thread_id = t.id order by x.id desc limit 1)) order by coalesce(t.last_at, t.created_at) desc)
    from public.kr8_threads t
    cross join lateral (select case when t.user_a = p_user then t.user_b else t.user_a end uid) o
    left join public.kr8_members m on m.user_id = o.uid
    where p_user in (t.user_a, t.user_b)), '[]'::jsonb);
end $$;

-- 3b · one thread, all messages in order, with the cached English where there is one (the page fills the rest through kr8-admin-translate)
create or replace function public.kr8_admin_chat_thread(p_user uuid, p_thread uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'unauthenticated'; end if;
  if not public.kr8_is_admin() then raise exception 'KR8_ADMIN_ONLY'; end if;
  if not exists (select 1 from public.kr8_threads t where t.id = p_thread and p_user in (t.user_a, t.user_b)) then raise exception 'KR8_NOT_IN_THREAD'; end if;
  insert into public.kr8_admin_view_log (admin, member, what) values (auth.uid(), p_user, 'chat_thread:' || p_thread);
  return coalesce((select jsonb_agg(jsonb_build_object(
      'id', x.id, 'at', x.created_at, 'from_member', x.sender = p_user, 'sender', coalesce(m.first_name, 'Member'), 'body', x.body,
      'en', (select tr.body from public.kr8_message_translations tr where tr.message_id = x.id and tr.target = 'en' limit 1)) order by x.id)
    from (select * from public.kr8_messages where thread_id = p_thread order by id desc limit 500) x
    left join public.kr8_members m on m.user_id = x.sender), '[]'::jsonb);
end $$;

revoke execute on function public.kr8_admin_visitors(text), public.kr8_admin_member_faces(uuid), public.kr8_admin_member_chats(uuid), public.kr8_admin_chat_thread(uuid, uuid) from public, anon;
grant execute on function public.kr8_admin_visitors(text), public.kr8_admin_member_faces(uuid), public.kr8_admin_member_chats(uuid), public.kr8_admin_chat_thread(uuid, uuid) to authenticated;
commit;
