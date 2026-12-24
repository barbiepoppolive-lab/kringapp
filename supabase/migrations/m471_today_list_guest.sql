-- m471 (23 Dec 2026, guest entry). NOT APPLIED. kr8_today_list_guest: the day's Today picks for signed-out guests.
--   Picks only: never a plan, a member name or a face (the member function kr8_today_list is unchanged and stays members only).
--   Same choice of picks as the member function: nearest area first, at most 2 from one area while other areas have picks, 3 in all.
--   The live kr8_today_list / kr8_today_picks / kr8_today_area SQL is not in this repo: compare the picks query below with the live member
--   function before applying (any extra row filter, the day and sort column names, how the times are formatted).
--   UNDO: m471_today_list_guest_UNDO.sql
begin;
create function public.kr8_today_list_guest(p_area text default null)
 returns jsonb
 language plpgsql
 stable security definer
 set search_path to 'public', 'pg_temp'
as $function$
declare
  today date := (now() at time zone 'Asia/Bangkok')::date;
  a text; nb text[]; picks jsonb;
begin
  if p_area is not null and length(p_area) > 40 then raise exception 'KR8_BAD_AREA'; end if;
  a := coalesce(public.kr8_today_area(p_area), 'siam');
  nb := case a
    when 'siam' then array['siam', 'riverside', 'sukhumvit', 'chinatown']
    when 'riverside' then array['riverside', 'chinatown', 'siam', 'sukhumvit']
    when 'chinatown' then array['chinatown', 'riverside', 'siam', 'sukhumvit']
    else array['sukhumvit', 'siam', 'riverside', 'chinatown'] end;
  select coalesce(jsonb_agg(jsonb_build_object(
      'id', q.id, 'area', q.area, 'title_th', q.title_th, 'title_en', q.title_en, 'venue_th', q.venue_th, 'venue_en', q.venue_en,
      'lat', q.lat, 'lng', q.lng, 'maps_url', q.maps_url, 'start_time', q.start_time, 'end_time', q.end_time,
      'time_th', q.time_th, 'time_en', q.time_en, 'price_th', q.price_th, 'price_en', q.price_en,
      'tip_by', q.tip_by, 'tip_th', q.tip_th, 'tip_en', q.tip_en, 'photo_path', q.photo_path)
      order by (q.rn > 2), array_position(nb, q.area), q.sort), '[]'::jsonb)
    into picks
    from (
      select x.* from (
        select p.*, row_number() over (partition by p.area order by p.sort) as rn
          from public.kr8_today_picks p where p.day = today
      ) x
      order by (x.rn > 2), array_position(nb, x.area), x.sort
      limit 3
    ) q;
  return jsonb_build_object('day', today, 'area', a, 'picks', picks, 'plans', jsonb_build_object('n', 0, 'faces', '[]'::jsonb));
end $function$;
revoke all on function public.kr8_today_list_guest(text) from public;
grant execute on function public.kr8_today_list_guest(text) to anon, authenticated;
commit;
