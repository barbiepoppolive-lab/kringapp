-- UNDO m477: the old function text back, the new tables and functions gone. Waiting photos are dropped (never published).
CREATE OR REPLACE FUNCTION public.kr8_photo_face_guard()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_sha text;
begin
  if new.photo is null then return new; end if;
  if tg_op = 'UPDATE' and new.photo is not distinct from old.photo then return new; end if;
  if auth.uid() is null or public.kr8_is_admin() then return new; end if;   -- SQL, cron, robots, admins
  v_sha := encode(sha256(convert_to(new.photo, 'UTF8')), 'hex');
  if not exists (select 1 from public.kr8_photo_passes p
                  where p.user_id = new.user_id and p.sha = v_sha and p.verdict in ('ok','unchecked') and p.created_at > now() - interval '6 hours') then
    raise exception 'KR8_PHOTO_FACE';
  end if;
  if coalesce(new.photo_check, '') in ('no_face','look') then new.photo_check := null; end if;
  return new;
end $function$
;

CREATE OR REPLACE FUNCTION public.kr8_photo_pass_add(p_user uuid, p_sha text, p_verdict text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  if p_user is null or coalesce(p_sha, '') !~ '^[0-9a-f]{64}$' or p_verdict not in ('ok','unchecked','dok','dun') then raise exception 'KR8_BAD_PASS'; end if;
  insert into public.kr8_photo_passes (user_id, sha, verdict) values (p_user, p_sha, p_verdict)
  on conflict (user_id, sha) do update set verdict = case when excluded.verdict in ('ok','dok') then excluded.verdict else public.kr8_photo_passes.verdict end, created_at = now();
  delete from public.kr8_photo_passes where created_at < now() - interval '2 days';
end $function$
;

CREATE OR REPLACE FUNCTION public.kr8_note_photo_check(p_ok boolean)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  if auth.uid() is null then raise exception 'KR8_SIGN_IN'; end if;
  update public.kr8_members set photo_check = case when coalesce(p_ok, false) then 'ok' else 'unchecked' end where user_id = auth.uid();
  if not found then raise exception 'KR8_NO_CARD'; end if;
end $function$
;

CREATE OR REPLACE FUNCTION public.kr8_me()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare uid uuid := auth.uid(); r jsonb;
begin
  if uid is null then raise exception 'KR8_SIGN_IN'; end if;
  select jsonb_build_object(
    'card', (select to_jsonb(m) - 'user_id' from public.kr8_members m where m.user_id = uid),
    'hellos_today', (select count(*) from public.kr8_threads t where t.opened_by = uid and t.created_at > date_trunc('day', now() at time zone 'Asia/Bangkok') at time zone 'Asia/Bangkok'),
    'posts', (select count(*) from public.kr8_posts p where p.author = uid),
    'answers_today', (select count(*) from public.kr8_answers a where a.author = uid and a.created_at > date_trunc('day', now() at time zone 'Asia/Bangkok') at time zone 'Asia/Bangkok'),
    'blocked', coalesce((select jsonb_agg(blocked) from public.kr8_blocks where blocker = uid), '[]'::jsonb)
  ) into r;
  return r;
end $function$
;

CREATE OR REPLACE FUNCTION public.kr8_face_aws_gate(p_user uuid, p_consent text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare me record; n int; h int; tries int := public.kr8_rcfg('verify_tries_day', 3); tester boolean;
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
  return jsonb_build_object('again', false, 'verified', coalesce(me.verified, false), 'photo', me.photo, 'member_no', me.member_no,
    'tries_left', greatest(tries - n, 0), 'card_min', public.kr8_rcfg('face_aws_card_min', 80), 'dup_min', public.kr8_rcfg('face_aws_dup_min', 95),
    'auto_on', public.kr8_rcfg('verify_auto_on', 1));
end $function$
;

do $patch$
declare def text := pg_get_functiondef('public.kr8_log_client(text,text,text,text,text)'::regprocedure);
begin
  if position('/*m477*/' in def) = 0 then return; end if;
  execute regexp_replace(def, '/\*m477\*/.*/\*m477 end\*/\n    ', '');
end $patch$;
do $patch$
declare def text := pg_get_functiondef('public.kr8_face_card_nudge(uuid,text)'::regprocedure);
begin
  if position('/*m477*/' in def) = 0 then return; end if;
  execute regexp_replace(def, '/\*m477\*/.*/\*m477 end\*/\n  ', '');
end $patch$;
drop function if exists public.kr8_selfie_offer(uuid, text, int, int);
drop trigger if exists kr8_photo_wait_gone on public.kr8_members;
drop function if exists public.kr8_photo_wait_gone();
drop function if exists public.kr8_photo_wait_settle(uuid, text, numeric, int, int);
drop function if exists public.kr8_photo_refuse(uuid, text, text, boolean);
drop function if exists public.kr8_line_start(text, text, text);
drop function if exists public.kr8_line_take(text);
drop table if exists public.kr8_line_attempts;
drop table if exists public.kr8_photo_wait;
drop table if exists public.kr8_photo_redo;
drop table if exists public.kr8_photo_refusals;
delete from public.kr8_photo_passes where verdict = 'wait';
alter table public.kr8_photo_passes drop constraint if exists kr8_photo_passes_verdict_check;
alter table public.kr8_photo_passes add constraint kr8_photo_passes_verdict_check check (verdict in ('ok','unchecked','dok','dun'));
alter table public.kr8_photo_passes drop column if exists reason;
alter table public.kr8_photo_passes drop column if exists kid;
notify pgrst, 'reload schema';
