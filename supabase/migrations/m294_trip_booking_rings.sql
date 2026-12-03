-- m294 (3 Dec): founder decision 148 (replaces split C / decision 146). FILE ONLY, NOT APPLIED (test site only; apply after the founder says go).
-- No cash to members from travellers' bookings and no traveller cashback for now: Kring keeps the commission.
-- The member who invited a traveller gets +10 Rings (kr8_rings_config trip_booking_rings) per CONFIRMED Trip Kit booking.
-- Needs m291 first (its ledger reason list). No partner import exists yet: the service role calls kr8_trip_booking_award when a booking whose sub_id is
-- 'kr<invitee member no>' is confirmed by the partner.
begin;
alter table public.kr8_rings_ledger drop constraint if exists kr8_rings_ledger_reason_check;
alter table public.kr8_rings_ledger add constraint kr8_rings_ledger_reason_check check (reason = any (array['reel_place','likes_50','friend_join','friend_welcome','checkin','streak','react3','weekly_top','reel_removed','claim','invite','invite_welcome','task','ask_open','ask_award','daily_top','daily_climb','invite_post','twin_reveal','hello_reply','duo','trip_booking']));
insert into public.kr8_rings_config (key, value, note) values ('trip_booking_rings', 10, 'founder decision 148: Rings to the inviter per confirmed Trip Kit booking of the member they invited')
  on conflict (key) do nothing;

-- m288's traveller cashback is gone (decision 148)
drop function if exists public.kr8_my_cashback();
alter table public.kr8_cashback drop column if exists cashback_thb;

-- service role only: a partner-confirmed booking whose sub_id is kr<member no> of the INVITEE. Idempotent per booking_ref.
create or replace function public.kr8_trip_booking_award(p_sub_id text, p_booking_ref text) returns int
language plpgsql security definer set search_path = public, pg_temp as $$
declare f public.kr8_members; inv uuid; x int := public.kr8_rcfg('trip_booking_rings', 10); n int := 0;
begin
  if x <= 0 or coalesce(p_booking_ref, '') = '' or coalesce(p_sub_id, '') !~ '^kr[0-9]{1,7}$' then return 0; end if;
  select * into f from public.kr8_members where member_no = substring(p_sub_id from 3)::int;
  if f.user_id is null or coalesce(f.ref_code, '') !~ '^k[0-9]{5,7}$' then return 0; end if;
  select user_id into inv from public.kr8_members where member_no = substring(f.ref_code from 2)::int;
  if not coalesce(public.kr8_invite_pair_ok(inv, f.user_id), false) then return 0; end if;
  insert into public.kr8_rings_ledger (member_id, delta, reason, ref_id) values (inv, x, 'trip_booking', p_booking_ref) on conflict do nothing;
  get diagnostics n = row_count;
  return case when n > 0 then x else 0 end;
end $$;
revoke execute on function public.kr8_trip_booking_award(text, text) from public, anon, authenticated;
grant execute on function public.kr8_trip_booking_award(text, text) to service_role;

-- the member's own total, for the Me line "Rings from friends' trips"
create or replace function public.kr8_my_trip_rings() returns int
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null then raise exception 'unauthenticated'; end if;
  return coalesce((select sum(delta) from public.kr8_rings_ledger where member_id = auth.uid() and reason = 'trip_booking'), 0)::int;
end $$;
revoke execute on function public.kr8_my_trip_rings() from public, anon;
grant execute on function public.kr8_my_trip_rings() to authenticated;
commit;
