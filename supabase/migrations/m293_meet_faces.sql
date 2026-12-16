-- m293 (3 Dec): "people you could meet" faces on the invite landing. Applied in release2-4dec (founder 4 Dec 17:23 "Go extras").
-- release2 review: banned members (kr8_prize_bans scope 'all') never shown.
-- 5 real members: face-verified, adult, consent (promo_ok), real face photo, not ghost, never #98. A mix of women and men (3 + 2, filled from the other
-- group if short), preferring members active in the last 24 h, rotated by p_seed. Returns ONLY the photo and whether the member is really online
-- (active in the last 10 minutes): no name, no id, no gender. Callable by anon (the landing is shown before sign-in).
begin;
create or replace function public.kr8_meet_faces(p_seed int default 0)
 returns jsonb language sql stable security definer set search_path to 'public', 'pg_temp'
as $function$
  with ok as (
    select m.photo, m.gender, m.last_active_at,
           row_number() over (partition by (m.gender = 'male') order by (m.last_active_at > now() - interval '24 hours') desc nulls last,
                              md5(m.user_id::text || coalesce(p_seed, 0)::text)) as g_rank,
           row_number() over (order by (m.last_active_at > now() - interval '24 hours') desc nulls last, md5(m.user_id::text || coalesce(p_seed, 0)::text)) as any_rank
      from public.kr8_members m
     where coalesce(m.verified, false) and not coalesce(m.ghost, false) and coalesce(m.promo_ok, false) and m.member_no is distinct from 98
       and not public.kr8_minor_held(m.user_id) and length(coalesce(m.photo, '')) between 1 and 150000 and coalesce(btrim(m.first_name), '') <> ''
       and not exists (select 1 from public.kr8_prize_bans b where b.user_id = m.user_id and b.scope = 'all')
  ), pick as (
    select *, case when gender = 'male' and g_rank <= 2 then 0 when gender = 'female' and g_rank <= 3 then 1 else 2 end as tier from ok
  ), five as (
    select photo, (last_active_at > now() - interval '10 minutes') as online from pick order by tier, any_rank limit 5
  )
  select coalesce(jsonb_agg(jsonb_build_object('photo', photo, 'online', coalesce(online, false)) order by random()), '[]'::jsonb) from five
$function$;
revoke execute on function public.kr8_meet_faces(int) from public;
grant execute on function public.kr8_meet_faces(int) to anon, authenticated;
commit;
