\set ON_ERROR_STOP on
begin;
create temp table _res(n serial, k text, v text);
create temp table _pre as select p.oid::regprocedure::text f, md5(pg_get_functiondef(p.oid)) h from pg_proc p where p.proname in ('kr8_send_hello','kr8_send_message','kr8_face_gate_trg');
create function pg_temp.as_user(u uuid, q text) returns text language plpgsql as $f$
declare r text;
begin
  perform set_config('request.jwt.claim.sub', u::text, true);
  begin execute 'set local role authenticated'; execute q into r; execute 'reset role';
  exception when others then r := 'ERR:' || sqlerrm; execute 'reset role'; end;
  return coalesce(r, 'null');
end $f$;
-- cast: I = inviter #989 (verified man) · P = invitee (NOT verified, ref k00989) · S = verified woman, stranger · X = verified woman
insert into public.kr8_members(user_id, verified, member_no, gender, ref_code) values
  ('00000000-0000-0000-0000-0000000000b2', true, 989, 'male', null), ('00000000-0000-0000-0000-0000000000a1', false, 1001, 'female', 'k00989'), ('00000000-0000-0000-0000-0000000000c3', true, 992, 'female', null), ('00000000-0000-0000-0000-0000000000d4', true, 993, 'female', null), ('00000000-0000-0000-0000-0000000000e5', false, 1002, 'male', null);
-- m307 (5 Dec 2026, onboarding v2 from the Ploy user test): a new member may say hi to the person who invited her BEFORE her face
-- check, and that one chat (invitee <-> own inviter) works both ways until she does it. Everything else about the face gate is unchanged.
-- NOT APPLIED. Written for the founder's morning decision ("hello to inviter before the face check"). Tested in a rolled-back transaction.
--
-- Switch: kr8_rings_config onb_v2_hello_inviter (this file adds it as 0 = OFF). Applying the file changes nothing until it is set to 1:
--   update public.kr8_rings_config set value = 1, updated_at = now() where key = 'onb_v2_hello_inviter';
-- Pair rule (kr8_inviter_pair): one side's own inviter (kr8_duo_inviter_of: ?ref=k00123 member number or a kr8_ref_campaigns code) is the
-- other side, AND that inviter is face-checked (verified) and not a ghost. Blocks, one-hello-per-pair, 15 hellos a Bangkok day,
-- answer-first, the text filter and the minor / ghost / test receiver rules (kr8_hello_receiver_trg) all still apply.
-- No Rings can come from this chat before the check: kr8_hello_reply_check pays only when BOTH sides are verified (unchanged).
-- Changes: new kr8_inviter_pair(); kr8_send_hello, kr8_send_message and the kr8_face_gate_trg trigger function each skip the face gate
-- for that pair only. The rest of each function is the live text of 5 Dec 2026 (pg_get_functiondef), unchanged.
-- Undo: m307_onb_v2_inviter_hello_UNDO.sql (restores the three live functions, drops the helper and the config row).

-- m307 (5 Dec 2026, onboarding v2 from the Ploy user test): a new member may say hi to the person who invited her BEFORE her face
-- check, and that one chat (invitee <-> own inviter) works both ways until she does it. Everything else about the face gate is unchanged.
-- NOT APPLIED. Written for the founder's morning decision ("hello to inviter before the face check"). Tested in a rolled-back transaction.
--
-- Switch: kr8_rings_config onb_v2_hello_inviter (this file adds it as 0 = OFF). Applying the file changes nothing until it is set to 1:
--   update public.kr8_rings_config set value = 1, updated_at = now() where key = 'onb_v2_hello_inviter';
-- Pair rule (kr8_inviter_pair): one side's own inviter (kr8_duo_inviter_of: ?ref=k00123 member number or a kr8_ref_campaigns code) is the
-- other side, AND that inviter is face-checked (verified) and not a ghost. Blocks, one-hello-per-pair, 15 hellos a Bangkok day,
-- answer-first, the text filter and the minor / ghost / test receiver rules (kr8_hello_receiver_trg) all still apply.
-- No Rings can come from this chat before the check: kr8_hello_reply_check pays only when BOTH sides are verified (unchanged).
-- Changes: new kr8_inviter_pair(); kr8_send_hello, kr8_send_message and the kr8_face_gate_trg trigger function each skip the face gate
-- for that pair only. The rest of each function is the live text of 5 Dec 2026 (pg_get_functiondef), unchanged.
-- Undo: m307_onb_v2_inviter_hello_UNDO.sql (restores the three live functions, drops the helper and the config row).

