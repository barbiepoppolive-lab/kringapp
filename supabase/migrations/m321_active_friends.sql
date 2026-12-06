-- m321 (round 20, 6 Dec 2026, founder: retain new users). NOT APPLIED. Needs m318 + m320. Undo: m321_active_friends_UNDO.sql.
-- A friend counts on the WEEKLY board only once ACTIVE: joined through the member's link + passed the face check (the 'invite'
-- Rings row, ref_id = the friend) + opened Kring on rv_friend_active_days (3) different Bangkok days (the join day counts; app
-- opens = kr8_task_days, written by kr8_tasks_today when the app opens).
--   * The friend counts in the week of their 3rd active day (joined late last week, day 3 this week -> counts this week), once ever.
--   * (a) the weekly prize gate (rv_week_min_friends = 4) now counts ACTIVE friends (kr8_week_friends);
--   * (b) the +rv5_pts_friend (25) on the WEEKLY board is given when the friend becomes active (kr8_rv5_scores, week windows).
--   * The DAILY board is unchanged: +25 at the face check for that day's race (kr8_rv5_scores, day windows).
--   * Invite Rings (+20 / +10) are unchanged. gate_me adds friends_pending (joined, not active yet, last 14 days).
begin;
insert into public.kr8_rings_config (key, value, note) values
  ('rv_friend_active_days', 3, 'm321: an invited friend counts on the weekly board / prize gate once they opened Kring on this many Bangkok days (join day counts)')
on conflict (key) do nothing;

-- when an invited friend became active (null = not yet): the first open on their Nth distinct Bangkok day from the join day
create or replace function public.kr8_friend_active_at(p_friend uuid, p_join timestamptz) returns timestamptz
language sql stable security definer set search_path to 'public', 'pg_temp' as $$
  select x.at from (
    select u.d, min(u.at) at from (
      select public.kr8_bkk_day(p_join) d, p_join at
      union all
      select t.day, coalesce(t.opened_at, t.day::timestamp at time zone 'Asia/Bangkok') from public.kr8_task_days t
       where t.member_id = p_friend and t.day >= public.kr8_bkk_day(p_join)
    ) u group by u.d order by u.d
    offset greatest(public.kr8_rcfg('rv_friend_active_days', 3), 1) - 1 limit 1) x $$;

-- my invited friends (one row per friend, first invite row) with the time they became active
create or replace function public.kr8_my_invited(p_uid uuid) returns table(friend uuid, joined_at timestamptz, active_at timestamptz)
language sql stable security definer set search_path to 'public', 'pg_temp' as $$
  select f.friend, f.joined_at, public.kr8_friend_active_at(f.friend, f.joined_at)
    from (select l.ref_id::uuid friend, min(l.created_at) joined_at from public.kr8_rings_ledger l
           where l.member_id = p_uid and l.reason = 'invite' and l.delta > 0
             and l.ref_id ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' group by 1) f $$;

-- (a) the prize gate: ACTIVE friends whose 3rd day falls in the week starting p_w0 (counted once, in that week)
create or replace function public.kr8_week_friends(p_uid uuid, p_w0 timestamptz) returns integer
language sql stable security definer set search_path to 'public', 'pg_temp' as $$
  select count(*)::int from public.kr8_my_invited(p_uid) i where i.active_at >= p_w0 and i.active_at < p_w0 + interval '7 days' $$;

create or replace function public.kr8_friends_pending(p_uid uuid) returns integer
language sql stable security definer set search_path to 'public', 'pg_temp' as $$
  select count(*)::int from public.kr8_my_invited(p_uid) i where i.active_at is null and i.joined_at > now() - interval '14 days' $$;

-- (b) points: week windows count friends when they become active; day windows keep +25 at the face check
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
             and (t1 - t0 > interval '2 days' or (l.created_at >= t0 and l.created_at < t1))   -- m321: day windows only need that day's rows
           group by 1, 2),
  f as (select i.m, count(*) n, max(i.at) at from (
          select inv.m, case when t1 - t0 > interval '2 days' then public.kr8_friend_active_at(inv.friend, inv.joined_at) else inv.joined_at end at
            from inv) i
         where i.at >= t0 and i.at < t1 group by 1),
  u as (select m from v union select m from o union select m from h union select m from f)
  select u.m, (coalesce(v.n, 0) + coalesce(o.n, 0)) * public.kr8_rcfg('rv5_pts_view', 1) + coalesce(h.n, 0) * public.kr8_rcfg('rv5_pts_vheart', 2)
              + coalesce(f.n, 0) * public.kr8_rcfg('rv5_pts_friend', 25),
         (coalesce(v.n, 0) + coalesce(o.n, 0))::int, coalesce(h.n, 0)::int, coalesce(f.n, 0)::int, greatest(v.at, o.at, h.at, f.at)
    from u left join v on v.m = u.m left join o on o.m = u.m left join h on h.m = u.m left join f on f.m = u.m
   where public.kr8_is_test_member(u.m) = p_test
$$;

revoke all on function public.kr8_friend_active_at(uuid, timestamptz) from public, anon, authenticated;
revoke all on function public.kr8_my_invited(uuid) from public, anon, authenticated;
revoke all on function public.kr8_week_friends(uuid, timestamptz) from public, anon, authenticated;
revoke all on function public.kr8_friends_pending(uuid) from public, anon, authenticated;
revoke all on function public.kr8_rv5_scores(timestamptz, timestamptz, boolean) from public, anon, authenticated;

create or replace function pg_temp.m321_patch(p_sig text, p_old text, p_new text) returns void language plpgsql as $p$
declare d text := pg_get_functiondef(p_sig::regprocedure); n int;
begin
  if position(p_new in d) > 0 then return; end if;
  n := (length(d) - length(replace(d, p_old, ''))) / greatest(length(p_old), 1);
  if n <> 1 then raise exception 'm321 patch: fragment found % times in % (must be 1): %', n, p_sig, left(p_old, 120); end if;
  execute replace(d, p_old, p_new);
end $p$;
-- gate_me: friends on their way (joined, not active yet)
select pg_temp.m321_patch('kr8_gate_me()',
  $p$'min_friends', public.kr8_rcfg('rv_week_min_friends', 4));   -- m320$p$,
  $p$'min_friends', public.kr8_rcfg('rv_week_min_friends', 4),
                            'friends_pending', public.kr8_friends_pending(uid), 'active_days', public.kr8_rcfg('rv_friend_active_days', 3));   -- m320 + m321$p$);
-- rules feed: rv5.active_days
select pg_temp.m321_patch('kr8_rv_rules()',
  $p$'min_friends', public.kr8_rcfg('rv_week_min_friends', 4)),$p$,
  $p$'min_friends', public.kr8_rcfg('rv_week_min_friends', 4), 'active_days', public.kr8_rcfg('rv_friend_active_days', 3)),$p$);
commit;
