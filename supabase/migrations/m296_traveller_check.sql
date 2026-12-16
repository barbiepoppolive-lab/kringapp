-- m296 · Traveller check v2 + first hello (founder 3 Dec 2026). FILE ONLY, NOT APPLIED. Undo: m296_traveller_check_UNDO.sql
--
-- The passport photo check is retired. The traveller tag (likes and saves ×2) now costs nothing and is mostly automatic:
--   (a) BOARDING PASS: the app reads the IATA BCBP barcode on the phone and sends the barcode TEXT once. This function parses it
--       again (never trusts the app's reading), and approves at once when: a leg lands at a Thai airport, that flight's date is in
--       the last 30 days or the next 3 (Bangkok time), and the passenger name matches the card's first name (loose: case / space /
--       accents ignored; first given name, a 3+ letter start of it, the surname, or initial + surname). Only the arrival airport,
--       the flight date and a salted one-way hash are stored: never the barcode, the name, the booking reference or the seat.
--       One boarding pass = one Kring card (the hash). The tag ends 30 days after the flight (re-check with a TDAC to extend).
--   (b) TDAC screenshot: the screenshot goes to the existing PRIVATE bucket kr8-passport (team-only, deleted at the decision, 30
--       days at most, same cleanup as before) with the departure date the member gave. When the phone could read the TDAC QR and
--       it carries a name that matches the card and a future departure date, it is approved at once (the screenshot stays for a
--       spot check until the cleanup); otherwise it waits for the team (admin "Traveller check" card: screenshot beside the card
--       photo, English, one case per card). The tag ends on the departure date (end of that day, Bangkok).
--   ×2 Rings: unchanged rule in kr8_reel_scores (who = 'traveller' and verified). who = 'traveller' is only reachable through an
--   approved, unexpired request (guard below), so ×2 applies only after (a) or (b) passed.
--   Expiry: kr8_traveller_expire() nightly (pg_cron 'kr8_traveller_expire', 17:05 UTC = 00:05 Bangkok): ended tags → who = 'local'.
-- Also: kr8_first_hello_target() — the person a brand-new member says hi to first (their inviter / this week's host via ref_code).
-- No SMS, no phone numbers, no paid service. ADDITIVE and RE-RUNNABLE; nothing dropped.

begin;

-- ───────────── 1. request kinds and trip facts ─────────────
alter table public.kr8_traveller_requests add column if not exists kind text not null default 'passport';
alter table public.kr8_traveller_requests add column if not exists trip_airport text;
alter table public.kr8_traveller_requests add column if not exists trip_date date;
alter table public.kr8_traveller_requests add column if not exists depart_on date;
alter table public.kr8_traveller_requests add column if not exists proof_hash text;
alter table public.kr8_traveller_requests add column if not exists auto boolean not null default false;
alter table public.kr8_traveller_requests add column if not exists expires_at timestamptz;
alter table public.kr8_traveller_requests add column if not exists ended_at timestamptz;
alter table public.kr8_traveller_requests drop constraint if exists kr8_traveller_requests_kind_check;
alter table public.kr8_traveller_requests add constraint kr8_traveller_requests_kind_check check (kind in ('passport', 'bcbp', 'tdac'));
alter table public.kr8_traveller_requests drop constraint if exists kr8_traveller_requests_status_check;
alter table public.kr8_traveller_requests add constraint kr8_traveller_requests_status_check
  check (status in ('pending', 'approved', 'refused', 'replaced', 'expired', 'ended'));
alter table public.kr8_traveller_requests drop constraint if exists kr8_traveller_requests_reason_code_check;
alter table public.kr8_traveller_requests add constraint kr8_traveller_requests_reason_code_check
  check (reason_code is null or reason_code in ('unclear', 'not_passport', 'thai', 'name', 'photo', 'other',
                                                'not_thailand', 'old_flight', 'not_tdac', 'departed', 'used', 'unreadable'));
alter table public.kr8_traveller_requests drop constraint if exists kr8_traveller_requests_airport_check;
alter table public.kr8_traveller_requests add constraint kr8_traveller_requests_airport_check check (trip_airport is null or trip_airport ~ '^[A-Z]{3}$');
-- one boarding pass / TDAC for one card at a time
create unique index if not exists kr8_traveller_proof_once on public.kr8_traveller_requests (proof_hash)
  where proof_hash is not null and status in ('pending', 'approved');
create index if not exists kr8_traveller_requests_live on public.kr8_traveller_requests (expires_at) where status = 'approved' and expires_at is not null;

create or replace function public.kr8_thai_airport(p text) returns boolean language sql immutable as $$
  select upper(coalesce(p, '')) = any (array['BKK','DMK','HKT','CNX','CEI','USM','KBV','HDY','UTP','UTH','UBP','KKC','NST','URT','TST','TDX',
                                             'PHS','NNT','ROI','SNO','NAW','CJM','HHQ','LPT','KOP','LOE','MAQ','PRH','BFV','PYX'])
$$;

-- ───────────── 2. guard: traveller only with an approved, unexpired request ─────────────
create or replace function public.kr8_traveller_guard_trg()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if new.who is distinct from 'traveller' then return new; end if;
  if tg_op = 'UPDATE' and old.who = 'traveller' then return new; end if;
  if tg_op = 'INSERT' and exists (select 1 from public.kr8_members m where m.user_id = new.user_id and m.who = 'traveller') then return new; end if;
  if coalesce(current_setting('kr8.traveller_set', true), '') = '1' and public.kr8_is_admin() then return new; end if;
  -- m296: an approved check that has not ended (boarding pass / TDAC, automatic or by the team). Members cannot write this table.
  if exists (select 1 from public.kr8_traveller_requests r where r.user_id = new.user_id and r.status = 'approved'
              and (r.expires_at is null or r.expires_at > now())) then return new; end if;
  if auth.uid() is null then return new; end if;
  new.who := case when tg_op = 'UPDATE' then coalesce(old.who, 'local') else 'local' end;
  return new;
end $$;
revoke all on function public.kr8_traveller_guard_trg() from public, anon, authenticated;

-- ───────────── 3. pure helpers (mirrors of src/v8/travellerLogic.ts) ─────────────
create or replace function public.kr8_fold_name(p text) returns text language sql immutable as $$
  select btrim(regexp_replace(regexp_replace(upper(translate(coalesce(p, ''),
    'ÀÁÂÃÄÅàáâãäåÈÉÊËèéêëÌÍÎÏìíîïÒÓÔÕÖØòóôõöøÙÚÛÜùúûüÝýÿÑñÇçßŁłŠšŽž',
    'AAAAAAaaaaaaEEEEeeeeIIIIiiiiOOOOOOooooooUUUUuuuuYyyNnCcsLlSsZz')), '[^A-Z ]', ' ', 'g'), '\s+', ' ', 'g'))
$$;
create or replace function public.kr8_trav_name_ok(p_card text, p_surname text, p_given text) returns boolean language plpgsql immutable as $$
declare c text := public.kr8_fold_name(p_card); sn text := replace(public.kr8_fold_name(p_surname), ' ', ''); g text := public.kr8_fold_name(p_given);
        c1 text; g1 text; ct text[];
begin
  loop exit when g !~ '\m(MR|MRS|MS|MISS|MSTR|DR|PROF|CHD|INF)$'; g := btrim(regexp_replace(g, '\m(MR|MRS|MS|MISS|MSTR|DR|PROF|CHD|INF)$', '')); end loop;
  if c = '' or (g = '' and sn = '') then return false; end if;
  ct := string_to_array(c, ' '); c1 := ct[1]; g1 := split_part(g, ' ', 1);
  if g1 <> '' and (c1 = g1 or (length(c1) >= 3 and left(g1, length(c1)) = c1) or (length(g1) >= 3 and left(c1, length(g1)) = g1)) then return true; end if;
  if sn <> '' and replace(c, ' ', '') = sn then return true; end if;
  if sn <> '' and g1 <> '' and array_length(ct, 1) >= 2 and ct[array_length(ct, 1)] = sn and left(ct[1], 1) = left(g1, 1) then return true; end if;
  return false;
end $$;
/** BCBP day-of-year → the date inside [today − 30, today + 3] (Bangkok), else null. */
create or replace function public.kr8_bcbp_date(p_julian int, p_today date default (now() at time zone 'Asia/Bangkok')::date) returns date language plpgsql immutable as $$
declare y int; d date;
begin
  if p_julian is null or p_julian < 1 or p_julian > 366 then return null; end if;
  foreach y in array array[extract(year from p_today)::int, extract(year from p_today)::int - 1, extract(year from p_today)::int + 1] loop
    d := make_date(y, 1, 1) + (p_julian - 1);
    if extract(year from d)::int = y and d between p_today - 30 and p_today + 3 then return d; end if;
  end loop;
  return null;
end $$;
/** The mandatory items of every leg (no booking reference, no seat). Empty when it is not a BCBP string. */
create or replace function public.kr8_bcbp_legs(p_raw text)
returns table (leg int, from_ap text, to_ap text, carrier text, flight text, julian int, surname text, given text)
language plpgsql immutable as $$
declare s text := replace(replace(coalesce(p_raw, ''), E'\r', ''), E'\n', ''); n int; nm text; at int := 24; m text; sz int; i int;
begin
  if length(s) < 60 or substr(s, 1, 1) <> 'M' or substr(s, 2, 1) !~ '^[1-4]$' then return; end if;
  n := substr(s, 2, 1)::int; nm := btrim(substr(s, 3, 20));
  surname := btrim(split_part(nm, '/', 1)); given := btrim(case when position('/' in nm) > 0 then substr(nm, position('/' in nm) + 1) else '' end);
  for i in 1..n loop
    m := substr(s, at, 35);
    exit when length(m) < 35;
    from_ap := substr(m, 8, 3); to_ap := substr(m, 11, 3); carrier := btrim(substr(m, 14, 3)); flight := btrim(substr(m, 17, 5));
    exit when from_ap !~ '^[A-Z]{3}$' or to_ap !~ '^[A-Z]{3}$' or substr(m, 22, 3) !~ '^[0-9]{3}$';
    julian := substr(m, 22, 3)::int; leg := i;
    return next;
    begin sz := ('x' || lpad(substr(s, at + 35, 2), 8, '0'))::bit(32)::int; exception when others then exit; end;
    at := at + 37 + sz;
  end loop;
end $$;
revoke all on function public.kr8_bcbp_legs(text) from public, anon;

-- ───────────── 4. member: boarding pass ─────────────
create or replace function public.kr8_traveller_bcbp(p_raw text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare uid uuid := auth.uid(); mm public.kr8_members; l record; hit_ap text := null; d date := null; dd date; h text; why text := null; okname boolean := false; rid uuid;
begin
  if uid is null then raise exception 'KR8_SIGN_IN'; end if;
  select * into mm from public.kr8_members where user_id = uid;
  if mm.user_id is null then raise exception 'KR8_NO_CARD'; end if;
  if mm.who = 'traveller' then return public.kr8_my_traveller(); end if;
  if public.kr8_minor_held(uid) then raise exception 'KR8_HELD'; end if;
  if (select count(*) from public.kr8_traveller_requests t where t.user_id = uid and t.created_at > now() - interval '24 hours') >= 6 then raise exception 'KR8_SLOW_DOWN'; end if;
  if p_raw is null or length(p_raw) > 1200 then raise exception 'KR8_BAD_TEXT'; end if;
  h := encode(sha256(convert_to('kr8-bcbp-v1|' || upper(btrim(p_raw)), 'UTF8')), 'hex');
  for l in select * from public.kr8_bcbp_legs(p_raw) loop
    if hit_ap is null and public.kr8_thai_airport(l.to_ap) then dd := public.kr8_bcbp_date(l.julian); if dd is not null then hit_ap := l.to_ap; d := dd; end if; end if;
    okname := okname or public.kr8_trav_name_ok(mm.first_name, l.surname, l.given);
  end loop;
  if not exists (select 1 from public.kr8_bcbp_legs(p_raw)) then why := 'unreadable';
  elsif not exists (select 1 from public.kr8_bcbp_legs(p_raw) x where public.kr8_thai_airport(x.to_ap)) then why := 'not_thailand';
  elsif hit_ap is null then why := 'old_flight';
  elsif not okname then why := 'name';
  elsif exists (select 1 from public.kr8_traveller_requests t where t.proof_hash = h and t.status in ('pending', 'approved') and t.user_id <> uid) then why := 'used';
  end if;
  insert into public.kr8_traveller_requests (user_id, kind, status, reason_code, auto, decided_at, trip_airport, trip_date, proof_hash, expires_at)
  values (uid, 'bcbp', case when why is null then 'approved' else 'refused' end, why, true, now(),
          hit_ap, d, case when why is null then h end,
          case when why is null then ((d + 31)::timestamp at time zone 'Asia/Bangkok') end)
  returning id into rid;
  if why is null then
    update public.kr8_traveller_requests set status = 'replaced', decided_at = now() where user_id = uid and status = 'pending' and id <> rid;
    update public.kr8_members set who = 'traveller', updated_at = now() where user_id = uid;   -- the guard sees the approved row
  end if;
  return public.kr8_my_traveller();
end $$;

-- ───────────── 5. member: TDAC screenshot ─────────────
create or replace function public.kr8_traveller_tdac(p_path text, p_depart date, p_qr text default null)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare uid uuid := auth.uid(); mm public.kr8_members; today date := (now() at time zone 'Asia/Bangkok')::date; prev public.kr8_traveller_requests;
        qn text; qd date; auto_ok boolean := false; h text;
begin
  if uid is null then raise exception 'KR8_SIGN_IN'; end if;
  select * into mm from public.kr8_members where user_id = uid;
  if mm.user_id is null then raise exception 'KR8_NO_CARD'; end if;
  if mm.who = 'traveller' then return public.kr8_my_traveller(); end if;
  if public.kr8_minor_held(uid) then raise exception 'KR8_HELD'; end if;
  if p_path is null or p_path !~ ('^' || uid::text || '/[0-9a-f-]{36}\.jpg$') then raise exception 'KR8_BAD_FILE'; end if;
  if to_regclass('storage.objects') is not null and not exists (select 1 from storage.objects o where o.bucket_id = 'kr8-passport' and o.name = p_path) then
    raise exception 'KR8_BAD_FILE';
  end if;
  if p_depart is null or p_depart < today or p_depart > today + 180 then raise exception 'KR8_DEPARTED'; end if;
  if (select count(*) from public.kr8_traveller_requests t where t.user_id = uid and t.created_at > now() - interval '24 hours') >= 6 then raise exception 'KR8_SLOW_DOWN'; end if;
  -- a TDAC QR with clearly labelled fields (same rule as parseTdacQr in the app)
  if p_qr is not null and length(p_qr) <= 1200 and p_qr ~* '(TDAC|ARRIVAL\s*CARD|tdac\.immigration\.go\.th)' then
    qn := btrim((regexp_match(p_qr, '(?:NAME|FULL\s*NAME)\s*[:=]\s*([A-Za-z ,.''/-]{2,60}?)(?=\s+(?:DEPART|DATE|TDAC|NATIONALITY|PASSPORT|ARRIV|FLIGHT|GENDER|BIRTH)|\s*[\n;|]|\s*$)', 'i'))[1]);
    begin
      qd := coalesce(to_date((regexp_match(p_qr, '(?:DEPART(?:URE)?(?:\s*DATE)?|DATE\s*OF\s*DEPARTURE)\s*[:=]\s*(\d{4}-\d{2}-\d{2})', 'i'))[1], 'YYYY-MM-DD'),
                     to_date((regexp_match(p_qr, '(?:DEPART(?:URE)?(?:\s*DATE)?|DATE\s*OF\s*DEPARTURE)\s*[:=]\s*(\d{2}/\d{2}/\d{4})', 'i'))[1], 'DD/MM/YYYY'));
    exception when others then qd := null; end;
    h := encode(sha256(convert_to('kr8-tdac-v1|' || upper(btrim(p_qr)), 'UTF8')), 'hex');
    auto_ok := qn is not null and qd is not null and qd >= today and qd <= today + 180
               and public.kr8_trav_name_ok(mm.first_name, split_part(qn, ' ', array_length(string_to_array(btrim(qn), ' '), 1)), qn)
               and not exists (select 1 from public.kr8_traveller_requests t where t.proof_hash = h and t.status in ('pending', 'approved') and t.user_id <> uid);
  end if;
  for prev in select * from public.kr8_traveller_requests t where t.user_id = uid and t.status = 'pending' for update loop
    if prev.passport_path is not null then
      insert into public.kr8_storage_trash (bucket, name, user_id) values ('kr8-passport', prev.passport_path, uid) on conflict (bucket, name) do nothing;
    end if;
    update public.kr8_traveller_requests set status = 'replaced', decided_at = now(), passport_path = null, file_deleted_at = now() where id = prev.id;
  end loop;
  insert into public.kr8_traveller_requests (user_id, kind, passport_path, depart_on, status, auto, decided_at, proof_hash, expires_at)
  values (uid, 'tdac', p_path, coalesce(case when auto_ok then qd end, p_depart), case when auto_ok then 'approved' else 'pending' end, auto_ok,
          case when auto_ok then now() end, case when auto_ok then h end,
          case when auto_ok then ((qd + 1)::timestamp at time zone 'Asia/Bangkok') end);
  if auto_ok then update public.kr8_members set who = 'traveller', updated_at = now() where user_id = uid; end if;
  perform public.kr8_passport_cleanup_kick();
  return public.kr8_my_traveller();
end $$;

-- ───────────── 6. member state (same shape as 0138 + kind, dates, until) ─────────────
create or replace function public.kr8_my_traveller()
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare uid uuid := auth.uid(); w text; r public.kr8_traveller_requests; u timestamptz;
begin
  if uid is null then raise exception 'KR8_SIGN_IN'; end if;
  select m.who into w from public.kr8_members m where m.user_id = uid;
  select * into r from public.kr8_traveller_requests t where t.user_id = uid and t.status <> 'replaced' order by t.created_at desc limit 1;
  select max(t.expires_at) into u from public.kr8_traveller_requests t where t.user_id = uid and t.status = 'approved';
  return jsonb_build_object('who', coalesce(w, 'local'), 'until', u,
    'request', case when r.id is null then null else jsonb_build_object('id', r.id, 'status', r.status, 'reason_code', r.reason_code,
      'reason_note', case when r.reason_code = 'other' then r.reason_note else null end, 'at', r.created_at, 'decided_at', r.decided_at,
      'kind', r.kind, 'depart_on', r.depart_on, 'expires_at', r.expires_at, 'trip_airport', r.trip_airport, 'trip_date', r.trip_date) end);
end $$;

-- ───────────── 7. admin: TDAC cases (screenshot beside the card photo) ─────────────
create or replace function public.kr8_admin_traveller_requests2(p_status text default 'pending')
returns table (id uuid, user_id uuid, member_no int, first_name text, photo text, who text, verified boolean, kind text, passport_path text,
               depart_on date, trip_airport text, trip_date date, auto boolean, status text, reason_code text, reason_note text,
               created_at timestamptz, decided_at timestamptz, expires_at timestamptz, file_deleted_at timestamptz)
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if not public.kr8_is_admin() then raise exception 'KR8_ADMIN_ONLY'; end if;
  return query
    select r.id, r.user_id, m.member_no::int, m.first_name, m.photo, m.who, coalesce(m.verified, false), r.kind, r.passport_path,
           r.depart_on, r.trip_airport, r.trip_date, r.auto, r.status, r.reason_code, r.reason_note, r.created_at, r.decided_at, r.expires_at, r.file_deleted_at
      from public.kr8_traveller_requests r left join public.kr8_members m on m.user_id = r.user_id
     where (p_status is null or p_status = 'all' or r.status = p_status)
     order by r.created_at limit 200;
end $$;
/** Approve a TDAC (tag until the departure date the team confirms) or refuse with a reason. Passport-kind rows go through 0138's decide. */
create or replace function public.kr8_admin_traveller_decide2(p_id uuid, p_approve boolean, p_reason_code text default null, p_note text default null, p_depart date default null)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare r public.kr8_traveller_requests; code text := nullif(btrim(coalesce(p_reason_code, '')), ''); note text := nullif(btrim(coalesce(p_note, '')), '');
        dep date; today date := (now() at time zone 'Asia/Bangkok')::date;
begin
  if not public.kr8_is_admin() then raise exception 'KR8_ADMIN_ONLY'; end if;
  if p_approve is null then raise exception 'KR8_BAD_DECISION'; end if;
  select * into r from public.kr8_traveller_requests where id = p_id for update;
  if r.id is null then raise exception 'KR8_NO_REQUEST'; end if;
  if r.kind = 'passport' then return public.kr8_admin_traveller_decide(p_id, p_approve, p_reason_code, p_note); end if;
  if r.status <> 'pending' then raise exception 'KR8_ALREADY_DECIDED'; end if;
  dep := coalesce(p_depart, r.depart_on);
  if p_approve and (dep is null or dep < today) then raise exception 'KR8_DEPARTED'; end if;
  if not p_approve then
    if code is null or code not in ('unclear', 'not_tdac', 'name', 'departed', 'thai', 'other') then raise exception 'KR8_NEED_REASON'; end if;
    if code = 'other' and note is null then raise exception 'KR8_NEED_REASON'; end if;
    if note is not null and length(note) > 200 then raise exception 'KR8_BAD_TEXT'; end if;
  end if;
  if r.passport_path is not null then
    insert into public.kr8_storage_trash (bucket, name, user_id) values ('kr8-passport', r.passport_path, r.user_id) on conflict (bucket, name) do nothing;
  end if;
  update public.kr8_traveller_requests
     set status = case when p_approve then 'approved' else 'refused' end, decided_at = now(), decided_by = auth.uid(),
         reason_code = case when p_approve then null else code end, reason_note = case when p_approve then null else note end,
         depart_on = dep, expires_at = case when p_approve then ((dep + 1)::timestamp at time zone 'Asia/Bangkok') end,
         passport_path = null, file_deleted_at = case when r.passport_path is not null then now() else file_deleted_at end
   where id = r.id;
  if p_approve then
    perform set_config('kr8.traveller_set', '1', true);
    update public.kr8_members set who = 'traveller', updated_at = now() where user_id = r.user_id;
    perform set_config('kr8.traveller_set', '', true);
  end if;
  begin
    perform public.kr8_push_queue('admin', r.user_id, false,
      case when p_approve then 'You’re a verified traveller ✈' else 'Your traveller check' end,
      case when p_approve then 'Your likes and saves on Kring now count double.' else 'We couldn’t approve it this time. Open Kring to see why.' end,
      '/app/?tab=me&open=traveller', r.id, true);
  exception when others then null;
  end;
  perform public.kr8_passport_cleanup_kick();
  return jsonb_build_object('ok', true, 'id', r.id, 'user_id', r.user_id, 'status', case when p_approve then 'approved' else 'refused' end, 'depart_on', dep);
end $$;

-- ───────────── 8. the tag ends by itself ─────────────
create or replace function public.kr8_traveller_expire()
returns integer language plpgsql security definer set search_path = public, pg_temp as $$
declare n int := 0; x record;
begin
  for x in select r.id, r.user_id from public.kr8_traveller_requests r
            where r.status = 'approved' and r.expires_at is not null and r.expires_at <= now() for update loop
    update public.kr8_traveller_requests set status = 'ended', ended_at = now() where id = x.id;
    if not exists (select 1 from public.kr8_traveller_requests r2 where r2.user_id = x.user_id and r2.status = 'approved'
                    and (r2.expires_at is null or r2.expires_at > now())) then
      update public.kr8_members set who = 'local', updated_at = now() where user_id = x.user_id and who = 'traveller';
      n := n + 1;
    end if;
  end loop;
  return n;
end $$;
revoke all on function public.kr8_traveller_expire() from public, anon, authenticated;
do $$ begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule(jobid) from cron.job where jobname = 'kr8_traveller_expire';
    perform cron.schedule('kr8_traveller_expire', '5 17 * * *', 'select public.kr8_traveller_expire()');
  end if;
end $$;

-- ───────────── 9. first hello target (onboarding v2) ─────────────
/** Who a brand-new member says hi to first: the member whose link (k<no> / host-<no> / campaign) brought them in, when that member
 *  is face-verified, visible, not held, not blocked either way, and they have no chat yet. Null otherwise. */
create or replace function public.kr8_first_hello_target()
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare uid uuid := auth.uid(); inv uuid; m public.kr8_members;
begin
  if uid is null then raise exception 'KR8_SIGN_IN'; end if;
  inv := public.kr8_duo_inviter_of(uid);
  if inv is null or inv = uid then return null; end if;
  select * into m from public.kr8_members where user_id = inv;
  if m.user_id is null or not coalesce(m.verified, false) or coalesce(m.ghost, false) or public.kr8_minor_held(inv) or public.kr8_is_blocked(uid, inv) then return null; end if;
  if exists (select 1 from public.kr8_threads t where t.user_a = least(uid, inv) and t.user_b = greatest(uid, inv)) then return null; end if;
  return jsonb_build_object('id', m.user_id, 'name', m.first_name, 'photo', m.photo);
end $$;

-- ───────────── 10. grants; the passport photo request is retired ─────────────
revoke execute on function public.kr8_traveller_bcbp(text), public.kr8_traveller_tdac(text, date, text), public.kr8_first_hello_target(),
  public.kr8_admin_traveller_requests2(text), public.kr8_admin_traveller_decide2(uuid, boolean, text, text, date) from public, anon;
grant execute on function public.kr8_traveller_bcbp(text), public.kr8_traveller_tdac(text, date, text), public.kr8_first_hello_target(),
  public.kr8_admin_traveller_requests2(text), public.kr8_admin_traveller_decide2(uuid, boolean, text, text, date) to authenticated;
revoke execute on function public.kr8_request_traveller(text) from authenticated;   -- new app builds never call it; pending passport cases stay decidable

commit;
