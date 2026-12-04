-- m308 (5 Dec, overnight iPhone QA #9): a signed-out visitor taps a member's name or photo on a Reel → that member's public card.
-- kr8_feed_ranked keeps author ids away from signed-out phones; this answers for ONE Reel at a time: the author of a visible,
-- approved Reel (the same member kr8_profile already shows to visitors). Nothing else is returned. Read only.
create or replace function public.kr8_reel_author(p_post uuid)
returns uuid
language sql stable security definer
set search_path = public, pg_temp
as $$
  select p.author
  from public.kr8_posts p
  join public.kr8_members m on m.user_id = p.author
  where p.id = p_post and p.kind = 'reel' and not p.hidden and p.status = 'approved'
  limit 1
$$;
revoke all on function public.kr8_reel_author(uuid) from public;
grant execute on function public.kr8_reel_author(uuid) to anon, authenticated;
