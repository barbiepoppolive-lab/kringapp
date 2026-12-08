-- m329 (8 Dec 2026, first-visit tour; NOT APPLIED, review first). Three small, additive pieces. UNDO: m329_first_visit_tour_UNDO.sql.
-- 1) kr8_log_client: signed-out visitors may now also log kind 'tour' (the tour funnel: tour_land_view, tour_take_look, tour_skip, tour_step_1..5,
--    tour_vote, soft_ask_view, join_click, later_click, and (parrot tour) tour_segment, tour_lead, bubble_view; detail "v=<a|b|c>;ref=<code|->;n=<step>;seg=<invite|thai|traveller>;lead=<kaew|mango>[;s=<stop>]"). Cap: 40 tour rows per device and 120 per IP hash per hour.
--    The old 'join_prompt' rule is unchanged except that tour rows no longer use up its 12-an-hour budget.
-- 2) link_visits.via accepts 'join': the page counter (index.html) used to drop the query string, so ?join=1 opens were invisible. It now tags them.
-- 3) kr8_ref_latest_post(p_code): the inviter's newest public approved Reel id (same eligibility as the host of the week), anon-callable, id only.
begin;
CREATE OR REPLACE FUNCTION public.kr8_log_client(p_kind text, p_code text DEFAULT NULL::text, p_detail text DEFAULT NULL::text, p_ua text DEFAULT NULL::text, p_did text DEFAULT NULL::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare uid uuid := auth.uid(); ip text; d text := nullif(left(btrim(coalesce(p_did, '')), 64), '');
begin
  if p_kind is null or p_kind !~ '^[a-z_]{2,30}$' then return; end if;
  if d is not null and d !~ '^[A-Za-z0-9-]{16,64}$' then d := null; end if;
  begin ip := public.kr8_caller_ip_hash(); exception when others then ip := null; end;   -- live-only helper; never blocks the log
  if uid is null then
    -- visitors (not signed in) may only log the join sheet and the tour, with a device id, a few times an hour
    if p_kind not in ('join_prompt', 'tour') or d is null or coalesce(p_code, '') !~ '^[a-z0-9_]{2,20}$' then return; end if;
    if p_kind = 'join_prompt' then
      if p_code !~ '^[a-z_]{2,20}$' then return; end if;
      if (select count(*) from public.kr8_client_events where user_id is null and kind = 'join_prompt' and did = d and created_at > now() - interval '1 hour') >= 12 then return; end if;
      if ip is not null and (select count(*) from public.kr8_client_events where user_id is null and kind = 'join_prompt' and ip_hash = ip and created_at > now() - interval '1 hour') >= 40 then return; end if;
    else
      if p_code !~ '^(tour_land_view|tour_take_look|tour_skip|tour_step_[1-5]|tour_vote|soft_ask_view|join_click|later_click|tour_segment|tour_lead|bubble_view)$' then return; end if;
      if (select count(*) from public.kr8_client_events where user_id is null and kind = 'tour' and did = d and created_at > now() - interval '1 hour') >= 40 then return; end if;
      if ip is not null and (select count(*) from public.kr8_client_events where user_id is null and kind = 'tour' and ip_hash = ip and created_at > now() - interval '1 hour') >= 120 then return; end if;
    end if;
    insert into public.kr8_client_events (user_id, kind, code, detail, ua, did, ip_hash)
    values (null, p_kind, left(p_code, 20), left(p_detail, 120), left(p_ua, 160), d, ip);
    return;
  end if;
  if (select count(*) from public.kr8_client_events where user_id = uid and created_at > now() - interval '1 hour') >= 60 then return; end if;
  insert into public.kr8_client_events (user_id, kind, code, detail, ua, did, ip_hash)
  values (uid, p_kind, left(p_code, 60), left(p_detail, 300), left(p_ua, 160), d, ip);
end $function$;
revoke execute on function public.kr8_log_client(text,text,text,text,text) from public;
grant execute on function public.kr8_log_client(text,text,text,text,text) to anon, authenticated;

alter table public.link_visits drop constraint if exists link_visits_via_check;
alter table public.link_visits add constraint link_visits_via_check check (via is null or via in ('reel', 'ask', 'install', 'join'));

-- the invite code is "k" + the member number (k00114) or a name-style code; only the number form is resolved here
create or replace function public.kr8_ref_latest_post(p_code text)
 returns uuid language plpgsql stable security definer set search_path to 'public', 'pg_temp'
as $function$
declare no int; r uuid;
begin
  if p_code is null or lower(p_code) !~ '^k[0-9]{5,7}$' then return null; end if;
  no := substr(lower(p_code), 2)::int;
  select p.id into r
    from public.kr8_members m
    join public.kr8_posts p on p.author = m.user_id
   where m.member_no = no and m.member_no is distinct from 98
     and coalesce(m.verified, false) and not coalesce(m.ghost, false) and coalesce(m.promo_ok, false)
     and not public.kr8_minor_held(m.user_id)
     and p.kind = 'reel' and p.status = 'approved' and not coalesce(p.hidden, false) and not coalesce(p.feed_off, false)
     and p.member_deleted_at is null and p.poster_path is not null and p.video_path like '%.mp4'
   order by p.created_at desc limit 1;
  return r;
end $function$;
revoke execute on function public.kr8_ref_latest_post(text) from public;
grant execute on function public.kr8_ref_latest_post(text) to anon, authenticated;
commit;
