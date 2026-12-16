-- m401 · daily race closes at 20:00 Bangkok, not midnight (founder 13 Dec 2026). Run AFTER m400_daily_rules.sql and BEFORE m400_daily_rules_GO.sql.
-- ADDITIVE: one config key + new helpers + the m400 functions re-created with the race window. Nothing is switched on here.
--   * Race day D = the window from 20:00 Bangkok on D-1 to 20:00 Bangkok on D (key daily2_close_hour, 1..24; 24 = the old midnight close).
--     Rings, the friend half/full icon ("today"), best post candidates and votes all use this window.
--   * The first race (Mon 14 Dec) starts at switch-on: the GO script sets daily2_from = the switch-on time and every window starts no earlier.
--   * Daily set / tasks still reset at midnight (untouched). Rings earned 20:00–24:00 count in the NEXT race.
--   * Settle cron 20:05 Bangkok (13:05 UTC) — set in m400_daily_rules_GO.sql. Best post +10 Rings credited at settle; the Kaew & Mango pick
--     counts only when made before 20:00 (picks/unpicks always write to the race that is open now).
-- UNDO: m401_daily2_close_20_UNDO.sql (sets daily2_close_hour = 24, which is exactly the m400 midnight behaviour).

insert into public.kr8_rings_config (key, value, note) values
  ('daily2_close_hour', 20, 'm401: the daily race closes at this hour Bangkok (20 = 8 pm; 24 = midnight). Race D = (D-1) HH:00 → D HH:00')
on conflict (key) do nothing;

-- close hour, clamped to 1..24
create or replace function public.kr8_d2_close_hour() returns int language sql stable set search_path = public, pg_temp as $$
  select least(greatest(public.kr8_rcfg('daily2_close_hour', 20), 1), 24) $$;
