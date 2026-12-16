-- m253 (28 Nov 2026): café/venue sign-up revamp (founder-approved design R5 landing + R4 form).
--  * treat is optional (no treat = valid application), 'bar' is a type, contact name + area + opening hours are no longer asked
--  * kr8_apply_venue4: the new form's one call (anon OK, same rate limits and duplicate check as kr8_apply_venue)
--  * approval works without a treat (venue listed, no Deals card) and without hours (a "see Google Maps" line is stored)
--  * each approved non-practice venue is linked to a Kring place (kr8_places), so members' Reels tagged there show on its page
--  * kr8_venue_page(slug): the place's own page in the app (QR sticker target), public read
--  * kr8_admin_venue_signups(): sign-ups per café from its QR (members.src_code = 'v_<venue id>')
-- Old form (kr8_apply_venue3) keeps working unchanged. UNDO: m253_venue_signup_v4_UNDO.sql
begin;

-- 1. kr6_venue_applications: bar, optional treat, optional contact name (old rows all still pass)
alter table public.kr6_venue_applications drop constraint kr6_venue_applications_category_check;
alter table public.kr6_venue_applications add constraint kr6_venue_applications_category_check
  check (category = any (array['cafe','dessert','casual','restaurant','rooftop','studio','experience','stay','bar']));
alter table public.kr6_venue_applications drop constraint kr6_venue_applications_kind_check;
alter table public.kr6_venue_applications add constraint kr6_venue_applications_kind_check
  check (kind is null or kind = any (array['cafe','restaurant','dessert','stay','bar']));
alter table public.kr6_venue_applications drop constraint kr6_venue_applications_check1;
alter table public.kr6_venue_applications add constraint kr6_venue_applications_check1 check (
  ((kind is not null) and (band1_discount_thb is null) and (band1_min_bill_thb is null))
  or ((band = 1) and (((band1_discount_thb = 200) and (band1_min_bill_thb = 600)) or ((band1_discount_thb = 250) and (band1_min_bill_thb = 800)) or ((band1_discount_thb = 300) and (band1_min_bill_thb = 1000))))
  or ((band = any (array[2, 3])) and (band1_discount_thb is null) and (band1_min_bill_thb is null)));
alter table public.kr6_venue_applications alter column owner_name drop not null;
alter table public.kr6_venue_applications drop constraint kr6_venue_applications_owner_name_check;
alter table public.kr6_venue_applications add constraint kr6_venue_applications_owner_name_check
  check (owner_name is null or (char_length(btrim(owner_name)) between 2 and 80));

-- 2. venue ↔ Kring place link
alter table public.kr8_venues add column if not exists place_id uuid references public.kr8_places(id) on delete set null;

-- 3. the new form
create or replace function public.kr8_apply_venue4(p_name text, p_kind text, p_maps_url text, p_line_id text,
  p_treat text default null, p_treat_cond text default null, p_daily integer default null, p_treat_photo_b64 text default null,
  p_ref text default null, p_lang text default null)
returns uuid language plpgsql security definer set search_path = public, pg_temp as $f$
declare
  v_url text := btrim(coalesce(p_maps_url, ''));
  v_key text := lower(regexp_replace(btrim(coalesce(p_maps_url, '')), '[?#].*$', ''));
  v_ip text := public.kr8_caller_ip_hash();
  v_name text := btrim(regexp_replace(coalesce(p_name, ''), '[<>{}]', '', 'g'));
  v_line text := btrim(coalesce(p_line_id, ''));
  v_treat text := nullif(btrim(regexp_replace(coalesce(p_treat, ''), '[<>{}]', '', 'g')), '');
  v_cond text := nullif(btrim(regexp_replace(coalesce(p_treat_cond, ''), '[<>{}]', '', 'g')), '');
  v_ref text := nullif(lower(btrim(coalesce(p_ref, ''))), '');
  v_full text; b bytea; v_id uuid;
