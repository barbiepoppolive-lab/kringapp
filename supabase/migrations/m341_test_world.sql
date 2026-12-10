-- m341 (10 Dec, founder approved): Kring Test world. APPLIED LIVE in five parts (apply_migration):
--   m341a_test_world_table, m341b_test_world_guard, m341c_test_world_triggers, m341d_test_world_generations, m341e_test_world_feed.
-- This file is the record of what is live. Part d replaced the first draft's reset (which deleted rows) with "generations":
-- a reset never deletes anything; it retires the current four test cards (ghosted: hidden everywhere, still test, still
-- walled off) and creates four fresh test accounts (test-<me|mint|ploy|nat>-g<N>@kring.test) with seeded cards, posts,
-- likes, Rings and invites. Friends take no member number; the founder's test card takes one (needed for his invite code).
-- kr8_test_world_tpl holds the four profiles. Part e: test-world photos go on the test Feed at once, friends' photos carry a song.
-- Undo: m341_test_world_UNDO.sql (backup of kr8_test_hidden: kr8_fn_backups 'kr8_test_hidden_pre_testworld_10dec').
--
-- Draft below (parts a, b, c as applied; the reset/seed functions in it were superseded by part d, appended at the end).
-- m341 (10 Dec, founder approved): Kring Test world.
-- One private test member card for the founder (role 'me') plus three test friends (Test Mint, Test Ploy, Test Nat).
-- Everything they do stays inside the test world:
--   * kr8_test_hidden: a real member never sees a test author (unchanged rule) AND a test-world viewer sees only test
--     members (plus the Kring Team), so the test feed / People / Ask are their own little world.
--   * kr8_tw_guard_trg: no like, save, comment, follow, hello, chat, vote, reaction, view or profile view can cross
--     between the test world and a real member (refused with KR8_TEST_WORLD, or silently skipped for views).
--   * test accounts never get a push subscription (the phone's real push belongs to the real account).
--   * test emails (@kring.test) + names "Test …" + qa = true make kr8_is_test_member true, so every admin number,
--     funnel, board and alert that already excludes test members excludes them too. The weekly board uses p_test.
-- Friends auto-reply to the founder's chat messages and like his posts (server-side triggers, no AI, no cost).
-- kr8_admin_test_signin (admins only): a fresh one-time password for the test card, used at once by the admin page
-- to sign in a separate storage scope; nothing secret is ever put in a link.
-- kr8_test_reset(p_new_member): wipes the test world back to fresh (admins, or the test card itself).
-- Backup of the one changed function: kr8_fn_backups 'kr8_test_hidden_pre_testworld_10dec'. Undo: m341_test_world_UNDO.sql.

insert into public.kr8_fn_backups (name, saved_at, def)
select 'kr8_test_hidden_pre_testworld_10dec', now(), pg_get_functiondef('public.kr8_test_hidden(uuid,uuid)'::regprocedure)
where not exists (select 1 from public.kr8_fn_backups where name = 'kr8_test_hidden_pre_testworld_10dec');

create table if not exists public.kr8_test_world (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('me', 'friend')),
  email text not null unique,
  first_name text not null,
  photo text,
  area text not null default 'Bangkok',
  bio text not null default '',
  langs text[] not null default array['TH', 'EN'],
  lines text[] not null default '{}',
  member_no int unique,
  seed_order int not null default 0,
  created_at timestamptz not null default now()
);
alter table public.kr8_test_world enable row level security;
revoke all on public.kr8_test_world from public, anon, authenticated;

create or replace function public.kr8_in_test_world(p uuid)
returns boolean language sql stable security definer set search_path = public, pg_temp as $$
  select p is not null and exists (select 1 from public.kr8_test_world w where w.user_id = p)
$$;
revoke all on function public.kr8_in_test_world(uuid) from public, anon;
grant execute on function public.kr8_in_test_world(uuid) to authenticated;

