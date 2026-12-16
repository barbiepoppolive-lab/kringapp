-- m281 (2 Dec 2026, founder ask): the admin's People tab shows exactly what members see.
-- kr8_people_find + kr8_people_find2 only: the three `adm or` bypasses are removed (under-18 hold kr8_minor_held,
-- photo_check 'no_face', ghost). Every other line is the live definition unchanged (m280 gender line, blocking,
-- kr8_test_hidden test-member logic, admin still allowed without a member row). Grants unchanged (create or replace keeps them).
-- Admin-panel functions are not touched. UNDO: _m/m281_people_admin_same_UNDO.sql
begin;
CREATE OR REPLACE FUNCTION public.kr8_people_find2(p_show text DEFAULT NULL::text, p_online boolean DEFAULT false, p_more boolean DEFAULT false, p_new boolean DEFAULT false, p_clips boolean DEFAULT false, p_near boolean DEFAULT false, p_lang text DEFAULT NULL::text, p_int text DEFAULT NULL::text, p_q text DEFAULT NULL::text, p_q_ints text[] DEFAULT NULL::text[], p_who text DEFAULT NULL::text, p_have uuid[] DEFAULT NULL::uuid[], p_limit integer DEFAULT 60, p_offset integer DEFAULT 0, p_only uuid[] DEFAULT NULL::uuid[], p_ids_only boolean DEFAULT false)
 RETURNS TABLE(user_id uuid, first_name text, photo text, langs text[], bio text, area text, who text, here boolean, verified boolean, interests text[], reels integer, badges text[], last_rank integer, gender text, open_to text[], is_new boolean, active boolean, total integer)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare uid uuid := auth.uid(); adm boolean; myarea text; q text; lim int; off int;
begin
  if uid is null then raise exception 'unauthenticated'; end if;
  adm := public.kr8_is_admin();
  if not adm and not exists (select 1 from public.kr8_members me where me.user_id = uid) then return; end if;
  if p_show is not null and p_show not in ('female', 'male', 'kathoey') then raise exception 'KR8_BAD_FILTER'; end if;
  if p_who is not null and p_who not in ('local', 'traveller') then raise exception 'KR8_BAD_FILTER'; end if;
  lim := case when coalesce(p_ids_only, false) then 2000 else least(greatest(coalesce(p_limit, 60), 1), 100) end;   -- m277: the id list comes whole
  off := least(greatest(coalesce(p_offset, 0), 0), 5000);
  q := nullif(lower(btrim(left(coalesce(p_q, ''), 60))), '');
  select lower(btrim(coalesce(me.area, ''))) into myarea from public.kr8_members me where me.user_id = uid;
  return query
  with base as (
    select m.*,
           (select count(*)::int from public.kr8_posts p where p.author = m.user_id and p.kind = 'reel' and not p.hidden and p.status = 'approved') as n_reels
    from public.kr8_members m
    where m.user_id is distinct from uid
      and (p_only is null or m.user_id = any(p_only))   -- m277: one page of a frozen id list
      and not public.kr8_is_blocked(uid, m.user_id)
      and public.kr8_fake_level(m.user_id) <> 'red'                                   -- same exclusions as kr8_people
      and not public.kr8_minor_held(m.user_id)   -- m281: admin sees what members see (no under-18-hold cards)
      and m.photo_check is distinct from 'no_face'   -- m281: admin sees what members see (no faceless photos)
      and not public.kr8_test_hidden(uid, m.user_id)
      and not coalesce(m.ghost, false)   -- m281: admin sees what members see (no ghosts)
      and (p_show is null or coalesce((select pg.gender from public.kr8_people_gender pg where pg.user_id = m.user_id), case when m.show_gender then m.gender end) = p_show)   -- m280: search-only gender (own, photo >=95%, or admin pick); never returned
      and (p_who is null or m.who = p_who)
      and (not coalesce(p_online, false) or m.here_until > now() or m.last_active_at > now() - interval '10 minutes')
      and (not coalesce(p_more, false) or 'more' = any(coalesce(m.open_to, '{}')))
      and (not coalesce(p_new, false) or m.created_at > now() - interval '7 days')
      and (not coalesce(p_near, false) or myarea = '' or lower(btrim(coalesce(m.area, ''))) = myarea)
      and (p_lang is null or exists (select 1 from unnest(coalesce(m.langs, '{}')) l where upper(l) = upper(p_lang)))
      and (p_int is null or p_int = any(coalesce(m.interests, '{}')))
      and (q is null or position(q in lower(coalesce(m.first_name, ''))) > 0 or position(q in lower(coalesce(m.bio, ''))) > 0
           or position(q in lower(array_to_string(coalesce(m.langs, '{}'), ' · '))) > 0
           or coalesce(m.interests, '{}') && coalesce(p_q_ints, '{}'))
  ), f as (
    select b.*, count(*) over () as n from base b where not coalesce(p_clips, false) or b.n_reels > 0
  )
  select f.user_id, case when coalesce(p_ids_only, false) then null else f.first_name end,
         case when coalesce(p_ids_only, false) or f.user_id = any(coalesce(p_have, '{}')) then null else f.photo end,
         f.langs, f.bio, f.area, f.who, coalesce(f.here_until > now(), false), f.verified,
         coalesce(f.interests, '{}'), f.n_reels,
         coalesce((select array_agg(b.badge order by b.granted_at) from public.kr8_member_badges b where b.user_id = f.user_id), '{}'),
         (select w.rank from public.kr8_week_results w where w.member_id = f.user_id and not w.is_test and w.rank between 1 and 8
            and w.week = (select max(x.week) from public.kr8_week_results x where not x.is_test) limit 1),
         case when f.show_gender then f.gender end,
         coalesce(f.open_to, '{}'), coalesce(f.created_at > now() - interval '7 days', false),
         coalesce(f.last_active_at > now() - interval '10 minutes', false), f.n::int
  from f
  order by case when p_only is not null then array_position(p_only, f.user_id) end,   -- m277: keep the frozen order
           coalesce(f.verified, false) desc, (f.photo is null) asc, (f.who = 'traveller') asc,   -- m276: face-checked first; stable for paging
           public.kr8_people_score(f.user_id) desc, f.updated_at desc, f.user_id
  limit lim offset off;
