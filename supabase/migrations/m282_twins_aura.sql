-- m282 (2 Dec 2026, founder GO 18:38 IST): Vote twins + Secret chat + Aura.
-- Ships AFTER m281 (people-count-2dec): kr8_people_find2 below is the m281 body + aura in the order.
--
-- Vote twins: members who picked the same side of today's This or That (kr8_task_vote_picks, Bangkok day).
--   kr8_vote_twins(limit)  -> gender (own answer, kr8_members.gender only), area, who, 2 interests, online, a tiny server-made
--   blurred thumbnail (kr8_twin_blur, 12x16 px) and an opaque token. Never a user id, name or photo of a twin.
--   Same exclusions as kr8_people_find2 (self, blocked either way, minor hold, ghost, no_face, test for non-test viewers,
--   red fake level) + Kring Team, face-gated (cannot be messaged), members with an opening question on, no own gender,
--   anyone I already have a normal or revealed chat with. Test viewers only get test twins.
-- Secret chat: kr8_twin_hello(token, body) opens a kr8_threads row with secret = true. Until both sent 5 messages of 2+ visible
--   characters (counted here, kr8_twin_check from kr8_send_message), kr8_inbox masks the other person (no id, name, photo,
--   languages) and direct table reads / Realtime skip the thread (RLS). Reveal: revealed_at, +3 Rings each through
--   kr8_rings_ledger reason 'twin_reveal' (once per pair ever, face-checked only, max 3 a Bangkok day per member).
--   kr8_block_thread + kr8_report(thread) work without the other person's id.
-- Aura 0-5 (kr8_aura / kr8_my_aura): face check, card photo, bio, voted today, approved Reel in 7 days; minus 1 per day away
--   after 3 days. People order: face-checked first, then aura, then the old keys. Never shown on other people's cards.
-- UNDO: _m/m282_twins_aura_UNDO.sql (made from the live definitions just before this was applied)
begin;

-- ───────── tables ─────────
alter table public.kr8_threads add column if not exists secret boolean not null default false;
alter table public.kr8_threads add column if not exists twin_day date;
alter table public.kr8_threads add column if not exists twin_pick text;
alter table public.kr8_threads add column if not exists revealed_at timestamptz;
alter table public.kr8_threads add column if not exists reveal_seen_a boolean not null default false;
alter table public.kr8_threads add column if not exists reveal_seen_b boolean not null default false;

create table if not exists public.kr8_twin_blur (
  user_id uuid primary key references public.kr8_members(user_id) on delete cascade,
  photo_md5 text not null,
  thumb text not null,
  made_at timestamptz not null default now()
);
alter table public.kr8_twin_blur enable row level security;
revoke all on public.kr8_twin_blur from anon, authenticated;

create table if not exists public.kr8_twin_salt (s text not null);
alter table public.kr8_twin_salt enable row level security;
revoke all on public.kr8_twin_salt from anon, authenticated;
insert into public.kr8_twin_salt (s) select encode(gen_random_bytes(24), 'hex') where not exists (select 1 from public.kr8_twin_salt);

alter table public.kr8_rings_ledger drop constraint kr8_rings_ledger_reason_check;
alter table public.kr8_rings_ledger add constraint kr8_rings_ledger_reason_check check (reason = any (array['reel_place'::text, 'likes_50'::text,
  'friend_join'::text, 'friend_welcome'::text, 'checkin'::text, 'streak'::text, 'react3'::text, 'weekly_top'::text, 'reel_removed'::text, 'claim'::text,
  'invite'::text, 'invite_welcome'::text, 'task'::text, 'ask_open'::text, 'ask_award'::text, 'daily_top'::text, 'daily_climb'::text, 'invite_post'::text,
  'twin_reveal'::text]));

-- ───────── aura ─────────
create or replace function public.kr8_aura_parts(p_user uuid)
 returns jsonb language sql stable security definer set search_path to 'public', 'pg_temp'
