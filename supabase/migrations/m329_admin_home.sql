-- m329 (8 Dec 2026, founder): ADMIN HOME. One read-only call for the first screen (visitors, new members, activity, Rings, face checks),
-- a People list with face-check + chat numbers, and a chat summary for the member page. NOT APPLIED to live (branch admin2-8dec).
-- READ ONLY: nothing here changes data except one row in kr8_admin_view_log per chat-summary open (the log table comes from m328).
-- Populations match the Numbers / Growth tabs: real members only (not ghost, team, test); visitors from kr8_gt_visits (no test traffic, no members, no robots).
-- Active member = opened the app that day (kr8_sessions row or kr8_task_days row). Day = Bangkok day. Undo: m329_admin_home_UNDO.sql.
begin;

create or replace function public.kr8_admin_home(p_days integer default 7) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  d int := case when coalesce(p_days, 7) >= 30 then 30 when coalesce(p_days, 7) >= 7 then 7 else 1 end;
  today date := public.kr8_bkk_day();
  t0 timestamptz; step interval; n int; r jsonb;
begin
  if auth.uid() is null then raise exception 'unauthenticated'; end if;
  if public.kr8_is_admin() is distinct from true then raise exception 'KR8_ADMIN_ONLY'; end if;
  t0 := ((today - (d - 1))::timestamp at time zone 'Asia/Bangkok');
  if d = 1 then step := interval '1 hour'; n := 24; else step := interval '1 day'; n := d; end if;
  with b as materialized (select i, t0 + i * step s, t0 + (i + 1) * step e from generate_series(0, n - 1) i),
  m as materialized (
    select x.user_id, x.member_no, x.first_name, x.photo, x.created_at, x.verified, x.ref_code, x.src_code,
           case when coalesce(x.ghost, false) then 'ghost' when public.kr8_is_team(x.user_id) then 'team' when public.kr8_is_test_member(x.user_id) then 'test' else 'real' end k
      from public.kr8_members x),
  rm as materialized (select * from m where k = 'real'),
  vis as materialized (select g.sid, g.at, g.country, g.pages from public.kr8_gt_visits(t0, now()) g where not g.robot),
  vrows as materialized (
    select v.sid, v.at, v.country, v.pages, f.ref, left(f.referrer, 200) referrer, f.path
      from (select * from vis order by at desc limit 1500) v
      left join lateral (select l.ref, l.path, l.referrer from public.link_visits l where l.session_id = v.sid and not coalesce(l.is_test, false) order by l.created_at, l.id limit 1) f on true),
  act as materialized (
    select s.user_id uid, s.started_at at from public.kr8_sessions s where s.started_at >= t0 and s.user_id in (select user_id from rm)
    union all select td.member_id, td.opened_at from public.kr8_task_days td where td.opened_at >= t0 and td.member_id in (select user_id from rm)),
  led as materialized (select l.member_id, l.delta, l.reason from public.kr8_rings_ledger l where l.created_at >= t0 and l.delta > 0 and l.member_id in (select user_id from rm)),
  newm as materialized (select * from rm where created_at >= t0),
  fv as materialized (
    select distinct on (v.user_id) v.user_id, v.status, v.created_at, v.live_check from public.kr8_verifications v order by v.user_id, v.created_at desc)
  select jsonb_build_object(
    'days', d, 'since', t0, 'at', now(), 'unit', case when d = 1 then 'hour' else 'day' end,
    'visitors', jsonb_build_object(
        'total', (select count(*) from vis), 'truncated', (select count(*) from vis) > 1500,
        'daily', (select jsonb_agg(jsonb_build_object('t', b.s, 'n', (select count(*) from vis where vis.at >= b.s and vis.at < b.e)) order by b.i) from b),
        'rows', coalesce((select jsonb_agg(jsonb_build_object('sid', sid, 'at', at, 'country', country, 'pages', pages, 'ref', ref, 'path', path, 'referrer', referrer) order by at desc) from vrows), '[]'::jsonb)),
    'members', jsonb_build_object(
        'new', (select count(*) from newm), 'total', (select count(*) from rm),
        'prev', (select count(*) from rm where created_at >= t0 - d * interval '1 day' and created_at < t0),
        'daily', (select jsonb_agg(jsonb_build_object('t', b.s, 'n', (select count(*) from newm where newm.created_at >= b.s and newm.created_at < b.e)) order by b.i) from b),
        'latest', coalesce((select jsonb_agg(jsonb_build_object('user_id', q.user_id, 'no', q.member_no, 'name', q.first_name, 'photo', q.photo, 'joined_at', q.created_at,
              'verified', coalesce(q.verified, false), 'face', fv.status, 'code', coalesce(nullif(lower(btrim(q.ref_code)), ''), nullif(lower(btrim(q.src_code)), ''))) order by q.created_at desc)
            from (select * from rm order by created_at desc limit 8) q left join fv on fv.user_id = q.user_id), '[]'::jsonb)),
    'activity', jsonb_build_object(
        'active', (select count(distinct uid) from act),
        'active_today', (select count(distinct uid) from act where at >= (today::timestamp at time zone 'Asia/Bangkok')),
        'active_7d', (select count(distinct uid) from (select s.user_id uid from public.kr8_sessions s where s.started_at >= ((today - 6)::timestamp at time zone 'Asia/Bangkok') and s.user_id in (select user_id from rm)
                         union select td.member_id from public.kr8_task_days td where td.opened_at >= ((today - 6)::timestamp at time zone 'Asia/Bangkok') and td.member_id in (select user_id from rm)) z),
        'active_30d', (select count(distinct uid) from (select s.user_id uid from public.kr8_sessions s where s.started_at >= ((today - 29)::timestamp at time zone 'Asia/Bangkok') and s.user_id in (select user_id from rm)
                         union select td.member_id from public.kr8_task_days td where td.opened_at >= ((today - 29)::timestamp at time zone 'Asia/Bangkok') and td.member_id in (select user_id from rm)) z),
        'daily', (select jsonb_agg(jsonb_build_object('t', b.s, 'n', (select count(distinct uid) from act where act.at >= b.s and act.at < b.e)) order by b.i) from b),
        'posts', (select count(*) from public.kr8_posts p where p.created_at >= t0 and p.member_deleted_at is null and p.kind in ('reel', 'photo', 'soi') and p.author in (select user_id from rm)),
        'votes', (select count(*) from public.kr8_task_vote_picks p where p.at >= t0 and p.member_id in (select user_id from rm)),
        'answers', (select count(*) from public.kr8_ask_answers a where a.created_at >= t0 and a.author in (select user_id from rm)),
        'chats', (select count(*) from public.kr8_messages x where x.created_at >= t0 and x.sender in (select user_id from rm))),
    'rings', jsonb_build_object(
        'total', coalesce((select sum(delta) from led), 0), 'earners', (select count(distinct member_id) from led),
        'by_reason', coalesce((select jsonb_agg(jsonb_build_object('reason', reason, 'rings', s, 'n', c) order by s desc) from (select reason, sum(delta) s, count(*) c from led group by reason) z), '[]'::jsonb),
        'top', coalesce((select jsonb_agg(jsonb_build_object('user_id', z.member_id, 'no', mm.member_no, 'name', mm.first_name, 'rings', z.s) order by z.s desc)
            from (select member_id, sum(delta) s from led group by member_id order by 2 desc limit 5) z join m mm on mm.user_id = z.member_id), '[]'::jsonb)),
    'faces', jsonb_build_object(
        'pending', (select count(*) from public.kr8_verifications v where v.status = 'pending' and v.user_id in (select user_id from rm)),
        'passed', (select count(*) from public.kr8_verifications v where v.status = 'approved' and v.created_at >= t0 and v.user_id in (select user_id from rm)),
        'refused', (select count(*) from public.kr8_verifications v where v.status = 'rejected' and v.created_at >= t0 and v.user_id in (select user_id from rm)),
        'cards', coalesce((select jsonb_agg(c order by (c ->> 'at') desc) from (
            select jsonb_build_object('id', v.id, 'user_id', v.user_id, 'no', mm.member_no, 'name', mm.first_name, 'status', v.status, 'at', v.created_at,
                   'selfie_path', case when v.selfie_deleted_at is null then v.selfie_path end, 'profile_photo', mm.photo, 'live', v.live_check,
                   'kind', 'pending', 'other_user', null, 'other_no', null, 'other_name', null, 'other_photo', null, 'sim', null, 'reason', v.reject_reason) c
              from public.kr8_verifications v join rm mm on mm.user_id = v.user_id where v.status = 'pending'
            union all
            select jsonb_build_object('id', dr.verification_id, 'user_id', dr.user_id, 'no', mm.member_no, 'name', mm.first_name, 'status', 'rejected', 'at', dr.created_at,
                   'selfie_path', dr.selfie_path, 'profile_photo', mm.photo, 'live', null, 'kind', 'same_face',
                   'other_user', dr.other_user, 'other_no', dr.other_no, 'other_name', dr.other_name, 'other_photo', (select o.photo from public.kr8_members o where o.user_id = dr.other_user), 'sim', dr.sim, 'reason', null)
              from public.kr8_dup_refusals dr join rm mm on mm.user_id = dr.user_id where dr.created_at >= now() - interval '7 days' and dr.selfie_path is not null
            order by 1 desc limit 8) z), '[]'::jsonb))
  ) into r;
  return r;
