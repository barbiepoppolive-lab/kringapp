-- m285 (founder 3 Dec, variant C): "Reply to this Reel" — Say hi on a Reel opens a sheet with the Reel card, 4 one-tap stickers
-- and an optional one-line message. The hello itself is the existing kr8_send_hello (every rule unchanged: one hello per person,
-- 15 new chats per Bangkok day, the chat stays closed until the receiver replies, blocks, face checks, answer-first).
-- New: which Reel a hello is about + the sticker as a code (each side reads it in their own language), a "Replies on my Reels"
-- setting the server enforces, and (safety, all hellos) no new chat can be opened with a ghost, test or held-as-minor account.
-- No Rings for sending or receiving. UNDO: m285_reel_reply_UNDO.sql
begin;

alter table public.kr8_threads add column if not exists reel_post uuid references public.kr8_posts(id) on delete set null;
alter table public.kr8_threads add column if not exists reel_sticker text;
alter table public.kr8_threads drop constraint if exists kr8_threads_reel_sticker_chk;
alter table public.kr8_threads add constraint kr8_threads_reel_sticker_chk check (reel_sticker is null or reel_sticker in ('yum', 'where', 'take', 'hi'));
alter table public.kr8_members add column if not exists reel_replies_off boolean not null default false;

-- ── safety (all hellos): the receiving side of every new chat ──
-- A ghost, a test/QA account or an account held as a possible minor can never be reached with a new chat. Same answer as any
-- unknown person (KR8_NO_PERSON), so the refusal does not tell who exists. The Kring Team is always reachable and may always
-- write; test accounts may still reach each other (QA); server jobs without a signed-in member and admins are not stopped.
create or replace function public.kr8_hello_receiver_trg()
 returns trigger
 language plpgsql
 security definer
 set search_path to 'public', 'pg_temp'
as $function$
declare rcv uuid;
begin
  if auth.uid() is null or public.kr8_is_admin() then return new; end if;
  rcv := case when new.opened_by = new.user_a then new.user_b else new.user_a end;
  if rcv is null or public.kr8_is_team(rcv) or public.kr8_is_team(new.opened_by) then return new; end if;
  if public.kr8_is_ghost(rcv) or public.kr8_minor_held(rcv)
     or (public.kr8_is_test_member(rcv) and not public.kr8_is_test_member(new.opened_by)) then
    raise exception 'KR8_NO_PERSON';
  end if;
  return new;
end $function$;
revoke execute on function public.kr8_hello_receiver_trg() from public, anon;
drop trigger if exists kr8_hello_receiver_threads on public.kr8_threads;
create trigger kr8_hello_receiver_threads before insert on public.kr8_threads for each row execute function public.kr8_hello_receiver_trg();

