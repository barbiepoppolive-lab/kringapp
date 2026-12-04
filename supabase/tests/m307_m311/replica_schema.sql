
do $r$ begin create role anon nologin; exception when duplicate_object then null; end $r$; do $r$ begin create role authenticated nologin; exception when duplicate_object then null; end $r$;
create schema auth;
create function auth.uid() returns uuid language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claim.sub', true), ''), (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub'))::uuid $$;
grant usage on schema auth to anon, authenticated; grant execute on function auth.uid() to anon, authenticated;
create table public.kr8_members (user_id uuid primary key, first_name text not null default 'x', verified boolean not null default false, ghost boolean not null default false,
  ref_code text, member_no int, gender text check (gender is null or gender in ('male','female','kathoey')), open_q text, open_q_on boolean not null default false);
create table public.kr8_rings_config (key text primary key, value int not null, note text, updated_at timestamptz default now());
create table public.kr8_ref_campaigns (code text not null, user_id uuid not null, created_at timestamptz default now());
create table public.kr8_threads (id uuid default gen_random_uuid() not null primary key, user_a uuid not null, user_b uuid not null, opened_by uuid not null, status text default 'pending' not null,
  created_at timestamptz default now() not null, last_at timestamptz default now() not null, secret boolean default false not null, twin_day date, twin_pick text, revealed_at timestamptz, reel_post uuid, reel_sticker text);
create table public.kr8_messages (id bigserial primary key, thread_id uuid not null, sender uuid not null, body text not null, created_at timestamptz default now() not null);
insert into public.kr8_rings_config values ('face_gate_on',1,null,now()),('face_gate_after_no',0,null,now());
-- live text (5 Dec) of the helpers the tested code reads
create or replace function public.kr8_rcfg(k text, dflt int default 0) returns int language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce((select value from public.kr8_rings_config where key = k), dflt) $$;
CREATE OR REPLACE FUNCTION public.kr8_face_gate(p_user uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public', 'pg_temp' AS $function$
  select public.kr8_rcfg('face_gate_on', 0) = 1
     and exists (select 1 from public.kr8_members m
                  where m.user_id = p_user and not m.verified and not m.ghost
                    and coalesce(m.member_no, 0) > public.kr8_rcfg('face_gate_after_no', 68))
$function$;
CREATE OR REPLACE FUNCTION public.kr8_duo_inviter_of(p_uid uuid) RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public', 'pg_temp' AS $function$
  select coalesce(
    (select i.user_id from public.kr8_members i where i.member_no = (case when lower(m.ref_code) ~ '^k0*[0-9]{1,7}$' then substring(lower(m.ref_code) from 2)::int
                                                                        when lower(m.ref_code) ~ '^host-[0-9]{1,7}$' then substring(lower(m.ref_code) from 6)::int end)),
    (select r.user_id from public.kr8_ref_campaigns r where r.code = lower(m.ref_code)))
  from public.kr8_members m where m.user_id = p_uid and m.ref_code is not null
$function$;
-- stubs for helpers outside this change (same signatures)
create function public.kr8_is_admin() returns boolean language sql stable as $$ select false $$;
create function public.kr8_is_team(u uuid) returns boolean language sql stable as $$ select false $$;
create function public.kr8_is_team_thread(t uuid) returns boolean language sql stable as $$ select false $$;
create function public.kr8_is_blocked(a uuid, b uuid) returns boolean language sql stable as $$ select false $$;
create function public.kr8_text_ok(t text, n int) returns boolean language sql immutable as $$ select length(btrim(coalesce(t,''))) between 1 and n $$;
create function public.kr8_has_web_link(t text) returns boolean language sql immutable as $$ select t ~* 'https?://' $$;
create function public.kr8_twin_check(t uuid) returns void language sql as $$ select $$;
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
create trigger kr8_face_gate_threads before insert on public.kr8_threads for each row execute function public.kr8_face_gate_trg();
create trigger kr8_face_gate_messages before insert on public.kr8_messages for each row execute function public.kr8_face_gate_trg();
grant usage on schema public to anon, authenticated;
grant select, insert, update on public.kr8_threads, public.kr8_messages to authenticated;
grant usage on all sequences in schema public to authenticated;