end $$;

-- People list with a photo, face-check state and chat numbers (same filters and search as kr8_admin_members_list)
create or replace function public.kr8_admin_people(p_q text default null, p_limit integer default 20, p_offset integer default 0, p_kind text default null) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare q text := nullif(btrim(coalesce(p_q, '')), ''); lim int := greatest(1, least(coalesce(p_limit, 20), 40)); r jsonb;
begin
  if auth.uid() is null then raise exception 'unauthenticated'; end if;
  if public.kr8_is_admin() is distinct from true then raise exception 'KR8_ADMIN_ONLY'; end if;
  with m as materialized (
    select x.user_id, x.member_no, x.first_name, x.photo, x.created_at, x.last_active_at, coalesce(x.verified, false) verified, x.who, x.area, x.ig_handle, x.ref_code,
           case when coalesce(x.ghost, false) then 'ghost' when public.kr8_is_team(x.user_id) then 'team' when public.kr8_is_test_member(x.user_id) then 'test' else 'real' end k,
           public.kr8_is_admin_uid(x.user_id) is_admin
      from public.kr8_members x),
  f as (select * from m where (p_kind is null or p_kind = 'all' or k = p_kind or (p_kind = 'unverified' and k = 'real' and not verified))
          and (q is null or m.first_name ilike '%' || q || '%' or m.member_no::text = ltrim(q, '#') or m.ref_code ilike q or m.ig_handle ilike '%' || q || '%')),
  pg as (select * from f order by created_at desc limit lim offset greatest(coalesce(p_offset, 0), 0))
  select jsonb_build_object(
    'counts', jsonb_build_object('total', (select count(*) from m), 'real', (select count(*) from m where k = 'real'), 'ghost', (select count(*) from m where k = 'ghost'),
       'team', (select count(*) from m where k = 'team'), 'test', (select count(*) from m where k = 'test'), 'unverified', (select count(*) from m where k = 'real' and not verified)),
    'n', (select count(*) from f),
    'rows', coalesce((select jsonb_agg(jsonb_build_object('user_id', s.user_id, 'no', s.member_no, 'name', s.first_name, 'photo', s.photo, 'kind', s.k, 'verified', s.verified, 'admin', s.is_admin,
        'who', s.who, 'area', s.area, 'joined_at', s.created_at, 'last_active_at', s.last_active_at,
        'face', (select v.status from public.kr8_verifications v where v.user_id = s.user_id order by v.created_at desc limit 1),
        'chats', (select count(*) from public.kr8_threads t where s.user_id in (t.user_a, t.user_b)),
        'msgs7', (select count(*) from public.kr8_messages x where x.sender = s.user_id and x.created_at >= now() - interval '7 days')) order by s.created_at desc) from pg s), '[]'::jsonb)) into r;
  return r;
