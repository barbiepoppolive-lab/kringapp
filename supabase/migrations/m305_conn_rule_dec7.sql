-- m305 (founder 5 Dec 2026 01:18 IST, decision 180): Kring Connectors friend rule v2, ONLY from Mon 7 Dec 00:00 Bangkok
-- (2026-12-06 17:00 UTC = kr8_week_start(now()) + 7 days when written). Date-gated: safe to apply any time before then.
--   old (this week and earlier, unchanged): an invited, face-checked friend is "active" on the 3rd different day with daily-task Rings
--       within their first 7 days (conn_task_days = 3).
--   new (weeks from conn_rule_v2_from): active as soon as the face-checked friend opens Kring again on a different Bangkok day
--       within 7 days of joining (conn_return_days = 2: join day + one more day). No tasks needed.
--   Everything else is unchanged: conn_min_active 3, conn_min_rings 25, prizes 400/250/150/100, kr8_invite_pair_ok, m264 paid
--   recruiters, ghost / minor / ban exclusions (kr8_connectors_board is not touched), inviter +10 at the friend's face check.
--   Any active_at before the switch is exactly the old value, so this week's and older boards are identical (proved in a rolled-back
--   transaction, see bus/drop/conn_rule_dec7/SIM.md). Also: kr8_rules_v3_me returns return_days / rule_v2_from / rule_v2 for the app,
--   and the friend pushes (kr8_friend_push_tick) use the new wording from the switch.
-- Undo: m305_conn_rule_dec7_UNDO.sql
begin;
insert into public.kr8_rings_config (key, value, note) values
  ('conn_rule_v2_from', 1796576400, 'm305 (founder 5 Dec): from Mon 7 Dec 2026 00:00 Bangkok a Connectors friend is active once face-checked and back on Kring on a 2nd Bangkok day within 7 days of joining (no tasks)'),
  ('conn_return_days', 2, 'm305: Bangkok days with an app open (join day = day 1) that make a friend active under the Connectors rule v2')
on conflict (key) do update set value = excluded.value, note = excluded.note, updated_at = now();

CREATE OR REPLACE FUNCTION public.kr8_conn_friends(p_inviter uuid, p_test boolean)
 RETURNS TABLE(inviter uuid, friend uuid, joined_at timestamp with time zone, days integer, active_at timestamp with time zone)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  with f as (select i.user_id inviter, m.user_id friend, m.created_at, (m.created_at at time zone 'Asia/Bangkok')::date jd
               from public.kr8_members m join public.kr8_members i on i.member_no = substring(lower(m.ref_code) from 2)::int
              where lower(coalesce(m.ref_code, '')) ~ '^k0*[0-9]{1,7}$' and coalesce(m.verified, false) and not coalesce(m.ghost, false)
                and (p_inviter is null or i.user_id = p_inviter)
                and m.created_at >= public.kr8_v3_from() - interval '7 days'
                and public.kr8_is_test_member(i.user_id) = p_test
                and case when p_test then i.user_id <> m.user_id else public.kr8_invite_pair_ok(i.user_id, m.user_id) end
                and m.created_at >= coalesce(public.kr8_paid_until(i.user_id), '-infinity')),   -- m264: a paid recruiter's own friends count only after the contract ended
       -- old rule (rules v3, m261): daily-task Rings on conn_task_days different days within the first 7 days
       d as (select f.inviter, f.friend, f.created_at, x.dd, x.ats
               from f cross join lateral (
                 select split_part(l.ref_id, ':', 1)::date as dd, min(l.created_at) as ats from public.kr8_rings_ledger l
                  where l.member_id = f.friend and l.reason = 'task' and l.ref_id ~ '^\d{4}-\d{2}-\d{2}:'
                    and split_part(l.ref_id, ':', 1)::date between f.jd and f.jd + 6
                  group by 1) x),
       r as (select d.*, row_number() over (partition by d.friend order by d.dd) n from d),
       -- m305 (founder 5 Dec 01:18 IST): rule v2 from conn_rule_v2_from (Mon 7 Dec 00:00 Bangkok). The friend opened Kring again on a
       -- different Bangkok day within 7 days of joining (join day = day 1; conn_return_days = 2 → the first day back). No tasks needed.
       -- Open days = kr8_task_days (written by kr8_tasks_today when the Feed / Me loads) ∪ kr8_sessions (app heartbeat), earliest time per day.
       v as (select to_timestamp(public.kr8_rcfg('conn_rule_v2_from', 2147483647)) t0, greatest(public.kr8_rcfg('conn_return_days', 2), 2) - 1 k),
       o as (select f.friend, x.dd, x.ats
               from f cross join lateral (
                 select y.dd, min(y.ats) ats from (
                   select td.day dd, td.opened_at ats from public.kr8_task_days td
                    where td.member_id = f.friend and td.day between f.jd + 1 and f.jd + 6
                   union all
                   select (s.started_at at time zone 'Asia/Bangkok')::date, s.started_at from public.kr8_sessions s
                    where s.user_id = f.friend and s.started_at >= ((f.jd + 1)::timestamp at time zone 'Asia/Bangkok')
                      and s.started_at < ((f.jd + 7)::timestamp at time zone 'Asia/Bangkok')) y
                  where y.ats is not null
                  group by y.dd) x),
       q as (select o.*, row_number() over (partition by o.friend order by o.dd) n from o),
       z as (select f.inviter, f.friend, f.created_at,
                    (select r.ats from r where r.friend = f.friend and r.n = public.kr8_rcfg('conn_task_days', 3)) old_at,
                    least((select count(*)::int from r where r.friend = f.friend), public.kr8_rcfg('conn_task_days', 3)) old_days,
                    -- the first day back at or after the switch (a friend who came back before it counts when back again in the new week)
                    (select min(q.ats) from q, v where q.friend = f.friend and q.n >= v.k and q.ats >= v.t0) new_at,
                    least(1 + (select count(*)::int from q, v where q.friend = f.friend and q.ats >= v.t0), (select v.k + 1 from v)) new_days
               from f)
  select z.inviter, z.friend, z.created_at,
         case when now() >= v.t0 then z.new_days else z.old_days end,
         case when z.old_at < v.t0 then z.old_at          -- already active under the old rule before the switch: unchanged (this week and earlier)
              when z.new_at is not null then z.new_at     -- rule v2: counts in the week they came back (always on/after the switch)
              else z.old_at end                           -- safety: the old rule never loses a friend after the switch either
    from z cross join v
