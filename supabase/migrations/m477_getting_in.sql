-- m477 getting in (24 Dec 2026). Two things that stopped new people:
--  A. A refused card photo was a dead end. Now: the 2nd refused photo (within 6 hours, counted here) is kept aside as
--     "waiting". It is NOT written to kr8_members.photo, so no screen, list, card, page or robot can show it to anyone else;
--     the card has photo_check = 'no_face' (initials) until the face check. After an automatic face-check pass it is
--     published only for 'small' / 'group' with no child's face in it, when the selfie matched this very photo and reads adult.
--     A photo refused as 'child', or with any child's face, and 'none' / 'text' photos are never published. A member left without
--     a photo after an adult face check may tap to use that selfie (kr8_selfie_offer).
--  B. LINE often returns in another browser. The sign-in attempt is also kept here for 10 minutes, one use.
-- UNDO: m477_getting_in_UNDO.sql

-- ───────── A. waiting card photo ─────────
create table if not exists public.kr8_photo_refusals (
  id         bigint generated always as identity primary key,
  user_id    uuid not null references auth.users(id) on delete cascade,
  sha        text not null,
  reason     text not null check (reason in ('none','small','group','text','child')),
  kid        boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists kr8_photo_refusals_user on public.kr8_photo_refusals (user_id, created_at);
create table if not exists public.kr8_photo_wait (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  photo      text not null,
  sha        text not null,
  reason     text not null,
  kid        boolean not null default false,
  created_at timestamptz not null default now()
);
-- checked, not published: the owner is asked once for a new clear photo; the row goes when one is accepted
create table if not exists public.kr8_photo_redo (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  at         timestamptz not null default now()
);
alter table public.kr8_photo_redo enable row level security;
revoke all on public.kr8_photo_redo from public, anon, authenticated;
grant select, insert, update, delete on public.kr8_photo_redo to service_role;
alter table public.kr8_photo_refusals enable row level security;
alter table public.kr8_photo_wait enable row level security;
revoke all on public.kr8_photo_refusals, public.kr8_photo_wait from public, anon, authenticated;
grant select, insert, update, delete on public.kr8_photo_refusals, public.kr8_photo_wait to service_role;

alter table public.kr8_photo_passes add column if not exists reason text;
alter table public.kr8_photo_passes add column if not exists kid boolean not null default false;
alter table public.kr8_photo_passes drop constraint if exists kr8_photo_passes_verdict_check;
alter table public.kr8_photo_passes add constraint kr8_photo_passes_verdict_check check (verdict in ('ok','unchecked','dok','dun','wait'));

create or replace function public.kr8_photo_pass_add(p_user uuid, p_sha text, p_verdict text)
 returns void language plpgsql security definer set search_path to 'public', 'pg_temp'
as $function$
begin
  if p_user is null or coalesce(p_sha, '') !~ '^[0-9a-f]{64}$' or p_verdict not in ('ok','unchecked','dok','dun') then raise exception 'KR8_BAD_PASS'; end if;
  -- m477: a photo that was refused is never let in just because the checker is down
  if p_verdict = 'unchecked' and exists (select 1 from public.kr8_photo_refusals r where r.user_id = p_user and r.sha = p_sha and r.created_at > now() - interval '6 hours') then
    return;
  end if;
  insert into public.kr8_photo_passes (user_id, sha, verdict) values (p_user, p_sha, p_verdict)
  on conflict (user_id, sha) do update set verdict = case when excluded.verdict in ('ok','dok') then excluded.verdict else public.kr8_photo_passes.verdict end, created_at = now();
  delete from public.kr8_photo_passes where created_at < now() - interval '2 days';
end $function$;

/** face-check-aws "photo": one refused card photo. True = this one may be used, hidden, until the face check. */
create or replace function public.kr8_photo_refuse(p_user uuid, p_sha text, p_reason text, p_kid boolean default false)
 returns boolean language plpgsql security definer set search_path to 'public', 'pg_temp'
as $function$
declare n int;
begin
  if p_user is null or coalesce(p_sha, '') !~ '^[0-9a-f]{64}$' or p_reason is null or p_reason not in ('none','small','group','text','child') then
    raise exception 'KR8_BAD_PASS';
  end if;
  insert into public.kr8_photo_refusals (user_id, sha, reason, kid) values (p_user, p_sha, p_reason, coalesce(p_kid, false));
  delete from public.kr8_photo_refusals where created_at < now() - interval '2 days';
  delete from public.kr8_photo_wait where created_at < now() - interval '60 days';
  select count(*) into n from public.kr8_photo_refusals where user_id = p_user and created_at > now() - interval '6 hours';
  if n < 2 then return false; end if;
  -- a member who already has the ✓ has no face check ahead, so a waiting photo would wait for ever
  if exists (select 1 from public.kr8_members m where m.user_id = p_user and m.verified) then return false; end if;
  -- only when the server face check is on: it is the only thing that can publish the photo
  if public.kr8_rcfg('face_aws_on', 0) <> 1 and not public.kr8_is_test_member(p_user) and not public.kr8_is_team(p_user) then return false; end if;
  insert into public.kr8_photo_passes (user_id, sha, verdict, reason, kid) values (p_user, p_sha, 'wait', p_reason, coalesce(p_kid, false))
  on conflict (user_id, sha) do update set verdict = 'wait', reason = excluded.reason, kid = public.kr8_photo_passes.kid or excluded.kid, created_at = now();
  return true;
end $function$;
revoke all on function public.kr8_photo_refuse(uuid, text, text, boolean) from public, anon, authenticated;
grant execute on function public.kr8_photo_refuse(uuid, text, text, boolean) to service_role;

create or replace function public.kr8_photo_face_guard()
 returns trigger language plpgsql security definer set search_path to 'public', 'pg_temp'
as $function$
declare v_sha text; w record;
begin
  if new.photo is null then return new; end if;
  if tg_op = 'UPDATE' and new.photo is not distinct from old.photo then return new; end if;
  if auth.uid() is null or public.kr8_is_admin() then return new; end if;   -- SQL, cron, robots, admins
  v_sha := encode(sha256(convert_to(new.photo, 'UTF8')), 'hex');
  if not exists (select 1 from public.kr8_photo_passes p
                  where p.user_id = new.user_id and p.sha = v_sha and p.verdict in ('ok','unchecked') and p.created_at > now() - interval '6 hours') then
    -- m477: a 'wait' photo is kept aside, never on the card
    select p.reason, p.kid into w from public.kr8_photo_passes p
     where p.user_id = new.user_id and p.sha = v_sha and p.verdict = 'wait' and p.created_at > now() - interval '6 hours';
    if not found or exists (select 1 from public.kr8_members m where m.user_id = new.user_id and m.verified) then
      raise exception 'KR8_PHOTO_FACE';
    end if;
    insert into public.kr8_photo_wait (user_id, photo, sha, reason, kid) values (new.user_id, new.photo, v_sha, coalesce(w.reason, 'none'), w.kid)
    on conflict (user_id) do update set photo = excluded.photo, sha = excluded.sha, reason = excluded.reason, kid = excluded.kid, created_at = now();
    new.photo := case when tg_op = 'UPDATE' then old.photo else null end;
    if new.photo is null then new.photo_check := 'no_face'; end if;
    return new;
  end if;
  delete from public.kr8_photo_wait where user_id = new.user_id;
  delete from public.kr8_photo_redo where user_id = new.user_id;
  if coalesce(new.photo_check, '') in ('no_face','look') then new.photo_check := null; end if;
  return new;
end $function$;

create or replace function public.kr8_note_photo_check(p_ok boolean)
 returns void language plpgsql security definer set search_path to 'public', 'pg_temp'
as $function$
begin
  if auth.uid() is null then raise exception 'KR8_SIGN_IN'; end if;
  -- m477: nothing on the card while the photo waits: its 'no_face' stays
  update public.kr8_members m set photo_check = case
      when m.photo is null and exists (select 1 from public.kr8_photo_wait w where w.user_id = m.user_id) then m.photo_check
      when coalesce(p_ok, false) then 'ok' else 'unchecked' end
   where m.user_id = auth.uid();
  if not found then raise exception 'KR8_NO_CARD'; end if;
end $function$;

create or replace function public.kr8_me()
 returns jsonb language plpgsql stable security definer set search_path to 'public', 'pg_temp'
as $function$
declare uid uuid := auth.uid(); r jsonb;
begin
  if uid is null then raise exception 'KR8_SIGN_IN'; end if;
  select jsonb_build_object(
    'card', (select to_jsonb(m) - 'user_id'
                    -- m477: the owner (only) also gets their waiting photo
                    || coalesce((select jsonb_build_object('photo_wait', w.photo, 'photo_wait_reason', w.reason)
                                   from public.kr8_photo_wait w where w.user_id = m.user_id and not m.verified), '{}'::jsonb)
                    -- checked and not published (or ✓ given without the check): ask for a new photo
                    || case when m.verified and (exists (select 1 from public.kr8_photo_redo d where d.user_id = m.user_id)
                                                 or exists (select 1 from public.kr8_photo_wait x where x.user_id = m.user_id))
                            then '{"photo_redo": true}'::jsonb else '{}'::jsonb end
               from public.kr8_members m where m.user_id = uid),
    'hellos_today', (select count(*) from public.kr8_threads t where t.opened_by = uid and t.created_at > date_trunc('day', now() at time zone 'Asia/Bangkok') at time zone 'Asia/Bangkok'),
    'posts', (select count(*) from public.kr8_posts p where p.author = uid),
    'answers_today', (select count(*) from public.kr8_answers a where a.author = uid and a.created_at > date_trunc('day', now() at time zone 'Asia/Bangkok') at time zone 'Asia/Bangkok'),
    'blocked', coalesce((select jsonb_agg(blocked) from public.kr8_blocks where blocker = uid), '[]'::jsonb)
  ) into r;
  return r;
end $function$;

create or replace function public.kr8_face_aws_gate(p_user uuid, p_consent text)
 returns jsonb language plpgsql security definer set search_path to 'public', 'pg_temp'
as $function$
declare me record; n int; h int; tries int := public.kr8_rcfg('verify_tries_day', 3); tester boolean; w record;
begin
  if p_user is null then raise exception 'KR8_SIGN_IN'; end if;
  -- the team can test the server check before it is switched on for members (kringapp.com/app/?faceaws=1)
  tester := public.kr8_is_team(p_user) or public.kr8_is_test_member(p_user) or exists (select 1 from auth.users u join public.kr8_admin_emails a on a.email = lower(u.email)
                                                   where u.id = p_user and u.email_confirmed_at is not null);
  if public.kr8_rcfg('face_aws_on', 0) <> 1 and not tester then raise exception 'KR8_FACE_AWS_OFF'; end if;
  select mb.user_id, mb.verified, mb.photo, mb.member_no into me from public.kr8_members mb where mb.user_id = p_user;
  if me.user_id is null then raise exception 'KR8_NO_CARD'; end if;
  -- m255: after a same-face refusal (a live account with this face, or a deleted prize winner) no new scans; re-check via the team
  if public.kr8_face_refusal_kind(p_user) is not null then raise exception 'KR8_FACE_REFUSED'; end if;
  -- the server-check consent text (photos go to AWS Australia, Sydney) starts at face-2026-11-19a
  if p_consent is null or p_consent !~ '^face-[0-9]{4}-[0-9]{2}-[0-9]{2}[a-z]?$' or p_consent < 'face-2026-11-19a' then
    raise exception 'KR8_CONSENT_REQUIRED';
  end if;
  if me.verified and public.kr8_face_has_new_check(p_user) and not tester then   -- a tester always gets a real check
    return jsonb_build_object('again', true, 'verified', true);
  end if;
  delete from public.kr8_face_aws_calls where user_id = p_user and at < now() - interval '2 days';
  select count(*) into h from public.kr8_face_aws_calls where user_id = p_user and at > now() - interval '1 hour';
  if h >= public.kr8_rcfg('face_aws_hour', 20) then raise exception 'KR8_SLOW_DOWN'; end if;
  select count(*) into n from public.kr8_face_decisions where user_id = p_user and created_at > now() - interval '1 day';
  if n >= tries then raise exception 'KR8_SLOW_DOWN'; end if;
  insert into public.kr8_face_aws_calls (user_id) values (p_user);
  -- m477: the selfie is compared with the waiting photo, when there is one
  select x.photo, x.sha into w from public.kr8_photo_wait x where x.user_id = p_user and not coalesce(me.verified, false);
  return jsonb_build_object('again', false, 'verified', coalesce(me.verified, false), 'photo', coalesce(w.photo, me.photo), 'wait_sha', w.sha, 'member_no', me.member_no,
    'tries_left', greatest(tries - n, 0), 'card_min', public.kr8_rcfg('face_aws_card_min', 80), 'dup_min', public.kr8_rcfg('face_aws_dup_min', 95),
    'auto_on', public.kr8_rcfg('verify_auto_on', 1));
end $function$;

/** face-check-aws, after an automatic pass: publish the waiting photo, or drop it.
 *  A child must never get through here: 'child' and any photo with a child's face are never published, every doubt stays hidden. */
create or replace function public.kr8_photo_wait_settle(p_user uuid, p_sha text, p_card_sim numeric, p_age_low int, p_age_high int)
 returns text language plpgsql security definer set search_path to 'public', 'pg_temp'
as $function$
declare w record; ok boolean;
begin
  select * into w from public.kr8_photo_wait where user_id = p_user for update;
  if not found then return null; end if;
  if not exists (select 1 from public.kr8_members m where m.user_id = p_user and m.verified) then return 'waiting'; end if;
  ok := coalesce(
       w.reason in ('small','group') and not w.kid and w.sha = p_sha
       and p_card_sim >= public.kr8_rcfg('face_aws_card_min', 80)
       -- the selfie's age: the same cautious reading as the under-18 check ('OK' only)
       and p_age_low is not null and p_age_high >= 20 and not (p_age_low < 18 and p_age_high < 24)
       and not exists (select 1 from public.kr8_age_checks a where a.user_id = p_user and a.verdict <> 'OK')
       and not exists (select 1 from public.kr8_minor_holds h where h.user_id = p_user and h.cleared_at is null), false);
  if ok then
    update public.kr8_members set photo = w.photo, photo_check = 'ok', updated_at = now() where user_id = p_user;
    -- the 5-minute photo robot must not hide it again
    insert into public.kr8_photo_audit (user_id, md5, verdict, why, admin_ok, decided_at)
    values (p_user, md5(w.photo), 'ok', 'matched the face check (' || w.reason || ')', true, now())
    on conflict (user_id) do update set md5 = excluded.md5, verdict = 'ok', why = excluded.why, admin_ok = true, decided_at = now();
    delete from public.kr8_photo_redo where user_id = p_user;
  else
    insert into public.kr8_photo_redo (user_id) values (p_user) on conflict (user_id) do update set at = now();
  end if;
  delete from public.kr8_photo_wait where user_id = p_user;
  return case when ok then 'published' else 'hidden' end;
end $function$;
revoke all on function public.kr8_photo_wait_settle(uuid, text, numeric, int, int) from public, anon, authenticated;
grant execute on function public.kr8_photo_wait_settle(uuid, text, numeric, int, int) to service_role;

/** face-check-aws, after a pass: may the member be offered the selfie just taken as their card photo? True = a pass for exactly
 *  that picture, so the normal card save takes it (only on the member's tap). Verified, no visible photo, a clearly adult selfie
 *  (Low 18+, High 20+) and no open age check or hold. */
create or replace function public.kr8_selfie_offer(p_user uuid, p_sha text, p_age_low int, p_age_high int)
 returns boolean language plpgsql security definer set search_path to 'public', 'pg_temp'
as $function$
begin
  if p_age_low is null or p_age_high is null or p_age_low < 18 or p_age_high < 20 then return false; end if;
  if not exists (select 1 from public.kr8_members m where m.user_id = p_user and m.verified and m.photo is null) then return false; end if;
  if exists (select 1 from public.kr8_age_checks a where a.user_id = p_user and a.verdict <> 'OK')
     or exists (select 1 from public.kr8_minor_holds h where h.user_id = p_user and h.cleared_at is null) then return false; end if;
  perform public.kr8_photo_pass_add(p_user, p_sha, 'ok');
  return true;
end $function$;
revoke all on function public.kr8_selfie_offer(uuid, text, int, int) from public, anon, authenticated;
grant execute on function public.kr8_selfie_offer(uuid, text, int, int) to service_role;

-- 0139's "your card photo doesn't look like you" message: not for a member whose photo is waiting or was not published
-- (they already get the calm line and the selfie offer). Patched in place, so any other change to it is kept.
do $patch$
declare def text := pg_get_functiondef('public.kr8_face_card_nudge(uuid,text)'::regprocedure);
        anchor text := 'if exists (select 1 from public.kr8_card_nudges';
begin
  if position('/*m477*/' in def) > 0 then return; end if;
  if position(anchor in def) = 0 then raise exception 'm477: kr8_face_card_nudge changed, patch it by hand'; end if;
  execute replace(def, anchor, $block$/*m477*/ if exists (select 1 from public.kr8_photo_wait w where w.user_id = p_user)
     or exists (select 1 from public.kr8_photo_redo d where d.user_id = p_user) then return false; end if; /*m477 end*/
  $block$ || anchor);
end $patch$;

/** a deleted card takes its waiting photo with it */
create or replace function public.kr8_photo_wait_gone()
 returns trigger language plpgsql security definer set search_path to 'public', 'pg_temp'
as $function$
begin
  delete from public.kr8_photo_wait where user_id = old.user_id;
  return old;
end $function$;
revoke all on function public.kr8_photo_wait_gone() from public, anon, authenticated;
drop trigger if exists kr8_photo_wait_gone on public.kr8_members;
create trigger kr8_photo_wait_gone after delete on public.kr8_members for each row execute function public.kr8_photo_wait_gone();

-- ───────── B. LINE sign-in that comes back in another browser ─────────
create table if not exists public.kr8_line_attempts (
  state_sha  text primary key,
  nonce      text not null,
  verifier   text not null,
  created_at timestamptz not null default now()
);
create index if not exists kr8_line_attempts_at on public.kr8_line_attempts (created_at);
alter table public.kr8_line_attempts enable row level security;
revoke all on public.kr8_line_attempts from public, anon, authenticated;
grant select, insert, delete on public.kr8_line_attempts to service_role;

create or replace function public.kr8_line_start(p_state text, p_nonce text, p_verifier text)
 returns boolean language plpgsql security definer set search_path to 'public', 'pg_temp'
as $function$
begin
  if coalesce(p_state, '') !~ '^[A-Za-z0-9_.-]{16,200}$' or coalesce(p_nonce, '') !~ '^[A-Za-z0-9_-]{16,128}$'
     or coalesce(p_verifier, '') !~ '^[A-Za-z0-9._~-]{43,128}$' then return false; end if;
  delete from public.kr8_line_attempts where created_at < now() - interval '10 minutes';
  -- flood cap: when full, the sign-in simply works as it did before (same browser only)
  if (select count(*) from public.kr8_line_attempts where created_at > now() - interval '1 minute') >= 120
     or (select count(*) from public.kr8_line_attempts) >= 1000 then return false; end if;
  insert into public.kr8_line_attempts (state_sha, nonce, verifier)
  values (encode(sha256(convert_to(p_state, 'UTF8')), 'hex'), p_nonce, p_verifier)
  on conflict (state_sha) do nothing;
  return true;
end $function$;
revoke all on function public.kr8_line_start(text, text, text) from public;
grant execute on function public.kr8_line_start(text, text, text) to anon, authenticated, service_role;

/** line-auth only: one use */
create or replace function public.kr8_line_take(p_state_sha text)
 returns jsonb language plpgsql security definer set search_path to 'public', 'pg_temp'
as $function$
declare a record;
begin
  delete from public.kr8_line_attempts where state_sha = p_state_sha returning * into a;
  if not found or a.created_at < now() - interval '10 minutes' then return null; end if;
  return jsonb_build_object('nonce', a.nonce, 'verifier', a.verifier);
end $function$;
revoke all on function public.kr8_line_take(text) from public, anon, authenticated;
grant execute on function public.kr8_line_take(text) to service_role;

-- the outcome of every LINE return is counted, also signed out ('line_back'). Patched in place so any other change to
-- kr8_log_client is kept.
do $patch$
declare def text := pg_get_functiondef('public.kr8_log_client(text,text,text,text,text)'::regprocedure);
        anchor text := 'if p_kind not in (''join_prompt''';
begin
  if position('/*m477*/' in def) > 0 then return; end if;
  if position(anchor in def) = 0 then raise exception 'm477: kr8_log_client changed, patch it by hand'; end if;
  def := replace(def, anchor, $block$/*m477*/ if p_kind = 'line_back' then
      if d is not null and coalesce(p_code, '') ~ '^(ok|other_browser_ok|cancel|state|old|server|not_me)$'
         and (select count(*) from public.kr8_client_events where user_id is null and kind = 'line_back' and did = d and created_at > now() - interval '1 hour') < 20
         and (ip is null or (select count(*) from public.kr8_client_events where user_id is null and kind = 'line_back' and ip_hash = ip and created_at > now() - interval '1 hour') < 60) then
        insert into public.kr8_client_events (user_id, kind, code, detail, ua, did, ip_hash)
        values (null, 'line_back', p_code, left(p_detail, 120), left(p_ua, 160), d, ip);
      end if;
      return;
    end if; /*m477 end*/
    $block$ || anchor);
  execute def;
end $patch$;

-- the read-only helper login gets every new table and function by default: not these (photos nobody may see, sign-in attempts)
do $ro$
begin
  if exists (select 1 from pg_roles where rolname = 'kring_ro') then
    revoke all on public.kr8_photo_wait, public.kr8_line_attempts from kring_ro;
    revoke execute on function public.kr8_line_take(text), public.kr8_photo_refuse(uuid, text, text, boolean),
      public.kr8_photo_wait_settle(uuid, text, numeric, int, int), public.kr8_selfie_offer(uuid, text, int, int) from kring_ro;
  end if;
end $ro$;

notify pgrst, 'reload schema';
