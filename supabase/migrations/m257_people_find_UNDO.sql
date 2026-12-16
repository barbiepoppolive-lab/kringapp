-- UNDO m257: back to the m256 versions (kr8_people_find removed, kr8_people_extras2 as in m256).
drop function if exists public.kr8_people_find(text, boolean, boolean, boolean, boolean, boolean, text, text, text, text[], text, uuid[], integer, integer);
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
         m.gender,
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
