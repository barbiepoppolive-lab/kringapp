-- m457 People stories v2 (16 Dec 2026): wider pool (photos 7 d, approved Reels 14 d, new verified members 14 d) + up to 3 Go-together group bubbles.
-- Read-only functions. Undo: m457_people_stories_v2_UNDO.sql (restores the m456 functions).
create or replace function public.kr8_story_member_ok(p_viewer uuid, p_author uuid) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists (select 1 from public.kr8_members m where m.user_id = p_author and coalesce(m.verified, false) and coalesce(m.promo_ok, false) and not coalesce(m.ghost, false)
      and m.photo_check is distinct from 'no_face' and coalesce(btrim(m.first_name), '') <> '' and m.member_no is distinct from 98)
    and not public.kr8_is_team(p_author) and not public.kr8_minor_held(p_author) and not public.kr8_is_test_member(p_author)
    and public.kr8_fake_level(p_author) <> 'red' and not public.kr8_test_hidden(p_viewer, p_author)
    and not public.kr8_is_blocked(p_viewer, p_author) and not public.kr8_is_blocked(p_author, p_viewer) $$;
revoke all on function public.kr8_story_member_ok(uuid, uuid) from public, anon, authenticated;

drop function if exists public.kr8_people_stories(int);
create or replace function public.kr8_people_stories(p_hours int default 168) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare uid uuid := auth.uid(); h int := least(greatest(coalesce(p_hours, 168), 1), 336);
begin
  if uid is null then raise exception 'KR8_SIGN_IN'; end if;
  return coalesce((select jsonb_agg(y.j order by y.pri, y.at desc) from (select x.* from (select w.*, row_number() over (partition by w.pri order by w.at desc) rn from (
    select distinct on (c.author) c.pri, c.at, c.j from (
      -- 1 photo posts (7 d)
      select 1 pri, max(p.created_at) at, p.author, jsonb_build_object('k','photo','author_id',p.author,'name',m.first_name,'photo',coalesce(nullif(m.photo_thumb,''),nullif(m.photo,'')),
             'mine',p.author = uid,'n',count(*),'last_id',(array_agg(p.id order by p.created_at desc))[1],'at',max(p.created_at)) j
        from public.kr8_posts p join public.kr8_members m on m.user_id = p.author
       where p.kind = 'photo' and p.status = 'approved' and not coalesce(p.hidden,false) and not coalesce(p.feed_off,false) and p.member_deleted_at is null
         and p.created_at > now() - make_interval(hours => h) and public.kr8_story_member_ok(uid, p.author)
         and not exists (select 1 from public.kr8_post_hidden hh where hh.user_id = uid and hh.post_id = p.id)
         and not exists (select 1 from public.kr8_reports r where r.post_id = p.id and r.handled_at is null)
       group by p.author, m.first_name, m.photo_thumb, m.photo
      union all
      -- 2 approved Reels (14 d), newest per member
      select 2, p.created_at, p.author, jsonb_build_object('k','reel','author_id',p.author,'name',m.first_name,'photo',coalesce(nullif(m.photo_thumb,''),nullif(m.photo,'')),
             'mine',p.author = uid,'n',1,'last_id',p.id,'at',p.created_at,'id',p.id,'poster_path',p.poster_path,'video_path',p.video_path,'body',left(p.body,140),
             'likes',coalesce(p.likes_count,0),
             'liked',exists (select 1 from public.kr8_post_likes l where l.post_id = p.id and l.user_id = uid),
             'saved',exists (select 1 from public.kr8_post_saves s where s.post_id = p.id and s.user_id = uid))
        from (select distinct on (q.author) q.* from public.kr8_posts q where q.kind = 'reel' and q.status = 'approved' and not coalesce(q.hidden,false) and not coalesce(q.feed_off,false)
                 and q.member_deleted_at is null and q.poster_path is not null and q.video_path is not null and q.created_at > now() - interval '14 days' order by q.author, q.created_at desc) p
        join public.kr8_members m on m.user_id = p.author
       where public.kr8_story_member_ok(uid, p.author)
         and not exists (select 1 from public.kr8_post_hidden hh where hh.user_id = uid and hh.post_id = p.id)
         and not exists (select 1 from public.kr8_reports r where r.post_id = p.id and r.handled_at is null)
      union all
      -- 3 recently joined verified members: their card photo ("New on Kring")
      select 3, m.created_at, m.user_id, jsonb_build_object('k','new','author_id',m.user_id,'name',m.first_name,'photo',coalesce(nullif(m.photo_thumb,''),nullif(m.photo,'')),
             'mine',m.user_id = uid,'n',1,'last_id','new-' || m.user_id::text,'at',m.created_at)
        from public.kr8_members m
       where m.created_at > now() - interval '14 days' and length(coalesce(m.photo,'')) between 1 and 150000 and public.kr8_story_member_ok(uid, m.user_id)
    ) c order by c.author, c.pri) w) x
    where x.rn <= (case x.pri when 1 then 12 when 2 then 8 else 8 end)) y), '[]'::jsonb);
