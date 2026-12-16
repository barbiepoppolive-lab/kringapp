begin;
drop function if exists public.kr8_trip_dates_clear();
drop function if exists public.kr8_trip_dates_get();
drop function if exists public.kr8_trip_dates_set(date, date);
drop table if exists public.kr8_trip_dates;
commit;