-- ── the sticker codes (emoji only on the server; the words live in the app, in each reader's language) ──
create or replace function public.kr8_reel_sticker_emoji(p text)
 returns text
 language sql
 immutable
as $function$
  select case p when 'yum' then '😋' when 'where' then '📍' when 'take' then '🙌' when 'hi' then '👋' end
$function$;

-- ── before the sheet opens: can I reply to this Reel, and how many new chats are left today ──
create or replace function public.kr8_reel_reply_info(p_post uuid)
 returns jsonb
 language plpgsql
 stable security definer
 set search_path to 'public', 'pg_temp'
as $function$
declare uid uuid := auth.uid(); p public.kr8_posts; n int; tid uuid; ob uuid; a uuid; b uuid;
begin
  if uid is null then raise exception 'KR8_SIGN_IN'; end if;
  select * into p from public.kr8_posts where id = p_post and kind = 'reel';
  if p.id is null or p.status <> 'approved' or coalesce(p.hidden, false) or p.member_deleted_at is not null or p.author = uid
     or public.kr8_is_blocked(uid, p.author) then
    return jsonb_build_object('ok', false, 'reason', 'gone');
  end if;
  select count(*) into n from public.kr8_threads
   where opened_by = uid and created_at > date_trunc('day', now() at time zone 'Asia/Bangkok') at time zone 'Asia/Bangkok';
  a := least(uid, p.author); b := greatest(uid, p.author);
  select id, opened_by into tid, ob from public.kr8_threads where user_a = a and user_b = b;
  return jsonb_build_object('ok', true,
    'replies_on', not coalesce((select m.reel_replies_off from public.kr8_members m where m.user_id = p.author), false),
    'left', greatest(0, 15 - n), 'limit', 15,
    'thread', tid, 'thread_mine', case when tid is null then null else ob = uid end);
end $function$;
revoke execute on function public.kr8_reel_reply_info(uuid) from public, anon;
grant execute on function public.kr8_reel_reply_info(uuid) to authenticated;

-- ── send: the existing hello + which Reel + the sticker ──
create or replace function public.kr8_reel_hello(p_post uuid, p_sticker text, p_body text default null)
 returns uuid
 language plpgsql
 security definer
 set search_path to 'public', 'pg_temp'
as $function$
declare uid uuid := auth.uid(); p public.kr8_posts; line text := nullif(btrim(coalesce(p_body, '')), ''); tid uuid;
begin
  if uid is null then raise exception 'KR8_SIGN_IN'; end if;
  if public.kr8_reel_sticker_emoji(p_sticker) is null then raise exception 'KR8_BAD_STICKER'; end if;
  select * into p from public.kr8_posts where id = p_post and kind = 'reel';
  if p.id is null or p.status <> 'approved' or coalesce(p.hidden, false) or p.member_deleted_at is not null then raise exception 'KR8_NO_POST'; end if;
  if p.author = uid then raise exception 'KR8_NO_PERSON'; end if;
  -- the optional line goes through the same contact filter as every first hello (no links, phone numbers or LINE ids)
  if line is not null then
    if not public.kr8_text_ok(line, 140) then raise exception 'KR8_BAD_TEXT'; end if;
    if public.kr8_has_web_link(line) then raise exception 'KR8_NO_LINKS'; end if;
  end if;
  if not public.kr8_is_admin() and coalesce((select m.reel_replies_off from public.kr8_members m where m.user_id = p.author), false) then
    raise exception 'KR8_REPLIES_OFF';
  end if;
  -- every existing rule, unchanged (blocks, face checks, one hello per person, answer-first, 15 a Bangkok day, closed until they reply)
  tid := public.kr8_send_hello(p.author, public.kr8_reel_sticker_emoji(p_sticker) || coalesce(' ' || line, ''));
  update public.kr8_threads set reel_post = p.id, reel_sticker = p_sticker where id = tid;
  return tid;
end $function$;
revoke execute on function public.kr8_reel_hello(uuid, text, text) from public, anon;
grant execute on function public.kr8_reel_hello(uuid, text, text) to authenticated;

-- ── my chats that started from a Reel: the Reel card for both sides ──
create or replace function public.kr8_reel_replies()
 returns table(thread_id uuid, post_id uuid, sticker text, poster_path text, caption text, post_at timestamptz, mine_reel boolean, place_en text, place_th text)
 language sql
 stable security definer
 set search_path to 'public', 'pg_temp'
as $function$
  select t.id, p.id, t.reel_sticker, p.poster_path, left(coalesce(p.body, ''), 140), p.created_at, p.author = auth.uid(), pl.name_en, pl.name_th
  from public.kr8_threads t
  join public.kr8_posts p on p.id = t.reel_post
  left join lateral (select x.name_en, x.name_th from public.kr8_post_places pp join public.kr8_places x on x.id = pp.place_id
                     where pp.post_id = p.id order by pp.position limit 1) pl on true
  where auth.uid() is not null and auth.uid() in (t.user_a, t.user_b) and t.reel_post is not null
    and not public.kr8_is_blocked(t.user_a, t.user_b)
  order by t.last_at desc
  limit 200
$function$;
revoke execute on function public.kr8_reel_replies() from public, anon;
grant execute on function public.kr8_reel_replies() to authenticated;

-- ── the "Replies on my Reels" setting ──
create or replace function public.kr8_reel_replies_on()
 returns boolean
 language sql
 stable security definer
 set search_path to 'public', 'pg_temp'
as $function$
  select not coalesce((select m.reel_replies_off from public.kr8_members m where m.user_id = auth.uid()), false)
$function$;
revoke execute on function public.kr8_reel_replies_on() from public, anon;
grant execute on function public.kr8_reel_replies_on() to authenticated;

create or replace function public.kr8_set_reel_replies(p_on boolean)
 returns boolean
 language plpgsql
 security definer
 set search_path to 'public', 'pg_temp'
as $function$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'KR8_SIGN_IN'; end if;
  update public.kr8_members set reel_replies_off = not coalesce(p_on, true) where user_id = uid;
  if not found then raise exception 'KR8_NO_CARD'; end if;
  return coalesce(p_on, true);
end $function$;
revoke execute on function public.kr8_set_reel_replies(boolean) from public, anon;
grant execute on function public.kr8_set_reel_replies(boolean) to authenticated;

commit;
