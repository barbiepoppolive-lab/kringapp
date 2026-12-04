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
begin;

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

commit;