as $function$
  select jsonb_build_object('face', f, 'photo', ph, 'bio', bi, 'vote', vo, 'reel', re, 'away', aw,
           'level', greatest(0, least(5, f::int + ph::int + bi::int + vo::int + re::int) - aw))
  from (
    select coalesce(m.verified, false) f,
           (m.photo is not null and left(m.photo, 200) !~ 'icon-512' and m.photo_check is distinct from 'no_face') ph,
           btrim(coalesce(m.bio, '')) <> '' bi,
           exists (select 1 from public.kr8_task_vote_picks v where v.day = public.kr8_bkk_day() and v.member_id = m.user_id) vo,
           exists (select 1 from public.kr8_posts p where p.author = m.user_id and p.kind = 'reel' and p.status = 'approved'
                     and not coalesce(p.hidden, false) and p.created_at > now() - interval '7 days') re,
           greatest(0, floor(extract(epoch from (now() - coalesce(m.last_active_at, m.created_at))) / 86400)::int - 3) aw
    from public.kr8_members m where m.user_id = p_user
  ) x
$function$;
create or replace function public.kr8_aura(p_user uuid)
 returns integer language sql stable security definer set search_path to 'public', 'pg_temp'
as $function$
  select greatest(0,
           (case when coalesce(m.verified, false) then 1 else 0 end)
         + (case when m.photo is not null and left(m.photo, 200) !~ 'icon-512' and m.photo_check is distinct from 'no_face' then 1 else 0 end)
         + (case when btrim(coalesce(m.bio, '')) <> '' then 1 else 0 end)
         + (case when exists (select 1 from public.kr8_task_vote_picks v where v.day = public.kr8_bkk_day() and v.member_id = m.user_id) then 1 else 0 end)
         + (case when exists (select 1 from public.kr8_posts p where p.author = m.user_id and p.kind = 'reel' and p.status = 'approved'
                                and not coalesce(p.hidden, false) and p.created_at > now() - interval '7 days') then 1 else 0 end)
         - greatest(0, floor(extract(epoch from (now() - coalesce(m.last_active_at, m.created_at))) / 86400)::int - 3))
  from public.kr8_members m where m.user_id = p_user
$function$;
create or replace function public.kr8_my_aura()
 returns jsonb language sql stable security definer set search_path to 'public', 'pg_temp'
as $function$
  select case when auth.uid() is null then null else public.kr8_aura_parts(auth.uid()) end
$function$;

-- ───────── vote twins ─────────
-- internal: today's twins of p_uid (callers are the two member RPCs below; never granted to clients)
create or replace function public.kr8_twin_pool(p_uid uuid, p_day date, p_pick text)
 returns table(user_id uuid, tok text, online boolean, verified boolean, last_active_at timestamptz, chat uuid)
 language sql stable security definer set search_path to 'public', 'pg_temp'
as $function$
  select m.user_id,
         left(md5((select s.s from public.kr8_twin_salt s limit 1) || p_uid::text || m.user_id::text || p_day::text), 20),
         coalesce(m.here_until > now(), false) or coalesce(m.last_active_at > now() - interval '10 minutes', false),
         coalesce(m.verified, false), m.last_active_at,
         (select th.id from public.kr8_threads th where th.user_a = least(p_uid, m.user_id) and th.user_b = greatest(p_uid, m.user_id))
  from public.kr8_task_vote_picks p
  join public.kr8_members m on m.user_id = p.member_id
  where p.day = p_day and p.pick = p_pick and p.member_id <> p_uid
    and m.gender in ('female', 'male', 'kathoey')                                   -- own answer only (never the photo estimate)
    and not public.kr8_is_blocked(p_uid, m.user_id)
    and public.kr8_fake_level(m.user_id) <> 'red'
    and not public.kr8_minor_held(m.user_id)
    and m.photo_check is distinct from 'no_face'
    and not public.kr8_test_hidden(p_uid, m.user_id)
    and (not public.kr8_is_test_member(p_uid) or public.kr8_is_test_member(m.user_id))   -- test accounts only meet test accounts
    and not coalesce(m.ghost, false)
    and not public.kr8_is_team(m.user_id)
    and not public.kr8_face_gate(m.user_id)                                          -- cannot be messaged yet
    and not (coalesce(m.open_q_on, false) and btrim(coalesce(m.open_q, '')) <> '')   -- m221: reached only by answering their question
    and not exists (select 1 from public.kr8_threads th
                     where th.user_a = least(p_uid, m.user_id) and th.user_b = greatest(p_uid, m.user_id)
                       and not (th.secret and th.revealed_at is null))
