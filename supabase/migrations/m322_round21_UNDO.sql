-- m322_round21_UNDO.sql: back to the live state before m322 (m321 active-friend rule, top-10 daily race). Function bodies are
-- the live definitions read on 7 Dec 2026 (pg_get_functiondef), so this restores them exactly.
begin;
CREATE OR REPLACE FUNCTION public.kr8_rv_race(p_day date, p_test boolean, p_asof timestamp with time zone DEFAULT NULL::timestamp with time zone)
 RETURNS TABLE(member_id uuid, points integer, member_hearts integer, visitor_hearts integer, last_at timestamp with time zone, member_no integer, rk integer)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare d0 timestamptz := p_day::timestamp at time zone 'Asia/Bangkok'; d1 timestamptz := (p_day + 1)::timestamp at time zone 'Asia/Bangkok';
begin
  if not public.kr8_rv5_day(p_day) then
    return query select * from public.kr8_rv_race_hearts(p_day, p_test, p_asof);
    return;
  end if;
  return query
  select s.member_id, s.pts, s.views, s.vhearts, s.last_at, m.member_no,
         (row_number() over (order by s.pts desc, s.last_at asc nulls last, m.member_no asc))::int
    from public.kr8_rv5_scores(d0, least(coalesce(p_asof, d1), d1), p_test) s join public.kr8_members m on m.user_id = s.member_id
   where s.pts > 0 and coalesce(m.verified, false) and not m.ghost and not public.kr8_is_team(s.member_id)
     and not public.kr8_minor_held(s.member_id)
     and not exists (select 1 from public.kr8_prize_bans x where x.user_id = s.member_id and x.scope = 'all');
end $function$;

CREATE OR REPLACE FUNCTION public.kr8_race_today(p_day date DEFAULT NULL::date)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare uid uuid := auth.uid(); d date := coalesce(p_day, public.kr8_bkk_day()); t boolean; fin boolean; rows_ jsonb; cl jsonb; me jsonb; my record; nx record; tenth int; n int;
begin
  if uid is null then raise exception 'KR8_SIGN_IN'; end if;
  if d > public.kr8_bkk_day() or d < public.kr8_bkk_day() - 7 then raise exception 'KR8_BAD_DAY'; end if;
  if not public.kr8_rv_view(uid) or (public.kr8_rv_on() and not public.kr8_rv_day(d)) then return jsonb_build_object('on', false, 'day', d); end if;
  t := public.kr8_is_test_member(uid);
  fin := exists (select 1 from public.kr8_daily_bonus b where b.day = d and b.is_test = t);
  create temp table if not exists _rt (member_id uuid primary key, points int, mh int, vh int, rk int) on commit drop;
  truncate _rt;
  insert into _rt select r.member_id, r.points, r.member_hearts, r.visitor_hearts, r.rk from public.kr8_rv_race(d, t, null) r;
  select coalesce(jsonb_agg(jsonb_build_object('rank', r.rk, 'member', jsonb_build_object('id', m.user_id, 'name', m.first_name, 'photo', m.photo),
           'points', r.points, 'member_hearts', r.mh, 'visitor_hearts', r.vh, 'me', r.member_id = uid,
           'rings', case when fin then coalesce((select b.bonus from public.kr8_daily_bonus b where b.day = d and b.is_test = t and b.kind = 'top' || r.rk and b.member_id = r.member_id), 0)
                         when r.points >= public.kr8_rcfg('rv_race_top_min', 2) then public.kr8_rcfg('rv_race_r' || r.rk, 0) else 0 end,
           'thb', case when fin then coalesce((select s.delta_thb from public.kr8_saved_ledger s where s.kind = 'race' and s.day = d and s.member_id = r.member_id and s.is_test = t), 0)
                       when r.rk <= 3 and r.points >= public.kr8_rcfg('rv_race_top_min', 2) then public.kr8_rcfg('rv_race_thb' || r.rk, 0) else 0 end) order by r.rk), '[]'::jsonb)
    into rows_
    from _rt r join public.kr8_members m on m.user_id = r.member_id
   where r.rk <= 10 and not public.kr8_is_blocked(uid, r.member_id);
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
    select * into my from _rt where member_id = uid;
    select count(*) into n from _rt;
    select points into tenth from _rt where rk = 10;
    if my.member_id is null then
      me := jsonb_build_object('rank', null, 'points', 0, 'next_rank', least(n + 1, 10),
                               'to_next', case when n >= 10 then tenth + 1 else public.kr8_rcfg('rv_race_top_min', 2) end, 'rings', 0, 'thb', 0);
    else
      select * into nx from _rt where rk = case when my.rk > 10 then 10 else my.rk - 1 end;
      me := jsonb_build_object('rank', my.rk, 'points', my.points, 'next_rank', nx.rk,
                               'to_next', case when nx.rk is null then null else nx.points - my.points + 1 end,
                               'rings', case when my.rk <= 10 and my.points >= public.kr8_rcfg('rv_race_top_min', 2) then public.kr8_rcfg('rv_race_r' || my.rk, 0) else 0 end,
                               'thb', case when my.rk <= 3 and my.points >= public.kr8_rcfg('rv_race_top_min', 2) then public.kr8_rcfg('rv_race_thb' || my.rk, 0) else 0 end);
    end if;
  end if;
  return jsonb_build_object('on', true, 'day', d, 'final', fin,
    'closes_at', ((d + 1)::timestamp at time zone 'Asia/Bangkok') - interval '1 second', 'rows', rows_, 'climber', cl, 'me', me);
end $function$;

CREATE OR REPLACE FUNCTION public.kr8_my_invited(p_uid uuid)
 RETURNS TABLE(friend uuid, joined_at timestamp with time zone, active_at timestamp with time zone)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select f.friend, f.joined_at, public.kr8_friend_active_at(f.friend, f.joined_at)
    from (select l.ref_id::uuid friend, min(l.created_at) joined_at from public.kr8_rings_ledger l
           where l.member_id = p_uid and l.reason = 'invite' and l.delta > 0
             and l.ref_id ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' group by 1) f $function$;

CREATE OR REPLACE FUNCTION public.kr8_week_friends(p_uid uuid, p_w0 timestamp with time zone)
 RETURNS integer
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select count(*)::int from public.kr8_my_invited(p_uid) i where i.active_at >= p_w0 and i.active_at < p_w0 + interval '7 days' $function$;

CREATE OR REPLACE FUNCTION public.kr8_friends_pending(p_uid uuid)
 RETURNS integer
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select count(*)::int from public.kr8_my_invited(p_uid) i where i.active_at is null and i.joined_at > now() - interval '14 days' $function$;

CREATE OR REPLACE FUNCTION public.kr8_rv5_scores(t0 timestamp with time zone, t1 timestamp with time zone, p_test boolean)
 RETURNS TABLE(member_id uuid, pts integer, views integer, vhearts integer, friends integer, last_at timestamp with time zone)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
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
$function$;

drop function if exists public.kr8_friend_task_days(uuid, timestamptz);
drop function if exists public.kr8_friend_active_in(uuid, timestamptz);
update public.kr8_rings_config set note = 'm321: an invited friend counts on the weekly board / prize gate once they opened Kring on this many Bangkok days (join day counts)' where key = 'rv_friend_active_days';
commit;