begin
  if p_kind is null or p_kind not in ('cafe', 'dessert', 'bar', 'restaurant', 'stay') then raise exception 'KR8_BAD_KIND'; end if;
  if char_length(v_name) not between 2 and 120 then raise exception 'KR8_BAD_NAME'; end if;
  if v_line !~* '^@?[a-z0-9._-]{3,30}$' then raise exception 'KR8_LINE_REQUIRED'; end if;
  if v_url !~* '^https://(maps\.app\.goo\.gl/|goo\.gl/maps/|maps\.google\.[a-z.]+/|www\.google\.[a-z.]+/maps)' or char_length(v_url) > 500 then
    raise exception 'KR8_BAD_MAPS';
  end if;
  if v_ref is not null and v_ref !~ '^[a-z0-9_-]{3,40}$' then v_ref := null; end if;
  if v_treat is not null then
    v_full := v_treat || coalesce(' · ' || v_cond, '');
    if char_length(v_full) not between 3 and 140 then raise exception 'KR8_TREAT_LENGTH'; end if;
    if not public.kr8_deal_words_ok(v_full) then raise exception 'KR8_DEAL_WORDS'; end if;
    if coalesce(p_treat_photo_b64, '') = '' then raise exception 'KR8_TREAT_PHOTO'; end if;
    begin b := decode(p_treat_photo_b64, 'base64'); exception when others then raise exception 'BAD_PHOTO'; end;
    if not public.kr8_jpeg_ok(b) then raise exception 'BAD_PHOTO'; end if;
  end if;

  perform pg_advisory_xact_lock(hashtext('kr8_apply_venue'));
  if (select count(*) from public.kr6_venue_applications where created_at > now() - interval '1 day') >= 300 then raise exception 'RATE_LIMIT'; end if;
  if (select count(*) from public.kr6_venue_applications where source_ip_hash = v_ip and created_at > now() - interval '1 day') >= 5 then
    raise exception 'RATE_LIMIT';
  end if;
  if exists (select 1 from public.kr6_venue_applications where maps_key = v_key) then raise exception 'ALREADY_APPLIED'; end if;

  insert into public.kr6_venue_applications (
    venue_name, owner_name, line_id, category, kind, band, city, district, maps_url, maps_key, shopfront_photo, treat_text,
    referral_host_code, submitted_by, terms_version, terms_accepted_at, source_ip_hash, treat_meta
  ) values (
    v_name, null, v_line, p_kind, p_kind, case p_kind when 'cafe' then 1 when 'dessert' then 1 when 'restaurant' then 2 else null end,
    'Bangkok', null, v_url, v_key, b, v_full, v_ref, auth.uid(), 'form-2026-11-28', now(), v_ip,
    jsonb_build_object('form', 4, 'treat', v_treat is not null, 'treat_words', v_treat, 'cond_text', v_cond,
      'daily', case when v_treat is not null then case when p_daily in (10, 20, 30, 50) then p_daily else 20 end end,
      'treat_photo', case when b is null then 0 else 1 end,
      'lang', case when p_lang in ('th', 'en') then p_lang end)
  ) returning id into v_id;
  return v_id;
end $f$;
revoke all on function public.kr8_apply_venue4(text, text, text, text, text, text, integer, text, text, text) from public;
grant execute on function public.kr8_apply_venue4(text, text, text, text, text, text, integer, text, text, text) to anon, authenticated;

-- 4. approval: treat and hours optional
create or replace function public.kr8_admin_approve_venue(p_application uuid, p_area text, p_cat text, p_hours_en text, p_hours_th text, p_photos text[], p_deal_en text default null, p_deal_th text default null, p_name_th text default null, p_total integer default 500, p_slug text default null)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $f$
declare a public.kr6_venue_applications; v_slug text; v_try text; n int := 1; v_pin text; v_en text; v_th text; v_thai boolean;
  v_hen text := coalesce(nullif(btrim(coalesce(p_hours_en, '')), ''), 'Opening hours on Google Maps');
  v_hth text := coalesce(nullif(btrim(coalesce(p_hours_th, '')), ''), 'ดูเวลาเปิดปิดใน Google Maps');
