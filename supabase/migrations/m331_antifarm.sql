-- m331 (8 Dec 2026, founder approved all three layers 13:24 IST): anti Ring-farming, "one phone, many accounts". NOT APPLIED to live (branch antifarm-8dec).
-- STRONG phone signals = kr8_account_links reason 'device' with detail->>'where' in ('same phone','own face refused on this phone'), not dismissed, seen in the last
-- antifarm_link_days (30). 'share opens' is WEAK (a friend tapping your link) and never groups accounts. Accounts joined by strong links (A-B, B-C) are ONE phone.
--  (a) one phone = one prize spot: kr8_week_board / kr8_week_board_at / kr8_rv_race keep only the best account of a phone; the others drop off the ranking and the next member moves up.
--  (b) accounts of one phone earn 0 from each other (invite, invite_bonus, invite_post, invite_welcome, hello_reply, answer_back, twin_reveal): new ledger trigger kr8_antifarm_ledger;
--      they do not count as each other's "active friends" (kr8_week_friends, kr8_my_invited) and an invite between them never counts on the board (kr8_invite_pair_ok).
--  (c) same-face dedupe at sign-up 95 -> 90 % (kr8_rings_config face_aws_dup_min, tune there).
--  (d) payout auto-hold: kr8_claim_refuse_reason says 'Shared phone: ...' for a winner whose phone-mate earned more Rings; kr8_claim_prize already holds on that and kr8_claim_decider_run refuses it.
--  Admin: kr8_admin_paused_accounts (list), kr8_admin_paused_remove / _warn / _restore (every action logged in kr8_admin_actions_log).
-- Switch the whole thing off with kr8_rings_config antifarm_one_spot = 0. Undo: m331_antifarm_UNDO.sql (originals are kept as *_pre331).
begin;

insert into public.kr8_rings_config (key, value, note) values
  ('antifarm_one_spot', 1, 'm331: 1 = one prize spot per phone, 0 = off'),
  ('antifarm_link_days', 30, 'm331: a strong same-phone link counts for this many days after it was last seen')
on conflict (key) do nothing;
update public.kr8_rings_config set value = 90, note = coalesce(note, '') || ' | m331 (8 Dec): 95 -> 90', updated_at = now() where key = 'face_aws_dup_min';

-- ---- helpers (internal, not callable by the app) ----
create or replace function public.kr8_phone_groups() returns table (member_id uuid, grp uuid)
language sql stable security definer set search_path = public, pg_temp as $$
  with recursive
  e as materialized (select l.a, l.b from public.kr8_account_links l
     where l.reason = 'device' and l.dismissed_at is null
       and coalesce(l.detail->>'where', 'same phone') in ('same phone', 'own face refused on this phone')
       and l.last_at >= now() - make_interval(days => public.kr8_rcfg('antifarm_link_days', 30))),
  nodes as (select a n from e union select b from e),
  comp(n, c) as (select n, n from nodes
                 union select case when e.a = comp.n then e.b else e.a end, comp.c from comp join e on comp.n in (e.a, e.b))
  select n, min(c::text)::uuid from comp group by n $$;

create or replace function public.kr8_same_phone(x uuid, y uuid) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select x is not null and y is not null and x <> y
     and exists (select 1 from public.kr8_phone_groups() g1 join public.kr8_phone_groups() g2 on g2.grp = g1.grp where g1.member_id = x and g2.member_id = y) $$;

-- ---- (a) one prize spot per phone ----
alter function public.kr8_week_board(timestamptz, boolean) rename to kr8_week_board_pre331;
alter function public.kr8_week_board_at(timestamptz, timestamptz, boolean) rename to kr8_week_board_at_pre331;
alter function public.kr8_rv_race(date, boolean, timestamptz) rename to kr8_rv_race_pre331;