$function$;

create or replace function public.kr8_vote_twins(p_limit integer default 3)
 returns jsonb language plpgsql stable security definer set search_path to 'public', 'pg_temp'
as $function$
declare uid uuid := auth.uid(); d date := public.kr8_bkk_day(); v public.kr8_task_votes; me public.kr8_members; mp text;
        lim int := least(greatest(coalesce(p_limit, 3), 1), 60); r jsonb := '[]'::jsonb; tot int := 0; head jsonb;
begin
  if uid is null then raise exception 'KR8_SIGN_IN'; end if;
  select * into me from public.kr8_members where user_id = uid;
  if me.user_id is null then return jsonb_build_object('ok', false); end if;
  select * into v from public.kr8_task_votes where day = d;
  if v.day is null or v.kind <> 'pair' then return jsonb_build_object('ok', false); end if;
  select p.pick into mp from public.kr8_task_vote_picks p where p.day = d and p.member_id = uid;
  if mp is null or mp not in ('a', 'b') then return jsonb_build_object('ok', false, 'voted', false); end if;
  head := jsonb_build_object('ok', true, 'voted', true, 'day', d, 'pick', mp,
            'choice_en', case when mp = 'a' then v.a_en else v.b_en end, 'choice_th', case when mp = 'a' then v.a_th else v.b_th end,
            'need_gender', me.gender is null, 'can_chat', not public.kr8_face_gate(uid));
  if me.gender is null then return head || jsonb_build_object('total', 0, 'twins', '[]'::jsonb); end if;
  select count(*)::int into tot from public.kr8_twin_pool(uid, d, mp);
  select coalesce(jsonb_agg(x.j order by x.rn), '[]'::jsonb) into r from (
    select jsonb_build_object('k', p.tok, 'gender', m.gender, 'area', nullif(btrim(coalesce(m.area, '')), ''), 'who', m.who,
             'interests', coalesce((select array_agg(i) from (select unnest(coalesce(m.interests, '{}'::text[])) i limit 2) s), '{}'::text[]),
             'online', p.online, 'chat', p.chat is not null,
             'thumb', (select b.thumb from public.kr8_twin_blur b where b.user_id = m.user_id and b.photo_md5 = md5(coalesce(m.photo, '')))) j,
           row_number() over (order by p.online desc, p.verified desc, p.last_active_at desc nulls last, p.tok) rn
    from (select * from public.kr8_twin_pool(uid, d, mp) q order by q.online desc, q.verified desc, q.last_active_at desc nulls last, q.tok limit lim) p
    join public.kr8_members m on m.user_id = p.user_id
  ) x;
  return head || jsonb_build_object('total', tot, 'twins', r);
end $function$;

-- Say hi to a twin: p_body null = just look up an existing secret chat (thread or null); with text = open it
create or replace function public.kr8_twin_hello(p_token text, p_body text default null)
 returns jsonb language plpgsql security definer set search_path to 'public', 'pg_temp'
as $function$
declare uid uuid := auth.uid(); d date := public.kr8_bkk_day(); mp text; me public.kr8_members; tgt uuid; ex uuid; a uuid; b uuid; tid uuid; n int;
begin
  if uid is null then raise exception 'KR8_SIGN_IN'; end if;
  select * into me from public.kr8_members where user_id = uid;
  if me.user_id is null then raise exception 'KR8_NO_CARD'; end if;
  if me.gender is null then raise exception 'KR8_NEED_GENDER'; end if;
  select p.pick into mp from public.kr8_task_vote_picks p where p.day = d and p.member_id = uid;
  if mp is null or p_token is null or length(p_token) <> 20 then raise exception 'KR8_TWIN_GONE'; end if;
  select x.user_id, x.chat into tgt, ex from public.kr8_twin_pool(uid, d, mp) x where x.tok = p_token limit 1;
  if tgt is null then raise exception 'KR8_TWIN_GONE'; end if;
  if ex is not null then return jsonb_build_object('thread', ex); end if;   -- the pool keeps only unrevealed secret chats
  if p_body is null then return jsonb_build_object('thread', null); end if;
  if public.kr8_face_gate(uid) then raise exception 'KR8_VERIFY_FIRST'; end if;
  if not public.kr8_text_ok(p_body, 280) then raise exception 'KR8_BAD_TEXT'; end if;
  if public.kr8_has_web_link(p_body) then raise exception 'KR8_NO_LINKS'; end if;
  a := least(uid, tgt); b := greatest(uid, tgt);
  perform pg_advisory_xact_lock(hashtext(a::text || b::text));
  select id into ex from public.kr8_threads where user_a = a and user_b = b;
  if ex is not null then return jsonb_build_object('thread', ex); end if;
  perform pg_advisory_xact_lock(hashtext('hello-' || uid::text));
  select count(*) into n from public.kr8_threads
   where opened_by = uid and created_at > date_trunc('day', now() at time zone 'Asia/Bangkok') at time zone 'Asia/Bangkok';
  if n >= 15 then raise exception 'KR8_DAILY_LIMIT'; end if;
  insert into public.kr8_threads (user_a, user_b, opened_by, secret, twin_day, twin_pick) values (a, b, uid, true, d, mp) returning id into tid;
  insert into public.kr8_messages (thread_id, sender, body) values (tid, uid, btrim(p_body));
  return jsonb_build_object('thread', tid);
