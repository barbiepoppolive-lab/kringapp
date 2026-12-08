-- m333 (8 Dec 2026, founder): ADMIN v4 "Overview". ONE read-only call for what the new Home, Visitors and Members tabs need that kr8_admin_home does not carry:
--   funnel (visitors -> joined -> face check passed -> first post) for today and yesterday, Rings earned per day (7 days),
--   every real member who joined in the last 7 days with WHO INVITED THEM, and the weekly-board prize places with their active-friend count.
-- NOT APPLIED to live (branch admin3-8dec). READ ONLY: changes no data. Same admin gate as every kr8_admin_* function.
-- No photos here on purpose (they are 30 KB each); the Members tab gets photos from kr8_admin_people, Home from kr8_admin_home.
-- Populations match kr8_admin_home: real members only (not ghost, team, test); visitors from kr8_gt_visits (no test traffic, no members, no robots). Day = Bangkok day.
-- (the live database already holds a migration called m333_soi_daily_prompt_pin; this file has a different name, so nothing clashes)
-- Undo: m333_admin3_overview_UNDO.sql.
begin;

create or replace function public.kr8_admin_overview() returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  today date := public.kr8_bkk_day();
  t_t timestamptz := (public.kr8_bkk_day()::timestamp at time zone 'Asia/Bangkok');
  t_y timestamptz; t_7 timestamptz; w0 timestamptz := public.kr8_week_start(now());
  r jsonb;
begin
  if auth.uid() is null then raise exception 'unauthenticated'; end if;
  if public.kr8_is_admin() is distinct from true then raise exception 'KR8_ADMIN_ONLY'; end if;
  t_y := t_t - interval '1 day'; t_7 := t_t - interval '6 days';
  with m as materialized (
    select x.user_id, x.member_no, x.first_name, x.created_at, coalesce(x.verified, false) verified,
           nullif(lower(btrim(coalesce(x.ref_code, x.src_code))), '') code
      from public.kr8_members x
     where not coalesce(x.ghost, false) and not public.kr8_is_team(x.user_id) and not public.kr8_is_test_member(x.user_id)),
  rm as materialized (select * from m where created_at >= t_7),
  fv as materialized (select distinct on (v.user_id) v.user_id, v.status from public.kr8_verifications v order by v.user_id, v.created_at desc),
  posted as materialized (select distinct p.author from public.kr8_posts p where p.member_deleted_at is null and p.kind in ('reel', 'photo', 'soi')),
  led as materialized (select l.created_at, l.delta from public.kr8_rings_ledger l where l.created_at >= t_7 and l.delta > 0 and l.member_id in (select user_id from m)),
  days as materialized (select i, t_7 + i * interval '1 day' s, t_7 + (i + 1) * interval '1 day' e from generate_series(0, 6) i),
  coh as (
    select case when created_at >= t_t then 'today' else 'yesterday' end d,
           count(*) joined, count(*) filter (where verified or exists (select 1 from fv where fv.user_id = rm.user_id and fv.status = 'approved')) face_passed,
           count(*) filter (where exists (select 1 from posted where posted.author = rm.user_id)) first_post
      from rm where created_at >= t_y group by 1)
  select jsonb_build_object(
    'at', now(), 'today', today, 'week_start', w0,
    'funnel', jsonb_build_object(
      'today', jsonb_build_object('visitors', (select count(*) from public.kr8_gt_visits(t_t, now()) g where not g.robot),
         'joined', coalesce((select joined from coh where d = 'today'), 0), 'face_passed', coalesce((select face_passed from coh where d = 'today'), 0), 'first_post', coalesce((select first_post from coh where d = 'today'), 0)),
      'yesterday', jsonb_build_object('visitors', (select count(*) from public.kr8_gt_visits(t_y, t_t) g where not g.robot),
         'joined', coalesce((select joined from coh where d = 'yesterday'), 0), 'face_passed', coalesce((select face_passed from coh where d = 'yesterday'), 0), 'first_post', coalesce((select first_post from coh where d = 'yesterday'), 0))),
    'rings_daily', (select jsonb_agg(jsonb_build_object('t', days.s, 'n', coalesce((select sum(delta) from led where led.created_at >= days.s and led.created_at < days.e), 0)) order by days.i) from days),
    'recent_members', coalesce((select jsonb_agg(jsonb_build_object(
        'user_id', q.user_id, 'no', q.member_no, 'name', q.first_name, 'joined_at', q.created_at, 'code', q.code, 'verified', q.verified,
        'face', fv.status, 'posted', exists (select 1 from posted where posted.author = q.user_id),
        'inviter', (select jsonb_build_object('user_id', i.user_id, 'no', i.member_no, 'name', i.first_name) from public.kr8_members i
                     where q.code ~ '^k0*[0-9]+$' and i.member_no = substring(q.code from 2)::int limit 1)) order by q.created_at desc)
        from (select * from rm order by created_at desc limit 150) q left join fv on fv.user_id = q.user_id), '[]'::jsonb),
    'prize_watch', jsonb_build_object('min_friends', public.kr8_rcfg('rv_week_min_friends', 4), 'places', public.kr8_paid_ranks(),
      'rows', coalesce((select jsonb_agg(jsonb_build_object('user_id', b.member_id, 'no', mm.member_no, 'name', mm.first_name, 'rank', b.rk, 'rings', b.rings,
            'friends', public.kr8_week_friends(b.member_id, w0)) order by b.rk)
          from public.kr8_week_board(w0, false) b join public.kr8_members mm on mm.user_id = b.member_id where b.rk <= greatest(public.kr8_paid_ranks(), 3)), '[]'::jsonb))
  ) into r;
  return r;
