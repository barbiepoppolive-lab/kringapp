-- m330 (8 Dec 2026, founder): the Lucky card goal is picked ONCE per Bangkok day, and the server remembers it. NOT APPLIED to live (branch luckfix-8dec).
-- Audit of live 8 Dec: kr8_luck_flip is already once-a-day (one kr8_luck_draws row per member + day, a second call returns 'already' and changes nothing,
-- advisory lock against races). What the server did NOT hold is the picked goal: it lived only in this phone's localStorage, so another device or cleared
-- storage showed the five goal chips again. This adds the goal to today's draw: first pick wins, a second call changes nothing and returns the stored goal.
-- Client (luckfix-8dec) works with or without this migration (it calls kr8_luck_set_goal best-effort and reads luck.goal if present).
-- Undo: m330_luck_goal_once_a_day_UNDO.sql (restores kr8_luck_today without goal; leaves the column, harmless).
begin;

alter table public.kr8_luck_draws add column if not exists goal text;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'kr8_luck_draws_goal_chk') then
    alter table public.kr8_luck_draws add constraint kr8_luck_draws_goal_chk check (goal is null or goal in ('money','love','work','luck','charm'));
  end if;
end $$;

create or replace function public.kr8_luck_set_goal(p_goal text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare uid uuid := auth.uid(); d date := public.kr8_bkk_day(); g text;
begin
  if uid is null then raise exception 'KR8_SIGN_IN'; end if;
  if p_goal is null or p_goal not in ('money','love','work','luck','charm') then raise exception 'KR8_BAD_GOAL'; end if;
  perform pg_advisory_xact_lock(hashtext('kr8_luck:' || uid::text));
  -- only today's existing draw (made by kr8_luck_flip), and only while no goal is stored: first pick wins
  update public.kr8_luck_draws set goal = p_goal where member_id = uid and day = d and goal is null;
  select goal into g from public.kr8_luck_draws where member_id = uid and day = d;
  return jsonb_build_object('day', d, 'goal', g, 'locked', g is not null);
end $$;
revoke all on function public.kr8_luck_set_goal(text) from public, anon;
grant execute on function public.kr8_luck_set_goal(text) to authenticated;

create or replace function public.kr8_luck_today() returns jsonb
language plpgsql stable security definer set search_path to 'public', 'pg_temp' as $$
declare uid uuid := auth.uid(); d date := public.kr8_bkk_day(); dr public.kr8_luck_draws; base jsonb;
begin
  if uid is null then raise exception 'KR8_SIGN_IN'; end if;
  if public.kr8_rcfg('luck_on', 1) <> 1 then return jsonb_build_object('on', false, 'day', d); end if;  -- m328 hold
  base := jsonb_build_object('on', public.kr8_rv_view(uid), 'day', d) || public.kr8_rv_prompt(d);
  if not public.kr8_rv_view(uid) then return base; end if;
  if not exists (select 1 from public.kr8_members where user_id = uid) then return base || jsonb_build_object('visitor', true); end if;
  select * into dr from public.kr8_luck_draws where member_id = uid and day = d;
  return base || jsonb_build_object('visitor', false, 'flipped', dr.member_id is not null, 'boost', dr.boost, 'golden', coalesce(dr.boost = 10, false),
    'goal', dr.goal,
    'posted', exists (select 1 from public.kr8_posts p where p.author = uid and p.kind = 'soi' and p.status = 'approved' and not p.hidden
                       and (p.created_at at time zone 'Asia/Bangkok')::date = d),
    'paid', dr.paid_at is not null, 'week', public.kr8_luck_week_of(uid));
end $$;

commit;