-- the one changed function: same rule as before, plus "a test-world viewer sees only test members and the Kring Team"
create or replace function public.kr8_test_hidden(p_viewer uuid, p_author uuid)
returns boolean language sql stable security definer set search_path = public, pg_temp as $$
  select p_author is not null and p_author is distinct from p_viewer and (
      (public.kr8_is_test_member(p_author) and not (p_viewer is not null and public.kr8_is_test_member(p_viewer)))
   or (p_viewer is not null and public.kr8_in_test_world(p_viewer) and not public.kr8_is_test_member(p_author) and not public.kr8_is_team(p_author)))
$$;

-- crossing check: true when actor and target are on different sides (test world vs a real member)
create or replace function public.kr8_tw_cross(p_actor uuid, p_target uuid)
returns boolean language sql stable security definer set search_path = public, pg_temp as $$
  select p_actor is not null and p_target is not null and p_actor is distinct from p_target and (
      (public.kr8_in_test_world(p_actor) and not public.kr8_is_test_member(p_target) and not public.kr8_is_team(p_target))
   or (public.kr8_in_test_world(p_target) and not public.kr8_is_test_member(p_actor) and not public.kr8_is_team(p_actor)))
$$;
revoke all on function public.kr8_tw_cross(uuid, uuid) from public, anon;

create or replace function public.kr8_tw_guard_trg()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
declare r jsonb := to_jsonb(new); actor uuid; t1 uuid; t2 uuid; tk text; tid uuid;
begin
  if not exists (select 1 from public.kr8_test_world) then return new; end if;
  case tg_table_name
    when 'kr8_post_likes', 'kr8_post_saves' then
      actor := (r ->> 'user_id')::uuid; select author into t1 from public.kr8_posts where id = (r ->> 'post_id')::uuid;
    when 'kr8_reel_comments' then
      actor := (r ->> 'author')::uuid; select author into t1 from public.kr8_posts where id = (r ->> 'post_id')::uuid;
      t2 := nullif(r ->> 'reply_to', '')::uuid;
    when 'kr8_follows' then actor := (r ->> 'follower')::uuid; t1 := (r ->> 'followee')::uuid;
    when 'kr8_threads' then actor := (r ->> 'user_a')::uuid; t1 := (r ->> 'user_b')::uuid;
    when 'kr8_messages' then
      actor := (r ->> 'sender')::uuid;
      select case when x.user_a = actor then x.user_b else x.user_a end into t1 from public.kr8_threads x where x.id = (r ->> 'thread_id')::uuid;
    when 'kr8_ask_answers' then
      actor := (r ->> 'author')::uuid; select author into t1 from public.kr8_posts where id = (r ->> 'post_id')::uuid;
      if nullif(r ->> 'parent_id', '') is not null then select author into t2 from public.kr8_ask_answers where id = (r ->> 'parent_id')::uuid; end if;
    when 'kr8_ask_votes' then
      actor := (r ->> 'user_id')::uuid; tk := r ->> 'target_kind'; tid := nullif(r ->> 'target_id', '')::uuid;
      select author into t1 from public.kr8_ask_answers where id = tid;
      if t1 is null then select author into t1 from public.kr8_posts where id = tid; end if;
    when 'kr8_ask_reactions' then
      actor := (r ->> 'user_id')::uuid; select author into t1 from public.kr8_ask_answers where id = (r ->> 'answer_id')::uuid;
    when 'kr8_profile_views' then actor := (r ->> 'viewer')::uuid; t1 := (r ->> 'viewed')::uuid;
    when 'kr8_post_views' then actor := auth.uid(); select author into t1 from public.kr8_posts where id = (r ->> 'post_id')::uuid;
    when 'kr8_besties' then actor := (r ->> 'a')::uuid; t1 := (r ->> 'b')::uuid;
    when 'kr8_duo_streaks' then actor := (r ->> 'invitee')::uuid; t1 := (r ->> 'inviter')::uuid;
    when 'kr8_task_reason_ups' then
      actor := (r ->> 'voter')::uuid; select member_id into t1 from public.kr8_task_vote_reasons where id = (r ->> 'reason_id')::uuid;
    when 'kr8_ask_local' then actor := (r ->> 'sender')::uuid; t1 := (r ->> 'local_id')::uuid;
    when 'kr8_push_subs' then
      if public.kr8_in_test_world((r ->> 'user_id')::uuid) then raise exception 'KR8_TEST_WORLD'; end if;
      return new;
    when 'kr8_roast_comments', 'kr8_task_vote_reasons' then
      -- public free text shown to everyone: not from the test world
      if public.kr8_in_test_world((r ->> 'member_id')::uuid) then raise exception 'KR8_TEST_WORLD'; end if;
      return new;
    else return new;
  end case;
  if public.kr8_tw_cross(actor, t1) or public.kr8_tw_cross(actor, t2) then
    if tg_argv[0] = 'skip' then return null; end if;
    raise exception 'KR8_TEST_WORLD';
  end if;
  return new;
