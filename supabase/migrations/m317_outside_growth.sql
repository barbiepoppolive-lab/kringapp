-- m317 (round 9, 6 Dec 2026): outside growth. NOT APPLIED. Needs m314 and m315 applied first. Undo: m317_outside_growth_UNDO.sql.
-- Every number is a kr8_rings_config key (change values without a rebuild):
--   rv4_on 1                     master switch for this file's Rings (0 = nothing below pays; the views are still recorded)
--   rv4_from 1796576400          Mon 7 Dec 2026 00:00 Bangkok: only views / invites from here count
--   rv4_reach1 3                 "1 view from outside Kring today": Rings for the member's first real outside view that Bangkok day
--   rv4_reach5 5                 "5 views from outside today": bonus once a day when the member reaches rv4_reach5_n real outside views
--   rv4_reach5_n 5               the view count for the second reach quest
--   rv4_outside_day_cap 0        daily cap for ALL outside Rings per member (visitor hearts + reach quests); 0 = NO cap (founder, 6 Dec).
--                                While rv4_on = 1 this replaces m315's v2_opens_day_cap (10) for visitor hearts, so there is no cap at 0.
--   rv4_outside_spike 40         spike flag (no cap, no member warning): accepted outside views + hearts in one Bangkok day above
--                                max(this, 3 x the member's own 7-day daily average) still pay, but write a kr8_reach_spikes row and a
--                                'reach_spike' line in the protect robot's log (who, count, top networks and devices)
--   rv4_range_day_cap 3          at most this many counted views per member per day from one /24 network (one café wifi = 3 views)
--   rv4_reach_top1/2/3 10/6/3    "Reach of the day": top 3 by real outside views that Bangkok day, paid at 23:59 Bangkok
--   rv4_friends3_n 3             invited friends who pass the face check in one week for the weekly bonus
--   rv4_friends3_bonus 30        the weekly "3 friends in" bonus (once a week)
-- Existing keys changed (UNDO restores): rv_daily_set 5 → 3, rv_post_photo 3 → 2, rv_race_visitor_pts 1 → 2 (outside hearts count double
-- in the daily race; the per-post cap stays). Reel stays 5; streak, luck, answer backs, invites (+20 / +10 after the face check) unchanged.
--
-- A "real outside view" = a link_visits row with the member's ref (k + member_no), not test traffic, not a phone that reported being
-- signed in, country TH when Cloudflare says (opens_th_only), a device id (the site's kr_vid) never seen signed in as anyone (the app now
-- reports its kr_vid through kr8_vid_me), once per device per member per Bangkok day, burst guard opens_range_burst (3 per /24 in 10 min)
-- and rv4_range_day_cap per /24 per day. Every view is kept in kr8_reach_views with counted + reason (admin can see who and why).
-- A device whose view counted for a member today gives no visitor-heart Ring to that member the same day (no double count).
begin;

insert into public.kr8_rings_config (key, value, note) values
  ('rv4_on', 1, 'm317: 1 = reach quests, reach of the day and the 3-friends bonus pay Rings'),
  ('rv4_from', 1796576400, 'm317: Mon 7 Dec 2026 00:00 Bangkok'),
  ('rv4_reach1', 3, 'm317: Rings for the first real outside view of the day'),
  ('rv4_reach5', 5, 'm317: bonus Rings at rv4_reach5_n real outside views in a day'),
  ('rv4_reach5_n', 5, 'm317: views needed for the second reach quest'),
  ('rv4_outside_day_cap', 0, 'm317: daily cap for all outside Rings (visitor hearts + reach quests) per member; 0 = no cap (founder 6 Dec)'),
  ('rv4_outside_spike', 40, 'm317: spike flag for the protect robot: outside views + hearts in a day above max(this, 3 x own 7-day average); still paid'),
  ('rv4_range_day_cap', 3, 'm317: counted views per member per day from one /24 network'),
  ('rv4_reach_top1', 10, 'm317: reach of the day #1'),
  ('rv4_reach_top2', 6, 'm317: reach of the day #2'),
  ('rv4_reach_top3', 3, 'm317: reach of the day #3'),
  ('rv4_friends3_n', 3, 'm317: invited friends through the face check in one week'),
  ('rv4_friends3_bonus', 30, 'm317: the weekly 3-friends-in bonus')
on conflict (key) do nothing;
-- remember the old values for the UNDO
create table if not exists public.kr8_m317_undo (key text primary key, value int);
insert into public.kr8_m317_undo (key, value) select key, value from public.kr8_rings_config where key in ('rv_daily_set', 'rv_post_photo', 'rv_race_visitor_pts')
on conflict (key) do nothing;
insert into public.kr8_rings_config (key, value, note) values
  ('rv_daily_set', 3, 'm317: Daily set (was 5)'), ('rv_post_photo', 2, 'm317: photo post (was 3)'), ('rv_race_visitor_pts', 2, 'm317: outside heart race points (was 1)')
on conflict (key) do update set value = excluded.value;

-- ledger reasons
alter table public.kr8_rings_ledger drop constraint if exists kr8_rings_ledger_reason_check;
alter table public.kr8_rings_ledger add constraint kr8_rings_ledger_reason_check check (reason = any (array['reel_place', 'likes_50', 'friend_join', 'friend_welcome', 'checkin', 'streak', 'react3', 'weekly_top', 'reel_removed', 'claim', 'invite', 'invite_welcome', 'task', 'ask_open', 'ask_award', 'daily_top', 'daily_climb', 'invite_post', 'twin_reveal', 'hello_reply', 'trip_booking', 'duo',
  'daily_set', 'luck', 'answer_back', 'q_answered', 'rv_streak', 'visitor_heart', 'reach_quest', 'reach_top', 'friends3']));

-- the site's visit id ↔ who signed in on that phone (members and visitors): a phone ever signed in is never an "outside" view
create table if not exists public.kr8_vid_users (vid text not null check (vid ~ '^[a-z0-9]{4,40}$'), user_id uuid not null references auth.users(id) on delete cascade,
  last_at timestamptz not null default now(), primary key (vid, user_id));
alter table public.kr8_vid_users enable row level security;
create or replace function public.kr8_vid_me(p_vid text) returns void
language plpgsql security definer set search_path to 'public', 'pg_temp' as $$
begin
  if auth.uid() is null or coalesce(p_vid, '') !~ '^[a-z0-9]{4,40}$' then return; end if;
  insert into public.kr8_vid_users (vid, user_id) values (p_vid, auth.uid()) on conflict (vid, user_id) do update set last_at = now();
end $$;
revoke all on function public.kr8_vid_me(text) from public, anon;
grant execute on function public.kr8_vid_me(text) to authenticated;

-- link visits keep the /24 (hashed) for the burst guard
alter table public.link_visits add column if not exists net_range text;
create or replace function pg_temp.m317_patch(p_sig text, p_old text, p_new text) returns void language plpgsql as $p$
declare d text := pg_get_functiondef(p_sig::regprocedure); n int;
begin
  if position(p_new in d) > 0 then return; end if;   -- already patched
  n := (length(d) - length(replace(d, p_old, ''))) / greatest(length(p_old), 1);
  if n <> 1 then raise exception 'm317 patch: fragment found % times in % (must be 1): %', n, p_sig, left(p_old, 120); end if;
  execute replace(d, p_old, p_new);
end $p$;
select pg_temp.m317_patch('link_visits_fill()',
  $p$  -- 0193/0194: test traffic is marked here;$p$,
  $p$  begin new.net_range := public.kr8_req_net() ->> 'range'; exception when others then new.net_range := null; end;   -- m317
  -- 0193/0194: test traffic is marked here;$p$);

-- every outside view of a member's link (one row per device per member per day)
create table if not exists public.kr8_reach_views (
  id bigserial primary key, member_id uuid not null references public.kr8_members(user_id) on delete cascade, day date not null,
  vid text, net_range text, country text, visit_id bigint, counted boolean not null default false, reason text, created_at timestamptz not null default now());
create unique index if not exists kr8_reach_views_dev on public.kr8_reach_views (member_id, day, vid);
create index if not exists kr8_reach_views_day on public.kr8_reach_views (day, counted);
alter table public.kr8_reach_views enable row level security;
comment on column public.kr8_reach_views.reason is 'm317: why the view did not count (null = counted): off, before_start, test, phone_signed_in, no_device, not_th, signed_in_device, burst, range_day, not_eligible';

-- outside Rings with the shared daily cap (visitor hearts + reach quests); returns the Rings paid
create or replace function public.kr8_rv4_pay_outside(p_member uuid, p_amount int, p_reason text, p_ref text) returns int
language plpgsql security definer set search_path to 'public', 'pg_temp' as $$
declare paid int; give int;
begin
  select coalesce(sum(l.delta), 0) into paid from public.kr8_rings_ledger l
   where l.member_id = p_member and l.reason in ('visitor_heart', 'reach_quest') and l.delta > 0
     and l.created_at >= (public.kr8_bkk_day()::timestamp at time zone 'Asia/Bangkok');
  give := case when public.kr8_rcfg('rv4_outside_day_cap', 0) > 0 then least(greatest(p_amount, 0), greatest(public.kr8_rcfg('rv4_outside_day_cap', 0) - paid, 0))
               else greatest(p_amount, 0) end;   -- 0 = no cap
  if give <= 0 then return 0; end if;
  insert into public.kr8_rings_ledger (member_id, delta, reason, ref_id) values (p_member, give, p_reason, p_ref) on conflict do nothing;
  return case when found then give else 0 end;
end $$;
revoke all on function public.kr8_rv4_pay_outside(uuid, int, text, text) from public, anon, authenticated;

-- spike flag (founder 6 Dec: no cap; still pay, but let the protect robot / admin see unusual days)
create table if not exists public.kr8_reach_spikes (member_id uuid not null references public.kr8_members(user_id) on delete cascade, day date not null,
  outside_n int not null, avg7 numeric not null, threshold numeric not null, views_n int not null, hearts_n int not null,
  top_networks jsonb, top_devices jsonb, created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  primary key (member_id, day));
alter table public.kr8_reach_spikes enable row level security;
create or replace function public.kr8_rv4_spike_check(p_member uuid, p_day date) returns void
language plpgsql security definer set search_path to 'public', 'pg_temp' as $$
declare v int; h int; a7 numeric; th numeric; nets jsonb; devs jsonb; mno int; first_time boolean;
begin
  select count(*) into v from public.kr8_reach_views r where r.member_id = p_member and r.day = p_day and r.counted;
  select count(*) into h from public.kr8_visitor_hearts x where x.author = p_member and x.bkk_day = p_day and x.accepted;
  select ((select count(*) from public.kr8_reach_views r where r.member_id = p_member and r.counted and r.day between p_day - 7 and p_day - 1)
        + (select count(*) from public.kr8_visitor_hearts x where x.author = p_member and x.accepted and x.bkk_day between p_day - 7 and p_day - 1)) / 7.0 into a7;
  th := greatest(public.kr8_rcfg('rv4_outside_spike', 40)::numeric, 3 * coalesce(a7, 0));
  if v + h <= th then return; end if;
  select coalesce(jsonb_agg(jsonb_build_object('net', left(n.k, 10), 'n', n.c) order by n.c desc), '[]'::jsonb) into nets from (
    select k, count(*) c from (select r.net_range k from public.kr8_reach_views r where r.member_id = p_member and r.day = p_day and r.counted
                               union all select x.net_range from public.kr8_visitor_hearts x where x.author = p_member and x.bkk_day = p_day and x.accepted) z
     where k is not null group by k order by count(*) desc limit 5) n;
  select coalesce(jsonb_agg(jsonb_build_object('device', left(n.k, 12), 'n', n.c) order by n.c desc), '[]'::jsonb) into devs from (
    select k, count(*) c from (select r.vid k from public.kr8_reach_views r where r.member_id = p_member and r.day = p_day and r.counted
                               union all select x.did from public.kr8_visitor_hearts x where x.author = p_member and x.bkk_day = p_day and x.accepted) z
     where k is not null group by k order by count(*) desc limit 5) n;
  first_time := not exists (select 1 from public.kr8_reach_spikes s where s.member_id = p_member and s.day = p_day);
  insert into public.kr8_reach_spikes (member_id, day, outside_n, avg7, threshold, views_n, hearts_n, top_networks, top_devices)
  values (p_member, p_day, v + h, round(coalesce(a7, 0), 1), th, v, h, nets, devs)
  on conflict (member_id, day) do update set outside_n = excluded.outside_n, views_n = excluded.views_n, hearts_n = excluded.hearts_n,
    top_networks = excluded.top_networks, top_devices = excluded.top_devices, updated_at = now();
  if first_time then
    select m.member_no into mno from public.kr8_members m where m.user_id = p_member;
    perform public.kr8_robot_record('protect', 'reach_spike', '#' || coalesce(mno::text, '?'),
      jsonb_build_object('member_id', p_member, 'day', p_day, 'count', v + h, 'views', v, 'hearts', h, 'avg7', round(coalesce(a7, 0), 1), 'threshold', th,
                         'top_networks', nets, 'top_devices', devs), null, false);
  end if;
exception when others then null;   -- a flag never blocks a view or a heart
end $$;
revoke all on function public.kr8_rv4_spike_check(uuid, date) from public, anon, authenticated;
create or replace function public.kr8_admin_reach_spikes(p_days int default 14) returns setof public.kr8_reach_spikes
language plpgsql stable security definer set search_path to 'public', 'pg_temp' as $$
begin
  if not public.kr8_is_admin() then raise exception 'KR8_FORBIDDEN'; end if;
  return query select * from public.kr8_reach_spikes s where s.day > public.kr8_bkk_day() - greatest(1, least(coalesce(p_days, 14), 90)) order by s.day desc, s.outside_n desc;
end $$;
revoke all on function public.kr8_admin_reach_spikes(int) from public, anon;
grant execute on function public.kr8_admin_reach_spikes(int) to authenticated;

create or replace function public.kr8_rv4_reach_trg() returns trigger
language plpgsql security definer set search_path to 'public', 'pg_temp' as $$
declare mid uuid; d date := public.kr8_bkk_day(); why text; n int;
begin
  begin   -- never blocks the visit counter
    if new.ref is null or new.ref !~ '^k0*[0-9]{1,7}$' then return new; end if;
    select m.user_id into mid from public.kr8_members m where m.member_no = substring(new.ref from 2)::int;
    if mid is null then return new; end if;
    if new.session_id is not null and exists (select 1 from public.kr8_reach_views r where r.member_id = mid and r.day = d and r.vid = new.session_id) then return new; end if;
    why := case
      when public.kr8_rcfg('rv4_on', 1) <> 1 or not public.kr8_rv_on() then 'off'
      when now() < to_timestamp(public.kr8_rcfg('rv4_from', 2147483647)) then 'before_start'
      when coalesce(new.is_test, false) then 'test'
      when coalesce(new.member, false) then 'phone_signed_in'
      when new.session_id is null then 'no_device'
      when new.country is not null and new.country <> 'TH' and public.kr8_rcfg('opens_th_only', 1) = 1 then 'not_th'
      when exists (select 1 from public.kr8_vid_users u where u.vid = new.session_id) then 'signed_in_device'
      when not public.kr8_is_real_member(mid) or public.kr8_is_team(mid) or exists (select 1 from public.kr8_members m where m.user_id = mid and m.ghost) then 'not_eligible'
      when new.net_range is not null and (select count(*) from public.kr8_reach_views r where r.member_id = mid and r.counted and r.net_range = new.net_range
             and r.created_at > now() - interval '10 minutes') >= greatest(public.kr8_rcfg('opens_range_burst', 3), 1) then 'burst'
      when new.net_range is not null and (select count(*) from public.kr8_reach_views r where r.member_id = mid and r.day = d and r.counted and r.net_range = new.net_range)
             >= greatest(public.kr8_rcfg('rv4_range_day_cap', 3), 1) then 'range_day'
      else null end;
    insert into public.kr8_reach_views (member_id, day, vid, net_range, country, visit_id, counted, reason)
    values (mid, d, new.session_id, new.net_range, new.country, new.id, why is null, why) on conflict do nothing;
    if why is null and found then
      select count(*) into n from public.kr8_reach_views r where r.member_id = mid and r.day = d and r.counted;
      if n = 1 then perform public.kr8_rv4_pay_outside(mid, public.kr8_rcfg('rv4_reach1', 3), 'reach_quest', 'r1:' || d); end if;
      if n = public.kr8_rcfg('rv4_reach5_n', 5) then perform public.kr8_rv4_pay_outside(mid, public.kr8_rcfg('rv4_reach5', 5), 'reach_quest', 'r5:' || d); end if;
      perform public.kr8_rv4_spike_check(mid, d);
    end if;
  exception when others then
    begin perform public.kr8_robot_record('growth', 'reach_view_error', left(sqlerrm, 120), null, null, false); exception when others then null; end;
  end;
  return new;
end $$;
drop trigger if exists kr8_rv4_reach on public.link_visits;
create trigger kr8_rv4_reach after insert on public.link_visits for each row execute function public.kr8_rv4_reach_trg();

-- visitor hearts (m315): the shared outside cap, and no heart Ring from a phone whose view already counted for that member today
select pg_temp.m317_patch('kr8_visitor_heart_why(uuid,uuid,text,date,text,text,integer)',
  $p$  if paid >= cap then return 'day_cap'; end if;$p$,
  $p$  -- m317 (founder 6 Dec): no daily cap while rv4_on = 1 unless rv4_outside_day_cap > 0 (then shared with the reach quests)
  if public.kr8_rcfg('rv4_on', 1) <> 1 and paid >= cap then return 'day_cap'; end if;
  if public.kr8_rcfg('rv4_on', 1) = 1 and public.kr8_rcfg('rv4_outside_day_cap', 0) > 0
     and (select coalesce(sum(l.delta), 0) from public.kr8_rings_ledger l where l.member_id = p_author
        and l.reason in ('visitor_heart', 'reach_quest') and l.delta > 0 and l.created_at >= (p_day::timestamp at time zone 'Asia/Bangkok'))
     >= public.kr8_rcfg('rv4_outside_day_cap', 0) then return 'day_cap'; end if;$p$);
select pg_temp.m317_patch('kr8_visitor_like(uuid,text,integer)',
  $p$    why := public.kr8_visitor_heart_why(p_post, au, p_did, d, net ->> 'country', net ->> 'range', w);$p$,
  $p$    why := public.kr8_visitor_heart_why(p_post, au, p_did, d, net ->> 'country', net ->> 'range', w);
    if why is null and exists (select 1 from public.kr8_reach_views rv join public.kr8_vid_users vu on vu.vid = rv.vid
                               where vu.user_id = uid and rv.member_id = au and rv.day = d and rv.counted) then why := 'viewed_today'; end if;   -- m317$p$);
select pg_temp.m317_patch('kr8_visitor_like(uuid,text,integer)',
  $p$      values (au, public.kr8_rcfg('rv_visitor_heart_rings', 1), 'visitor_heart', 'vh:' || p_post || ':' || p_did) on conflict do nothing;$p$,
  $p$      values (au, public.kr8_rcfg('rv_visitor_heart_rings', 1), 'visitor_heart', 'vh:' || p_post || ':' || p_did) on conflict do nothing;
      perform public.kr8_rv4_spike_check(au, d);   -- m317 spike flag$p$);

-- weekly "3 friends in": the inviter's invite Rings are paid after the friend's face check (kr8_invite_try); the 3rd in a week pays the bonus
create or replace function public.kr8_rv4_friends3_trg() returns trigger
language plpgsql security definer set search_path to 'public', 'pg_temp' as $$
declare w0 timestamptz := public.kr8_week_start(now());
begin
  if new.reason <> 'invite' or new.delta <= 0 or public.kr8_rcfg('rv4_on', 1) <> 1 or not public.kr8_rv_for(new.member_id)
     or now() < to_timestamp(public.kr8_rcfg('rv4_from', 2147483647)) then return new; end if;
  if (select count(*) from public.kr8_rings_ledger l where l.member_id = new.member_id and l.reason = 'invite' and l.delta > 0 and l.created_at >= w0)
     >= public.kr8_rcfg('rv4_friends3_n', 3) then
    insert into public.kr8_rings_ledger (member_id, delta, reason, ref_id)
    values (new.member_id, public.kr8_rcfg('rv4_friends3_bonus', 30), 'friends3', 'w:' || (w0 at time zone 'Asia/Bangkok')::date) on conflict do nothing;
  end if;
  return new;
end $$;
drop trigger if exists kr8_rv4_friends3 on public.kr8_rings_ledger;
create trigger kr8_rv4_friends3 after insert on public.kr8_rings_ledger for each row execute function public.kr8_rv4_friends3_trg();

-- reach of the day: top 3 by counted outside views, paid at 23:59 Bangkok (same time as the daily race bonus run)
create or replace function public.kr8_rv4_reach_top(p_day date) returns table(rk int, member_id uuid, views int)
language sql stable security definer set search_path to 'public', 'pg_temp' as $$
  select (row_number() over (order by count(*) desc, max(r.created_at)))::int, r.member_id, count(*)::int
    from public.kr8_reach_views r where r.day = p_day and r.counted and public.kr8_is_real_member(r.member_id)
   group by r.member_id order by 1 limit 3 $$;
revoke all on function public.kr8_rv4_reach_top(date) from public, anon, authenticated;
create or replace function public.kr8_rv4_reach_top_run(p_day date default null) returns jsonb
language plpgsql security definer set search_path to 'public', 'pg_temp' as $$
declare d date := coalesce(p_day, ((now() - interval '3 minutes') at time zone 'Asia/Bangkok')::date); r record; n int := 0;
begin
  if public.kr8_rcfg('rv4_on', 1) <> 1 or not public.kr8_rv_on() then return jsonb_build_object('skipped', 'off'); end if;
  for r in select * from public.kr8_rv4_reach_top(d) loop
    insert into public.kr8_rings_ledger (member_id, delta, reason, ref_id)
    values (r.member_id, public.kr8_rcfg('rv4_reach_top' || r.rk, 0), 'reach_top', 'd:' || d) on conflict do nothing;
    n := n + 1;
  end loop;
  return jsonb_build_object('day', d, 'paid', n);
end $$;
revoke all on function public.kr8_rv4_reach_top_run(date) from public, anon, authenticated;
grant execute on function public.kr8_rv4_reach_top_run(date) to service_role;
select cron.schedule('kr8_rv4_reach_top', '59 16 * * *', $c$select public.kr8_rv4_reach_top_run()$c$);   -- 23:59 Bangkok

-- the app: my reach today (quests + the Reach of the day strip)
create or replace function public.kr8_reach_today() returns jsonb
language plpgsql stable security definer set search_path to 'public', 'pg_temp' as $$
declare uid uuid := auth.uid(); d date := public.kr8_bkk_day(); v int;
begin
  if uid is null then raise exception 'KR8_SIGN_IN'; end if;
  if public.kr8_rcfg('rv4_on', 1) <> 1 or not public.kr8_rv_for(uid) then return jsonb_build_object('on', false); end if;
  select count(*) into v from public.kr8_reach_views r where r.member_id = uid and r.day = d and r.counted;
  return jsonb_build_object('on', true, 'day', d, 'views', v,
    'reach1', public.kr8_rcfg('rv4_reach1', 3), 'reach5', public.kr8_rcfg('rv4_reach5', 5), 'reach5_n', public.kr8_rcfg('rv4_reach5_n', 5),
    'paid1', exists (select 1 from public.kr8_rings_ledger l where l.member_id = uid and l.reason = 'reach_quest' and l.ref_id = 'r1:' || d),
    'paid5', exists (select 1 from public.kr8_rings_ledger l where l.member_id = uid and l.reason = 'reach_quest' and l.ref_id = 'r5:' || d),
    'top', coalesce((select jsonb_agg(jsonb_build_object('rk', t.rk, 'name', m.first_name, 'photo', m.photo, 'views', t.views, 'me', t.member_id = uid,
                       'rings', public.kr8_rcfg('rv4_reach_top' || t.rk, 0)) order by t.rk)
                     from public.kr8_rv4_reach_top(d) t join public.kr8_members m on m.user_id = t.member_id), '[]'::jsonb));
end $$;
revoke all on function public.kr8_reach_today() from public, anon;
grant execute on function public.kr8_reach_today() to authenticated;

-- admin: who and why
create or replace function public.kr8_admin_reach_views(p_limit int default 200) returns table(at timestamptz, member_id uuid, member_name text, vid text,
  counted boolean, reason text, country text)
language plpgsql stable security definer set search_path to 'public', 'pg_temp' as $$
begin
  if not public.kr8_is_admin() then raise exception 'KR8_FORBIDDEN'; end if;
  return query select r.created_at, r.member_id, m.first_name, r.vid, r.counted, r.reason, r.country
    from public.kr8_reach_views r left join public.kr8_members m on m.user_id = r.member_id
   order by r.created_at desc limit least(greatest(coalesce(p_limit, 200), 1), 1000);
end $$;
revoke all on function public.kr8_admin_reach_views(int) from public, anon;
grant execute on function public.kr8_admin_reach_views(int) to authenticated;

-- the weekly board counts the new Rings in revamp weeks
select pg_temp.m317_patch('kr8_week_board_at(timestamp with time zone,timestamp with time zone,boolean)',
  $p$'q_answered', 'rv_streak', 'visitor_heart')$p$, $p$'q_answered', 'rv_streak', 'visitor_heart', 'reach_quest', 'reach_top', 'friends3')$p$);
