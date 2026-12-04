-- m299 dry run: loads m299 inside a transaction, exercises kr8_ask_local_price as a TEST member, then raises (= rollback).
-- Nothing is kept. Run the m299 body (without begin/commit) first in the same transaction, then this block, then rollback.
do $x$
declare out jsonb := '[]'::jsonb; r jsonb; s uuid; l uuid;
begin
  select m.user_id into s from public.kr8_members m where public.kr8_is_test_member(m.user_id) and not coalesce(m.ghost, false)
   order by (m.who = 'traveller') desc, m.user_id limit 1;
  delete from public.kr8_threads where s in (user_a, user_b);                    -- a clean slate for the test sender (rolled back)
  update public.kr8_members set last_active_at = now() where public.kr8_is_test_member(user_id) and who = 'local';
  update public.kr8_members set verified = true where user_id = s;
  -- 1 signed out
  perform set_config('request.jwt.claims', '', true); perform set_config('request.jwt.claim.sub', '', true);
  begin perform public.kr8_ask_local_price('esim', 'Hi there'); out := out || jsonb_build_array('FAIL anon allowed');
  exception when others then out := out || jsonb_build_array('anon: ' || sqlerrm); end;
  perform set_config('request.jwt.claims', json_build_object('sub', s, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', s::text, true);
  -- 2 bounds
  begin perform public.kr8_ask_local_price('esim', repeat('x', 500)); out := out || jsonb_build_array('FAIL long allowed');
  exception when others then out := out || jsonb_build_array('long: ' || sqlerrm); end;
  begin perform public.kr8_ask_local_price('bad deal!', 'Hi there'); out := out || jsonb_build_array('FAIL bad deal allowed');
  exception when others then out := out || jsonb_build_array('deal: ' || sqlerrm); end;
  -- 3 the send (Thai digits in a phone number must be masked)
  r := public.kr8_ask_local_price('esim', 'Hi! Is US$20 a fair price? call me ๐๘๑๒๓๔๕๖๗๘'); out := out || jsonb_build_array(r);
  out := out || jsonb_build_array((select jsonb_agg(m.body) from public.kr8_ask_local a join public.kr8_messages m on m.thread_id = a.thread_id where a.sender = s));
  -- 4 repeat tap on the same deal
  r := public.kr8_ask_local_price('esim', 'Hi again'); out := out || jsonb_build_array(r);
  -- 5 the 3-a-day sender limit
  insert into public.kr8_ask_local (ask_id, sender, deal, local_id) select gen_random_uuid(), s, 'x' || g, s from generate_series(1, 2) g;
  r := public.kr8_ask_local_price('sim', 'Hi! Is 499 baht for a SIM fair?'); out := out || jsonb_build_array(r);
  -- 6 the 3-a-day per-local cap: a local with 3 asks today is skipped
  delete from public.kr8_ask_local where sender = s and deal like 'x%';
  delete from public.kr8_threads where s in (user_a, user_b);
  select local_id into l from public.kr8_ask_local where sender = s limit 1;
  insert into public.kr8_ask_local (ask_id, sender, deal, local_id) select gen_random_uuid(), l, 'y' || g, l from generate_series(1, 3) g;   -- 3 asks to l today, from someone else
  r := public.kr8_ask_local_price('taxi', 'Hi! Is a 50 baht fee normal?'); out := out || jsonb_build_array(r);
  out := out || jsonb_build_array(jsonb_build_object('capped_local_got_taxi', exists(select 1 from public.kr8_ask_local where deal = 'taxi' and local_id = l)));
  -- 7 no Rings from any of this
  out := out || jsonb_build_array(jsonb_build_object('rings', (select count(*) from public.kr8_rings_ledger where created_at > now() - interval '5 minutes' and member_id = s)));
  raise exception 'DRYRUN %', out;
end $x$;