create or replace function public.kr8_week_board(p_w0 timestamptz, p_test boolean)
returns table (member_id uuid, rings integer, rk integer, first_at timestamptz, reels jsonb)
language sql stable security definer set search_path = public, pg_temp as $$
  with s as (select * from public.kr8_reel_scores_adj(p_w0, p_w0 + interval '7 days', p_w0 + interval '7 days', p_test) where not public.kr8_rv_week(p_w0)),
  r as (select s.*, row_number() over (partition by s.author order by s.score desc, s.posted_at asc, s.post_id) n,
               row_number() over (partition by s.author, (s.posted_at at time zone 'Asia/Bangkok')::date
                                  order by s.score desc, s.posted_at asc, s.post_id) dn
          from s),
  m as (select r.author, sum(r.score)::int rings, min(r.posted_at) filter (where r.n = 1) first_at, jsonb_agg(r.post_id order by r.n) reels
        from r
        where case when public.kr8_board_v2(p_w0) then r.dn = 1 and (r.n = 1 or r.score > 0)
                   else r.n <= greatest(public.kr8_rcfg('best_reels', 2), 1) and (r.n = 1 or r.score > 0) end
        group by r.author
        union all
        select x.author, x.rings, x.first_at, x.reels from public.kr8_rv_board_hearts(p_w0, p_w0 + interval '7 days', p_test) x
         where public.kr8_rv_week(p_w0)),
  tk as (select l.member_id author, sum(l.delta)::int rings, min(l.created_at) first_at, max(l.created_at) last_at
         from public.kr8_rings_ledger l
         where (l.reason in ('task', 'ask_open', 'ask_award', 'daily_top', 'daily_climb', 'twin_reveal', 'hello_reply')
                or (public.kr8_rv_week(p_w0) and l.reason in ('daily_set', 'luck', 'answer_back', 'q_answered', 'rv_streak', 'visitor_heart', 'reach_quest', 'reach_top', 'friends3'))) and l.created_at >= p_w0 and l.created_at < p_w0 + interval '7 days'
           and public.kr8_is_test_member(l.member_id) = p_test
         group by l.member_id),
  u as (select coalesce(m.author, tk.author) author, coalesce(m.rings, 0) + coalesce(tk.rings, 0) rings,
               coalesce(m.first_at, tk.first_at) first_at, coalesce(m.reels, '[]'::jsonb) reels, tk.last_at
        from m full join tk on tk.author = m.author),
  t as (select u.author, u.rings + case when p_test then 0 else public.kr8_invite_rings(u.author, p_w0, p_w0 + interval '7 days') end rings,
               u.first_at, u.reels, u.last_at from u),
  -- who may be ranked at all (unchanged rules: face-checked, not a ghost, not banned, not a held minor)
  el as (select t.*, mm.member_no mno from t join public.kr8_members mm on mm.user_id = t.author
          where not public.kr8_minor_held(t.author)
            and (coalesce(mm.verified, false) or p_test)
            and not coalesce(mm.ghost, false)
            and not exists (select 1 from public.kr8_prize_bans b where b.user_id = t.author and b.scope = 'all')),
  -- m331: one phone = one prize spot, the best account of the phone stays
  d as (select el.*, row_number() over (partition by coalesce(g.grp, el.author) order by el.rings desc, el.last_at asc nulls last, el.first_at asc, el.mno asc) gr
          from el left join public.kr8_phone_groups() g on g.member_id = el.author)
  select d.author, d.rings, (row_number() over (order by d.rings desc, d.last_at asc nulls last, d.first_at asc, d.mno asc))::int, d.first_at, d.reels
    from d where d.gr = 1 or public.kr8_rcfg('antifarm_one_spot', 1) = 0
$$;