end $function$;

CREATE OR REPLACE FUNCTION public.kr8_people_find(p_show text DEFAULT NULL::text, p_online boolean DEFAULT false, p_more boolean DEFAULT false, p_new boolean DEFAULT false, p_clips boolean DEFAULT false, p_near boolean DEFAULT false, p_lang text DEFAULT NULL::text, p_int text DEFAULT NULL::text, p_q text DEFAULT NULL::text, p_q_ints text[] DEFAULT NULL::text[], p_who text DEFAULT NULL::text, p_have uuid[] DEFAULT NULL::uuid[], p_limit integer DEFAULT 60, p_offset integer DEFAULT 0)
 RETURNS TABLE(user_id uuid, first_name text, photo text, langs text[], bio text, area text, who text, here boolean, verified boolean, interests text[], reels integer, badges text[], last_rank integer, gender text, open_to text[], is_new boolean, active boolean, total integer)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare uid uuid := auth.uid(); adm boolean; myarea text; q text; lim int; off int;
begin
  if uid is null then raise exception 'unauthenticated'; end if;
  adm := public.kr8_is_admin();
  if not adm and not exists (select 1 from public.kr8_members me where me.user_id = uid) then return; end if;
  if p_show is not null and p_show not in ('female', 'male', 'kathoey') then raise exception 'KR8_BAD_FILTER'; end if;
  if p_who is not null and p_who not in ('local', 'traveller') then raise exception 'KR8_BAD_FILTER'; end if;
  lim := least(greatest(coalesce(p_limit, 60), 1), 100);
  off := least(greatest(coalesce(p_offset, 0), 0), 5000);
  q := nullif(lower(btrim(left(coalesce(p_q, ''), 60))), '');
  select lower(btrim(coalesce(me.area, ''))) into myarea from public.kr8_members me where me.user_id = uid;
  return query
  with base as (
    select m.*,
           (select count(*)::int from public.kr8_posts p where p.author = m.user_id and p.kind = 'reel' and not p.hidden and p.status = 'approved') as n_reels
    from public.kr8_members m
    where m.user_id is distinct from uid
      and not public.kr8_is_blocked(uid, m.user_id)
      and public.kr8_fake_level(m.user_id) <> 'red'                                   -- same exclusions as kr8_people
      and not public.kr8_minor_held(m.user_id)   -- m281: admin sees what members see (no under-18-hold cards)
      and m.photo_check is distinct from 'no_face'   -- m281: admin sees what members see (no faceless photos)
      and not public.kr8_test_hidden(uid, m.user_id)
      and not coalesce(m.ghost, false)   -- m281: admin sees what members see (no ghosts)
      and (p_show is null or coalesce((select pg.gender from public.kr8_people_gender pg where pg.user_id = m.user_id), case when m.show_gender then m.gender end) = p_show)   -- m280: search-only gender (own, photo >=95%, or admin pick); never returned
      and (p_who is null or m.who = p_who)
      and (not coalesce(p_online, false) or m.here_until > now() or m.last_active_at > now() - interval '10 minutes')
      and (not coalesce(p_more, false) or 'more' = any(coalesce(m.open_to, '{}')))
      and (not coalesce(p_new, false) or m.created_at > now() - interval '7 days')
      and (not coalesce(p_near, false) or myarea = '' or lower(btrim(coalesce(m.area, ''))) = myarea)
      and (p_lang is null or exists (select 1 from unnest(coalesce(m.langs, '{}')) l where upper(l) = upper(p_lang)))
      and (p_int is null or p_int = any(coalesce(m.interests, '{}')))
      and (q is null or position(q in lower(coalesce(m.first_name, ''))) > 0 or position(q in lower(coalesce(m.bio, ''))) > 0
           or position(q in lower(array_to_string(coalesce(m.langs, '{}'), ' · '))) > 0
           or coalesce(m.interests, '{}') && coalesce(p_q_ints, '{}'))
  ), f as (
    select b.*, count(*) over () as n from base b where not coalesce(p_clips, false) or b.n_reels > 0
  )
  select f.user_id, f.first_name,
         case when f.user_id = any(coalesce(p_have, '{}')) then null else f.photo end,
         f.langs, f.bio, f.area, f.who, coalesce(f.here_until > now(), false), f.verified,
         coalesce(f.interests, '{}'), f.n_reels,
         coalesce((select array_agg(b.badge order by b.granted_at) from public.kr8_member_badges b where b.user_id = f.user_id), '{}'),
         (select w.rank from public.kr8_week_results w where w.member_id = f.user_id and not w.is_test and w.rank between 1 and 8
            and w.week = (select max(x.week) from public.kr8_week_results x where not x.is_test) limit 1),
         case when f.show_gender then f.gender end,
         coalesce(f.open_to, '{}'), coalesce(f.created_at > now() - interval '7 days', false),
         coalesce(f.last_active_at > now() - interval '10 minutes', false), f.n::int
  from f
  order by public.kr8_people_score(f.user_id) desc, f.updated_at desc
  limit lim offset off;
end $function$;

commit;
