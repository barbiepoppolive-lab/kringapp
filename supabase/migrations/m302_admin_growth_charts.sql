-- m302 (4 Dec 2026, founder: "Put customised charts for me, where I can tap and see the values"): admin Growth charts.
-- Same read-only kr8_admin_growth_track(p_view) as m301; each 'daily' row also carries
--   face  = real members whose face check passed that Bangkok day (same rule as the headline face_ok)
--   first = real members whose very first vote, Reel or hello happened that day (same rule as the headline first_act)
-- so the four headline tiles (visitors, members, face checks, first actions) each get a 14-day sparkline.
-- Nothing is written; no table changes. UNDO: m302_admin_growth_charts_UNDO.sql (puts the m301 function back).
-- Admin-only: kr8_is_admin() guard inside; execute revoked from public, anon.
begin;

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
        -- m302: the two headline series per day, so each headline tile can draw its 14-day sparkline
        'face', (select count(distinct v.user_id) from public.kr8_verifications v join mem on mem.uid = v.user_id and not mem.extra
                  where v.status = 'approved' and (coalesce(v.reviewed_at, v.created_at) at time zone 'Asia/Bangkok')::date = d.day),
        'first', (select count(*) from fa join mem on mem.uid = fa.uid and not mem.extra where (fa.at at time zone 'Asia/Bangkok')::date = d.day),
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

revoke all on function public.kr8_admin_growth_track(text) from public, anon;
grant execute on function public.kr8_admin_growth_track(text) to authenticated;
commit;
