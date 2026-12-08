-- m330 (8 Dec 2026, founder): "one phone, many accounts" RED FLAG for the admin. READ ONLY, no data changes. NOT APPLIED to live (branch phoneflag-8dec).
-- Groups every account that shares a phone (kr8_account_links reason 'device' with a STRONG signal only: 'same phone' or 'own face refused on this phone', joined into connected groups, so A-B and B-C make one phone of 3).
-- 'share opens' (a friend tapping your link) is a WEAK signal: it never groups accounts; the group only carries opened_each_other = true so the card can say "also opened each other's links".
-- RED = 3+ accounts on one phone, or 2+ accounts where any won/claimed a prize or sits in this week's top-10 places. AMBER = other 2-account phones.
-- reviewed = every device link inside the group has been dismissed ("Different people") or all but one account is hidden (ghost), i.e. nothing left to decide.
-- Undo: m330_admin_phone_flags_UNDO.sql.
begin;

create or replace function public.kr8_admin_phone_flags() returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare r jsonb; w0 timestamptz := public.kr8_week_start(now());
begin
  if auth.uid() is null then raise exception 'unauthenticated'; end if;
  if public.kr8_is_admin() is distinct from true then raise exception 'KR8_ADMIN_ONLY'; end if;
  with recursive
  e as materialized (
    select l.a, l.b, l.first_at, l.last_at, l.dismissed_at from public.kr8_account_links l
     where l.reason = 'device' and coalesce(l.detail->>'where', 'same phone') in ('same phone', 'own face refused on this phone')),
  nodes as (select a n from e union select b from e),
  comp(n, c) as (
    select n, n from nodes
    union
    select case when e.a = comp.n then e.b else e.a end, comp.c from comp join e on comp.n in (e.a, e.b)),
  lab as (select n, min(c::text)::uuid grp from comp group by n),
  mem as materialized (
    select lab.grp, x.user_id, x.member_no, x.first_name, x.photo, x.created_at, x.last_active_at, coalesce(x.verified, false) verified, coalesce(x.ghost, false) ghost,
           (select v.status from public.kr8_verifications v where v.user_id = x.user_id order by v.created_at desc limit 1) face,
           coalesce((select sum(g.delta) from public.kr8_rings_ledger g where g.member_id = x.user_id and g.delta > 0 and g.created_at >= w0), 0)::int rings_week,
           (select count(*) from public.kr8_prizes p where p.member_id = x.user_id and not p.is_test and p.status in ('won', 'claimed')) prizes,
           (select count(*) from public.kr8_prizes p where p.member_id = x.user_id and not p.is_test and p.status = 'claimed') prizes_claimed
      from lab join public.kr8_members x on x.user_id = lab.n
     where not public.kr8_is_team(x.user_id) and not public.kr8_is_test_member(x.user_id)),
  top10 as materialized (
    select z.member_id from (select g.member_id, sum(g.delta) s from public.kr8_rings_ledger g join public.kr8_members q on q.user_id = g.member_id
       where g.delta > 0 and g.created_at >= w0 and not coalesce(q.ghost, false) and not public.kr8_is_team(g.member_id) and not public.kr8_is_test_member(g.member_id)
       group by 1 order by 2 desc limit 10) z),
  gs as (
    select m.grp, count(*) n, count(*) filter (where not m.ghost) live_n, bool_or(m.prizes > 0) any_prize, bool_or(m.user_id in (select member_id from top10)) any_place,
           (select min(e.first_at) from e where e.a in (select user_id from mem m2 where m2.grp = m.grp)) first_at,
           (select max(e.last_at) from e where e.a in (select user_id from mem m2 where m2.grp = m.grp)) last_at,
           coalesce((select bool_and(e.dismissed_at is not null) from e where e.a in (select user_id from mem m2 where m2.grp = m.grp) and e.b in (select user_id from mem m3 where m3.grp = m.grp)), false) all_dismissed
      from mem m group by m.grp having count(*) >= 2)
  select coalesce(jsonb_agg(jsonb_build_object(
      'key', gs.grp, 'n', gs.n,
      'severity', case when gs.n >= 3 or gs.any_prize or gs.any_place then 'red' else 'amber' end,
      'first_at', gs.first_at, 'last_at', gs.last_at,
      'opened_each_other', exists (select 1 from public.kr8_account_links w where w.reason = 'device' and w.detail->>'where' = 'share opens'
                                     and w.a in (select user_id from mem m2 where m2.grp = gs.grp) and w.b in (select user_id from mem m3 where m3.grp = gs.grp)),
      'reviewed', gs.all_dismissed or gs.live_n <= 1,
      'accounts', (select jsonb_agg(jsonb_build_object('user_id', m.user_id, 'no', m.member_no, 'name', m.first_name, 'photo', m.photo, 'joined_at', m.created_at,
          'last_active_at', m.last_active_at, 'verified', m.verified, 'face', m.face, 'ghost', m.ghost, 'rings_week', m.rings_week, 'prizes', m.prizes,
          'prizes_claimed', m.prizes_claimed, 'in_places', m.user_id in (select member_id from top10)) order by m.created_at) from mem m where m.grp = gs.grp)
    ) order by (gs.n >= 3 or gs.any_prize or gs.any_place) desc, gs.n desc, gs.last_at desc), '[]'::jsonb) into r from gs;
  return jsonb_build_object('at', now(), 'groups', r);
end $$;

revoke execute on function public.kr8_admin_phone_flags() from public, anon;
grant execute on function public.kr8_admin_phone_flags() to authenticated;
commit;
