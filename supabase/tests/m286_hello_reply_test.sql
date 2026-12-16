-- ── m286 scenario test: INSIDE one transaction that is rolled back (nothing is kept) ──
create temp table _r (n serial, step text, got text, want text, ok boolean) on commit drop;
create or replace function pg_temp.mk(a uuid, b uuid, p_kind text, gap_secs int, reply text default 'Hi! nice to meet you') returns bigint language plpgsql as $f$
declare tid uuid; rp uuid; mid bigint;
begin
  delete from public.kr8_threads where user_a = least(a, b) and user_b = greatest(a, b);
  select id into rp from public.kr8_posts where kr8_posts.kind = 'reel' and kr8_posts.status = 'approved' and not coalesce(hidden, false) and author = b limit 1;
  if rp is null then select id into rp from public.kr8_posts where kr8_posts.kind = 'reel' and kr8_posts.status = 'approved' and not coalesce(hidden, false) limit 1; end if;
  insert into public.kr8_threads (user_a, user_b, opened_by, secret, twin_day, twin_pick, reel_post, reel_sticker)
  values (least(a, b), greatest(a, b), a, p_kind = 'twin', case when p_kind = 'twin' then public.kr8_bkk_day() end, case when p_kind = 'twin' then 'a' end,
          case when p_kind = 'reel' then rp end, case when p_kind = 'reel' then 'where' end) returning id into tid;
  insert into public.kr8_messages (thread_id, sender, body, created_at) values (tid, a, case when p_kind = 'reel' then '📍' else 'Hello twin' end, now() - make_interval(secs => gap_secs));
  if reply is null then return null; end if;
  insert into public.kr8_messages (thread_id, sender, body) values (tid, b, reply) returning id into mid;
  return mid;
end $f$;
create or replace function pg_temp.got(u uuid) returns int language sql as $f$
  select coalesce(sum(delta), 0)::int from public.kr8_rings_ledger where member_id = u and reason = 'hello_reply' and created_at = now() $f$;
do $t$
declare p uuid[]; a uuid; b uuid; c uuid; d uuid; e uuid; f uuid; g uuid; h uuid; k uuid; fah uuid := '67b9aad4-6677-4d78-85a2-f6f53d53fbe2';
        ghost uuid := '66af803b-52ab-4db3-9cb1-dc40299edec4'; mid bigint; v boolean; w0 timestamptz := public.kr8_week_start(now());
        b0 int; b1 int; x jsonb; n int;
