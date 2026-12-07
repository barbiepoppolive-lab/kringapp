-- m324 tests (after m324, inside begin ... rollback; m324_before.sql ran first). Raises on the first failure.
do $t$
declare w0 timestamptz := public.kr8_week_start(now()); d date := public.kr8_bkk_day(); n int; A uuid; F uuid; j jsonb; bad text; tot int := public.kr8_rcfg('rv5_pts_friend', 25);
begin
  -- weekly: ordered by Rings
  if exists (select 1 from public.kr8_week_board(w0, false) a join public.kr8_week_board(w0, false) b on a.rk < b.rk and a.rings < b.rings) then raise exception 'M324_TESTS weekly not ordered by Rings'; end if;
  -- daily: Rings today >= 1, ordered, and equal to kr8_rings_window
  if exists (select 1 from public.kr8_rv_race(d, false, null) r where r.points < 1) then raise exception 'M324_TESTS daily row under 1 Ring'; end if;
  if exists (select 1 from public.kr8_rv_race(d, false, null) a join public.kr8_rv_race(d, false, null) b on a.rk < b.rk and a.points < b.points) then raise exception 'M324_TESTS daily not ordered by Rings'; end if;
  if exists (select 1 from public.kr8_rv_race(d, false, null) r join public.kr8_rings_window(d::timestamp at time zone 'Asia/Bangkok', now(), false) w on w.member_id = r.member_id where w.rings <> r.points) then raise exception 'M324_TESTS daily Rings differ from kr8_rings_window'; end if;
  -- friend top-up: every invite this week now totals 25 with its bonus
  if exists (select 1 from public.kr8_rings_ledger l where l.reason = 'invite' and l.delta > 0 and l.delta < tot and l.created_at >= w0
              and l.delta + coalesce((select b.delta from public.kr8_rings_ledger b where b.member_id = l.member_id and b.reason = 'invite_bonus' and b.ref_id = l.ref_id), 0) <> tot) then
    raise exception 'M324_TESTS backfill: a friend this week is not worth % Rings', tot; end if;
  -- new invite -> bonus once (idempotent)
  select m.user_id into A from public.kr8_members m where public.kr8_is_test_member(m.user_id) order by m.member_no limit 1;
  select m.user_id into F from public.kr8_members m where m.user_id <> A and not exists (select 1 from public.kr8_rings_ledger l where l.member_id = A and l.reason in ('invite', 'invite_bonus') and l.ref_id = m.user_id::text) order by m.member_no desc limit 1;
  insert into public.kr8_rings_ledger (member_id, delta, reason, ref_id) values (A, 20, 'invite', F::text);
  insert into public.kr8_rings_ledger (member_id, delta, reason, ref_id) values (A, 20, 'invite', F::text) on conflict do nothing;
  select coalesce(sum(delta), 0) into n from public.kr8_rings_ledger where member_id = A and reason = 'invite_bonus' and ref_id = F::text;
  if n <> tot - 20 then raise exception 'M324_TESTS top-up should be % once, got %', tot - 20, n; end if;
  -- the 50-Ring floor is gone; 4 friends still needed
  if not public.kr8_week_qualifies(0, 4, 50, w0) then raise exception 'M324_TESTS 4 friends with few Rings should qualify'; end if;
  if public.kr8_week_qualifies(500, 3, 50, w0) then raise exception 'M324_TESTS 3 friends qualified'; end if;
  if public.kr8_rcfg('rv_race_top_min', 2) <> 1 then raise exception 'M324_TESTS rv_race_top_min not 1'; end if;
  -- circles
  perform set_config('request.jwt.claim.sub', A::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', A, 'role', 'authenticated')::text, true);
  j := public.kr8_board_friends();
  if jsonb_typeof(j->'rows') <> 'array' then raise exception 'M324_TESTS board friends: %', j; end if;
  if not exists (select 1 from jsonb_array_elements(j->'rows') e where (e->>'user_id')::uuid = A) then raise exception 'M324_TESTS my new friend circle missing'; end if;
  perform set_config('request.jwt.claim.sub', '', true); perform set_config('request.jwt.claims', '', true);
  -- only the expected functions changed
  select string_agg(b.sig, ', ') into bad from _m324_md5 b join pg_proc p on p.oid::regprocedure::text = b.sig
   where md5(pg_get_functiondef(p.oid)) <> b.h and split_part(b.sig, '(', 1) not in ('kr8_rv_race', 'kr8_week_board', 'kr8_week_board_at', 'kr8_invite_rings', 'kr8_week_qualifies', 'kr8_close_week');
  if bad is not null then raise exception 'M324_TESTS unexpected changes: %', bad; end if;
  select string_agg(p.oid::regprocedure::text, ', ') into bad from pg_proc p join pg_namespace s on s.oid = p.pronamespace
   where s.nspname = 'public' and p.prokind = 'f' and not exists (select 1 from _m324_md5 b where b.sig = p.oid::regprocedure::text)
     and p.proname not in ('kr8_rings_window', 'kr8_invite_bonus_trg', 'kr8_board_friends');
  if bad is not null then raise exception 'M324_TESTS unexpected new functions: %', bad; end if;
  raise notice 'M324_TESTS_OK';
end $t$;