end $$;

do $$
declare x record;
begin
  for x in select * from (values
    ('kr8_post_likes', 'refuse'), ('kr8_post_saves', 'refuse'), ('kr8_reel_comments', 'refuse'), ('kr8_follows', 'refuse'),
    ('kr8_threads', 'refuse'), ('kr8_messages', 'refuse'), ('kr8_ask_answers', 'refuse'), ('kr8_ask_votes', 'refuse'),
    ('kr8_ask_reactions', 'refuse'), ('kr8_profile_views', 'skip'), ('kr8_post_views', 'skip'), ('kr8_besties', 'refuse'),
    ('kr8_duo_streaks', 'skip'), ('kr8_task_reason_ups', 'refuse'), ('kr8_ask_local', 'refuse'), ('kr8_push_subs', 'refuse'),
    ('kr8_roast_comments', 'refuse'), ('kr8_task_vote_reasons', 'refuse')) v(tbl, mode)
  loop
    if to_regclass('public.' || x.tbl) is null then continue; end if;
    execute format('drop trigger if exists kr8_tw_guard on public.%I', x.tbl);
    if x.tbl = 'kr8_push_subs' then
      execute format('create trigger kr8_tw_guard before insert or update on public.%I for each row execute function public.kr8_tw_guard_trg(%L)', x.tbl, x.mode);
    else
      execute format('create trigger kr8_tw_guard before insert on public.%I for each row execute function public.kr8_tw_guard_trg(%L)', x.tbl, x.mode);
    end if;
  end loop;
end $$;

