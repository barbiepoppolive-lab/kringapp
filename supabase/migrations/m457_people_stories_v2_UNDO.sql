drop function if exists public.kr8_people_story_groups();
drop function if exists public.kr8_people_story_posts(uuid, int, text);
drop function if exists public.kr8_people_stories(int);
drop function if exists public.kr8_story_member_ok(uuid, uuid);
-- m456 People stories (16 Dec 2026, founder): a round-avatar row on People made from members' approved PHOTO posts of the last 48 h.
-- Two read-only RPCs. No tables, no data change. Undo: m456_people_stories_UNDO.sql.
-- Same rules as the People list + Feed: verified, promo_ok, not ghost/team/test/minor-held/fake-red, not blocked (either way), not hidden/feed_off/deleted, not reported-and-open.
create or replace function public.kr8_people_stories(p_hours int default 48) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare uid uuid := auth.uid(); h int := least(greatest(coalesce(p_hours, 48), 1), 72);
begin
  if uid is null then raise exception 'KR8_SIGN_IN'; end if;
  return coalesce((
    select jsonb_agg(x.j order by x.last_at desc) from (
      select max(p.created_at) last_at, jsonb_build_object('author_id', p.author, 'name', m.first_name, 'photo', coalesce(nullif(m.photo_thumb, ''), nullif(m.photo, '')),
             'verified', true, 'mine', p.author = uid, 'n', count(*), 'last_id', (array_agg(p.id order by p.created_at desc))[1], 'at', max(p.created_at)) j
      from public.kr8_posts p join public.kr8_members m on m.user_id = p.author
      where p.kind = 'photo' and p.status = 'approved' and not coalesce(p.hidden, false) and not coalesce(p.feed_off, false) and p.member_deleted_at is null
        and p.created_at > now() - make_interval(hours => h)
        and coalesce(m.verified, false) and coalesce(m.promo_ok, false) and not coalesce(m.ghost, false)
        and not public.kr8_is_team(p.author) and not public.kr8_minor_held(p.author) and not public.kr8_is_test_member(p.author)
        and public.kr8_fake_level(p.author) <> 'red' and not public.kr8_test_hidden(uid, p.author)
        and not public.kr8_is_blocked(uid, p.author) and not public.kr8_is_blocked(p.author, uid)
        and not exists (select 1 from public.kr8_post_hidden hh where hh.user_id = uid and hh.post_id = p.id)
        and not exists (select 1 from public.kr8_reports r where r.post_id = p.id and r.handled_at is null)
      group by p.author, m.first_name, m.photo_thumb, m.photo
      order by max(p.created_at) desc limit 20) x), '[]'::jsonb);
end $$;

create or replace function public.kr8_people_story_posts(p_author uuid, p_hours int default 48) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare uid uuid := auth.uid(); h int := least(greatest(coalesce(p_hours, 48), 1), 72);
begin
  if uid is null then raise exception 'KR8_SIGN_IN'; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('id', p.id, 'photo', p.photo, 'body', left(p.body, 140), 'at', p.created_at) order by p.created_at)
    from (select * from public.kr8_posts q where q.author = p_author and q.kind = 'photo' and q.status = 'approved' and not coalesce(q.hidden, false)
            and not coalesce(q.feed_off, false) and q.member_deleted_at is null and q.created_at > now() - make_interval(hours => h)
            and not exists (select 1 from public.kr8_post_hidden hh where hh.user_id = uid and hh.post_id = q.id)
            and not exists (select 1 from public.kr8_reports r where r.post_id = q.id and r.handled_at is null)
          order by q.created_at desc limit 4) p
    join public.kr8_members m on m.user_id = p.author
    where coalesce(m.verified, false) and coalesce(m.promo_ok, false) and not coalesce(m.ghost, false)
      and not public.kr8_is_team(p.author) and not public.kr8_minor_held(p.author) and not public.kr8_is_test_member(p.author)
      and public.kr8_fake_level(p.author) <> 'red' and not public.kr8_test_hidden(uid, p.author)
      and not public.kr8_is_blocked(uid, p.author) and not public.kr8_is_blocked(p.author, uid)), '[]'::jsonb);
end $$;
revoke all on function public.kr8_people_stories(int), public.kr8_people_story_posts(uuid, int) from public, anon;
grant execute on function public.kr8_people_stories(int), public.kr8_people_story_posts(uuid, int) to authenticated;
