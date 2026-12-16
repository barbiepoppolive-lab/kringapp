-- m291 (3 Dec): Duo streak. Applied in release2-4dec (founder 4 Dec 17:23 "Go extras").
-- release2 review: the ledger reason list keeps 'trip_booking' (m294, live) and a banned invitee/inviter never gets duo Rings (m299 rule). Replaces the old "inviter gets invite points" favour line.
-- A new member who joined through a personal link (k<no>, host-<no> or a campaign code) and their inviter share a 3-day streak.
-- A day counts when the INVITEE completes at least one existing daily task (kr8_rings_ledger reason 'task', ref_id '<bkk date>:<task>') on that Bangkok date.
-- 3 different Bangkok dates within 5 days of the first one. The invitee must have passed the face check. On day 3 both get duo_rings Rings.
begin;
alter table public.kr8_rings_ledger drop constraint if exists kr8_rings_ledger_reason_check;
alter table public.kr8_rings_ledger add constraint kr8_rings_ledger_reason_check check (reason = any (array['reel_place','likes_50','friend_join','friend_welcome','checkin','streak','react3','weekly_top','reel_removed','claim','invite','invite_welcome','task','ask_open','ask_award','daily_top','daily_climb','invite_post','twin_reveal','hello_reply','trip_booking','duo']));
insert into public.kr8_rings_config (key, value, note) values ('duo_rings', 10, 'confirmed by the founder 3 Dec: Rings each for a finished 3-day duo streak')
  on conflict (key) do nothing;
insert into public.kr8_rings_config (key, value, note) values ('duo_inviter_week_max', 10, 'a member who already got duo rewards for more than this many invitees this week gets no more (anti-farm)')
  on conflict (key) do nothing;

create table if not exists public.kr8_duo_streaks (
  invitee uuid primary key references auth.users(id) on delete cascade,      -- one duo per invitee
  inviter uuid not null references auth.users(id) on delete cascade,
  started_at timestamptz not null default now(),
  day1 date, day2 date, day3 date,                                             -- Bangkok dates; not null = that day is done
  rewarded_at timestamptz,
  blocked text,                                                                -- 'minor' | 'banned' | 'second_account' | 'lookalike' | 'inviter_cap'
  constraint kr8_duo_not_self check (invitee <> inviter)
);
create index if not exists kr8_duo_inviter_idx on public.kr8_duo_streaks (inviter, rewarded_at);
alter table public.kr8_duo_streaks enable row level security;
revoke all on public.kr8_duo_streaks from public, anon, authenticated;   -- read and written only through the functions below

-- who invited this member: k<no>, host-<no>, or a campaign code owned by a member
create or replace function public.kr8_duo_inviter_of(p_uid uuid) returns uuid
 language sql stable security definer set search_path to 'public', 'pg_temp'
as $$
  select coalesce(
    (select i.user_id from public.kr8_members i where i.member_no = (case when lower(m.ref_code) ~ '^k0*[0-9]{1,7}$' then substring(lower(m.ref_code) from 2)::int
                                                                        when lower(m.ref_code) ~ '^host-[0-9]{1,7}$' then substring(lower(m.ref_code) from 6)::int end)),
    (select r.user_id from public.kr8_ref_campaigns r where r.code = lower(m.ref_code)))
  from public.kr8_members m where m.user_id = p_uid and m.ref_code is not null
$$;
revoke execute on function public.kr8_duo_inviter_of(uuid) from public, anon, authenticated;

-- called by the invitee's app on open, and after a task claim: starts the duo (once), counts today, rewards on day 3
create or replace function public.kr8_duo_touch() returns jsonb
 language plpgsql security definer set search_path to 'public', 'pg_temp'
