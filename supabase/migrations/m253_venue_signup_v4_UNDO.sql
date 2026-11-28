-- UNDO for m253 (café sign-up revamp). Puts the database back to the pre-m253 form/approval rules.
-- Rows made by the new form stay (constraints come back NOT VALID so they are not rejected); Kring places created at
-- approval (kr8_places.added_how = 'venue') also stay, they are ordinary places members can tag.
begin;
drop function if exists public.kr8_apply_venue4(text, text, text, text, text, text, integer, text, text, text);
drop function if exists public.kr8_venue_page(text);
drop function if exists public.kr8_admin_venue_signups();
alter table public.kr8_venues drop column if exists place_id;

update public.kr6_venue_applications set owner_name = 'not asked' where owner_name is null;
alter table public.kr6_venue_applications alter column owner_name set not null;
alter table public.kr6_venue_applications drop constraint kr6_venue_applications_owner_name_check;
alter table public.kr6_venue_applications add constraint kr6_venue_applications_owner_name_check
  check ((char_length(btrim(owner_name)) >= 2) and (char_length(btrim(owner_name)) <= 80)) not valid;
alter table public.kr6_venue_applications drop constraint kr6_venue_applications_category_check;
alter table public.kr6_venue_applications add constraint kr6_venue_applications_category_check
  check (category = any (array['cafe','dessert','casual','restaurant','rooftop','studio','experience','stay'])) not valid;
alter table public.kr6_venue_applications drop constraint kr6_venue_applications_kind_check;
alter table public.kr6_venue_applications add constraint kr6_venue_applications_kind_check
  check (kind is null or kind = any (array['cafe','restaurant','dessert','stay'])) not valid;
alter table public.kr6_venue_applications drop constraint kr6_venue_applications_check1;
alter table public.kr6_venue_applications add constraint kr6_venue_applications_check1 check (
  ((kind is not null) and (treat_text is not null) and (band1_discount_thb is null) and (band1_min_bill_thb is null))
  or ((band = 1) and (((band1_discount_thb = 200) and (band1_min_bill_thb = 600)) or ((band1_discount_thb = 250) and (band1_min_bill_thb = 800)) or ((band1_discount_thb = 300) and (band1_min_bill_thb = 1000))))
  or ((band = any (array[2, 3])) and (band1_discount_thb is null) and (band1_min_bill_thb is null))) not valid;

drop trigger kr8_application_mail on public.kr6_venue_applications;
create trigger kr8_application_mail after insert on public.kr6_venue_applications for each row execute function public.kr8_queue_application_mail();
drop trigger kr8_notify_founder_application on public.kr6_venue_applications;
create trigger kr8_notify_founder_application after insert on public.kr6_venue_applications for each row execute function public.kr8_notify_founder();

-- original function bodies (saved 28 Nov before m253)
CREATE OR REPLACE FUNCTION public.kr8_admin_approve_venue(p_application uuid, p_area text, p_cat text, p_hours_en text, p_hours_th text, p_photos text[], p_deal_en text DEFAULT NULL::text, p_deal_th text DEFAULT NULL::text, p_name_th text DEFAULT NULL::text, p_total integer DEFAULT 500, p_slug text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare a public.kr6_venue_applications; v_slug text; v_try text; n int := 1; v_pin text; v_en text; v_th text; v_thai boolean;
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
  if v_en is null and v_th is null then raise exception 'KR8_DEAL_TEXT_REQUIRED'; end if;
  v_en := coalesce(v_en, v_th);
  v_th := coalesce(v_th, v_en);
  if not public.kr8_deal_words_ok(v_en) or not public.kr8_deal_words_ok(v_th)
     or not public.kr8_deal_words_ok(p_hours_en) or not public.kr8_deal_words_ok(p_hours_th) then
    raise exception 'KR8_DEAL_WORDS';
  end if;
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
          a.maps_url, btrim(p_hours_en), btrim(p_hours_th), p_photos, auth.uid(), public.kr8_admin_label(),
          extensions.crypt(v_pin, extensions.gen_salt('bf', 8)));
  insert into public.kr8_treats (id, venue, area, cat, tag, title, price_now, price_was, total, valid_window, img,
                                 venue_id, deal_en, deal_th, hours_en, hours_th, maps_url, photos, district)
  values (v_slug, btrim(a.venue_name), p_area, p_cat, 'Kring partner', v_en, 0, 0, p_total, btrim(p_hours_en), p_photos[1],
          v_slug, v_en, v_th, btrim(p_hours_en), btrim(p_hours_th), a.maps_url, p_photos, a.district);
  update public.kr6_venue_applications
     set status = 'approved', reviewed_by = auth.uid(), reviewed_at = now(), approved_venue_id = v_slug
   where id = a.id;
  return jsonb_build_object('venue_id', v_slug, 'pin', v_pin, 'approved_at', now(), 'approved_by', public.kr8_admin_label(),
                            'line_id', a.line_id, 'owner_name', a.owner_name, 'venue_name', a.venue_name, 'deal_en', v_en, 'deal_th', v_th);
end $function$
;

CREATE OR REPLACE FUNCTION public.kr8_admin_approve_venue2(p_application uuid, p_area text, p_cat text, p_hours_en text, p_hours_th text, p_photos text[], p_deal_en text DEFAULT NULL::text, p_deal_th text DEFAULT NULL::text, p_name_th text DEFAULT NULL::text, p_practice boolean DEFAULT false, p_slug text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare r jsonb; a public.kr6_venue_applications; ll double precision[];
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
   where id = r ->> 'venue_id';
  return r || jsonb_build_object('practice', coalesce(p_practice, false));
end $function$
;

CREATE OR REPLACE FUNCTION public.kr8_queue_application_mail()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  insert into public.kr8_outbox (kind, ref_id, subject, body_text)
  values ('application', new.id,
          'New Kring partner: ' || new.venue_name || ' (' || coalesce(new.kind, new.category) || ', ' || coalesce(new.district, new.city) || ')',
          'New partner application' || E'\n\n' ||
          'Place: ' || new.venue_name || E'\n' ||
          'Type: ' || coalesce(new.kind, new.category) || E'\n' ||
          'Area: ' || coalesce(new.district, '') || E'\n' ||
          'Contact: ' || new.owner_name || ' · LINE ' || coalesce(new.line_id, '–') || ' · phone ' || coalesce(new.phone, '–') || E'\n' ||
          'Treat (their words): ' || coalesce(new.treat_text, '฿' || new.band1_discount_thb || ' off ฿' || new.band1_min_bill_thb || '+', 'set at approval') || E'\n' ||
          'Google Maps: ' || new.maps_url || E'\n' ||
          'Recruiter code: ' || coalesce(new.referral_host_code, '–') || E'\n\n' ||
          'Approve or reject: https://kringapp.com/app/admin.html (Pending tab)');
  return new;
end $function$
;
commit;
