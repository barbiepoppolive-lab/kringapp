-- m292 (3 Dec): "host of the week" for invite landings. Applied in release2-4dec (founder 4 Dec 17:23 "Go extras").
-- release2 review: banned members (kr8_prize_bans scope 'all') never shown, as host or as one of the host's friends; friends also need promo_ok.
-- A signed-out visitor with no ?ref= gets a real member as the inviter: the poster of the Reel they opened (p_post), else one of the first 5
-- ELIGIBLE members on this week's board, rotated by p_seed (the visitor's anonymous id, so the same visitor keeps the same host).
-- Eligible = face-verified, not ghost, not minor-held, promo_ok (consent to be shown), has a real face photo, no live amber/red protect flag,
-- has an approved visible Reel with a poster and video; never member #98 (Nes, no consent). Returns first name + photo + the Reel paths only.
-- Deliberately callable by anon (like kr8_ref_card): the landing is shown before sign-in. Nothing else about the member is returned.
begin;
create or replace function public.kr8_host_of_week(p_seed int default 0, p_post uuid default null)
 returns jsonb language plpgsql stable security definer set search_path to 'public', 'pg_temp'
as $function$
declare r jsonb;
begin
  with ok as (
    select m.user_id, m.member_no, m.first_name, m.photo
      from public.kr8_members m
     where coalesce(m.verified, false) and not coalesce(m.ghost, false) and coalesce(m.promo_ok, false)
       and m.member_no is distinct from 98
       and not public.kr8_minor_held(m.user_id)
       and length(coalesce(m.photo, '')) between 1 and 150000 and coalesce(btrim(m.first_name), '') <> ''
       and not exists (select 1 from public.kr8_protect_flags f where f.user_id = m.user_id and f.dismissed_at is null and f.severity <> 'grey')
       and not exists (select 1 from public.kr8_prize_bans b where b.user_id = m.user_id and b.scope = 'all')
  ), reel as (
    select distinct on (p.author) p.author, p.id as post_id, p.poster_path, p.video_path
      from public.kr8_posts p
     where p.kind = 'reel' and p.status = 'approved' and not coalesce(p.hidden, false) and not coalesce(p.feed_off, false)
       and p.member_deleted_at is null and p.poster_path is not null and p.video_path like '%.mp4'
       and (p_post is null or p.id = p_post)
     order by p.author, p.created_at desc
  ), pool as (
    select o.*, rl.post_id, rl.poster_path, rl.video_path, w.rk,
           row_number() over (order by w.rk) as n
      from ok o join reel rl on rl.author = o.user_id
      left join public.kr8_week_board_cache w on w.member_id = o.user_id and not w.is_test
     where p_post is not null or w.rk is not null
  ), pick as (
    select * from pool
     where case when p_post is not null then true else n <= 5 and n - 1 = abs(coalesce(p_seed, 0)) % least(5, (select count(*) from pool)) end
     limit 1
  ), f as (
    select fm.first_name, fm.photo, fm.created_at from public.kr8_members fm, pick u
     where lower(coalesce(fm.ref_code, '')) in ('k' || lpad(u.member_no::text, 5, '0'), 'host-' || u.member_no::text)
       and fm.user_id <> u.user_id and coalesce(fm.verified, false) and not coalesce(fm.ghost, false) and not public.kr8_minor_held(fm.user_id)
       and coalesce(fm.promo_ok, false) and fm.member_no is distinct from 98 and not exists (select 1 from public.kr8_prize_bans b where b.user_id = fm.user_id and b.scope = 'all')
       and length(coalesce(fm.photo, '')) between 1 and 150000 and coalesce(btrim(fm.first_name), '') <> ''
  )
  select jsonb_build_object('member_no', u.member_no, 'name', u.first_name, 'photo', u.photo, 'ref', 'host-' || u.member_no,
           'post_id', u.post_id, 'poster_path', u.poster_path, 'video_path', u.video_path,
           'friends', coalesce((select jsonb_agg(jsonb_build_object('name', x.first_name, 'photo', x.photo) order by x.created_at desc)
                                  from (select * from f order by created_at desc limit 2) x), '[]'::jsonb),
           'friends_n', (select count(*)::int from f))
    into r from pick u;
  return r;   -- null when nobody qualifies (the app then shows no landing)
end $function$;
revoke execute on function public.kr8_host_of_week(int, uuid) from public;
grant execute on function public.kr8_host_of_week(int, uuid) to anon, authenticated;
commit;