end $function$;

-- my secret chats: progress, the twin label, and (revealed) the name; photos only for a reveal card not seen yet
create or replace function public.kr8_twin_threads()
 returns jsonb language sql stable security definer set search_path to 'public', 'pg_temp'
as $function$
  select coalesce(jsonb_agg(z.j order by z.last_at desc), '[]'::jsonb) from (
    select t.last_at, jsonb_build_object(
      'thread_id', t.id, 'revealed', t.revealed_at is not null,
      'reveal_new', t.revealed_at is not null and not (case when t.user_a = auth.uid() then t.reveal_seen_a else t.reveal_seen_b end),
      'day', t.twin_day, 'opened_by_me', t.opened_by = auth.uid(), 'started', t.created_at,
      'choice_en', case t.twin_pick when 'a' then v.a_en when 'b' then v.b_en end,
      'choice_th', case t.twin_pick when 'a' then v.a_th when 'b' then v.b_th end,
      'gender', o.gender, 'who', o.who, 'area', nullif(btrim(coalesce(o.area, '')), ''),
      'thumb', case when t.revealed_at is null then (select bl.thumb from public.kr8_twin_blur bl where bl.user_id = o.user_id and bl.photo_md5 = md5(coalesce(o.photo, ''))) end,
      'mine', c.mine, 'theirs', c.theirs,
      'name', case when t.revealed_at is not null then o.first_name end,
      'other_id', case when t.revealed_at is not null then o.user_id end,
      'photo', case when t.revealed_at is not null and not (case when t.user_a = auth.uid() then t.reveal_seen_a else t.reveal_seen_b end) then o.photo end,
      'my_photo', case when t.revealed_at is not null and not (case when t.user_a = auth.uid() then t.reveal_seen_a else t.reveal_seen_b end)
                        then (select me.photo from public.kr8_members me where me.user_id = auth.uid()) end) j
    from public.kr8_threads t
    join public.kr8_members o on o.user_id = case when t.user_a = auth.uid() then t.user_b else t.user_a end
    left join public.kr8_task_votes v on v.day = t.twin_day
    cross join lateral (
      select count(*) filter (where m.sender = auth.uid())::int mine, count(*) filter (where m.sender = o.user_id)::int theirs
      from public.kr8_messages m
      where m.thread_id = t.id and length(regexp_replace(m.body, '[\s​‌‍﻿]', '', 'g')) >= 2) c
    where auth.uid() is not null and t.secret and auth.uid() in (t.user_a, t.user_b) and not public.kr8_is_blocked(t.user_a, t.user_b)
    order by t.last_at desc limit 100
  ) z
$function$;

create or replace function public.kr8_twin_seen(p_thread uuid)
 returns void language plpgsql security definer set search_path to 'public', 'pg_temp'
as $function$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'KR8_SIGN_IN'; end if;
  update public.kr8_threads set reveal_seen_a = reveal_seen_a or user_a = uid, reveal_seen_b = reveal_seen_b or user_b = uid
   where id = p_thread and uid in (user_a, user_b) and revealed_at is not null;
