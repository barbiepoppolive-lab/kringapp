-- m316 (round 8, 6 Dec 2026): the one-tap "Get prize & friend alerts" button. NOT APPLIED (coordinator applies after review).
-- Read-only helpers, no new tables: the button's taps and successes are logged through the existing kr8_log_client
-- (kind 'alerts_btn', code tap / on / denied / error / line_go, detail '<where> <route>'); reach comes from the existing tables:
--   phone push = kr8_push_subs; LINE = kr8_line_links, unless kr8_push_line marked the member not a friend of the OA after their last
--   LINE login (the same rule kr8_push_queue uses, 0059). Men are never counted as LINE-reachable (LINE messages aren't sent to men).
-- The app works without this migration (the button then uses this phone's own push state only); with it, the button hides for
-- members already reachable on another phone or on LINE. Undo: m316_alerts_reach_UNDO.sql.
begin;

-- the signed-in member's reach (the app shows the button only when need = true)
create or replace function public.kr8_reach_me() returns jsonb
language plpgsql stable security definer set search_path to 'public', 'pg_temp' as $$
declare uid uuid := auth.uid(); m record; push_on boolean; linked boolean; line_ok boolean;
begin
  if uid is null then raise exception 'KR8_SIGN_IN'; end if;
  select user_id, gender into m from public.kr8_members where user_id = uid;
  push_on := exists (select 1 from public.kr8_push_subs s where s.user_id = uid);
  linked := exists (select 1 from public.kr8_line_links l where l.user_id = uid);
  line_ok := linked and coalesce(m.gender, '') <> 'male'
    and not exists (select 1 from public.kr8_line_links l join public.kr8_push_line x on x.line_sub = l.line_sub
                     where l.user_id = uid and x.not_friend_at is not null and l.last_login_at <= x.not_friend_at);
  return jsonb_build_object('member', m.user_id is not null, 'push', push_on, 'line', line_ok, 'line_linked', linked,
    'male', coalesce(m.gender, '') = 'male', 'need', m.user_id is not null and not push_on and not line_ok);
end $$;
revoke all on function public.kr8_reach_me() from public, anon;
grant execute on function public.kr8_reach_me() to authenticated;

-- admin overview line: members active in the last 14 days, reachable by phone push / LINE / neither, and the button's last 7 days
create or replace function public.kr8_admin_reach(p_days int default 14) returns jsonb
language plpgsql stable security definer set search_path to 'public', 'pg_temp' as $$
declare since timestamptz := now() - make_interval(days => greatest(1, least(coalesce(p_days, 14), 60)));
begin
  if not public.kr8_is_admin() then raise exception 'KR8_ADMIN_ONLY'; end if;
  return (
    with a as (
      select m.user_id,
             exists (select 1 from public.kr8_push_subs s where s.user_id = m.user_id) p,
             coalesce(m.gender, '') <> 'male' and exists (select 1 from public.kr8_line_links l where l.user_id = m.user_id
               and not exists (select 1 from public.kr8_push_line x where x.line_sub = l.line_sub and x.not_friend_at is not null and l.last_login_at <= x.not_friend_at)) l
        from public.kr8_members m
       where public.kr8_is_real_member(m.user_id) and public.kr8_last_seen(m.user_id) > since),
    b as (select e.code, split_part(coalesce(e.detail, ''), ' ', 2) route, e.user_id from public.kr8_client_events e
           where e.kind = 'alerts_btn' and e.created_at > now() - interval '7 days')
    select jsonb_build_object('days', greatest(1, least(coalesce(p_days, 14), 60)),
      'active', (select count(*) from a), 'push', (select count(*) from a where p), 'line', (select count(*) from a where l and not p),
      'neither', (select count(*) from a where not p and not l),
      'week_taps', (select count(distinct user_id) from b where code = 'tap'),
      'week_on_push', (select count(distinct user_id) from b where code = 'on' and route = 'push'),
      'week_on_line', (select count(distinct user_id) from b where code = 'on' and route = 'line')));
end $$;
revoke all on function public.kr8_admin_reach(int) from public, anon;
grant execute on function public.kr8_admin_reach(int) to authenticated;

commit;
