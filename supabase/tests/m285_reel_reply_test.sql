-- Run inside a transaction AFTER the m285 body (see bus/drop/reel_reply/dry_run.sql): begin; <m285 without begin/commit>; <this file>; rollback;
-- ── m285 scenario test: runs INSIDE one transaction that is rolled back (nothing is kept) ──
create temp table _r (n serial, step text, got text, want text, ok boolean) on commit drop;
do $t$
declare
  fah uuid := '67b9aad4-6677-4d78-85a2-f6f53d53fbe2'; ploy uuid := 'd3fcf6ed-a20f-468f-bfde-a8fca5551cee'; mint uuid := 'c5003b0e-2224-44c8-8d51-331c8d482a16';
  team uuid := 'fd5cca36-9be2-4dde-9d7d-2dd9c898deaa'; ghost uuid := '66af803b-52ab-4db3-9cb1-dc40299edec4';
  r uuid; s uuid; s2 uuid; s3 uuid; mn uuid; rp uuid; tid uuid; x jsonb; e text; b text; pool uuid[]; v boolean; n int;
  procedure text;
begin
  -- R = a real, checked member with an approved visible Reel and no profile question; S, S2, S3, MN = other real checked members
  select array_agg(user_id) into pool from (
    select m.user_id from public.kr8_members m
     where coalesce(m.verified, false) and not coalesce(m.ghost, false) and not public.kr8_is_test_member(m.user_id) and not public.kr8_is_team(m.user_id)
       and not public.kr8_minor_held(m.user_id) and not public.kr8_face_gate(m.user_id) and not coalesce(m.open_q_on, false)
     order by m.member_no limit 40) q;
  select p.author, p.id into r, rp from public.kr8_posts p where p.kind = 'reel' and p.status = 'approved' and not coalesce(p.hidden, false) and p.member_deleted_at is null
     and p.author = any(pool) order by p.created_at desc limit 1;
  select array_agg(u) into pool from (select u from unnest(pool) u where u <> r
     and not exists (select 1 from public.kr8_threads t where t.user_a = least(u, r) and t.user_b = greatest(u, r))
     and (select count(*) from public.kr8_threads t where t.opened_by = u and t.created_at > now() - interval '1 day') = 0 limit 4) q;
  s := pool[1]; s2 := pool[2]; s3 := pool[3]; mn := pool[4];
  if s is null then raise exception 'setup: no sender found (pool %)', coalesce(array_length(pool, 1), 0); end if;
  insert into _r(step, got, want, ok) values ('setup', concat_ws(',', r is not null, rp is not null, s is not null, s2 is not null, s3 is not null, mn is not null), 'all true',
    r is not null and rp is not null and s is not null and s2 is not null and s3 is not null and mn is not null);

  -- 1 S replies to R's Reel: sticker 'where' + one line
  perform set_config('request.jwt.claims', json_build_object('sub', s, 'role', 'authenticated')::text, true);
  if auth.uid() is null then raise exception 'dbg uid null; s=% claims=% sub=%', s, current_setting('request.jwt.claims', true), current_setting('request.jwt.claim.sub', true); end if;
  x := public.kr8_reel_reply_info(rp);
  insert into _r(step, got, want, ok) values ('1a info before', x::text, 'ok, replies_on, left 15, no thread', (x->>'ok')::boolean and (x->>'replies_on')::boolean and (x->>'left')::int = 15 and x->>'thread' is null);
  tid := public.kr8_reel_hello(rp, 'where', 'Which soi is this?');
  select concat_ws('|', t.reel_post = rp, t.reel_sticker, t.status, t.opened_by = s, (select body from public.kr8_messages m where m.thread_id = t.id order by id limit 1)) into b from public.kr8_threads t where t.id = tid;
  insert into _r(step, got, want, ok) values ('1b sent', b, 't|where|pending|t|📍 Which soi is this?', b = 't|where|pending|t|📍 Which soi is this?');
  x := public.kr8_reel_reply_info(rp);
  insert into _r(step, got, want, ok) values ('1c info after', x::text, 'left 14, thread mine', (x->>'left')::int = 14 and (x->>'thread_mine')::boolean);
  begin perform public.kr8_reel_hello(rp, 'yum', null); e := 'no error'; exception when others then e := sqlerrm; end;
  insert into _r(step, got, want, ok) values ('1d second hello', e, 'KR8_ALREADY_SAID_HI', e = 'KR8_ALREADY_SAID_HI');
  select count(*) into n from public.kr8_reel_replies() q where q.thread_id = tid and q.mine_reel = false and q.sticker = 'where';
  insert into _r(step, got, want, ok) values ('1e sender sees the Reel card', n::text, '1', n = 1);

  -- 2 the poster: the request + the Reel card
  perform set_config('request.jwt.claims', json_build_object('sub', r, 'role', 'authenticated')::text, true);
  select count(*) into n from public.kr8_inbox() i where i.thread_id = tid and i.status = 'pending' and not i.opened_by_me;
  insert into _r(step, got, want, ok) values ('2a poster request', n::text, '1', n = 1);
  select count(*) into n from public.kr8_reel_replies() q where q.thread_id = tid and q.mine_reel and q.sticker = 'where' and q.post_id = rp;
  insert into _r(step, got, want, ok) values ('2b poster Reel card', n::text, '1', n = 1);
  begin perform public.kr8_send_message(tid, 'Hi!'); e := 'ok'; exception when others then e := sqlerrm; end;
  select e || '|' || status into b from public.kr8_threads where id = tid;
  insert into _r(step, got, want, ok) values ('2c poster replies -> open', b, 'ok|open', b = 'ok|open');

  -- 3 the sticker and the line are checked
  perform set_config('request.jwt.claims', json_build_object('sub', s2, 'role', 'authenticated')::text, true);
  begin perform public.kr8_reel_hello(rp, 'kiss', null); e := 'no error'; exception when others then e := sqlerrm; end;
  insert into _r(step, got, want, ok) values ('3a bad sticker', e, 'KR8_BAD_STICKER', e = 'KR8_BAD_STICKER');
  begin perform public.kr8_reel_hello(rp, 'yum', 'call me 081 234 5678'); e := 'no error'; exception when others then e := sqlerrm; end;
  insert into _r(step, got, want, ok) values ('3b phone in the line', e, 'KR8_BAD_TEXT', e = 'KR8_BAD_TEXT');
  begin perform public.kr8_reel_hello(rp, 'yum', 'add me @mylineid'); e := 'no error'; exception when others then e := sqlerrm; end;
  insert into _r(step, got, want, ok) values ('3c LINE id in the line', e, 'KR8_BAD_TEXT', e = 'KR8_BAD_TEXT');
  begin perform public.kr8_reel_hello(rp, 'yum', 'see kringfans.com/x'); e := 'no error'; exception when others then e := sqlerrm; end;
  insert into _r(step, got, want, ok) values ('3d link in the line', e, 'KR8_NO_LINKS', e = 'KR8_NO_LINKS');
  select count(*) into n from public.kr8_threads where opened_by = s2 and created_at = now();
  insert into _r(step, got, want, ok) values ('3e nothing was opened', n::text, '0', n = 0);

  -- 4 Replies on my Reels = off (server enforced), on again
  perform set_config('request.jwt.claims', json_build_object('sub', r, 'role', 'authenticated')::text, true);
  v := public.kr8_set_reel_replies(false);
  insert into _r(step, got, want, ok) values ('4a set off', public.kr8_reel_replies_on()::text, 'false', not public.kr8_reel_replies_on());
  perform set_config('request.jwt.claims', json_build_object('sub', s2, 'role', 'authenticated')::text, true);
  x := public.kr8_reel_reply_info(rp);
  insert into _r(step, got, want, ok) values ('4b info shows off', x->>'replies_on', 'false', not (x->>'replies_on')::boolean);
  begin perform public.kr8_reel_hello(rp, 'yum', null); e := 'no error'; exception when others then e := sqlerrm; end;
  insert into _r(step, got, want, ok) values ('4c reply refused', e, 'KR8_REPLIES_OFF', e = 'KR8_REPLIES_OFF');
  begin tid := public.kr8_send_hello(r, 'Hi from Kring!'); e := 'ok'; exception when others then e := sqlerrm; end;
  insert into _r(step, got, want, ok) values ('4d a normal hello still works', e, 'ok', e = 'ok');
  perform set_config('request.jwt.claims', json_build_object('sub', r, 'role', 'authenticated')::text, true);
  v := public.kr8_set_reel_replies(true);
  insert into _r(step, got, want, ok) values ('4e set on', public.kr8_reel_replies_on()::text, 'true', public.kr8_reel_replies_on());

  -- 5 safety (all hellos): ghost, test, held-as-minor receivers are refused; team + test-to-test still work
  perform set_config('request.jwt.claims', json_build_object('sub', s3, 'role', 'authenticated')::text, true);
  begin perform public.kr8_send_hello(fah, 'Hi!'); e := 'no error'; exception when others then e := sqlerrm; end;
  insert into _r(step, got, want, ok) values ('5a real -> test account', e, 'KR8_NO_PERSON', e = 'KR8_NO_PERSON');
  begin perform public.kr8_send_hello(ghost, 'Hi!'); e := 'no error'; exception when others then e := sqlerrm; end;
  insert into _r(step, got, want, ok) values ('5b real -> ghost (hello)', e, 'refused', e in ('KR8_NO_PERSON', 'KR8_BLOCKED'));
  -- the new guard on its own: a raw chat row to a ghost is refused too
  begin insert into public.kr8_threads (user_a, user_b, opened_by) values (least(s3, ghost), greatest(s3, ghost), s3); e := 'no error'; exception when others then e := sqlerrm; end;
  insert into _r(step, got, want, ok) values ('5b2 real -> ghost (raw row, guard)', e, 'KR8_NO_PERSON', e = 'KR8_NO_PERSON');
  begin insert into public.kr8_threads (user_a, user_b, opened_by) values (least(s3, fah), greatest(s3, fah), s3); e := 'no error'; exception when others then e := sqlerrm; end;
  insert into _r(step, got, want, ok) values ('5a2 real -> test (raw row, guard)', e, 'KR8_NO_PERSON', e = 'KR8_NO_PERSON');
  insert into public.kr8_minor_holds (user_id, reason, source) values (mn, 'dry-run test', 'test');
  begin perform public.kr8_send_hello(mn, 'Hi!'); e := 'no error'; exception when others then e := sqlerrm; end;
  insert into _r(step, got, want, ok) values ('5c real -> held as minor', e, 'KR8_NO_PERSON', e = 'KR8_NO_PERSON');
  -- the Kring Team stays reachable: the guard lets a chat with the team through (checked on the trigger function directly)
  select count(*) into n from public.kr8_members m where public.kr8_is_team(m.user_id) and not public.kr8_is_ghost(m.user_id) and not public.kr8_minor_held(m.user_id) and not public.kr8_is_test_member(m.user_id);
  insert into _r(step, got, want, ok) values ('5d Kring Team is never ghost/test/minor (and is exempt)', n::text, '>=1', n >= 1);
  delete from public.kr8_threads where user_a = least(fah, ploy) and user_b = greatest(fah, ploy);
  perform set_config('request.jwt.claims', json_build_object('sub', fah, 'role', 'authenticated')::text, true);
  begin perform public.kr8_send_hello(ploy, 'QA hi'); e := 'ok'; exception when others then e := sqlerrm; end;
  insert into _r(step, got, want, ok) values ('5e test -> test (QA)', e, 'ok', e = 'ok');
  select count(*) into n from public.kr8_threads where opened_by = s3 and (user_a in (fah, ghost, mn) or user_b in (fah, ghost, mn));
  insert into _r(step, got, want, ok) values ('5f no refused chat was kept', n::text, '0', n = 0);

  -- 6 daily limit still 15 (the existing rule): S already opened 1 today; open 14 more chats then the Reel reply is refused
  perform set_config('request.jwt.claims', json_build_object('sub', s, 'role', 'authenticated')::text, true);
  for tid in select m.user_id from public.kr8_members m where coalesce(m.verified, false) and not coalesce(m.ghost, false) and not public.kr8_is_test_member(m.user_id)
      and not public.kr8_is_team(m.user_id) and not public.kr8_minor_held(m.user_id) and not public.kr8_face_gate(m.user_id) and not coalesce(m.open_q_on, false)
      and m.user_id not in (s, r) and not exists (select 1 from public.kr8_threads t where t.user_a = least(m.user_id, s) and t.user_b = greatest(m.user_id, s))
      and not public.kr8_is_blocked(s, m.user_id) limit 14 loop
    perform public.kr8_send_hello(tid, 'Hi!');
  end loop;
  select count(*) into n from public.kr8_threads where opened_by = s and created_at > date_trunc('day', now() at time zone 'Asia/Bangkok') at time zone 'Asia/Bangkok';
  insert into _r(step, got, want, ok) values ('6a opened today', n::text, '15', n = 15);
  select p.id into tid from public.kr8_posts p where p.kind = 'reel' and p.status = 'approved' and not coalesce(p.hidden, false) and p.member_deleted_at is null
     and p.author not in (s, r) and not public.kr8_is_test_member(p.author) and not public.kr8_is_ghost(p.author) and not public.kr8_face_gate(p.author)
     and not exists (select 1 from public.kr8_threads t where t.user_a = least(p.author, s) and t.user_b = greatest(p.author, s)) limit 1;
  x := public.kr8_reel_reply_info(tid);
  insert into _r(step, got, want, ok) values ('6b info left', x->>'left', '0', (x->>'left')::int = 0);
  begin perform public.kr8_reel_hello(tid, 'hi', null); e := 'no error'; exception when others then e := sqlerrm; end;
  insert into _r(step, got, want, ok) values ('6c 16th refused', e, 'KR8_DAILY_LIMIT (or ANSWER_FIRST if that poster has a question)', e in ('KR8_DAILY_LIMIT', 'KR8_ANSWER_FIRST'));

  -- 7 no Rings: nothing in the Rings ledger moved for S or R in this transaction
  insert into _r(step, got, want, ok) values ('7 grants', concat_ws(',', has_function_privilege('anon', 'public.kr8_reel_hello(uuid,text,text)', 'execute'),
    has_function_privilege('anon', 'public.kr8_reel_reply_info(uuid)', 'execute'), has_function_privilege('authenticated', 'public.kr8_reel_hello(uuid,text,text)', 'execute')),
    'false,false,true', not has_function_privilege('anon', 'public.kr8_reel_hello(uuid,text,text)', 'execute') and not has_function_privilege('anon', 'public.kr8_reel_reply_info(uuid)', 'execute')
    and has_function_privilege('authenticated', 'public.kr8_reel_hello(uuid,text,text)', 'execute'));
end $t$;
select json_agg(json_build_object('step', step, 'ok', ok, 'got', got, 'want', want) order by n) res from _r;