create or replace function public.kr8_week_board_at(p_w0 timestamptz, p_asof timestamptz, p_test boolean)
returns table (member_id uuid, rings integer, rk integer, first_at timestamptz, reels jsonb)
language sql stable security definer set search_path = public, pg_temp as $$
  with s as (select * from public.kr8_reel_scores_adj(p_w0, p_w0 + interval '7 days', least(p_asof, p_w0 + interval '7 days'), p_test) where not public.kr8_rv_week(p_w0)),
  r as (select s.*, row_number() over (partition by s.author order by s.score desc, s.posted_at asc, s.post_id) n,
               row_number() over (partition by s.author, (s.posted_at at time zone 'Asia/Bangkok')::date
                                  order by s.score desc, s.posted_at asc, s.post_id) dn
          from s),
  m as (select r.author, sum(r.score)::int rings, min(r.posted_at) filter (where r.n = 1) first_at, jsonb_agg(r.post_id order by r.n) reels
        from r
        where case when public.kr8_board_v2(p_w0) then r.dn = 1 and (r.n = 1 or r.score > 0)
                   else r.n <= greatest(public.kr8_rcfg('best_reels', 2), 1) and (r.n = 1 or r.score > 0) end
        group by r.author
        union all
        select x.author, x.rings, x.first_at, x.reels from public.kr8_rv_board_hearts(p_w0, least(p_asof, p_w0 + interval '7 days'), p_test) x
         where public.kr8_rv_week(p_w0)),
  tk as (select l.member_id author, sum(l.delta)::int rings, min(l.created_at) first_at, max(l.created_at) last_at
         from public.kr8_rings_ledger l
         where (l.reason in ('task', 'ask_open', 'ask_award', 'twin_reveal', 'hello_reply')
                or (public.kr8_rv_week(p_w0) and l.reason in ('daily_set', 'luck', 'answer_back', 'q_answered', 'rv_streak', 'visitor_heart', 'reach_quest', 'reach_top', 'friends3'))) and l.created_at >= p_w0 and l.created_at < least(p_asof, p_w0 + interval '7 days')
           and public.kr8_is_test_member(l.member_id) = p_test
         group by l.member_id),
  u as (select coalesce(m.author, tk.author) author, coalesce(m.rings, 0) + coalesce(tk.rings, 0) rings,
               coalesce(m.first_at, tk.first_at) first_at, coalesce(m.reels, '[]'::jsonb) reels, tk.last_at
        from m full join tk on tk.author = m.author),
  t as (select u.author, u.rings + case when p_test then 0 else public.kr8_invite_rings(u.author, p_w0, least(p_asof, p_w0 + interval '7 days')) end rings,
               u.first_at, u.reels, u.last_at from u),
  el as (select t.*, mm.member_no mno from t join public.kr8_members mm on mm.user_id = t.author
          where not public.kr8_minor_held(t.author)
            and (coalesce(mm.verified, false) or p_test)
            and not coalesce(mm.ghost, false)
            and not exists (select 1 from public.kr8_prize_bans b where b.user_id = t.author and b.scope = 'all')),
  d as (select el.*, row_number() over (partition by coalesce(g.grp, el.author) order by el.rings desc, el.last_at asc nulls last, el.first_at asc, el.mno asc) gr
          from el left join public.kr8_phone_groups() g on g.member_id = el.author)
  select d.author, d.rings, (row_number() over (order by d.rings desc, d.last_at asc nulls last, d.first_at asc, d.mno asc))::int, d.first_at, d.reels
    from d where d.gr = 1 or public.kr8_rcfg('antifarm_one_spot', 1) = 0
$$;

create or replace function public.kr8_rv_race(p_day date, p_test boolean, p_asof timestamptz default null)
returns table (member_id uuid, points integer, member_hearts integer, visitor_hearts integer, last_at timestamptz, member_no integer, rk integer)
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare d0 timestamptz := p_day::timestamp at time zone 'Asia/Bangkok'; d1 timestamptz := (p_day + 1)::timestamp at time zone 'Asia/Bangkok';
begin
  if not public.kr8_rv5_day(p_day) then
    return query select * from public.kr8_rv_race_hearts(p_day, p_test, p_asof);
    return;
  end if;
  -- m324: ranks by Rings earned today (>= 1), tie = who got there first. m331: one phone = one spot (best account of the phone)
  return query
  select z.member_id, z.rings, 0, 0, z.last_at, z.member_no,
         (row_number() over (order by z.rings desc, z.last_at asc nulls last, z.member_no asc))::int
    from (select w.member_id, w.rings, w.last_at, m.member_no,
                 row_number() over (partition by coalesce(g.grp, w.member_id) order by w.rings desc, w.last_at asc nulls last, m.member_no asc) gr
            from public.kr8_rings_window(d0, least(coalesce(p_asof, d1), d1), p_test) w
            join public.kr8_members m on m.user_id = w.member_id
            left join public.kr8_phone_groups() g on g.member_id = w.member_id
           where w.rings >= 1 and coalesce(m.verified, false) and not m.ghost and not public.kr8_is_team(w.member_id)
             and not public.kr8_minor_held(w.member_id)
             and not exists (select 1 from public.kr8_prize_bans x where x.user_id = w.member_id and x.scope = 'all')) z
   where z.gr = 1 or public.kr8_rcfg('antifarm_one_spot', 1) = 0;
