-- UNDO m296 (traveller check v2 + first hello). Safe at any time. Cards already approved stay who = 'traveller' until set back by hand.
begin;
do $$ begin if exists (select 1 from pg_extension where extname = 'pg_cron') then
  perform cron.unschedule(jobid) from cron.job where jobname = 'kr8_traveller_expire'; end if; end $$;
drop function if exists public.kr8_traveller_bcbp(text), public.kr8_traveller_tdac(text, date, text), public.kr8_first_hello_target(),
  public.kr8_admin_traveller_requests2(text), public.kr8_admin_traveller_decide2(uuid, boolean, text, text, date), public.kr8_traveller_expire(),
  public.kr8_bcbp_legs(text), public.kr8_bcbp_date(int, date), public.kr8_trav_name_ok(text, text, text), public.kr8_fold_name(text), public.kr8_thai_airport(text);
-- 0138's guard and member state, exactly as before
create or replace function public.kr8_traveller_guard_trg()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if new.who is distinct from 'traveller' then return new; end if;
  if tg_op = 'UPDATE' and old.who = 'traveller' then return new; end if;
  if tg_op = 'INSERT' and exists (select 1 from public.kr8_members m where m.user_id = new.user_id and m.who = 'traveller') then return new; end if;
  if coalesce(current_setting('kr8.traveller_set', true), '') = '1' and public.kr8_is_admin() then return new; end if;
  if auth.uid() is null then return new; end if;
  new.who := case when tg_op = 'UPDATE' then coalesce(old.who, 'local') else 'local' end;
  return new;
end $$;
revoke all on function public.kr8_traveller_guard_trg() from public, anon, authenticated;
create or replace function public.kr8_my_traveller()
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare uid uuid := auth.uid(); w text; r public.kr8_traveller_requests;
begin
  if uid is null then raise exception 'KR8_SIGN_IN'; end if;
  select m.who into w from public.kr8_members m where m.user_id = uid;
  select * into r from public.kr8_traveller_requests t where t.user_id = uid and t.status <> 'replaced' order by t.created_at desc limit 1;
  return jsonb_build_object('who', coalesce(w, 'local'),
    'request', case when r.id is null then null else jsonb_build_object('id', r.id, 'status', r.status, 'reason_code', r.reason_code,
      'reason_note', case when r.reason_code = 'other' then r.reason_note else null end, 'at', r.created_at, 'decided_at', r.decided_at) end);
end $$;
grant execute on function public.kr8_request_traveller(text) to authenticated;
drop index if exists public.kr8_traveller_proof_once;
drop index if exists public.kr8_traveller_requests_live;
-- m296 rows (kind bcbp / tdac) are removed so 0138's checks hold again; their screenshots are queued for the usual cleanup
insert into public.kr8_storage_trash (bucket, name, user_id)
  select 'kr8-passport', r.passport_path, r.user_id from public.kr8_traveller_requests r where r.kind <> 'passport' and r.passport_path is not null
  on conflict (bucket, name) do nothing;
delete from public.kr8_traveller_requests where kind <> 'passport';
alter table public.kr8_traveller_requests drop constraint if exists kr8_traveller_requests_status_check;
alter table public.kr8_traveller_requests add constraint kr8_traveller_requests_status_check check (status in ('pending', 'approved', 'refused', 'replaced', 'expired'));
alter table public.kr8_traveller_requests drop constraint if exists kr8_traveller_requests_reason_code_check;
alter table public.kr8_traveller_requests add constraint kr8_traveller_requests_reason_code_check
  check (reason_code is null or reason_code in ('unclear', 'not_passport', 'thai', 'name', 'photo', 'other'));
alter table public.kr8_traveller_requests drop constraint if exists kr8_traveller_requests_kind_check;
alter table public.kr8_traveller_requests drop constraint if exists kr8_traveller_requests_airport_check;
alter table public.kr8_traveller_requests drop column if exists kind, drop column if exists trip_airport, drop column if exists trip_date,
  drop column if exists depart_on, drop column if exists proof_hash, drop column if exists auto, drop column if exists expires_at, drop column if exists ended_at;
commit;
