-- m321 UNDO: weekly board and prize gate count friends at the face check again (m318 / m320). Data is untouched.
begin;
create or replace function pg_temp.m321u_patch(p_sig text, p_old text, p_new text) returns void language plpgsql as $p$
declare d text := pg_get_functiondef(p_sig::regprocedure);
begin if position(p_old in d) > 0 then execute replace(d, p_old, p_new); end if; end $p$;
select pg_temp.m321u_patch('kr8_gate_me()', $p$,
                            'friends_pending', public.kr8_friends_pending(uid), 'active_days', public.kr8_rcfg('rv_friend_active_days', 3));   -- m320 + m321$p$, $p$);   -- m320$p$);
select pg_temp.m321u_patch('kr8_rv_rules()', $p$, 'active_days', public.kr8_rcfg('rv_friend_active_days', 3)),$p$, $p$),$p$);
create or replace function public.kr8_rv5_scores(t0 timestamptz, t1 timestamptz, p_test boolean)
returns table(member_id uuid, pts integer, views integer, vhearts integer, friends integer, last_at timestamptz)
language sql stable security definer set search_path to 'public', 'pg_temp' as $$
  with v as (select r.member_id m, count(*) n, max(r.created_at) at from public.kr8_reach_views r
              where r.counted and r.created_at >= t0 and r.created_at < t1 group by 1),
  o as (select p.author m, count(distinct (o.bkk_date, coalesce(o.app_did, o.device))) n, max(o.created_at) at
          from public.kr8_share_opens o join public.kr8_posts p on p.id = o.post_id
         where o.ok and o.created_at >= t0 and o.created_at < t1 group by 1),
  h as (select x.author m, count(*) n, max(x.created_at) at from public.kr8_visitor_hearts x
         where x.accepted and x.author is not null and x.created_at >= t0 and x.created_at < t1 group by 1),
  f as (select l.member_id m, count(*) n, max(l.created_at) at from public.kr8_rings_ledger l
         where l.reason = 'invite' and l.delta > 0 and l.created_at >= t0 and l.created_at < t1 group by 1),
  u as (select m from v union select m from o union select m from h union select m from f)
  select u.m, (coalesce(v.n, 0) + coalesce(o.n, 0)) * public.kr8_rcfg('rv5_pts_view', 1) + coalesce(h.n, 0) * public.kr8_rcfg('rv5_pts_vheart', 2)
              + coalesce(f.n, 0) * public.kr8_rcfg('rv5_pts_friend', 25),
         (coalesce(v.n, 0) + coalesce(o.n, 0))::int, coalesce(h.n, 0)::int, coalesce(f.n, 0)::int, greatest(v.at, o.at, h.at, f.at)
    from u left join v on v.m = u.m left join o on o.m = u.m left join h on h.m = u.m left join f on f.m = u.m
   where public.kr8_is_test_member(u.m) = p_test
$$;
revoke all on function public.kr8_rv5_scores(timestamptz, timestamptz, boolean) from public, anon, authenticated;
-- m320's friends count (invite rows in the week)
create or replace function public.kr8_week_friends(p_uid uuid, p_w0 timestamptz) returns integer
language sql stable security definer set search_path to 'public', 'pg_temp' as $$
  select count(*)::int from public.kr8_rings_ledger l
   where l.member_id = p_uid and l.reason = 'invite' and l.delta > 0 and l.created_at >= p_w0 and l.created_at < p_w0 + interval '7 days' $$;
revoke all on function public.kr8_week_friends(uuid, timestamptz) from public, anon, authenticated;
drop function if exists public.kr8_friends_pending(uuid);
drop function if exists public.kr8_my_invited(uuid);
drop function if exists public.kr8_friend_active_at(uuid, timestamptz);
delete from public.kr8_rings_config where key = 'rv_friend_active_days';
commit;
