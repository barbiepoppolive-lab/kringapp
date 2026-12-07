-- m324_rings_board_UNDO.sql: back to before m324 (live definitions read 7 Dec 2026). The invite_bonus Rings rows stay in the
-- wallet (the ledger is append-only); they stop counting on the boards because kr8_invite_rings / kr8_rings_window go back.
begin;
drop trigger if exists kr8_invite_bonus on public.kr8_rings_ledger;
drop function if exists public.kr8_invite_bonus_trg();
drop function if exists public.kr8_board_friends();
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
  with rt as (select l.member_id m, sum(l.delta)::int n from public.kr8_rings_ledger l
               where l.created_at >= d0 and l.created_at < least(coalesce(p_asof, d1), d1) group by 1)
  select s.member_id, s.pts, s.views, s.vhearts, s.last_at, m.member_no,
         (row_number() over (order by s.pts desc, coalesce(rt.n, 0) desc, s.last_at asc nulls last, m.member_no asc))::int
    from public.kr8_rv5_scores(d0, least(coalesce(p_asof, d1), d1), p_test) s join public.kr8_members m on m.user_id = s.member_id
    left join rt on rt.m = s.member_id
   where s.pts > 0 and coalesce(m.verified, false) and not m.ghost and not public.kr8_is_team(s.member_id)
     and not public.kr8_minor_held(s.member_id)
     and not exists (select 1 from public.kr8_prize_bans x where x.user_id = s.member_id and x.scope = 'all');
end $function$;

CREATE OR REPLACE FUNCTION public.kr8_week_board(p_w0 timestamp with time zone, p_test boolean)
 RETURNS TABLE(member_id uuid, rings integer, rk integer, first_at timestamp with time zone, reels jsonb)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  with s as (select * from public.kr8_reel_scores_adj(p_w0, p_w0 + interval '7 days', p_w0 + interval '7 days', p_test) where not public.kr8_rv_week(p_w0)),
  r as (select s.*, row_number() over (partition by s.author order by s.score desc, s.posted_at asc, s.post_id) n,
               row_number() over (partition by s.author, (s.posted_at at time zone 'Asia/Bangkok')::date
                                  order by s.score desc, s.posted_at asc, s.post_id) dn
          from s),
  m as (select r.author, sum(r.score)::int rings, min(r.posted_at) filter (where r.n = 1) first_at, jsonb_agg(r.post_id order by r.n) reels
        from r
        where case when public.kr8_board_v2(p_w0) then r.dn = 1 and (r.n = 1 or r.score > 0)
                   else r.n <= greatest(public.kr8_rcfg('best_reels', 2), 1) and (r.n = 1 or r.score > 0) end
        group by r.author
        union all   -- m314 Rings v3: counted hearts
        select x.author, x.rings, x.first_at, x.reels from public.kr8_rv_board_hearts(p_w0, p_w0 + interval '7 days', p_test) x
         where public.kr8_rv_week(p_w0)),
  tk as (select l.member_id author, sum(l.delta)::int rings, min(l.created_at) first_at
         from public.kr8_rings_ledger l
         where (l.reason in ('task', 'ask_open', 'ask_award', 'daily_top', 'daily_climb', 'twin_reveal', 'hello_reply')
                or (public.kr8_rv_week(p_w0) and l.reason in ('daily_set', 'luck', 'answer_back', 'q_answered', 'rv_streak', 'visitor_heart', 'reach_quest', 'reach_top', 'friends3'))) and l.created_at >= p_w0 and l.created_at < p_w0 + interval '7 days'
           and public.kr8_is_test_member(l.member_id) = p_test
         group by l.member_id),
  u as (select coalesce(m.author, tk.author) author, coalesce(m.rings, 0) + coalesce(tk.rings, 0) rings,
               coalesce(m.first_at, tk.first_at) first_at, coalesce(m.reels, '[]'::jsonb) reels
        from m full join tk on tk.author = m.author),
  t as (select u.author, u.rings + case when p_test then 0 else public.kr8_invite_rings(u.author, p_w0, p_w0 + interval '7 days') end rings,
               u.first_at, u.reels from u)
  select t.author, t.rings, (row_number() over (order by case when public.kr8_rv5_week(p_w0) then coalesce(z.pts, 0) else t.rings end desc,
                                                  case when public.kr8_rv5_week(p_w0) then z.last_at end asc nulls last,
                                                  t.rings desc, t.first_at asc, mm.member_no asc))::int, t.first_at, t.reels   -- m318: reach ranks revamp weeks
  from t join public.kr8_members mm on mm.user_id = t.author
  left join public.kr8_rv5_scores(p_w0, p_w0 + interval '7 days', p_test) z on z.member_id = t.author
  where not public.kr8_minor_held(t.author)
    and (coalesce(mm.verified, false) or p_test)   -- m188 (founder 21 Nov): only face-verified members are on the board
    and not coalesce(mm.ghost, false)              -- m206 (founder 24 Nov): a ghost is never ranked
    and not exists (select 1 from public.kr8_prize_bans b where b.user_id = t.author and b.scope = 'all')
