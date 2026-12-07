-- m326 tests (after m326, inside begin ... rollback). Raises on the first failure.
do $t$
declare A uuid; p1 uuid := gen_random_uuid(); p2 uuid := gen_random_uuid(); p3 uuid := gen_random_uuid(); p4 uuid := gen_random_uuid(); p5 uuid := gen_random_uuid();
        h bigint[] := array[x'0F0F33CC55AA6699'::bigint, x'3C3C0FF0A5A55A5A'::bigint, x'6699C3C30FF0AA55'::bigint];
        g bigint[] := array[x'1E2D3C4B5A697887'::bigint, x'7766554433221100'::bigint & x'7F7F7F7F7F7F7F7F'::bigint | x'0101010101010101'::bigint, x'5AA55AA5C33C3CC3'::bigint];
        st text; n int;
begin
  select m.user_id into A from public.kr8_members m where public.kr8_is_test_member(m.user_id) and coalesce(m.verified, false) and not m.ghost order by m.member_no limit 1;
  if A is null then raise exception 'M326_TESTS need a verified test member'; end if;
  -- known live pair (Reaper, same file) is the same clip; two different clips are not
  if not public.kr8_reel_same_clip('6170baf8-1488-4056-9926-6869823bc190', '929d8094-9679-47d4-b813-9fc0d3c418ec') then raise exception 'M326_TESTS live copy pair not matched'; end if;
  if public.kr8_reel_same_clip('6170baf8-1488-4056-9926-6869823bc190', '17cc4e9b-5ad0-4b37-98c4-3202d01210b6') then raise exception 'M326_TESTS different members matched'; end if;
  -- 1b. a later copy is hidden when its prints arrive
  insert into public.kr8_posts (id, author, kind, area, body, video_path, poster_path, duration_ms, width, height, status, created_at) values
    (p1, A, 'reel', 'Bangkok', 't1', A || '/' || p1 || '.mp4', A || '/' || p1 || '.jpg', 9000, 720, 1280, 'approved', now() - interval '2 hours'),
    (p2, A, 'reel', 'Bangkok', 't2', A || '/' || p2 || '.mp4', A || '/' || p2 || '.jpg', 9080, 720, 1280, 'approved', now() - interval '1 hour'),
    (p3, A, 'reel', 'Bangkok', 't3', A || '/' || p3 || '.mp4', A || '/' || p3 || '.jpg', 9050, 720, 1280, 'approved', now() - interval '30 minutes');
  insert into public.kr8_reel_prints (video_path, owner, post_id, at, dhash, source) select A || '/' || p1 || '.mp4', A, p1, 'f' || i, h[i], 'test' from generate_series(1, 3) i;
  insert into public.kr8_reel_prints (video_path, owner, post_id, at, dhash, source) select A || '/' || p2 || '.mp4', A, p2, 'f' || i, h[i], 'test' from generate_series(1, 3) i;
  insert into public.kr8_reel_prints (video_path, owner, post_id, at, dhash, source) select A || '/' || p3 || '.mp4', A, p3, 'f' || i, g[i], 'test' from generate_series(1, 3) i;
  select status into st from public.kr8_posts where id = p2;
  if st <> 'hidden' then raise exception 'M326_TESTS later copy not hidden (%)', st; end if;
  if (select review_note from public.kr8_posts where id = p2) !~ 'same clip' then raise exception 'M326_TESTS no bilingual note'; end if;
  if (select status from public.kr8_posts where id = p1) <> 'approved' then raise exception 'M326_TESTS the original was hidden'; end if;
  if (select status from public.kr8_posts where id = p3) <> 'approved' then raise exception 'M326_TESTS a different clip (same length) was hidden'; end if;
  -- 3. hide one copy, hide all / feed-off one, feed-off all
  update public.kr8_posts set status = 'approved' where id = p2;   -- the founder lets the copy back
  update public.kr8_posts set feed_off = true, feed_off_reason = 'test' where id = p1;
  if not (select feed_off from public.kr8_posts where id = p2) then raise exception 'M326_TESTS feed-off did not reach the copy'; end if;
  update public.kr8_posts set hidden = true where id = p1;
  if (select status from public.kr8_posts where id = p2) <> 'hidden' then raise exception 'M326_TESTS hide did not reach the copy'; end if;
  if (select status from public.kr8_posts where id = p3) <> 'approved' then raise exception 'M326_TESTS hide reached a different clip'; end if;
  -- an automatic same-clip hide does not reach the original
  insert into public.kr8_posts (id, author, kind, area, body, video_path, poster_path, duration_ms, width, height, status, created_at) values
    (p5, A, 'reel', 'Bangkok', 't5', A || '/' || p5 || '.mp4', A || '/' || p5 || '.jpg', 9030, 720, 1280, 'approved', now() - interval '20 minutes');
  update public.kr8_posts set status = 'approved', hidden = false where id = p1;
  update public.kr8_posts set status = 'hidden', review_note = 'x' || chr(10) || 'This is the same clip as your earlier Reel. Post a new one to earn Rings.' where id = p5;
  if (select status from public.kr8_posts where id = p1) <> 'approved' then raise exception 'M326_TESTS an automatic same-clip hide reached the original'; end if;
  -- 2. Rings only after the check
  insert into public.kr8_posts (id, author, kind, area, body, video_path, poster_path, duration_ms, width, height, status, created_at) values
    (p4, A, 'reel', 'Bangkok', 't4', A || '/' || p4 || '.mp4', A || '/' || p4 || '.jpg', 12000, 720, 1280, 'approved', now());
  if public.kr8_reel_pay_ok(p4) then raise exception 'M326_TESTS pay_ok without a check'; end if;
  if public.kr8_rv_post_pay(p4) <> 0 then raise exception 'M326_TESTS paid before the check'; end if;
  insert into public.kr8_reel_quality (post_id, scanned_at, frames, features, score, suggest) values (p4, now(), 3, '{"frames":[{"person":91}]}', 70, 'profile');
  if not public.kr8_reel_pay_ok(p4) then raise exception 'M326_TESTS person seen but not pay_ok'; end if;
  -- 4. junk strikes in kr8_create_reel
  if position('hidden_n < 2' in pg_get_functiondef('public.kr8_create_reel(text,text,integer,integer,integer,text,text,boolean)'::regprocedure)) = 0 then raise exception 'M326_TESTS junk strikes not in create_reel'; end if;
  if position('#hide/' in pg_get_functiondef('public.kr8_fntfy_reel(uuid)'::regprocedure)) = 0 then raise exception 'M326_TESTS ntfy has no Hide link'; end if;
  raise notice 'M326_TESTS_OK';
end $t$;