end $function$;

-- internal: count both sides, reveal + Rings once both reached 5 (called by kr8_send_message inside its thread lock)
create or replace function public.kr8_twin_check(p_thread uuid)
 returns boolean language plpgsql security definer set search_path to 'public', 'pg_temp'
as $function$
declare t public.kr8_threads; na int; nb int; x uuid; d0 timestamptz; amt int := public.kr8_rcfg('twin_reveal', 3);
begin
  select * into t from public.kr8_threads where id = p_thread;
  if t.id is null or not t.secret or t.revealed_at is not null then return false; end if;
  select count(*) filter (where m.sender = t.user_a), count(*) filter (where m.sender = t.user_b) into na, nb
    from public.kr8_messages m
   where m.thread_id = t.id and length(regexp_replace(m.body, '[\s​‌‍﻿]', '', 'g')) >= 2;
  if na < 5 or nb < 5 then return false; end if;
  update public.kr8_threads set revealed_at = now() where id = t.id and revealed_at is null;
  if not found then return false; end if;
  d0 := date_trunc('day', now() at time zone 'Asia/Bangkok') at time zone 'Asia/Bangkok';
  foreach x in array array[t.user_a, t.user_b] loop
    perform pg_advisory_xact_lock(hashtext('twin_reveal:' || x::text));
    if amt > 0
       and exists (select 1 from public.kr8_members m where m.user_id = x and coalesce(m.verified, false))
       and (select count(*) from public.kr8_rings_ledger l where l.member_id = x and l.reason = 'twin_reveal' and l.created_at >= d0) < 3 then
      insert into public.kr8_rings_ledger (member_id, delta, reason, ref_id)
      values (x, amt, 'twin_reveal', t.user_a::text || '+' || t.user_b::text)   -- once per pair, ever
      on conflict do nothing;
    end if;
  end loop;
  return true;
end $function$;

-- block / report from inside a chat without knowing who it is
create or replace function public.kr8_block_thread(p_thread uuid)
 returns void language plpgsql security definer set search_path to 'public', 'pg_temp'
as $function$
declare uid uuid := auth.uid(); o uuid;
begin
  if uid is null then raise exception 'KR8_SIGN_IN'; end if;
  select case when t.user_a = uid then t.user_b else t.user_a end into o from public.kr8_threads t where t.id = p_thread and uid in (t.user_a, t.user_b);
  if o is null or o = uid then raise exception 'KR8_NO_THREAD'; end if;
  insert into public.kr8_blocks (blocker, blocked) values (uid, o) on conflict do nothing;
end $function$;