$function$;

CREATE OR REPLACE FUNCTION public.kr8_rules_v3_me()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare uid uuid := auth.uid(); t boolean; w0 timestamptz := public.kr8_week_start(now()); wk date; r jsonb; mr int; my record;
begin
  if uid is null then raise exception 'KR8_SIGN_IN'; end if;
  t := public.kr8_is_test_member(uid);
  wk := (w0 at time zone 'Asia/Bangkok')::date;
  create temp table if not exists _cbm on commit drop as select * from public.kr8_connectors_board(w0, t) limit 0;
  delete from _cbm where true; insert into _cbm select * from public.kr8_connectors_board(w0, t);
  select * into my from _cbm where member_id = uid;
  select jsonb_build_object(
    'on', now() >= public.kr8_v3_from(), 'week_start', w0, 'ends_at', w0 + interval '7 days',
    'prizes', jsonb_build_array(public.kr8_rcfg('conn_prize_1', 400), public.kr8_rcfg('conn_prize_2', 250), public.kr8_rcfg('conn_prize_3', 150), public.kr8_rcfg('conn_prize_4', 100)),
    'min_active', public.kr8_rcfg('conn_min_active', 3), 'min_rings', public.kr8_rcfg('conn_min_rings', 25), 'task_days', public.kr8_rcfg('conn_task_days', 3),
    'return_days', public.kr8_rcfg('conn_return_days', 2), 'rule_v2_from', to_timestamp(public.kr8_rcfg('conn_rule_v2_from', 2147483647)),   -- m305
    'rule_v2', now() >= to_timestamp(public.kr8_rcfg('conn_rule_v2_from', 2147483647)),
    'friend_face', public.kr8_rcfg('invite', 10), 'friend_post', public.kr8_rcfg('friend_post', 10), 'friend_week_max', public.kr8_rcfg('friend_week_max', 5),
    'rows', coalesce((select jsonb_agg(jsonb_build_object('rank', c.rk, 'user_id', c.member_id, 'first_name', m.first_name, 'pv', case when m.photo is null then null else left(md5(m.photo), 12) end,
                'n', c.active_n, 'rings', c.own_rings, 'qualified', c.qualified, 'is_me', c.member_id = uid,
                'prize', case when c.qualified and c.rk <= 4 then public.kr8_rcfg('conn_prize_' || c.rk, 0) else 0 end,
                'needs', case when not c.qualified and c.active_n >= public.kr8_rcfg('conn_min_active', 3) then public.kr8_rcfg('conn_min_rings', 25) end,
                'faces', (select jsonb_agg(jsonb_build_object('user_id', fm.user_id, 'pv', case when fm.photo is null then null else left(md5(fm.photo), 12) end) order by o) from unnest(c.friends[1:3]) with ordinality u(f, o) join public.kr8_members fm on fm.user_id = u.f), 'faces_n', cardinality(c.friends))
              order by c.rk) from _cbm c join public.kr8_members m on m.user_id = c.member_id
              where c.rk <= 30 or c.member_id = uid), '[]'::jsonb),
    'me', jsonb_build_object('rank', my.rk, 'n', coalesce(my.active_n, 0), 'qualified', coalesce(my.qualified, false),
              'rings', coalesce(my.own_rings, (select b.rings from public.kr8_week_board_fast(w0, t) b where b.member_id = uid), 0),
              'above', (select jsonb_build_object('rank', a.rk, 'n', a.active_n) from _cbm a where a.rk = coalesce(my.rk, (select count(*) + 1 from _cbm)) - 1),
              'friend_rings', case when t then 0 else public.kr8_invite_rings(uid, w0, w0 + interval '7 days')
                  - coalesce((select sum(l.delta) from public.kr8_rings_ledger l where l.member_id = uid and l.reason = 'invite_welcome' and l.created_at >= w0 and l.created_at < w0 + interval '7 days'), 0) end,
              'paid_partner', public.kr8_is_paid_recruiter(uid)),
    'friends', coalesce((select jsonb_agg(jsonb_build_object('user_id', fm.user_id, 'pv', case when fm.photo is null then null else left(md5(fm.photo), 12) end, 'first_name', fm.first_name, 'days', cf.days,
                   'active', cf.active_at is not null, 'joined_at', cf.joined_at, 'this_week', cf.active_at >= w0)
                 order by (cf.active_at is null), cf.joined_at desc)
               from public.kr8_conn_friends(uid, t) cf join public.kr8_members fm on fm.user_id = cf.friend
              where (cf.active_at is null and cf.joined_at >= now() - interval '7 days') or cf.active_at >= w0), '[]'::jsonb),
    'brought', (select count(*) from public.kr8_members f where public.kr8_inviter_of(f.user_id) = uid and coalesce(f.verified, false) and not coalesce(f.ghost, false)),
    'w50', jsonb_build_object('target', public.kr8_rcfg('w50_rings', 50), 'slots', public.kr8_rcfg('w50_slots', 10), 'amount', public.kr8_rcfg('w50_thb', 50),
              'left', greatest(0, public.kr8_rcfg('w50_slots', 10) - (select count(*)::int from public.kr8_prizes p where p.kind = 'weekly50' and p.week = wk and p.is_test = t)),
              'mine', exists (select 1 from public.kr8_prizes p where p.kind = 'weekly50' and p.week = wk and p.member_id = uid and p.status <> 'cancelled'),
              'new', coalesce((select (m.created_at >= w0 and m.created_at < w0 + interval '7 days') from public.kr8_members m where m.user_id = uid), false))
  ) into r;
  return r;
