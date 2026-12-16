-- m320 (round 17, 6 Dec 2026, founder): a WEEKLY prize needs 50+ Rings AND at least 4 friends joined that week.
-- NOT APPLIED. Needs m314 + m318 (kr8_rv5_week). Undo: m320_week_friends_gate_UNDO.sql.
--   * "Friend joined" = the same event that pays invite Rings and rv5_pts_friend: a friend who joined through the member's personal
--     link passed the face check during that Mon-Sun week (one 'invite' row in kr8_rings_ledger, delta > 0).
--   * Config rv_week_min_friends = 4. Applies to weeks from rv5_from (kr8_rv5_week); earlier weeks keep the Rings gate only.
--   * Same pattern as the 50-Ring gate (min_rings_for_paid_seat) in kr8_close_week: a top-8 member who fails the gate gets no prize,
--     and the prize does NOT pass down to the next rank.
--   * kr8_rv_rules().rv5.min_friends tells the app (board line, rows, pinned row, quests, How to win, Prizes).
--   * The daily race and Rising 50 are unchanged.
begin;
insert into public.kr8_rings_config (key, value, note) values
  ('rv_week_min_friends', 4, 'm320: a weekly prize also needs this many friends joined (face check passed) through your link that week')
on conflict (key) do nothing;

-- friends joined through my link (face check passed) in the week starting p_w0
create or replace function public.kr8_week_friends(p_uid uuid, p_w0 timestamptz) returns integer
language sql stable security definer set search_path to 'public', 'pg_temp' as $$
  select count(*)::int from public.kr8_rings_ledger l
   where l.member_id = p_uid and l.reason = 'invite' and l.delta > 0 and l.created_at >= p_w0 and l.created_at < p_w0 + interval '7 days' $$;
-- the weekly prize gate: Rings >= floor, and (from rv5 weeks) friends >= rv_week_min_friends
create or replace function public.kr8_week_qualifies(p_rings integer, p_friends integer, p_floor integer, p_w0 timestamptz) returns boolean
language sql stable security definer set search_path to 'public', 'pg_temp' as $$
  select coalesce(p_rings, 0) >= coalesce(p_floor, 0)
     and (not public.kr8_rv5_week(p_w0) or coalesce(p_friends, 0) >= public.kr8_rcfg('rv_week_min_friends', 4)) $$;
revoke all on function public.kr8_week_friends(uuid, timestamptz) from public, anon, authenticated;
revoke all on function public.kr8_week_qualifies(integer, integer, integer, timestamptz) from public, anon, authenticated;

create or replace function pg_temp.m320_patch(p_sig text, p_old text, p_new text) returns void language plpgsql as $p$
declare d text := pg_get_functiondef(p_sig::regprocedure); n int;
begin
  if position(p_new in d) > 0 then return; end if;
  n := (length(d) - length(replace(d, p_old, ''))) / greatest(length(p_old), 1);
  if n <> 1 then raise exception 'm320 patch: fragment found % times in % (must be 1): %', n, p_sig, left(p_old, 120); end if;
  execute replace(d, p_old, p_new);
end $p$;

-- the weekly close creates prizes only for members who pass both gates (no pass-down, like the Rings gate)
select pg_temp.m320_patch('kr8_close_week(date,boolean)',
  $p$where r.week = wk and r.is_test = p_test and public.kr8_prize_for(r.rank) > 0 and r.rings >= flr$p$,
  $p$where r.week = wk and r.is_test = p_test and public.kr8_prize_for(r.rank) > 0 and r.rings >= flr
        and public.kr8_week_qualifies(r.rings, public.kr8_week_friends(r.member_id, w0), flr, w0)   -- m320: + 4 friends joined$p$);

-- my gate (board pinned row, Today's quests): friends joined this week and the friends needed
select pg_temp.m320_patch('kr8_gate_me()',
  $p$'pct', case when need <= 0 then 100 else least(100, (r * 100) / need) end);$p$,
  $p$'pct', case when need <= 0 then 100 else least(100, (r * 100) / need) end,
                            'friends_week', public.kr8_week_friends(uid, public.kr8_week_start(now())), 'min_friends', public.kr8_rcfg('rv_week_min_friends', 4));   -- m320$p$);

-- the rules feed: rv5.min_friends
select pg_temp.m320_patch('kr8_rv_rules()',
  $p$'friend', public.kr8_rcfg('rv5_pts_friend', 25)),$p$,
  $p$'friend', public.kr8_rcfg('rv5_pts_friend', 25), 'min_friends', public.kr8_rcfg('rv_week_min_friends', 4)),$p$);
commit;
