-- m481 (25 Dec 2026): the "You + <name> · day 1 of 3" pill names the inviter only when a real friend's link was used.
-- A visitor with no link is quietly given a "host of the week" (host-19, stored by kr8_ref_normalize_trg as k19); a member's own
-- link is always k00019. For the first kind the app shows "First 3 days · day 1 of 3" with no name and no face.
-- Only what is shown changes: who gets the credit, the days and the Rings stay exactly as they were.
-- UNDO: m481_duo_real_friend_UNDO.sql
create or replace function public.kr8_duo_view(s kr8_duo_streaks)
 returns jsonb language sql stable security definer set search_path to 'public', 'pg_temp'
as $function$
  select jsonb_build_object('invitee', s.invitee, 'inviter', s.inviter,
    'inviter_name', (select first_name from public.kr8_members where user_id = s.inviter),
    'inviter_photo', (select case when length(coalesce(photo, '')) between 1 and 150000 then photo end from public.kr8_members where user_id = s.inviter),
    'days', (s.day1 is not null)::int + (s.day2 is not null)::int + (s.day3 is not null)::int,
    'today_done', public.kr8_bkk_day() in (coalesce(s.day1, '1900-01-01'), coalesce(s.day2, '1900-01-01'), coalesce(s.day3, '1900-01-01')),
    'done', s.rewarded_at is not null, 'rings', public.kr8_rcfg('duo_rings', 10),
    'open', s.rewarded_at is null and s.blocked is null and s.day3 is null and public.kr8_bkk_day() <= s.started_at::date + 5,
    'friend', coalesce((select m.ref_code !~* '^(host-[0-9]+|k[1-9][0-9]{0,3})$' from public.kr8_members m where m.user_id = s.invitee), true))
$function$;
