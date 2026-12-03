-- m295 (3 Dec 2026): Deals tab traveller tools. FILE ONLY, NOT APPLIED. Apply after the founder says go.
--  1. "This week in Bangkok": who from Kring is going (kr8_event_going). Only first names of members who set promo_ok are shown; others count as a number.
--  2. "Is this price fair?": a traveller posts a quote (taxi / tuk-tuk / tailor / other, optional photo path in kr8-reels-style private storage); Bangkok locals vote fair / too high.
--  3. Scam radar: members report a scam with a place; locals confirm; reports fade after 48 hours (the RPC only returns rows younger than 48 h).
-- Security: every SECURITY DEFINER function revokes PUBLIC/anon, checks auth.uid(), bounds inputs, uses IS DISTINCT FROM. Rate limits stop flooding.
begin;

-- no phone numbers, links or handles in free text (Thai and full-width digits folded first)
create or replace function public.kr8_m295_clean(p text)
 returns boolean language sql immutable set search_path to 'public', 'pg_temp'
as $function$
  select not (translate(coalesce(p, ''), '๐๑๒๓๔๕๖๗๘๙０１２３４５６７８９', '01234567890123456789') ~* '(\d[\d\s.\-]{7,}|https?://|www\.|line\s*id|@[a-z0-9_.]{3,})');
$function$;
revoke execute on function public.kr8_m295_clean(text) from public, anon;

-- 1. who's going
create table if not exists public.kr8_event_going (
  event_id text not null check (char_length(event_id) between 2 and 40),
  user_id uuid not null,
  created_at timestamptz not null default now(),
  primary key (event_id, user_id)
);
alter table public.kr8_event_going enable row level security;
revoke all on public.kr8_event_going from public, anon, authenticated;

create or replace function public.kr8_event_going_set(p_event text, p_on boolean)
 returns void language plpgsql security definer set search_path to 'public', 'pg_temp'
as $function$
begin
  if auth.uid() is null then raise exception 'unauthenticated'; end if;
  if p_event is null or p_event !~ '^[a-z0-9-]{2,40}$' then raise exception 'KR8_BAD_EVENT'; end if;
  if coalesce(p_on, false) then
    if (select count(*) from public.kr8_event_going where user_id = auth.uid()) >= 30 then raise exception 'KR8_TOO_MANY'; end if;
    insert into public.kr8_event_going (event_id, user_id) values (p_event, auth.uid()) on conflict do nothing;
  else
    delete from public.kr8_event_going where event_id = p_event and user_id is not distinct from auth.uid();
  end if;
end $function$;
revoke execute on function public.kr8_event_going_set(text, boolean) from public, anon;
grant execute on function public.kr8_event_going_set(text, boolean) to authenticated;

create or replace function public.kr8_event_going_list(p_ids text[])
 returns jsonb language plpgsql stable security definer set search_path to 'public', 'pg_temp'
as $function$
declare r jsonb;
begin
  if auth.uid() is null then raise exception 'unauthenticated'; end if;
  if p_ids is null or cardinality(p_ids) > 20 then raise exception 'KR8_BAD_IDS'; end if;
  select coalesce(jsonb_agg(jsonb_build_object('event_id', e, 'n', n, 'names', names, 'me', me)), '[]'::jsonb) into r from (
    select g.event_id as e, count(*)::int as n,
           coalesce((array_agg(left(m.first_name, 1) order by g.created_at) filter (where coalesce(m.promo_ok, false) and m.first_name is not null))[1:3], '{}') as names,
           bool_or(g.user_id = auth.uid()) as me
      from public.kr8_event_going g join public.kr8_members m on m.user_id = g.user_id
     where g.event_id = any(p_ids) and not public.kr8_minor_held(g.user_id)
     group by g.event_id
  ) x;
  return r;
end $function$;
revoke execute on function public.kr8_event_going_list(text[]) from public, anon;
grant execute on function public.kr8_event_going_list(text[]) to authenticated;