end $$;

revoke execute on function public.kr8_admin_overview() from public, anon;
grant execute on function public.kr8_admin_overview() to authenticated;


-- ───────── kr8_admin_series(p_from, p_to): the date-range numbers behind the charts on Home, Visitors and Members (8 Dec 2026, founder: "chart-style interactive format ... along with a change-date option") ─────────
-- READ ONLY. Days are Bangkok days, from..to inclusive, at most 90 days; one day = hourly points. "to" may run up to 6 days past today (a running week); those buckets come back null.
-- Comparison = the previous period of the same length. When the range includes the running day, both sides are cut at the same elapsed time (so "today so far" meets "yesterday so far").
-- Same populations as kr8_admin_home: real members only (not ghost / team / test); visitors from kr8_gt_visits (no test traffic, no members, no robots).
-- Per-bucket arrays are aligned: index i = the i-th hour or day; buckets that have not started yet are null.
create or replace function public.kr8_admin_series(p_from date, p_to date) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  today date := public.kr8_bkk_day();
  d0 date; d1 date; n int; nb int; step interval; secs numeric;
  t0 timestamptz; t1 timestamptz; lim timestamptz; p0 timestamptz; plim timestamptz; r jsonb;
begin
  if auth.uid() is null then raise exception 'unauthenticated'; end if;
  if public.kr8_is_admin() is distinct from true then raise exception 'KR8_ADMIN_ONLY'; end if;
  if p_from is null or p_to is null then raise exception 'KR8_BAD_RANGE'; end if;
  if p_from > p_to or p_from > today then raise exception 'KR8_BAD_RANGE'; end if;
  d1 := least(p_to, today + 6); d0 := p_from;   -- up to 6 days ahead so "This week" can show its coming days as empty
  n := d1 - d0 + 1;
  if n > 90 then raise exception 'KR8_RANGE_TOO_LONG'; end if;
  nb := case when n = 1 then 24 else n end;
  step := case when n = 1 then interval '1 hour' else interval '1 day' end; secs := extract(epoch from step);
  t0 := d0::timestamp at time zone 'Asia/Bangkok'; t1 := (d1 + 1)::timestamp at time zone 'Asia/Bangkok';
  lim := least(t1, now());                 -- the elapsed end of this period
  p0 := t0 - (t1 - t0);                    -- previous period, same length
  plim := p0 + (lim - t0);                 -- previous period cut at the same elapsed time
  with m as materialized (
    select x.user_id, x.member_no, x.first_name, x.created_at, coalesce(x.verified, false) verified,
           nullif(lower(btrim(coalesce(x.ref_code, x.src_code))), '') code
      from public.kr8_members x
     where x.created_at >= p0 and not coalesce(x.ghost, false) and not public.kr8_is_team(x.user_id) and not public.kr8_is_test_member(x.user_id)),
  rm as materialized (select user_id from public.kr8_members x where not coalesce(x.ghost, false) and not public.kr8_is_team(x.user_id) and not public.kr8_is_test_member(x.user_id)),
  fv as materialized (select distinct on (v.user_id) v.user_id, v.status from public.kr8_verifications v where v.user_id in (select user_id from m) order by v.user_id, v.created_at desc),
  posted as materialized (select distinct p.author from public.kr8_posts p where p.member_deleted_at is null and p.kind in ('reel', 'photo', 'soi') and p.author in (select user_id from m)),
  mm as materialized (
    select m.*, case when m.verified or fv.status = 'approved' then 'passed' when fv.status = 'rejected' then 'refused' else 'wait' end face,
           exists (select 1 from posted where posted.author = m.user_id) has_post, fv.status fstatus
      from m left join fv on fv.user_id = m.user_id),
  mc as materialized (select * from mm where created_at >= t0 and created_at < lim),
  mp as materialized (select * from mm where created_at >= p0 and created_at < plim),
  vc as materialized (select g.sid, g.at, g.country from public.kr8_gt_visits(t0, lim) g where not g.robot),
  vp as materialized (select g.at from public.kr8_gt_visits(p0, plim) g where not g.robot),
  vpf as materialized (select g.at from public.kr8_gt_visits(p0, t0) g where not g.robot),   -- the whole previous period, for the faint line
  vfirst as materialized (
    select v.sid, v.at, v.country, f.ref, f.referrer
      from vc v left join lateral (select lower(l.ref) ref, l.referrer from public.link_visits l where l.session_id = v.sid and not coalesce(l.is_test, false) order by l.created_at, l.id limit 1) f on true),
  act as materialized (
    select s.user_id uid, s.started_at at from public.kr8_sessions s where s.started_at >= p0 and s.started_at < lim and s.user_id in (select user_id from rm)
    union all select td.member_id, td.opened_at from public.kr8_task_days td where td.opened_at >= p0 and td.opened_at < lim and td.member_id in (select user_id from rm)),
  led as materialized (select l.created_at at, l.delta, l.reason, l.member_id from public.kr8_rings_ledger l where l.created_at >= p0 and l.created_at < lim and l.delta > 0 and l.member_id in (select user_id from rm)),
  g as (select i, t0 + i * step s, p0 + i * step ps from generate_series(0, nb - 1) i)
  select jsonb_build_object(
    'at', now(), 'today', today, 'from', d0, 'to', d1, 'days', n, 'unit', case when n = 1 then 'hour' else 'day' end, 'buckets', nb,
    't0', t0, 'elapsed_to', lim, 'running', lim < t1,
    'cur', jsonb_build_object(
      'visitors', (select jsonb_agg(case when g.s >= lim then null else (select count(*) from vc where vc.at >= g.s and vc.at < g.s + step) end order by g.i) from g),
      'joined',   (select jsonb_agg(case when g.s >= lim then null else (select count(*) from mc where mc.created_at >= g.s and mc.created_at < g.s + step) end order by g.i) from g),
      'passed',   (select jsonb_agg(case when g.s >= lim then null else (select count(*) from mc where mc.face = 'passed' and mc.created_at >= g.s and mc.created_at < g.s + step) end order by g.i) from g),
      'refused',  (select jsonb_agg(case when g.s >= lim then null else (select count(*) from mc where mc.face = 'refused' and mc.created_at >= g.s and mc.created_at < g.s + step) end order by g.i) from g),
      'active',   (select jsonb_agg(case when g.s >= lim then null else (select count(distinct uid) from act where act.at >= g.s and act.at < g.s + step) end order by g.i) from g),
      'rings',    (select jsonb_agg(case when g.s >= lim then null else (select coalesce(sum(delta), 0) from led where led.at >= g.s and led.at < g.s + step) end order by g.i) from g)),
    'prev', jsonb_build_object(
      'visitors', (select jsonb_agg((select count(*) from vpf where vpf.at >= g.ps and vpf.at < g.ps + step) order by g.i) from g),
      'joined',   (select jsonb_agg((select count(*) from mm where mm.created_at >= g.ps and mm.created_at < g.ps + step and mm.created_at < t0) order by g.i) from g),
      'active',   (select jsonb_agg((select count(distinct uid) from act where act.at >= g.ps and act.at < g.ps + step and act.at < t0) order by g.i) from g),
      'rings',    (select jsonb_agg((select coalesce(sum(delta), 0) from led where led.at >= g.ps and led.at < g.ps + step and led.at < t0) order by g.i) from g)),
    'totals', jsonb_build_object(
      'cur', jsonb_build_object('visitors', (select count(*) from vc), 'joined', (select count(*) from mc), 'active', (select count(distinct uid) from act where at >= t0),
                                'rings', (select coalesce(sum(delta), 0) from led where at >= t0), 'earners', (select count(distinct member_id) from led where at >= t0)),
      'prev', jsonb_build_object('visitors', (select count(*) from vp), 'joined', (select count(*) from mp), 'active', (select count(distinct uid) from act where at < plim),
                                 'rings', (select coalesce(sum(delta), 0) from led where at < plim), 'earners', (select count(distinct member_id) from led where at < plim))),
    'funnel', jsonb_build_object(
      'cur', jsonb_build_object('visitors', (select count(*) from vc), 'joined', (select count(*) from mc), 'face_passed', (select count(*) from mc where face = 'passed'), 'first_post', (select count(*) from mc where has_post)),
      'prev', jsonb_build_object('visitors', (select count(*) from vp), 'joined', (select count(*) from mp), 'face_passed', (select count(*) from mp where face = 'passed'), 'first_post', (select count(*) from mp where has_post))),
    'rings_by_day', coalesce((select jsonb_agg(jsonb_build_object('i', z.i, 'reason', z.reason, 'n', z.n) order by z.i, z.n desc)
        from (select floor(extract(epoch from (at - t0)) / secs)::int i, reason, sum(delta) n from led where at >= t0 group by 1, 2) z), '[]'::jsonb),
    'rings_reasons', coalesce((select jsonb_agg(jsonb_build_object('reason', z.reason, 'rings', z.cur, 'prev', z.prev, 'events', z.ev) order by z.cur desc, z.prev desc)
        from (select reason, coalesce(sum(delta) filter (where at >= t0), 0) cur, coalesce(sum(delta) filter (where at < plim), 0) prev, count(*) filter (where at >= t0) ev from led group by reason) z where z.cur > 0 or z.prev > 0), '[]'::jsonb),
    'rings_top', coalesce((select jsonb_agg(jsonb_build_object('user_id', z.member_id, 'no', q.member_no, 'name', q.first_name, 'rings', z.s) order by z.s desc)
        from (select member_id, sum(delta) s from led where at >= t0 group by 1 order by 2 desc limit 5) z join public.kr8_members q on q.user_id = z.member_id), '[]'::jsonb),
    'visitor_groups', coalesce((select jsonb_agg(jsonb_build_object('country', z.country, 'ref', z.ref, 'host', z.host, 'n', z.n) order by z.n desc)
        from (select upper(country) country, ref, nullif(substring(referrer from '^(?:[A-Za-z-]+://)?([^/:?#]+)'), '') host, count(*) n from vfirst group by 1, 2, 3) z), '[]'::jsonb),
    'visitor_rows', coalesce((select jsonb_agg(jsonb_build_object('at', z.at, 'country', z.country, 'ref', z.ref, 'referrer', left(z.referrer, 200)) order by z.at desc)
        from (select * from vfirst order by at desc limit 400) z), '[]'::jsonb),
    'joined_codes', coalesce((select jsonb_agg(jsonb_build_object('code', z.code, 'n', z.n) order by z.n desc) from (select code, count(*) n from mc group by code order by 2 desc limit 120) z), '[]'::jsonb),
    'members', coalesce((select jsonb_agg(jsonb_build_object('user_id', q.user_id, 'no', q.member_no, 'name', q.first_name, 'joined_at', q.created_at, 'code', q.code, 'face', q.face, 'fstatus', q.fstatus, 'posted', q.has_post,
        'inviter', (select jsonb_build_object('user_id', i.user_id, 'no', i.member_no, 'name', i.first_name) from public.kr8_members i where q.code ~ '^k0*[0-9]+$' and i.member_no = substring(q.code from 2)::int limit 1)) order by q.created_at desc)
        from (select * from mc order by created_at desc limit 500) q), '[]'::jsonb),
    'inviters', coalesce((select jsonb_agg(jsonb_build_object('user_id', z.user_id, 'no', z.no, 'name', z.name, 'n', z.n, 'passed', z.ok) order by z.n desc, z.ok desc)
        from (select i.user_id, i.member_no no, i.first_name name, count(*) n, count(*) filter (where c.face = 'passed') ok
                from mc c join public.kr8_members i on c.code ~ '^k0*[0-9]+$' and i.member_no = substring(c.code from 2)::int group by 1, 2, 3 order by 4 desc, 5 desc limit 8) z), '[]'::jsonb)
  ) into r;
  return r;
end $$;

revoke execute on function public.kr8_admin_series(date, date) from public, anon;
grant execute on function public.kr8_admin_series(date, date) to authenticated;
commit;