CREATE OR REPLACE FUNCTION public.kr8_report(p_user uuid, p_reason text, p_thread uuid DEFAULT NULL::uuid, p_post uuid DEFAULT NULL::uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare n int; uid uuid := auth.uid(); tgt uuid;
begin
  if uid is null then raise exception 'KR8_SIGN_IN'; end if;
  if p_user is null and p_post is null and p_thread is null then raise exception 'KR8_NO_PERSON'; end if;
  tgt := coalesce(p_user, (select author from public.kr8_posts where id = p_post),
                  -- m282: a secret chat reports the other side without the app knowing who it is
                  (select case when t.user_a = uid then t.user_b else t.user_a end from public.kr8_threads t where t.id = p_thread and uid in (t.user_a, t.user_b)));
  if tgt is null and p_post is null then raise exception 'KR8_NO_PERSON'; end if;
  perform pg_advisory_xact_lock(hashtext('kr8_report:' || uid::text));
  -- already reported and still open: nothing new (the admin To-do showed 16 cards for one person)
  if exists (select 1 from public.kr8_reports r
             where r.reporter = uid and r.handled_at is null and r.ask_answer_id is null
               and r.post_id is not distinct from p_post
               and (p_post is not null or (r.target_user is not distinct from tgt and r.thread_id is not distinct from p_thread)))
  then return; end if;
  select count(*) into n from public.kr8_reports where reporter = uid and created_at > now() - interval '1 day';
  if n >= 30 then raise exception 'KR8_SLOW_DOWN'; end if;
  insert into public.kr8_reports (reporter, target_user, thread_id, post_id, reason)
  values (uid, tgt, p_thread, p_post, left(coalesce(nullif(btrim(p_reason), ''), 'unspecified'), 300));
  -- Reported posts with 3+ reports from different people are hidden until the team reviews them.
  if p_post is not null then
    update public.kr8_posts set hidden = true
     where id = p_post and (select count(distinct reporter) from public.kr8_reports where post_id = p_post) >= 3;
  end if;
end $function$;

-- ───────── chat: masks + reveal hook ─────────
CREATE OR REPLACE FUNCTION public.kr8_inbox()
 RETURNS TABLE(thread_id uuid, status text, opened_by_me boolean, other_id uuid, other_name text, other_photo text, other_langs text[], other_verified boolean, other_area text, last_body text, last_sender_me boolean, last_at timestamp with time zone, unread integer)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select t.id, t.status, t.opened_by = auth.uid(),
         -- m282: an unrevealed secret chat (vote twins) never names the other person
         case when t.secret and t.revealed_at is null then null else o.user_id end,
         case when t.secret and t.revealed_at is null then (case when public.kr8_push_lang(auth.uid()) = 'th' then 'แฝดโหวต' else 'Vote twin' end) else o.first_name end,
         case when t.secret and t.revealed_at is null then null else o.photo end,
         case when t.secret and t.revealed_at is null then '{}'::text[] else o.langs end,
         o.verified, o.area,
         lm.body, lm.sender = auth.uid(), t.last_at,
         (select count(*)::int from public.kr8_messages mm where mm.thread_id = t.id and mm.sender <> auth.uid()
            and mm.created_at > greatest(
              coalesce((select max(m2.created_at) from public.kr8_messages m2 where m2.thread_id = t.id and m2.sender = auth.uid()), 'epoch'),
              coalesce((select r.read_at from public.kr8_thread_reads r where r.thread_id = t.id and r.user_id = auth.uid()), 'epoch')))
  from public.kr8_threads t
  join public.kr8_members o on o.user_id = case when t.user_a = auth.uid() then t.user_b else t.user_a end
  left join lateral (select body, sender from public.kr8_messages m where m.thread_id = t.id order by m.id desc limit 1) lm on true
  where auth.uid() in (t.user_a, t.user_b) and not public.kr8_is_blocked(t.user_a, t.user_b)
    -- m207: the Kring Team thread always shows; any other thread is hidden while either side is unchecked
    and (public.kr8_is_team_thread(t.id)
         or (not public.kr8_face_gate(auth.uid()) and not public.kr8_face_gate(o.user_id)))
  order by t.last_at desc
  limit 200
$function$;

CREATE OR REPLACE FUNCTION public.kr8_send_message(p_thread uuid, p_body text)
 RETURNS bigint
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare uid uuid := auth.uid(); t public.kr8_threads; mid bigint; n int; other uuid;
begin
  if uid is null then raise exception 'KR8_SIGN_IN'; end if;
  select * into t from public.kr8_threads where id = p_thread for update;
  if t.id is null or uid not in (t.user_a, t.user_b) then raise exception 'KR8_NO_THREAD'; end if;
  if public.kr8_is_blocked(t.user_a, t.user_b) then raise exception 'KR8_BLOCKED'; end if;
  -- 0175: no chat before the face check; replies to the Kring Team stay open
  if public.kr8_face_gate(uid) and not public.kr8_is_team_thread(t.id) then raise exception 'KR8_VERIFY_FIRST'; end if;
  -- m207: and nothing reaches an unchecked account either, in a thread opened before this rule existed
  other := case when t.user_a = uid then t.user_b else t.user_a end;
  if not public.kr8_is_admin() and not public.kr8_is_team(uid)
     and not public.kr8_is_team_thread(t.id) and public.kr8_face_gate(other)
  then raise exception 'KR8_OTHER_VERIFY'; end if;
  if length(btrim(coalesce(p_body, ''))) not between 1 and 500 then raise exception 'KR8_BAD_TEXT'; end if;
  if public.kr8_has_web_link(p_body) and not public.kr8_is_admin() then raise exception 'KR8_NO_LINKS'; end if;
  if t.status = 'pending' then
    if t.opened_by = uid then raise exception 'KR8_ONE_MESSAGE_RULE'; end if;
    update public.kr8_threads set status = 'open' where id = t.id;
  end if;
  select count(*) into n from public.kr8_messages where sender = uid and created_at > now() - interval '1 day';
  if n >= 500 then raise exception 'KR8_SLOW_DOWN'; end if;
  insert into public.kr8_messages (thread_id, sender, body) values (t.id, uid, btrim(p_body)) returning id into mid;
  update public.kr8_threads set last_at = now() where id = t.id;
  -- m282: secret chat (vote twins) — faces show once both sent 5 real messages
  if t.secret and t.revealed_at is null then perform public.kr8_twin_check(t.id); end if;
  return mid;
end $function$;

alter policy kr8_threads_read on public.kr8_threads using (
  ((auth.uid() = user_a) OR (auth.uid() = user_b)) AND (NOT kr8_is_blocked(user_a, user_b))
  AND (kr8_is_team(user_a) OR kr8_is_team(user_b) OR ((NOT kr8_face_gate(user_a)) AND (NOT kr8_face_gate(user_b))))
  AND NOT (secret AND revealed_at IS NULL));   -- m282: unrevealed secret chats only through the masked RPCs
alter policy kr8_messages_read on public.kr8_messages using (
  EXISTS (SELECT 1 FROM kr8_threads t
          WHERE t.id = kr8_messages.thread_id AND ((auth.uid() = t.user_a) OR (auth.uid() = t.user_b)) AND (NOT kr8_is_blocked(t.user_a, t.user_b))
            AND (kr8_is_team(t.user_a) OR kr8_is_team(t.user_b) OR ((NOT kr8_face_gate(t.user_a)) AND (NOT kr8_face_gate(t.user_b))))
            AND NOT (t.secret AND t.revealed_at IS NULL)));

-- ───────── named voters never show which side they took; "answered like you" skips today's vote ─────────
do $m$
declare d text; n text;
begin
  d := pg_get_functiondef('public.kr8_task_vote_who(date)'::regprocedure);
  n := replace(d, E'p.pick,\n', E'null::text,   -- m282: never which side a named voter took (vote twins stay secret)\n');
  if n = d then raise exception 'm282: kr8_task_vote_who pick line not found'; end if;
  execute n;

  d := pg_get_functiondef('public.kr8_onb_alike(text, text, integer)'::regprocedure);
  n := replace(d, $q$where v.member_id = uid and p_kind in ('any', 'vote')$q$,
                  $q$where v.member_id = uid and v.day <> public.kr8_bkk_day() and p_kind in ('any', 'vote')   -- m282: today's side = vote twins (secret)$q$);
  if n = d then raise exception 'm282: kr8_onb_alike my_votes line not found'; end if;
  execute n;

  -- +3 Rings for a reveal count like task Rings on the week board
  d := pg_get_functiondef('public.kr8_week_board(timestamp with time zone, boolean)'::regprocedure);
  n := replace(d, $q$'ask_award', 'daily_top', 'daily_climb')$q$, $q$'ask_award', 'daily_top', 'daily_climb', 'twin_reveal')$q$);
  if n = d then raise exception 'm282: kr8_week_board list not found'; end if;
  execute n;
  d := pg_get_functiondef('public.kr8_task_rings_in(uuid, timestamp with time zone, timestamp with time zone)'::regprocedure);
  n := replace(d, $q$'ask_award', 'daily_top', 'daily_climb')$q$, $q$'ask_award', 'daily_top', 'daily_climb', 'twin_reveal')$q$);
  if n = d then raise exception 'm282: kr8_task_rings_in list not found'; end if;
  execute n;
  d := pg_get_functiondef('public.kr8_week_board_at(timestamp with time zone, timestamp with time zone, boolean)'::regprocedure);
  n := replace(d, $q$('task', 'ask_open', 'ask_award')$q$, $q$('task', 'ask_open', 'ask_award', 'twin_reveal')$q$);
  if n = d then raise exception 'm282: kr8_week_board_at list not found'; end if;
  execute n;