-- 2. price checks
create table if not exists public.kr8_price_checks (
  id uuid primary key default gen_random_uuid(),
  author uuid not null,
  kind text not null check (kind in ('taxi','tuktuk','tailor','other')),
  what text not null check (char_length(what) between 3 and 120),
  thb integer not null check (thb between 1 and 500000),
  photo_path text check (photo_path is null or char_length(photo_path) <= 200),
  created_at timestamptz not null default now()
);
create table if not exists public.kr8_price_votes (
  check_id uuid not null references public.kr8_price_checks(id) on delete cascade,
  voter uuid not null,
  fair boolean not null,
  created_at timestamptz not null default now(),
  primary key (check_id, voter)
);
alter table public.kr8_price_checks enable row level security;
alter table public.kr8_price_votes enable row level security;
revoke all on public.kr8_price_checks, public.kr8_price_votes from public, anon, authenticated;

create or replace function public.kr8_price_check_ask(p_kind text, p_what text, p_thb integer, p_photo text default null)
 returns uuid language plpgsql security definer set search_path to 'public', 'pg_temp'
as $function$
declare v uuid;
begin
  if auth.uid() is null then raise exception 'unauthenticated'; end if;
  if p_kind not in ('taxi','tuktuk','tailor','other') then raise exception 'KR8_BAD_KIND'; end if;
  if p_what is null or char_length(btrim(p_what)) not between 3 and 120 then raise exception 'KR8_BAD_WHAT'; end if;
  if p_thb is null or p_thb not between 1 and 500000 then raise exception 'KR8_BAD_THB'; end if;
  if p_photo is not null and (char_length(p_photo) > 200 or p_photo !~ ('^' || auth.uid()::text || '/')) then raise exception 'KR8_BAD_PHOTO'; end if;
  if not public.kr8_m295_clean(p_what) then raise exception 'KR8_NO_CONTACTS'; end if;
  if (select count(*) from public.kr8_price_checks where author = auth.uid() and created_at > now() - interval '1 day') >= 10 then raise exception 'KR8_SLOW_DOWN'; end if;
  insert into public.kr8_price_checks (author, kind, what, thb, photo_path) values (auth.uid(), p_kind, btrim(p_what), p_thb, p_photo) returning id into v;
  return v;
end $function$;
revoke execute on function public.kr8_price_check_ask(text, text, integer, text) from public, anon;
grant execute on function public.kr8_price_check_ask(text, text, integer, text) to authenticated;

create or replace function public.kr8_price_vote(p_id uuid, p_fair boolean)
 returns void language plpgsql security definer set search_path to 'public', 'pg_temp'
as $function$
begin
  if auth.uid() is null then raise exception 'unauthenticated'; end if;
  if p_id is null or p_fair is null then raise exception 'KR8_BAD_VOTE'; end if;
  if not exists (select 1 from public.kr8_members m where m.user_id = auth.uid() and m.who = 'local') then raise exception 'KR8_LOCALS_ONLY'; end if;
  if exists (select 1 from public.kr8_price_checks c where c.id = p_id and c.author is not distinct from auth.uid()) then raise exception 'KR8_OWN_CHECK'; end if;
  insert into public.kr8_price_votes (check_id, voter, fair) values (p_id, auth.uid(), p_fair)
  on conflict (check_id, voter) do update set fair = excluded.fair, created_at = now();
end $function$;
revoke execute on function public.kr8_price_vote(uuid, boolean) from public, anon;
grant execute on function public.kr8_price_vote(uuid, boolean) to authenticated;

create or replace function public.kr8_price_checks_recent()
 returns jsonb language plpgsql stable security definer set search_path to 'public', 'pg_temp'
as $function$
declare r jsonb;
begin
  if auth.uid() is null then raise exception 'unauthenticated'; end if;
  select coalesce(jsonb_agg(to_jsonb(y) order by y.created_at desc), '[]'::jsonb) into r from (
    select c.id, c.kind, c.what, c.thb, c.created_at,
           count(v.*) filter (where v.fair)::int as fair, count(v.*) filter (where not v.fair)::int as high
      from public.kr8_price_checks c left join public.kr8_price_votes v on v.check_id = c.id
     where c.created_at > now() - interval '7 days'
     group by c.id order by c.created_at desc limit 12
  ) y;
  return r;