begin
  if not public.kr8_is_admin() then raise exception 'KR8_ADMIN_ONLY'; end if;
  select * into a from public.kr6_venue_applications where id = p_application for update;
  if a.id is null then raise exception 'KR8_NO_APPLICATION'; end if;
  if a.status <> 'pending' then raise exception 'KR8_ALREADY_REVIEWED'; end if;
  if not public.kr8_area_ok(p_area) then raise exception 'KR8_BAD_AREA'; end if;
  if p_cat not in ('coffee', 'food', 'classes', 'fun', 'stay') then raise exception 'KR8_BAD_CAT'; end if;
  if p_total is null or p_total not between 1 and 5000 then raise exception 'KR8_BAD_TOTAL'; end if;

  v_en := nullif(btrim(coalesce(p_deal_en, '')), '');
  v_th := nullif(btrim(coalesce(p_deal_th, '')), '');
  if a.treat_text is not null and v_en is null and v_th is null then
    v_thai := a.treat_text ~ '[฀-๿]';
    if v_thai then v_th := a.treat_text; else v_en := a.treat_text; end if;
  end if;
  if a.kind is null and a.band = 1 then
    v_en := coalesce(v_en, '฿' || a.band1_discount_thb || ' off when your bill is ฿' || a.band1_min_bill_thb || ' or more');
    v_th := coalesce(v_th, 'ลด ฿' || a.band1_discount_thb || ' เมื่อยอดครบ ฿' || a.band1_min_bill_thb || ' ขึ้นไป');
  end if;
  -- m253: no treat is fine (listed without a Deals card); old-form rows always carry one
  if v_en is not null or v_th is not null then
    v_en := coalesce(v_en, v_th);
    v_th := coalesce(v_th, v_en);
    if not public.kr8_deal_words_ok(v_en) or not public.kr8_deal_words_ok(v_th) then raise exception 'KR8_DEAL_WORDS'; end if;
  end if;
  if not public.kr8_deal_words_ok(v_hen) or not public.kr8_deal_words_ok(v_hth) then raise exception 'KR8_DEAL_WORDS'; end if;
  if not public.kr8_photos_ok(p_photos) then raise exception 'KR8_BAD_PHOTOS'; end if;

  v_slug := coalesce(nullif(lower(btrim(p_slug)), ''),
                     left(btrim(regexp_replace(lower(a.venue_name), '[^a-z0-9]+', '-', 'g'), '-'), 32));
  if v_slug !~ '^[a-z0-9-]{3,40}$' then v_slug := 'venue-' || left(md5(a.id::text), 8); end if;
  v_try := v_slug;
  while exists (select 1 from public.kr8_venues where id = v_try) or exists (select 1 from public.kr8_treats where id = v_try) loop
    n := n + 1; v_try := left(v_slug, 36) || '-' || n;
  end loop;
  v_slug := v_try;

  v_pin := public.kr8_new_pin();
  insert into public.kr8_venues (id, application_id, name, name_th, area, district, city, maps_url, hours_en, hours_th,
                                 photos, approved_by, approved_by_label, pin_hash)
  values (v_slug, a.id, btrim(a.venue_name), nullif(btrim(coalesce(p_name_th, '')), ''), p_area, a.district, a.city,
          a.maps_url, v_hen, v_hth, p_photos, auth.uid(), public.kr8_admin_label(),
          extensions.crypt(v_pin, extensions.gen_salt('bf', 8)));
  if v_en is not null then
    insert into public.kr8_treats (id, venue, area, cat, tag, title, price_now, price_was, total, valid_window, img,
                                   venue_id, deal_en, deal_th, hours_en, hours_th, maps_url, photos, district)
    values (v_slug, btrim(a.venue_name), p_area, p_cat, 'Kring partner', v_en, 0, 0, p_total, v_hen, p_photos[1],
            v_slug, v_en, v_th, v_hen, v_hth, a.maps_url, p_photos, a.district);
  end if;
  update public.kr6_venue_applications
     set status = 'approved', reviewed_by = auth.uid(), reviewed_at = now(), approved_venue_id = v_slug,
         district = coalesce(district, p_area)
   where id = a.id;
  return jsonb_build_object('venue_id', v_slug, 'pin', v_pin, 'approved_at', now(), 'approved_by', public.kr8_admin_label(),
                            'line_id', a.line_id, 'owner_name', a.owner_name, 'venue_name', a.venue_name, 'deal_en', v_en, 'deal_th', v_th,
                            'treat', v_en is not null);
end $f$;

