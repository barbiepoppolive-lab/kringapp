-- m290 (3 Dec): "Locals' pick" on the Deals tab. FILE ONLY, NOT APPLIED. Apply after the founder says go.
-- Returns up to 6 real, approved, visible Reels (one per member) tagged with a place, from adult members who said promo_ok.
-- The client matches place_en to a deal and signs poster_path from kr8-reels (private bucket) the way the Feed already does.
-- No quote is invented: the client shows a trimmed real caption or "Seen in <name>'s Reel".
begin;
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
commit;
