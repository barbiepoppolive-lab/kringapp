-- Deals tab LIVE release (4 Dec 2026, founder 09:56 IST "Approved live deploy of deals tab"). ONE transaction.
-- = m288 coupons part only (NO kr8_cashback / kr8_my_cashback: decision 148, no traveller cashback) + coupon rows
--   + m289 trip dates + m290 locals' pick + m294 trip_booking +10 Rings (decision 148; reason list = LIVE list + trip_booking; m291 'duo' is not live so not added).
-- m295 (price check / scam radar / who's going) NOT applied: production hides those tools in code (toolsOn = test site only).
-- UNDO: deals_live_4dec_UNDO.sql
begin;
-- ===== m288 (coupons only) =====


-- ---------- coupons ----------
create table if not exists public.kr8_coupons (
  id uuid primary key default gen_random_uuid(),
  service_key text not null,              -- airalo | welcomepickups | klook | radicalstorage | tagthai_bkk | ...
  provider text not null default '',      -- who issued it (partner or "Kring")
  code text,                              -- null = a deal / price without a code
  deal_en text not null default '',
  deal_th text not null default '',
  saving_text_en text not null default '', -- the tile line, e.g. "Unlimited 7 days US$20"
  conditions_en text not null default '',
  source_url text,
  verified_at timestamptz,
  expires_on date,
  status text not null default 'active' check (status in ('active', 'paused', 'expired')),
  created_at timestamptz not null default now(),
  constraint kr8_coupons_len check (char_length(service_key) between 1 and 60 and char_length(coalesce(code, '')) <= 60
    and char_length(deal_en) <= 300 and char_length(deal_th) <= 300 and char_length(saving_text_en) <= 120 and char_length(conditions_en) <= 400),
  constraint kr8_coupons_src check (source_url is null or source_url ~* '^https://')
);
create unique index if not exists kr8_coupons_uq on public.kr8_coupons (service_key, provider, coalesce(code, ''));
create index if not exists kr8_coupons_active_ix on public.kr8_coupons (service_key) where status = 'active';

alter table public.kr8_coupons enable row level security;
drop policy if exists kr8_coupons_read on public.kr8_coupons;
create policy kr8_coupons_read on public.kr8_coupons for select to anon, authenticated using (true);   -- read-only for everyone
revoke all on public.kr8_coupons from public, anon, authenticated;
grant select on public.kr8_coupons to anon, authenticated;
-- no insert/update/delete policy and no write grant: the only write path is kr8_coupons_upsert below

-- active and not expired (read-only, runs as the caller so the policy above applies)
create or replace view public.kr8_coupons_active with (security_invoker = true) as
  select id, service_key, provider, code, deal_en, deal_th, saving_text_en, conditions_en, source_url, verified_at, expires_on
    from public.kr8_coupons
   where status = 'active' and (expires_on is null or expires_on >= (now() at time zone 'Asia/Bangkok')::date);
grant select on public.kr8_coupons_active to anon, authenticated;

-- same list as one JSON array, for the app (SECURITY INVOKER: no elevated rights, anon may read public coupons)
create or replace function public.kr8_coupons_active()
 returns jsonb language sql stable security invoker set search_path to 'public', 'pg_temp'
as $$ select coalesce(jsonb_agg(to_jsonb(v) order by v.service_key, v.verified_at desc nulls last), '[]'::jsonb) from public.kr8_coupons_active v $$;
grant execute on function public.kr8_coupons_active() to anon, authenticated;

-- write path: SERVICE ROLE ONLY. Takes one object or an array of objects; upserts on (service_key, provider, code).
-- (auth.uid() is null for the service role, so the guard is the role check, not the usual "unauthenticated" check.)
create or replace function public.kr8_coupons_upsert(p jsonb)
 returns integer language plpgsql security definer set search_path to 'public', 'pg_temp'
as $function$
declare r jsonb; n integer := 0;
begin
  if coalesce(auth.role(), current_setting('request.jwt.claim.role', true), '') is distinct from 'service_role' then raise exception 'KR8_FORBIDDEN'; end if;
  if p is null or jsonb_typeof(p) not in ('object', 'array') then raise exception 'KR8_BAD_INPUT'; end if;
  for r in select * from jsonb_array_elements(case when jsonb_typeof(p) = 'array' then p else jsonb_build_array(p) end) loop
    if coalesce(btrim(r->>'service_key'), '') = '' then raise exception 'KR8_BAD_INPUT'; end if;
    insert into public.kr8_coupons as c (service_key, provider, code, deal_en, deal_th, saving_text_en, conditions_en, source_url, verified_at, expires_on, status)
    values (btrim(r->>'service_key'), coalesce(btrim(r->>'provider'), ''), nullif(btrim(coalesce(r->>'code', '')), ''),
            coalesce(r->>'deal_en', ''), coalesce(r->>'deal_th', ''), coalesce(r->>'saving_text_en', ''), coalesce(r->>'conditions_en', ''),
            nullif(r->>'source_url', ''), nullif(r->>'verified_at', '')::timestamptz, nullif(r->>'expires_on', '')::date,
            coalesce(nullif(r->>'status', ''), 'active'))
    on conflict (service_key, provider, coalesce(code, '')) do update set
      deal_en = excluded.deal_en, deal_th = excluded.deal_th, saving_text_en = excluded.saving_text_en, conditions_en = excluded.conditions_en,
      source_url = excluded.source_url, verified_at = excluded.verified_at, expires_on = excluded.expires_on, status = excluded.status;
    n := n + 1;
  end loop;
  return n;
end $function$;
revoke execute on function public.kr8_coupons_upsert(jsonb) from public, anon, authenticated;
grant execute on function public.kr8_coupons_upsert(jsonb) to service_role;


-- coupon rows (src/v8/tripKitCoupons.json, verified 3 Dec 2026), same logic as kr8_coupons_upsert, run as the database owner
insert into public.kr8_coupons as c (service_key, provider, code, deal_en, deal_th, saving_text_en, conditions_en, source_url, verified_at, expires_on, status)
select btrim(r->>'service_key'), coalesce(btrim(r->>'provider'), ''), nullif(btrim(coalesce(r->>'code', '')), ''), coalesce(r->>'deal_en', ''), coalesce(r->>'deal_th', ''),
       coalesce(r->>'saving_text_en', ''), coalesce(r->>'conditions_en', ''), nullif(r->>'source_url', ''), nullif(r->>'verified_at', '')::timestamptz, nullif(r->>'expires_on', '')::date, 'active'
  from jsonb_array_elements($kr$[{"service_key": "ride_hailing", "provider": "Grab Thailand", "code": "HELLO", "deal_en": "New-user Grab ride: 40% off, up to 45 baht", "deal_th": "ผู้ใช้ใหม่ Grab ลด 40% สูงสุด 45 บาท สำหรับการเดินทางด้วยรถ", "saving_text_en": "40% off, max 45 baht per ride", "conditions_en": "New users of Grab transport only. Minimum fare 110 baht. Pickup and drop-off must both be inside Bangkok. Enter under Offers at checkout. Code can reach its redemption limit.", "source_url": "https://www.grab.com/th/en/campaign/grab-promo-codes/", "verified_at": "2026-12-03", "expires_on": null}, {"service_key": "ride_hailing", "provider": "Grab Thailand", "code": "HELLOBIKE", "deal_en": "New-user GrabBike: pay 30 baht", "deal_th": "ผู้ใช้ใหม่ GrabBike จ่ายเพียง 30 บาท", "saving_text_en": "Ride costs 30 baht flat", "conditions_en": "Only when the regular fare is 50 baht or less. Pickup and drop-off both inside Bangkok. New GrabBike users only.", "source_url": "https://www.grab.com/th/en/campaign/grab-promo-codes/", "verified_at": "2026-12-03", "expires_on": null}, {"service_key": "food", "provider": "Grab Thailand", "code": "HELLO", "deal_en": "New-user GrabFood: 40% off, up to 50 baht", "deal_th": "ผู้ใช้ใหม่ GrabFood ลด 40% สูงสุด 50 บาท", "saving_text_en": "40% off, max 50 baht per order", "conditions_en": "Orders of 99 baht or more. For people who have not used GrabFood before. Enter under Offers at checkout.", "source_url": "https://www.grab.com/th/en/campaign/grab-promo-codes/", "verified_at": "2026-12-03", "expires_on": null}, {"service_key": "ride_hailing", "provider": "AIS (Grab airport rides)", "code": null, "deal_en": "AIS SIM2Fly/Ready2Fly buyers: 40% off advance-booked Grab airport rides", "deal_th": "ผู้ซื้อซิม AIS SIM2Fly/Ready2Fly ลด 40% สำหรับ Grab จองล่วงหน้าไป-กลับสนามบิน", "saving_text_en": "40% off, max 120 baht per ride, 2 uses per user", "conditions_en": "Needs an active AIS SIM2Fly or Ready2Fly tourist package. Redeem by dialling *545*480*4# or via the AIS link. Advance bookings to or from airports in Bangkok, Phuket, Krabi, Samui only. Tolls and surcharges not covered. Cannot combine with other Grab promos.", "source_url": "https://www.ais.th/en/consumers/package/international/roaming/privilege/grab-ride", "verified_at": "2026-12-03", "expires_on": "2026-12-31"}, {"service_key": "ride_hailing", "provider": "Bolt Thailand", "code": null, "deal_en": "New Bolt account: 60% off first ride, up to 75 baht", "deal_th": "บัญชี Bolt ใหม่ ลด 60% สำหรับการเดินทางครั้งแรก สูงสุด 75 บาท", "saving_text_en": "60% off first ride, max 75 baht", "conditions_en": "Listed on Bolt's Thai promo page for first rides. The page does not show a code, so check the Promotions screen in the Bolt app; it says codes are limited and may not work in all areas. One code per trip, apply before requesting the ride.", "source_url": "https://bolt.eu/th-th/promo/rides/", "verified_at": "2026-12-03", "expires_on": null}, {"service_key": "esim", "provider": "Saily", "code": null, "deal_en": "3% back in Saily credits on every Thailand eSIM plan", "deal_th": "รับเครดิต Saily คืน 3% ทุกแพ็กเกจ eSIM ประเทศไทย", "saving_text_en": "3% of the plan price returned as Saily credits (plans from US$2.99 for 1 GB / 7 days)", "conditions_en": "Credits not cash. Shown on the Thailand plan page. Terms for credit use are on Saily's own site.", "source_url": "https://saily.com/esim-thailand/", "verified_at": "2026-12-03", "expires_on": null}, {"service_key": "food", "provider": "Hungry Hub", "code": null, "deal_en": "Come 2 pay 1: Landmark Bangkok Atrium international breakfast buffet", "deal_th": "มา 2 จ่าย 1 บุฟเฟ่ต์อาหารเช้านานาชาติ Atrium โรงแรมเดอะแลนด์มาร์ก กรุงเทพฯ", "saving_text_en": "About 850 baht per person instead of 1,700 baht when two people book (page shows 'Come 2 Pay 1 for 850')", "conditions_en": "Book on Hungry Hub. Bookable 06:00 to 09:30 Tuesday to Sunday per the package page. Promotion period 1 Nov to 31 Dec 2026. Price is the same for tourists and locals.", "source_url": "https://web.hungryhub.com/en/restaurants/atrium-restaurant-the-landmark-bangkok/package/69011/web", "verified_at": "2026-12-03", "expires_on": "2026-12-31"}, {"service_key": "food", "provider": "Eatigo", "code": null, "deal_en": "Up to 50% off at Bangkok hotel buffets and restaurants in set time slots", "deal_th": "ลดสูงสุด 50% ที่บุฟเฟ่ต์โรงแรมและร้านอาหารในกรุงเทพฯ ตามช่วงเวลาที่กำหนด", "saving_text_en": "10% to 50% depending on restaurant and time slot", "conditions_en": "Discount is per time slot shown on the page; book through Eatigo. Eatigo's 2025 traveller campaign accepted accounts with a non-Thai phone number, but that campaign has ended; check that sign-up works with your own number.", "source_url": "https://eatigo.com/en/regions/28/categories/14553", "verified_at": "2026-12-03", "expires_on": null}, {"service_key": "hotels", "provider": "Trip.com", "code": null, "deal_en": "New Trip.com user: 10% off first hotel booking", "deal_th": "ผู้ใช้ Trip.com ใหม่ ลด 10% สำหรับการจองโรงแรมครั้งแรก", "saving_text_en": "Up to 10% off (cap not stated on the global page; Singapore page shows a cap of S$18)", "conditions_en": "New users only. Claim the coupon in the Trip.com app and use it from the promo codes page. Page lists it until 31 Dec 2026. Terms may differ by region.", "source_url": "https://www.trip.com/blog/latest-trip-com-promo-codes/", "verified_at": "2026-12-03", "expires_on": "2026-12-31"}, {"service_key": "attractions", "provider": "Trip.com", "code": null, "deal_en": "New Trip.com user: 5% off tours and attraction tickets", "deal_th": "ผู้ใช้ Trip.com ใหม่ ลด 5% ทัวร์และตั๋วสถานที่ท่องเที่ยว", "saving_text_en": "5% off (Singapore page shows up to S$4 cap; global cap not stated)", "conditions_en": "New users only. Claim and apply at checkout. Page lists it until 31 Dec 2026.", "source_url": "https://www.trip.com/blog/latest-trip-com-promo-codes/", "verified_at": "2026-12-03", "expires_on": "2026-12-31"}, {"service_key": "spa", "provider": "Let's Relax Spa", "code": null, "deal_en": "Radiance Escape Package: Dr.Spiller 10-step facial soothing massage plus 60-minute foot massage for 2,250 THB (normally 2,475), with a free Dr.Spiller ampoule worth 440 THB (while stocks last).", "deal_th": "Radiance Escape Package พิเศษ 2,250 บาท (จากปกติ 2,475 บาท) รับฟรี Dr. Spiller Ampoule 1 ชิ้น", "saving_text_en": "Save 225 THB plus a free 440 THB ampoule", "conditions_en": "Posted by @letsrelaxspa.official on 2 Dec 2026. All branches. Listed price 'today to 31 Jan 2027' (read from the post image). Selected services only; cannot combine with other offers; free ampoule shown by barcode at the bill, while stocks last. Book ahead (LINE @letsrelaxspa). No Thai ID or Thai card needed.", "source_url": "https://www.instagram.com/p/DgbkxJUjx8o/", "verified_at": "2026-12-03", "expires_on": "2027-01-31"}, {"service_key": "spa", "provider": "Nakhon Spa Bangkok", "code": "LOVESPAWEEKDAY1115", "deal_en": "10% off all treatments, Mon-Thu 10:00-14:00", "deal_th": "ลด 10% ทุกทรีตเมนต์ จันทร์-พฤหัส 10:00-14:00", "saving_text_en": "10% off", "conditions_en": "Code from the ad; validity date not stated, confirm with the spa. EmSphere 8th floor.", "source_url": "https://www.facebook.com/ads/library/?id=1630199081559571", "verified_at": "2026-12-03", "expires_on": null}, {"service_key": "spa", "provider": "Home Spa Bangkok", "code": null, "deal_en": "THB 200 off for new customers (home-visit massage)", "deal_th": "ลูกค้าใหม่ลด 200 บาท (นวดถึงที่พัก)", "saving_text_en": "THB 200 off", "conditions_en": "Terms and conditions apply per the ad; ad started May 2025, confirm it is still valid.", "source_url": "https://www.facebook.com/ads/library/?id=24165821579685224", "verified_at": "2026-12-03", "expires_on": null}, {"service_key": "transfer", "provider": "BkkTaxi Service Mr.Yai", "code": null, "deal_en": "Suvarnabhumi to Pattaya private Camry from THB 1,100", "deal_th": "สุวรรณภูมิ-พัทยา รถเก๋งส่วนตัว เริ่ม 1,100 บาท", "saving_text_en": "from THB 1,100", "conditions_en": "Price quoted in the ad; confirm with the operator.", "source_url": "https://www.facebook.com/ads/library/?id=1868735684537293", "verified_at": "2026-12-03", "expires_on": null}, {"service_key": "transfer", "provider": "Pattaya-Suvarnabhumi car with driver (K.Patty)", "code": null, "deal_en": "Pattaya to Suvarnabhumi taxi flat THB 1,100, no extra charges", "deal_th": "แท็กซี่พัทยา-สุวรรณภูมิ เหมา 1,100 บาท ไม่บวกเพิ่ม", "saving_text_en": "THB 1,100 flat", "conditions_en": "Small sedan; contact in ad: LINE Patchara18.", "source_url": "https://www.facebook.com/ads/library/?id=1132092646454461", "verified_at": "2026-12-03", "expires_on": null}, {"service_key": "spa", "provider": "Yumoto Hair and Nail Spa Bangkok", "code": null, "deal_en": "Hair Onsen Head Spa 75 min from THB 1,990", "deal_th": "เฮดสปา 75 นาที เริ่ม 1,990 บาท", "saving_text_en": "from THB 1,990", "conditions_en": "Ad started Sep 2025, confirm price.", "source_url": "https://www.facebook.com/ads/library/?id=1445986036634896", "verified_at": "2026-12-03", "expires_on": null}, {"service_key": "activities", "provider": "YakThai Poshtel and Studio", "code": null, "deal_en": "Thai costume rental THB 500-900 per day (old town photos)", "deal_th": "เช่าชุดไทย 500-900 บาทต่อวัน", "saving_text_en": "THB 500-900 per day", "conditions_en": "Opposite Wat Ratchabophit.", "source_url": "https://www.facebook.com/ads/library/?id=1464415975569734", "verified_at": "2026-12-03", "expires_on": null}, {"service_key": "shopping", "provider": "Ama Fashion Pattaya", "code": null, "deal_en": "50% off your second made-to-measure suit or shirt", "deal_th": "ลด 50% ชุดสูทหรือเสื้อเชิ้ตตัวที่สอง", "saving_text_en": "50% off 2nd item", "conditions_en": "Ad started Jun 2025, confirm still valid.", "source_url": "https://www.facebook.com/ads/library/?id=699072939384630", "verified_at": "2026-12-03", "expires_on": null}, {"service_key": "hotels", "provider": "Clubhouse124 Bangkok (near BKK airport)", "code": null, "deal_en": "Up to 28% off stays (Airbnb listings)", "deal_th": "ลดสูงสุด 28% ที่พัก", "saving_text_en": "up to 28% off", "conditions_en": "Booking through the host's Airbnb listings; check each listing.", "source_url": "https://www.facebook.com/ads/library/?id=2247067582520589", "verified_at": "2026-12-03", "expires_on": null}]$kr$::jsonb) r
on conflict (service_key, provider, coalesce(code, '')) do update set deal_en = excluded.deal_en, deal_th = excluded.deal_th, saving_text_en = excluded.saving_text_en,
  conditions_en = excluded.conditions_en, source_url = excluded.source_url, verified_at = excluded.verified_at, expires_on = excluded.expires_on, status = excluded.status;

-- ===== m289 =====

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

-- ===== m290 =====

create or replace function public.kr8_locals_picks()
 returns jsonb language plpgsql stable security definer set search_path to 'public', 'pg_temp'
as $function$
declare r jsonb;
begin
  if auth.uid() is null then raise exception 'unauthenticated'; end if;
  select coalesce(jsonb_agg(to_jsonb(y) order by y.created_at desc), '[]'::jsonb) into r from (
    select * from (
      select distinct on (p.author) p.id as post_id, left(m.first_name, 24) as first_name, left(coalesce(p.body, ''), 90) as caption,
             pl.name_en as place_en, p.poster_path, p.created_at
        from public.kr8_posts p
        join public.kr8_post_places pp on pp.post_id = p.id
        join public.kr8_places pl on pl.id = pp.place_id
        join public.kr8_members m on m.user_id = p.author
       where p.kind = 'reel' and p.status = 'approved' and not coalesce(p.hidden, false) and not coalesce(p.feed_off, false)
         and p.member_deleted_at is null and p.poster_path is not null
         and not public.kr8_minor_held(p.author) and coalesce(m.promo_ok, false)
       order by p.author, p.created_at desc
    ) x order by x.created_at desc limit 6
  ) y;
  return r;
end $function$;
revoke execute on function public.kr8_locals_picks() from public, anon;
grant execute on function public.kr8_locals_picks() to authenticated;

-- ===== m294 (adjusted) =====

alter table public.kr8_rings_ledger drop constraint if exists kr8_rings_ledger_reason_check;
alter table public.kr8_rings_ledger add constraint kr8_rings_ledger_reason_check check (reason = any (array['reel_place','likes_50','friend_join','friend_welcome','checkin','streak','react3','weekly_top','reel_removed','claim','invite','invite_welcome','task','ask_open','ask_award','daily_top','daily_climb','invite_post','twin_reveal','hello_reply','trip_booking']));
insert into public.kr8_rings_config (key, value, note) values ('trip_booking_rings', 10, 'founder decision 148: Rings to the inviter per confirmed Trip Kit booking of the member they invited')
  on conflict (key) do nothing;

-- decision 148: m288's traveller-cashback table/function are NOT applied in this release.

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