end $function$;
revoke execute on function public.kr8_price_checks_recent() from public, anon;
grant execute on function public.kr8_price_checks_recent() to authenticated;

-- 3. scam radar
create table if not exists public.kr8_scam_reports (
  id uuid primary key default gen_random_uuid(),
  author uuid not null,
  what text not null check (char_length(what) between 5 and 160),
  place text not null check (char_length(place) between 2 and 80),
  created_at timestamptz not null default now(),
  hidden boolean not null default false
);
create table if not exists public.kr8_scam_confirms (
  report_id uuid not null references public.kr8_scam_reports(id) on delete cascade,
  user_id uuid not null,
  created_at timestamptz not null default now(),
  primary key (report_id, user_id)
);
alter table public.kr8_scam_reports enable row level security;
alter table public.kr8_scam_confirms enable row level security;
revoke all on public.kr8_scam_reports, public.kr8_scam_confirms from public, anon, authenticated;

create or replace function public.kr8_scam_report(p_what text, p_place text)
 returns uuid language plpgsql security definer set search_path to 'public', 'pg_temp'
as $function$
declare v uuid;
begin
  if auth.uid() is null then raise exception 'unauthenticated'; end if;
  if p_what is null or char_length(btrim(p_what)) not between 5 and 160 then raise exception 'KR8_BAD_WHAT'; end if;
  if p_place is null or char_length(btrim(p_place)) not between 2 and 80 then raise exception 'KR8_BAD_PLACE'; end if;
  if not (public.kr8_m295_clean(p_what) and public.kr8_m295_clean(p_place)) then raise exception 'KR8_NO_CONTACTS'; end if;
  if (select count(*) from public.kr8_scam_reports where author = auth.uid() and created_at > now() - interval '1 day') >= 5 then raise exception 'KR8_SLOW_DOWN'; end if;
  insert into public.kr8_scam_reports (author, what, place) values (auth.uid(), btrim(p_what), btrim(p_place)) returning id into v;
  return v;
end $function$;
revoke execute on function public.kr8_scam_report(text, text) from public, anon;
grant execute on function public.kr8_scam_report(text, text) to authenticated;

create or replace function public.kr8_scam_confirm(p_id uuid)
 returns void language plpgsql security definer set search_path to 'public', 'pg_temp'
as $function$
begin
  if auth.uid() is null then raise exception 'unauthenticated'; end if;
  if not exists (select 1 from public.kr8_members m where m.user_id = auth.uid() and m.who = 'local') then raise exception 'KR8_LOCALS_ONLY'; end if;
  if not exists (select 1 from public.kr8_scam_reports r where r.id = p_id and r.author is distinct from auth.uid() and r.created_at > now() - interval '48 hours') then raise exception 'KR8_NOT_FOUND'; end if;
  insert into public.kr8_scam_confirms (report_id, user_id) values (p_id, auth.uid()) on conflict do nothing;
end $function$;
revoke execute on function public.kr8_scam_confirm(uuid) from public, anon;
grant execute on function public.kr8_scam_confirm(uuid) to authenticated;

-- live = younger than 48 h, not hidden by admin; the client fades each row by its age
create or replace function public.kr8_scam_reports_live()
 returns jsonb language plpgsql stable security definer set search_path to 'public', 'pg_temp'
as $function$
declare r jsonb;
begin
  if auth.uid() is null then raise exception 'unauthenticated'; end if;
  select coalesce(jsonb_agg(to_jsonb(y) order by y.created_at desc), '[]'::jsonb) into r from (
    select s.id, s.what, s.place, s.created_at, count(c.*)::int as confirms
      from public.kr8_scam_reports s left join public.kr8_scam_confirms c on c.report_id = s.id
     where s.created_at > now() - interval '48 hours' and not s.hidden
     group by s.id order by s.created_at desc limit 8
  ) y;
  return r;
end $function$;
revoke execute on function public.kr8_scam_reports_live() from public, anon;
grant execute on function public.kr8_scam_reports_live() to authenticated;
commit;
