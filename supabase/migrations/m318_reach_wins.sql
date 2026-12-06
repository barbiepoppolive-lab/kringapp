-- m318 (round 10, 6 Dec 2026, founder-approved): "Tasks get you in, reach wins it". NOT APPLIED. Needs m314, m315, m317 first.
-- Undo: m318_reach_wins_UNDO.sql. Every number is a kr8_rings_config key:
--   rv5_on 1               master switch (0 = boards rank as before)
--   rv5_from 1796576400    Mon 7 Dec 2026 00:00 Bangkok: days / weeks from here rank by reach
--   rv5_pts_view 1         a real outside view of the member's link (m317 rules: TH, device never signed in, once per device per day,
--                          burst + per-network caps, spike flag, no daily cap) — and a confirmed open of their Reel share link
--   rv5_pts_vheart 2       an accepted visitor heart (m315 shield; needs rv_visitor_heart = 1)
--   rv5_pts_friend 25      an invited friend passes the face check (the inviter's 'invite' Rings row)
-- Rings stay the prize gate only (weekly 50, unchanged keys); they no longer rank anyone in revamp weeks.
-- Daily board (kr8_rv_race): top 3 by today's reach → rv_race_thb1-3 into the saved balance; top 10 → rv_race_r1..r10 bonus Rings (the existing
--   daily run pays from kr8_rv_race, so nothing else changes). Weekly board (kr8_week_board / _at): ranked by weekly reach, ties = who
--   reached it first; the existing ladder prize_1..8 and the Rings floor stay as they are. Rising 50, 3 friends in and the m317 quests unchanged.
-- LINE: Reel share-link opens from LINE were never counted (kr8_share_open marked them 'line'); in rv5 weeks they go through the same
--   robot / country / device / repeat / burst checks as every other open.
begin;

insert into public.kr8_rings_config (key, value, note) values
  ('rv5_on', 1, 'm318: 1 = daily and weekly boards rank by reach (people), Rings only unlock prizes'),
  ('rv5_from', 1796576400, 'm318: Mon 7 Dec 2026 00:00 Bangkok'),
  ('rv5_pts_view', 1, 'm318: reach points per real outside view (link view or confirmed Reel link open)'),
  ('rv5_pts_vheart', 2, 'm318: reach points per accepted visitor heart'),
  ('rv5_pts_friend', 25, 'm318: reach points per invited friend through the face check')
on conflict (key) do nothing;

create or replace function public.kr8_rv5_on() returns boolean language sql stable security definer set search_path to 'public', 'pg_temp' as $$
  select public.kr8_rcfg('rv5_on', 1) = 1 and public.kr8_rv_on() $$;
create or replace function public.kr8_rv5_week(p_w0 timestamptz) returns boolean language sql stable security definer set search_path to 'public', 'pg_temp' as $$
  select public.kr8_rv5_on() and p_w0 + interval '1 hour' >= to_timestamp(public.kr8_rcfg('rv5_from', 2147483647)) $$;
create or replace function public.kr8_rv5_day(p_day date) returns boolean language sql stable security definer set search_path to 'public', 'pg_temp' as $$
  select public.kr8_rv5_on() and (p_day::timestamp at time zone 'Asia/Bangkok') + interval '1 hour' >= to_timestamp(public.kr8_rcfg('rv5_from', 2147483647)) $$;

-- reach points of every member in [t0, t1): views (m317 link views + confirmed Reel link opens, one per device per day), accepted visitor
-- hearts, invited friends through the face check. last_at = when they reached their score (ties: earlier wins).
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
  f as (select l.member_id m, count(*) n, max(l.created_at) at from public.kr8_rings_ledger l
         where l.reason = 'invite' and l.delta > 0 and l.created_at >= t0 and l.created_at < t1 group by 1),
  u as (select m from v union select m from o union select m from h union select m from f)
  select u.m, (coalesce(v.n, 0) + coalesce(o.n, 0)) * public.kr8_rcfg('rv5_pts_view', 1) + coalesce(h.n, 0) * public.kr8_rcfg('rv5_pts_vheart', 2)
              + coalesce(f.n, 0) * public.kr8_rcfg('rv5_pts_friend', 25),
         (coalesce(v.n, 0) + coalesce(o.n, 0))::int, coalesce(h.n, 0)::int, coalesce(f.n, 0)::int, greatest(v.at, o.at, h.at, f.at)
    from u left join v on v.m = u.m left join o on o.m = u.m left join h on h.m = u.m left join f on f.m = u.m
   where public.kr8_is_test_member(u.m) = p_test