end $$;

-- ---- (b) accounts of one phone earn nothing from each other ----
create or replace function public.kr8_antifarm_ledger() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare o uuid; u text := '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
begin
  if new.delta <= 0 or public.kr8_rcfg('antifarm_one_spot', 1) <> 1 then return new; end if;
  if new.reason in ('invite', 'invite_bonus', 'invite_post', 'invite_welcome') and new.ref_id ~ ('^' || u || '$') then o := new.ref_id::uuid;
  elsif new.reason in ('hello_reply', 'twin_reveal') and new.ref_id ~ ('^' || u || '\+' || u || '$') then
    o := (case when split_part(new.ref_id, '+', 1)::uuid = new.member_id then split_part(new.ref_id, '+', 2) else split_part(new.ref_id, '+', 1) end)::uuid;
  elsif new.reason = 'answer_back' and new.ref_id ~ ('^a:' || u || ':' || u || ':') then o := split_part(new.ref_id, ':', 3)::uuid;
  end if;
  if o is not null and public.kr8_same_phone(new.member_id, o) then return null; end if;   -- pays 0
  return new;
exception when others then return new;   -- never block a normal payment because of this check
end $$;
drop trigger if exists kr8_antifarm_ledger on public.kr8_rings_ledger;
create trigger kr8_antifarm_ledger before insert on public.kr8_rings_ledger for each row execute function public.kr8_antifarm_ledger();

