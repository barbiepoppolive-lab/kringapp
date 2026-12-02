-- m283 (2 Dec 2026, founder order 22:53 IST): aura "days away" no longer reads a missing last_active_at as day 0.
-- Ghost accounts never set last_active_at, so the founder's own card (face check + photo done) showed Level 0.
-- Away is now measured from the latest of last_active_at, the auth sign-in time and the card's created_at.
-- Checked before applying: no non-ghost member's level changes (only 1 ghost card). UNDO: _m/m283_aura_away_UNDO.sql
begin;
CREATE OR REPLACE FUNCTION public.kr8_aura(p_user uuid)
 RETURNS integer
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select greatest(0,
           (case when coalesce(m.verified, false) then 1 else 0 end)
         + (case when m.photo is not null and left(m.photo, 200) !~ 'icon-512' and m.photo_check is distinct from 'no_face' then 1 else 0 end)
         + (case when btrim(coalesce(m.bio, '')) <> '' then 1 else 0 end)
         + (case when exists (select 1 from public.kr8_task_vote_picks v where v.day = public.kr8_bkk_day() and v.member_id = m.user_id) then 1 else 0 end)
         + (case when exists (select 1 from public.kr8_posts p where p.author = m.user_id and p.kind = 'reel' and p.status = 'approved'
                                and not coalesce(p.hidden, false) and p.created_at > now() - interval '7 days') then 1 else 0 end)
         - greatest(0, floor(extract(epoch from (now() - greatest(m.last_active_at, (select u.last_sign_in_at from auth.users u where u.id = m.user_id), m.created_at))) / 86400)::int - 3))
  from public.kr8_members m where m.user_id = p_user
$function$;

CREATE OR REPLACE FUNCTION public.kr8_aura_parts(p_user uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select jsonb_build_object('face', f, 'photo', ph, 'bio', bi, 'vote', vo, 'reel', re, 'away', aw,
           'level', greatest(0, least(5, f::int + ph::int + bi::int + vo::int + re::int) - aw))
  from (
    select coalesce(m.verified, false) f,
           (m.photo is not null and left(m.photo, 200) !~ 'icon-512' and m.photo_check is distinct from 'no_face') ph,
           btrim(coalesce(m.bio, '')) <> '' bi,
           exists (select 1 from public.kr8_task_vote_picks v where v.day = public.kr8_bkk_day() and v.member_id = m.user_id) vo,
           exists (select 1 from public.kr8_posts p where p.author = m.user_id and p.kind = 'reel' and p.status = 'approved'
                     and not coalesce(p.hidden, false) and p.created_at > now() - interval '7 days') re,
           greatest(0, floor(extract(epoch from (now() - greatest(m.last_active_at, (select u.last_sign_in_at from auth.users u where u.id = m.user_id), m.created_at))) / 86400)::int - 3) aw
    from public.kr8_members m where m.user_id = p_user
  ) x
$function$;
revoke execute on function public.kr8_aura(uuid), public.kr8_aura_parts(uuid) from public, anon, authenticated;
commit;
