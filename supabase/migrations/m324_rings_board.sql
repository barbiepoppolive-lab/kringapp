-- m324 (round 23, 7 Dec 2026, founder: ONE number everywhere, Kring Rings). NOT APPLIED. Needs m321 + m322. Undo: m324_rings_board_UNDO.sql.
--  * WEEKLY board ranks by Rings earned this week (kr8_week_board / _at Rings total; tie = who got there first). Close + cache follow.
--  * DAILY race ranks by Rings earned today (kr8_rings_window: counted member hearts + the same Rings-ledger kinds), >= 1 Ring
--    (rv_race_top_min = 1); daily close / Soi #1 / race_today follow kr8_rv_race.
--  * A NEW friend (invite row at the friend's face check) is worth rv5_pts_friend (25) Rings in total for the inviter: an
--    'invite_bonus' ledger row of 25 minus the invite Rings already paid, once per friend (unique member/reason/ref). Backfilled for
--    this week. Counted by kr8_invite_rings (weekly) and kr8_rings_window (daily). invite_welcome stays with the friend.
--  * The 50-Ring floor is dropped in revamp weeks (kr8_week_qualifies, kr8_close_week); the prize gate is 4 friends who stayed (m322).
--  * kr8_board_friends(): this week's new friends per member as 4 circles (photo, stayed = 3 task days, m322).
begin;

create or replace function public.kr8_rings_window(t0 timestamptz, t1 timestamptz, p_test boolean)
returns table(member_id uuid, rings integer, last_at timestamptz)
language sql stable security definer set search_path to 'public', 'pg_temp' as $$
  with h as (select h.author m, sum(h.rings)::int n, max(h.at) at from public.kr8_rv_hearts(t0, t1, p_test) h where h.counted group by 1),
  l as (select l.member_id m, sum(l.delta)::int n, max(l.created_at) at from public.kr8_rings_ledger l
         where l.created_at >= t0 and l.created_at < t1 and l.reason in ('task', 'ask_open', 'ask_award', 'daily_top', 'daily_climb', 'twin_reveal', 'hello_reply', 'daily_set', 'luck', 'answer_back', 'q_answered', 'rv_streak', 'visitor_heart', 'reach_quest', 'reach_top', 'friends3', 'invite', 'invite_post', 'invite_welcome', 'invite_bonus')
           and public.kr8_is_test_member(l.member_id) = p_test group by 1),
  u as (select h.m, h.n, h.at from h union all select l.m, l.n, l.at from l)
  select u.m, sum(u.n)::int, max(u.at) from u group by u.m
$$;
revoke all on function public.kr8_rings_window(timestamptz, timestamptz, boolean) from public, anon, authenticated;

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
  -- m324 (founder): the daily race ranks by Rings earned today (>= 1), tie = who got there first
  return query
  select w.member_id, w.rings, 0, 0, w.last_at, m.member_no,
         (row_number() over (order by w.rings desc, w.last_at asc nulls last, m.member_no asc))::int
    from public.kr8_rings_window(d0, least(coalesce(p_asof, d1), d1), p_test) w join public.kr8_members m on m.user_id = w.member_id
   where w.rings >= 1 and coalesce(m.verified, false) and not m.ghost and not public.kr8_is_team(w.member_id)
     and not public.kr8_minor_held(w.member_id)
     and not exists (select 1 from public.kr8_prize_bans x where x.user_id = w.member_id and x.scope = 'all');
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
  tk as (select l.member_id author, sum(l.delta)::int rings, min(l.created_at) first_at, max(l.created_at) last_at
         from public.kr8_rings_ledger l
         where (l.reason in ('task', 'ask_open', 'ask_award', 'daily_top', 'daily_climb', 'twin_reveal', 'hello_reply')
                or (public.kr8_rv_week(p_w0) and l.reason in ('daily_set', 'luck', 'answer_back', 'q_answered', 'rv_streak', 'visitor_heart', 'reach_quest', 'reach_top', 'friends3'))) and l.created_at >= p_w0 and l.created_at < p_w0 + interval '7 days'
           and public.kr8_is_test_member(l.member_id) = p_test
         group by l.member_id),
  u as (select coalesce(m.author, tk.author) author, coalesce(m.rings, 0) + coalesce(tk.rings, 0) rings,
               coalesce(m.first_at, tk.first_at) first_at, coalesce(m.reels, '[]'::jsonb) reels, tk.last_at
        from m full join tk on tk.author = m.author),
  t as (select u.author, u.rings + case when p_test then 0 else public.kr8_invite_rings(u.author, p_w0, p_w0 + interval '7 days') end rings,
               u.first_at, u.reels, u.last_at from u)
  select t.author, t.rings, (row_number() over (order by t.rings desc, t.last_at asc nulls last, t.first_at asc, mm.member_no asc))::int, t.first_at, t.reels   -- m324: ONE number, Rings (tie: who got there first)
  from t join public.kr8_members mm on mm.user_id = t.author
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
  tk as (select l.member_id author, sum(l.delta)::int rings, min(l.created_at) first_at, max(l.created_at) last_at
         from public.kr8_rings_ledger l
         where (l.reason in ('task', 'ask_open', 'ask_award', 'twin_reveal', 'hello_reply')
                or (public.kr8_rv_week(p_w0) and l.reason in ('daily_set', 'luck', 'answer_back', 'q_answered', 'rv_streak', 'visitor_heart', 'reach_quest', 'reach_top', 'friends3'))) and l.created_at >= p_w0 and l.created_at < least(p_asof, p_w0 + interval '7 days')
           and public.kr8_is_test_member(l.member_id) = p_test
         group by l.member_id),
  u as (select coalesce(m.author, tk.author) author, coalesce(m.rings, 0) + coalesce(tk.rings, 0) rings,
               coalesce(m.first_at, tk.first_at) first_at, coalesce(m.reels, '[]'::jsonb) reels, tk.last_at
        from m full join tk on tk.author = m.author),
  t as (select u.author, u.rings + case when p_test then 0 else public.kr8_invite_rings(u.author, p_w0, least(p_asof, p_w0 + interval '7 days')) end rings,
               u.first_at, u.reels, u.last_at from u)
  select t.author, t.rings, (row_number() over (order by t.rings desc, t.last_at asc nulls last, t.first_at asc, mm.member_no asc))::int, t.first_at, t.reels   -- m324: ONE number, Rings (tie: who got there first)
  from t join public.kr8_members mm on mm.user_id = t.author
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
       where l.member_id = p_user and l.reason in ('invite', 'invite_welcome', 'invite_post', 'invite_bonus') and l.created_at >= greatest(p_from, coalesce(public.kr8_paid_until(p_user), '-infinity')) and l.created_at < p_to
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
  select (public.kr8_rv5_week(p_w0) or coalesce(p_rings, 0) >= coalesce(p_floor, 0))   -- m324: no Rings floor in revamp weeks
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
      where r.week = wk and r.is_test = p_test and public.kr8_prize_for(r.rank) > 0 and (public.kr8_rv5_week(w0) or r.rings >= flr)   -- m324: no 50-Ring floor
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

-- the ledger's reason list gets 'invite_bonus' (kept on UNDO: the rows stay in the wallet)
do $c$ declare d text; begin
  select pg_get_constraintdef(c.oid) into d from pg_constraint c where c.conname = 'kr8_rings_ledger_reason_check' and c.conrelid = 'public.kr8_rings_ledger'::regclass;
  if d is not null and position('invite_bonus' in d) = 0 then
    if (length(d) - length(replace(d, '::text]', ''))) / 7 <> 1 then raise exception 'm324: unexpected reason check %', left(d, 120); end if;
    execute 'alter table public.kr8_rings_ledger drop constraint kr8_rings_ledger_reason_check';
    execute 'alter table public.kr8_rings_ledger add constraint kr8_rings_ledger_reason_check ' || replace(d, '::text]', '::text, ''invite_bonus''::text]');
  end if;
end $c$;

-- the friend top-up: 25 in total per new friend (invite + invite_bonus), once
create or replace function public.kr8_invite_bonus_trg() returns trigger
language plpgsql security definer set search_path to 'public', 'pg_temp' as $$
declare tot int := public.kr8_rcfg('rv5_pts_friend', 25);
begin
  if new.reason = 'invite' and new.delta > 0 and new.delta < tot and public.kr8_rv_on() then
    insert into public.kr8_rings_ledger (member_id, delta, reason, ref_id, created_at)
    values (new.member_id, tot - new.delta, 'invite_bonus', new.ref_id, new.created_at) on conflict do nothing;
  end if;
  return null;
exception when others then return null;   -- never block the invite Rings
end $$;
revoke all on function public.kr8_invite_bonus_trg() from public, anon, authenticated;
drop trigger if exists kr8_invite_bonus on public.kr8_rings_ledger;
create trigger kr8_invite_bonus after insert on public.kr8_rings_ledger for each row when (new.reason = 'invite') execute function public.kr8_invite_bonus_trg();
-- backfill this week (idempotent)
insert into public.kr8_rings_ledger (member_id, delta, reason, ref_id, created_at)
select l.member_id, public.kr8_rcfg('rv5_pts_friend', 25) - l.delta, 'invite_bonus', l.ref_id, l.created_at
  from public.kr8_rings_ledger l
 where l.reason = 'invite' and l.delta > 0 and l.delta < public.kr8_rcfg('rv5_pts_friend', 25) and l.created_at >= public.kr8_week_start(now())
on conflict do nothing;

-- circles: this week's NEW friends per member (joined = invite row this week; stayed = 3 task days this week, m322)
create or replace function public.kr8_board_friends() returns jsonb
language plpgsql stable security definer set search_path to 'public', 'pg_temp' as $$
declare uid uuid := auth.uid(); w0 timestamptz := public.kr8_week_start(now()); t boolean; r jsonb;
begin
  if uid is null then raise exception 'KR8_SIGN_IN'; end if;
  t := public.kr8_is_test_member(uid);
  select coalesce(jsonb_agg(jsonb_build_object('user_id', x.inviter, 'friends', x.fr)), '[]'::jsonb) into r from (
    select f.inviter, jsonb_agg(jsonb_build_object('photo', f.photo, 'stayed', f.stayed) order by f.stayed desc, f.at) fr from (
      select l.member_id inviter, fm.photo, l.created_at at, public.kr8_friend_active_in(fm.user_id, w0) is not null stayed,
             row_number() over (partition by l.member_id order by (public.kr8_friend_active_in(fm.user_id, w0) is not null) desc, l.created_at) n
        from public.kr8_rings_ledger l join public.kr8_members fm on fm.user_id::text = l.ref_id
       where l.reason = 'invite' and l.delta > 0 and l.created_at >= w0 and l.created_at < w0 + interval '7 days'
         and public.kr8_is_test_member(l.member_id) = t and not public.kr8_is_blocked(uid, l.member_id)) f
     where f.n <= 4 group by f.inviter) x;
  return jsonb_build_object('rows', r);
end $$;
revoke all on function public.kr8_board_friends() from public, anon;
grant execute on function public.kr8_board_friends() to authenticated;

update public.kr8_rings_config set value = 1 where key = 'rv_race_top_min';
commit;