begin
  perform set_config('request.jwt.claims', '', true);   -- raw rows below, written as the server (no member signed in)
  select array_agg(user_id) into p from (
    select m.user_id from public.kr8_members m
     where coalesce(m.verified, false) and not coalesce(m.ghost, false) and not public.kr8_is_test_member(m.user_id) and not public.kr8_is_team(m.user_id)
       and not public.kr8_minor_held(m.user_id) and public.kr8_fake_level(m.user_id) <> 'red'
       and not exists (select 1 from public.kr8_account_links l where (l.a = m.user_id or l.b = m.user_id) and l.dismissed_at is null)
       and not exists (select 1 from public.kr8_rings_ledger l where l.member_id = m.user_id and l.reason = 'hello_reply')
     order by m.member_no limit 9) q;
  a := p[1]; b := p[2]; c := p[3]; d := p[4]; e := p[5]; f := p[6]; g := p[7]; h := p[8]; k := p[9];
  insert into _r(step, got, want, ok) values ('setup 9 real members', coalesce(array_length(p, 1), 0)::text, '9', array_length(p, 1) = 9);
  select coalesce((select rings from public.kr8_week_board(w0, false) where member_id = a), 0) into b0;

  -- 1 Reel reply: B replies 30 s after A's sticker -> +2 both
  mid := pg_temp.mk(a, b, 'reel', 30);
  insert into _r(step, got, want, ok) values ('1 reel reply rewarded', pg_temp.got(a) || '/' || pg_temp.got(b), '2/2', pg_temp.got(a) = 2 and pg_temp.got(b) = 2);
  -- 2 the same pair never again (B's next message, a re-check)
  insert into public.kr8_messages (thread_id, sender, body) select thread_id, b, 'second message here' from public.kr8_messages where id = mid;
  v := public.kr8_hello_reply_check(mid);
  insert into _r(step, got, want, ok) values ('2 pair once ever', pg_temp.got(a) || '/' || pg_temp.got(b) || ' recheck=' || v, '2/2 recheck=false', pg_temp.got(a) = 2 and pg_temp.got(b) = 2 and not v);
  -- 3 vote twin: C's twin hello, D replies 20 s later -> +2 both
  mid := pg_temp.mk(c, d, 'twin', 20);
  insert into _r(step, got, want, ok) values ('3 twin reply rewarded', pg_temp.got(c) || '/' || pg_temp.got(d), '2/2', pg_temp.got(c) = 2 and pg_temp.got(d) = 2);
  -- 4 quick reply under 10 s -> 0, and a later message does not count either (not the first reply)
  mid := pg_temp.mk(e, f, 'reel', 3);
  insert into public.kr8_messages (thread_id, sender, body) select thread_id, f, 'and another one later' from public.kr8_messages where id = mid;
  insert into _r(step, got, want, ok) values ('4 reply under 10 s', pg_temp.got(e) || '/' || pg_temp.got(f), '0/0', pg_temp.got(e) = 0 and pg_temp.got(f) = 0);
  -- 5 sending alone never pays (no reply yet)
  perform pg_temp.mk(g, h, 'reel', 60, null);
  insert into _r(step, got, want, ok) values ('5 send without reply', pg_temp.got(g) || '/' || pg_temp.got(h), '0/0', pg_temp.got(g) = 0 and pg_temp.got(h) = 0);
  -- 6 an ordinary hello (not twin, not Reel) -> 0
  perform pg_temp.mk(h, k, 'plain', 60);
  insert into _r(step, got, want, ok) values ('6 ordinary hello', pg_temp.got(h) || '/' || pg_temp.got(k), '0/0', pg_temp.got(h) = 0 and pg_temp.got(k) = 0);
  -- 7 a one-character / emoji-only reply -> 0
  perform pg_temp.mk(k, g, 'reel', 60, '👍');
  insert into _r(step, got, want, ok) values ('7 one-character reply', pg_temp.got(k) || '/' || pg_temp.got(g), '0/0', pg_temp.got(k) = 0 and pg_temp.got(g) = 0);
  -- 8 cap: A is rewarded with B already (1); replies with E, F, G, H -> A stops at 3, the others still get theirs
  perform pg_temp.mk(e, a, 'reel', 60);   -- A replies to E   (A: 2nd)
  perform pg_temp.mk(a, g, 'twin', 60);   -- G replies to A   (A: 3rd)
  perform pg_temp.mk(h, a, 'reel', 60);   -- A replies to H   (A: capped)
  insert into _r(step, got, want, ok) values ('8 cap 3 rewarded chats a day', 'A=' || pg_temp.got(a) || ' E=' || pg_temp.got(e) || ' G=' || pg_temp.got(g) || ' H=' || pg_temp.got(h),
    'A=6 E=2 G=2 H=2', pg_temp.got(a) = 6 and pg_temp.got(e) = 2 and pg_temp.got(g) = 2 and pg_temp.got(h) = 2);
  -- 9 linked accounts (same face / device) -> 0
  insert into public.kr8_account_links (a, b, reason, detail, first_at, last_at) values (least(k, f), greatest(k, f), 'device', '{}'::jsonb, now(), now()) on conflict do nothing;
  perform pg_temp.mk(f, k, 'reel', 60);
  insert into _r(step, got, want, ok) values ('9 linked pair', pg_temp.got(f) || '/' || pg_temp.got(k), '0/0', pg_temp.got(f) = 0 and pg_temp.got(k) = 0);
  -- 10 test and ghost accounts -> 0
  perform pg_temp.mk(fah, d, 'reel', 60);
  begin perform pg_temp.mk(c, ghost, 'twin', 60); exception when others then insert into _r(step, got, want, ok) values ('10x ghost reply refused by the existing ghost guard', sqlerrm, 'KR8_GHOST', sqlerrm = 'KR8_GHOST'); end;
  insert into _r(step, got, want, ok) values ('10 test / ghost pairs', 'D=' || pg_temp.got(d) || ' C=' || pg_temp.got(c) || ' fah=' || pg_temp.got(fah) || ' ghost=' || pg_temp.got(ghost),
    'D=2 C=2 fah=0 ghost=0', pg_temp.got(d) = 2 and pg_temp.got(c) = 2 and pg_temp.got(fah) = 0 and pg_temp.got(ghost) = 0);
  -- 11 the board, the "as of" board, the lifetime total and "See the math" count them
  select coalesce((select rings from public.kr8_week_board(w0, false) where member_id = a), 0) into b1;
  insert into _r(step, got, want, ok) values ('11a weekly board', b0 || ' -> ' || b1, '+6', b1 = b0 + 6);
  select coalesce((select rings from public.kr8_week_board_at(w0, now() + interval '1 second', false) where member_id = a), 0) into n;
  insert into _r(step, got, want, ok) values ('11b board as of now', n::text, b1::text, n = b1);
  -- "See the math" reads up to the moment the board was last worked out (the ledger is append-only, so move that moment 1 s ahead)
  update public.kr8_week_board_cache_meta set w0 = public.kr8_week_start(now()), computed_at = now() + interval '1 second' where not is_test;
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  x := public.kr8_fair_play(a);
  insert into _r(step, got, want, ok) values ('11c See the math line', (x -> 'replies')::text || ' days=' || (select sum((dj ->> 'replies')::int) from jsonb_array_elements(x -> 'days') dj), 'n 3, rings 6, each 2 days=6',
    (x -> 'replies' ->> 'rings')::int = 6 and (x -> 'replies' ->> 'n')::int = 3 and (x -> 'replies' ->> 'each')::int = 2
    and (select sum((dj ->> 'replies')::int) from jsonb_array_elements(x -> 'days') dj) = 6);
  select lifetime into n from public.kr8_member_rings(a);
  insert into _r(step, got, want, ok) values ('11d lifetime includes', n::text, '>= 6', n >= 6);
  x := public.kr8_bonus_today();
  insert into _r(step, got, want, ok) values ('12 Today bonus section', x::text, 'chats 3, cap 3, each 2', (x ->> 'chats')::int = 3 and (x ->> 'cap')::int = 3 and (x ->> 'each')::int = 2);
  -- 13 not inside the /14 daily-task Rings
  select ((public.kr8_tasks_today()) ->> 'rings_today')::int into n;
  insert into _r(step, got, want, ok) values ('13 outside the /14 cap', n::text, 'unchanged by replies (task Rings only)', not exists (select 1 from public.kr8_rings_ledger l where l.member_id = a and l.reason = 'task' and l.created_at = now()));
  insert into _r(step, got, want, ok) values ('14 grants', concat_ws(',', has_function_privilege('anon', 'public.kr8_bonus_today()', 'execute'), has_function_privilege('authenticated', 'public.kr8_hello_reply_check(bigint)', 'execute')),
    'false,false', not has_function_privilege('anon', 'public.kr8_bonus_today()', 'execute') and not has_function_privilege('authenticated', 'public.kr8_hello_reply_check(bigint)', 'execute'));
end $t$;
select json_agg(json_build_object('step', step, 'ok', ok, 'got', got, 'want', want) order by n) res from _r;