create or replace function public.kr8_admin_approve_venue2(p_application uuid, p_area text, p_cat text, p_hours_en text, p_hours_th text, p_photos text[], p_deal_en text default null, p_deal_th text default null, p_name_th text default null, p_practice boolean default false, p_slug text default null)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $f$
declare r jsonb; a public.kr6_venue_applications; ll double precision[]; v public.kr8_venues; v_place uuid; c_lat double precision; c_lng double precision; v_url text;
begin
  if not public.kr8_is_admin() then raise exception 'KR8_ADMIN_ONLY'; end if;
  r := to_jsonb(public.kr8_admin_approve_venue(p_application, p_area, p_cat, p_hours_en, p_hours_th, p_photos, p_deal_en, p_deal_th, p_name_th, 500,
         nullif(left(btrim(regexp_replace(lower(coalesce(p_slug, '')), '[^a-z0-9]+', '-', 'g'), '-'), 32), '')));
  select * into a from public.kr6_venue_applications where id = p_application;
  ll := public.kr8_maps_latlng(a.maps_url);
  update public.kr8_venues
     set practice = coalesce(p_practice, false) or practice,
         daily_cap = least(500, greatest(1, coalesce((a.treat_meta ->> 'daily')::int, 20))),
         lat = coalesce(lat, ll[1]), lng = coalesce(lng, ll[2])
   where id = r ->> 'venue_id'
  returning * into v;
  -- m253: link the venue to a Kring place so members' Reels tagged there show on its page (practice listings stay unlinked)
  if not v.practice then
    v_place := public.kr8_place_match(v.name, v.lat, v.lng);
    if v_place is null and v.name_th is not null then v_place := public.kr8_place_match(v.name_th, v.lat, v.lng); end if;
    if v_place is null then
      if v.lat is not null and public.kr8_in_th(v.lat, v.lng) then c_lat := v.lat; c_lng := v.lng; else select x.lat, x.lng into c_lat, c_lng from public.kr8_area_centre(v.area) x; end if;
      v_url := case when length(v.maps_url) <= 300 then v.maps_url end;
      insert into public.kr8_places (name_en, name_th, area, kr_area, lat, lng, source, status, added_how, maps_url, coords_rough, photo_url, reviewed_at)
      values (left(v.name, 80), left(v.name_th, 80), v.area, v.area, c_lat, c_lng, 'admin', 'live', 'venue', v_url,
              not (v.lat is not null and public.kr8_in_th(v.lat, v.lng)), case when length(v.photos[1]) <= 500 then v.photos[1] end, now())
      on conflict do nothing returning id into v_place;
      if v_place is null then
        select p.id into v_place from public.kr8_places p where lower(p.name_en) = lower(left(v.name, 80))
          and round(p.lat::numeric, 3) = round(c_lat::numeric, 3) and round(p.lng::numeric, 3) = round(c_lng::numeric, 3) limit 1;
      end if;
    end if;
    update public.kr8_venues set place_id = v_place where id = v.id;
  end if;
  return r || jsonb_build_object('practice', coalesce(p_practice, false), 'place_id', v_place);
end $f$;

-- 5. the place's own page (QR sticker target). Same shape as kr8_place_page + "venue".
create or replace function public.kr8_venue_page(p_slug text)
returns jsonb language sql stable security definer set search_path = public, pg_temp as $f$
  with v as (select * from public.kr8_venues where id = lower(btrim(coalesce(p_slug, ''))) and status = 'live'),
  pl as (select p.* from public.kr8_places p join v on p.id = v.place_id),
  t as (select t.id, t.deal_en, t.deal_th, t.img from public.kr8_treats t join v on t.venue_id = v.id
        where t.active and (t.ends_at is null or t.ends_at > now()) order by t.created_at desc limit 1),
  rl as (
    select po.id, po.poster_path, po.video_path, po.likes_count, po.created_at, po.here_until, po.author, m.first_name, m.photo
    from public.kr8_posts po join public.kr8_members m on m.user_id = po.author
    where (po.venue_id = (select id from v)
           or po.id in (select pp.post_id from public.kr8_post_places pp where pp.place_id = (select place_id from v)))
      and not po.hidden and po.kind = 'reel' and po.status = 'approved' and not public.kr8_test_hidden(auth.uid(), po.author)
      and (auth.uid() is null or not public.kr8_is_blocked(auth.uid(), po.author))
  )
  select case when not exists (select 1 from v) then null else jsonb_build_object(
    'place', (select jsonb_build_object('id', coalesce(pl.id::text, v.id), 'name_en', v.name, 'name_th', v.name_th, 'area', v.area,
                                        'kr_area', coalesce(pl.kr_area, v.area), 'lat', coalesce(v.lat, pl.lat), 'lng', coalesce(v.lng, pl.lng),
                                        'photo_url', coalesce(v.photos[1], pl.photo_url), 'photo_credit', null)
              from v left join pl on true),
    'venue', (select jsonb_build_object('id', v.id, 'place_id', v.place_id, 'maps_url', v.maps_url, 'kind', a.kind,
                                        'treat', (select jsonb_build_object('id', t.id, 'deal_en', t.deal_en, 'deal_th', t.deal_th, 'img', t.img) from t))
              from v left join public.kr6_venue_applications a on a.id = v.application_id),
    'reels_count', (select count(*) from rl),
    'here_now', coalesce((select public.kr8_place_here_n(v.place_id) from v where v.place_id is not null), 0),
    'faces', case when auth.uid() is null then '[]'::jsonb else coalesce((select jsonb_agg(f.photo) from (
               select distinct on (author) author, photo from rl where here_until > now() and photo is not null order by author, created_at desc limit 4) f), '[]'::jsonb) end,
    'top', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'poster_path', poster_path, 'video_path', video_path, 'likes', likes_count, 'name', first_name) order by likes_count desc, created_at desc)
                     from (select * from rl order by likes_count desc, created_at desc limit 18) x), '[]'::jsonb),
    'recent', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'poster_path', poster_path, 'video_path', video_path, 'likes', likes_count, 'name', first_name) order by created_at desc)
                        from (select * from rl order by created_at desc limit 18) x), '[]'::jsonb)
  ) end