end $$;

drop function if exists public.kr8_people_story_posts(uuid, int);
create or replace function public.kr8_people_story_posts(p_author uuid, p_hours int default 168, p_kind text default 'photo') returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare uid uuid := auth.uid(); h int := least(greatest(coalesce(p_hours, 168), 1), 336);
begin
  if uid is null then raise exception 'KR8_SIGN_IN'; end if;
  if not public.kr8_story_member_ok(uid, p_author) then return '[]'::jsonb; end if;
  if p_kind = 'new' then
    return coalesce((select jsonb_build_array(jsonb_build_object('id','card','photo',m.photo,'body',null,'at',m.created_at)) from public.kr8_members m
                      where m.user_id = p_author and length(coalesce(m.photo,'')) between 1 and 150000), '[]'::jsonb);
  end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'photo', p.photo, 'body', left(p.body,140), 'at', p.created_at) order by p.created_at)
    from (select * from public.kr8_posts q where q.author = p_author and q.kind = 'photo' and q.status = 'approved' and not coalesce(q.hidden,false)
            and not coalesce(q.feed_off,false) and q.member_deleted_at is null and q.created_at > now() - make_interval(hours => h)
            and not exists (select 1 from public.kr8_post_hidden hh where hh.user_id = uid and hh.post_id = q.id)
            and not exists (select 1 from public.kr8_reports r where r.post_id = q.id and r.handled_at is null)
          order by q.created_at desc limit 4) p), '[]'::jsonb);
end $$;

-- up to 3 upcoming group bubbles: groups I joined first, then nearest concert / trip home (most joiners) / activity; faces only when I am in (m455 joiners-only rule)
create or replace function public.kr8_people_story_groups() returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'KR8_SIGN_IN'; end if;
  return coalesce((select jsonb_agg(s.j order by s.nx) from (
    select t.nx, jsonb_build_object('slug', t.slug, 'kind', t.kind, 'emoji', t.emoji, 'tag_en', t.tag_en, 'tag_th', t.tag_th, 'title_en', t.title_en, 'title_th', t.title_th,
             'venue_en', t.venue_en, 'venue_th', t.venue_th, 'note_en', t.note_en, 'note_th', t.note_th, 'next_at', t.nx, 'date_only', t.date_only, 'joined', t.joined,
             'faces', case when t.joined then public.kr8_go_group_people(t.slug, 8) else '[]'::jsonb end,
             -- not joined yet: first name + small photo only (the app blurs it); no counts, no women-only joiners, same member rules
             'peek', case when t.joined then '[]'::jsonb else coalesce((select jsonb_agg(jsonb_build_object('user_id', q.user_id, 'first_name', left(btrim(q.first_name), 16), 'photo', q.ph))
                from (select g.user_id, m.first_name, coalesce(m.photo_thumb, m.photo) ph from public.kr8_event_going g join public.kr8_members m on m.user_id = g.user_id
                       where g.event_id = t.id and not coalesce(g.women_only_pref, false) and public.kr8_story_member_ok(uid, g.user_id)
                       order by g.created_at desc limit 6) q), '[]'::jsonb) end) j
    from (select * from (
      select e.*, public.kr8_go_next(e) nx,
             exists (select 1 from public.kr8_event_going g where g.event_id = e.id and g.user_id = uid) joined,
             (select count(*) from public.kr8_event_going g where g.event_id = e.id) cnt,
             row_number() over (partition by e.kind order by (exists (select 1 from public.kr8_event_going g where g.event_id = e.id and g.user_id = uid)) desc,
                                (case when e.kind = 'trip_home' then -(select count(*) from public.kr8_event_going g where g.event_id = e.id) else 0 end), public.kr8_go_next(e)) rk
        from public.kr8_events e where public.kr8_go_live(e)) z
      where z.rk = 1 order by z.joined desc, (z.kind = 'activity'), z.nx limit 3) t) s), '[]'::jsonb);
end $$;
revoke all on function public.kr8_people_stories(int), public.kr8_people_story_posts(uuid, int, text), public.kr8_people_story_groups() from public, anon;
grant execute on function public.kr8_people_stories(int), public.kr8_people_story_posts(uuid, int, text), public.kr8_people_story_groups() to authenticated;