-- member cards in the test world: always test (qa), face check done (no real face check, no look-alike match against
-- the founder's real card), a fixed member number, never a real inviter; the founder's card re-links his 3 friends.
create or replace function public.kr8_tw_member_trg()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
declare w public.kr8_test_world;
begin
  select * into w from public.kr8_test_world where user_id = new.user_id;
  if w.user_id is null then return new; end if;
  new.qa := true;
  if tg_op = 'INSERT' then
    new.verified := true;
    if w.member_no is not null then new.member_no := w.member_no; end if;
    new.age_ok_at := coalesce(new.age_ok_at, now());
  end if;
  if w.role = 'me' then
    -- only a test inviter can ever be credited (an invite link from a real member is ignored here)
    if new.ref_code is not null and not exists (select 1 from public.kr8_members m join public.kr8_test_world tw on tw.user_id = m.user_id
         where lower(new.ref_code) = 'k' || lpad(m.member_no::text, 5, '0')) then new.ref_code := null; end if;
    new.src_code := null;
  end if;
  return new;
end $$;
drop trigger if exists kr8_ab_tw_member on public.kr8_members;
create trigger kr8_ab_tw_member before insert or update on public.kr8_members for each row execute function public.kr8_tw_member_trg();

create or replace function public.kr8_tw_member_after_trg()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
declare code text;
begin
  if not exists (select 1 from public.kr8_test_world w where w.user_id = new.user_id and w.role = 'me') then return null; end if;
  update public.kr8_test_world set member_no = new.member_no where user_id = new.user_id and member_no is null;
  code := 'k' || lpad(new.member_no::text, 5, '0');
  -- his three test friends joined with his invite link
  update public.kr8_members m set ref_code = code, ref_set_at = coalesce(m.ref_set_at, now())
   where m.user_id in (select user_id from public.kr8_test_world where role = 'friend') and m.ref_code is distinct from code;
  return null;
end $$;
drop trigger if exists kr8_tw_member_after on public.kr8_members;
create trigger kr8_tw_member_after after insert on public.kr8_members for each row execute function public.kr8_tw_member_after_trg();

-- posts from the test world are live at once (no review queue); the founder's posts get likes from his test friends
create or replace function public.kr8_tw_post_trg()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if public.kr8_in_test_world(new.author) and new.kind in ('reel', 'photo', 'soi') and new.status = 'pending' then
    new.status := 'approved'; new.reviewed_at := now(); new.review_note := 'auto: test world';
  end if;
  return new;
end $$;
drop trigger if exists zz_kr8_tw_post on public.kr8_posts;
create trigger zz_kr8_tw_post before insert or update of status on public.kr8_posts for each row execute function public.kr8_tw_post_trg();

create or replace function public.kr8_tw_post_likes_trg()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
declare n int;
begin
  if new.kind not in ('reel', 'photo') or not exists (select 1 from public.kr8_test_world where user_id = new.author and role = 'me') then return null; end if;
  insert into public.kr8_post_likes (post_id, user_id)
  select new.id, w.user_id from public.kr8_test_world w join public.kr8_members m on m.user_id = w.user_id where w.role = 'friend'
  on conflict do nothing;
  get diagnostics n = row_count;
  if n > 0 then update public.kr8_posts set likes_count = likes_count + n where id = new.id; end if;
  return null;
end $$;
drop trigger if exists zz_kr8_tw_post_likes on public.kr8_posts;
create trigger zz_kr8_tw_post_likes after insert on public.kr8_posts for each row execute function public.kr8_tw_post_likes_trg();

-- a test friend answers the founder's chat message at once with a short friendly line
create or replace function public.kr8_tw_reply_trg()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
declare t public.kr8_threads; f public.kr8_test_world; k int; other uuid;
begin
  if not exists (select 1 from public.kr8_test_world where user_id = new.sender and role = 'me') then return null; end if;
  select * into t from public.kr8_threads where id = new.thread_id;
  other := case when t.user_a = new.sender then t.user_b else t.user_a end;
  select * into f from public.kr8_test_world where user_id = other and role = 'friend';
  if f.user_id is null or coalesce(array_length(f.lines, 1), 0) = 0 then return null; end if;
  select count(*) into k from public.kr8_messages where thread_id = t.id and sender = other;
  if t.status = 'pending' then update public.kr8_threads set status = 'open' where id = t.id; end if;
  insert into public.kr8_messages (thread_id, sender, body, created_at)
  values (t.id, other, f.lines[1 + (k % array_length(f.lines, 1))], clock_timestamp() + interval '1 second');
  update public.kr8_threads set last_at = clock_timestamp() + interval '1 second' where id = t.id;
  return null;
end $$;
drop trigger if exists zz_kr8_tw_reply on public.kr8_messages;
create trigger zz_kr8_tw_reply after insert on public.kr8_messages for each row execute function public.kr8_tw_reply_trg();

-- one test account (auth user) by e-mail; returns its id
create or replace function public.kr8_tw_user(p_email text)
returns uuid language plpgsql security definer set search_path = public, pg_temp as $$
declare uid uuid;
begin
  select id into uid from auth.users where lower(email) = lower(p_email);
  if uid is null then
    uid := gen_random_uuid();
    insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
                            confirmation_token, recovery_token, email_change_token_new, email_change,
                            raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
    values ('00000000-0000-0000-0000-000000000000', uid, 'authenticated', 'authenticated', lower(p_email),
            extensions.crypt(encode(extensions.gen_random_bytes(24), 'hex'), extensions.gen_salt('bf', 10)), now(),
            '', '', '', '', '{"provider":"email","providers":["email"]}'::jsonb, '{"email_verified":true}'::jsonb, now(), now());
    insert into auth.identities (provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
    values (uid::text, uid, jsonb_build_object('sub', uid::text, 'email', lower(p_email), 'email_verified', true, 'phone_verified', false),
            'email', null, now(), now());
  end if;
  return uid;
end $$;
revoke all on function public.kr8_tw_user(text) from public, anon, authenticated;

-- wipe everything the test world did, then seed it again (friends' cards, posts, a few Rings; the founder's card unless p_new_member)
create or replace function public.kr8_tw_seed(p_new_member boolean)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare u uuid[]; x record; me public.kr8_test_world; pid uuid; i int := 0;
  c1 text := current_setting('request.jwt.claims', true); c2 text := current_setting('request.jwt.claim.sub', true);
  pics text[] := array['thonglor', 'lumphini-park', 'charoen-krung', 'siam-square', 'talat-phlu', 'rama-viii-bridge'];
  caps text[] := array['Thonglor night, who''s out? 🌃', 'Morning run at Lumphini 🏃', 'Charoen Krung cafés hit different ☕',
                       'Siam Square after class', 'Talat Phlu snacks 😋', 'Rama VIII sunset 🌇'];
begin
  select array_agg(user_id) into u from public.kr8_test_world;
  if u is null then return jsonb_build_object('ok', false, 'why', 'no test world'); end if;
  -- seed as the system (like SQL / cron), not as the signed-in person: the member's own photo / face gates do not apply
  perform set_config('request.jwt.claims', '', true); perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('kr8.mirror_seed', '1', true);
  delete from public.kr8_threads where user_a = any(u) or user_b = any(u);
  delete from public.kr8_posts where author = any(u);
  for x in select * from (values ('kr8_post_likes', 'user_id'), ('kr8_post_saves', 'user_id'), ('kr8_post_hidden', 'user_id'),
      ('kr8_post_shares', 'user_id'), ('kr8_ask_answers', 'author'), ('kr8_answers', 'author'), ('kr8_ask_votes', 'user_id'),
      ('kr8_ask_reactions', 'user_id'), ('kr8_ask_answer_hidden', 'user_id'), ('kr8_reports', 'reporter'), ('kr8_prizes', 'member_id'),
      ('kr8_reward_claims', 'member_id'), ('kr8_saved_ledger', 'member_id'), ('kr8_ask_awards', 'member_id'), ('kr8_visitor_hearts', 'user_id'),
      ('kr8_help_events', 'user_id'), ('kr8_duo_streaks', 'inviter'), ('kr8_duo_streaks', 'invitee'), ('kr8_follows', 'follower'),
      ('kr8_follows', 'followee'), ('kr8_member_coach', 'user_id'), ('kr8_terms_log', 'user_id'), ('kr8_verifications', 'user_id'),
      ('kr8_photo_passes', 'user_id'), ('kr8_face_prints', 'user_id'), ('kr8_face_vectors', 'user_id'), ('kr8_face_decisions', 'user_id'),
      ('kr8_account_links', 'a'), ('kr8_account_links', 'b'), ('kr8_blocks', 'blocker'), ('kr8_blocks', 'blocked'),
      ('kr8_claims', 'user_id'), ('kr8_traveller_requests', 'user_id'), ('kr8_protect_flags', 'user_id'), ('kr8_digest_prefs', 'user_id'),
      ('kr8_line_links', 'user_id'), ('kr8_push_subs', 'user_id')) v(tbl, col)
  loop
    if to_regclass('public.' || x.tbl) is null then continue; end if;
    if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = x.tbl and column_name = x.col) then continue; end if;
    execute format('delete from public.%I where %I = any($1)', x.tbl, x.col) using u;
  end loop;
  delete from public.kr8_members where user_id = any(u);   -- Rings, tasks, board rows go with the card
  perform set_config('kr8.mirror_seed', '', true);

  -- friends (and the founder's card) again
  for x in select * from public.kr8_test_world where role = 'friend' or not p_new_member order by (role = 'me') desc, seed_order loop
    insert into public.kr8_members (user_id, first_name, photo, langs, bio, area, who, age_ok_at, verified, terms_accepted_at, terms_version,
                                    promo_ok, promo_ok_at, gender, qa)
    values (x.user_id, x.first_name, x.photo, x.langs, x.bio, x.area, 'local', now(), true, now(), 'member-2026-11-17', true, now(),
            case when x.first_name in ('Test Mint', 'Test Ploy') then 'female' when x.first_name = 'Test Nat' then 'male' end, true);
  end loop;

  -- the friends joined with his invite link (when his card is there; a new-member card re-links them when it is made)
  update public.kr8_members f set ref_code = 'k' || lpad(mm.member_no::text, 5, '0'), ref_set_at = now()
    from public.kr8_members mm join public.kr8_test_world wm on wm.user_id = mm.user_id and wm.role = 'me'
   where f.user_id in (select user_id from public.kr8_test_world where role = 'friend');

  -- two photo posts each from the friends, a few Rings so the test board has people on it
  for x in select * from public.kr8_test_world where role = 'friend' order by seed_order loop
    for k in 0..1 loop
      i := i + 1;
      insert into public.kr8_posts (author, kind, area, body, photo, status, reviewed_at, review_note, created_at)
      values (x.user_id, 'photo', x.area, caps[i], 'https://kringapp.com/app/media/places/' || pics[i] || '.jpg', 'approved', now(), 'auto: test world',
              now() - make_interval(hours => i * 3))
      returning id into pid;
    end loop;
    begin
      insert into public.kr8_rings_ledger (member_id, delta, reason, ref_id) values (x.user_id, 18 - x.seed_order * 5, 'task', 'testworld-seed');
    exception when others then null;
    end;
  end loop;
  -- the friends like each other's posts (a test feed that looks alive)
  insert into public.kr8_post_likes (post_id, user_id)
  select p.id, w.user_id from public.kr8_posts p join public.kr8_test_world w on w.role = 'friend' and w.user_id <> p.author
   where p.author in (select user_id from public.kr8_test_world where role = 'friend') on conflict do nothing;
  update public.kr8_posts p set likes_count = (select count(*) from public.kr8_post_likes l where l.post_id = p.id)
   where p.author in (select user_id from public.kr8_test_world where role = 'friend');

  perform set_config('request.jwt.claims', coalesce(c1, ''), true); perform set_config('request.jwt.claim.sub', coalesce(c2, ''), true);
  select * into me from public.kr8_test_world where role = 'me';
  return jsonb_build_object('ok', true, 'new_member', p_new_member,
    'me_card', exists (select 1 from public.kr8_members where user_id = me.user_id),
    'friends', (select count(*) from public.kr8_members m join public.kr8_test_world w on w.user_id = m.user_id where w.role = 'friend'));
end $$;
revoke all on function public.kr8_tw_seed(boolean) from public, anon, authenticated;

-- reset: the admin (from Kring admin) or the test card itself (the TEST badge in the test app)
create or replace function public.kr8_test_reset(p_new_member boolean default false)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null then raise exception 'KR8_SIGN_IN'; end if;
  if not public.kr8_is_admin() and not exists (select 1 from public.kr8_test_world where user_id = auth.uid() and role = 'me') then
    raise exception 'KR8_ADMIN_ONLY';
  end if;
  perform pg_advisory_xact_lock(hashtext('kr8-test-reset'));
  return public.kr8_tw_seed(coalesce(p_new_member, false));
end $$;
revoke all on function public.kr8_test_reset(boolean) from public, anon;
grant execute on function public.kr8_test_reset(boolean) to authenticated;

-- the admin's "Open Kring Test": a fresh one-time password for the test card, used at once by the admin page
create or replace function public.kr8_admin_test_signin()
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare uid uuid; em text; pw text;
begin
  if auth.uid() is null or not public.kr8_is_admin() then raise exception 'KR8_ADMIN_ONLY'; end if;
  select w.user_id, u.email into uid, em from public.kr8_test_world w join auth.users u on u.id = w.user_id where w.role = 'me';
  if uid is null then raise exception 'KR8_NO_TEST_WORLD'; end if;
  pw := encode(extensions.gen_random_bytes(24), 'hex');
  update auth.users set encrypted_password = extensions.crypt(pw, extensions.gen_salt('bf', 10)), banned_until = null, updated_at = now()
   where id = uid;
  return jsonb_build_object('email', em, 'password', pw,
    'card', exists (select 1 from public.kr8_members where user_id = uid));
end $$;
revoke all on function public.kr8_admin_test_signin() from public, anon;
grant execute on function public.kr8_admin_test_signin() to authenticated;

-- is this sign-in the test card? (the app shows the TEST badge menu only then)
create or replace function public.kr8_test_me()
returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
  select jsonb_build_object('test', exists (select 1 from public.kr8_test_world where user_id = auth.uid() and role = 'me'))
$$;
revoke all on function public.kr8_test_me() from public, anon;
grant execute on function public.kr8_test_me() to authenticated;

-- the four accounts
do $$
declare me uuid; m uuid; p uuid; n uuid;
begin
  me := public.kr8_tw_user('test-me@kring.test');
  m := public.kr8_tw_user('test-mint@kring.test');
  p := public.kr8_tw_user('test-ploy@kring.test');
  n := public.kr8_tw_user('test-nat@kring.test');
  insert into public.kr8_test_world (user_id, role, email, first_name, photo, area, bio, langs, lines, seed_order) values
   (me, 'me', 'test-me@kring.test', 'Test Barbie', '/app/media/testworld/me.jpg', 'Sukhumvit', 'My Kring test card', array['EN', 'TH'], '{}', 0),
   (m, 'friend', 'test-mint@kring.test', 'Test Mint', '/app/media/testworld/mint.jpg', 'Ari', 'Café hopper in Ari ☕ Weekend markets', array['TH', 'EN'],
     array['Haha yes! 😄', 'Oh nice, where are you now?', 'Sounds fun, count me in!', 'Ari has the best cafés, trust me ☕', 'Hehe ok 🙌', 'Send me a pic!'], 1),
   (p, 'friend', 'test-ploy@kring.test', 'Test Ploy', '/app/media/testworld/ploy.jpg', 'Siam', 'Siam after class · rooftop sunsets 🌇', array['TH', 'EN'],
     array['Hiii! 👋', 'Omg same 😂', 'Siam tonight? 🌃', 'Love that!', 'Wait, really?', 'Ok see you there!'], 2),
   (n, 'friend', 'test-nat@kring.test', 'Test Nat', '/app/media/testworld/nat.jpg', 'Old Town', 'Old Town boat noodles guy 🍜', array['TH', 'EN'],
     array['Yo! 🙂', 'Nice one', 'I''m near Old Town, boat noodles later?', 'Haha true', 'Let''s go 🛵', 'Cool cool'], 3)
  on conflict (user_id) do nothing;
  perform public.kr8_tw_seed(false);
end $$;


-- ───── part d (live): generations, see header ─────
-- kr8_tw_new_gen(p_new_member), kr8_tw_pw(), kr8_admin_test_signin() -> kr8_tw_pw(), kr8_test_reset(p_new_member) -> new gen
-- (+ a fresh sign-in for the test card when it reset itself), kr8_test_me() active only, kr8_tw_post_likes_trg / member triggers
-- active generation only, kr8_test_world.gen / .active, table kr8_test_world_tpl. Exact text: see the m341d migration in
-- supabase_migrations.schema_migrations (name m341d_test_world_generations).
-- ───── part e (live): kr8_tw_post_trg sets feed_off = false for test photos and gives friends' photos a song ─────
