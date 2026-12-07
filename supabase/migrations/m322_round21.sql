-- m322 (round 21, 7 Dec 2026, founder). NOT APPLIED. Needs m321 (live). Undo: m322_round21_UNDO.sql.
-- A. ACTIVE friend (replaces m321's "opened Kring on 3 days"): a friend who joined through the member's link + passed the face check
--    (the member's 'invite' Rings row, ref_id = the friend) and COMPLETED the Daily set (flip + vote + heart 3; the friend's
--    'daily_set' Rings row, ref_id 'day:YYYY-MM-DD') on rv_friend_active_days (3) different Bangkok days inside ONE Mon-Sun week.
--    * NEW friends only (founder 7 Dec): the friend must have JOINED (the invite row) in that same week. No spill-over: only task
--      days inside that week count; friends from earlier weeks never count again. Activation = their 3rd task day of the week.
--    * Weekly prize gate (kr8_week_friends) and the weekly +25 (kr8_rv5_scores, week windows) use it. Daily race unchanged.
--    * gate_me.friends_pending = friends who joined this week with 1-2 task days so far.
-- B. DAILY race list: everyone who did anything today (points > 0 OR Rings today > 0). Ranked by points, then Rings today, then who
--    got there first. kr8_rv_race (also used by the daily close) breaks points ties by Rings today; kr8_race_today returns all
--    active members (cap 200), each row with 'rt' = Rings today. Members with Rings but 0 points rank after, by Rings today.
begin;

-- the time a friend became active in the week starting p_w0 (null = not active that week)
create or replace function public.kr8_friend_active_in(p_friend uuid, p_w0 timestamptz) returns timestamptz
language sql stable security definer set search_path to 'public', 'pg_temp' as $$
  select x.at from (
    select substr(l.ref_id, 5)::date d, min(l.created_at) at from public.kr8_rings_ledger l
     where l.member_id = p_friend and l.reason = 'daily_set' and l.delta > 0 and l.ref_id ~ '^day:\d{4}-\d{2}-\d{2}$'
       and substr(l.ref_id, 5)::date between public.kr8_bkk_day(p_w0) and public.kr8_bkk_day(p_w0) + 6
     group by 1 order by 1
    offset greatest(public.kr8_rcfg('rv_friend_active_days', 3), 1) - 1 limit 1) x $$;

create or replace function public.kr8_friend_task_days(p_friend uuid, p_w0 timestamptz) returns integer
language sql stable security definer set search_path to 'public', 'pg_temp' as $$
  select count(distinct l.ref_id)::int from public.kr8_rings_ledger l
   where l.member_id = p_friend and l.reason = 'daily_set' and l.delta > 0 and l.ref_id ~ '^day:\d{4}-\d{2}-\d{2}$'
     and substr(l.ref_id, 5)::date between public.kr8_bkk_day(p_w0) and public.kr8_bkk_day(p_w0) + 6 $$;

-- my invited friends with the time they became active THIS week
create or replace function public.kr8_my_invited(p_uid uuid) returns table(friend uuid, joined_at timestamptz, active_at timestamptz)
language sql stable security definer set search_path to 'public', 'pg_temp' as $$
  select f.friend, f.joined_at, public.kr8_friend_active_in(f.friend, public.kr8_week_start(now()))
    from (select l.ref_id::uuid friend, min(l.created_at) joined_at from public.kr8_rings_ledger l
           where l.member_id = p_uid and l.reason = 'invite' and l.delta > 0
             and l.ref_id ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' group by 1) f $$;

-- (a) the prize gate: invited friends with 3 task days inside the week starting p_w0
create or replace function public.kr8_week_friends(p_uid uuid, p_w0 timestamptz) returns integer
language sql stable security definer set search_path to 'public', 'pg_temp' as $$
  select count(*)::int from (
    select l.ref_id::uuid friend, min(l.created_at) joined_at from public.kr8_rings_ledger l
     where l.member_id = p_uid and l.reason = 'invite' and l.delta > 0 and l.created_at >= p_w0 and l.created_at < p_w0 + interval '7 days'   -- NEW friends only (founder 7 Dec)
       and l.ref_id ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' group by 1) f
   where public.kr8_friend_active_in(f.friend, p_w0) is not null $$;

create or replace function public.kr8_friends_pending(p_uid uuid) returns integer
language sql stable security definer set search_path to 'public', 'pg_temp' as $$
  select count(*)::int from public.kr8_my_invited(p_uid) i
   where i.active_at is null and i.joined_at >= public.kr8_week_start(now())
     and public.kr8_friend_task_days(i.friend, public.kr8_week_start(now())) between 1 and greatest(public.kr8_rcfg('rv_friend_active_days', 3), 1) - 1 $$;

-- (b) weekly +25 at activation in the window's week; day windows keep +25 at the face check
create or replace function public.kr8_rv5_scores(t0 timestamptz, t1 timestamptz, p_test boolean)
returns table(member_id uuid, pts integer, views integer, vhearts integer, friends integer, last_at timestamptz)
language sql stable security definer set search_path to 'public', 'pg_temp' as $$
  with v as (select r.member_id m, count(*) n, max(r.created_at) at from public.kr8_reach_views r
              where r.counted and r.created_at >= t0 and r.created_at < t1 group by 1),
  o as (select p.author m, count(distinct (o.bkk_date, coalesce(o.app_did, o.device))) n, max(o.created_at) at
          from public.kr8_share_opens o join public.kr8_posts p on p.id = o.post_id
         where o.ok and o.created_at >= t0 and o.created_at < t1 group by 1),
  h as (select x.author m, count(*) n, max(x.created_at) at from public.kr8_visitor_hearts x
         where x.accepted and x.author is not null and x.created_at >= t0 and x.created_at < t1 group by 1),
  inv as (select l.member_id m, l.ref_id::uuid friend, min(l.created_at) joined_at from public.kr8_rings_ledger l
           where l.reason = 'invite' and l.delta > 0 and l.ref_id ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
             and l.created_at < t1
             and (case when t1 - t0 > interval '2 days' then l.created_at >= public.kr8_week_start(t0) else l.created_at >= t0 end)   -- week windows: friends who joined that week only
           group by 1, 2),
  f as (select i.m, count(*) n, max(i.at) at from (
          select inv.m, case when t1 - t0 > interval '2 days' then public.kr8_friend_active_in(inv.friend, public.kr8_week_start(t0)) else inv.joined_at end at
            from inv) i
         where i.at >= t0 and i.at < t1 group by 1),
  u as (select m from v union select m from o union select m from h union select m from f)
  select u.m, (coalesce(v.n, 0) + coalesce(o.n, 0)) * public.kr8_rcfg('rv5_pts_view', 1) + coalesce(h.n, 0) * public.kr8_rcfg('rv5_pts_vheart', 2)
              + coalesce(f.n, 0) * public.kr8_rcfg('rv5_pts_friend', 25),
         (coalesce(v.n, 0) + coalesce(o.n, 0))::int, coalesce(h.n, 0)::int, coalesce(f.n, 0)::int, greatest(v.at, o.at, h.at, f.at)
    from u left join v on v.m = u.m left join o on o.m = u.m left join h on h.m = u.m left join f on f.m = u.m
   where public.kr8_is_test_member(u.m) = p_test
$$;

update public.kr8_rings_config set note = 'm322: an invited friend counts on the weekly board / prize gate once they completed the Daily set on this many days inside that Mon-Sun week'
 where key = 'rv_friend_active_days';

-- B1. race order: points, then Rings today, then who got there first
create or replace function public.kr8_rv_race(p_day date, p_test boolean, p_asof timestamptz default null)
returns table(member_id uuid, points integer, member_hearts integer, visitor_hearts integer, last_at timestamptz, member_no integer, rk integer)
language plpgsql stable security definer set search_path to 'public', 'pg_temp' as $$
declare d0 timestamptz := p_day::timestamp at time zone 'Asia/Bangkok'; d1 timestamptz := (p_day + 1)::timestamp at time zone 'Asia/Bangkok';
begin
  if not public.kr8_rv5_day(p_day) then
    return query select * from public.kr8_rv_race_hearts(p_day, p_test, p_asof);
    return;
  end if;
  return query
  with rt as (select l.member_id m, sum(l.delta)::int n from public.kr8_rings_ledger l
               where l.created_at >= d0 and l.created_at < least(coalesce(p_asof, d1), d1) group by 1)
  select s.member_id, s.pts, s.views, s.vhearts, s.last_at, m.member_no,
         (row_number() over (order by s.pts desc, coalesce(rt.n, 0) desc, s.last_at asc nulls last, m.member_no asc))::int
    from public.kr8_rv5_scores(d0, least(coalesce(p_asof, d1), d1), p_test) s join public.kr8_members m on m.user_id = s.member_id
    left join rt on rt.m = s.member_id
   where s.pts > 0 and coalesce(m.verified, false) and not m.ghost and not public.kr8_is_team(s.member_id)
     and not public.kr8_minor_held(s.member_id)
     and not exists (select 1 from public.kr8_prize_bans x where x.user_id = s.member_id and x.scope = 'all');
end $$;

-- B2. the daily list: everyone active today
create or replace function public.kr8_race_today(p_day date default null) returns jsonb
language plpgsql security definer set search_path to 'public', 'pg_temp' as $$
declare uid uuid := auth.uid(); d date := coalesce(p_day, public.kr8_bkk_day()); t boolean; fin boolean; rows_ jsonb; cl jsonb; me jsonb; my record; nx record; tenth int; n int;
        d0 timestamptz; d1 timestamptz;
begin
  if uid is null then raise exception 'KR8_SIGN_IN'; end if;
  if d > public.kr8_bkk_day() or d < public.kr8_bkk_day() - 7 then raise exception 'KR8_BAD_DAY'; end if;
  if not public.kr8_rv_view(uid) or (public.kr8_rv_on() and not public.kr8_rv_day(d)) then return jsonb_build_object('on', false, 'day', d); end if;
  t := public.kr8_is_test_member(uid);
  d0 := d::timestamp at time zone 'Asia/Bangkok'; d1 := (d + 1)::timestamp at time zone 'Asia/Bangkok';
  fin := exists (select 1 from public.kr8_daily_bonus b where b.day = d and b.is_test = t);
  create temp table if not exists _rt22 (member_id uuid primary key, points int, mh int, vh int, rk int, rt int) on commit drop;
  truncate _rt22;
  insert into _rt22 select r.member_id, r.points, r.member_hearts, r.visitor_hearts, r.rk, 0 from public.kr8_rv_race(d, t, null) r;
  create temp table if not exists _rtr22 (rm uuid primary key, rn int, rat timestamptz) on commit drop;
  truncate _rtr22;
  insert into _rtr22 select l.member_id, sum(l.delta)::int, max(l.created_at) from public.kr8_rings_ledger l
   where l.created_at >= d0 and l.created_at < d1 group by 1;
  update _rt22 r set rt = x.rn from _rtr22 x where x.rm = r.member_id;
  select count(*) into n from _rt22;
  insert into _rt22 (member_id, points, mh, vh, rk, rt)
  select x.rm, 0, 0, 0, (n + row_number() over (order by x.rn desc, x.rat asc, m.member_no asc))::int, x.rn
    from _rtr22 x join public.kr8_members m on m.user_id = x.rm
   where x.rn > 0 and not exists (select 1 from _rt22 r where r.member_id = x.rm)
     and coalesce(m.verified, false) and not m.ghost and not public.kr8_is_team(x.rm) and not public.kr8_minor_held(x.rm)
     and public.kr8_is_test_member(x.rm) = t;
  select coalesce(jsonb_agg(jsonb_build_object('rank', r.rk, 'member', jsonb_build_object('id', m.user_id, 'name', m.first_name, 'photo', m.photo),
           'points', r.points, 'member_hearts', r.mh, 'visitor_hearts', r.vh, 'me', r.member_id = uid, 'rt', coalesce(r.rt, 0),
           'rings', case when r.points <= 0 then 0
                         when fin then coalesce((select b.bonus from public.kr8_daily_bonus b where b.day = d and b.is_test = t and b.kind = 'top' || r.rk and b.member_id = r.member_id), 0)
                         when r.points >= public.kr8_rcfg('rv_race_top_min', 2) then public.kr8_rcfg('rv_race_r' || r.rk, 0) else 0 end,
           'thb', case when r.points <= 0 then 0
                       when fin then coalesce((select s.delta_thb from public.kr8_saved_ledger s where s.kind = 'race' and s.day = d and s.member_id = r.member_id and s.is_test = t), 0)
                       when r.rk <= 3 and r.points >= public.kr8_rcfg('rv_race_top_min', 2) then public.kr8_rcfg('rv_race_thb' || r.rk, 0) else 0 end) order by r.rk), '[]'::jsonb)
    into rows_
    from _rt22 r join public.kr8_members m on m.user_id = r.member_id
   where r.rk <= 200 and not public.kr8_is_blocked(uid, r.member_id);
  if fin then
    select jsonb_build_object('member', jsonb_build_object('id', m.user_id, 'name', m.first_name, 'photo', m.photo), 'points', b.rings_day, 'rings', b.bonus)
      into cl from public.kr8_daily_bonus b join public.kr8_members m on m.user_id = b.member_id where b.day = d and b.is_test = t and b.kind = 'climb';
  else
    select case when jsonb_typeof(pk->'climber') = 'object' then
             jsonb_build_object('member', (select jsonb_build_object('id', m.user_id, 'name', m.first_name, 'photo', m.photo) from public.kr8_members m where m.user_id = (pk->'climber'->>'member_id')::uuid),
                                'points', (pk->'climber'->>'points')::int, 'rings', (pk->'climber'->>'bonus')::int) end
      into cl from (select public.kr8_rv_race_pick(d, t, null) pk) z;
  end if;
  if exists (select 1 from public.kr8_members where user_id = uid) then
    select * into my from _rt22 where member_id = uid and points > 0;
    select count(*) into n from _rt22 where points > 0;
    select points into tenth from _rt22 where rk = 10 and points > 0;
    if my.member_id is null then
      me := jsonb_build_object('rank', (select rk from _rt22 where member_id = uid), 'points', 0, 'next_rank', least(n + 1, 10),
                               'to_next', case when n >= 10 then tenth + 1 else public.kr8_rcfg('rv_race_top_min', 2) end, 'rings', 0, 'thb', 0,
                               'rt', coalesce((select rt from _rt22 where member_id = uid), 0));
    else
      select * into nx from _rt22 where rk = case when my.rk > 10 then 10 else my.rk - 1 end;
      me := jsonb_build_object('rank', my.rk, 'points', my.points, 'next_rank', nx.rk,
                               'to_next', case when nx.rk is null then null else nx.points - my.points + 1 end,
                               'rings', case when my.rk <= 10 and my.points >= public.kr8_rcfg('rv_race_top_min', 2) then public.kr8_rcfg('rv_race_r' || my.rk, 0) else 0 end,
                               'thb', case when my.rk <= 3 and my.points >= public.kr8_rcfg('rv_race_top_min', 2) then public.kr8_rcfg('rv_race_thb' || my.rk, 0) else 0 end,
                               'rt', coalesce(my.rt, 0));
    end if;
  end if;
  return jsonb_build_object('on', true, 'day', d, 'final', fin,
    'closes_at', ((d + 1)::timestamp at time zone 'Asia/Bangkok') - interval '1 second', 'rows', rows_, 'climber', cl, 'me', me);
end $$;

revoke all on function public.kr8_friend_active_in(uuid, timestamptz) from public, anon, authenticated;
revoke all on function public.kr8_friend_task_days(uuid, timestamptz) from public, anon, authenticated;
revoke all on function public.kr8_my_invited(uuid) from public, anon, authenticated;
revoke all on function public.kr8_week_friends(uuid, timestamptz) from public, anon, authenticated;
revoke all on function public.kr8_friends_pending(uuid) from public, anon, authenticated;
revoke all on function public.kr8_rv5_scores(timestamptz, timestamptz, boolean) from public, anon, authenticated;
revoke all on function public.kr8_rv_race(date, boolean, timestamptz) from public, anon, authenticated;
revoke all on function public.kr8_race_today(date) from public, anon;
grant execute on function public.kr8_race_today(date) to authenticated;
commit;
