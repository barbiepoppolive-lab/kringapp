-- m335_twin_hi_limit.sql  (9 Dec 2026)  APPLIED 9 Dec 2026 after founder approval. Previous function saved in kr8_fn_backups (name 'kr8_twin_hello@pre_m335').
-- Say hi to real vote twins: 2 per Bangkok day per member. Parrot chats (Kaew / Mango) run only on the phone and never reach the server, so they never count.
-- Only the FIRST message to a twin (which opens the secret chat) counts. Continuing an existing chat is never blocked.
-- Client: the card shows "2 hi left today" / "1 hi left" / "Come back tomorrow"; the server error KR8_TWIN_HI_LIMIT is mapped to the same "Come back tomorrow" toast.
-- UNDO: re-create kr8_twin_hello from supabase/migrations/m282_twins_aura.sql (it is the same function without the two marked lines) and drop kr8_twin_hi_left().

create or replace function public.kr8_twin_hi_left()
 returns integer language plpgsql stable security definer set search_path to 'public', 'pg_temp'
as $function$
declare uid uuid := auth.uid(); n int;
begin
  if uid is null then raise exception 'KR8_SIGN_IN'; end if;
  select count(*)::int into n from public.kr8_threads t
   where t.opened_by is not distinct from uid and t.secret and t.twin_day is not null
     and t.created_at >= date_trunc('day', now() at time zone 'Asia/Bangkok') at time zone 'Asia/Bangkok';
  return greatest(0, 2 - n);
end $function$;
revoke execute on function public.kr8_twin_hi_left() from public, anon;
grant execute on function public.kr8_twin_hi_left() to authenticated;

create or replace function public.kr8_twin_hello(p_token text, p_body text default null)
 returns jsonb language plpgsql security definer set search_path to 'public', 'pg_temp'
as $function$
declare uid uuid := auth.uid(); d date := public.kr8_bkk_day(); mp text; me public.kr8_members; tgt uuid; ex uuid; a uuid; b uuid; tid uuid; n int; nt int;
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
  -- NEW (m335): 2 hi a day to vote twins
  select count(*) into nt from public.kr8_threads
   where opened_by is not distinct from uid and secret and twin_day is not null and created_at >= date_trunc('day', now() at time zone 'Asia/Bangkok') at time zone 'Asia/Bangkok';
  if nt >= 2 then raise exception 'KR8_TWIN_HI_LIMIT'; end if;
  -- /NEW
  insert into public.kr8_threads (user_a, user_b, opened_by, secret, twin_day, twin_pick) values (a, b, uid, true, d, mp) returning id into tid;
  insert into public.kr8_messages (thread_id, sender, body) values (tid, uid, btrim(p_body));
  return jsonb_build_object('thread', tid);
end $function$;
-- grants are unchanged by create or replace (same revoke/grant as m282: authenticated only)