-- not each other's "active friends" (4-friend gate) and an invite between them never counts on the board
alter function public.kr8_week_friends(uuid, timestamptz) rename to kr8_week_friends_pre331;
create or replace function public.kr8_week_friends(p_uid uuid, p_w0 timestamptz) returns integer
language sql stable security definer set search_path = public, pg_temp as $$
  select count(*)::int from (
    select l.ref_id::uuid friend, min(l.created_at) joined_at from public.kr8_rings_ledger l
     where l.member_id = p_uid and l.reason = 'invite' and l.delta > 0 and l.created_at >= p_w0 and l.created_at < p_w0 + interval '7 days'
       and l.ref_id ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' group by 1) f
   where public.kr8_friend_active_in(f.friend, p_w0) is not null and not public.kr8_same_phone(p_uid, f.friend) $$;

alter function public.kr8_my_invited(uuid) rename to kr8_my_invited_pre331;
create or replace function public.kr8_my_invited(p_uid uuid) returns table (friend uuid, joined_at timestamptz, active_at timestamptz)
language sql stable security definer set search_path = public, pg_temp as $$
  select f.friend, f.joined_at, public.kr8_friend_active_in(f.friend, public.kr8_week_start(now()))
    from (select l.ref_id::uuid friend, min(l.created_at) joined_at from public.kr8_rings_ledger l
           where l.member_id = p_uid and l.reason = 'invite' and l.delta > 0
             and l.ref_id ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' group by 1) f
   where not public.kr8_same_phone(p_uid, f.friend) $$;

alter function public.kr8_invite_pair_ok(uuid, uuid) rename to kr8_invite_pair_ok_pre331;
create or replace function public.kr8_invite_pair_ok(p_inviter uuid, p_friend uuid) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select public.kr8_invite_pair_ok_pre331(p_inviter, p_friend) and not public.kr8_same_phone(p_inviter, p_friend) $$;

-- ---- (d) payout auto-hold: a winner whose phone-mate earned more Rings keeps nothing; the best account of the phone keeps the prize ----
alter function public.kr8_claim_refuse_reason(uuid, text) rename to kr8_claim_refuse_reason_pre331;
create or replace function public.kr8_claim_refuse_reason(p_uid uuid, p_kind text) returns text
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare r text; me int; mn int;
begin
  r := public.kr8_claim_refuse_reason_pre331(p_uid, p_kind);
  -- the old "Same phone as #N" line counted 'share opens' too; only a strong phone counts now (a weak-only hit is dropped)
  if r like 'Same phone as #%' and not exists (select 1 from public.kr8_phone_groups() g where g.member_id = p_uid) then r := null; end if;
  if r is not null then return r; end if;
  if public.kr8_rcfg('antifarm_one_spot', 1) <> 1 then return null; end if;
  select coalesce(sum(l.delta), 0) into me from public.kr8_rings_ledger l where l.member_id = p_uid and l.delta > 0 and l.created_at >= now() - interval '9 days';
  select member_no into mn from public.kr8_members where user_id = p_uid;
  select format('Shared phone: #%s on the same phone earned more Rings this week and keeps the prize', m.member_no) into r
    from public.kr8_phone_groups() g1 join public.kr8_phone_groups() g2 on g2.grp = g1.grp and g2.member_id <> g1.member_id
    join public.kr8_members m on m.user_id = g2.member_id and not coalesce(m.ghost, false)
    cross join lateral (select coalesce(sum(l.delta), 0) s from public.kr8_rings_ledger l where l.member_id = g2.member_id and l.delta > 0 and l.created_at >= now() - interval '9 days') x
   where g1.member_id = p_uid and x.s > 0 and (x.s > me or (x.s = me and m.member_no < coalesce(mn, 2147483647)))
     and not exists (select 1 from public.kr8_prize_bans b where b.user_id = g2.member_id and b.scope = 'all')
   order by x.s desc limit 1;
  return r;
end $$;

-- ---- admin: Paused accounts ----
create or replace function public.kr8_admin_paused_accounts() returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare w0 timestamptz := public.kr8_week_start(now()); r jsonb;
begin
  if auth.uid() is null then raise exception 'unauthenticated'; end if;
  if public.kr8_is_admin() is distinct from true then raise exception 'KR8_ADMIN_ONLY'; end if;
  with grp as materialized (select * from public.kr8_phone_groups()),
  board as materialized (select b.member_id from public.kr8_week_board(w0, false) b),
  cand as (
    select b.user_id u, 'ban'::text kind, coalesce(nullif(b.reason, ''), 'Paused from prizes') why from public.kr8_prize_bans b where b.scope = 'all'
    union all
    select m.user_id, 'hidden', 'Hidden after the same-person check' from public.kr8_members m
     where coalesce(m.ghost, false) and exists (select 1 from public.kr8_account_links l where (l.a = m.user_id or l.b = m.user_id) and l.reason in ('face', 'device') and l.dismissed_at is null)
    union all
    select g.member_id, 'phone', 'Same phone as a higher-ranked account: no prize spot' from grp g join public.kr8_members m on m.user_id = g.member_id
     where not coalesce(m.ghost, false) and coalesce(m.verified, false)
       and not exists (select 1 from public.kr8_prize_bans b where b.user_id = g.member_id and b.scope = 'all')
       and g.member_id not in (select member_id from board)
       and exists (select 1 from public.kr8_rings_ledger l where l.member_id = g.member_id and l.delta > 0 and l.created_at >= w0)),
  one as (select c.u, array_agg(distinct c.kind) kinds, array_agg(distinct c.why) whys from cand c group by c.u)
  select coalesce(jsonb_agg(jsonb_build_object(
      'user_id', m.user_id, 'no', m.member_no, 'name', m.first_name, 'photo', m.photo, 'joined_at', m.created_at, 'ghost', coalesce(m.ghost, false),
      'kinds', to_jsonb(one.kinds), 'reasons', to_jsonb(one.whys),
      'rings_week', coalesce((select sum(l.delta) from public.kr8_rings_ledger l where l.member_id = m.user_id and l.delta > 0 and l.created_at >= w0), 0)::int,
      'rings_total', coalesce((select sum(l.delta) from public.kr8_rings_ledger l where l.member_id = m.user_id and l.delta > 0), 0)::int,
      'prizes', (select count(*) from public.kr8_prizes p where p.member_id = m.user_id and not p.is_test and p.status in ('won', 'claimed')),
      'selfie_path', (select v.selfie_path from public.kr8_verifications v where v.user_id = m.user_id and v.selfie_path is not null and v.selfie_deleted_at is null order by v.created_at desc limit 1),
      'phone', coalesce((select jsonb_agg(jsonb_build_object('user_id', o.member_id, 'no', om.member_no) order by om.member_no)
                           from grp g1 join grp o on o.grp = g1.grp and o.member_id <> g1.member_id join public.kr8_members om on om.user_id = o.member_id
                          where g1.member_id = m.user_id), '[]'::jsonb),
      'warned_at', (select max(a.at) from public.kr8_admin_actions_log a where a.action = 'antifarm_warn' and a.detail->>'user' = m.user_id::text)
    ) order by m.member_no desc), '[]'::jsonb) into r
    from one join public.kr8_members m on m.user_id = one.u
   where not public.kr8_is_team(m.user_id) and not public.kr8_is_test_member(m.user_id);
  return jsonb_build_object('at', now(), 'accounts', r);
end $$;

create or replace function public.kr8_admin_paused_remove(p_user uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare why text := 'One person, one account: removed after the shared-phone check'; cl record; mno int;
begin
  if auth.uid() is null then raise exception 'unauthenticated'; end if;
  if public.kr8_is_admin() is distinct from true then raise exception 'KR8_ADMIN_ONLY'; end if;
  if p_user is null or public.kr8_is_admin_uid(p_user) or public.kr8_is_team(p_user) then raise exception 'KR8_PROTECTED'; end if;
  select member_no into mno from public.kr8_members where user_id = p_user;
  if not found then raise exception 'KR8_NO_PERSON'; end if;
  perform public.kr8_admin_set_ghost(true, p_user);
  update public.kr8_posts set hidden = true where author = p_user and not hidden;
  update public.kr8_prizes set status = 'cancelled', cancel_reason = why, cancelled_at = now() where member_id = p_user and status = 'won';
  for cl in select id from public.kr8_reward_claims where member_id = p_user and status = 'pending' loop perform public.kr8_admin_refuse_claim(cl.id, why, false); end loop;
  insert into public.kr8_prize_bans (user_id, member_no, reason, scope) values (p_user, mno, 'Removed: shared phone', 'all') on conflict (user_id) do nothing;
  insert into public.kr8_admin_actions_log (action, detail) values ('antifarm_remove', jsonb_build_object('user', p_user, 'no', mno, 'by', auth.uid()));
  return jsonb_build_object('ok', true, 'no', mno);
end $$;

create or replace function public.kr8_admin_paused_warn(p_user uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare mno int; mid bigint;
  th text := E'สวัสดีครับ ทีมกริ๊ง! เราเห็นว่าบัญชีนี้ถูกใช้บนมือถือเครื่องเดียวกับบัญชีอื่น กติกาของเราคือ หนึ่งคน หนึ่งบัญชี และหนึ่งมือถือได้ที่รางวัลหนึ่งที่ต่อสัปดาห์ ตอนนี้บัญชีนี้จึงพักจากรางวัลไว้ก่อนนะครับ\n\nถ้าบัญชีนี้เป็นของคุณ ให้ใช้บัญชีนี้บนมือถือของคุณเองครับ พอใช้บนมือถือของตัวเองแล้ว ตอบแชทนี้ได้เลย เราจะตรวจให้ และเปิดรางวัลกลับให้ถ้าทุกอย่างเรียบร้อย\n\nอ่านกติกาทั้งหมด: https://kringapp.com/app/?page=fairplay';
  en text := E'Hi, Kring team here. We can see this account was used on the same phone as another account. Our rule is one person, one account, and one prize spot per phone per week. So this account is paused from prizes for now.\n\nIf this account is yours, please use it on your own phone. Once you have, reply in this chat and we will check it and switch prizes back on if all is well.\n\nAll the rules: https://kringapp.com/app/?page=fairplay';
begin
  if auth.uid() is null then raise exception 'unauthenticated'; end if;
  if public.kr8_is_admin() is distinct from true then raise exception 'KR8_ADMIN_ONLY'; end if;
  if p_user is null or public.kr8_is_admin_uid(p_user) or public.kr8_is_team(p_user) then raise exception 'KR8_PROTECTED'; end if;
  select member_no into mno from public.kr8_members where user_id = p_user;
  if not found then raise exception 'KR8_NO_PERSON'; end if;
  insert into public.kr8_prize_bans (user_id, member_no, reason, scope) values (p_user, mno, 'Shared phone: warned, use your own phone', 'all') on conflict (user_id) do nothing;
  mid := public.kr8_admin_team_reply_en(p_user, th, en);
  insert into public.kr8_admin_actions_log (action, detail) values ('antifarm_warn', jsonb_build_object('user', p_user, 'no', mno, 'by', auth.uid(), 'message_id', mid));
  return jsonb_build_object('ok', true, 'message_id', mid);
end $$;

create or replace function public.kr8_admin_paused_restore(p_user uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare mno int; nb int; nl int;
begin
  if auth.uid() is null then raise exception 'unauthenticated'; end if;
  if public.kr8_is_admin() is distinct from true then raise exception 'KR8_ADMIN_ONLY'; end if;
  if p_user is null then raise exception 'KR8_NO_PERSON'; end if;
  select member_no into mno from public.kr8_members where user_id = p_user;
  if not found then raise exception 'KR8_NO_PERSON'; end if;
  delete from public.kr8_prize_bans where user_id = p_user and scope = 'all'; get diagnostics nb = row_count;
  if exists (select 1 from public.kr8_members where user_id = p_user and coalesce(ghost, false)) then perform public.kr8_admin_set_ghost(false, p_user); end if;
  -- "different people": the strong phone links of this account are dismissed, so the phone rule lets it back in
  update public.kr8_account_links set dismissed_at = now(), dismissed_by = auth.uid()
   where dismissed_at is null and reason = 'device' and (a = p_user or b = p_user)
     and coalesce(detail->>'where', 'same phone') in ('same phone', 'own face refused on this phone');
  get diagnostics nl = row_count;
  insert into public.kr8_admin_actions_log (action, detail) values ('antifarm_restore', jsonb_build_object('user', p_user, 'no', mno, 'by', auth.uid(), 'ban_removed', nb, 'links_dismissed', nl));
  return jsonb_build_object('ok', true, 'ban_removed', nb, 'links_dismissed', nl);
end $$;

-- ---- grants: internal helpers and rebuilt functions keep their old private grants; admin RPCs are for signed-in admins only ----
revoke all on function public.kr8_phone_groups() from public, anon, authenticated;
revoke all on function public.kr8_same_phone(uuid, uuid) from public, anon, authenticated;
revoke all on function public.kr8_antifarm_ledger() from public, anon, authenticated;
revoke all on function public.kr8_week_board(timestamptz, boolean) from public, anon, authenticated;
revoke all on function public.kr8_week_board_at(timestamptz, timestamptz, boolean) from public, anon, authenticated;
revoke all on function public.kr8_rv_race(date, boolean, timestamptz) from public, anon, authenticated;
revoke all on function public.kr8_week_friends(uuid, timestamptz) from public, anon, authenticated;
revoke all on function public.kr8_my_invited(uuid) from public, anon, authenticated;
revoke all on function public.kr8_invite_pair_ok(uuid, uuid) from public, anon, authenticated;
revoke all on function public.kr8_claim_refuse_reason(uuid, text) from public, anon;
grant execute on function public.kr8_phone_groups(), public.kr8_same_phone(uuid, uuid), public.kr8_week_board(timestamptz, boolean), public.kr8_week_board_at(timestamptz, timestamptz, boolean),
  public.kr8_rv_race(date, boolean, timestamptz), public.kr8_week_friends(uuid, timestamptz), public.kr8_my_invited(uuid), public.kr8_invite_pair_ok(uuid, uuid),
  public.kr8_claim_refuse_reason(uuid, text) to service_role;
grant execute on function public.kr8_claim_refuse_reason(uuid, text) to authenticated;
revoke all on function public.kr8_admin_paused_accounts() from public, anon;
revoke all on function public.kr8_admin_paused_remove(uuid) from public, anon;
revoke all on function public.kr8_admin_paused_warn(uuid) from public, anon;
revoke all on function public.kr8_admin_paused_restore(uuid) from public, anon;
grant execute on function public.kr8_admin_paused_accounts(), public.kr8_admin_paused_remove(uuid), public.kr8_admin_paused_warn(uuid), public.kr8_admin_paused_restore(uuid) to authenticated;
commit;