end $m$;

-- ───────── People order: face-checked first, then aura, then the old keys (m281 body otherwise) ─────────
do $m$
declare d text; n text;
begin
  d := pg_get_functiondef('public.kr8_people_find2(text, boolean, boolean, boolean, boolean, boolean, text, text, text, text[], text, uuid[], integer, integer, uuid[], boolean)'::regprocedure);
  n := replace(d, $q$coalesce(f.verified, false) desc, (f.photo is null) asc,$q$,
                  $q$coalesce(f.verified, false) desc, public.kr8_aura(f.user_id) desc, (f.photo is null) asc,   -- m282: aura after face-checked$q$);
  if n = d then raise exception 'm282: kr8_people_find2 order line not found'; end if;
  if position('m281' in d) = 0 then raise exception 'm282: apply m281 first'; end if;
  execute n;
end $m$;

-- ───────── blurred twin thumbnails (edge function kr8-twin-blur, robot key) ─────────
create or replace function public.kr8_twin_blur_todo(p_limit integer default 20)
 returns table(user_id uuid, photo text, md5 text)
 language sql stable security definer set search_path to 'public', 'pg_temp'
as $function$
  select m.user_id, m.photo, md5(m.photo) from public.kr8_members m
  where m.photo like 'data:image/%'
    and not exists (select 1 from public.kr8_twin_blur b where b.user_id = m.user_id and b.photo_md5 = md5(m.photo))
  order by m.gender is null, m.last_active_at desc nulls last
  limit least(greatest(coalesce(p_limit, 20), 1), 50)