-- the race day a moment belongs to (after HH:00 Bangkok = the next day's race)
create or replace function public.kr8_d2_day(p_at timestamptz) returns date language sql stable set search_path = public, pg_temp as $$
  select ((p_at at time zone 'Asia/Bangkok') + make_interval(hours => 24 - public.kr8_d2_close_hour()))::date $$;
-- the window of race day D: [start, end). The start never goes before daily2_from (the first race starts at switch-on)
create or replace function public.kr8_d2_bounds(p_day date, out d0 timestamptz, out d1 timestamptz) language sql stable set search_path = public, pg_temp as $$
  select greatest(((p_day - 1)::timestamp + make_interval(hours => public.kr8_d2_close_hour())) at time zone 'Asia/Bangkok',
                  to_timestamp(least(public.kr8_rcfg('daily2_from', 0), 4102444800))),
         ((p_day)::timestamp + make_interval(hours => public.kr8_d2_close_hour())) at time zone 'Asia/Bangkok' $$;
create or replace function public.kr8_d2_from_day() returns date language sql stable set search_path = public, pg_temp as $$
  select public.kr8_d2_day(to_timestamp(public.kr8_rcfg('daily2_from', 2147483647))) $$;

create or replace function public.kr8_d2_rings(p_day date, p_test boolean)
returns table (member_id uuid, rings int, last_at timestamptz, member_no int)
language sql stable set search_path = public, pg_temp as $$
  with b as (select * from public.kr8_d2_bounds(p_day)),
  s as (select l.member_id, sum(l.delta)::int rings, max(l.created_at) last_at
          from public.kr8_rings_ledger l, b
         where l.created_at >= b.d0 and l.created_at < b.d1 and l.reason not in ('daily_top', 'daily_climb')
         group by l.member_id having sum(l.delta) > 0)
  select s.member_id, s.rings, s.last_at, m.member_no
    from s join public.kr8_members m on m.user_id = s.member_id
   where public.kr8_is_test_member(s.member_id) = p_test and public.kr8_rv_ok_member(s.member_id) $$;

-- friend icon in the race window: half = a new member joined in the window with their link and passed the face check; full = that friend
-- also finished a Daily set in the window (the set itself still resets at midnight) or earned daily2_friend_rings Rings in the window
create or replace function public.kr8_d2_friends(p_day date, p_test boolean)
returns table (member_id uuid, half boolean, full_icon boolean, n int)
language sql stable set search_path = public, pg_temp as $$
  with b as (select * from public.kr8_d2_bounds(p_day)),
  f as (select public.kr8_duo_inviter_of(m.user_id) inv,
               exists (select 1 from public.kr8_rings_ledger l where l.member_id = m.user_id and l.reason = 'daily_set' and l.created_at >= b.d0 and l.created_at < b.d1)
               or coalesce((select sum(l.delta) from public.kr8_rings_ledger l where l.member_id = m.user_id and l.created_at >= b.d0 and l.created_at < b.d1), 0)
                  >= public.kr8_rcfg('daily2_friend_rings', 12) full_
          from public.kr8_members m, b
         where m.created_at >= b.d0 and m.created_at < b.d1 and m.ref_code is not null
           and public.kr8_is_test_member(m.user_id) = p_test and public.kr8_rv_ok_member(m.user_id))
  select f.inv, true, bool_or(f.full_), count(*)::int from f where f.inv is not null group by f.inv $$;

-- best post candidates posted in the window; votes counted until the window closes
create or replace function public.kr8_best_post_cands(p_day date, p_test boolean)
returns table (kind text, ref_id uuid, author uuid, body text, votes int, picked boolean, score numeric, created_at timestamptz)
language sql stable set search_path = public, pg_temp as $$
  with b as (select * from public.kr8_d2_bounds(p_day)),
  c as (
    select 'answer'::text kind, a.id ref_id, a.author, a.body, a.created_at,
           (select count(distinct v.user_id) from public.kr8_ask_votes v join public.kr8_members vm on vm.user_id = v.user_id
             where v.target_kind = 'a' and v.target_id = a.id and v.value > 0 and v.user_id <> a.author and v.created_at < b.d1
               and coalesce(vm.verified, false) and not coalesce(vm.ghost, false))::int votes
      from public.kr8_ask_answers a, b
     where a.parent_id is null and not coalesce(a.hidden, false) and a.created_at >= b.d0 and a.created_at < b.d1
    union all
    select 'question', p.id, p.author, p.body, p.created_at,
           (select count(distinct v.user_id) from public.kr8_ask_votes v join public.kr8_members vm on vm.user_id = v.user_id
             where v.target_kind = 'q' and v.target_id = p.id and v.value > 0 and v.user_id <> p.author and v.created_at < b.d1
               and coalesce(vm.verified, false) and not coalesce(vm.ghost, false))::int
      from public.kr8_posts p, b
     where p.kind = 'ask' and p.status = 'approved' and not p.hidden and p.created_at >= b.d0 and p.created_at < b.d1
    union all
    select 'soi', p.id, p.author, p.body, p.created_at,
           (select count(distinct l.user_id) from public.kr8_post_likes l join public.kr8_members vm on vm.user_id = l.user_id
             where l.post_id = p.id and l.user_id <> p.author and l.created_at < b.d1 and coalesce(vm.verified, false) and not coalesce(vm.ghost, false))::int
      from public.kr8_posts p, b
     where p.kind = 'soi' and p.status = 'approved' and not p.hidden and p.created_at >= b.d0 and p.created_at < b.d1
    union all
    select 'reason', r.id, r.member_id, r.free_text, r.created_at, greatest(coalesce(r.ups, 0), 0)
      from public.kr8_task_vote_reasons r, b
     where r.created_at >= b.d0 and r.created_at < b.d1 and char_length(btrim(coalesce(r.free_text, ''))) >= 3),
  e as (select c.* from c join public.kr8_members m on m.user_id = c.author
         where public.kr8_is_test_member(c.author) = p_test and public.kr8_rv_ok_member(c.author)),
  k as (select bp.kind, bp.ref_id from public.kr8_best_post_picks bp, b where bp.day = p_day and not p_test and bp.picked_at < b.d1)
  select e.kind, e.ref_id, e.author, left(e.body, 200), e.votes,
         exists (select 1 from k where k.kind = e.kind and k.ref_id = e.ref_id),
         round(0.5 * case when max(e.votes) over () > 0 then e.votes::numeric / max(e.votes) over () else 0 end
             + 0.5 * case when exists (select 1 from k where k.kind = e.kind and k.ref_id = e.ref_id) then 1 else 0 end, 4),
         e.created_at
    from e $$;

revoke all on function public.kr8_d2_close_hour(), public.kr8_d2_day(timestamptz), public.kr8_d2_bounds(date), public.kr8_d2_from_day(),
  public.kr8_d2_rings(date, boolean), public.kr8_d2_friends(date, boolean), public.kr8_best_post_cands(date, boolean) from public, anon, authenticated;

-- ───────── member read: today's race (board) ─────────
create or replace function public.kr8_race_v2(p_day date default null)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare uid uuid := auth.uid(); d date := coalesce(p_day, public.kr8_d2_day(now())); t boolean; fin boolean; seats_ jsonb; rows_ jsonb; me jsonb;
        racing int; ns int := public.kr8_rcfg('daily2_seats', 12); prizes jsonb; best jsonb; yb jsonb;
begin
  if uid is null then raise exception 'KR8_SIGN_IN'; end if;
  if d > public.kr8_d2_day(now()) or d < public.kr8_d2_day(now()) - 7 then raise exception 'KR8_BAD_DAY'; end if;
  if not public.kr8_d2_on(uid) or (public.kr8_rcfg('daily_rules_v2', 0) = 1 and d < public.kr8_d2_from_day() and not public.kr8_is_test_member(uid)) then
    return jsonb_build_object('on', false, 'day', d);
  end if;
  t := public.kr8_is_test_member(uid);
  fin := exists (select 1 from public.kr8_daily2_runs r where r.day = d and r.is_test = t);
  create temp table if not exists _d2 (seat int, member_id uuid, rings int, thb int, half boolean, full_icon boolean, race_rank int) on commit drop;
  truncate _d2;
  if fin then
    insert into _d2 select r.seat, r.member_id, r.rings, r.thb, r.half, r.full_icon, r.race_rank from public.kr8_daily2_results r where r.day = d and r.is_test = t;
  else
    insert into _d2 select s.seat, s.member_id, s.rings, s.thb, s.half, s.full_icon, s.race_rank from public.kr8_d2_seats(d, t) s;
  end if;
  select count(*) into racing from _d2;
  select coalesce(jsonb_agg(greatest(public.kr8_rcfg('daily2_thb_' || g, 0), 0) order by g), '[]'::jsonb) into prizes from generate_series(1, ns) g;
  -- every row: seated first (by seat), then the rest by race order; capped at 60 (+ my own row)
  select coalesce(jsonb_agg(jsonb_build_object('seat', x.seat, 'rank', x.race_rank, 'rings', x.rings, 'thb', x.thb, 'half', x.half, 'full', x.full_icon,
            'me', x.member_id = uid,
            'member', jsonb_build_object('id', m.user_id,
                                         'name', case when public.kr8_is_blocked(uid, x.member_id) then null else m.first_name end,
                                         'photo', case when public.kr8_is_blocked(uid, x.member_id) then null else m.photo end))
            order by x.seat nulls last, x.race_rank), '[]'::jsonb)
    into rows_
    from (select * from _d2 order by seat nulls last, race_rank limit 60) x join public.kr8_members m on m.user_id = x.member_id;
  if not exists (select 1 from jsonb_array_elements(rows_) e(v) where (e.v->>'me')::boolean) then
    select jsonb_build_object('seat', x.seat, 'rank', x.race_rank, 'rings', x.rings, 'thb', x.thb, 'half', x.half, 'full', x.full_icon) into me from _d2 x where x.member_id = uid;
    if me is null then
      select jsonb_build_object('seat', null, 'rank', null, 'rings', coalesce((select r.rings from public.kr8_d2_rings(d, t) r where r.member_id = uid), 0),
                                'thb', 0, 'half', coalesce(f.half, false), 'full', coalesce(f.full_icon, false))
        into me from (select 1) z left join public.kr8_d2_friends(d, t) f on f.member_id = uid;
    end if;
  else
    select e.v into me from jsonb_array_elements(rows_) e(v) where (e.v->>'me')::boolean limit 1;
  end if;
  -- best post: this race's leaders (votes so far; the Kaew & Mango pick is never shown before the close) and yesterday's winner
  select coalesce(jsonb_agg(jsonb_build_object('kind', c.kind, 'votes', c.votes, 'body', left(c.body, 140),
            'member', jsonb_build_object('id', m.user_id, 'name', m.first_name, 'photo', m.photo)) order by c.votes desc, c.created_at), '[]'::jsonb)
    into best
    from (select * from public.kr8_best_post_cands(d, t) where votes > 0 order by votes desc, created_at limit 3) c join public.kr8_members m on m.user_id = c.author;
  select r.best into yb from public.kr8_daily2_runs r where r.day = d - 1 and r.is_test = t;
  return jsonb_build_object('on', true, 'v', 2, 'day', d, 'final', fin,
    'closes_at', (select b.d1 from public.kr8_d2_bounds(d) b), 'close_hour', public.kr8_d2_close_hour(),
    'racing', racing, 'seats', ns, 'full_seats', public.kr8_rcfg('daily2_full_seats', 5), 'prizes', prizes,
    'friend_rings', public.kr8_rcfg('daily2_friend_rings', 12), 'rows', rows_, 'me', me,
    'best', jsonb_build_object('rings', public.kr8_rcfg('best_post_rings', 10), 'today', best, 'yesterday', yb));
end $$;
revoke all on function public.kr8_race_v2(date) from public, anon;
grant execute on function public.kr8_race_v2(date) to authenticated;

-- ───────── admin: Kaew & Mango best-post pick ─────────
create or replace function public.kr8_best_post_admin(p_day date default null)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare d date := coalesce(p_day, public.kr8_d2_day(now())); rows_ jsonb; w jsonb;
begin
  if auth.uid() is null or not public.kr8_is_admin() then raise exception 'KR8_ADMIN_ONLY'; end if;
  select coalesce(jsonb_agg(jsonb_build_object('kind', c.kind, 'id', c.ref_id, 'body', c.body, 'votes', c.votes, 'picked', c.picked, 'score', c.score,
            'at', c.created_at, 'member', jsonb_build_object('id', m.user_id, 'name', m.first_name, 'no', m.member_no)) order by c.picked desc, c.votes desc, c.created_at), '[]'::jsonb)
    into rows_
    from (select * from public.kr8_best_post_cands(d, false) order by picked desc, votes desc, created_at limit 40) c join public.kr8_members m on m.user_id = c.author;
  select to_jsonb(x) into w from public.kr8_best_post_winner(d, false) x;
  return jsonb_build_object('day', d, 'on', public.kr8_rcfg('daily_rules_v2', 0) = 1, 'open', d = public.kr8_d2_day(now()),
    'closes_at', (select b.d1 from public.kr8_d2_bounds(d) b), 'close_hour', public.kr8_d2_close_hour(), 'rings', public.kr8_rcfg('best_post_rings', 10),
    'pick', (select to_jsonb(p) from public.kr8_best_post_picks p where p.day = d), 'leader', w, 'rows', rows_);
end $$;

create or replace function public.kr8_best_post_pick(p_kind text, p_id uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare uid uuid := auth.uid(); d date := public.kr8_d2_day(now()); prev jsonb;
begin
  if uid is null or not public.kr8_is_admin() then raise exception 'KR8_ADMIN_ONLY'; end if;
  if not exists (select 1 from public.kr8_best_post_cands(d, false) c where c.kind = p_kind and c.ref_id = p_id) then raise exception 'KR8_NOT_A_CANDIDATE_TODAY'; end if;
  select to_jsonb(p) into prev from public.kr8_best_post_picks p where p.day = d;
  insert into public.kr8_best_post_picks (day, kind, ref_id, picked_by, picked_at) values (d, p_kind, p_id, uid, now())
  on conflict (day) do update set kind = excluded.kind, ref_id = excluded.ref_id, picked_by = excluded.picked_by, picked_at = excluded.picked_at;
  return jsonb_build_object('day', d, 'kind', p_kind, 'id', p_id, 'previous', prev);
end $$;

create or replace function public.kr8_best_post_unpick()
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare d date := public.kr8_d2_day(now()); n int;
begin
  if auth.uid() is null or not public.kr8_is_admin() then raise exception 'KR8_ADMIN_ONLY'; end if;
  delete from public.kr8_best_post_picks where day = d; get diagnostics n = row_count;
  return jsonb_build_object('day', d, 'removed', n);
end $$;
revoke all on function public.kr8_best_post_admin(date), public.kr8_best_post_pick(text, uuid), public.kr8_best_post_unpick() from public, anon;
grant execute on function public.kr8_best_post_admin(date), public.kr8_best_post_pick(text, uuid), public.kr8_best_post_unpick() to authenticated;

-- ───────── 20:05 settle (cron, or admin by hand). Idempotent per (day, is_test). ─────────
create or replace function public.kr8_daily2_settle(p_day date default null, p_test boolean default false)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare d date := coalesce(p_day, public.kr8_d2_day(now()) - 1); w record; best jsonb := null; ns int := 0; paid int := 0; br int := public.kr8_rcfg('best_post_rings', 10);
begin
  if auth.uid() is not null and not public.kr8_is_admin() then raise exception 'KR8_ADMIN_ONLY'; end if;
  if not (public.kr8_rcfg('daily_rules_v2', 0) = 1 or (p_test and public.kr8_rcfg('daily_rules_v2_qa', 1) = 1)) then return jsonb_build_object('day', d, 'skipped', 'off'); end if;
  if d < public.kr8_d2_from_day() and not p_test then return jsonb_build_object('day', d, 'skipped', 'before daily2_from'); end if;
  if d >= public.kr8_d2_day(now()) then return jsonb_build_object('day', d, 'skipped', 'race still open'); end if;
  perform pg_advisory_xact_lock(hashtext('kr8_daily2_settle:' || d::text || ':' || p_test::text));
  if exists (select 1 from public.kr8_daily2_runs r where r.day = d and r.is_test = p_test) then return jsonb_build_object('day', d, 'skipped', 'done'); end if;
  -- 1. best post of the race: +best_post_rings to its author (lands now = counts in the next race; never changes the closed board)
  select * into w from public.kr8_best_post_winner(d, p_test);
  if w.ref_id is not null and br > 0 then
    insert into public.kr8_rings_ledger (member_id, delta, reason, ref_id) values (w.author, br, 'best_post', 'day:' || d::text) on conflict do nothing;
    best := jsonb_build_object('kind', w.kind, 'id', w.ref_id, 'votes', w.votes, 'picked', w.picked, 'score', w.score, 'rings', br, 'body', left(w.body, 140),
                               'member', (select jsonb_build_object('id', m.user_id, 'name', m.first_name, 'photo', m.photo) from public.kr8_members m where m.user_id = w.author));
  end if;
  -- 2. the seats, frozen
  insert into public.kr8_daily2_results (day, is_test, seat, member_id, rings, thb, half, full_icon, race_rank)
  select d, p_test, s.seat, s.member_id, s.rings, s.thb, s.half, s.full_icon, s.race_rank from public.kr8_d2_seats(d, p_test) s where s.seat is not null
  on conflict do nothing;
  get diagnostics ns = row_count;
  -- 3. baht into the Kring wallet (paid by the Sunday payout)
  insert into public.kr8_saved_ledger (member_id, delta_thb, kind, day, rank, is_test)
  select r.member_id, r.thb, 'race', d, r.seat, p_test from public.kr8_daily2_results r where r.day = d and r.is_test = p_test and r.thb > 0
  on conflict do nothing;
  select coalesce(sum(r.thb), 0) into paid from public.kr8_daily2_results r where r.day = d and r.is_test = p_test;
  insert into public.kr8_daily2_runs (day, is_test, seats, paid_thb, best) values (d, p_test, ns, paid, best);
  return jsonb_build_object('day', d, 'test', p_test, 'seats', ns, 'paid_thb', paid, 'best', best);
end $$;
revoke all on function public.kr8_daily2_settle(date, boolean) from public, anon;
grant execute on function public.kr8_daily2_settle(date, boolean) to authenticated;   -- admin check inside