end $$;

-- chat numbers for one member (counts and times only, no message text); written to the admin view log
create or replace function public.kr8_admin_member_chat_summary(p_user uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null then raise exception 'unauthenticated'; end if;
  if public.kr8_is_admin() is distinct from true then raise exception 'KR8_ADMIN_ONLY'; end if;
  if p_user is null then raise exception 'KR8_NO_PERSON'; end if;
  insert into public.kr8_admin_view_log (admin, member, what) values (auth.uid(), p_user, 'chat_summary');
  return jsonb_build_object(
    'chats', (select count(*) from public.kr8_threads t where p_user in (t.user_a, t.user_b)),
    'sent_total', (select count(*) from public.kr8_messages x where x.sender = p_user),
    'sent_7d', (select count(*) from public.kr8_messages x where x.sender = p_user and x.created_at >= now() - interval '7 days'),
    'last_at', (select max(x.created_at) from public.kr8_messages x where x.sender = p_user));
end $$;

revoke execute on function public.kr8_admin_home(integer), public.kr8_admin_people(text, integer, integer, text), public.kr8_admin_member_chat_summary(uuid) from public, anon;
grant execute on function public.kr8_admin_home(integer), public.kr8_admin_people(text, integer, integer, text), public.kr8_admin_member_chat_summary(uuid) to authenticated;
commit;
