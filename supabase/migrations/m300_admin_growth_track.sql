-- m300 · Admin Growth = tracking and analysis only (founder 4 Dec 2026: "I just want to track the progress, analysis etc there").
-- FILE ONLY, NOT APPLIED. Undo: m300_admin_growth_track_UNDO.sql (also at the bottom of this file). Read-only; admin only.
-- One call, kr8_admin_growth_track(p_view): 'today' (default) | '7d' (last 7 days) | 'prev7' (the 7 days before those).
-- Every number keeps m298's honest filters:
--   · visitors  = new browser sessions (first visit ever, not a member, not test traffic: link_visits.is_test covers our own phones,
--                 QA / preview links and known bots) MINUS likely robots (m298 rule: exactly 1 page on a desktop browser; on 4 Dec
--                 most of these were US visits at 02:00-04:59 Bangkok reading /ask/ pages).
--   · members   = real member cards only (kr8_admin_v2_kind = 'real': no test, team, admin, ghost or mirror) and not an extra account
--                 on a phone that another account used first (kr8_client_events.did, the app's own device id; 60-day look-back), and not
--                 refused at the face check as the same face as another member (kr8_dup_refusals).
-- Funnel: visits → join sheet opened (phones shown the join sheet while signed out) → card made → face check passed → first action
--   (vote / Reel / hello) → came back the next Bangkok day. Steps 4-6 follow the people who made a card in the period (up to now).
-- Comparison: the same length of time just before, cut at the same clock time (Today vs yesterday up to now, 7 days vs the 7 before).
begin;

-- where a visit or a member came from: one key per source (invite:<code> · pich · ask · app · ref:<code> · nolink)
create or replace function public.kr8_gt_src(p_ref text, p_path text)
returns text language sql immutable set search_path = public, pg_temp as $$
  select case
    when r ~ '^k0*[0-9]{1,7}$' then 'invite:' || r
    when r like 'pich%' then 'pich'
    when r like 'seo%' or (r is null and coalesce(p_path, '') ~ '^/([a-z]{2}/)?ask(/|$)') then 'ask'
    when r in ('pwa', 'pwa-install') then 'app'
    when r is not null then 'ref:' || left(r, 40)
    else 'nolink' end
    from (select nullif(lower(btrim(coalesce(p_ref, ''))), '') r) x
$$;

-- for visits without a link code: which site or app sent them
create or replace function public.kr8_gt_host(p_referrer text, p_ua text)
returns text language sql immutable set search_path = public, pg_temp as $$
  select case
    when h ~ '(^|\.)google\.' then 'google'
    when h ~ '(chatgpt|openai|perplexity|gemini|copilot|claude)' then 'ai'
    when h ~ 'instagram' or ua ~* 'instagram' then 'instagram'
    when h ~ '(facebook|(^|\.)fb\.)' or ua ~* '(FBAN|FBAV|FB_IAB)' then 'facebook'
    when h ~ '(^|\.)line\.me' or ua ~* '\mLine/' then 'line'
    when h ~ 'tiktok' or ua ~* '(tiktok|musical_ly|bytedance)' then 'tiktok'
    when h ~ '(bing|duckduckgo|yahoo|yandex|naver|ecosia|brave)' then 'search'
    when h is not null and h !~ '(^|\.)kringapp\.com$' and h not in ('accounts.google.com') then 'web'
    else 'direct' end
    from (select nullif(regexp_replace(regexp_replace(lower(btrim(coalesce(p_referrer, ''))), '^[a-z-]+://', ''), '[/:].*$', ''), '') h,
                 coalesce(p_ua, '') ua) x
$$;

-- new real-person sessions in a time window (m298 rule) with their robot flag, country and source
create or replace function public.kr8_gt_visits(t_from timestamptz, t_to timestamptz)
returns table(sid text, pages int, robot boolean, country text, at timestamptz, src text, host text)
language sql stable set search_path = public, pg_temp as $$
  with v as (
    select l.id, l.session_id, l.created_at, l.ref, l.path, l.referrer, coalesce(l.user_agent, '') ua, l.country, coalesce(l.member, false) mem
      from public.link_visits l
     where l.created_at >= t_from and l.created_at < t_to and not coalesce(l.is_test, false) and l.session_id is not null
  ), s as (
    select session_id sid, count(*)::int pages, bool_or(mem) mem,
           bool_and(ua !~* '(mobile|android|iphone|ipad|ipod|line/|fban|fbav|instagram|tiktok)') desk,
           max(country) country, min(created_at) at
      from v group by session_id
  ), f as (
    select distinct on (session_id) session_id sid, ref, path, referrer, ua from v order by session_id, created_at, id
  )
  select s.sid, s.pages, (s.pages = 1 and s.desk), s.country, s.at, public.kr8_gt_src(f.ref, f.path), public.kr8_gt_host(f.referrer, f.ua)
    from s join f on f.sid = s.sid
   where not s.mem
     and not exists (select 1 from public.link_visits p where p.session_id = s.sid and p.created_at < t_from)
$$;

-- every real member, with the extra-account flag (same phone as an earlier account, or refused at the face check as the same face
-- as another member) and the link code they came with
create or replace function public.kr8_gt_members()
returns table(uid uuid, no int, name text, at timestamptz, day date, code text, extra boolean, face boolean)
language sql stable set search_path = public, pg_temp as $$
  with ev as (
    select e.did, e.user_id, min(e.created_at) first_at from public.kr8_client_events e
     where e.created_at >= now() - interval '60 days' and e.user_id is not null and e.did is not null group by 1, 2
  ), dev as (
    select did, min(first_at) f from ev group by did having count(distinct user_id) > 1
  ), extra as (
    select distinct ev.user_id from ev join dev on dev.did = ev.did where ev.first_at > dev.f
  )
  select m.user_id, m.member_no, m.first_name, m.created_at, (m.created_at at time zone 'Asia/Bangkok')::date,
         coalesce(nullif(lower(btrim(m.ref_code)), ''), (select lower(c.ref_code) from public.kr8_ref_credits c where c.user_id = m.user_id limit 1)),
         exists (select 1 from extra x where x.user_id = m.user_id)   -- same phone as an earlier account
           or exists (select 1 from public.kr8_dup_refusals d where d.user_id = m.user_id),   -- face check refused: same face as another member
         coalesce(m.verified, false) or exists (select 1 from public.kr8_verifications v where v.user_id = m.user_id and v.status = 'approved')
    from public.kr8_members m
   where public.kr8_admin_v2_kind(m.user_id) = 'real'
$$;

-- each member's first vote, Reel or hello (a chat they opened with another member, not the Kring Team help chat)
create or replace function public.kr8_gt_first_act()
returns table(uid uuid, kind text, at timestamptz)
language sql stable set search_path = public, pg_temp as $$
  select distinct on (x.uid) x.uid, x.kind, x.at from (
    select p.member_id uid, 'vote' kind, p.at from public.kr8_task_vote_picks p
    union all select r.author, 'reel', r.created_at from public.kr8_posts r where r.kind = 'reel'
    union all select t.opened_by, 'hello', t.created_at from public.kr8_threads t
     where not coalesce(public.kr8_is_team(case when t.user_a = t.opened_by then t.user_b else t.user_a end), false)
  ) x where x.uid is not null order by x.uid, x.at
$$;

-- which Bangkok days each account was active (opened the app, voted, posted, answered, chatted)
create or replace function public.kr8_gt_active(p_from timestamptz)
returns table(uid uuid, day date)
language sql stable set search_path = public, pg_temp as $$
  select distinct x.uid, (x.at at time zone 'Asia/Bangkok')::date from (
    select s.user_id uid, s.started_at at from public.kr8_sessions s where s.started_at >= p_from
    union all select e.user_id, e.created_at from public.kr8_client_events e where e.created_at >= p_from and e.user_id is not null
    union all select p.member_id, p.at from public.kr8_task_vote_picks p where p.at >= p_from
    union all select r.author, r.created_at from public.kr8_posts r where r.created_at >= p_from
    union all select a.author, a.created_at from public.kr8_ask_answers a where a.created_at >= p_from
    union all select m.sender, m.created_at from public.kr8_messages m where m.created_at >= p_from
  ) x where x.uid is not null
$$;

-- the four headline numbers for one window (used for the period and for its comparison)
create or replace function public.kr8_gt_head(t_from timestamptz, t_to timestamptz)
returns jsonb language sql stable set search_path = public, pg_temp as $$
  with vis as (select * from public.kr8_gt_visits(t_from, t_to)),
       mem as materialized (select * from public.kr8_gt_members())
  select jsonb_build_object(
    'visitors', (select count(*) filter (where not robot) from vis),
    'robots', (select count(*) filter (where robot) from vis),
    'members', (select count(*) from mem where at >= t_from and at < t_to and not extra),
    'face_ok', (select count(distinct v.user_id) from public.kr8_verifications v join mem on mem.uid = v.user_id and not mem.extra
                 where v.status = 'approved' and coalesce(v.reviewed_at, v.created_at) >= t_from and coalesce(v.reviewed_at, v.created_at) < t_to),
    'first_act', (select count(*) from public.kr8_gt_first_act() a join mem on mem.uid = a.uid and not mem.extra where a.at >= t_from and a.at < t_to))
$$;

create or replace function public.kr8_admin_growth_track(p_view text default 'today')
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  v_view text := case when lower(coalesce(p_view, '')) in ('7d', 'prev7') then lower(p_view) else 'today' end;
  today date := (now() at time zone 'Asia/Bangkok')::date;
  t0 timestamptz := today::timestamp at time zone 'Asia/Bangkok';
  t_from timestamptz; t_to timestamptz; len interval;
  look timestamptz := t0 - interval '45 days';
  r jsonb;
begin
  if auth.uid() is null then raise exception 'unauthenticated'; end if;
  if not public.kr8_is_admin() then raise exception 'KR8_ADMIN_ONLY'; end if;
  if v_view = 'today' then t_from := t0; t_to := now(); len := interval '1 day';
  elsif v_view = '7d' then t_from := t0 - interval '6 days'; t_to := now(); len := interval '7 days';
  else t_from := t0 - interval '13 days'; t_to := t0 - interval '6 days'; len := interval '7 days'; end if;

  with mem as materialized (select * from public.kr8_gt_members()),
  fa as materialized (select a.* from public.kr8_gt_first_act() a join mem on mem.uid = a.uid),
  act as materialized (select a.* from public.kr8_gt_active(look) a join mem on mem.uid = a.uid),
  vis as materialized (select * from public.kr8_gt_visits(t_from, t_to)),
  coh as materialized (   -- the people who made a card in the period (no extra accounts)
    select m.*, fa.kind act_kind, fa.at act_at,
           case when m.day + 1 > today then null else exists (select 1 from act where act.uid = m.uid and act.day = m.day + 1) end back
      from mem m left join fa on fa.uid = m.uid
     where m.at >= t_from and m.at < t_to and not m.extra
  ),
  js as (   -- phones shown the join sheet while signed out (never a test / team phone, never a robot browser)
    select e.did, min(e.created_at) at, bool_or(e.detail = 'tap') tap from public.kr8_client_events e
     where e.kind = 'join_prompt' and e.code = 'shown' and e.user_id is null and e.did is not null
       and e.created_at >= t_from and e.created_at < t_to
       and coalesce(e.ua, '') !~* '(bot|crawl|spider|headless|playwright|puppeteer|lighthouse)'
       and not exists (select 1 from public.kr8_client_events x where x.did = e.did and x.user_id is not null
                        and public.kr8_admin_v2_kind(x.user_id) in ('team', 'test', 'admin', 'mirror'))
     group by e.did
  ),
  cdid as (select distinct e.did, e.user_id from public.kr8_client_events e join coh on coh.uid = e.user_id where e.did is not null),
  src_v as (select src, count(*) filter (where not robot) n from vis group by src),
  src_m as (select public.kr8_gt_src(code, null) src, count(*) n, count(*) filter (where face) face, count(*) filter (where act_kind is not null) act,
                   jsonb_agg(jsonb_build_object('uid', uid, 'no', no, 'name', name) order by at desc) who from coh group by 1),
  srcs as (
    select coalesce(a.src, b.src) src, coalesce(a.n, 0) visitors, coalesce(b.n, 0) members, coalesce(b.face, 0) face, coalesce(b.act, 0) act,
           coalesce(b.who, '[]'::jsonb) who
      from src_v a full join src_m b on a.src = b.src
     where coalesce(a.n, 0) + coalesce(b.n, 0) > 0
  ),
  days as (select generate_series(today - 29, today, interval '1 day')::date as day)
  select jsonb_build_object(
    'view', v_view, 'today', today,
    'from', (t_from at time zone 'Asia/Bangkok')::date, 'to', ((t_to - interval '1 second') at time zone 'Asia/Bangkok')::date,
    'now', to_char(now() at time zone 'Asia/Bangkok', 'HH24:MI'),
    'head', public.kr8_gt_head(t_from, t_to),
    'prev', public.kr8_gt_head(t_from - len, t_to - len),
    -- step 2 = phones shown the join sheet while signed out, plus new members who went straight to sign-in from a link
    --   (that sheet logs nothing), so the step never counts fewer phones than the cards made after it
    'join_sheet', (select count(*) from (select did from js union select did from cdid) x)
                  + (select count(*) from coh where not exists (select 1 from cdid where cdid.user_id = coh.uid)),
    'join_shown', (select count(*) from js),
    'join_direct', (select count(*) from coh where not exists (select 1 from cdid join js on js.did = cdid.did where cdid.user_id = coh.uid)),
    'cohort', coalesce((select jsonb_agg(jsonb_build_object('uid', uid, 'no', no, 'name', name, 'at', to_char(at at time zone 'Asia/Bangkok', 'DD Mon HH24:MI'),
        'src', public.kr8_gt_src(code, null), 'face', face, 'act', act_kind,
        'act_at', to_char(act_at at time zone 'Asia/Bangkok', 'DD Mon HH24:MI'), 'back', back) order by at desc) from coh), '[]'::jsonb),
    'sources', coalesce((select jsonb_agg(jsonb_build_object('key', s.src, 'visitors', s.visitors, 'members', s.members, 'face', s.face, 'act', s.act, 'who', s.who,
        'owner', (select jsonb_build_object('no', o.member_no, 'name', o.first_name) from public.kr8_members o
                   where s.src ~ '^invite:k0*[0-9]+$' and o.member_no = nullif(regexp_replace(s.src, '^invite:k0*', ''), '')::int))
        order by s.members desc, s.visitors desc) from srcs s), '[]'::jsonb),
    'hosts', coalesce((select jsonb_agg(jsonb_build_object('k', host, 'n', n) order by n desc)
        from (select host, count(*) n from vis where not robot and src = 'nolink' group by host) h), '[]'::jsonb),
    'countries', coalesce((select jsonb_agg(jsonb_build_object('c', coalesce(country, '??'), 'n', n) order by n desc)
        from (select country, count(*) n from vis where not robot group by country order by 2 desc limit 10) c), '[]'::jsonb),
    'robots_by', jsonb_build_array(
        jsonb_build_object('k', 'US, 02:00-04:59 Bangkok', 'n', (select count(*) from vis where robot and country = 'US' and extract(hour from at at time zone 'Asia/Bangkok') between 2 and 4)),
        jsonb_build_object('k', 'Other single-page desktop visits', 'n', (select count(*) from vis where robot and not (coalesce(country, '') = 'US' and extract(hour from at at time zone 'Asia/Bangkok') between 2 and 4)))),
    'face_list', coalesce((select jsonb_agg(jsonb_build_object('uid', m.uid, 'no', m.no, 'name', m.name, 'at', to_char(x.at at time zone 'Asia/Bangkok', 'DD Mon HH24:MI')) order by x.at desc)
        from (select v.user_id, min(coalesce(v.reviewed_at, v.created_at)) at from public.kr8_verifications v where v.status = 'approved'
               and coalesce(v.reviewed_at, v.created_at) >= t_from and coalesce(v.reviewed_at, v.created_at) < t_to group by 1) x
        join mem m on m.uid = x.user_id and not m.extra), '[]'::jsonb),
    'act_list', coalesce((select jsonb_agg(jsonb_build_object('uid', m.uid, 'no', m.no, 'name', m.name, 'kind', fa.kind, 'at', to_char(fa.at at time zone 'Asia/Bangkok', 'DD Mon HH24:MI')) order by fa.at desc)
        from fa join mem m on m.uid = fa.uid and not m.extra where fa.at >= t_from and fa.at < t_to), '[]'::jsonb),
    -- quality strip: counts with the list behind each
    'extras', coalesce((select jsonb_agg(jsonb_build_object('no', k.member_no, 'name', k.first_name, 'at', to_char(u.created_at at time zone 'Asia/Bangkok', 'DD Mon HH24:MI'),
          'why', 'same phone as an earlier account') order by u.created_at desc)
        from auth.users u left join public.kr8_members k on k.user_id = u.id
       where u.created_at >= t_from and u.created_at < t_to
         and exists (select 1 from public.kr8_client_events e1 join public.kr8_client_events e2 on e2.did = e1.did and e2.user_id <> e1.user_id
                      where e1.user_id = u.id and e1.did is not null and e2.created_at >= now() - interval '60 days'
                        and e2.created_at < (select min(e3.created_at) from public.kr8_client_events e3 where e3.user_id = u.id and e3.did = e1.did))
         and public.kr8_admin_v2_kind(u.id) not in ('team', 'test', 'admin', 'mirror')), '[]'::jsonb),
    'face_dups', coalesce((select jsonb_agg(jsonb_build_object('no', k.member_no, 'name', k.first_name, 'other_no', d.other_no, 'other_name', d.other_name,
          'at', to_char(d.created_at at time zone 'Asia/Bangkok', 'DD Mon HH24:MI')) order by d.created_at desc)
        from (select distinct on (x.user_id) x.* from public.kr8_dup_refusals x   -- one row per account (an account can be refused more than once)
               where x.created_at >= t_from and x.created_at < t_to order by x.user_id, x.created_at desc) d
        left join public.kr8_members k on k.user_id = d.user_id), '[]'::jsonb),
    'bans7', coalesce((select jsonb_agg(jsonb_build_object('no', b.member_no, 'name', k.first_name, 'reason', b.reason, 'scope', b.scope,
          'at', to_char(b.added_at at time zone 'Asia/Bangkok', 'DD Mon')) order by b.added_at desc)
        from public.kr8_prize_bans b left join public.kr8_members k on k.user_id = b.user_id where b.added_at >= now() - interval '7 days'), '[]'::jsonb),
    -- 30 days, one row per Bangkok day (trend + activity health)
    'daily', (select jsonb_agg(jsonb_build_object('day', d.day,
        'visitors', (select count(*) filter (where not robot) from public.kr8_gt_visits(d.day::timestamp at time zone 'Asia/Bangkok', (d.day + 1)::timestamp at time zone 'Asia/Bangkok')),
        'members', (select count(*) from mem where mem.day = d.day and not mem.extra),
        'active', (select count(distinct act.uid) from act join mem on mem.uid = act.uid and not mem.extra where act.day = d.day),
        'reels', (select count(*) from public.kr8_posts p join mem on mem.uid = p.author where p.kind = 'reel' and (p.created_at at time zone 'Asia/Bangkok')::date = d.day),
        'reels_ok', (select count(*) from public.kr8_posts p join mem on mem.uid = p.author where p.kind = 'reel' and p.status = 'approved'
                       and (coalesce(p.reviewed_at, p.created_at) at time zone 'Asia/Bangkok')::date = d.day),
        'votes', (select count(*) from public.kr8_task_vote_picks p join mem on mem.uid = p.member_id where (p.at at time zone 'Asia/Bangkok')::date = d.day),
        'answers', (select count(*) from public.kr8_ask_answers a join mem on mem.uid = a.author where (a.created_at at time zone 'Asia/Bangkok')::date = d.day),
        'hellos', (select count(*) from public.kr8_threads t join mem on mem.uid = t.opened_by where (t.created_at at time zone 'Asia/Bangkok')::date = d.day
                     and not coalesce(public.kr8_is_team(case when t.user_a = t.opened_by then t.user_b else t.user_a end), false)),
        'messages', (select count(*) from public.kr8_messages x join mem on mem.uid = x.sender where (x.created_at at time zone 'Asia/Bangkok')::date = d.day),
        'rings', (select coalesce(sum(l.delta) filter (where l.delta > 0), 0) from public.kr8_rings_ledger l join mem on mem.uid = l.member_id
                   where (l.created_at at time zone 'Asia/Bangkok')::date = d.day)) order by d.day) from days d),
    -- retention: each sign-up day of the last 14, who came back on day 1 and on day 7 (null = that day has not come yet)
    'cohorts', (select jsonb_agg(jsonb_build_object('day', c.day, 'size', c.size, 'd1', c.d1, 'd7', c.d7, 'who', c.who) order by c.day desc) from (
        select d.day, count(m.uid) size,
               case when d.day + 1 > today then null else count(m.uid) filter (where exists (select 1 from act where act.uid = m.uid and act.day = d.day + 1)) end d1,
               case when d.day + 7 > today then null else count(m.uid) filter (where exists (select 1 from act where act.uid = m.uid and act.day = d.day + 7)) end d7,
               coalesce(jsonb_agg(jsonb_build_object('uid', m.uid, 'no', m.no, 'name', m.name,
                   'd1', case when d.day + 1 > today then null else exists (select 1 from act where act.uid = m.uid and act.day = d.day + 1) end,
                   'd7', case when d.day + 7 > today then null else exists (select 1 from act where act.uid = m.uid and act.day = d.day + 7) end) order by m.at)
                 filter (where m.uid is not null), '[]'::jsonb) who
          from (select generate_series(today - 13, today, interval '1 day')::date as day) d
          left join mem m on m.day = d.day and not m.extra
         group by d.day) c)
  ) into r;
  return r;
end $$;

revoke all on function public.kr8_gt_src(text, text) from public, anon, authenticated;
revoke all on function public.kr8_gt_host(text, text) from public, anon, authenticated;
revoke all on function public.kr8_gt_visits(timestamptz, timestamptz) from public, anon, authenticated;
revoke all on function public.kr8_gt_members() from public, anon, authenticated;
revoke all on function public.kr8_gt_first_act() from public, anon, authenticated;
revoke all on function public.kr8_gt_active(timestamptz) from public, anon, authenticated;
revoke all on function public.kr8_gt_head(timestamptz, timestamptz) from public, anon, authenticated;
revoke all on function public.kr8_admin_growth_track(text) from public, anon;
grant execute on function public.kr8_admin_growth_track(text) to authenticated;
commit;

-- UNDO m300 (same as m300_admin_growth_track_UNDO.sql):
-- drop function if exists public.kr8_admin_growth_track(text);
-- drop function if exists public.kr8_gt_head(timestamptz, timestamptz);
-- drop function if exists public.kr8_gt_active(timestamptz);
-- drop function if exists public.kr8_gt_first_act();
-- drop function if exists public.kr8_gt_members();
-- drop function if exists public.kr8_gt_visits(timestamptz, timestamptz);
-- drop function if exists public.kr8_gt_host(text, text);
-- drop function if exists public.kr8_gt_src(text, text);