$$;
revoke all on function public.kr8_rv5_scores(timestamptz, timestamptz, boolean) from public, anon, authenticated;

-- the daily race: hearts before rv5, reach from Mon 7 Dec (same columns: points = reach, member_hearts = views, visitor_hearts = visitor hearts)
create or replace function public.kr8_rv_race_hearts(p_day date, p_test boolean, p_asof timestamptz default null)
returns table(member_id uuid, points integer, member_hearts integer, visitor_hearts integer, last_at timestamptz, member_no integer, rk integer)
language sql stable security definer set search_path to 'public', 'pg_temp' as $$
  with b as (select (p_day::timestamp at time zone 'Asia/Bangkok') d0, ((p_day + 1)::timestamp at time zone 'Asia/Bangkok') d1),
  h as (select h.author, sum(h.pts)::int pts,
               (count(*) filter (where h.src = 'member' and h.counted))::int mh,
               (count(*) filter (where h.src = 'outsider' and h.pts > 0))::int vh,
               max(h.at) filter (where h.pts > 0) last_at
          from b, public.kr8_rv_hearts(b.d0, least(coalesce(p_asof, b.d1), b.d1), p_test) h group by h.author)
  select h.author, h.pts, h.mh, h.vh, h.last_at, m.member_no,
         (row_number() over (order by h.pts desc, h.last_at asc nulls last, m.member_no asc))::int
    from h join public.kr8_members m on m.user_id = h.author
   where h.pts > 0 and coalesce(m.verified, false) and not m.ghost and not public.kr8_is_team(h.author)
     and not public.kr8_minor_held(h.author)
     and not exists (select 1 from public.kr8_prize_bans x where x.user_id = h.author and x.scope = 'all')
$$;

revoke all on function public.kr8_rv_race_hearts(date, boolean, timestamptz) from public, anon, authenticated;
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
  select s.member_id, s.pts, s.views, s.vhearts, s.last_at, m.member_no,
         (row_number() over (order by s.pts desc, s.last_at asc nulls last, m.member_no asc))::int
    from public.kr8_rv5_scores(d0, least(coalesce(p_asof, d1), d1), p_test) s join public.kr8_members m on m.user_id = s.member_id
   where s.pts > 0 and coalesce(m.verified, false) and not m.ghost and not public.kr8_is_team(s.member_id)
     and not public.kr8_minor_held(s.member_id)
     and not exists (select 1 from public.kr8_prize_bans x where x.user_id = s.member_id and x.scope = 'all');
end $$;
revoke all on function public.kr8_rv_race(date, boolean, timestamptz) from public, anon, authenticated;

-- the weekly board: reach ranks revamp weeks (Rings keep the prize floor)
create or replace function pg_temp.m318_patch(p_sig text, p_old text, p_new text) returns void language plpgsql as $p$
declare d text := pg_get_functiondef(p_sig::regprocedure); n int;
begin
  if position(p_new in d) > 0 then return; end if;
  n := (length(d) - length(replace(d, p_old, ''))) / greatest(length(p_old), 1);
  if n <> 1 then raise exception 'm318 patch: fragment found % times in % (must be 1): %', n, p_sig, left(p_old, 120); end if;
  execute replace(d, p_old, p_new);
end $p$;
select pg_temp.m318_patch('kr8_week_board(timestamp with time zone,boolean)',
$p$  select t.author, t.rings, (row_number() over (order by t.rings desc, t.first_at asc, mm.member_no asc))::int, t.first_at, t.reels
  from t join public.kr8_members mm on mm.user_id = t.author$p$,
$p$  select t.author, t.rings, (row_number() over (order by case when public.kr8_rv5_week(p_w0) then coalesce(z.pts, 0) else t.rings end desc,
                                                  case when public.kr8_rv5_week(p_w0) then z.last_at end asc nulls last,
                                                  t.rings desc, t.first_at asc, mm.member_no asc))::int, t.first_at, t.reels   -- m318: reach ranks revamp weeks
  from t join public.kr8_members mm on mm.user_id = t.author
  left join public.kr8_rv5_scores(p_w0, p_w0 + interval '7 days', p_test) z on z.member_id = t.author$p$);