select pg_temp.m317_patch('kr8_week_board(timestamp with time zone,boolean)',
  $p$'q_answered', 'rv_streak', 'visitor_heart')$p$, $p$'q_answered', 'rv_streak', 'visitor_heart', 'reach_quest', 'reach_top', 'friends3')$p$);

-- the rules feed: the new numbers for How to win / Today's quests
select pg_temp.m317_patch('kr8_rv_rules()',
  $p$'week_closes', 'Sunday 23:59 Bangkok')$p$,
  $p$'week_closes', 'Sunday 23:59 Bangkok',
    'reach', jsonb_build_object('on', public.kr8_rcfg('rv4_on', 1) = 1, 'r1', public.kr8_rcfg('rv4_reach1', 3), 'r5', public.kr8_rcfg('rv4_reach5', 5),
      'n5', public.kr8_rcfg('rv4_reach5_n', 5), 'cap', public.kr8_rcfg('rv4_outside_day_cap', 0),
      'top', jsonb_build_array(public.kr8_rcfg('rv4_reach_top1', 10), public.kr8_rcfg('rv4_reach_top2', 6), public.kr8_rcfg('rv4_reach_top3', 3)),
      'friends3_n', public.kr8_rcfg('rv4_friends3_n', 3), 'friends3', public.kr8_rcfg('rv4_friends3_bonus', 30)))$p$);

commit;