$function$;

CREATE OR REPLACE FUNCTION public.kr8_week_board_at(p_w0 timestamp with time zone, p_asof timestamp with time zone, p_test boolean)
 RETURNS TABLE(member_id uuid, rings integer, rk integer, first_at timestamp with time zone, reels jsonb)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  with s as (select * from public.kr8_reel_scores_adj(p_w0, p_w0 + interval '7 days', least(p_asof, p_w0 + interval '7 days'), p_test) where not public.kr8_rv_week(p_w0)),
  r as (select s.*, row_number() over (partition by s.author order by s.score desc, s.posted_at asc, s.post_id) n,
               row_number() over (partition by s.author, (s.posted_at at time zone 'Asia/Bangkok')::date
                                  order by s.score desc, s.posted_at asc, s.post_id) dn
          from s),
  m as (select r.author, sum(r.score)::int rings, min(r.posted_at) filter (where r.n = 1) first_at, jsonb_agg(r.post_id order by r.n) reels
        from r
        where case when public.kr8_board_v2(p_w0) then r.dn = 1 and (r.n = 1 or r.score > 0)
                   else r.n <= greatest(public.kr8_rcfg('best_reels', 2), 1) and (r.n = 1 or r.score > 0) end
        group by r.author
        union all   -- m314 Rings v3: counted hearts
        select x.author, x.rings, x.first_at, x.reels from public.kr8_rv_board_hearts(p_w0, least(p_asof, p_w0 + interval '7 days'), p_test) x
         where public.kr8_rv_week(p_w0)),
  tk as (select l.member_id author, sum(l.delta)::int rings, min(l.created_at) first_at
         from public.kr8_rings_ledger l
         where (l.reason in ('task', 'ask_open', 'ask_award', 'twin_reveal', 'hello_reply')
                or (public.kr8_rv_week(p_w0) and l.reason in ('daily_set', 'luck', 'answer_back', 'q_answered', 'rv_streak', 'visitor_heart', 'reach_quest', 'reach_top', 'friends3'))) and l.created_at >= p_w0 and l.created_at < least(p_asof, p_w0 + interval '7 days')
           and public.kr8_is_test_member(l.member_id) = p_test
         group by l.member_id),
  u as (select coalesce(m.author, tk.author) author, coalesce(m.rings, 0) + coalesce(tk.rings, 0) rings,
               coalesce(m.first_at, tk.first_at) first_at, coalesce(m.reels, '[]'::jsonb) reels
        from m full join tk on tk.author = m.author),
  t as (select u.author, u.rings + case when p_test then 0 else public.kr8_invite_rings(u.author, p_w0, least(p_asof, p_w0 + interval '7 days')) end rings,
               u.first_at, u.reels from u)
  select t.author, t.rings, (row_number() over (order by case when public.kr8_rv5_week(p_w0) then coalesce(z.pts, 0) else t.rings end desc,
                                                  case when public.kr8_rv5_week(p_w0) then z.last_at end asc nulls last,
                                                  t.rings desc, t.first_at asc, mm.member_no asc))::int, t.first_at, t.reels   -- m318: reach ranks revamp weeks
  from t join public.kr8_members mm on mm.user_id = t.author
  left join public.kr8_rv5_scores(p_w0, least(p_asof, p_w0 + interval '7 days'), p_test) z on z.member_id = t.author
  where not public.kr8_minor_held(t.author)
    and (coalesce(mm.verified, false) or p_test)   -- m188 (founder 21 Nov): only face-verified members are on the board
    and not coalesce(mm.ghost, false)              -- m206 (founder 24 Nov): a ghost is never ranked
    and not exists (select 1 from public.kr8_prize_bans b where b.user_id = t.author and b.scope = 'all')
$function$;