insert into public.kr8_rings_config (key, value, note) values
  ('onb_v2_hello_inviter', 0, 'm307 (onboarding v2): 1 = a new member can say hi to (and chat with) their own face-checked inviter before their own face check')
on conflict (key) do nothing;

create or replace function public.kr8_inviter_pair(p_a uuid, p_b uuid) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  -- never NULL: most members have no inviter, and a NULL here would switch the face gate off in "... and not pair" (caught in the dry run)
  select coalesce(public.kr8_rcfg('onb_v2_hello_inviter', 0) = 1
     and p_a is not null and p_b is not null and p_a is distinct from p_b
     and (
       (public.kr8_duo_inviter_of(p_a) is not distinct from p_b and exists (select 1 from public.kr8_members i where i.user_id = p_b and i.verified and not i.ghost))
       or
       (public.kr8_duo_inviter_of(p_b) is not distinct from p_a and exists (select 1 from public.kr8_members i where i.user_id = p_a and i.verified and not i.ghost))
     ), false)
$$;
revoke execute on function public.kr8_inviter_pair(uuid, uuid) from public, anon, authenticated;

CREATE OR REPLACE FUNCTION public.kr8_send_hello(p_to uuid, p_body text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare uid uuid := auth.uid(); a uuid; b uuid; tid uuid; n int; pair boolean;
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

CREATE OR REPLACE FUNCTION public.kr8_send_message(p_thread uuid, p_body text)
 RETURNS bigint
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare uid uuid := auth.uid(); t public.kr8_threads; mid bigint; n int; other uuid; pair boolean;
begin
  if uid is null then raise exception 'KR8_SIGN_IN'; end if;
  select * into t from public.kr8_threads where id = p_thread for update;
  if t.id is null or uid not in (t.user_a, t.user_b) then raise exception 'KR8_NO_THREAD'; end if;
  if public.kr8_is_blocked(t.user_a, t.user_b) then raise exception 'KR8_BLOCKED'; end if;
  pair := public.kr8_inviter_pair(t.user_a, t.user_b);   -- m307
  -- 0175: no chat before the face check; replies to the Kring Team stay open
  if public.kr8_face_gate(uid) and not public.kr8_is_team_thread(t.id) and not pair then raise exception 'KR8_VERIFY_FIRST'; end if;
  -- m207: and nothing reaches an unchecked account either, in a thread opened before this rule existed
  other := case when t.user_a = uid then t.user_b else t.user_a end;
  if not public.kr8_is_admin() and not public.kr8_is_team(uid)
     and not public.kr8_is_team_thread(t.id) and public.kr8_face_gate(other) and not pair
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

CREATE OR REPLACE FUNCTION public.kr8_face_gate_trg()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare r jsonb; other uuid; ta uuid; tb uuid;
begin
  if auth.uid() is null or public.kr8_is_admin() then return new; end if;
  r := to_jsonb(new);
  -- 0097: a chat with the Kring Team is always allowed (Help -> "Talk to the team"); nothing else changes
  if tg_table_name = 'kr8_threads'
     and (public.kr8_is_team(nullif(r ->> 'user_a', '')::uuid) or public.kr8_is_team(nullif(r ->> 'user_b', '')::uuid)) then
    return new;
  end if;
  if tg_table_name = 'kr8_messages' and public.kr8_is_team_thread(nullif(r ->> 'thread_id', '')::uuid) then
    return new;
  end if;
  -- m307: a new member and their own face-checked inviter (switch onb_v2_hello_inviter)
  if tg_table_name = 'kr8_threads' then
    ta := nullif(r ->> 'user_a', '')::uuid; tb := nullif(r ->> 'user_b', '')::uuid;
  elsif tg_table_name = 'kr8_messages' then
    select t.user_a, t.user_b into ta, tb from public.kr8_threads t where t.id = nullif(r ->> 'thread_id', '')::uuid;
  end if;
  if auth.uid() in (ta, tb) and public.kr8_inviter_pair(ta, tb) then return new; end if;
  -- the sender / author side (0093)
  if public.kr8_face_gate(auth.uid()) then raise exception 'KR8_VERIFY_FIRST'; end if;
  -- m207: the receiving side. An unchecked account is uncontactable, not merely silent.
  if tg_table_name = 'kr8_threads' then
    if public.kr8_face_gate(nullif(r ->> 'user_a', '')::uuid)
       or public.kr8_face_gate(nullif(r ->> 'user_b', '')::uuid) then raise exception 'KR8_OTHER_VERIFY'; end if;
  elsif tg_table_name = 'kr8_messages' then
    select case when t.user_a = auth.uid() then t.user_b else t.user_a end into other
      from public.kr8_threads t where t.id = nullif(r ->> 'thread_id', '')::uuid;
    if public.kr8_face_gate(other) then raise exception 'KR8_OTHER_VERIFY'; end if;
  end if;
  return new;
end $function$;

insert into _res(k,v) values ('T1 switch OFF: unverified invitee -> own inviter (expect VERIFY_FIRST)', pg_temp.as_user('00000000-0000-0000-0000-0000000000a1', $q$select public.kr8_send_hello('00000000-0000-0000-0000-0000000000b2', 'hi')::text$q$));
update public.kr8_rings_config set value = 1 where key = 'onb_v2_hello_inviter';
insert into _res(k,v) values ('T2 switch ON: invitee -> own inviter (expect thread)', case when pg_temp.as_user('00000000-0000-0000-0000-0000000000a1', $q$select public.kr8_send_hello('00000000-0000-0000-0000-0000000000b2', 'Hi! Ploy is here')::text$q$) ~ '^[0-9a-f-]{36}$' then 'OK thread' else 'FAIL' end);
insert into _res(k,v) values ('T3 switch ON: invitee -> stranger (expect VERIFY_FIRST)', pg_temp.as_user('00000000-0000-0000-0000-0000000000a1', $q$select public.kr8_send_hello('00000000-0000-0000-0000-0000000000c3', 'hi')::text$q$));
insert into _res(k,v) values ('T3b switch ON: unverified member with NO inviter -> stranger (expect VERIFY_FIRST)', pg_temp.as_user('00000000-0000-0000-0000-0000000000e5', $q$select public.kr8_send_hello('00000000-0000-0000-0000-0000000000c3', 'hi')::text$q$));
insert into _res(k,v) values ('T3c switch ON: unverified, no inviter -> verified man (expect VERIFY_FIRST)', pg_temp.as_user('00000000-0000-0000-0000-0000000000e5', $q$select public.kr8_send_hello('00000000-0000-0000-0000-0000000000b2', 'hi')::text$q$));
insert into _res(k,v) values ('T3d switch ON: verified stranger -> unverified no-inviter member (expect NO_PERSON)', pg_temp.as_user('00000000-0000-0000-0000-0000000000c3', $q$select public.kr8_send_hello('00000000-0000-0000-0000-0000000000e5', 'hi')::text$q$));
insert into _res(k,v) values ('T3e kr8_inviter_pair never NULL (expect false)', coalesce(public.kr8_inviter_pair('00000000-0000-0000-0000-0000000000e5', '00000000-0000-0000-0000-0000000000c3')::text, 'NULL'));
insert into _res(k,v) values ('T4 inviter replies (expect message id)', pg_temp.as_user('00000000-0000-0000-0000-0000000000b2', $q$select public.kr8_send_message((select id from public.kr8_threads where user_a = least('00000000-0000-0000-0000-0000000000a1'::uuid,'00000000-0000-0000-0000-0000000000b2'::uuid) and user_b = greatest('00000000-0000-0000-0000-0000000000a1'::uuid,'00000000-0000-0000-0000-0000000000b2'::uuid)), 'welcome!')::text$q$));
insert into _res(k,v) values ('T5 invitee replies back (expect message id)', pg_temp.as_user('00000000-0000-0000-0000-0000000000a1', $q$select public.kr8_send_message((select id from public.kr8_threads where user_a = least('00000000-0000-0000-0000-0000000000a1'::uuid,'00000000-0000-0000-0000-0000000000b2'::uuid) and user_b = greatest('00000000-0000-0000-0000-0000000000a1'::uuid,'00000000-0000-0000-0000-0000000000b2'::uuid)), 'yay')::text$q$));
insert into _res(k,v) values ('T6 stranger -> unverified invitee (expect NO_PERSON)', pg_temp.as_user('00000000-0000-0000-0000-0000000000c3', $q$select public.kr8_send_hello('00000000-0000-0000-0000-0000000000a1', 'hi')::text$q$));
insert into _res(k,v) values ('T6b stranger raw thread insert to invitee (expect OTHER_VERIFY)', pg_temp.as_user('00000000-0000-0000-0000-0000000000c3', $q$insert into public.kr8_threads(user_a,user_b,opened_by) values (least('00000000-0000-0000-0000-0000000000c3'::uuid,'00000000-0000-0000-0000-0000000000a1'::uuid), greatest('00000000-0000-0000-0000-0000000000c3'::uuid,'00000000-0000-0000-0000-0000000000a1'::uuid), '00000000-0000-0000-0000-0000000000c3') returning id::text$q$));
insert into _res(k,v) values ('T6c inviter_pair callable by anon / authenticated (expect false/false)', has_function_privilege('anon','public.kr8_inviter_pair(uuid,uuid)','execute')::text || '/' || has_function_privilege('authenticated','public.kr8_inviter_pair(uuid,uuid)','execute')::text);
update public.kr8_members set verified = false where user_id = '00000000-0000-0000-0000-0000000000b2';
insert into _res(k,v) values ('T6d inviter NOT verified: invitee -> inviter (expect VERIFY_FIRST)', pg_temp.as_user('00000000-0000-0000-0000-0000000000a1', $q$select public.kr8_send_message((select id from public.kr8_threads where user_a = least('00000000-0000-0000-0000-0000000000a1'::uuid,'00000000-0000-0000-0000-0000000000b2'::uuid) and user_b = greatest('00000000-0000-0000-0000-0000000000a1'::uuid,'00000000-0000-0000-0000-0000000000b2'::uuid)), 'still there?')::text$q$));
update public.kr8_members set verified = true where user_id = '00000000-0000-0000-0000-0000000000b2';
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

update public.kr8_members set msg_from = 'women_verified' where user_id = '00000000-0000-0000-0000-0000000000c3';
insert into _res(k,v) values ('T7 verified man -> woman with "only women ✓" (expect MSG_FROM)', pg_temp.as_user('00000000-0000-0000-0000-0000000000b2', $q$select public.kr8_send_hello('00000000-0000-0000-0000-0000000000c3', 'hello')::text$q$));
insert into _res(k,v) values ('T7b verified woman -> same woman (expect thread)', case when pg_temp.as_user('00000000-0000-0000-0000-0000000000d4', $q$select public.kr8_send_hello('00000000-0000-0000-0000-0000000000c3', 'hello')::text$q$) ~ '^[0-9a-f-]{36}$' then 'OK thread' else 'FAIL' end);
update public.kr8_members set msg_from = 'verified' where user_id = '00000000-0000-0000-0000-0000000000c3';
insert into _res(k,v) values ('T8 verified man -> "only ✓" (expect thread)', case when pg_temp.as_user('00000000-0000-0000-0000-0000000000b2', $q$select public.kr8_send_hello('00000000-0000-0000-0000-0000000000c3', 'hello')::text$q$) ~ '^[0-9a-f-]{36}$' then 'OK thread' else 'FAIL' end);
update public.kr8_members set msg_from = 'women_verified' where user_id = '00000000-0000-0000-0000-0000000000b2';
insert into _res(k,v) values ('T8b invitee -> own inviter who set "only women ✓" (pair exempt, expect ALREADY_SAID_HI)', pg_temp.as_user('00000000-0000-0000-0000-0000000000a1', $q$select public.kr8_send_hello('00000000-0000-0000-0000-0000000000b2', 'again')::text$q$));
insert into _res(k,v) values ('T9a set bogus value (expect BAD_INPUT)', pg_temp.as_user('00000000-0000-0000-0000-0000000000c3', $q$select public.kr8_set_msg_from('bogus')$q$));
insert into _res(k,v) values ('T9b set women_verified', pg_temp.as_user('00000000-0000-0000-0000-0000000000c3', $q$select public.kr8_set_msg_from('women_verified')$q$));
insert into _res(k,v) values ('T9c read mine', pg_temp.as_user('00000000-0000-0000-0000-0000000000c3', $q$select public.kr8_msg_from_me()$q$));
insert into _res(k,v) values ('T9d anon may set? / authenticated may call msg_from_ok? (expect false/false)', has_function_privilege('anon','public.kr8_set_msg_from(text)','execute')::text || '/' || has_function_privilege('authenticated','public.kr8_msg_from_ok(uuid,text)','execute')::text);
insert into _res(k,v) values ('T9e no session set (expect SIGN_IN)', (select case when true then pg_temp.as_user(null, 'select public.kr8_set_msg_from(''verified'')') end));
-- UNDO m311 ("Who can message me"). Puts kr8_send_hello back to its m307 version, drops the three functions, the check and the column.
-- (To go all the way back to the live 5 Dec version, run m307_onb_v2_inviter_hello_UNDO.sql after this.)

CREATE OR REPLACE FUNCTION public.kr8_send_hello(p_to uuid, p_body text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare uid uuid := auth.uid(); a uuid; b uuid; tid uuid; n int; pair boolean;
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

drop function if exists public.kr8_msg_from_me();
drop function if exists public.kr8_set_msg_from(text);
drop function if exists public.kr8_msg_from_ok(uuid, text);
alter table public.kr8_members drop constraint if exists kr8_members_msg_from_chk;
alter table public.kr8_members drop column if exists msg_from;

insert into _res(k,v) values ('T10 m311 UNDO: column gone (expect 0)', (select count(*)::text from information_schema.columns where table_name='kr8_members' and column_name='msg_from'));
-- UNDO m307 (onboarding v2, hello to own inviter before the face check). Puts back the three functions exactly as they were live on
-- 5 Dec 2026 (pg_get_functiondef), then drops the helper and the switch row. Any chat that was opened through m307 stays; from now on
-- the unchecked side simply gets KR8_VERIFY_FIRST again until the face check, exactly as before.

CREATE OR REPLACE FUNCTION public.kr8_send_hello(p_to uuid, p_body text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare uid uuid := auth.uid(); a uuid; b uuid; tid uuid; n int;
begin
  if uid is null then raise exception 'KR8_SIGN_IN'; end if;
  if not exists (select 1 from public.kr8_members where user_id = uid) then raise exception 'KR8_NO_CARD'; end if;
  if p_to is null or p_to = uid or not exists (select 1 from public.kr8_members where user_id = p_to) then raise exception 'KR8_NO_PERSON'; end if;
  if public.kr8_is_blocked(uid, p_to) then raise exception 'KR8_BLOCKED'; end if;
  -- 0175: no new chat before the face check (same rule as kr8_face_gate; the Kring Team can always be reached)
  if public.kr8_face_gate(uid) and not public.kr8_is_team(p_to) then raise exception 'KR8_VERIFY_FIRST'; end if;
  -- m207: the receiving half. An unchecked account cannot be contacted at all. KR8_NO_PERSON, not a
  -- "they have not verified" message, so a uuid picked up elsewhere cannot be used to test who exists.
  if not public.kr8_is_admin() and not public.kr8_is_team(uid) and public.kr8_face_gate(p_to) then raise exception 'KR8_NO_PERSON'; end if;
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
  if not public.kr8_is_admin() and not public.kr8_is_team(uid) and exists (select 1 from public.kr8_members q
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

CREATE OR REPLACE FUNCTION public.kr8_face_gate_trg()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare r jsonb; other uuid;
begin
  if auth.uid() is null or public.kr8_is_admin() then return new; end if;
  r := to_jsonb(new);
  -- 0097: a chat with the Kring Team is always allowed (Help -> "Talk to the team"); nothing else changes
  if tg_table_name = 'kr8_threads'
     and (public.kr8_is_team(nullif(r ->> 'user_a', '')::uuid) or public.kr8_is_team(nullif(r ->> 'user_b', '')::uuid)) then
    return new;
  end if;
  if tg_table_name = 'kr8_messages' and public.kr8_is_team_thread(nullif(r ->> 'thread_id', '')::uuid) then
    return new;
  end if;
  -- the sender / author side (0093)
  if public.kr8_face_gate(auth.uid()) then raise exception 'KR8_VERIFY_FIRST'; end if;
  -- m207: the receiving side. An unchecked account is uncontactable, not merely silent.
  if tg_table_name = 'kr8_threads' then
    if public.kr8_face_gate(nullif(r ->> 'user_a', '')::uuid)
       or public.kr8_face_gate(nullif(r ->> 'user_b', '')::uuid) then raise exception 'KR8_OTHER_VERIFY'; end if;
  elsif tg_table_name = 'kr8_messages' then
    select case when t.user_a = auth.uid() then t.user_b else t.user_a end into other
      from public.kr8_threads t where t.id = nullif(r ->> 'thread_id', '')::uuid;
    if public.kr8_face_gate(other) then raise exception 'KR8_OTHER_VERIFY'; end if;
  end if;
  return new;
end $function$;

drop function if exists public.kr8_inviter_pair(uuid, uuid);
delete from public.kr8_rings_config where key = 'onb_v2_hello_inviter';

insert into _res(k,v) values ('T11 m307 UNDO: 3 functions back to live text (expect 3/3)', (select count(*)::text from _pre where h = md5(pg_get_functiondef(f::regprocedure))) || '/3');
insert into _res(k,v) values ('T12 m307 UNDO: helper + switch row gone (expect 0/0)', (select count(*)::text from pg_proc where proname='kr8_inviter_pair') || '/' || (select count(*)::text from public.kr8_rings_config where key='onb_v2_hello_inviter'));
insert into _res(k,v) values ('T13 after UNDO: invitee -> inviter again blocked (expect VERIFY_FIRST)', pg_temp.as_user('00000000-0000-0000-0000-0000000000a1', $q$select public.kr8_send_message((select id from public.kr8_threads where user_a = least('00000000-0000-0000-0000-0000000000a1'::uuid,'00000000-0000-0000-0000-0000000000b2'::uuid) and user_b = greatest('00000000-0000-0000-0000-0000000000a1'::uuid,'00000000-0000-0000-0000-0000000000b2'::uuid)), 'x')::text$q$));
select n, k, v from _res order by n;
rollback;
select 'after rollback, functions:' x, count(*) from pg_proc where proname in ('kr8_inviter_pair','kr8_set_msg_from');
