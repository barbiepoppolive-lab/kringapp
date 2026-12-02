-- m282 UNDO (made from the live definitions on 2 Dec just before m282 was applied, i.e. with m281 in place).
-- Restores every changed function and removes the Vote twins / Secret chat / Aura functions and the blur cron.
-- Kept on purpose: kr8_inbox masking + the RLS line for unrevealed secret chats (so an undo never shows who a twin was),
-- the new thread columns, kr8_twin_blur / kr8_twin_salt and the twin_reveal ledger reason (data, harmless).
begin;
CREATE OR REPLACE FUNCTION public.kr8_report(p_user uuid, p_reason text, p_thread uuid DEFAULT NULL::uuid, p_post uuid DEFAULT NULL::uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare n int; uid uuid := auth.uid(); tgt uuid;
begin
  if uid is null then raise exception 'KR8_SIGN_IN'; end if;
  if p_user is null and p_post is null then raise exception 'KR8_NO_PERSON'; end if;
  tgt := coalesce(p_user, (select author from public.kr8_posts where id = p_post));
  perform pg_advisory_xact_lock(hashtext('kr8_report:' || uid::text));
  -- already reported and still open: nothing new (the admin To-do showed 16 cards for one person)
  if exists (select 1 from public.kr8_reports r
             where r.reporter = uid and r.handled_at is null and r.ask_answer_id is null
               and r.post_id is not distinct from p_post
               and (p_post is not null or (r.target_user is not distinct from tgt and r.thread_id is not distinct from p_thread)))
  then return; end if;
  select count(*) into n from public.kr8_reports where reporter = uid and created_at > now() - interval '1 day';
  if n >= 30 then raise exception 'KR8_SLOW_DOWN'; end if;
  insert into public.kr8_reports (reporter, target_user, thread_id, post_id, reason)
  values (uid, tgt, p_thread, p_post, left(coalesce(nullif(btrim(p_reason), ''), 'unspecified'), 300));
  -- Reported posts with 3+ reports from different people are hidden until the team reviews them.
  if p_post is not null then
    update public.kr8_posts set hidden = true
     where id = p_post and (select count(distinct reporter) from public.kr8_reports where post_id = p_post) >= 3;
  end if;
end $function$;

CREATE OR REPLACE FUNCTION public.kr8_send_message(p_thread uuid, p_body text)
 RETURNS bigint
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare uid uuid := auth.uid(); t public.kr8_threads; mid bigint; n int; other uuid;
begin
  if uid is null then raise exception 'KR8_SIGN_IN'; end if;
  select * into t from public.kr8_threads where id = p_thread for update;
  if t.id is null or uid not in (t.user_a, t.user_b) then raise exception 'KR8_NO_THREAD'; end if;
  if public.kr8_is_blocked(t.user_a, t.user_b) then raise exception 'KR8_BLOCKED'; end if;
  -- 0175: no chat before the face check; replies to the Kring Team stay open
  if public.kr8_face_gate(uid) and not public.kr8_is_team_thread(t.id) then raise exception 'KR8_VERIFY_FIRST'; end if;
  -- m207: and nothing reaches an unchecked account either, in a thread opened before this rule existed
  other := case when t.user_a = uid then t.user_b else t.user_a end;
  if not public.kr8_is_admin() and not public.kr8_is_team(uid)
     and not public.kr8_is_team_thread(t.id) and public.kr8_face_gate(other)
  then raise exception 'KR8_OTHER_VERIFY'; end if;
  if length(btrim(coalesce(p_body, ''))) not between 1 and 500 then raise exception 'KR8_BAD_TEXT'; end if;
  if public.kr8_has_web_link(p_body) and not public.kr8_is_admin() then raise exception 'KR8_NO_LINKS'; end if;
  if t.status = 'pending' then
    if t.opened_by = uid then raise exception 'KR8_ONE_MESSAGE_RULE'; end if;
    update public.kr8_threads set status = 'open' where id = t.id;
  end if;
  select count(*) into n from public.kr8_messages where sender = uid and created_at > now() - interval '1 day';
  if n >= 500 then raise exception 'KR8_SLOW_DOWN'; end if;
  insert into public.kr8_messages (thread_id, sender, body) values (t.id, uid, btrim(p_body)) returning id into mid;
  update public.kr8_threads set last_at = now() where id = t.id;
  return mid;
end $function$;

CREATE OR REPLACE FUNCTION public.kr8_task_vote_who(p_day date DEFAULT NULL::date)
 RETURNS TABLE(first_name text, photo text, pick text, n integer)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare uid uuid := auth.uid(); d date := coalesce(p_day, public.kr8_bkk_day()); tot int;
begin
  if uid is null then raise exception 'KR8_SIGN_IN'; end if;
  -- the member sees other voters only after voting themselves
  if not exists (select 1 from public.kr8_task_vote_picks p where p.day = d and p.member_id = uid) then return; end if;
  -- m216: unchecked members can vote now; they see no names, and their own name/photo is never listed
  if public.kr8_face_gate(uid) then return; end if;

  select count(*)::int into tot
    from public.kr8_task_vote_picks p
    join public.kr8_members m on m.user_id = p.member_id
   where p.day = d
     and p.member_id is distinct from uid
     and not coalesce(m.ghost, false)
     and not coalesce(m.qa, false)
     and coalesce(btrim(m.first_name), '') <> ''
     and not public.kr8_face_gate(m.user_id);

  return query
    select btrim(m.first_name),
           case when length(coalesce(m.photo, '')) between 1 and 120000 then m.photo else null end,
           p.pick,
           tot
      from public.kr8_task_vote_picks p
      join public.kr8_members m on m.user_id = p.member_id
     where p.day = d
       and p.member_id is distinct from uid
       and not coalesce(m.ghost, false)
       and not coalesce(m.qa, false)
       and coalesce(btrim(m.first_name), '') <> ''
     and not public.kr8_face_gate(m.user_id)
     order by p.at desc
     limit 3;
end $function$;

CREATE OR REPLACE FUNCTION public.kr8_onb_alike(p_kind text DEFAULT 'any'::text, p_ref text DEFAULT NULL::text, p_limit integer DEFAULT 12)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare uid uuid := auth.uid(); v_day date; v_post uuid; n_av int; lim int := greatest(1, least(coalesce(p_limit, 12), 20)); r jsonb;
begin
  if uid is null then raise exception 'KR8_SIGN_IN'; end if;
  if p_kind is null or p_kind not in ('any', 'vote', 'ask') then raise exception 'KR8_BAD_INPUT'; end if;
  if p_ref is not null and length(p_ref) > 40 then raise exception 'KR8_BAD_INPUT'; end if;
  begin
    if p_kind = 'vote' and p_ref is not null then v_day := p_ref::date; end if;
    if p_kind = 'ask' and p_ref is not null then v_post := p_ref::uuid; end if;
  exception when others then raise exception 'KR8_BAD_INPUT';
  end;
  if not exists (select 1 from public.kr8_members where user_id = uid) then return jsonb_build_object('eligible', false, 'answers', 0, 'people', '[]'::jsonb); end if;
  select (select count(*) from public.kr8_ask_answers a where a.author = uid and a.parent_id is null and not coalesce(a.hidden, false))
       + (select count(*) from public.kr8_task_vote_picks v where v.member_id = uid) into n_av;
  if n_av < 2 or public.kr8_face_gate(uid) then
    return jsonb_build_object('eligible', false, 'answers', n_av, 'people', '[]'::jsonb);
  end if;
  with my_votes as (
    select v.day, v.pick from public.kr8_task_vote_picks v
     where v.member_id = uid and p_kind in ('any', 'vote') and (v_day is null or v.day = v_day)
  ), my_asks as (
    select distinct a.post_id from public.kr8_ask_answers a
     where a.author = uid and a.parent_id is null and not coalesce(a.hidden, false)
       and p_kind in ('any', 'ask') and (v_post is null or a.post_id = v_post)
  ), hits as (
    select p.member_id as who, 'v' as k, p.day::text as ref from public.kr8_task_vote_picks p
      join my_votes v on v.day = p.day and v.pick = p.pick
     where p.member_id <> uid
    union
    select a.author, 'a', a.post_id::text from public.kr8_ask_answers a
      join my_asks q on q.post_id = a.post_id
     where a.author <> uid and a.parent_id is null and not coalesce(a.hidden, false)
  ), agg as (
    select who, count(*) filter (where k = 'v')::int as nv, count(*) filter (where k = 'a')::int as na from hits group by who
  ), pick as (
    select m.user_id, m.first_name, m.photo, coalesce(m.verified, false) as verified, agg.nv, agg.na, m.last_active_at
      from agg join public.kr8_members m on m.user_id = agg.who
     where not coalesce(m.ghost, false) and not public.kr8_test_hidden(uid, m.user_id)
       and not public.kr8_face_gate(m.user_id)   -- m216: unchecked members can vote now; never offered for Follow
       and not public.kr8_is_blocked(uid, m.user_id)
       and not exists (select 1 from public.kr8_follows f where f.follower = uid and f.followee = m.user_id)
     order by coalesce(m.verified, false) desc, agg.nv + agg.na desc, m.last_active_at desc nulls last
     limit lim
  )
  select coalesce(jsonb_agg(jsonb_build_object('user_id', user_id, 'first_name', first_name, 'photo', photo, 'verified', verified,
                                               'same_votes', nv, 'same_questions', na)
                            order by verified desc, nv + na desc, last_active_at desc nulls last), '[]'::jsonb)
    into r from pick;
  return jsonb_build_object('eligible', true, 'answers', n_av, 'people', r);
end $function$;

CREATE OR REPLACE FUNCTION public.kr8_week_board(p_w0 timestamp with time zone, p_test boolean)
 RETURNS TABLE(member_id uuid, rings integer, rk integer, first_at timestamp with time zone, reels jsonb)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  with s as (select * from public.kr8_reel_scores_adj(p_w0, p_w0 + interval '7 days', p_w0 + interval '7 days', p_test)),
  r as (select s.*, row_number() over (partition by s.author order by s.score desc, s.posted_at asc, s.post_id) n,
               row_number() over (partition by s.author, (s.posted_at at time zone 'Asia/Bangkok')::date
                                  order by s.score desc, s.posted_at asc, s.post_id) dn
          from s),
  m as (select r.author, sum(r.score)::int rings, min(r.posted_at) filter (where r.n = 1) first_at, jsonb_agg(r.post_id order by r.n) reels
        from r
        where case when public.kr8_board_v2(p_w0) then r.dn = 1 and (r.n = 1 or r.score > 0)
                   else r.n <= greatest(public.kr8_rcfg('best_reels', 2), 1) and (r.n = 1 or r.score > 0) end
        group by r.author),
  tk as (select l.member_id author, sum(l.delta)::int rings, min(l.created_at) first_at
         from public.kr8_rings_ledger l
         where l.reason in ('task', 'ask_open', 'ask_award', 'daily_top', 'daily_climb') and l.created_at >= p_w0 and l.created_at < p_w0 + interval '7 days'
           and public.kr8_is_test_member(l.member_id) = p_test
         group by l.member_id),
  u as (select coalesce(m.author, tk.author) author, coalesce(m.rings, 0) + coalesce(tk.rings, 0) rings,
               coalesce(m.first_at, tk.first_at) first_at, coalesce(m.reels, '[]'::jsonb) reels
        from m full join tk on tk.author = m.author),
  t as (select u.author, u.rings + case when p_test then 0 else public.kr8_invite_rings(u.author, p_w0, p_w0 + interval '7 days') end rings,
               u.first_at, u.reels from u)
  select t.author, t.rings, (row_number() over (order by t.rings desc, t.first_at asc, mm.member_no asc))::int, t.first_at, t.reels
  from t join public.kr8_members mm on mm.user_id = t.author
  where not public.kr8_minor_held(t.author)
    and (coalesce(mm.verified, false) or p_test)   -- m188 (founder 21 Nov): only face-verified members are on the board
    and not coalesce(mm.ghost, false)              -- m206 (founder 24 Nov): a ghost is never ranked
    and not exists (select 1 from public.kr8_prize_bans b where b.user_id = t.author and b.scope = 'all')
$function$;

CREATE OR REPLACE FUNCTION public.kr8_task_rings_in(p_user uuid, p_from timestamp with time zone, p_to timestamp with time zone)
 RETURNS integer
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$ select coalesce(sum(l.delta), 0)::int from public.kr8_rings_ledger l
      where l.member_id = p_user and l.reason in ('task', 'ask_open', 'ask_award', 'daily_top', 'daily_climb') and l.created_at >= p_from and l.created_at < p_to $function$;

CREATE OR REPLACE FUNCTION public.kr8_week_board_at(p_w0 timestamp with time zone, p_asof timestamp with time zone, p_test boolean)
 RETURNS TABLE(member_id uuid, rings integer, rk integer, first_at timestamp with time zone, reels jsonb)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  with s as (select * from public.kr8_reel_scores_adj(p_w0, p_w0 + interval '7 days', least(p_asof, p_w0 + interval '7 days'), p_test)),
  r as (select s.*, row_number() over (partition by s.author order by s.score desc, s.posted_at asc, s.post_id) n,
               row_number() over (partition by s.author, (s.posted_at at time zone 'Asia/Bangkok')::date
                                  order by s.score desc, s.posted_at asc, s.post_id) dn
          from s),
  m as (select r.author, sum(r.score)::int rings, min(r.posted_at) filter (where r.n = 1) first_at, jsonb_agg(r.post_id order by r.n) reels
        from r
        where case when public.kr8_board_v2(p_w0) then r.dn = 1 and (r.n = 1 or r.score > 0)
                   else r.n <= greatest(public.kr8_rcfg('best_reels', 2), 1) and (r.n = 1 or r.score > 0) end
        group by r.author),
  tk as (select l.member_id author, sum(l.delta)::int rings, min(l.created_at) first_at
         from public.kr8_rings_ledger l
         where l.reason in ('task', 'ask_open', 'ask_award') and l.created_at >= p_w0 and l.created_at < least(p_asof, p_w0 + interval '7 days')
           and public.kr8_is_test_member(l.member_id) = p_test
         group by l.member_id),
  u as (select coalesce(m.author, tk.author) author, coalesce(m.rings, 0) + coalesce(tk.rings, 0) rings,
               coalesce(m.first_at, tk.first_at) first_at, coalesce(m.reels, '[]'::jsonb) reels
        from m full join tk on tk.author = m.author),
  t as (select u.author, u.rings + case when p_test then 0 else public.kr8_invite_rings(u.author, p_w0, least(p_asof, p_w0 + interval '7 days')) end rings,
               u.first_at, u.reels from u)
  select t.author, t.rings, (row_number() over (order by t.rings desc, t.first_at asc, mm.member_no asc))::int, t.first_at, t.reels
  from t join public.kr8_members mm on mm.user_id = t.author
  where not public.kr8_minor_held(t.author)
    and (coalesce(mm.verified, false) or p_test)   -- m188 (founder 21 Nov): only face-verified members are on the board
    and not coalesce(mm.ghost, false)              -- m206 (founder 24 Nov): a ghost is never ranked
    and not exists (select 1 from public.kr8_prize_bans b where b.user_id = t.author and b.scope = 'all')
$function$;

CREATE OR REPLACE FUNCTION public.kr8_people_find2(p_show text DEFAULT NULL::text, p_online boolean DEFAULT false, p_more boolean DEFAULT false, p_new boolean DEFAULT false, p_clips boolean DEFAULT false, p_near boolean DEFAULT false, p_lang text DEFAULT NULL::text, p_int text DEFAULT NULL::text, p_q text DEFAULT NULL::text, p_q_ints text[] DEFAULT NULL::text[], p_who text DEFAULT NULL::text, p_have uuid[] DEFAULT NULL::uuid[], p_limit integer DEFAULT 60, p_offset integer DEFAULT 0, p_only uuid[] DEFAULT NULL::uuid[], p_ids_only boolean DEFAULT false)
 RETURNS TABLE(user_id uuid, first_name text, photo text, langs text[], bio text, area text, who text, here boolean, verified boolean, interests text[], reels integer, badges text[], last_rank integer, gender text, open_to text[], is_new boolean, active boolean, total integer)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare uid uuid := auth.uid(); adm boolean; myarea text; q text; lim int; off int;
begin
  if uid is null then raise exception 'unauthenticated'; end if;
  adm := public.kr8_is_admin();
  if not adm and not exists (select 1 from public.kr8_members me where me.user_id = uid) then return; end if;
  if p_show is not null and p_show not in ('female', 'male', 'kathoey') then raise exception 'KR8_BAD_FILTER'; end if;
  if p_who is not null and p_who not in ('local', 'traveller') then raise exception 'KR8_BAD_FILTER'; end if;
  lim := case when coalesce(p_ids_only, false) then 2000 else least(greatest(coalesce(p_limit, 60), 1), 100) end;   -- m277: the id list comes whole
  off := least(greatest(coalesce(p_offset, 0), 0), 5000);
  q := nullif(lower(btrim(left(coalesce(p_q, ''), 60))), '');
  select lower(btrim(coalesce(me.area, ''))) into myarea from public.kr8_members me where me.user_id = uid;
  return query
  with base as (
    select m.*,
           (select count(*)::int from public.kr8_posts p where p.author = m.user_id and p.kind = 'reel' and not p.hidden and p.status = 'approved') as n_reels
    from public.kr8_members m
    where m.user_id is distinct from uid
      and (p_only is null or m.user_id = any(p_only))   -- m277: one page of a frozen id list
      and not public.kr8_is_blocked(uid, m.user_id)
      and public.kr8_fake_level(m.user_id) <> 'red'                                   -- same exclusions as kr8_people
      and not public.kr8_minor_held(m.user_id)   -- m281: admin sees what members see (no under-18-hold cards)
      and m.photo_check is distinct from 'no_face'   -- m281: admin sees what members see (no faceless photos)
      and not public.kr8_test_hidden(uid, m.user_id)
      and not coalesce(m.ghost, false)   -- m281: admin sees what members see (no ghosts)
      and (p_show is null or coalesce((select pg.gender from public.kr8_people_gender pg where pg.user_id = m.user_id), case when m.show_gender then m.gender end) = p_show)   -- m280: search-only gender (own, photo >=95%, or admin pick); never returned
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
  select f.user_id, case when coalesce(p_ids_only, false) then null else f.first_name end,
         case when coalesce(p_ids_only, false) or f.user_id = any(coalesce(p_have, '{}')) then null else f.photo end,
         f.langs, f.bio, f.area, f.who, coalesce(f.here_until > now(), false), f.verified,
         coalesce(f.interests, '{}'), f.n_reels,
         coalesce((select array_agg(b.badge order by b.granted_at) from public.kr8_member_badges b where b.user_id = f.user_id), '{}'),
         (select w.rank from public.kr8_week_results w where w.member_id = f.user_id and not w.is_test and w.rank between 1 and 8
            and w.week = (select max(x.week) from public.kr8_week_results x where not x.is_test) limit 1),
         case when f.show_gender then f.gender end,
         coalesce(f.open_to, '{}'), coalesce(f.created_at > now() - interval '7 days', false),
         coalesce(f.last_active_at > now() - interval '10 minutes', false), f.n::int
  from f
  order by case when p_only is not null then array_position(p_only, f.user_id) end,   -- m277: keep the frozen order
           coalesce(f.verified, false) desc, (f.photo is null) asc, (f.who = 'traveller') asc,   -- m276: face-checked first; stable for paging
           public.kr8_people_score(f.user_id) desc, f.updated_at desc, f.user_id
  limit lim offset off;
end $function$;

select cron.unschedule('kr8_twin_blur') where exists (select 1 from cron.job where jobname = 'kr8_twin_blur');
drop function if exists public.kr8_vote_twins(integer);
drop function if exists public.kr8_twin_hello(text, text);
drop function if exists public.kr8_twin_threads();
drop function if exists public.kr8_twin_seen(uuid);
drop function if exists public.kr8_block_thread(uuid);
drop function if exists public.kr8_my_aura();
drop function if exists public.kr8_twin_check(uuid);
drop function if exists public.kr8_twin_pool(uuid, date, text);
drop function if exists public.kr8_aura(uuid);
drop function if exists public.kr8_aura_parts(uuid);
drop function if exists public.kr8_twin_blur_kick();
drop function if exists public.kr8_twin_blur_set(uuid, text, text);
drop function if exists public.kr8_twin_blur_todo(integer);
commit;