$function$;
create or replace function public.kr8_twin_blur_set(p_user uuid, p_md5 text, p_thumb text)
 returns void language plpgsql security definer set search_path to 'public', 'pg_temp'
as $function$
begin
  if p_thumb is null or length(p_thumb) > 4000 or p_thumb !~ '^data:image/jpeg;base64,[A-Za-z0-9+/=]+$' then raise exception 'KR8_BAD_THUMB'; end if;
  if p_md5 is null or p_md5 !~ '^[0-9a-f]{32}$' then raise exception 'KR8_BAD_THUMB'; end if;
  insert into public.kr8_twin_blur (user_id, photo_md5, thumb, made_at) values (p_user, p_md5, p_thumb, now())
  on conflict (user_id) do update set photo_md5 = excluded.photo_md5, thumb = excluded.thumb, made_at = now();
end $function$;
create or replace function public.kr8_twin_blur_kick()
 returns void language plpgsql security definer set search_path to 'public', 'pg_temp'
as $function$
declare k text;
begin
  if not exists (select 1 from public.kr8_members m where m.photo like 'data:image/%'
                   and not exists (select 1 from public.kr8_twin_blur b where b.user_id = m.user_id and b.photo_md5 = md5(m.photo))) then return; end if;
  select decrypted_secret into k from vault.decrypted_secrets where name = 'face_robot_key' limit 1;
  if k is null or length(k) < 32 then return; end if;
  perform net.http_post(
    url := 'https://pedxoxpammnyfnizljyj.supabase.co/functions/v1/kr8-twin-blur',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-kring-robot', k),
    body := '{"limit":12}'::jsonb,
    timeout_milliseconds := 60000);
exception when others then null;
end $function$;

-- ───────── grants ─────────
revoke execute on function public.kr8_aura(uuid), public.kr8_aura_parts(uuid), public.kr8_twin_pool(uuid, date, text), public.kr8_twin_check(uuid),
  public.kr8_twin_blur_todo(integer), public.kr8_twin_blur_set(uuid, text, text), public.kr8_twin_blur_kick() from public, anon, authenticated;
grant execute on function public.kr8_twin_blur_todo(integer), public.kr8_twin_blur_set(uuid, text, text) to service_role;
revoke execute on function public.kr8_my_aura(), public.kr8_vote_twins(integer), public.kr8_twin_hello(text, text), public.kr8_twin_threads(),
  public.kr8_twin_seen(uuid), public.kr8_block_thread(uuid) from public, anon;
grant execute on function public.kr8_my_aura(), public.kr8_vote_twins(integer), public.kr8_twin_hello(text, text), public.kr8_twin_threads(),
  public.kr8_twin_seen(uuid), public.kr8_block_thread(uuid) to authenticated;

select cron.schedule('kr8_twin_blur', '4-59/10 * * * *', 'select public.kr8_twin_blur_kick()');

commit;
