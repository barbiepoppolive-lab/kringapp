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
commit;
