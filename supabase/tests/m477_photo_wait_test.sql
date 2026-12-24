-- m477: the waiting card photo. Run on a local database with m477 applied; everything is rolled back.
--   psql "$DB" -v ON_ERROR_STOP=1 -f supabase/tests/m477_photo_wait_test.sql
begin;
set local client_min_messages = warning;

create temp table t_case (n int, name text, uid uuid, reason text, kid boolean, sim numeric, lo int, hi int, want text, got text) on commit drop;
insert into t_case (n, name, uid, reason, kid, sim, lo, hi, want) values
  (1, 'refused as child: alone, match 99, adult selfie',  gen_random_uuid(), 'child', true,  99, 24, 32, 'hidden'),
  (2, 'refused as child without the kid flag',                 gen_random_uuid(), 'child', false, 99, 24, 32, 'hidden'),
  (3, 'small face flagged as a child',                         gen_random_uuid(), 'small', true,  99, 24, 32, 'hidden'),
  (4, 'group of adults, selfie 16-22',                         gen_random_uuid(), 'group', false, 99, 16, 22, 'hidden'),
  (5, 'group with a child beside the member',                  gen_random_uuid(), 'group', true,  99, 24, 32, 'hidden'),
  (6, 'group of adults, member matches',                       gen_random_uuid(), 'group', false, 99, 24, 32, 'published'),
  (7, 'small face, adult',                                     gen_random_uuid(), 'small', false, 85, 24, 32, 'published'),
  (8, 'no face',                                               gen_random_uuid(), 'none',  false, 99, 24, 32, 'hidden'),
  (9, 'screenshot',                                            gen_random_uuid(), 'text',  false, 99, 24, 32, 'hidden');

insert into auth.users (id, email) select uid, 'm477-' || n || '@test.invalid' from t_case;
-- a card with no photo, then the photo goes the real way: two refusals, then the member saves it
do $t$
declare c record; photo text; sha text; other uuid; r text; leak int; f record; out text;
begin
  for c in select * from t_case order by n loop
    photo := 'data:image/jpeg;base64,M477WAIT' || c.n || repeat('A', 1600);
    sha := encode(sha256(convert_to(photo, 'UTF8')), 'hex');
    perform public.kr8_photo_refuse(c.uid, repeat('0', 64), c.reason, c.kid);
    if not public.kr8_photo_refuse(c.uid, sha, c.reason, c.kid) and public.kr8_rcfg('face_aws_on', 0) = 1 then raise exception 'case %: the 2nd refusal did not wait', c.n; end if;
    perform set_config('request.jwt.claims', json_build_object('sub', c.uid, 'role', 'authenticated')::text, true);
    insert into public.kr8_members (user_id, first_name, langs, photo, age_ok_at) values (c.uid, 'Am477' || c.n, '{EN}', photo, now());
    if (select m.photo from public.kr8_members m where m.user_id = c.uid) is not null then raise exception 'case %: the waiting photo is on the card', c.n; end if;
    if (public.kr8_me() -> 'card' ->> 'photo_wait') is distinct from photo then raise exception 'case %: the owner does not get it', c.n; end if;
    perform public.kr8_note_photo_check(true);
    if (select m.photo_check from public.kr8_members m where m.user_id = c.uid) is distinct from 'no_face' then raise exception 'case %: no_face was undone', c.n; end if;
    perform set_config('request.jwt.claims', '', true);
  end loop;

  -- nobody else sees a waiting photo: ask the reading functions as another member (case 1) about case 2
  select uid into other from t_case where n = 1;
  perform set_config('request.jwt.claims', json_build_object('sub', other, 'role', 'authenticated')::text, true);
  for f in select * from (values
      ('People',  'select to_jsonb(x)::text from public.kr8_people(200) x'),
      ('profile', format('select to_jsonb(x)::text from public.kr8_profile(%L::uuid) x', (select uid from t_case where n = 2))),
      ('profile photos', format('select to_jsonb(x)::text from public.kr8_member_photos(%L::uuid) x', (select uid from t_case where n = 2))),
      ('Reels',   'select to_jsonb(x)::text from public.kr8_feed(null, 100) x'),
      ('Thread',  'select to_jsonb(x)::text from public.kr8_thread_feed(null, 50) x'),
      ('Ask',     format('select to_jsonb(x)::text from public.kr8_ask_person(%L::uuid) x', (select uid from t_case where n = 2))),
      ('chat',    'select to_jsonb(x)::text from public.kr8_inbox() x'),
      ('board',   'select to_jsonb(x)::text from public.kr8_board_peek() x'),
      ('web page avatar', format('select to_jsonb(x)::text from public.kr8_ask_public_avatar(%L) x', (select uid from t_case where n = 2)))
    ) v(surface, q) loop
    begin
      execute 'select count(*) from (' || f.q || ') y(t) where t like ''%M477WAIT%''' into leak;
    exception when others then raise warning 'surface % not asked: %', f.surface, sqlerrm; leak := 0;
    end;
    if leak > 0 then raise exception 'the waiting photo shows in %', f.surface; end if;
  end loop;
  perform set_config('request.jwt.claims', '', true);
  -- and no reading function or view knows the table at all
  if exists (select 1 from pg_proc p where p.prosrc like '%kr8_photo_wait%' and p.proname not in
       ('kr8_face_aws_gate','kr8_face_card_nudge','kr8_me','kr8_note_photo_check','kr8_photo_face_guard','kr8_photo_refuse','kr8_photo_wait_gone','kr8_photo_wait_settle'))
     or exists (select 1 from pg_views where definition like '%kr8_photo_wait%') then raise exception 'something new reads kr8_photo_wait'; end if;
  if has_table_privilege('authenticated', 'public.kr8_photo_wait', 'select') or has_table_privilege('anon', 'public.kr8_photo_wait', 'select') then raise exception 'kr8_photo_wait is readable'; end if;

  -- the automatic face check passes
  for c in select * from t_case order by n loop
    sha := encode(sha256(convert_to('data:image/jpeg;base64,M477WAIT' || c.n || repeat('A', 1600), 'UTF8')), 'hex');
    update public.kr8_members set verified = true where user_id = c.uid;
    out := public.kr8_photo_wait_settle(c.uid, sha, c.sim, c.lo, c.hi);
    update t_case set got = out where n = c.n;
    perform set_config('request.jwt.claims', json_build_object('sub', c.uid, 'role', 'authenticated')::text, true);
    if (out = 'published') <> coalesce((select m.photo like '%M477WAIT%' from public.kr8_members m where m.user_id = c.uid), false) then raise exception 'case %: card and answer differ', c.n; end if;
    if (out = 'hidden') <> coalesce((public.kr8_me() -> 'card' ->> 'photo_redo')::boolean, false) then raise exception 'case %: ask-for-a-new-photo is wrong', c.n; end if;
    perform set_config('request.jwt.claims', '', true);
  end loop;