end $function$
;

CREATE OR REPLACE FUNCTION public.kr8_friend_push_tick()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare since timestamptz; now0 timestamptz := now(); w0 timestamptz := public.kr8_week_start(now()); r record; me record; ab record; th boolean; nj int := 0; na int := 0; body text;
  v2 timestamptz := to_timestamp(public.kr8_rcfg('conn_rule_v2_from', 2147483647));   -- m305
begin
  if public.kr8_rcfg('v3_push_on', 1) <> 1 or now() < public.kr8_v3_from() then return '{}'::jsonb; end if;
  select ts into since from public.kr8_v3_state where key = 'friend_push' for update;
  since := greatest(coalesce(since, now0 - interval '10 minutes'), public.kr8_v3_from(), now0 - interval '1 hour');
  create temp table if not exists _cb on commit drop as select * from public.kr8_connectors_board(w0, false) limit 0;
  delete from _cb where true; insert into _cb select * from public.kr8_connectors_board(w0, false);
  -- joined (face check passed, +10 credited)
  for r in select l.member_id inv, l.ref_id::uuid friend, f.first_name from public.kr8_rings_ledger l join public.kr8_members f on f.user_id::text = l.ref_id
            where l.reason = 'invite' and l.created_at >= since and l.created_at < now0 and not public.kr8_is_paid_recruiter(l.member_id) loop
    select * into me from _cb where member_id = r.inv;
    th := public.kr8_push_lang(r.inv) = 'th';
    body := case when now0 >= v2 then   -- m305: rule v2 wording from Mon 7 Dec 00:00 Bangkok
                   case when th then '+10 ริงให้คุณ · ถ้าเพื่อนกลับมาเปิดกริ๊ง!อีกวัน จะนับเป็นเพื่อนที่ใช้งานจริงบนบอร์ดคอนเนคเตอร์'
                        else '+10 Rings for you · when they come back on another day, they count on Connectors' end
                 when th then '+10 ริงให้คุณ · เพื่อนทำภารกิจรายวันครบ 3 วัน = เพื่อนที่ใช้งานจริงบนบอร์ดคอนเนคเตอร์'
                 else '+10 Rings for you · daily tasks on 3 days make them an active friend on Connectors' end;
    -- m269 (founder pick 10 B): "🎉 Fing joined through you" + "you're now #3 Connector · 2 more friends to #2 · +10 Rings"
    if me.rk is not null then
      if me.rk > 1 then select * into ab from _cb where rk = me.rk - 1; end if;
      body := case when th then 'ตอนนี้คุณเป็นคอนเนคเตอร์อันดับ ' || me.rk
                     || case when me.rk > 1 then ' · อีก ' || greatest(1, ab.active_n - me.active_n + 1) || ' เพื่อนถึงอันดับ ' || (me.rk - 1) else '' end || ' · +10 ริงให้คุณ'
                   else 'You’re now #' || me.rk || ' Connector'
                     || case when me.rk > 1 then ' · ' || greatest(1, ab.active_n - me.active_n + 1) || ' more friends to #' || (me.rk - 1) else '' end || ' · +10 Rings for you' end;
    end if;
    perform public.kr8_push_queue('friend', r.inv, false, '🎉 ' || left(coalesce(r.first_name, case when th then 'เพื่อน' else 'A friend' end), 30) || case when th then ' สมัครผ่านคุณแล้ว' else ' joined through you' end, body,
      '/app/?tab=me&open=rewards', md5('fj:' || r.friend::text)::uuid, true);
    nj := nj + 1;
  end loop;
  -- became active
  for r in select c.inviter inv, c.friend, c.active_at, f.first_name from public.kr8_conn_friends(null, false) c join public.kr8_members f on f.user_id = c.friend
            where c.active_at >= since and c.active_at < now0 loop
    select * into me from _cb where member_id = r.inv;
    th := public.kr8_push_lang(r.inv) = 'th';
    body := case when th then case when r.active_at >= v2 then 'กลับมาเปิดกริ๊ง!อีกวันแล้ว' else 'ทำภารกิจครบ 3 วัน' end   -- m305
                   || ' · ตอนนี้คุณมีเพื่อนที่ใช้งานจริง ' || coalesce(me.active_n, 1) || ' คน' || case when me.rk is not null then ' · คอนเนคเตอร์อันดับ ' || me.rk else '' end
                 else case when r.active_at >= v2 then 'Came back on another day' else 'Daily tasks on 3 days done' end
                   || ' · you have ' || coalesce(me.active_n, 1) || ' active friends' || case when me.rk is not null then ' · #' || me.rk || ' Connector' else '' end end;
    perform public.kr8_push_queue('friend', r.inv, false, '🎉 ' || left(coalesce(r.first_name, case when th then 'เพื่อน' else 'A friend' end), 30) || case when th then ' เป็นเพื่อนที่ใช้งานจริงแล้ว' else ' is now an active friend' end, body,
      '/app/?tab=me&open=rewards', md5('fa:' || r.friend::text)::uuid, true);
    na := na + 1;
  end loop;
  update public.kr8_v3_state set ts = now0 where key = 'friend_push';
  return jsonb_build_object('joined', nj, 'active', na);
end $function$
;

revoke execute on function public.kr8_conn_friends(uuid, boolean) from public, anon, authenticated;
revoke execute on function public.kr8_friend_push_tick() from public, anon, authenticated;
revoke execute on function public.kr8_rules_v3_me() from public, anon;
grant execute on function public.kr8_rules_v3_me() to authenticated;
commit;