$f$;
revoke all on function public.kr8_venue_page(text) from public;
grant execute on function public.kr8_venue_page(text) to anon, authenticated;

-- 6. sign-ups per café from its QR (src_code = 'v_<venue id>')
create or replace function public.kr8_admin_venue_signups()
returns table(venue_id text, name text, signups bigint, face_checked bigint, last_at timestamptz)
language plpgsql stable security definer set search_path = public, pg_temp as $f$
begin
  if not public.kr8_is_admin() then raise exception 'KR8_ADMIN_ONLY'; end if;
  return query
    select v.id, v.name, count(m.user_id), count(m.user_id) filter (where coalesce(m.verified, false)), max(m.created_at)
    from public.kr8_venues v left join public.kr8_members m on m.src_code = 'v_' || v.id and not public.kr8_is_test_member(m.user_id)
    group by v.id, v.name order by 3 desc, 2;
end $f$;
revoke all on function public.kr8_admin_venue_signups() from public, anon;
grant execute on function public.kr8_admin_venue_signups() to authenticated;

-- 7. new-application mail: works with no contact name / no treat; QA test rows ("QA TEST …") never mail or ping the founder
create or replace function public.kr8_queue_application_mail()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $f$
begin
  insert into public.kr8_outbox (kind, ref_id, subject, body_text)
  values ('application', new.id,
          'New Kring partner: ' || new.venue_name || ' (' || coalesce(new.kind, new.category) || ', ' || coalesce(new.district, new.city) || ')',
          'New partner application' || E'\n\n' ||
          'Place: ' || new.venue_name || E'\n' ||
          'Type: ' || coalesce(new.kind, new.category) || E'\n' ||
          'Area: ' || coalesce(new.district, 'not asked (set at approval)') || E'\n' ||
          'Contact: ' || coalesce(new.owner_name, '–') || ' · LINE ' || coalesce(new.line_id, '–') || ' · phone ' || coalesce(new.phone, '–') || E'\n' ||
          'Treat (their words): ' || coalesce(new.treat_text, '฿' || new.band1_discount_thb || ' off ฿' || new.band1_min_bill_thb || '+',
                                              case when new.kind is not null then 'No treat for now (just listing)' else 'set at approval' end) || E'\n' ||
          'Google Maps: ' || new.maps_url || E'\n' ||
          'Recruiter code: ' || coalesce(new.referral_host_code, '–') || E'\n\n' ||
          'Approve or reject: https://kringapp.com/app/admin.html (Pending tab)');
  return new;
end $f$;
drop trigger kr8_application_mail on public.kr6_venue_applications;
create trigger kr8_application_mail after insert on public.kr6_venue_applications for each row
  when (new.venue_name !~* '^QA TEST ') execute function public.kr8_queue_application_mail();
drop trigger kr8_notify_founder_application on public.kr6_venue_applications;
create trigger kr8_notify_founder_application after insert on public.kr6_venue_applications for each row
  when (new.venue_name !~* '^QA TEST ') execute function public.kr8_notify_founder();

commit;