CREATE OR REPLACE FUNCTION public.kr8_invite_rings(p_user uuid, p_from timestamp with time zone, p_to timestamp with time zone)
 RETURNS integer
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select case when p_from >= public.kr8_v3_from() and not public.kr8_rv_week(p_from) and p_to - p_from <= interval '7 days' then (
      with w as (select coalesce(sum(l.delta), 0)::int s from public.kr8_rings_ledger l
                  where l.member_id = p_user and l.reason = 'invite_welcome' and l.created_at >= greatest(p_from, coalesce(public.kr8_paid_until(p_user), '-infinity')) and l.created_at < p_to
                    and l.ref_id ~ '^[0-9a-f-]{36}$' and public.kr8_invite_pair_ok(l.ref_id::uuid, l.member_id)),
           fr as (select l.ref_id::uuid friend, l.delta, l.created_at from public.kr8_rings_ledger l
                   where l.member_id = p_user and l.reason in ('invite', 'invite_post') and l.created_at >= greatest(p_from, coalesce(public.kr8_paid_until(p_user), '-infinity')) and l.created_at < p_to
                     and l.ref_id ~ '^[0-9a-f-]{36}$' and public.kr8_invite_pair_ok(l.member_id, l.ref_id::uuid)),
           top as (select friend from fr group by friend order by min(created_at), friend limit greatest(public.kr8_rcfg('friend_week_max', 5), 0))
      select w.s + coalesce((select sum(fr.delta) from fr where fr.friend in (select friend from top)), 0)::int from w)
    else (
      select coalesce(sum(l.delta), 0)::int from public.kr8_rings_ledger l
       where l.member_id = p_user and l.reason in ('invite', 'invite_welcome', 'invite_post') and l.created_at >= greatest(p_from, coalesce(public.kr8_paid_until(p_user), '-infinity')) and l.created_at < p_to
         and l.ref_id ~ '^[0-9a-f-]{36}$'
         and case when l.reason = 'invite_welcome' then public.kr8_invite_pair_ok(l.ref_id::uuid, l.member_id)
                  else public.kr8_invite_pair_ok(l.member_id, l.ref_id::uuid) end) end
$function$;

CREATE OR REPLACE FUNCTION public.kr8_week_qualifies(p_rings integer, p_friends integer, p_floor integer, p_w0 timestamp with time zone)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select coalesce(p_rings, 0) >= coalesce(p_floor, 0)
     and (not public.kr8_rv5_week(p_w0) or coalesce(p_friends, 0) >= public.kr8_rcfg('rv_week_min_friends', 4)) $function$;

CREATE OR REPLACE FUNCTION public.kr8_close_week(p_week date DEFAULT NULL::date, p_test boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare w0 timestamptz; wk date; n_rank int := 0; n_prize int := 0; posters int; flr int := public.kr8_rcfg('min_rings_for_paid_seat', 25);
        first_run boolean := false;
begin
  w0 := case when p_week is null then public.kr8_week_start(now()) - interval '7 days' else (p_week::timestamp at time zone 'Asia/Bangkok') end;
  if extract(isodow from (w0 at time zone 'Asia/Bangkok')) <> 1 then raise exception 'KR8_NOT_MONDAY'; end if;
  if now() < w0 + interval '7 days' then raise exception 'KR8_WEEK_OPEN'; end if;
  wk := (w0 at time zone 'Asia/Bangkok')::date;
  perform pg_advisory_xact_lock(hashtext('kr8_close_week:' || wk::text || ':' || p_test::text));
  if not exists (select 1 from public.kr8_week_closed where week = wk and is_test = p_test) then
    first_run := true;
    perform public.kr8_refresh_links(null);
    posters := public.kr8_week_posters(w0, p_test);
    insert into public.kr8_week_closed (week, is_test, posters) values (wk, p_test, posters);
    insert into public.kr8_week_results (week, is_test, rank, member_id, rings, reels)
    select wk, p_test, b.rk, b.member_id, b.rings, b.reels
    from public.kr8_week_board(w0, p_test) b where b.rk <= greatest(public.kr8_rcfg('board_size', 10), public.kr8_paid_ranks());
    if posters >= public.kr8_rcfg('min_posters_for_payout', 0) then
      insert into public.kr8_prizes (member_id, kind, week, rank, amount_thb, rings, is_test)
      select r.member_id, 'weekly', wk, r.rank, public.kr8_prize_for(r.rank), r.rings, p_test
      from public.kr8_week_results r
      where r.week = wk and r.is_test = p_test and public.kr8_prize_for(r.rank) > 0 and r.rings >= flr
        and public.kr8_week_qualifies(r.rings, public.kr8_week_friends(r.member_id, w0), flr, w0)   -- m320: + 4 friends joined
      on conflict do nothing;
      get diagnostics n_prize = row_count;
    end if;
  end if;
  select count(*) into n_rank from public.kr8_week_results where week = wk and is_test = p_test;
  return jsonb_build_object('week', wk, 'first_run', first_run, 'ranked', n_rank, 'prizes_created', n_prize,
    'posters', (select c.posters from public.kr8_week_closed c where c.week = wk and c.is_test = p_test),
    'prizes_total', (select count(*) from public.kr8_prizes where kind = 'weekly' and week = wk and is_test = p_test));
end $function$;

drop function if exists public.kr8_rings_window(timestamptz, timestamptz, boolean);
update public.kr8_rings_config set value = 2 where key = 'rv_race_top_min';
commit;