as $function$
declare uid uuid := auth.uid(); inv uuid; d date := public.kr8_bkk_day(); s public.kr8_duo_streaks; ver boolean; made timestamptz; n int; why text; rings int;
begin
  if uid is null then raise exception 'unauthenticated'; end if;
  select coalesce(verified, false), created_at into ver, made from public.kr8_members where user_id = uid;
  if not coalesce(ver, false) then return null; end if;                          -- the face check comes first
  select * into s from public.kr8_duo_streaks where invitee = uid;
  if not found then
    if made < now() - interval '48 hours' then return null; end if;              -- only people who just joined
    inv := public.kr8_duo_inviter_of(uid);
    if inv is null or inv is not distinct from uid then return null; end if;
    insert into public.kr8_duo_streaks (invitee, inviter) values (uid, inv) on conflict (invitee) do nothing;
    select * into s from public.kr8_duo_streaks where invitee = uid;
  end if;
  if s.rewarded_at is not null or s.blocked is not null then return public.kr8_duo_view(s); end if;
  -- a day counts only if the invitee finished a daily task that Bangkok date
  if exists (select 1 from public.kr8_rings_ledger l where l.member_id = uid and l.reason = 'task' and l.ref_id like d::text || ':%')
     and d not in (coalesce(s.day1, '1900-01-01'), coalesce(s.day2, '1900-01-01'), coalesce(s.day3, '1900-01-01'))
     and d <= (coalesce(s.day1, d) + 4) then
    update public.kr8_duo_streaks set day1 = coalesce(day1, d), day2 = case when day1 is not null and day2 is null then d else day2 end,
           day3 = case when day2 is not null and day3 is null then d else day3 end where invitee = uid returning * into s;
  end if;
  if s.day1 is not null and d > s.day1 + 4 and s.day3 is null then return public.kr8_duo_view(s); end if;   -- window over, no reward
  if s.day3 is not null and s.rewarded_at is null then
    -- anti-farm
    if public.kr8_minor_held(uid) or public.kr8_minor_held(s.inviter) then why := 'minor';
    elsif exists (select 1 from public.kr8_prize_bans b where b.user_id in (uid, s.inviter) and b.scope = 'all') then why := 'banned';
    elsif exists (select 1 from public.kr8_face_lookalikes x where (x.a = uid and x.b = s.inviter) or (x.b = uid and x.a = s.inviter)) then why := 'lookalike';
    elsif exists (select 1 from public.kr8_protect_flags f where f.user_id = uid and f.dismissed_at is null and f.flag_key = 'shared_signals' and f.severity <> 'grey') then why := 'second_account';
    else
      select count(*) into n from public.kr8_duo_streaks x where x.inviter = s.inviter and x.rewarded_at >= date_trunc('week', now() at time zone 'Asia/Bangkok');
      if n >= public.kr8_rcfg('duo_inviter_week_max', 10) then why := 'inviter_cap'; end if;
    end if;
    if why is not null then
      update public.kr8_duo_streaks set blocked = why where invitee = uid returning * into s;
    else
      rings := public.kr8_rcfg('duo_rings', 10);   -- confirmed by the founder 3 Dec
      insert into public.kr8_rings_ledger (member_id, delta, reason, ref_id) values (uid, rings, 'duo', uid::text), (s.inviter, rings, 'duo', uid::text)
        on conflict (member_id, reason, ref_id) do nothing;
      update public.kr8_duo_streaks set rewarded_at = now() where invitee = uid returning * into s;
    end if;
  end if;
  return public.kr8_duo_view(s);
end $function$;
revoke execute on function public.kr8_duo_touch() from public, anon;
grant execute on function public.kr8_duo_touch() to authenticated;

create or replace function public.kr8_duo_view(s public.kr8_duo_streaks) returns jsonb
 language sql stable security definer set search_path to 'public', 'pg_temp'
as $$
  select jsonb_build_object('invitee', s.invitee, 'inviter', s.inviter,
    'inviter_name', (select first_name from public.kr8_members where user_id = s.inviter),
    'inviter_photo', (select case when length(coalesce(photo, '')) between 1 and 150000 then photo end from public.kr8_members where user_id = s.inviter),
    'days', (s.day1 is not null)::int + (s.day2 is not null)::int + (s.day3 is not null)::int,
    'today_done', public.kr8_bkk_day() in (coalesce(s.day1, '1900-01-01'), coalesce(s.day2, '1900-01-01'), coalesce(s.day3, '1900-01-01')),
    'done', s.rewarded_at is not null, 'rings', public.kr8_rcfg('duo_rings', 10),
    'open', s.rewarded_at is null and s.blocked is null and s.day3 is null and public.kr8_bkk_day() <= s.started_at::date + 5)
$$;
revoke execute on function public.kr8_duo_view(public.kr8_duo_streaks) from public, anon, authenticated;

-- the invitee's own duo (for the card at the top of Feed / Me)
create or replace function public.kr8_duo_mine() returns jsonb
 language plpgsql security definer set search_path to 'public', 'pg_temp'
as $function$
declare s public.kr8_duo_streaks;
begin
  if auth.uid() is null then raise exception 'unauthenticated'; end if;
  select * into s from public.kr8_duo_streaks where invitee = auth.uid();
  if not found or s.blocked is not null then return null; end if;
  return public.kr8_duo_view(s);
end $function$;
revoke execute on function public.kr8_duo_mine() from public, anon;
grant execute on function public.kr8_duo_mine() to authenticated;

-- the inviter's notification rows ("<Name> is on day 2 of 3 with you"): in-app only, no pushes
create or replace function public.kr8_duo_as_inviter() returns jsonb
 language plpgsql security definer set search_path to 'public', 'pg_temp'
as $function$
begin
  if auth.uid() is null then raise exception 'unauthenticated'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('name', m.first_name, 'user_id', s.invitee, 'days', (s.day1 is not null)::int + (s.day2 is not null)::int + (s.day3 is not null)::int,
                                                       'done', s.rewarded_at is not null, 'at', coalesce(s.day3, s.day2, s.day1, s.started_at::date)) order by s.started_at desc)
                     from public.kr8_duo_streaks s join public.kr8_members m on m.user_id = s.invitee
                    where s.inviter = auth.uid() and s.blocked is null and s.started_at > now() - interval '8 days'), '[]'::jsonb);
end $function$;
revoke execute on function public.kr8_duo_as_inviter() from public, anon;
grant execute on function public.kr8_duo_as_inviter() to authenticated;
commit;
