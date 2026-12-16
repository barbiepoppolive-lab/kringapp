-- m257 (29 Nov 2026): People tab Variant B, founder fixes.
-- FIX 1: gender is only ever used/returned when the member chose "Show on my card" (show_gender). Hidden = Everyone only.
-- FIX 2: kr8_people_find runs every People filter on the server over ALL listable members (same exclusions as kr8_people),
--        paged (default 60). Photos are only sent for people the phone does not already have (p_have), so a filter change is small.
-- UNDO: m257_people_find_UNDO.sql
create or replace function public.kr8_people_extras2(p_ids uuid[])
 returns table(user_id uuid, interests text[], reels integer, badges text[], last_rank integer,
               gender text, open_to text[], is_new boolean, active boolean)
 language sql stable security definer set search_path to 'public', 'pg_temp'
as $function$
  select m.user_id, coalesce(m.interests, '{}'::text[]),
         (select count(*)::int from public.kr8_posts p where p.author = m.user_id and p.kind = 'reel' and not p.hidden and p.status = 'approved'),
         coalesce((select array_agg(b.badge order by b.granted_at) from public.kr8_member_badges b where b.user_id = m.user_id), '{}'::text[]),
         (select w.rank from public.kr8_week_results w
           where w.member_id = m.user_id and not w.is_test and w.rank between 1 and 8
             and w.week = (select max(x.week) from public.kr8_week_results x where not x.is_test) limit 1),
         case when m.show_gender then m.gender end,                      -- m257: hidden gender never leaves the server
         coalesce(m.open_to, '{}'::text[]),
         coalesce(m.created_at > now() - interval '7 days', false),
         coalesce(m.last_active_at > now() - interval '10 minutes', false)
  from public.kr8_members m
  where auth.uid() is not null
    and (exists (select 1 from public.kr8_members me where me.user_id = auth.uid()) or public.kr8_is_admin())
    and m.user_id = any((coalesce(p_ids, '{}'::uuid[]))[1:200])
    and m.user_id is distinct from auth.uid()
    and not public.kr8_is_blocked(auth.uid(), m.user_id)
$function$;
revoke execute on function public.kr8_people_extras2(uuid[]) from public, anon;
grant execute on function public.kr8_people_extras2(uuid[]) to authenticated;

create or replace function public.kr8_people_find(
  p_show text default null, p_online boolean default false, p_more boolean default false, p_new boolean default false,
  p_clips boolean default false, p_near boolean default false, p_lang text default null, p_int text default null,
  p_q text default null, p_q_ints text[] default null, p_who text default null,
  p_have uuid[] default null, p_limit integer default 60, p_offset integer default 0)
 returns table(user_id uuid, first_name text, photo text, langs text[], bio text, area text, who text, here boolean, verified boolean,
               interests text[], reels integer, badges text[], last_rank integer, gender text, open_to text[], is_new boolean,
               active boolean, total integer)
 language plpgsql stable security definer set search_path to 'public', 'pg_temp'
as $function$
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
      and (adm or not public.kr8_minor_held(m.user_id))
      and (adm or m.photo_check is distinct from 'no_face')
      and not public.kr8_test_hidden(uid, m.user_id)
      and (adm or not coalesce(m.ghost, false))
      and (p_show is null or (m.show_gender and m.gender = p_show))                    -- FIX 1: only a shown gender counts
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
revoke execute on function public.kr8_people_find(text, boolean, boolean, boolean, boolean, boolean, text, text, text, text[], text, uuid[], integer, integer) from public, anon;
grant execute on function public.kr8_people_find(text, boolean, boolean, boolean, boolean, boolean, text, text, text, text[], text, uuid[], integer, integer) to authenticated;