select pg_temp.m318_patch('kr8_week_board_at(timestamp with time zone,timestamp with time zone,boolean)',
$p$  select t.author, t.rings, (row_number() over (order by t.rings desc, t.first_at asc, mm.member_no asc))::int, t.first_at, t.reels
  from t join public.kr8_members mm on mm.user_id = t.author$p$,
$p$  select t.author, t.rings, (row_number() over (order by case when public.kr8_rv5_week(p_w0) then coalesce(z.pts, 0) else t.rings end desc,
                                                  case when public.kr8_rv5_week(p_w0) then z.last_at end asc nulls last,
                                                  t.rings desc, t.first_at asc, mm.member_no asc))::int, t.first_at, t.reels   -- m318: reach ranks revamp weeks
  from t join public.kr8_members mm on mm.user_id = t.author
  left join public.kr8_rv5_scores(p_w0, least(p_asof, p_w0 + interval '7 days'), p_test) z on z.member_id = t.author$p$);

-- LINE opens count in rv5 weeks (same robot / country / repeat / burst checks as every other open)
select pg_temp.m318_patch('kr8_share_open(text,text,text,text,text,text,text,text)',
  $p$  if v_src = 'line' then v_ok := false; v_why := 'line';$p$,
  $p$  if v_src = 'line' and not public.kr8_rv5_on() then v_ok := false; v_why := 'line';   -- m318: LINE counts in rv5 weeks$p$);

-- the app: people counts for the weekly board rows + my own
create or replace function public.kr8_rv5_people(p_scope text default 'week') returns jsonb
language plpgsql stable security definer set search_path to 'public', 'pg_temp' as $$
declare uid uuid := auth.uid(); w0 timestamptz := public.kr8_week_start(now()); d0 timestamptz := public.kr8_bkk_day()::timestamp at time zone 'Asia/Bangkok';
        t0 timestamptz; t boolean := coalesce(public.kr8_is_test_member(auth.uid()), false);
begin
  if uid is null then raise exception 'KR8_SIGN_IN'; end if;
  if not public.kr8_rv5_week(w0) then return jsonb_build_object('on', false); end if;
  t0 := case when p_scope = 'day' then d0 else w0 end;
  return jsonb_build_object('on', true, 'scope', case when p_scope = 'day' then 'day' else 'week' end,
    'rows', coalesce((select jsonb_agg(jsonb_build_object('user_id', s.member_id, 'people', s.pts, 'views', s.views, 'vhearts', s.vhearts, 'friends', s.friends))
                      from public.kr8_rv5_scores(t0, now() + interval '1 minute', t) s), '[]'::jsonb),
    'me', coalesce((select s.pts from public.kr8_rv5_scores(t0, now() + interval '1 minute', t) s where s.member_id = uid), 0),
    'points', jsonb_build_object('view', public.kr8_rcfg('rv5_pts_view', 1), 'vheart', public.kr8_rcfg('rv5_pts_vheart', 2), 'friend', public.kr8_rcfg('rv5_pts_friend', 25)));
end $$;
revoke all on function public.kr8_rv5_people(text) from public, anon;
grant execute on function public.kr8_rv5_people(text) to authenticated;

-- the rules feed: the reach points (How to win / Today's quests)
select pg_temp.m318_patch('kr8_rv_rules()',
  $p$'week_closes', 'Sunday 23:59 Bangkok',$p$,
  $p$'week_closes', 'Sunday 23:59 Bangkok',
    'rv5', jsonb_build_object('on', public.kr8_rv5_on(), 'view', public.kr8_rcfg('rv5_pts_view', 1), 'vheart', public.kr8_rcfg('rv5_pts_vheart', 2),
      'friend', public.kr8_rcfg('rv5_pts_friend', 25)),$p$);

commit;
