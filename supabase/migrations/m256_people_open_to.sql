-- m256 (29 Nov 2026): People tab Variant B (founder-approved design).
-- 1) kr8_members.open_to text[]  : what a member is open to: 'friends' (New friends), 'chat' (Chatting), 'more' (Open to something more)
-- 2) kr8_set_open_to(text[])     : the member sets their own (signed-in only, values checked, max 3, deduped)
-- 3) kr8_people_extras2(uuid[])  : same as kr8_people_extras + gender, open_to, is_new (card made in the last 7 days), active (seen in the last 10 min)
--                                   (old kr8_people_extras stays untouched so the live app keeps working until the new build goes out)
-- 4) kr8_profile                 : adds 'open_to'
-- UNDO: m256_people_open_to_UNDO.sql
alter table public.kr8_members add column if not exists open_to text[];
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'kr8_members_open_to_chk') then
    alter table public.kr8_members add constraint kr8_members_open_to_chk
      check (open_to is null or (open_to <@ array['friends','chat','more']::text[] and cardinality(open_to) <= 3));
  end if;
end $$;

create or replace function public.kr8_set_open_to(p_open text[])
 returns text[] language plpgsql security definer set search_path to 'public', 'pg_temp'
as $function$
declare uid uuid := auth.uid(); v text[];
begin
  if uid is null then raise exception 'unauthenticated'; end if;
  select coalesce(array_agg(x order by array_position(array['friends','chat','more'], x)), '{}'::text[]) into v
    from (select distinct lower(btrim(x)) x from unnest(coalesce(p_open, '{}'::text[])) x) s
   where x = any(array['friends','chat','more']);
  update public.kr8_members set open_to = v where user_id = uid;
  if not found then raise exception 'KR8_NO_CARD'; end if;
  return v;
end $function$;
revoke execute on function public.kr8_set_open_to(text[]) from public, anon;
grant execute on function public.kr8_set_open_to(text[]) to authenticated;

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

CREATE OR REPLACE FUNCTION public.kr8_profile(p_user uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare uid uuid := auth.uid(); tgt uuid := coalesce(p_user, auth.uid()); m public.kr8_members; r jsonb; gated boolean;
begin
  if tgt is null then raise exception 'KR8_SIGN_IN'; end if;
  select * into m from public.kr8_members where user_id = tgt;
  if m.user_id is null or (uid is not null and tgt <> uid and public.kr8_is_blocked(uid, tgt)) then raise exception 'KR8_NO_PERSON'; end if;
  gated := public.kr8_face_gate(uid);   -- m207: an unchecked viewer sees no socials, not even on their own card's screen
  select jsonb_build_object(
    'user_id', m.user_id, 'first_name', m.first_name,
    'photo', case when uid is null then null else m.photo end,
    'langs', m.langs, 'bio', m.bio, 'area', m.area, 'who', m.who, 'verified', m.verified,
    'ig_handle', case when gated and tgt <> uid then null else m.ig_handle end,
    'interests', m.interests, 'member_no', 'KR ' || lpad(((('x' || substr(md5(m.user_id::text), 1, 8))::bit(32)::bigint % 9000) + 1000)::text, 4, '0'),
    'online', case when uid is null then null else coalesce(m.last_active_at > now() - interval '5 minutes', false) end,
    'here', case when uid is null then null else coalesce(m.here_until > now(), false) end,
    'mine', uid is not null and tgt = uid,
    -- m207: the app reads this to show "you are hidden" on the member's own profile
    'gated', case when uid is not null and tgt = uid then gated end,
    'level', public.kr8_level_of(tgt),
    'followers', (select count(*) from public.kr8_follows f where f.followee = tgt),
    'following', (select count(*) from public.kr8_follows f where f.follower = tgt),
    'likes', (select coalesce(sum(p.likes_count), 0) from public.kr8_posts p where p.author = tgt and p.kind = 'reel' and not p.hidden),
    'gifts', (select count(*) from public.kr8_reel_awards a join public.kr8_posts p on p.id = a.reel_id where p.author = tgt),
    'i_follow', uid is not null and exists (select 1 from public.kr8_follows f where f.follower = uid and f.followee = tgt),
    'follows_me', uid is not null and exists (select 1 from public.kr8_follows f where f.follower = tgt and f.followee = uid),
    'reels', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'poster_path', p.poster_path, 'likes', p.likes_count,
                                                           'status', p.status) order by p.created_at desc)
                       from (select * from public.kr8_posts p where p.author = tgt and p.kind = 'reel' and not p.hidden
                               and (p.status = 'approved' or (uid is not null and tgt = uid))
                             order by p.created_at desc limit 12) p), '[]'::jsonb),
    -- 0184: the member keeps the followers / following lists to themself (the counts stay)
    'lists_private', coalesce(m.lists_private, false),
    -- 0251: profile builder step 6 (one question + the member's answer)
    'qa_q', m.qa_q, 'qa_answer', m.qa_answer,
    -- m211: profile badges
    'badges', coalesce((select jsonb_agg(b.badge order by b.granted_at) from public.kr8_member_badges b where b.user_id = tgt), '[]'::jsonb),
    'last_week', (select jsonb_build_object('rank', w.rank, 'week', w.week, 'week_no', extract(week from w.week)::int)
                    from public.kr8_week_results w
                   where w.member_id = tgt and not w.is_test and w.rank between 1 and 8
                     and w.week = (select max(x.week) from public.kr8_week_results x where not x.is_test)
                   limit 1),
    -- m212: answer streak (consecutive Bangkok days with an Ask BKK answer or a This-or-That vote); the app shows it from 2 days
    'streak', public.kr8_onb_answer_streak(tgt),
    -- m256: People tab Variant B, what the member is open to (friends / chat / more)
    'open_to', coalesce(to_jsonb(m.open_to), '[]'::jsonb)
  ) into r;
  return r;
end $function$
;
