-- m311 (5 Dec 2026, onboarding v2 from the Ploy user test): per-member "Who can message me": everyone / only ✓ (face-checked) /
-- only women with ✓. NOT APPLIED. Needs m307 first (this file re-creates kr8_send_hello on top of m307's version).
-- Default 'everyone' = exactly today's behaviour for every member. Tested in a rolled-back transaction.
--   kr8_members.msg_from text not null default 'everyone' check (everyone | verified | women_verified)
--   kr8_set_msg_from(p text) -> text   (signed-in member sets their own; authenticated only)
--   kr8_msg_from_me() -> text          (the app reads the member's own choice)
--   kr8_msg_from_ok(sender, choice)    (internal; women_verified = sender verified AND gender 'female' on their card)
--   kr8_send_hello (and kr8_reel_hello, which calls it) refuses with KR8_MSG_FROM when the receiver's choice does not allow the sender.
-- Not covered yet (follow-up, they open chats without kr8_send_hello): kr8_twin_hello (anonymous twin chats), kr8_open_q_answer
-- (answers to a profile question), kr8_ask_local_price (questions to locals). Note: with face_gate_on = 1 unchecked members already
-- cannot start chats, so "only ✓" changes nothing today except when the face gate is off; "only women with ✓" does.
-- Undo: m311_who_can_message_UNDO.sql
begin;

alter table public.kr8_members add column if not exists msg_from text not null default 'everyone';
alter table public.kr8_members drop constraint if exists kr8_members_msg_from_chk;
alter table public.kr8_members add constraint kr8_members_msg_from_chk check (msg_from in ('everyone', 'verified', 'women_verified'));

create or replace function public.kr8_msg_from_ok(p_sender uuid, p_choice text) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select case coalesce(p_choice, 'everyone')
    when 'everyone' then true
    when 'verified' then exists (select 1 from public.kr8_members m where m.user_id = p_sender and m.verified)
    when 'women_verified' then exists (select 1 from public.kr8_members m where m.user_id = p_sender and m.verified and m.gender = 'female')
    else true end
$$;
revoke execute on function public.kr8_msg_from_ok(uuid, text) from public, anon, authenticated;

create or replace function public.kr8_set_msg_from(p text) returns text
language plpgsql security definer set search_path = public, pg_temp as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'KR8_SIGN_IN'; end if;
  if p is null or p not in ('everyone', 'verified', 'women_verified') then raise exception 'KR8_BAD_INPUT'; end if;
  update public.kr8_members set msg_from = p where user_id = uid;
  if not found then raise exception 'KR8_NO_CARD'; end if;
  return p;
end $$;
revoke execute on function public.kr8_set_msg_from(text) from public, anon;
grant execute on function public.kr8_set_msg_from(text) to authenticated;

create or replace function public.kr8_msg_from_me() returns text
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'KR8_SIGN_IN'; end if;
  return coalesce((select m.msg_from from public.kr8_members m where m.user_id = uid), 'everyone');
end $$;
revoke execute on function public.kr8_msg_from_me() from public, anon;
grant execute on function public.kr8_msg_from_me() to authenticated;

CREATE OR REPLACE FUNCTION public.kr8_send_hello(p_to uuid, p_body text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare uid uuid := auth.uid(); a uuid; b uuid; tid uuid; n int; pair boolean; mf text;
begin
  if uid is null then raise exception 'KR8_SIGN_IN'; end if;
  if not exists (select 1 from public.kr8_members where user_id = uid) then raise exception 'KR8_NO_CARD'; end if;
  if p_to is null or p_to = uid or not exists (select 1 from public.kr8_members where user_id = p_to) then raise exception 'KR8_NO_PERSON'; end if;
  if public.kr8_is_blocked(uid, p_to) then raise exception 'KR8_BLOCKED'; end if;
  -- m307: a new member and their own face-checked inviter may chat before the new member's face check (switch onb_v2_hello_inviter)
  pair := public.kr8_inviter_pair(uid, p_to);
  -- 0175: no new chat before the face check (same rule as kr8_face_gate; the Kring Team can always be reached)
  if public.kr8_face_gate(uid) and not public.kr8_is_team(p_to) and not pair then raise exception 'KR8_VERIFY_FIRST'; end if;
  -- m207: the receiving half. An unchecked account cannot be contacted at all. KR8_NO_PERSON, not a
  -- "they have not verified" message, so a uuid picked up elsewhere cannot be used to test who exists.
  if not public.kr8_is_admin() and not public.kr8_is_team(uid) and public.kr8_face_gate(p_to) and not pair then raise exception 'KR8_NO_PERSON'; end if;
  -- m311: the receiver's own "who can message me" (everyone / only ✓ / only women with ✓). Admin, the Kring Team and the m307 inviter
  -- pair are not limited. The answer is the same short code whichever side refused, so it tells nothing else about the sender.
  if not public.kr8_is_admin() and not public.kr8_is_team(uid) and not pair then
    select coalesce(m.msg_from, 'everyone') into mf from public.kr8_members m where m.user_id = p_to;
    if not public.kr8_msg_from_ok(uid, mf) then raise exception 'KR8_MSG_FROM'; end if;
  end if;
  if not public.kr8_text_ok(p_body, 280) then raise exception 'KR8_BAD_TEXT'; end if;
  a := least(uid, p_to); b := greatest(uid, p_to);
  perform pg_advisory_xact_lock(hashtext(a::text || b::text));
  select id into tid from public.kr8_threads where user_a = a and user_b = b;
  if tid is not null then
    -- they said hi first: tell me to reply in Messages instead of "you already said hi"
    if exists (select 1 from public.kr8_threads where id = tid and opened_by <> uid) then raise exception 'KR8_THEY_SAID_HI'; end if;
    raise exception 'KR8_ALREADY_SAID_HI';
  end if;
  -- m221: a member with a profile question on can only be reached first by answering it (kr8_open_q_answer)
  if not public.kr8_is_admin() and not public.kr8_is_team(uid) and not pair and exists (select 1 from public.kr8_members q
       where q.user_id = p_to and coalesce(q.open_q_on, false) and btrim(coalesce(q.open_q, '')) <> '') then
    raise exception 'KR8_ANSWER_FIRST';
  end if;
  perform pg_advisory_xact_lock(hashtext('hello-' || uid::text));
  select count(*) into n from public.kr8_threads
   where opened_by = uid and created_at > date_trunc('day', now() at time zone 'Asia/Bangkok') at time zone 'Asia/Bangkok';
  if n >= 15 then raise exception 'KR8_DAILY_LIMIT'; end if;
  insert into public.kr8_threads (user_a, user_b, opened_by) values (a, b, uid) returning id into tid;
  insert into public.kr8_messages (thread_id, sender, body) values (tid, uid, btrim(p_body));
  return tid;
end $function$;

commit;
