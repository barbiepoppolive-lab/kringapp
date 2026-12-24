-- UNDO m481: the duo view without the 'friend' mark (the app then names the inviter again)
create or replace function public.kr8_duo_view(s kr8_duo_streaks)
 returns jsonb language sql stable security definer set search_path to 'public', 'pg_temp'
as $function$
  select jsonb_build_object('invitee', s.invitee, 'inviter', s.inviter,
    'inviter_name', (select first_name from public.kr8_members where user_id = s.inviter),
    'inviter_photo', (select case when length(coalesce(photo, '')) between 1 and 150000 then photo end from public.kr8_members where user_id = s.inviter),
    'days', (s.day1 is not null)::int + (s.day2 is not null)::int + (s.day3 is not null)::int,
    'today_done', public.kr8_bkk_day() in (coalesce(s.day1, '1900-01-01'), coalesce(s.day2, '1900-01-01'), coalesce(s.day3, '1900-01-01')),
    'done', s.rewarded_at is not null, 'rings', public.kr8_rcfg('duo_rings', 10),
    'open', s.rewarded_at is null and s.blocked is null and s.day3 is null and public.kr8_bkk_day() <= s.started_at::date + 5)
$function$;
