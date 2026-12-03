-- m289 (3 Dec): Trip Kit trip dates, one row per member. FILE ONLY, NOT APPLIED. Apply after the founder says go.
begin;
create table if not exists public.kr8_trip_dates (
  user_id uuid primary key,
  arrive date not null,
  depart date not null,
  updated_at timestamptz not null default now(),
  constraint kr8_trip_dates_ok check (depart >= arrive and depart - arrive <= 120)
);
alter table public.kr8_trip_dates enable row level security;
drop policy if exists kr8_trip_dates_own on public.kr8_trip_dates;
create policy kr8_trip_dates_own on public.kr8_trip_dates for select to authenticated using (user_id = auth.uid());
revoke all on public.kr8_trip_dates from public, anon, authenticated;
grant select on public.kr8_trip_dates to authenticated;

create or replace function public.kr8_trip_dates_set(p_arrive date, p_depart date)
 returns jsonb language plpgsql security definer set search_path to 'public', 'pg_temp'
as $function$
begin
  if auth.uid() is null then raise exception 'unauthenticated'; end if;
  if p_arrive is null or p_depart is null or p_depart < p_arrive or p_depart - p_arrive > 120 then raise exception 'KR8_BAD_DATES'; end if;
  insert into public.kr8_trip_dates (user_id, arrive, depart) values (auth.uid(), p_arrive, p_depart)
  on conflict (user_id) do update set arrive = excluded.arrive, depart = excluded.depart, updated_at = now();
  return jsonb_build_object('arrive', p_arrive, 'depart', p_depart);
end $function$;
revoke execute on function public.kr8_trip_dates_set(date, date) from public, anon;
grant execute on function public.kr8_trip_dates_set(date, date) to authenticated;

create or replace function public.kr8_trip_dates_get()
 returns jsonb language plpgsql stable security definer set search_path to 'public', 'pg_temp'
as $function$
declare r jsonb;
begin
  if auth.uid() is null then raise exception 'unauthenticated'; end if;
  select jsonb_build_object('arrive', arrive, 'depart', depart) into r from public.kr8_trip_dates where user_id is not distinct from auth.uid();
  return r;   -- null when the member skipped
end $function$;
revoke execute on function public.kr8_trip_dates_get() from public, anon;
grant execute on function public.kr8_trip_dates_get() to authenticated;

create or replace function public.kr8_trip_dates_clear()
 returns void language plpgsql security definer set search_path to 'public', 'pg_temp'
as $function$
begin
  if auth.uid() is null then raise exception 'unauthenticated'; end if;
  delete from public.kr8_trip_dates where user_id is not distinct from auth.uid();
end $function$;
revoke execute on function public.kr8_trip_dates_clear() from public, anon;
grant execute on function public.kr8_trip_dates_clear() to authenticated;
commit;