end $t$;

-- the selfie offer and the old "change your card photo" message
do $t$
declare c record; sha text := encode(sha256(convert_to('data:image/jpeg;base64,M477SELFIE' || repeat('B', 1600), 'UTF8')), 'hex'); photo text := 'data:image/jpeg;base64,M477SELFIE' || repeat('B', 1600);
begin
  select * into c from t_case where n = 1;   -- verified, photo hidden
  if public.kr8_face_card_nudge(c.uid, 'mismatch') then raise exception 'card nudge sent to a member asked for a new photo'; end if;
  if public.kr8_selfie_offer(c.uid, sha, 17, 25) or public.kr8_selfie_offer(c.uid, sha, 18, 19) or public.kr8_selfie_offer(c.uid, sha, null, null) then raise exception 'selfie offered to an unclear age'; end if;
  insert into public.kr8_minor_holds (user_id, reason) values (c.uid, 'aws');
  if public.kr8_selfie_offer(c.uid, sha, 24, 32) then raise exception 'selfie offered under an open hold'; end if;
  delete from public.kr8_minor_holds where user_id = c.uid;
  if exists (select 1 from public.kr8_photo_passes p where p.user_id = c.uid and p.sha = encode(sha256(convert_to(photo, 'UTF8')), 'hex') and p.verdict = 'ok') then raise exception 'a pass without an offer'; end if;
  if not public.kr8_selfie_offer(c.uid, sha, 18, 24) then raise exception 'no selfie offer for an adult'; end if;
  perform set_config('request.jwt.claims', json_build_object('sub', c.uid, 'role', 'authenticated')::text, true);
  if (select m.photo from public.kr8_members m where m.user_id = c.uid) is not null then raise exception 'the selfie was published without a tap'; end if;
  perform public.kr8_save_card('Am477', '{EN}', '', 'Bangkok', 'local', photo, true);
  if (select m.photo from public.kr8_members m where m.user_id = c.uid) is distinct from photo then raise exception 'the tapped selfie was not saved'; end if;
  if (public.kr8_me() -> 'card' ->> 'photo_redo') is not null then raise exception 'still asked for a photo'; end if;
  perform set_config('request.jwt.claims', '', true);
  select * into c from t_case where n = 6;   -- has a visible photo
  if public.kr8_selfie_offer(c.uid, sha, 24, 32) then raise exception 'selfie offered over a visible photo'; end if;
end $t$;

select n, name, want, got, case when got = want then 'ok' else 'FAIL' end as result from t_case order by n;
do $t$ begin if exists (select 1 from t_case where got is distinct from want) then raise exception 'm477: a case failed'; end if; end $t$;
rollback;
