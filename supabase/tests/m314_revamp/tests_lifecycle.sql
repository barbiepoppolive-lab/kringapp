-- =====================================================================================================
-- tests_lifecycle.sql · m314 proof, run entirely inside ONE transaction that is always rolled back.
-- It applies m314_revamp_7dec.sql, creates test users (qa-m314-* = test cards, plus real-style cards for invites,
-- plus card-less visitors), checks apply/seed/go/undo, and ENDS WITH AN ERROR on purpose:
-- the error text is the test report (M314_TESTS ...). The error guarantees nothing is ever committed,
-- even through a runner that autocommits (kq.py / Supabase SQL API).
-- Run:  python3 tools/kq.py -f tests.sql
-- Part 2 (lifecycle: apply -> nothing changes -> seed -> go -> undo -> md5 identical) is tests_lifecycle.sql.
-- =====================================================================================================
begin;
create temp table _t (n serial, name text, ok boolean, got text);
create temp table _b0 as select * from public.kr8_week_board(public.kr8_week_start(now()), false);
create temp table _b1 as select * from public.kr8_week_board(public.kr8_week_start(now()) - interval '7 days', false);
create temp table _p0 as select public.kr8_daily_bonus_pick(public.kr8_bkk_day(), false, now()) - 'x' pk;
create temp table _c0 as select conrelid::regclass::text t, conname, pg_get_constraintdef(oid) def from pg_constraint
  where conname in ('kr8_posts_kind_check', 'kr8_prizes_kind_check', 'kr8_prizes_check', 'kr8_rings_ledger_reason_check', 'kr8_daily_bonus_kind_check');
create temp table _f0 as select p.oid::regprocedure::text sig, md5(pg_get_functiondef(p.oid)) m from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname like 'kr8%';

-- =====================================================================================================
-- m314_revamp_7dec.sql  ·  Kring revamp (Rings v3, luck card, Soi, daily race, saved balance, visitors)
-- Goes live 22:30 IST Sun 6 Dec = 00:00 Mon 7 Dec Bangkok via revamp_go.sql.
--
-- APPLYING THIS FILE CHANGES NOTHING FOR MEMBERS: every new rule sits behind ONE switch,
--   kr8_rings_config 'revamp_7dec' = 0 (inserted here as 0).
-- QA: test members (kr8_is_test_member) can use the new RPCs while the switch is 0 ('revamp_7dec_qa' = 1).
--
-- Apply as ONE transaction (Supabase apply_migration does this; with psql use: begin; \i file; commit;).
-- The file does not contain begin/commit so the test harness can wrap it in begin ... rollback.
--
-- How existing functions are changed: the live definition is read with pg_get_functiondef, its md5 is
-- checked against the version read on 5 Dec (drift guard), the original text is saved in kr8_m314_undo,
-- and exact text fragments are replaced (each fragment must occur exactly once, else the file aborts).
-- m314_UNDO.sql restores the saved text and md5-checks it.
-- =====================================================================================================

-- ---------- 0. helpers for this file only ----------
create table if not exists public.kr8_m314_undo (
  sig text primary key, def text not null, md5 text not null, saved_at timestamptz not null default now());
alter table public.kr8_m314_undo enable row level security;
revoke all on public.kr8_m314_undo from public, anon, authenticated;

create or replace function pg_temp.m314_guard(p_sig text, p_md5 text) returns void language plpgsql as $g$
declare cur text := md5(pg_get_functiondef(p_sig::regprocedure)); bak text;
begin
  select md5 into bak from public.kr8_m314_undo where sig = p_sig;
  if cur <> p_md5 then
    if bak = p_md5 then raise exception 'm314: % is already patched (m314 applied before). Run m314_UNDO.sql first.', p_sig; end if;
    raise exception 'm314: % changed since 5 Dec (md5 % <> %). Re-read it before applying.', p_sig, cur, p_md5;
  end if;
  insert into public.kr8_m314_undo (sig, def, md5) values (p_sig, pg_get_functiondef(p_sig::regprocedure), cur)
    on conflict (sig) do update set def = excluded.def, md5 = excluded.md5, saved_at = now();
end $g$;

create or replace function pg_temp.m314_patch(p_sig text, p_old text, p_new text) returns void language plpgsql as $p$
declare d text := pg_get_functiondef(p_sig::regprocedure); n int;
begin
  n := (length(d) - length(replace(d, p_old, ''))) / greatest(length(p_old), 1);
  if n <> 1 then raise exception 'm314 patch: fragment found % times in % (must be 1): %', n, p_sig, left(p_old, 120); end if;
  execute replace(d, p_old, p_new);
end $p$;

-- drift guard + backup of every live function this file changes (md5 read 5 Dec 2026)
select pg_temp.m314_guard('kr8_week_board(timestamp with time zone,boolean)', 'dbca4ac95bc8735eb549423fdc52bd6d');
select pg_temp.m314_guard('kr8_week_board_at(timestamp with time zone,timestamp with time zone,boolean)', '243bcfaa2cdefb271cd21fc573fadf5e');
select pg_temp.m314_guard('kr8_invite_rings(uuid,timestamp with time zone,timestamp with time zone)', '96e75054d3ec0f2180c562cfc84c065f');
select pg_temp.m314_guard('kr8_invite_try(uuid)', 'a7aa19774493bb587339af7d71a1a15e');
select pg_temp.m314_guard('kr8_invite_post_try(uuid)', '874838c8558abc1f3d25d3adf48db86a');
select pg_temp.m314_guard('kr8_task_post_autopay_trg()', '77b84b60816101a40ff7e1906bf69791');
select pg_temp.m314_guard('kr8_daily_bonus_pick(date,boolean,timestamp with time zone)', '8ed18af1b58e9d7ef609a6787aa6c1e4');
select pg_temp.m314_guard('kr8_daily_bonus_run(boolean,date)', '21d8eb18094d50e8e149333fd4f528c8');
select pg_temp.m314_guard('kr8_daily_top_refresh(boolean)', 'e0ab4950c999bcc4c6631e9b503d666f');
select pg_temp.m314_guard('kr8_toggle_like(uuid)', 'a5d76186525d56023c437c5872ed4a36');
select pg_temp.m314_guard('kr8_reel_open(uuid)', '9fd2cee409c57761de63f3df1c021c06');
select pg_temp.m314_guard('kr8_ask_vote(text,uuid,integer)', '65d72214d81eeb7e2ff4410c8f6b5392');
select pg_temp.m314_guard('kr8_close_v3(date,boolean)', 'bf7e79d4f9f590659ac6c5f20741b4af');
select pg_temp.m314_guard('kr8_claim_prize(uuid,text,text,real[],text)', 'a5b53a4436c31f194134e38e1fe5b193');
select pg_temp.m314_guard('kr8_ask_awards_run(boolean,date)', '10b0cfc2517006812678fdf6f318c7ce');
select pg_temp.m314_guard('kr8_ask_pub_author_ok(uuid)', '63dd2ef46099654e29b1014879f9cd30');

-- ---------- 1. config (switch OFF) ----------
insert into public.kr8_rings_config (key, value, note) values
 ('revamp_7dec', 0, 'm314: THE switch for the 7 Dec revamp (Rings v3, luck, Soi, daily race, saved balance, visitors). 0 = old rules. revamp_go.sql sets 1 at 00:00 Mon 7 Dec Bangkok'),
 ('revamp_7dec_qa', 1, 'm314: 1 = test members (kr8_is_test_member) use the new RPCs while revamp_7dec = 0'),
 ('rv_from', 1796576400, 'm314: Mon 7 Dec 2026 00:00 Bangkok. Weeks/days/posts from here use Rings v3'),
 ('rv_post_reel', 5, 'm314: Rings for an approved Reel (you in it)'),
 ('rv_post_photo', 3, 'm314: Rings for an approved photo (or scenery-only Reel)'),
 ('rv_post_day', 2, 'm314: posts a Bangkok day that pay'),
 ('rv_heart', 1, 'm314: Rings per counted member heart'),
 ('rv_pair_day', 3, 'm314: same giver -> same author: hearts counted per Bangkok day'),
 ('rv_burst_n', 20, 'm314: this many hearts from one giver ...'),
 ('rv_burst_secs', 60, 'm314: ... within this many seconds = all of them held'),
 ('rv_net_hours', 24, 'm314: giver and author seen on the same network (ip_hash) within this many hours = same network'),
 ('rv_daily_set', 5, 'm314: Daily set (flip + vote + heart 3) once a day'),
 ('rv_daily_set_hearts', 3, 'm314: hearts needed for the Daily set'),
 ('rv_luck_p1', 75, 'm314: % chance the luck card is +1'),
 ('rv_luck_p3', 22, 'm314: % chance +3 (the rest, 3%, is +10 golden)'),
 ('rv_answer_back', 2, 'm314: Rings per member back on an answer'),
 ('rv_answer_back_max', 10, 'm314: backs that pay per answer'),
 ('rv_answer_min_chars', 30, 'm314: answers shorter than this cannot be backed'),
 ('rv_q_answers_min', 2, 'm314: answers from different members that make a question pay its asker'),
 ('rv_q_answers_rings', 2, 'm314: Rings to the asker'),
 ('rv_streak3', 3, 'm314: streak reaches 3 days'),
 ('rv_streak7', 10, 'm314: streak reaches 7 days'),
 ('rv_invite_inviter', 20, 'm314: inviter Rings after the friend''s face check'),
 ('rv_invite_friend', 10, 'm314: friend welcome Rings'),
 ('rv_friend_post', 5, 'm314: inviter Rings for the friend''s first post'),
 ('rv_invite_day_cap', 5, 'm314: invites a day that pay'),
 ('rv_race_member_pts', 2, 'm314: daily race points per counted member heart'),
 ('rv_race_visitor_pts', 1, 'm314: daily race points per outsider/visitor heart'),
 ('rv_race_visitor_cap', 30, 'm314: outsider hearts counted per post per Bangkok day'),
 ('rv_race_top_min', 2, 'm314: race points needed to get a top-10 reward'),
 ('rv_race_r1', 10, 'm314'), ('rv_race_r2', 6, 'm314'), ('rv_race_r3', 3, 'm314'), ('rv_race_r4', 3, 'm314'), ('rv_race_r5', 3, 'm314'),
 ('rv_race_r6', 2, 'm314'), ('rv_race_r7', 2, 'm314'), ('rv_race_r8', 1, 'm314'), ('rv_race_r9', 1, 'm314'), ('rv_race_r10', 1, 'm314'),
 ('rv_race_climb', 5, 'm314: biggest climber Rings'),
 ('rv_race_climb_min', 4, 'm314: race points the climber needs that day'),
 ('rv_race_thb1', 60, 'm314: baht into the saved balance, race #1'),
 ('rv_race_thb2', 30, 'm314: race #2'),
 ('rv_race_thb3', 20, 'm314: race #3'),
 ('rv_cashout_min', 100, 'm314: saved balance cash-out minimum (baht)'),
 ('rv_soi_day', 2, 'm314: Soi thread posts per member per Bangkok day'),
 ('rv_ask_day', 3, 'm314: questions per member/visitor per Bangkok day'),
 ('rv_conn_off_from', 1796576400, 'm314: Connectors prizes are not made for weeks starting at/after this (Mon 7 Dec). Set 1795971600 to also skip the week of 30 Nov')
on conflict (key) do nothing;

-- ---------- 2. small helpers ----------
create or replace function public.kr8_rv_on() returns boolean language sql stable security definer set search_path to 'public', 'pg_temp' as $$
  select public.kr8_rcfg('revamp_7dec', 0) = 1 $$;
create or replace function public.kr8_rv_from() returns timestamptz language sql stable security definer set search_path to 'public', 'pg_temp' as $$
  select to_timestamp(public.kr8_rcfg('rv_from', 2147483647)) $$;
create or replace function public.kr8_rv_week(p_w0 timestamptz) returns boolean language sql stable security definer set search_path to 'public', 'pg_temp' as $$
  select public.kr8_rv_on() and p_w0 >= public.kr8_rv_from() $$;
create or replace function public.kr8_rv_day(p_day date) returns boolean language sql stable security definer set search_path to 'public', 'pg_temp' as $$
  select public.kr8_rv_on() and p_day >= public.kr8_bkk_day(public.kr8_rv_from()) $$;
create or replace function public.kr8_rv_for(p_uid uuid) returns boolean language sql stable security definer set search_path to 'public', 'pg_temp' as $$
  select public.kr8_rv_on() or (public.kr8_rcfg('revamp_7dec_qa', 1) = 1 and p_uid is not null and public.kr8_is_test_member(p_uid)) $$;
-- founder preview (audit 6 Dec): READ RPCs also answer on:true for the signed-in admin (kr8_is_admin) while the switch is 0, so
-- /app/?rv=preview shows real data. Only reads use this; every write and payout stays on kr8_rv_for, so members see and earn nothing new.
create or replace function public.kr8_rv_view(p_uid uuid) returns boolean language sql stable security definer set search_path to 'public', 'pg_temp' as $$
  select public.kr8_rv_for(p_uid) or (p_uid is not null and p_uid = auth.uid() and public.kr8_is_admin()) $$;
-- a face-checked member whose actions can earn/give Rings
create or replace function public.kr8_rv_ok_member(p_uid uuid) returns boolean language sql stable security definer set search_path to 'public', 'pg_temp' as $$
  select exists (select 1 from public.kr8_members m where m.user_id = p_uid and coalesce(m.verified, false) and not coalesce(m.ghost, false))
     and not public.kr8_is_team(p_uid) and not public.kr8_minor_held(p_uid) and public.kr8_fake_counts(p_uid)
     and not exists (select 1 from public.kr8_prize_bans b where b.user_id = p_uid and b.scope = 'all') $$;
-- Thai weekday colour of a Bangkok day
create or replace function public.kr8_rv_colour(p_day date) returns jsonb language sql immutable set search_path to 'public', 'pg_temp' as $$
  select case extract(isodow from p_day)::int
    when 7 then '{"colour":"red","colour_hex":"#e53935","colour_th":"แดง"}'
    when 1 then '{"colour":"yellow","colour_hex":"#f5c400","colour_th":"เหลือง"}'
    when 2 then '{"colour":"pink","colour_hex":"#ff6fa8","colour_th":"ชมพู"}'
    when 3 then '{"colour":"green","colour_hex":"#2eaa5c","colour_th":"เขียว"}'
    when 4 then '{"colour":"orange","colour_hex":"#ff8a1f","colour_th":"ส้ม"}'
    when 5 then '{"colour":"blue","colour_hex":"#3d8bff","colour_th":"ฟ้า"}'
    else '{"colour":"purple","colour_hex":"#8e44ec","colour_th":"ม่วง"}' end::jsonb $$;
create or replace function public.kr8_rv_author(p_uid uuid, p_viewer uuid) returns jsonb language sql stable security definer set search_path to 'public', 'pg_temp' as $$
  select case when m.user_id is not null
    then jsonb_build_object('id', m.user_id, 'name', m.first_name, 'photo', m.photo, 'visitor', false, 'me', m.user_id = p_viewer)
    else jsonb_build_object('id', p_uid, 'visitor', true, 'me', p_uid = p_viewer, 'photo', null,
           'name', left(split_part(btrim(coalesce((select l.display_name from public.kr8_line_links l where l.user_id = p_uid order by l.last_login_at desc limit 1),
                                                   (select coalesce(u.raw_user_meta_data ->> 'name', u.raw_user_meta_data ->> 'full_name') from auth.users u where u.id = p_uid),
                                                   'Visitor')), ' ', 1), 20)) end
  from (select p_uid id) x left join public.kr8_members m on m.user_id = p_uid $$;

-- ---------- 3. tables ----------
create table if not exists public.kr8_soi_prompts (
  day date primary key, colour text not null check (colour in ('red','yellow','pink','green','orange','blue','purple')),
  prompt_th text not null check (length(prompt_th) between 3 and 200), prompt_en text not null check (length(prompt_en) between 3 and 200),
  fortune_th text not null check (length(fortune_th) between 3 and 160), fortune_en text not null check (length(fortune_en) between 3 and 160),
  created_at timestamptz not null default now());
create table if not exists public.kr8_luck_draws (
  member_id uuid not null references public.kr8_members(user_id) on delete cascade, day date not null,
  colour text not null, boost int not null check (boost in (1, 3, 10)), roll numeric not null,
  flipped_at timestamptz not null default now(), paid_at timestamptz, soi_post_id uuid,
  primary key (member_id, day));
create table if not exists public.kr8_visitor_hearts (
  post_id uuid not null references public.kr8_posts(id) on delete cascade, user_id uuid not null references auth.users(id) on delete cascade,
  did text not null check (length(did) between 8 and 80), created_at timestamptz not null default now(),
  primary key (post_id, user_id));
create unique index if not exists kr8_visitor_hearts_did on public.kr8_visitor_hearts (post_id, did);
create index if not exists kr8_visitor_hearts_at on public.kr8_visitor_hearts (created_at);
create table if not exists public.kr8_saved_ledger (
  id bigserial primary key, member_id uuid references public.kr8_members(user_id) on delete set null,
  delta_thb int not null check (delta_thb <> 0 and abs(delta_thb) <= 100000),
  kind text not null check (kind in ('race', 'cashout', 'refund', 'adjust')),
  day date, rank int, prize_id uuid references public.kr8_prizes(id) on delete set null,
  is_test boolean not null default false, created_at timestamptz not null default now());
create unique index if not exists kr8_saved_ledger_race on public.kr8_saved_ledger (member_id, day, is_test) where kind = 'race';
create unique index if not exists kr8_saved_ledger_prize on public.kr8_saved_ledger (prize_id, kind) where kind in ('cashout', 'refund');
create index if not exists kr8_saved_ledger_member on public.kr8_saved_ledger (member_id);
create index if not exists kr8_post_likes_user_at on public.kr8_post_likes (user_id, created_at);
create index if not exists kr8_posts_kind_created on public.kr8_posts (kind, created_at desc);

do $$ declare t text; begin
  foreach t in array array['kr8_soi_prompts', 'kr8_luck_draws', 'kr8_visitor_hearts', 'kr8_saved_ledger'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
  end loop;
end $$;
revoke all on sequence public.kr8_saved_ledger_id_seq from public, anon, authenticated;

-- constraints (wider only; old rows stay valid)
alter table public.kr8_posts drop constraint kr8_posts_kind_check;
alter table public.kr8_posts add constraint kr8_posts_kind_check check (kind = any (array['photo', 'plan', 'ask', 'reel', 'soi']));
alter table public.kr8_prizes drop constraint kr8_prizes_kind_check;
alter table public.kr8_prizes add constraint kr8_prizes_kind_check check (kind = any (array['weekly', 'founding', 'connectors', 'weekly50', 'saved']));
alter table public.kr8_prizes drop constraint kr8_prizes_check;
alter table public.kr8_prizes add constraint kr8_prizes_check check (
  ((kind = 'weekly') and (week is not null) and ((rank >= 1) and (rank <= 10)) and (founding_no is null))
  or ((kind = 'founding') and (founding_no >= 1) and (week is null) and (rank is null))
  or ((kind = 'connectors') and (week is not null) and ((rank >= 1) and (rank <= 4)) and (founding_no is null))
  or ((kind = 'weekly50') and (week is not null) and ((rank >= 1) and (rank <= 50)) and (founding_no is null))
  or ((kind = 'saved') and (week is null) and (rank is null) and (founding_no is null)));
alter table public.kr8_rings_ledger drop constraint kr8_rings_ledger_reason_check;
alter table public.kr8_rings_ledger add constraint kr8_rings_ledger_reason_check check (reason = any (array['reel_place', 'likes_50', 'friend_join', 'friend_welcome', 'checkin', 'streak', 'react3', 'weekly_top', 'reel_removed', 'claim', 'invite', 'invite_welcome', 'task', 'ask_open', 'ask_award', 'daily_top', 'daily_climb', 'invite_post', 'twin_reveal', 'hello_reply', 'trip_booking', 'duo',
  'daily_set', 'luck', 'answer_back', 'q_answered', 'rv_streak']));
alter table public.kr8_daily_bonus drop constraint kr8_daily_bonus_kind_check;
alter table public.kr8_daily_bonus add constraint kr8_daily_bonus_kind_check check (kind = any (array['top1', 'top2', 'top3', 'top4', 'top5', 'top6', 'top7', 'top8', 'top9', 'top10', 'climb']));

-- ---------- 4. Rings v3 hearts (the one place every heart rule lives) ----------
-- One row per heart in [p_from, p_until). counted = pays Rings; reason = why not; pts = daily race points.
--   member hearts (kr8_post_likes from a face-checked member): burst -> same_phone -> pair_cap (3 a day giver->author)
--   outsider hearts (visitor hearts, cardless likes, members without a face check): 0 Rings, 1 race point,
--   1 per device per post (table key), max 30 counted per post per Bangkok day, 0 from the author's own phone.
create or replace function public.kr8_rv_hearts(p_from timestamptz, p_until timestamptz, p_test boolean, p_author uuid default null)
returns table(post_id uuid, author uuid, giver uuid, did text, at timestamptz, day date, src text, counted boolean, reason text, rings integer, pts integer)
language sql stable security definer set search_path to 'public', 'pg_temp' as $$
  with cfg as (
    select public.kr8_rcfg('rv_heart', 1) w, public.kr8_rcfg('rv_pair_day', 3) pair, public.kr8_rcfg('rv_burst_n', 20) bn,
           make_interval(secs => public.kr8_rcfg('rv_burst_secs', 60)) bs, public.kr8_rcfg('rv_race_member_pts', 2) mp,
           public.kr8_rcfg('rv_race_visitor_pts', 1) vp, public.kr8_rcfg('rv_race_visitor_cap', 30) vcap,
           make_interval(hours => public.kr8_rcfg('rv_net_hours', 24)) nh, public.kr8_rv_from() t0),
  po as (
    select p.id, p.author from public.kr8_posts p, cfg
     where p.kind in ('reel', 'photo', 'soi') and p.status = 'approved'
       and (not p.hidden or (p.member_deleted_at is not null and not coalesce(p.hidden_before_delete, true)))
       and not p.board_off and p.created_at >= cfg.t0 and p.created_at < p_until
       and (p_author is null or p.author = p_author)
       and exists (select 1 from public.kr8_members am where am.user_id = p.author and not am.ghost)
       and public.kr8_is_test_member(p.author) = p_test and not public.kr8_is_team(p.author)
       and public.kr8_fake_level(p.author) <> 'red'),
  ml as (
    select l.post_id, po.author, l.user_id giver, l.created_at at, m.user_id is not null has_card,
           public.kr8_rv_ok_member(l.user_id) ok_member
      from public.kr8_post_likes l join po on po.id = l.post_id
      left join public.kr8_members m on m.user_id = l.user_id
     where l.user_id <> po.author and l.created_at >= p_from and l.created_at < p_until
       and not coalesce(m.ghost, false) and not public.kr8_is_team(l.user_id)
       and (m.user_id is null or public.kr8_is_test_member(l.user_id) = p_test)),
  bw as (   -- a heart that starts bn+ hearts from the same giver within bs seconds
    select s.user_id giver, s.created_at w0 from public.kr8_post_likes s, cfg
     where s.user_id in (select distinct ml.giver from ml where ml.ok_member)
       and s.created_at >= p_from - cfg.bs and s.created_at < p_until
       and (select count(*) from public.kr8_post_likes s2
             where s2.user_id = s.user_id and s2.created_at >= s.created_at and s2.created_at < s.created_at + cfg.bs) >= cfg.bn),
  pr as (   -- giver/author pairs on the same phone (device id) or the same network (ip_hash, close in time) or linked accounts
    select x.giver, x.author,
           public.kr8_linked(x.giver, x.author)
           or exists (select 1 from public.kr8_client_events e1 join public.kr8_client_events e2 on e2.did = e1.did and e2.user_id = x.author
                       where e1.user_id = x.giver and coalesce(e1.did, '') <> '')
           or exists (select 1 from cfg, public.kr8_client_events e1 join public.kr8_client_events e2 on e2.ip_hash = e1.ip_hash and e2.user_id = x.author
                       where e1.user_id = x.giver and coalesce(e1.ip_hash, '') <> '' and e1.created_at >= p_from - interval '30 days'
                         and e2.created_at between e1.created_at - cfg.nh and e1.created_at + cfg.nh) same
      from (select distinct ml.giver, ml.author from ml where ml.ok_member) x),
  mx as (
    select ml.*,
           case when not ml.ok_member then case when ml.has_card then 'no_face_check' else 'visitor' end
                when exists (select 1 from bw, cfg where bw.giver = ml.giver and ml.at >= bw.w0 and ml.at < bw.w0 + cfg.bs) then 'burst'
                when coalesce((select pr.same from pr where pr.giver = ml.giver and pr.author = ml.author), false) then 'same_phone' end pre
      from ml),
  mr as (
    select mx.*, row_number() over (partition by mx.giver, mx.author, (mx.at at time zone 'Asia/Bangkok')::date, mx.pre is null order by mx.at, mx.post_id) rn
      from mx),
  ou0 as (
    select mr.post_id, mr.author, mr.giver, null::text did, mr.at, mr.pre reason from mr where mr.pre in ('no_face_check', 'visitor')
    union all
    select vh.post_id, po.author, vh.user_id, vh.did, vh.created_at, 'visitor'
      from public.kr8_visitor_hearts vh join po on po.id = vh.post_id
     where vh.created_at >= p_from and vh.created_at < p_until and vh.user_id <> po.author),
  ou1 as (
    select ou0.*, (ou0.did is not null and exists (select 1 from public.kr8_client_events e where e.user_id = ou0.author and e.did = ou0.did)) same
      from ou0),
  ou as (
    select ou1.*, row_number() over (partition by ou1.post_id, (ou1.at at time zone 'Asia/Bangkok')::date, ou1.same order by ou1.at, ou1.giver) rn
      from ou1)
  select mr.post_id, mr.author, mr.giver, null::text, mr.at, (mr.at at time zone 'Asia/Bangkok')::date, 'member',
         mr.pre is null and mr.rn <= cfg.pair,
         coalesce(mr.pre, case when mr.rn > cfg.pair then 'pair_cap' end),
         case when mr.pre is null and mr.rn <= cfg.pair then cfg.w else 0 end,
         case when mr.pre is null and mr.rn <= cfg.pair then cfg.mp else 0 end
    from mr, cfg where mr.pre is null or mr.pre in ('burst', 'same_phone')
  union all
  select ou.post_id, ou.author, ou.giver, ou.did, ou.at, (ou.at at time zone 'Asia/Bangkok')::date, 'outsider', false,
         case when ou.same then 'same_phone' when ou.rn > cfg.vcap then 'post_cap' else ou.reason end, 0,
         case when not ou.same and ou.rn <= cfg.vcap then cfg.vp else 0 end
    from ou, cfg
$$;

-- weekly board heart Rings per author (+ up to 3 best Reel/photo ids for the board photos)
create or replace function public.kr8_rv_board_hearts(p_w0 timestamptz, p_until timestamptz, p_test boolean)
returns table(author uuid, rings integer, first_at timestamptz, reels jsonb)
language sql stable security definer set search_path to 'public', 'pg_temp' as $$
  with h as (select * from public.kr8_rv_hearts(p_w0, p_until, p_test) x where x.counted),
  pp as (select h.author, h.post_id, sum(h.rings) r, min(h.at) f from h group by h.author, h.post_id),
  rk as (select pp.*, row_number() over (partition by pp.author order by pp.r desc, pp.f) n
           from pp join public.kr8_posts p on p.id = pp.post_id and p.kind in ('reel', 'photo'))
  select pp.author, sum(pp.r)::int, min(pp.f),
         coalesce((select jsonb_agg(rk.post_id order by rk.n) from rk where rk.author = pp.author and rk.n <= 3), '[]'::jsonb)
    from pp group by pp.author
$$;

-- daily race of one Bangkok day
create or replace function public.kr8_rv_race(p_day date, p_test boolean, p_asof timestamptz default null)
returns table(member_id uuid, points integer, member_hearts integer, visitor_hearts integer, last_at timestamptz, member_no integer, rk integer)
language sql stable security definer set search_path to 'public', 'pg_temp' as $$
  with b as (select (p_day::timestamp at time zone 'Asia/Bangkok') d0, ((p_day + 1)::timestamp at time zone 'Asia/Bangkok') d1),
  h as (select h.author, sum(h.pts)::int pts,
               (count(*) filter (where h.src = 'member' and h.counted))::int mh,
               (count(*) filter (where h.src = 'outsider' and h.pts > 0))::int vh,
               max(h.at) filter (where h.pts > 0) last_at
          from b, public.kr8_rv_hearts(b.d0, least(coalesce(p_asof, b.d1), b.d1), p_test) h group by h.author)
  select h.author, h.pts, h.mh, h.vh, h.last_at, m.member_no,
         (row_number() over (order by h.pts desc, h.last_at asc nulls last, m.member_no asc))::int
    from h join public.kr8_members m on m.user_id = h.author
   where h.pts > 0 and coalesce(m.verified, false) and not m.ghost and not public.kr8_is_team(h.author)
     and not public.kr8_minor_held(h.author)
     and not exists (select 1 from public.kr8_prize_bans x where x.user_id = h.author and x.scope = 'all')
$$;

-- same shape as kr8_daily_bonus_pick: {day, top:[{rank, member_id, rings(=points), points, at, bonus, thb}], climber}
create or replace function public.kr8_rv_race_pick(p_day date, p_test boolean, p_asof timestamptz default null)
returns jsonb language plpgsql security definer set search_path to 'public', 'pg_temp' as $$
declare top jsonb; cl jsonb; mn int := public.kr8_rcfg('rv_race_top_min', 2); cmn int := public.kr8_rcfg('rv_race_climb_min', 4);
begin
  create temp table if not exists _rr (member_id uuid primary key, points int, last_at timestamptz, member_no int, rk int) on commit drop;
  truncate _rr;
  insert into _rr select r.member_id, r.points, r.last_at, r.member_no, r.rk from public.kr8_rv_race(p_day, p_test, p_asof) r;
  select coalesce(jsonb_agg(jsonb_build_object('rank', q.k, 'member_id', q.member_id, 'rings', q.points, 'points', q.points, 'at', q.last_at,
                                               'bonus', public.kr8_rcfg('rv_race_r' || q.k, 0),
                                               'thb', case when q.k <= 3 then public.kr8_rcfg('rv_race_thb' || q.k, 0) else 0 end) order by q.k), '[]'::jsonb)
    into top
    from (select x.*, row_number() over (order by x.rk) k from _rr x where x.points >= mn) q where q.k <= 10;
  select jsonb_build_object('member_id', c.member_id, 'rings', c.points, 'points', c.points, 'avg7', round(c.avg7, 1), 'diff', round(c.points - c.avg7, 1),
                            'at', c.last_at, 'bonus', public.kr8_rcfg('rv_race_climb', 5))
    into cl
    from (select d.member_id, d.points, d.last_at, d.member_no,
                 coalesce((select sum(h.points) from generate_series(1, 7) g(i), lateral public.kr8_rv_race(p_day - g.i, p_test, null) h
                            where h.member_id = d.member_id), 0) / 7.0 avg7
            from _rr d where d.points >= cmn
             and not exists (select 1 from jsonb_array_elements(top) t where (t->>'member_id')::uuid = d.member_id)) c
   where c.points - c.avg7 > 0
   order by c.points - c.avg7 desc, c.last_at asc nulls last, c.member_no asc limit 1;
  return jsonb_build_object('day', p_day, 'top', top, 'climber', cl, 'rv', true);
end $$;

-- ---------- 5. earning helpers (called by triggers) ----------
create or replace function public.kr8_rv_post_pay(p_post uuid) returns integer
language plpgsql security definer set search_path to 'public', 'pg_temp' as $$
declare p public.kr8_posts; d date; n int; k int;
begin
  select * into p from public.kr8_posts where id = p_post;
  if p.id is null or p.kind not in ('reel', 'photo') or p.status <> 'approved' or coalesce(p.hidden, false) then return 0; end if;
  if not public.kr8_rv_ok_member(p.author) then return 0; end if;
  d := (p.created_at at time zone 'Asia/Bangkok')::date;
  if d < public.kr8_bkk_day() - 1 then return 0; end if;   -- today's or yesterday's posts (same as before)
  perform pg_advisory_xact_lock(hashtext('kr8_rv_post:' || p.author::text));
  if exists (select 1 from public.kr8_rings_ledger where member_id = p.author and reason = 'task' and ref_id = d::text || ':rvpost:' || p.id) then return 0; end if;
  select count(*) into k from public.kr8_rings_ledger where member_id = p.author and reason = 'task' and ref_id like d::text || ':rvpost:%';
  if k >= public.kr8_rcfg('rv_post_day', 2) then return 0; end if;
  n := case when p.kind = 'reel' and p.self_in_frame is distinct from false then public.kr8_rcfg('rv_post_reel', 5) else public.kr8_rcfg('rv_post_photo', 3) end;
  insert into public.kr8_rings_ledger (member_id, delta, reason, ref_id) values (p.author, n, 'task', d::text || ':rvpost:' || p.id)
    on conflict (member_id, reason, ref_id) do nothing;
  return n;
end $$;

create or replace function public.kr8_rv_luck_pay(p_uid uuid, p_day date) returns integer
language plpgsql security definer set search_path to 'public', 'pg_temp' as $$
declare dr public.kr8_luck_draws; sp uuid; n int;
begin
  select * into dr from public.kr8_luck_draws where member_id = p_uid and day = p_day for update;
  if dr.member_id is null or dr.paid_at is not null then return 0; end if;
  select p.id into sp from public.kr8_posts p
   where p.author = p_uid and p.kind = 'soi' and p.status = 'approved' and not p.hidden and (p.created_at at time zone 'Asia/Bangkok')::date = p_day
   order by p.created_at limit 1;
  if sp is null then return 0; end if;
  insert into public.kr8_rings_ledger (member_id, delta, reason, ref_id) values (p_uid, dr.boost, 'luck', 'day:' || p_day) on conflict do nothing;
  get diagnostics n = row_count;
  update public.kr8_luck_draws set paid_at = now(), soi_post_id = sp where member_id = p_uid and day = p_day;
  return case when n > 0 then dr.boost else 0 end;
end $$;

create or replace function public.kr8_rv_daily_set_try(p_uid uuid, p_day date default null) returns jsonb
language plpgsql security definer set search_path to 'public', 'pg_temp' as $$
declare d date := coalesce(p_day, public.kr8_bkk_day()); d0 timestamptz; f boolean; v boolean; h int; done boolean; paid boolean;
begin
  d0 := d::timestamp at time zone 'Asia/Bangkok';
  f := exists (select 1 from public.kr8_luck_draws where member_id = p_uid and day = d);
  v := exists (select 1 from public.kr8_task_vote_picks where member_id = p_uid and day = d)
       or not exists (select 1 from public.kr8_task_votes where day = d);   -- no This or That that day = dot counts as done
  select count(distinct l.post_id) into h from public.kr8_post_likes l join public.kr8_posts p on p.id = l.post_id
   where l.user_id = p_uid and p.author <> p_uid and l.created_at >= d0 and l.created_at < d0 + interval '1 day';
  done := f and v and h >= public.kr8_rcfg('rv_daily_set_hearts', 3);
  if done and public.kr8_rv_for(p_uid) and public.kr8_rv_ok_member(p_uid) then
    insert into public.kr8_rings_ledger (member_id, delta, reason, ref_id) values (p_uid, public.kr8_rcfg('rv_daily_set', 5), 'daily_set', 'day:' || d)
      on conflict do nothing;
  end if;
  paid := exists (select 1 from public.kr8_rings_ledger where member_id = p_uid and reason = 'daily_set' and ref_id = 'day:' || d);
  return jsonb_build_object('day', d, 'flip', f, 'vote', v, 'hearts', h, 'hearts_goal', public.kr8_rcfg('rv_daily_set_hearts', 3),
                            'done', done, 'paid', paid, 'rings', public.kr8_rcfg('rv_daily_set', 5));
end $$;

-- streak days: posted (Reel/photo/Soi) or had an answer backed, Bangkok days from rv_from
create or replace function public.kr8_rv_streak(p_uid uuid) returns jsonb
language plpgsql stable security definer set search_path to 'public', 'pg_temp' as $$
declare t date := public.kr8_bkk_day(); f date := greatest(public.kr8_bkk_day(public.kr8_rv_from()), public.kr8_bkk_day() - 60);
        s date[]; n int := 0; d date; tc boolean; dots jsonb;
begin
  select coalesce(array_agg(distinct x.d), '{}') into s from (
    select (p.created_at at time zone 'Asia/Bangkok')::date d from public.kr8_posts p
     where p.author = p_uid and p.kind in ('reel', 'photo', 'soi') and p.status = 'approved' and not p.hidden
       and p.created_at >= (f::timestamp at time zone 'Asia/Bangkok')
    union all
    select (l.created_at at time zone 'Asia/Bangkok')::date from public.kr8_rings_ledger l
     where l.member_id = p_uid and l.reason = 'answer_back' and l.delta > 0 and l.created_at >= (f::timestamp at time zone 'Asia/Bangkok')) x;
  tc := t = any (s);
  d := case when tc then t else t - 1 end;
  while d >= f and d = any (s) loop n := n + 1; d := d - 1; end loop;
  select jsonb_agg(jsonb_build_object('day', g::date, 'on', g::date = any (s)) order by g) into dots
    from generate_series(t - 6, t, interval '1 day') g;
  return jsonb_build_object('days', n, 'today_counts', tc,
    'next_at', case when n < 3 then 3 when n < 7 then 7 else null end,
    'next_rings', case when n < 3 then public.kr8_rcfg('rv_streak3', 3) when n < 7 then public.kr8_rcfg('rv_streak7', 10) else null end,
    'dots', dots);
end $$;

create or replace function public.kr8_rv_streak_try(p_uid uuid) returns integer
language plpgsql security definer set search_path to 'public', 'pg_temp' as $$
declare st jsonb; n int; t date := public.kr8_bkk_day(); k int := 0;
begin
  if not public.kr8_rv_for(p_uid) or not public.kr8_rv_ok_member(p_uid) then return 0; end if;
  st := public.kr8_rv_streak(p_uid);
  if not (st->>'today_counts')::boolean then return 0; end if;
  n := (st->>'days')::int;
  if n = 3 then
    insert into public.kr8_rings_ledger (member_id, delta, reason, ref_id) values (p_uid, public.kr8_rcfg('rv_streak3', 3), 'rv_streak', 's3:' || t) on conflict do nothing;
    get diagnostics k = row_count;
  elsif n = 7 then
    insert into public.kr8_rings_ledger (member_id, delta, reason, ref_id) values (p_uid, public.kr8_rcfg('rv_streak7', 10), 'rv_streak', 's7:' || t) on conflict do nothing;
    get diagnostics k = row_count;
  end if;
  return k;
end $$;

create or replace function public.kr8_rv_back_undo(p_voter uuid, p_answer uuid) returns integer
language plpgsql security definer set search_path to 'public', 'pg_temp' as $$
declare au uuid; net int; last_at timestamptz; n int;
begin
  select author into au from public.kr8_ask_answers where id = p_answer;
  if au is null then return 0; end if;
  perform pg_advisory_xact_lock(hashtext('kr8_rv_back:' || p_answer::text));
  select coalesce(sum(delta), 0), max(created_at) filter (where delta > 0) into net, last_at from public.kr8_rings_ledger
   where member_id = au and reason = 'answer_back' and ref_id like 'a:' || p_answer || ':' || p_voter || ':%';
  if net <= 0 or last_at < public.kr8_week_start(now()) then return 0; end if;   -- a back from a closed week stays
  insert into public.kr8_rings_ledger (member_id, delta, reason, ref_id)
  values (au, -net, 'answer_back', 'a:' || p_answer || ':' || p_voter || ':' || (1 + (select count(*) from public.kr8_rings_ledger where member_id = au and reason = 'answer_back'
                                                                                          and ref_id like 'a:' || p_answer || ':' || p_voter || ':%')))
    on conflict do nothing;
  get diagnostics n = row_count;
  return n;
end $$;

create or replace function public.kr8_rv_back_pay(p_voter uuid, p_answer uuid) returns integer
language plpgsql security definer set search_path to 'public', 'pg_temp' as $$
declare a public.kr8_ask_answers; k int; n int;
begin
  if not public.kr8_rv_for(p_voter) then return 0; end if;
  select * into a from public.kr8_ask_answers where id = p_answer;
  if a.id is null or a.hidden or a.author = p_voter or a.created_at < public.kr8_rv_from() and public.kr8_rv_on() then return 0; end if;
  if length(btrim(a.body)) < public.kr8_rcfg('rv_answer_min_chars', 30) then return 0; end if;
  if not public.kr8_rv_ok_member(p_voter) or not public.kr8_rv_ok_member(a.author) or public.kr8_linked(p_voter, a.author)
     or public.kr8_is_test_member(p_voter) <> public.kr8_is_test_member(a.author) then return 0; end if;
  perform pg_advisory_xact_lock(hashtext('kr8_rv_back:' || p_answer::text));
  -- the ledger is append-only: a back is +2 at ref a:<answer>:<voter>:<n>, an un-back is -2 at the next <n>
  if coalesce((select sum(delta) from public.kr8_rings_ledger where member_id = a.author and reason = 'answer_back'
                and ref_id like 'a:' || p_answer || ':' || p_voter || ':%'), 0) > 0 then return 0; end if;   -- this voter's back already pays
  select count(*) into k from (select split_part(l.ref_id, ':', 3) v from public.kr8_rings_ledger l
                                where l.member_id = a.author and l.reason = 'answer_back' and l.ref_id like 'a:' || p_answer || ':%'
                                group by 1 having sum(l.delta) > 0) z;
  if k >= public.kr8_rcfg('rv_answer_back_max', 10) then return 0; end if;
  insert into public.kr8_rings_ledger (member_id, delta, reason, ref_id)
  values (a.author, public.kr8_rcfg('rv_answer_back', 2), 'answer_back',
          'a:' || p_answer || ':' || p_voter || ':' || (1 + (select count(*) from public.kr8_rings_ledger where member_id = a.author and reason = 'answer_back'
                                                              and ref_id like 'a:' || p_answer || ':' || p_voter || ':%')))
    on conflict do nothing;
  get diagnostics n = row_count;
  if n > 0 then perform public.kr8_rv_streak_try(a.author); end if;
  return n;
end $$;

-- ---------- 6. triggers (no-ops while the switch is 0, except for QA test members) ----------
create or replace function public.kr8_rv_ledger_guard() returns trigger
language plpgsql security definer set search_path to 'public', 'pg_temp' as $$
begin
  -- Rings v3: opens, saves, comments, asking and the old small daily tasks pay 0. Posts pay through ':rvpost:' refs.
  if not public.kr8_rv_for(new.member_id) then return new; end if;
  -- audit 6 Dec: the vote-twin reveal (+3, m303) is not in the Rings v3 table (SPEC §2) -> 0 under the switch, like the other old extras
  if new.reason in ('ask_open', 'ask_award', 'twin_reveal') then return null; end if;
  if new.reason = 'task' and new.ref_id !~ ':rvpost:[0-9a-f-]{36}$' then return null; end if;
  return new;
end $$;
drop trigger if exists kr8_rv_ledger_guard on public.kr8_rings_ledger;
create trigger kr8_rv_ledger_guard before insert on public.kr8_rings_ledger for each row execute function public.kr8_rv_ledger_guard();

create or replace function public.kr8_rv_like_trg() returns trigger
language plpgsql security definer set search_path to 'public', 'pg_temp' as $$
begin
  if public.kr8_rv_for(new.user_id) then
    begin perform public.kr8_rv_daily_set_try(new.user_id); exception when others then raise warning 'kr8_rv_like_trg: %', sqlerrm; end;
  end if;
  return null;
end $$;
drop trigger if exists kr8_rv_like on public.kr8_post_likes;
create trigger kr8_rv_like after insert on public.kr8_post_likes for each row execute function public.kr8_rv_like_trg();

create or replace function public.kr8_rv_vote_pick_trg() returns trigger
language plpgsql security definer set search_path to 'public', 'pg_temp' as $$
begin
  if public.kr8_rv_for(new.member_id) then
    begin perform public.kr8_rv_daily_set_try(new.member_id, new.day); exception when others then raise warning 'kr8_rv_vote_pick_trg: %', sqlerrm; end;
  end if;
  return null;
end $$;
drop trigger if exists kr8_rv_vote_pick on public.kr8_task_vote_picks;
create trigger kr8_rv_vote_pick after insert on public.kr8_task_vote_picks for each row execute function public.kr8_rv_vote_pick_trg();

create or replace function public.kr8_rv_post_trg() returns trigger
language plpgsql security definer set search_path to 'public', 'pg_temp' as $$
begin
  if new.kind not in ('reel', 'photo', 'soi') or new.status <> 'approved' or coalesce(new.hidden, false) then return null; end if;
  if tg_op = 'UPDATE' and old.status = 'approved' and not coalesce(old.hidden, false) then return null; end if;
  if not public.kr8_rv_for(new.author) then return null; end if;
  begin
    if new.kind = 'soi' then perform public.kr8_rv_luck_pay(new.author, (new.created_at at time zone 'Asia/Bangkok')::date); end if;
    perform public.kr8_rv_streak_try(new.author);
  exception when others then raise warning 'kr8_rv_post_trg: %', sqlerrm; end;
  return null;
end $$;
drop trigger if exists kr8_rv_post on public.kr8_posts;
create trigger kr8_rv_post after insert or update of status, hidden on public.kr8_posts for each row execute function public.kr8_rv_post_trg();

create or replace function public.kr8_rv_back_trg() returns trigger
language plpgsql security definer set search_path to 'public', 'pg_temp' as $$
declare k text; tid uuid; vid uuid;
begin
  if tg_op = 'DELETE' then k := old.target_kind; tid := old.target_id; vid := old.user_id;
  else k := new.target_kind; tid := new.target_id; vid := new.user_id; end if;
  if k <> 'a' then return null; end if;
  begin
    if tg_op <> 'DELETE' and (case when tg_op = 'DELETE' then 0 else new.value end) = 1 then
      perform public.kr8_rv_back_pay(vid, tid);
    else   -- un-back: a -2 row (the ledger is append-only), only for a back made this board week
      perform public.kr8_rv_back_undo(vid, tid);
    end if;
  exception when others then raise warning 'kr8_rv_back_trg: %', sqlerrm; end;
  return null;
end $$;
drop trigger if exists kr8_rv_back on public.kr8_ask_votes;
create trigger kr8_rv_back after insert or update of value or delete on public.kr8_ask_votes for each row execute function public.kr8_rv_back_trg();

create or replace function public.kr8_rv_answer_trg() returns trigger
language plpgsql security definer set search_path to 'public', 'pg_temp' as $$
declare q public.kr8_posts; n int; th boolean;
begin
  select * into q from public.kr8_posts where id = new.post_id;
  if q.id is null or q.kind <> 'ask' then return null; end if;
  begin
    -- the asker (a face-checked member) gets +2 once the question has answers from 2+ different members
    if public.kr8_rv_for(q.author) and public.kr8_rv_ok_member(q.author) and (q.created_at >= public.kr8_rv_from() or not public.kr8_rv_on()) then
      select count(distinct a.author) into n from public.kr8_ask_answers a
       where a.post_id = q.id and not a.hidden and a.author <> q.author and public.kr8_rv_ok_member(a.author);
      if n >= public.kr8_rcfg('rv_q_answers_min', 2) then
        insert into public.kr8_rings_ledger (member_id, delta, reason, ref_id) values (q.author, public.kr8_rcfg('rv_q_answers_rings', 2), 'q_answered', 'q:' || q.id)
          on conflict do nothing;
      end if;
    end if;
    -- a visitor's question: one LINE ping when a member first answers (kr8_push_msgs_once keeps it to one)
    if public.kr8_rv_on() and new.author <> q.author
       and not exists (select 1 from public.kr8_members where user_id = q.author)
       and exists (select 1 from public.kr8_members where user_id = new.author) then
      th := public.kr8_push_lang(q.author) = 'th';
      perform public.kr8_push_queue('friend', q.author, false,
        case when th then 'มีคนตอบคำถามของคุณแล้ว 💬' else 'Someone answered your question 💬' end,
        case when th then 'คนในกริ๊งตอบคำถามของคุณแล้ว แตะเพื่ออ่านเลย' else 'A Kring Local answered you. Tap to read it.' end,
        '/app/?tab=feed&soi=qs&q=' || q.id, q.id, true);
    end if;
  exception when others then raise warning 'kr8_rv_answer_trg: %', sqlerrm; end;
  return null;
end $$;
drop trigger if exists kr8_rv_answer on public.kr8_ask_answers;
create trigger kr8_rv_answer after insert on public.kr8_ask_answers for each row execute function public.kr8_rv_answer_trg();

create or replace function public.kr8_rv_prize_refund_trg() returns trigger
language plpgsql security definer set search_path to 'public', 'pg_temp' as $$
begin
  if new.kind = 'saved' and new.status = 'cancelled' and old.status is distinct from 'cancelled' and new.member_id is not null then
    insert into public.kr8_saved_ledger (member_id, delta_thb, kind, prize_id, is_test) values (new.member_id, new.amount_thb, 'refund', new.id, new.is_test)
      on conflict do nothing;
  end if;
  return null;
end $$;
drop trigger if exists kr8_rv_prize_refund on public.kr8_prizes;
create trigger kr8_rv_prize_refund after update of status on public.kr8_prizes for each row execute function public.kr8_rv_prize_refund_trg();

-- ---------- 7. patches to live functions (all switch-gated) ----------
-- 7a. weekly board: v3 weeks score hearts with kr8_rv_board_hearts; the old Reel scoring is skipped (one-time filter)
select pg_temp.m314_patch('kr8_week_board_at(timestamp with time zone,timestamp with time zone,boolean)',
$p$least(p_asof, p_w0 + interval '7 days'), p_test)),$p$,
$p$least(p_asof, p_w0 + interval '7 days'), p_test) where not public.kr8_rv_week(p_w0)),$p$);
select pg_temp.m314_patch('kr8_week_board_at(timestamp with time zone,timestamp with time zone,boolean)',
$p$        group by r.author),
  tk as ($p$,
$p$        group by r.author
        union all   -- m314 Rings v3: counted hearts
        select x.author, x.rings, x.first_at, x.reels from public.kr8_rv_board_hearts(p_w0, least(p_asof, p_w0 + interval '7 days'), p_test) x
         where public.kr8_rv_week(p_w0)),
  tk as ($p$);
select pg_temp.m314_patch('kr8_week_board_at(timestamp with time zone,timestamp with time zone,boolean)',
$p$where l.reason in ('task', 'ask_open', 'ask_award', 'twin_reveal', 'hello_reply') and$p$,
$p$where (l.reason in ('task', 'ask_open', 'ask_award', 'twin_reveal', 'hello_reply')
                or (public.kr8_rv_week(p_w0) and l.reason in ('daily_set', 'luck', 'answer_back', 'q_answered', 'rv_streak'))) and$p$);

select pg_temp.m314_patch('kr8_week_board(timestamp with time zone,boolean)',
$p$p_w0 + interval '7 days', p_test)),$p$,
$p$p_w0 + interval '7 days', p_test) where not public.kr8_rv_week(p_w0)),$p$);
select pg_temp.m314_patch('kr8_week_board(timestamp with time zone,boolean)',
$p$        group by r.author),
  tk as ($p$,
$p$        group by r.author
        union all   -- m314 Rings v3: counted hearts
        select x.author, x.rings, x.first_at, x.reels from public.kr8_rv_board_hearts(p_w0, p_w0 + interval '7 days', p_test) x
         where public.kr8_rv_week(p_w0)),
  tk as ($p$);
select pg_temp.m314_patch('kr8_week_board(timestamp with time zone,boolean)',
$p$where l.reason in ('task', 'ask_open', 'ask_award', 'daily_top', 'daily_climb', 'twin_reveal', 'hello_reply') and$p$,
$p$where (l.reason in ('task', 'ask_open', 'ask_award', 'daily_top', 'daily_climb', 'twin_reveal', 'hello_reply')
                or (public.kr8_rv_week(p_w0) and l.reason in ('daily_set', 'luck', 'answer_back', 'q_answered', 'rv_streak'))) and$p$);

-- 7b. invites: +20 inviter / +10 friend / 5 a day / first post +5; v3 weeks count every paid invite (no 5-a-week board cap)
select pg_temp.m314_patch('kr8_invite_rings(uuid,timestamp with time zone,timestamp with time zone)',
$p$select case when p_from >= public.kr8_v3_from() and$p$,
$p$select case when p_from >= public.kr8_v3_from() and not public.kr8_rv_week(p_from) and$p$);
select pg_temp.m314_patch('kr8_invite_try(uuid)',
$p$  x int := public.kr8_rcfg('invite', 10);
  cap int := public.kr8_rcfg('invite_day_cap', 20);$p$,
$p$  x int := case when public.kr8_rv_on() then public.kr8_rcfg('rv_invite_friend', 10) else public.kr8_rcfg('invite', 10) end;          -- m314: friend welcome
  xi int := case when public.kr8_rv_on() then public.kr8_rcfg('rv_invite_inviter', 20) else public.kr8_rcfg('invite', 10) end;        -- m314: inviter
  cap int := case when public.kr8_rv_on() then public.kr8_rcfg('rv_invite_day_cap', 5) else public.kr8_rcfg('invite_day_cap', 20) end;$p$);
select pg_temp.m314_patch('kr8_invite_try(uuid)',
$p$  values (inv, x, 'invite', p_friend::text)$p$,
$p$  values (inv, xi, 'invite', p_friend::text)$p$);
select pg_temp.m314_patch('kr8_invite_post_try(uuid)',
$p$x int := public.kr8_rcfg('friend_post', 10);$p$,
$p$x int := case when public.kr8_rv_on() then public.kr8_rcfg('rv_friend_post', 5) else public.kr8_rcfg('friend_post', 10) end;$p$);

-- 7c. posts: Reel 5 / photo 3, 2 posts a Bangkok day
select pg_temp.m314_patch('kr8_task_post_autopay_trg()',
$p$  if public.kr8_rcfg('tasks_on', 1) <> 1 then return new; end if;$p$,
$p$  if public.kr8_rcfg('tasks_on', 1) <> 1 then return new; end if;
  if public.kr8_rv_for(new.author) then perform public.kr8_rv_post_pay(new.id); return new; end if;   -- m314 Rings v3$p$);

-- 7d. daily race replaces the daily top 3 from rv_from
select pg_temp.m314_patch('kr8_daily_bonus_pick(date,boolean,timestamp with time zone)',
$p$begin
  create temp table if not exists _dr$p$,
$p$begin
  if public.kr8_rv_day(p_day) then return public.kr8_rv_race_pick(p_day, p_test, p_asof); end if;   -- m314 daily race
  create temp table if not exists _dr$p$);
select pg_temp.m314_patch('kr8_daily_bonus_run(boolean,date)',
$p$  return jsonb_build_object('day', d, 'paid', n, 'pick', pk);$p$,
$p$  if public.kr8_rv_day(d) then   -- m314: race top 3 baht go into the saved balance
    insert into public.kr8_saved_ledger (member_id, delta_thb, kind, day, rank, is_test)
    select (e->>'member_id')::uuid, (e->>'thb')::int, 'race', d, (e->>'rank')::int, p_test
      from jsonb_array_elements(pk->'top') e where coalesce((e->>'thb')::int, 0) > 0
    on conflict do nothing;
  end if;
  return jsonb_build_object('day', d, 'paid', n, 'pick', pk);$p$);
select pg_temp.m314_patch('kr8_daily_top_refresh(boolean)',
$p$      select exists (select 1 from public.kr8_day_rings(d, t) x) into any_today;$p$,
$p$      select case when public.kr8_rv_day(d) then exists (select 1 from public.kr8_rv_race(d, t, null) x)
                  else exists (select 1 from public.kr8_day_rings(d, t) x) end into any_today;$p$);
select pg_temp.m314_patch('kr8_daily_top_refresh(boolean)',
$p$order by b.kind)$p$,
$p$order by substr(b.kind, 4)::int)$p$);

-- 7e. hearts: Soi posts can be hearted; a card-less visitor uses kr8_visitor_like
select pg_temp.m314_patch('kr8_reel_open(uuid)',
$p$p.kind in ('reel', 'photo')$p$,
$p$p.kind in ('reel', 'photo', 'soi')$p$);
select pg_temp.m314_patch('kr8_toggle_like(uuid)',
$p$  if uid is null then raise exception 'KR8_SIGN_IN'; end if;$p$,
$p$  if uid is null then raise exception 'KR8_SIGN_IN'; end if;
  if public.kr8_rv_on() and not exists (select 1 from public.kr8_members where user_id = uid) then raise exception 'KR8_VISITOR_LIKE'; end if;   -- m314$p$);

-- 7f. backs: answers under 30 characters cannot be backed
select pg_temp.m314_patch('kr8_ask_vote(text,uuid,integer)',
$p$  if p_kind not in ('q', 'a') or p_value not in (-1, 0, 1) then raise exception 'KR8_BAD_VOTE'; end if;$p$,
$p$  if p_kind not in ('q', 'a') or p_value not in (-1, 0, 1) then raise exception 'KR8_BAD_VOTE'; end if;
  if p_kind = 'a' and p_value = 1 and public.kr8_rv_for(uid)
     and exists (select 1 from public.kr8_ask_answers a where a.id = p_id and a.author <> uid
                  and length(btrim(a.body)) < public.kr8_rcfg('rv_answer_min_chars', 30)) then raise exception 'KR8_SHORT_ANSWER'; end if;   -- m314$p$);

-- 7g. Connectors closed for weeks from rv_conn_off_from
select pg_temp.m314_patch('kr8_close_v3(date,boolean)',
$p$  if not exists (select 1 from public.kr8_conn_closed where week = wk and is_test = p_test) then$p$,
$p$  if not exists (select 1 from public.kr8_conn_closed where week = wk and is_test = p_test)
     and not (public.kr8_rv_on() and w0 >= to_timestamp(public.kr8_rcfg('rv_conn_off_from', 2147483647))) then   -- m314: Connectors closed$p$);

-- 7h. a saved-balance prize can be claimed by a member whose approved post is a photo or a Soi post
select pg_temp.m314_patch('kr8_claim_prize(uuid,text,text,real[],text)',
$p$  if not exists (select 1 from public.kr8_posts where author = uid and kind = 'reel' and status = 'approved' and not hidden) then
    raise exception 'KR8_NEED_REEL';$p$,
$p$  if not exists (select 1 from public.kr8_posts where author = uid and kind = 'reel' and status = 'approved' and not hidden)
     and not (pz.kind = 'saved' and exists (select 1 from public.kr8_posts where author = uid and kind in ('photo', 'soi') and status = 'approved' and not hidden)) then   -- m314
    raise exception 'KR8_NEED_REEL';$p$);

-- 7i. Ask awards are replaced by answer backs
select pg_temp.m314_patch('kr8_ask_awards_run(boolean,date)',
$p$  if auth.uid() is not null and not public.kr8_is_admin() then raise exception 'KR8_ADMIN_ONLY'; end if;$p$,
$p$  if auth.uid() is not null and not public.kr8_is_admin() then raise exception 'KR8_ADMIN_ONLY'; end if;
  if public.kr8_rv_on() then return jsonb_build_object('skipped', 'm314: answer backs replace Ask awards'); end if;$p$);

-- 7j. public /q/ pages: a visitor (no card) counts as a public author once one of their questions passed the first-question check
select pg_temp.m314_patch('kr8_ask_pub_author_ok(uuid)',
$p$select p_uid is not null and (public.kr8_is_team(p_uid) or (exists$p$,
$p$select p_uid is not null and (public.kr8_is_team(p_uid)
    or (public.kr8_rv_on() and not exists (select 1 from public.kr8_members vm where vm.user_id = p_uid)   -- m314 visitor
        and exists (select 1 from public.kr8_posts vq where vq.author = p_uid and vq.kind = 'ask' and vq.status = 'approved' and vq.ask_public))
    or (exists$p$);

-- ---------- 8. app RPCs ----------
create or replace function public.kr8_rv_rules() returns jsonb
language sql stable security definer set search_path to 'public', 'pg_temp' as $$
  select jsonb_build_object('on', public.kr8_rv_on() or public.kr8_rv_view(auth.uid()), 'from', public.kr8_rv_from(),
    'post', jsonb_build_object('reel', public.kr8_rcfg('rv_post_reel', 5), 'photo', public.kr8_rcfg('rv_post_photo', 3), 'per_day', public.kr8_rcfg('rv_post_day', 2)),
    'heart', jsonb_build_object('member', public.kr8_rcfg('rv_heart', 1), 'pair_cap_day', public.kr8_rcfg('rv_pair_day', 3),
                                'burst_n', public.kr8_rcfg('rv_burst_n', 20), 'burst_secs', public.kr8_rcfg('rv_burst_secs', 60), 'same_phone_or_network', 0, 'visitor', 0),
    'daily_set', public.kr8_rcfg('rv_daily_set', 5),
    'luck', jsonb_build_object('p1', public.kr8_rcfg('rv_luck_p1', 75), 'p3', public.kr8_rcfg('rv_luck_p3', 22),
                               'p10', 100 - public.kr8_rcfg('rv_luck_p1', 75) - public.kr8_rcfg('rv_luck_p3', 22)),
    'answer_back', jsonb_build_object('rings', public.kr8_rcfg('rv_answer_back', 2), 'max_per_answer', public.kr8_rcfg('rv_answer_back_max', 10),
                                      'min_chars', public.kr8_rcfg('rv_answer_min_chars', 30)),
    'question_answers', jsonb_build_object('min_answers', public.kr8_rcfg('rv_q_answers_min', 2), 'rings', public.kr8_rcfg('rv_q_answers_rings', 2)),
    'streak', jsonb_build_object('d3', public.kr8_rcfg('rv_streak3', 3), 'd7', public.kr8_rcfg('rv_streak7', 10)),
    'invite', jsonb_build_object('inviter', public.kr8_rcfg('rv_invite_inviter', 20), 'friend', public.kr8_rcfg('rv_invite_friend', 10),
                                 'first_post', public.kr8_rcfg('rv_friend_post', 5), 'per_day', public.kr8_rcfg('rv_invite_day_cap', 5)),
    'hello_reply', jsonb_build_object('rings', public.kr8_rcfg('hello_reply', 2), 'per_day', public.kr8_rcfg('hello_reply_day_cap', 3)),
    'race', jsonb_build_object('member_heart_pts', public.kr8_rcfg('rv_race_member_pts', 2), 'visitor_heart_pts', public.kr8_rcfg('rv_race_visitor_pts', 1),
                               'visitor_cap_per_post_day', public.kr8_rcfg('rv_race_visitor_cap', 30),
                               'top_rings', (select jsonb_agg(public.kr8_rcfg('rv_race_r' || i, 0) order by i) from generate_series(1, 10) i),
                               'climber_rings', public.kr8_rcfg('rv_race_climb', 5),
                               'top_thb', jsonb_build_array(public.kr8_rcfg('rv_race_thb1', 60), public.kr8_rcfg('rv_race_thb2', 30), public.kr8_rcfg('rv_race_thb3', 20))),
    'weekly_prizes', (select jsonb_agg(public.kr8_rcfg('prize_' || i, 0) order by i) from generate_series(1, 8) i),
    'rising', jsonb_build_object('thb', public.kr8_rcfg('w50_thb', 50), 'slots', public.kr8_rcfg('w50_slots', 10), 'rings', public.kr8_rcfg('w50_rings', 50)),
    'seat_min_rings', public.kr8_rcfg('min_rings_for_paid_seat', 25), 'cashout_min_thb', public.kr8_rcfg('rv_cashout_min', 100),
    'connectors_open', not public.kr8_rv_on(), 'week_closes', 'Sunday 23:59 Bangkok') $$;

create or replace function public.kr8_rv_prompt(p_day date) returns jsonb
language sql stable security definer set search_path to 'public', 'pg_temp' as $$
  select public.kr8_rv_colour(p_day) || coalesce(
    (select jsonb_build_object('prompt_th', s.prompt_th, 'prompt_en', s.prompt_en, 'fortune_th', s.fortune_th, 'fortune_en', s.fortune_en)
       from public.kr8_soi_prompts s where s.day = p_day),
    jsonb_build_object('prompt_th', 'วันนี้มีอะไรทำให้คุณยิ้มบ้าง', 'prompt_en', 'What made you smile today?',
                       'fortune_th', 'วันนี้มีเรื่องดีรออยู่ใกล้ ๆ คุณ', 'fortune_en', 'Something good is waiting close to you today.')) $$;

-- roll in [0,100): under p1 -> +1, under p1+p3 -> +3, else +10 golden
create or replace function public.kr8_rv_luck_boost(p_roll numeric) returns integer
language sql stable security definer set search_path to 'public', 'pg_temp' as $$
  select case when p_roll < public.kr8_rcfg('rv_luck_p1', 75) then 1
              when p_roll < public.kr8_rcfg('rv_luck_p1', 75) + public.kr8_rcfg('rv_luck_p3', 22) then 3 else 10 end $$;

create or replace function public.kr8_luck_week_of(p_uid uuid) returns jsonb
language sql stable security definer set search_path to 'public', 'pg_temp' as $$
  select coalesce(jsonb_agg(jsonb_build_object('day', g::date, 'colour', public.kr8_rv_colour(g::date)->>'colour', 'colour_hex', public.kr8_rv_colour(g::date)->>'colour_hex',
                                               'flipped', d.member_id is not null, 'boost', d.boost, 'golden', coalesce(d.boost = 10, false), 'paid', d.paid_at is not null) order by g), '[]'::jsonb)
    from generate_series(public.kr8_bkk_day() - 6, public.kr8_bkk_day(), interval '1 day') g
    left join public.kr8_luck_draws d on d.member_id = p_uid and d.day = g::date $$;

create or replace function public.kr8_luck_today() returns jsonb
language plpgsql stable security definer set search_path to 'public', 'pg_temp' as $$
declare uid uuid := auth.uid(); d date := public.kr8_bkk_day(); dr public.kr8_luck_draws; base jsonb;
begin
  if uid is null then raise exception 'KR8_SIGN_IN'; end if;
  base := jsonb_build_object('on', public.kr8_rv_view(uid), 'day', d) || public.kr8_rv_prompt(d);
  if not public.kr8_rv_view(uid) then return base; end if;
  if not exists (select 1 from public.kr8_members where user_id = uid) then return base || jsonb_build_object('visitor', true); end if;
  select * into dr from public.kr8_luck_draws where member_id = uid and day = d;
  return base || jsonb_build_object('visitor', false, 'flipped', dr.member_id is not null, 'boost', dr.boost, 'golden', coalesce(dr.boost = 10, false),
    'posted', exists (select 1 from public.kr8_posts p where p.author = uid and p.kind = 'soi' and p.status = 'approved' and not p.hidden
                       and (p.created_at at time zone 'Asia/Bangkok')::date = d),
    'paid', dr.paid_at is not null, 'week', public.kr8_luck_week_of(uid));
end $$;

create or replace function public.kr8_luck_flip() returns jsonb
language plpgsql security definer set search_path to 'public', 'pg_temp' as $$
declare uid uuid := auth.uid(); d date := public.kr8_bkk_day(); dr public.kr8_luck_draws; r numeric; b int; already boolean := true; paid int := 0;
begin
  if uid is null then raise exception 'KR8_SIGN_IN'; end if;
  if not public.kr8_rv_for(uid) then raise exception 'KR8_OFF'; end if;
  if not exists (select 1 from public.kr8_members where user_id = uid) then raise exception 'KR8_NO_CARD'; end if;
  if not public.kr8_rv_ok_member(uid) then raise exception 'KR8_VERIFY_FIRST'; end if;
  perform pg_advisory_xact_lock(hashtext('kr8_luck:' || uid::text));
  select * into dr from public.kr8_luck_draws where member_id = uid and day = d;
  if dr.member_id is null then
    already := false;
    r := round((random() * 100)::numeric, 4);   -- drawn on the server at flip time
    b := public.kr8_rv_luck_boost(r);
    insert into public.kr8_luck_draws (member_id, day, colour, boost, roll) values (uid, d, public.kr8_rv_colour(d)->>'colour', b, r)
      returning * into dr;
    paid := public.kr8_rv_luck_pay(uid, d);        -- already posted in today's Soi -> paid now
    perform public.kr8_rv_daily_set_try(uid, d);
  end if;
  return jsonb_build_object('day', d, 'boost', dr.boost, 'golden', dr.boost = 10, 'already', already,
                            'posted', exists (select 1 from public.kr8_posts p where p.author = uid and p.kind = 'soi' and p.status = 'approved' and not p.hidden
                                               and (p.created_at at time zone 'Asia/Bangkok')::date = d),
                            'paid', exists (select 1 from public.kr8_luck_draws x where x.member_id = uid and x.day = d and x.paid_at is not null))
         || public.kr8_rv_prompt(d);
end $$;

create or replace function public.kr8_luck_week() returns jsonb
language plpgsql stable security definer set search_path to 'public', 'pg_temp' as $$
declare uid uuid := auth.uid(); w jsonb;
begin
  if uid is null then raise exception 'KR8_SIGN_IN'; end if;
  w := public.kr8_luck_week_of(uid);
  return jsonb_build_object('on', public.kr8_rv_view(uid), 'days', w,
    'flipped_days', (select count(*) from jsonb_array_elements(w) e where (e->>'flipped')::boolean),
    'paid_days', (select count(*) from jsonb_array_elements(w) e where (e->>'paid')::boolean),
    'rings', (select coalesce(sum((e->>'boost')::int), 0) from jsonb_array_elements(w) e where (e->>'paid')::boolean));
end $$;

create or replace function public.kr8_daily_set() returns jsonb
language plpgsql security definer set search_path to 'public', 'pg_temp' as $$
declare uid uuid := auth.uid(); d date := public.kr8_bkk_day();
begin
  if uid is null then raise exception 'KR8_SIGN_IN'; end if;
  if not public.kr8_rv_view(uid) then return jsonb_build_object('on', false); end if;
  if not exists (select 1 from public.kr8_members where user_id = uid) then raise exception 'KR8_NO_CARD'; end if;
  return jsonb_build_object('on', true) || public.kr8_rv_daily_set_try(uid, d)
    || jsonb_build_object('posted_today', exists (select 1 from public.kr8_posts p where p.author = uid and p.kind in ('reel', 'photo', 'soi')
                                                    and p.status = 'approved' and not p.hidden and (p.created_at at time zone 'Asia/Bangkok')::date = d),
                          'streak', public.kr8_rv_streak(uid));
end $$;

create or replace function public.kr8_soi_post(p_body text, p_photo text default null) returns jsonb
language plpgsql security definer set search_path to 'public', 'pg_temp' as $$
declare uid uuid := auth.uid(); d date := public.kr8_bkk_day(); b text := btrim(coalesce(p_body, '')); why text; pid uuid; m public.kr8_members; lp int; n int;
begin
  if uid is null then raise exception 'KR8_SIGN_IN'; end if;
  if not public.kr8_rv_for(uid) then raise exception 'KR8_OFF'; end if;
  select * into m from public.kr8_members where user_id = uid;
  if m.user_id is null then raise exception 'KR8_NO_CARD'; end if;
  if not coalesce(m.verified, false) or coalesce(m.ghost, false) then raise exception 'KR8_VERIFY_FIRST'; end if;
  if length(b) < 1 or length(b) > 280 then raise exception 'KR8_BAD_TEXT'; end if;
  if public.kr8_has_web_link(b) then raise exception 'KR8_LINK'; end if;
  why := public.kr8_comment_reason(b);
  if why = 'link' then raise exception 'KR8_LINK'; end if;
  if why is not null or not public.kr8_text_ok(b, 280) then raise exception 'KR8_BAD_TEXT'; end if;
  if p_photo is not null and (p_photo !~ '^data:image/jpeg;base64,[A-Za-z0-9+/=]+$' or length(p_photo) > 400000 or length(p_photo) < 4000) then
    raise exception 'KR8_BAD_PHOTO';
  end if;
  -- the same automatic photo check as every other post photo (kr8_create_photo, m242): the app sends the photo through
  -- the daily-photo check first; a pass for this exact photo (sha256) from the last 2 hours is needed. No hand review.
  if p_photo is not null and not exists (select 1 from public.kr8_photo_passes x where x.user_id = uid and x.verdict in ('dok', 'dun')
                   and x.created_at > now() - interval '2 hours' and x.sha = encode(sha256(convert_to(p_photo, 'UTF8')), 'hex')) then
    raise exception 'KR8_PHOTO_CHECK';
  end if;
  perform pg_advisory_xact_lock(hashtext('kr8_soi:' || uid::text));
  select count(*) into n from public.kr8_posts where author = uid and kind = 'soi' and (created_at at time zone 'Asia/Bangkok')::date = d;
  if n >= public.kr8_rcfg('rv_soi_day', 2) then raise exception 'KR8_DAY_LIMIT'; end if;
  insert into public.kr8_posts (author, kind, area, body, photo, status)
  values (uid, 'soi', coalesce(nullif(m.area, ''), 'Bangkok'), b, p_photo, 'approved') returning id into pid;
  select coalesce(max(delta), 0) into lp from public.kr8_rings_ledger where member_id = uid and reason = 'luck' and ref_id = 'day:' || d and n = 0;
  return jsonb_build_object('id', pid, 'status', 'approved', 'day', d, 'luck_paid', lp, 'first_today', n = 0);
end $$;

create or replace function public.kr8_soi_feed(p_before timestamptz default null, p_limit int default 30) returns jsonb
language plpgsql stable security definer set search_path to 'public', 'pg_temp' as $$
declare uid uuid := auth.uid(); lim int := least(greatest(coalesce(p_limit, 30), 1), 50); t boolean; topm uuid; items jsonb;
begin
  if uid is null then raise exception 'KR8_SIGN_IN'; end if;
  if not public.kr8_rv_view(uid) then return jsonb_build_object('on', false, 'items', '[]'::jsonb); end if;
  t := public.kr8_is_test_member(uid);
  select r.member_id into topm from public.kr8_rv_race(public.kr8_bkk_day(), t, null) r where r.rk = 1;
  select coalesce(jsonb_agg(x.j order by x.created_at desc), '[]'::jsonb) into items from (
    select p.created_at, jsonb_build_object('id', p.id, 'kind', 'soi', 'author', public.kr8_rv_author(p.author, uid),
             'body', p.body, 'photo', p.photo, 'created_at', p.created_at, 'day', (p.created_at at time zone 'Asia/Bangkok')::date,
             'colour', public.kr8_rv_colour((p.created_at at time zone 'Asia/Bangkok')::date)->>'colour',
             'hearts', p.likes_count,
             'liked', exists (select 1 from public.kr8_post_likes l where l.post_id = p.id and l.user_id = uid)
                      or exists (select 1 from public.kr8_visitor_hearts v where v.post_id = p.id and v.user_id = uid),
             'replies', coalesce(public.kr8_comment_count(p.id), 0),
             'top', p.author = topm and (p.created_at at time zone 'Asia/Bangkok')::date = public.kr8_bkk_day()) j
      from public.kr8_posts p
     where p.kind = 'soi' and p.status = 'approved' and not p.hidden
       and (p_before is null or p.created_at < p_before)
       and not public.kr8_test_hidden(uid, p.author) and not public.kr8_is_blocked(uid, p.author)
       and not exists (select 1 from public.kr8_post_hidden h where h.user_id = uid and h.post_id = p.id)
     order by p.created_at desc limit lim) x;
  return jsonb_build_object('on', true, 'items', items,
    'next', case when jsonb_array_length(items) = lim then items -> (lim - 1) ->> 'created_at' end);
end $$;

create or replace function public.kr8_visitor_like(p_post uuid, p_did text) returns jsonb
language plpgsql security definer set search_path to 'public', 'pg_temp' as $$
declare uid uuid := auth.uid(); au uuid; on_ boolean; n int; cnt boolean := true; d0 timestamptz := public.kr8_bkk_day()::timestamp at time zone 'Asia/Bangkok';
begin
  if uid is null then raise exception 'KR8_SIGN_IN'; end if;
  if not public.kr8_rv_on() then raise exception 'KR8_OFF'; end if;
  if exists (select 1 from public.kr8_members where user_id = uid) then raise exception 'KR8_MEMBERS_USE_TOGGLE'; end if;
  if p_did is null or length(p_did) < 8 or length(p_did) > 80 or p_did !~ '^[A-Za-z0-9_.:-]+$' then raise exception 'KR8_DEVICE'; end if;
  au := public.kr8_reel_open(p_post);
  if au is null then raise exception 'KR8_NOT_FOUND'; end if;
  if au = uid then raise exception 'KR8_OWN_POST'; end if;
  perform pg_advisory_xact_lock(hashtext('kr8_vlike:' || p_post::text || ':' || p_did));
  delete from public.kr8_visitor_hearts where post_id = p_post and user_id = uid;
  if found then
    on_ := false;
    update public.kr8_posts set likes_count = greatest(likes_count - 1, 0) where id = p_post;
  else
    if exists (select 1 from public.kr8_visitor_hearts where post_id = p_post and did = p_did) then
      return jsonb_build_object('liked', false, 'hearts', (select likes_count from public.kr8_posts where id = p_post), 'visitor', true, 'counted', false, 'device_used', true);
    end if;
    select count(*) into n from public.kr8_visitor_hearts where user_id = uid and created_at > now() - interval '1 day';
    if n >= 300 then raise exception 'KR8_SLOW_DOWN'; end if;
    insert into public.kr8_visitor_hearts (post_id, user_id, did) values (p_post, uid, p_did);
    on_ := true;
    update public.kr8_posts set likes_count = likes_count + 1 where id = p_post;
    select count(*) <= public.kr8_rcfg('rv_race_visitor_cap', 30) into cnt from public.kr8_visitor_hearts v where v.post_id = p_post and v.created_at >= d0;
  end if;
  return jsonb_build_object('liked', on_, 'hearts', (select likes_count from public.kr8_posts where id = p_post), 'visitor', true, 'counted', on_ and cnt);
end $$;

create or replace function public.kr8_soi_ask(p_body text, p_details text default null) returns jsonb
language plpgsql security definer set search_path to 'public', 'pg_temp' as $$
declare uid uuid := auth.uid(); b text := btrim(coalesce(p_body, '')); dt text := nullif(btrim(coalesce(p_details, '')), ''); why text;
        d date := public.kr8_bkk_day(); n int; card boolean; st text := 'approved'; pid uuid;
begin
  if uid is null then raise exception 'KR8_SIGN_IN'; end if;
  if not public.kr8_rv_for(uid) then raise exception 'KR8_OFF'; end if;
  card := exists (select 1 from public.kr8_members where user_id = uid);
  if card and not public.kr8_rv_ok_member(uid) and not public.kr8_is_admin() then raise exception 'KR8_VERIFY_FIRST'; end if;
  if public.kr8_has_web_link(b) or (dt is not null and public.kr8_has_web_link(dt)) then raise exception 'KR8_LINK'; end if;
  if length(b) < 10 or length(b) > 200 or not public.kr8_text_ok(b, 200) then raise exception 'KR8_BAD_TEXT'; end if;
  why := coalesce(public.kr8_comment_reason(b), case when dt is not null then public.kr8_comment_reason(left(dt, 300)) end);
  if why = 'link' then raise exception 'KR8_LINK'; end if;
  if why is not null then raise exception 'KR8_BAD_TEXT'; end if;
  if dt is not null and (length(dt) > 1000 or not public.kr8_text_ok(dt, 1000)) then raise exception 'KR8_BAD_TEXT'; end if;
  perform pg_advisory_xact_lock(hashtext('kr8_soi_ask:' || uid::text));
  select count(*) into n from public.kr8_posts where author = uid and kind = 'ask' and (created_at at time zone 'Asia/Bangkok')::date = d;
  if n >= public.kr8_rcfg('rv_ask_day', 3) then raise exception 'KR8_DAY_LIMIT'; end if;
  -- a visitor's first question waits for the auto check (kr8_rv_q_autocheck_run, every 2 minutes)
  if not card and not exists (select 1 from public.kr8_posts where author = uid and kind = 'ask' and status = 'approved') then st := 'pending'; end if;
  -- public for Google (ask_public) once it passed the text filter (members) or the visitor first-question check
  insert into public.kr8_posts (author, kind, area, body, ask_details, status, ask_score, ask_public)
  values (uid, 'ask', 'Bangkok', b, dt, st, 1, st = 'approved') returning id into pid;
  insert into public.kr8_ask_votes (user_id, target_kind, target_id, value) values (uid, 'q', pid, 1) on conflict do nothing;
  return jsonb_build_object('id', pid, 'status', st, 'left_today', greatest(public.kr8_rcfg('rv_ask_day', 3) - n - 1, 0));
end $$;

create or replace function public.kr8_rv_q_autocheck_run() returns jsonb
language plpgsql security definer set search_path to 'public', 'pg_temp' as $$
declare r record; why text; ok int := 0; bad int := 0;
begin
  if auth.uid() is not null and not public.kr8_is_admin() then raise exception 'KR8_ADMIN_ONLY'; end if;
  for r in select p.id, p.body, p.ask_details from public.kr8_posts p
            where p.kind = 'ask' and p.status = 'pending' and p.created_at < now() - interval '1 minute'
              and not exists (select 1 from public.kr8_members m where m.user_id = p.author) for update skip locked loop
    why := coalesce(public.kr8_comment_reason(r.body), public.kr8_comment_reason(left(coalesce(r.ask_details, 'ok'), 300)),
                    case when not public.kr8_text_ok(r.body, 200) or public.kr8_has_web_link(r.body) or public.kr8_has_web_link(coalesce(r.ask_details, '')) then 'link' end);
    if why is null then
      update public.kr8_posts set status = 'approved', ask_public = true, reviewed_at = now(), review_note = 'm314 auto check: ok' where id = r.id; ok := ok + 1;
    else
      update public.kr8_posts set status = 'hidden', ask_public = false, reviewed_at = now(), review_note = 'm314 auto check: ' || why where id = r.id; bad := bad + 1;
    end if;
  end loop;
  return jsonb_build_object('approved', ok, 'hidden', bad);
end $$;

create or replace function public.kr8_soi_questions(p_before timestamptz default null, p_limit int default 30) returns jsonb
language plpgsql stable security definer set search_path to 'public', 'pg_temp' as $$
declare uid uuid := auth.uid(); lim int := least(greatest(coalesce(p_limit, 30), 1), 50); vis boolean; mn int := public.kr8_rcfg('rv_answer_min_chars', 30); items jsonb;
begin
  if uid is null then raise exception 'KR8_SIGN_IN'; end if;
  if not public.kr8_rv_view(uid) then return jsonb_build_object('on', false, 'items', '[]'::jsonb); end if;
  vis := not exists (select 1 from public.kr8_members where user_id = uid);
  select coalesce(jsonb_agg(x.j order by x.created_at desc), '[]'::jsonb) into items from (
    select p.created_at, jsonb_build_object('id', p.id, 'author', public.kr8_rv_author(p.author, uid), 'body', p.body, 'details', p.ask_details,
             'created_at', p.created_at, 'status', p.status,
             'answers', (select count(*) from public.kr8_ask_answers a where a.post_id = p.id and not a.hidden and a.parent_id is null),
             'backs', p.ask_score,
             'backed', exists (select 1 from public.kr8_ask_votes v where v.user_id = uid and v.target_kind = 'q' and v.target_id = p.id and v.value = 1),
             'top_answer', (select jsonb_build_object('id', a.id, 'author', public.kr8_rv_author(a.author, uid), 'body', a.body, 'backs', a.score,
                                    'backed', exists (select 1 from public.kr8_ask_votes v where v.user_id = uid and v.target_kind = 'a' and v.target_id = a.id and v.value = 1),
                                    'can_back', not vis and a.author <> uid and length(btrim(a.body)) >= mn)
                              from public.kr8_ask_answers a
                             where a.post_id = p.id and not a.hidden and a.parent_id is null and public.kr8_ask_a_ok(uid, a.id)
                             order by a.score desc, a.created_at asc limit 1)) j
      from public.kr8_posts p
     where p.kind = 'ask' and not p.hidden
       and (public.kr8_ask_q_ok(uid, p.id) or (p.author = uid and p.status = 'pending'))
       and (p_before is null or p.created_at < p_before)
     order by p.created_at desc limit lim) x;
  return jsonb_build_object('on', true, 'items', items,
    'next', case when jsonb_array_length(items) = lim then items -> (lim - 1) ->> 'created_at' end);
end $$;

create or replace function public.kr8_race_today(p_day date default null) returns jsonb
language plpgsql volatile security definer set search_path to 'public', 'pg_temp' as $$
declare uid uuid := auth.uid(); d date := coalesce(p_day, public.kr8_bkk_day()); t boolean; fin boolean; rows_ jsonb; cl jsonb; me jsonb; my record; nx record; tenth int; n int;
begin
  if uid is null then raise exception 'KR8_SIGN_IN'; end if;
  if d > public.kr8_bkk_day() or d < public.kr8_bkk_day() - 7 then raise exception 'KR8_BAD_DAY'; end if;
  if not public.kr8_rv_view(uid) or (public.kr8_rv_on() and not public.kr8_rv_day(d)) then return jsonb_build_object('on', false, 'day', d); end if;
  t := public.kr8_is_test_member(uid);
  fin := exists (select 1 from public.kr8_daily_bonus b where b.day = d and b.is_test = t);
  create temp table if not exists _rt (member_id uuid primary key, points int, mh int, vh int, rk int) on commit drop;
  truncate _rt;
  insert into _rt select r.member_id, r.points, r.member_hearts, r.visitor_hearts, r.rk from public.kr8_rv_race(d, t, null) r;
  select coalesce(jsonb_agg(jsonb_build_object('rank', r.rk, 'member', jsonb_build_object('id', m.user_id, 'name', m.first_name, 'photo', m.photo),
           'points', r.points, 'member_hearts', r.mh, 'visitor_hearts', r.vh, 'me', r.member_id = uid,
           'rings', case when fin then coalesce((select b.bonus from public.kr8_daily_bonus b where b.day = d and b.is_test = t and b.kind = 'top' || r.rk and b.member_id = r.member_id), 0)
                         when r.points >= public.kr8_rcfg('rv_race_top_min', 2) then public.kr8_rcfg('rv_race_r' || r.rk, 0) else 0 end,
           'thb', case when fin then coalesce((select s.delta_thb from public.kr8_saved_ledger s where s.kind = 'race' and s.day = d and s.member_id = r.member_id and s.is_test = t), 0)
                       when r.rk <= 3 and r.points >= public.kr8_rcfg('rv_race_top_min', 2) then public.kr8_rcfg('rv_race_thb' || r.rk, 0) else 0 end) order by r.rk), '[]'::jsonb)
    into rows_
    from _rt r join public.kr8_members m on m.user_id = r.member_id
   where r.rk <= 10 and not public.kr8_is_blocked(uid, r.member_id);
  if fin then
    select jsonb_build_object('member', jsonb_build_object('id', m.user_id, 'name', m.first_name, 'photo', m.photo), 'points', b.rings_day, 'rings', b.bonus)
      into cl from public.kr8_daily_bonus b join public.kr8_members m on m.user_id = b.member_id where b.day = d and b.is_test = t and b.kind = 'climb';
  else
    select case when jsonb_typeof(pk->'climber') = 'object' then
             jsonb_build_object('member', (select jsonb_build_object('id', m.user_id, 'name', m.first_name, 'photo', m.photo) from public.kr8_members m where m.user_id = (pk->'climber'->>'member_id')::uuid),
                                'points', (pk->'climber'->>'points')::int, 'rings', (pk->'climber'->>'bonus')::int) end
      into cl from (select public.kr8_rv_race_pick(d, t, null) pk) z;
  end if;
  if exists (select 1 from public.kr8_members where user_id = uid) then
    select * into my from _rt where member_id = uid;
    select count(*) into n from _rt;
    select points into tenth from _rt where rk = 10;
    if my.member_id is null then
      me := jsonb_build_object('rank', null, 'points', 0, 'next_rank', least(n + 1, 10),
                               'to_next', case when n >= 10 then tenth + 1 else public.kr8_rcfg('rv_race_top_min', 2) end, 'rings', 0, 'thb', 0);
    else
      select * into nx from _rt where rk = case when my.rk > 10 then 10 else my.rk - 1 end;
      me := jsonb_build_object('rank', my.rk, 'points', my.points, 'next_rank', nx.rk,
                               'to_next', case when nx.rk is null then null else nx.points - my.points + 1 end,
                               'rings', case when my.rk <= 10 and my.points >= public.kr8_rcfg('rv_race_top_min', 2) then public.kr8_rcfg('rv_race_r' || my.rk, 0) else 0 end,
                               'thb', case when my.rk <= 3 and my.points >= public.kr8_rcfg('rv_race_top_min', 2) then public.kr8_rcfg('rv_race_thb' || my.rk, 0) else 0 end);
    end if;
  end if;
  return jsonb_build_object('on', true, 'day', d, 'final', fin,
    'closes_at', ((d + 1)::timestamp at time zone 'Asia/Bangkok') - interval '1 second', 'rows', rows_, 'climber', cl, 'me', me);
end $$;

create or replace function public.kr8_saved_balance_of(p_uid uuid) returns integer
language sql stable security definer set search_path to 'public', 'pg_temp' as $$
  select coalesce(sum(delta_thb), 0)::int from public.kr8_saved_ledger where member_id = p_uid $$;

create or replace function public.kr8_saved_balance() returns jsonb
language plpgsql stable security definer set search_path to 'public', 'pg_temp' as $$
declare uid uuid := auth.uid(); bal int;
begin
  if uid is null then raise exception 'KR8_SIGN_IN'; end if;
  if not exists (select 1 from public.kr8_members where user_id = uid) then raise exception 'KR8_NO_CARD'; end if;
  bal := public.kr8_saved_balance_of(uid);
  return jsonb_build_object('balance_thb', bal, 'cashout_min_thb', public.kr8_rcfg('rv_cashout_min', 100),
    'can_cash_out', bal >= public.kr8_rcfg('rv_cashout_min', 100),
    'history', coalesce((select jsonb_agg(jsonb_build_object('at', s.created_at, 'kind', s.kind, 'day', s.day, 'rank', s.rank, 'thb', s.delta_thb,
                                                            'prize_id', s.prize_id, 'status', p.status) order by s.created_at desc)
                           from public.kr8_saved_ledger s left join public.kr8_prizes p on p.id = s.prize_id where s.member_id = uid), '[]'::jsonb));
end $$;

create or replace function public.kr8_saved_cashout() returns jsonb
language plpgsql security definer set search_path to 'public', 'pg_temp' as $$
declare uid uuid := auth.uid(); bal int; pid uuid; t boolean;
begin
  if uid is null then raise exception 'KR8_SIGN_IN'; end if;
  if not exists (select 1 from public.kr8_members where user_id = uid) then raise exception 'KR8_NO_CARD'; end if;
  if not public.kr8_rv_ok_member(uid) then raise exception 'KR8_VERIFY_FIRST'; end if;
  perform pg_advisory_xact_lock(hashtext('kr8_saved:' || uid::text));
  bal := public.kr8_saved_balance_of(uid);
  if bal < public.kr8_rcfg('rv_cashout_min', 100) then raise exception 'KR8_BALANCE_LOW'; end if;
  if bal > 100000 then raise exception 'KR8_BALANCE_CHECK'; end if;
  t := public.kr8_is_test_member(uid);
  insert into public.kr8_prizes (member_id, kind, amount_thb, status, is_test) values (uid, 'saved', bal, 'won', t) returning id into pid;
  if pid is null then raise exception 'KR8_NO_PRIZE'; end if;
  insert into public.kr8_saved_ledger (member_id, delta_thb, kind, prize_id, is_test) values (uid, -bal, 'cashout', pid, t);
  return jsonb_build_object('prize_id', pid, 'amount_thb', bal, 'balance_thb', public.kr8_saved_balance_of(uid));
end $$;

create or replace function public.kr8_gate_me() returns jsonb
language plpgsql stable security definer set search_path to 'public', 'pg_temp' as $$
declare uid uuid := auth.uid(); r int; need int := public.kr8_rcfg('min_rings_for_paid_seat', 25);
begin
  if uid is null then raise exception 'KR8_SIGN_IN'; end if;
  if not exists (select 1 from public.kr8_members where user_id = uid) then raise exception 'KR8_NO_CARD'; end if;
  select b.rings into r from public.kr8_week_board(public.kr8_week_start(now()), public.kr8_is_test_member(uid)) b where b.member_id = uid;
  r := coalesce(r, 0);
  return jsonb_build_object('rings_week', r, 'need', need, 'left', greatest(need - r, 0), 'unlocked', r >= need,
                            'pct', case when need <= 0 then 100 else least(100, (r * 100) / need) end);
end $$;

create or replace function public.kr8_fair_play_me(p_day date default null) returns jsonb
language plpgsql stable security definer set search_path to 'public', 'pg_temp' as $$
declare uid uuid := auth.uid(); d date := coalesce(p_day, public.kr8_bkk_day()); d0 timestamptz; c int; h int; pc int; sp int; bu int; nf int; vh int; vx int; top text; topth text;
begin
  if uid is null then raise exception 'KR8_SIGN_IN'; end if;
  if not exists (select 1 from public.kr8_members where user_id = uid) then raise exception 'KR8_NO_CARD'; end if;
  if d > public.kr8_bkk_day() or d < public.kr8_bkk_day() - 7 then raise exception 'KR8_BAD_DAY'; end if;
  d0 := d::timestamp at time zone 'Asia/Bangkok';
  select count(*) filter (where src = 'member' and counted), count(*) filter (where src = 'member' and not counted),
         count(*) filter (where reason = 'pair_cap' and src = 'member'), count(*) filter (where reason = 'same_phone' and src = 'member'),
         count(*) filter (where reason = 'burst'), count(*) filter (where reason = 'no_face_check'),
         count(*) filter (where src = 'outsider' and pts > 0), count(*) filter (where src = 'outsider' and pts = 0)
    into c, h, pc, sp, bu, nf, vh, vx
    from public.kr8_rv_hearts(d0, d0 + interval '1 day', public.kr8_is_test_member(uid), uid);
  h := h + nf;
  select k, th into top, topth from (values ('same phone', 'เครื่องเดียวกัน', sp), ('same person 3+ times', 'คนเดิมเกิน 3 ครั้ง', pc), ('too fast', 'เร็วเกินไป', bu), ('no face check', 'ยังไม่สแกนหน้า', nf)) v(k, th, n)
   where n > 0 order by n desc limit 1;
  return jsonb_build_object('day', d, 'counted', c, 'held', h,
    'held_by', jsonb_build_object('pair_cap', pc, 'same_phone', sp, 'burst', bu, 'no_face_check', nf),
    'visitor_hearts', vh, 'visitor_held', vx,
    'line_en', 'Today: ' || c || ' hearts counted' || case when h > 0 then ' · ' || h || ' held (' || top || ')' else '' end,
    'line_th', 'วันนี้: นับ ' || c || ' หัวใจ' || case when h > 0 then ' · พัก ' || h || ' (' || topth || ')' else '' end);
end $$;

create or replace function public.kr8_visitor_me() returns jsonb
language plpgsql stable security definer set search_path to 'public', 'pg_temp' as $$
declare uid uuid := auth.uid(); card boolean; n int;
begin
  if uid is null then raise exception 'KR8_SIGN_IN'; end if;
  card := exists (select 1 from public.kr8_members where user_id = uid);
  select count(*) into n from public.kr8_posts where author = uid and kind = 'ask' and (created_at at time zone 'Asia/Bangkok')::date = public.kr8_bkk_day();
  return jsonb_build_object('on', public.kr8_rv_view(uid), 'signed_in', true, 'member', card, 'visitor', not card,
    'line', exists (select 1 from public.kr8_line_links where user_id = uid),
    'questions_left_today', greatest(public.kr8_rcfg('rv_ask_day', 3) - n, 0),
    'first_question_held', not card and not exists (select 1 from public.kr8_posts where author = uid and kind = 'ask' and status = 'approved'));
end $$;

-- ---------- 8b. "Who visited your profile" (founder 6 Dec) · behind the same switch · gives no Rings ----------
create table if not exists public.kr8_profile_views (
  viewer uuid not null references public.kr8_members(user_id) on delete cascade,
  viewed uuid not null references public.kr8_members(user_id) on delete cascade,
  day date not null,                                   -- Bangkok date of the view
  first_at timestamptz not null default now(), last_at timestamptz not null default now(),
  constraint kr8_profile_views_one unique (viewer, viewed, day),
  constraint kr8_profile_views_not_self check (viewer <> viewed));
create index if not exists kr8_profile_views_viewed on public.kr8_profile_views (viewed, last_at desc);
create index if not exists kr8_profile_views_viewer on public.kr8_profile_views (viewer, last_at desc);
create table if not exists public.kr8_profile_views_seen (
  member_id uuid primary key references public.kr8_members(user_id) on delete cascade, seen_at timestamptz not null default now());
do $$ declare t text; begin
  foreach t in array array['kr8_profile_views', 'kr8_profile_views_seen'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
  end loop;
end $$;

-- may this account appear in / receive profile views? (card, not ghost, not test, not under-18 hold, not mirror)
create or replace function public.kr8_pv_ok(p_uid uuid) returns boolean language sql stable security definer set search_path to 'public', 'pg_temp' as $$
  select p_uid is not null and exists (select 1 from public.kr8_members m where m.user_id = p_uid and not coalesce(m.ghost, false))
     and not public.kr8_is_test_member(p_uid) and not public.kr8_minor_held(p_uid) and not public.kr8_is_mirror(p_uid) $$;

create or replace function public.kr8_profile_view(p_viewed uuid) returns jsonb
language plpgsql security definer set search_path to 'public', 'pg_temp' as $$
declare uid uuid := auth.uid(); d date := public.kr8_bkk_day(); n int;
begin
  if uid is null then raise exception 'KR8_SIGN_IN'; end if;
  if p_viewed is null then raise exception 'KR8_NOT_FOUND'; end if;
  if not public.kr8_rv_for(uid) then return jsonb_build_object('on', false, 'recorded', false); end if;
  -- ignored (no error, nothing stored): self, visitors (no card), ghost/test/minor/mirror on either side, blocked pairs
  if p_viewed = uid or not public.kr8_pv_ok(uid) or not public.kr8_pv_ok(p_viewed) or public.kr8_is_blocked(uid, p_viewed) then
    return jsonb_build_object('on', true, 'recorded', false, 'why', 'ignored');
  end if;
  update public.kr8_profile_views set last_at = now() where viewer = uid and viewed = p_viewed and day = d;
  if found then return jsonb_build_object('on', true, 'recorded', false, 'why', 'today'); end if;
  select count(*) into n from public.kr8_profile_views where viewer = uid and last_at > now() - interval '1 hour';
  if n >= 60 then return jsonb_build_object('on', true, 'recorded', false, 'why', 'rate'); end if;   -- 60 profiles an hour
  insert into public.kr8_profile_views (viewer, viewed, day) values (uid, p_viewed, d) on conflict (viewer, viewed, day) do update set last_at = now();
  return jsonb_build_object('on', true, 'recorded', true);
end $$;

create or replace function public.kr8_profile_visitors() returns jsonb
language plpgsql stable security definer set search_path to 'public', 'pg_temp' as $$
declare uid uuid := auth.uid(); seen timestamptz; items jsonb; newn int;
begin
  if uid is null then raise exception 'KR8_SIGN_IN'; end if;
  if not exists (select 1 from public.kr8_members where user_id = uid) then raise exception 'KR8_NO_CARD'; end if;
  if not public.kr8_rv_view(uid) then return jsonb_build_object('on', false, 'items', '[]'::jsonb, 'new_count', 0); end if;
  select s.seen_at into seen from public.kr8_profile_views_seen s where s.member_id = uid;
  with v as (select p.viewer, max(p.last_at) last_at, count(*)::int times from public.kr8_profile_views p
              where p.viewed = uid and p.day > public.kr8_bkk_day() - 7
                and public.kr8_pv_ok(p.viewer) and not public.kr8_is_blocked(uid, p.viewer) and public.kr8_fake_level(p.viewer) <> 'red'
              group by p.viewer)
  select coalesce(jsonb_agg(jsonb_build_object('user_id', case when coalesce(m.verified, false) then v.viewer end,   -- unverified: fully anonymous
           'verified', coalesce(m.verified, false),
           'name', case when coalesce(m.verified, false) then m.first_name end,
           'photo', case when coalesce(m.verified, false) then m.photo end,
           'label_en', case when coalesce(m.verified, false) then m.first_name else 'Someone new' end,
           'label_th', case when coalesce(m.verified, false) then m.first_name else 'คนใหม่' end,
           'times', v.times, 'last_at', v.last_at, 'new', seen is null or v.last_at > seen) order by v.last_at desc), '[]'::jsonb),
         count(*) filter (where seen is null or v.last_at > seen)
    into items, newn
    from (select * from v order by v.last_at desc limit 30) v join public.kr8_members m on m.user_id = v.viewer;
  return jsonb_build_object('on', true, 'items', items, 'new_count', coalesce(newn, 0), 'seen_at', seen);
end $$;

create or replace function public.kr8_profile_visitors_seen() returns jsonb
language plpgsql security definer set search_path to 'public', 'pg_temp' as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'KR8_SIGN_IN'; end if;
  if not exists (select 1 from public.kr8_members where user_id = uid) then raise exception 'KR8_NO_CARD'; end if;
  insert into public.kr8_profile_views_seen (member_id, seen_at) values (uid, now())
    on conflict (member_id) do update set seen_at = excluded.seen_at;
  return jsonb_build_object('seen_at', now(), 'new_count', 0);
end $$;

-- one nudge a Bangkok day when 3+ people viewed your card that day (phone push only, never LINE; never minors/ghosts)
create or replace function public.kr8_rv_profile_view_trg() returns trigger
language plpgsql security definer set search_path to 'public', 'pg_temp' as $$
declare n int; th boolean; ref uuid;
begin
  if not public.kr8_rv_for(new.viewed) or not public.kr8_pv_ok(new.viewed) then return null; end if;
  perform pg_advisory_xact_lock(hashtext('kr8_pv_nudge:' || new.viewed::text));   -- audit 6 Dec: two views at the same moment never send two nudges
  select count(*) into n from public.kr8_profile_views where viewed = new.viewed and day = new.day;
  if n < 3 then return null; end if;
  ref := md5('kr8_pv_nudge:' || new.viewed || ':' || new.day)::uuid;   -- one per member per day (kr8_push_msgs_once)
  if exists (select 1 from public.kr8_push_msgs where kind = 'friend' and ref_id = ref) then return null; end if;
  begin
    th := public.kr8_push_lang(new.viewed) = 'th';
    perform public.kr8_push_queue('friend', new.viewed, false,
      case when th then 'วันนี้มี ' || n || ' คนแวะดูการ์ดของคุณ 👀' else n || ' people checked out your card today 👀' end,
      case when th then 'แตะเพื่อดูว่าใครแวะมา' else 'Tap to see who stopped by.' end,
      '/app/?tab=me&open=visitors', ref, false);
  exception when others then raise warning 'kr8_rv_profile_view_trg: %', sqlerrm; end;
  return null;
end $$;
drop trigger if exists kr8_rv_profile_view on public.kr8_profile_views;
create trigger kr8_rv_profile_view after insert on public.kr8_profile_views for each row execute function public.kr8_rv_profile_view_trg();

-- ---------- 9. grants: app RPCs -> authenticated only; everything else -> nobody but the owner/cron ----------
do $$ declare f text; begin
  foreach f in array array[
    'kr8_rv_on()', 'kr8_rv_from()', 'kr8_rv_view(uuid)', 'kr8_rv_week(timestamp with time zone)', 'kr8_rv_day(date)', 'kr8_rv_for(uuid)', 'kr8_rv_ok_member(uuid)',
    'kr8_rv_colour(date)', 'kr8_rv_author(uuid,uuid)', 'kr8_rv_hearts(timestamp with time zone,timestamp with time zone,boolean,uuid)',
    'kr8_rv_board_hearts(timestamp with time zone,timestamp with time zone,boolean)', 'kr8_rv_race(date,boolean,timestamp with time zone)',
    'kr8_rv_race_pick(date,boolean,timestamp with time zone)', 'kr8_rv_post_pay(uuid)', 'kr8_rv_luck_pay(uuid,date)', 'kr8_rv_daily_set_try(uuid,date)',
    'kr8_rv_streak(uuid)', 'kr8_rv_streak_try(uuid)', 'kr8_rv_back_pay(uuid,uuid)', 'kr8_rv_back_undo(uuid,uuid)', 'kr8_rv_ledger_guard()', 'kr8_rv_like_trg()', 'kr8_rv_vote_pick_trg()',
    'kr8_rv_post_trg()', 'kr8_rv_back_trg()', 'kr8_rv_answer_trg()', 'kr8_rv_prize_refund_trg()', 'kr8_rv_prompt(date)', 'kr8_luck_week_of(uuid)',
    'kr8_rv_q_autocheck_run()', 'kr8_saved_balance_of(uuid)', 'kr8_rv_luck_boost(numeric)', 'kr8_pv_ok(uuid)', 'kr8_rv_profile_view_trg()'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
  end loop;
  foreach f in array array[
    'kr8_rv_rules()', 'kr8_luck_today()', 'kr8_luck_flip()', 'kr8_luck_week()', 'kr8_daily_set()', 'kr8_soi_post(text,text)',
    'kr8_soi_feed(timestamp with time zone,integer)', 'kr8_visitor_like(uuid,text)', 'kr8_soi_ask(text,text)',
    'kr8_soi_questions(timestamp with time zone,integer)', 'kr8_race_today(date)', 'kr8_saved_balance()', 'kr8_saved_cashout()',
    'kr8_gate_me()', 'kr8_fair_play_me(date)', 'kr8_visitor_me()',
    'kr8_profile_view(uuid)', 'kr8_profile_visitors()', 'kr8_profile_visitors_seen()'] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;

-- ---------- 10. self-check: patched functions still compile and keep their grants ----------
do $$ declare r record; begin
  for r in select sig from public.kr8_m314_undo loop
    if md5(pg_get_functiondef(r.sig::regprocedure)) = (select md5 from public.kr8_m314_undo u where u.sig = r.sig) then
      raise exception 'm314: % was not patched', r.sig;
    end if;
  end loop;
end $$;

insert into _t (name, ok, got) select 'apply: switch is 0', (select value from public.kr8_rings_config where key = 'revamp_7dec') = 0, null;
insert into _t (name, ok, got) select 'apply: this week''s live board unchanged (rows/rings/ranks)',
  not exists ((select member_id, rings, rk from _b0) except (select member_id, rings, rk from public.kr8_week_board(public.kr8_week_start(now()), false)))
  and not exists ((select member_id, rings, rk from public.kr8_week_board(public.kr8_week_start(now()), false)) except (select member_id, rings, rk from _b0)),
  (select count(*) from _b0)::text || ' rows';
insert into _t (name, ok, got) select 'apply: last week''s live board unchanged',
  not exists ((select member_id, rings, rk from _b1) except (select member_id, rings, rk from public.kr8_week_board(public.kr8_week_start(now()) - interval '7 days', false))), (select count(*) from _b1)::text || ' rows';
insert into _t (name, ok, got) select 'apply: today''s daily top-3 pick unchanged', (select pk from _p0) = public.kr8_daily_bonus_pick(public.kr8_bkk_day(), false, now()), null;

-- soi_prompts_seed.sql · Soi daily prompts + luck-card fortune lines, 6–19 Dec 2026 (14 days)
-- Run any time after m314 (inert until the switch is on). Re-runnable: existing days are updated.
-- Day colours = Thai weekday colours: Sun red, Mon yellow, Tue pink, Wed green, Thu orange, Fri blue, Sat purple.
-- Every Thai line has its English beside it in the comment above the row.
insert into public.kr8_soi_prompts (day, colour, prompt_th, prompt_en, fortune_th, fortune_en) values
-- Sun 6 Dec · red
--   TH prompt: "Today, what red thing did you see on the street near home?"   EN: Show us something red on your street today.
--   TH fortune: "Today a small kindness comes back to you."                     EN: A small kindness comes back to you today.
('2026-12-06', 'red', 'วันนี้เจออะไรสีแดงบนถนนแถวบ้านบ้าง', 'Show us something red on your street today.',
 'วันนี้ความใจดีเล็ก ๆ จะย้อนกลับมาหาคุณ', 'A small kindness comes back to you today.'),
-- Mon 7 Dec · yellow
--   TH prompt: "What's yellow in your day today?"                               EN: What's yellow in your day?
--   TH fortune: "Good news arrives before noon."                                EN: Good news finds you before lunch.
('2026-12-07', 'yellow', 'วันนี้มีอะไรสีเหลืองในวันของคุณบ้าง', 'What''s yellow in your day?',
 'ข่าวดีจะมาถึงก่อนเที่ยง', 'Good news finds you before lunch.'),
-- Tue 8 Dec · pink
--   TH prompt: "On the way today, who made you smile?"                          EN: Who made you smile on the way today?
--   TH fortune: "Someone is glad you are here. Greet them first."               EN: Someone is happy you exist. Say hi first.
('2026-12-08', 'pink', 'ระหว่างทางวันนี้ ใครทำให้คุณยิ้มได้บ้าง', 'Who made you smile on the way today?',
 'มีคนดีใจที่มีคุณอยู่ ทักเขาก่อนเลย', 'Someone is happy you exist. Say hi first.'),
-- Wed 9 Dec · green
--   TH prompt: "The green corner you love most in your city."                   EN: Your favourite green corner of the city.
--   TH fortune: "Today a relaxed hour is waiting for you."                      EN: A calm hour is waiting for you today.
('2026-12-09', 'green', 'มุมสีเขียวที่คุณชอบที่สุดในเมือง', 'Your favourite green corner of the city.',
 'วันนี้มีชั่วโมงสบาย ๆ รอคุณอยู่', 'A calm hour is waiting for you today.'),
-- Thu 10 Dec · orange
--   TH prompt: "On your way today, what orange thing did you see?"              EN: Something orange you saw on your way today.
--   TH fortune: "People see your effort, even if they don't say it."            EN: Your effort is noticed, even if no one says it.
('2026-12-10', 'orange', 'ระหว่างเดินทางวันนี้เห็นอะไรสีส้มบ้าง', 'Something orange you saw on your way today.',
 'ความตั้งใจของคุณมีคนเห็นนะ แม้เขาจะไม่ได้พูด', 'Your effort is noticed, even if no one says it.'),
-- Fri 11 Dec · blue
--   TH prompt: "Sky, river or sea: show us your blue today."                    EN: Sky, river or sea: show us your blue today.
--   TH fortune: "A free evening brings a nice surprise."                        EN: A free evening brings a nice surprise.
('2026-12-11', 'blue', 'ฟ้า แม่น้ำ หรือทะเล อวดสีฟ้าของคุณวันนี้หน่อย', 'Sky, river or sea: show us your blue today.',
 'เย็นนี้ว่าง ๆ จะมีเรื่องดีมาเซอร์ไพรส์', 'A free evening brings a nice surprise.'),
-- Sat 12 Dec · purple
--   TH prompt: "What are you doing this Saturday? Show us one moment."          EN: What are you up to this Saturday? Show us one moment.
--   TH fortune: "Today, try saying yes to one small plan."                      EN: Say yes to one small plan today.
('2026-12-12', 'purple', 'เสาร์นี้ทำอะไรอยู่ อวดสักโมเมนต์หน่อย', 'What are you up to this Saturday? Show us one moment.',
 'วันนี้ลองตอบตกลงกับแผนเล็ก ๆ สักอย่าง', 'Say yes to one small plan today.'),
-- Sun 13 Dec · red
--   TH prompt: "The neighbour or shop owner you always greet."                  EN: The neighbour or shop owner you always say hi to.
--   TH fortune: "Today an old friend is thinking of you."                       EN: An old friend is thinking of you today.
('2026-12-13', 'red', 'เพื่อนบ้านหรือเจ้าของร้านที่คุณทักทายทุกครั้ง', 'The neighbour or shop owner you always say hi to.',
 'วันนี้เพื่อนเก่ากำลังคิดถึงคุณ', 'An old friend is thinking of you today.'),
-- Mon 14 Dec · yellow
--   TH prompt: "Monday morning view: where do you start the week?"              EN: Your Monday view: where are you starting the week?
--   TH fortune: "New week, new chance. You start off well."                     EN: A fresh week, a fresh chance. You start ahead.
('2026-12-14', 'yellow', 'วิวเช้าวันจันทร์ เริ่มสัปดาห์ที่ไหน', 'Your Monday view: where are you starting the week?',
 'สัปดาห์ใหม่ โอกาสใหม่ คุณออกตัวได้ดี', 'A fresh week, a fresh chance. You start ahead.'),
-- Tue 15 Dec · pink
--   TH prompt: "What did you see today that felt very Thai?"                   EN: Something you saw today that felt very Thai.
--   TH fortune: "Your laugh will give someone a good day."                      EN: Your laugh will make someone's day.
('2026-12-15', 'pink', 'วันนี้เห็นอะไรที่รู้สึกว่าไทยมาก ๆ', 'Something you saw today that felt very Thai.',
 'เสียงหัวเราะของคุณจะทำให้ใครสักคนมีวันที่ดี', 'Your laugh will make someone''s day.'),
-- Wed 16 Dec · green
--   TH prompt: "A park, a plant, or a tree you pass every day."                 EN: A park, a plant or a tree you pass every day.
--   TH fortune: "Slow down a little. Luck walks at your pace."                  EN: Slow down a little. Luck walks at your pace.
('2026-12-16', 'green', 'สวน ต้นไม้ หรือกระถางที่คุณเดินผ่านทุกวัน', 'A park, a plant or a tree you pass every day.',
 'ช้าลงอีกนิด โชคเดินตามจังหวะคุณ', 'Slow down a little. Luck walks at your pace.'),
-- Thu 17 Dec · orange
--   TH prompt: "This week, who taught you something new?"                       EN: Who taught you something new this week?
--   TH fortune: "A new idea comes in an ordinary moment."                       EN: A new idea arrives in an ordinary moment.
('2026-12-17', 'orange', 'สัปดาห์นี้ใครสอนอะไรใหม่ ๆ ให้คุณบ้าง', 'Who taught you something new this week?',
 'ไอเดียใหม่จะมาในจังหวะธรรมดา ๆ', 'A new idea arrives in an ordinary moment.'),
-- Fri 18 Dec · blue
--   TH prompt: "Friday evening light where you are."                            EN: Friday evening light where you are.
--   TH fortune: "This week ends better than it began."                          EN: The week ends better than it started.
('2026-12-18', 'blue', 'แสงเย็นวันศุกร์ตรงที่คุณอยู่', 'Friday evening light where you are.',
 'สัปดาห์นี้จบดีกว่าตอนเริ่ม', 'The week ends better than it started.'),
-- Sat 19 Dec · purple
--   TH prompt: "Show us one place in your city that visitors should see."       EN: Show us one place in your city a visitor should see.
--   TH fortune: "Someone far away is sending you good thoughts."                EN: Someone far away is sending you good thoughts.
('2026-12-19', 'purple', 'อวดที่หนึ่งในเมืองคุณที่คนมาเที่ยวควรได้เห็น', 'Show us one place in your city a visitor should see.',
 'มีคนไกล ๆ ส่งความคิดดี ๆ มาให้คุณ', 'Someone far away is sending you good thoughts.')
on conflict (day) do update set colour = excluded.colour, prompt_th = excluded.prompt_th, prompt_en = excluded.prompt_en,
  fortune_th = excluded.fortune_th, fortune_en = excluded.fortune_en;

-- check: 14 rows and every colour matches the Thai weekday
select count(*) as days, bool_and(colour = public.kr8_rv_colour(day)->>'colour') as colours_ok
  from public.kr8_soi_prompts where day between '2026-12-06' and '2026-12-19';

-- =====================================================================================================
-- revamp_go.sql · run at 22:30 IST Sun 6 Dec 2026 (= 00:00 Mon 7 Dec Bangkok). One transaction.
-- Needs m314_revamp_7dec.sql applied first (and soi_prompts_seed.sql, any time before).
-- What it does:
--   1. saves the config values it changes (kr8_m314_go_backup, read by m314_UNDO.sql)
--   2. revamp_7dec = 1  -> Rings v3, luck card, Soi, daily race, saved balance, visitors, Connectors closed
--   3. prize gate min_rings_for_paid_seat = 50 ONLY after last week (30 Nov) is closed by the 22:31 IST cron
--      (kr8_close_week). If it is not closed yet, a cron job sets it the moment it is, then removes itself.
--   4. cron: visitor first-question auto check every 2 minutes
-- Everything else (v3 numbers) is already in kr8_rings_config as rv_* rows from m314.
-- Rollback: m314_UNDO.sql (or just: update kr8_rings_config set value = 0 where key = 'revamp_7dec';)
-- =====================================================================================================

do $$ begin
  if to_regproc('public.kr8_rv_on') is null then raise exception 'revamp_go: apply m314_revamp_7dec.sql first'; end if;
  if (select value from public.kr8_rings_config where key = 'rv_from') <> 1796576400 then raise exception 'revamp_go: rv_from is not Mon 7 Dec 00:00 Bangkok'; end if;
  if (select count(*) from public.kr8_soi_prompts where day between '2026-12-07' and '2026-12-13') < 7 then
    raise warning 'revamp_go: Soi prompts for 7-13 Dec are missing (run soi_prompts_seed.sql). The app falls back to a default prompt.';
  end if;
end $$;

-- 1. backup of the values this file changes
create table if not exists public.kr8_m314_go_backup (key text primary key, value integer not null, saved_at timestamptz not null default now());
alter table public.kr8_m314_go_backup enable row level security;
revoke all on public.kr8_m314_go_backup from public, anon, authenticated;
insert into public.kr8_m314_go_backup (key, value)
select key, value from public.kr8_rings_config where key in ('revamp_7dec', 'min_rings_for_paid_seat')
on conflict (key) do nothing;

-- 2. THE switch
update public.kr8_rings_config set value = 1, note = note || ' · ON ' || to_char(now() at time zone 'Asia/Kolkata', 'DD Mon HH24:MI') || ' IST'
 where key = 'revamp_7dec';

-- 3. prize gate 50, after last week's close
do $$ begin
  if exists (select 1 from public.kr8_week_closed where week = '2026-11-30' and not is_test) then
    update public.kr8_rings_config set value = 50 where key = 'min_rings_for_paid_seat';
    raise notice 'revamp_go: week of 30 Nov is closed -> prize gate is 50 now';
  else
    perform cron.schedule('kr8_m314_gate50', '* * * * *', $c$
      do $g$ begin
        if exists (select 1 from public.kr8_week_closed where week = '2026-11-30' and not is_test) then
          update public.kr8_rings_config set value = 50 where key = 'min_rings_for_paid_seat';
          perform cron.unschedule('kr8_m314_gate50');
        end if;
      end $g$;
    $c$);
    raise notice 'revamp_go: week of 30 Nov not closed yet -> cron kr8_m314_gate50 sets the gate to 50 right after the close';
  end if;
end $$;

-- 4. visitor first-question auto check
do $$ begin
  if not exists (select 1 from cron.job where jobname = 'kr8_rv_q_autocheck') then
    perform cron.schedule('kr8_rv_q_autocheck', '*/2 * * * *', 'select public.kr8_rv_q_autocheck_run()');
  end if;
end $$;

-- 5. what is live now (read this output)
select key, value from public.kr8_rings_config
 where key in ('revamp_7dec', 'rv_from', 'min_rings_for_paid_seat', 'rv_post_reel', 'rv_post_photo', 'rv_heart', 'rv_pair_day', 'rv_daily_set',
               'rv_invite_inviter', 'rv_invite_friend', 'rv_race_thb1', 'rv_cashout_min')
union all select 'cron:' || jobname, case when active then 1 else 0 end from cron.job where jobname in ('kr8_m314_gate50', 'kr8_rv_q_autocheck')
order by 1;


insert into _t (name, ok, got) select 'seed: 14 Soi days, colours = Thai weekday', (select count(*) = 14 and bool_and(colour = public.kr8_rv_colour(day)->>'colour') from public.kr8_soi_prompts where day between '2026-12-06' and '2026-12-19'), null;
insert into _t (name, ok, got) select 'go: switch on', public.kr8_rv_on(), null;
insert into _t (name, ok, got) select 'go: gate stays 25 until last week is closed; cron waits for the close',
  (select value from public.kr8_rings_config where key = 'min_rings_for_paid_seat') = 25 and exists (select 1 from cron.job where jobname = 'kr8_m314_gate50'),
  (select value from public.kr8_rings_config where key = 'min_rings_for_paid_seat')::text;
insert into _t (name, ok, got) select 'go: auto-check cron scheduled', exists (select 1 from cron.job where jobname = 'kr8_rv_q_autocheck'), null;
insert into _t (name, ok, got) select 'go: last week (30 Nov) still scored the old way at close', not public.kr8_rv_week(public.kr8_week_start(now()))
  and not exists ((select member_id, rings, rk from _b0) except (select member_id, rings, rk from public.kr8_week_board(public.kr8_week_start(now()), false))), null;
insert into kr8_week_closed (week, is_test) values ('2026-11-30', false) on conflict do nothing;
do $$ begin execute (select command from cron.job where jobname = 'kr8_m314_gate50'); end $$;
insert into _t (name, ok, got) select 'go: after the close the cron sets the gate to 50 and removes itself',
  (select value from public.kr8_rings_config where key = 'min_rings_for_paid_seat') = 50 and not exists (select 1 from cron.job where jobname = 'kr8_m314_gate50'), null;

-- =====================================================================================================
-- m314_UNDO.sql · rolls the 7 Dec revamp back to the exact live code of 5 Dec.
-- Safe to run at any time after m314 (with or without revamp_go.sql). One transaction.
--   1. switch off + config values that revamp_go.sql changed go back
--   2. the two cron jobs go away
--   3. the 6 m314 triggers go away
--   4. the 16 patched functions are restored from kr8_m314_undo and md5-checked against the 5 Dec md5s
--   5. the new functions are dropped
--   6. the widened check constraints go back only where no new rows need them (else a NOTICE says why)
-- KEPT (data): kr8_profile_views, kr8_profile_views_seen, kr8_luck_draws, kr8_saved_ledger (members' saved baht!), kr8_visitor_hearts, kr8_soi_prompts,
--   kr8_m314_undo, kr8_m314_go_backup, Soi posts, saved prizes, new kr8_rings_config rows (inert with the switch off).
-- =====================================================================================================

do $$ begin
  if to_regclass('public.kr8_m314_undo') is null then raise exception 'm314 UNDO: kr8_m314_undo missing (m314 never applied?)'; end if;
end $$;

-- 1. switch off and give back the config values revamp_go.sql changed
update public.kr8_rings_config set value = 0 where key = 'revamp_7dec';
do $$ begin
  if to_regclass('public.kr8_m314_go_backup') is not null then
    update public.kr8_rings_config c set value = b.value from public.kr8_m314_go_backup b where c.key = b.key and b.key <> 'revamp_7dec';
  end if;
end $$;

-- 2. cron jobs added by revamp_go.sql
do $$ declare j text; begin
  for j in select jobname from cron.job where jobname in ('kr8_m314_gate50', 'kr8_rv_q_autocheck') loop perform cron.unschedule(j); end loop;
end $$;

-- 3. triggers
drop trigger if exists kr8_rv_ledger_guard on public.kr8_rings_ledger;
drop trigger if exists kr8_rv_like on public.kr8_post_likes;
drop trigger if exists kr8_rv_vote_pick on public.kr8_task_vote_picks;
drop trigger if exists kr8_rv_post on public.kr8_posts;
drop trigger if exists kr8_rv_back on public.kr8_ask_votes;
drop trigger if exists kr8_rv_answer on public.kr8_ask_answers;
drop trigger if exists kr8_rv_prize_refund on public.kr8_prizes;
drop trigger if exists kr8_rv_profile_view on public.kr8_profile_views;

-- 4. restore the exact 5 Dec text of every patched function, md5-checked twice (backup row + the md5 read on 5 Dec)
do $$ declare r record; want text; got text; n int := 0;
begin
  for r in select * from public.kr8_m314_undo order by sig loop
    execute r.def;
    got := md5(pg_get_functiondef(r.sig::regprocedure));
    want := case r.sig
      when 'kr8_week_board(timestamp with time zone,boolean)' then 'dbca4ac95bc8735eb549423fdc52bd6d'
      when 'kr8_week_board_at(timestamp with time zone,timestamp with time zone,boolean)' then '243bcfaa2cdefb271cd21fc573fadf5e'
      when 'kr8_invite_rings(uuid,timestamp with time zone,timestamp with time zone)' then '96e75054d3ec0f2180c562cfc84c065f'
      when 'kr8_invite_try(uuid)' then 'a7aa19774493bb587339af7d71a1a15e'
      when 'kr8_invite_post_try(uuid)' then '874838c8558abc1f3d25d3adf48db86a'
      when 'kr8_task_post_autopay_trg()' then '77b84b60816101a40ff7e1906bf69791'
      when 'kr8_daily_bonus_pick(date,boolean,timestamp with time zone)' then '8ed18af1b58e9d7ef609a6787aa6c1e4'
      when 'kr8_daily_bonus_run(boolean,date)' then '21d8eb18094d50e8e149333fd4f528c8'
      when 'kr8_daily_top_refresh(boolean)' then 'e0ab4950c999bcc4c6631e9b503d666f'
      when 'kr8_toggle_like(uuid)' then 'a5d76186525d56023c437c5872ed4a36'
      when 'kr8_reel_open(uuid)' then '9fd2cee409c57761de63f3df1c021c06'
      when 'kr8_ask_vote(text,uuid,integer)' then '65d72214d81eeb7e2ff4410c8f6b5392'
      when 'kr8_close_v3(date,boolean)' then 'bf7e79d4f9f590659ac6c5f20741b4af'
      when 'kr8_claim_prize(uuid,text,text,real[],text)' then 'a5b53a4436c31f194134e38e1fe5b193'
      when 'kr8_ask_awards_run(boolean,date)' then '10b0cfc2517006812678fdf6f318c7ce'
      when 'kr8_ask_pub_author_ok(uuid)' then '63dd2ef46099654e29b1014879f9cd30' end;
    if got <> r.md5 or want is null or got <> want then
      raise exception 'm314 UNDO: % restored with md5 % (backup %, 5 Dec %)', r.sig, got, r.md5, want;
    end if;
    n := n + 1;
  end loop;
  if n <> 16 then raise exception 'm314 UNDO: expected 16 functions in kr8_m314_undo, found %', n; end if;
  raise notice 'm314 UNDO: 16 functions restored, md5 matches 5 Dec';
end $$;

-- 5. new functions
drop function if exists public.kr8_rv_rules(), public.kr8_luck_today(), public.kr8_luck_flip(), public.kr8_luck_week(), public.kr8_daily_set(),
  public.kr8_soi_post(text, text), public.kr8_soi_feed(timestamptz, integer), public.kr8_visitor_like(uuid, text), public.kr8_soi_ask(text, text),
  public.kr8_soi_questions(timestamptz, integer), public.kr8_race_today(date), public.kr8_saved_balance(), public.kr8_saved_cashout(),
  public.kr8_gate_me(), public.kr8_fair_play_me(date), public.kr8_visitor_me(), public.kr8_rv_q_autocheck_run(),
  public.kr8_luck_week_of(uuid), public.kr8_rv_prompt(date), public.kr8_rv_luck_boost(numeric), public.kr8_saved_balance_of(uuid),
  public.kr8_rv_ledger_guard(), public.kr8_rv_like_trg(), public.kr8_rv_vote_pick_trg(), public.kr8_rv_post_trg(), public.kr8_rv_back_trg(),
  public.kr8_rv_answer_trg(), public.kr8_rv_prize_refund_trg(), public.kr8_rv_back_pay(uuid, uuid), public.kr8_rv_back_undo(uuid, uuid),
  public.kr8_rv_streak_try(uuid), public.kr8_rv_streak(uuid), public.kr8_rv_daily_set_try(uuid, date), public.kr8_rv_luck_pay(uuid, date),
  public.kr8_rv_post_pay(uuid), public.kr8_rv_race_pick(date, boolean, timestamptz), public.kr8_rv_race(date, boolean, timestamptz),
  public.kr8_rv_board_hearts(timestamptz, timestamptz, boolean), public.kr8_rv_hearts(timestamptz, timestamptz, boolean, uuid),
  public.kr8_rv_author(uuid, uuid), public.kr8_rv_colour(date), public.kr8_rv_ok_member(uuid), public.kr8_rv_for(uuid), public.kr8_rv_day(date),
  public.kr8_rv_week(timestamptz), public.kr8_rv_from(), public.kr8_rv_view(uuid), public.kr8_rv_on(),
  public.kr8_profile_view(uuid), public.kr8_profile_visitors(), public.kr8_profile_visitors_seen(), public.kr8_rv_profile_view_trg(), public.kr8_pv_ok(uuid);
drop index if exists public.kr8_post_likes_user_at;
drop index if exists public.kr8_posts_kind_created;

-- 6. constraints back to their 5 Dec text where no new rows need the wider version
do $$ begin
  if not exists (select 1 from public.kr8_posts where kind = 'soi') then
    alter table public.kr8_posts drop constraint kr8_posts_kind_check;
    alter table public.kr8_posts add constraint kr8_posts_kind_check check (kind = any (array['photo'::text, 'plan'::text, 'ask'::text, 'reel'::text]));
  else raise notice 'm314 UNDO: Soi posts exist, kr8_posts_kind_check keeps ''soi'''; end if;
  if not exists (select 1 from public.kr8_prizes where kind = 'saved') then
    alter table public.kr8_prizes drop constraint kr8_prizes_kind_check;
    alter table public.kr8_prizes add constraint kr8_prizes_kind_check check (kind = any (array['weekly'::text, 'founding'::text, 'connectors'::text, 'weekly50'::text]));
    alter table public.kr8_prizes drop constraint kr8_prizes_check;
    alter table public.kr8_prizes add constraint kr8_prizes_check check ((((kind = 'weekly'::text) and (week is not null) and ((rank >= 1) and (rank <= 10)) and (founding_no is null))
      or ((kind = 'founding'::text) and (founding_no >= 1) and (week is null) and (rank is null))
      or ((kind = 'connectors'::text) and (week is not null) and ((rank >= 1) and (rank <= 4)) and (founding_no is null))
      or ((kind = 'weekly50'::text) and (week is not null) and ((rank >= 1) and (rank <= 50)) and (founding_no is null))));
  else raise notice 'm314 UNDO: saved prizes exist, kr8_prizes checks keep ''saved'''; end if;
  if not exists (select 1 from public.kr8_rings_ledger where reason in ('daily_set', 'luck', 'answer_back', 'q_answered', 'rv_streak')) then
    alter table public.kr8_rings_ledger drop constraint kr8_rings_ledger_reason_check;
    alter table public.kr8_rings_ledger add constraint kr8_rings_ledger_reason_check check (reason = any (array['reel_place'::text, 'likes_50'::text, 'friend_join'::text, 'friend_welcome'::text, 'checkin'::text, 'streak'::text, 'react3'::text, 'weekly_top'::text, 'reel_removed'::text, 'claim'::text, 'invite'::text, 'invite_welcome'::text, 'task'::text, 'ask_open'::text, 'ask_award'::text, 'daily_top'::text, 'daily_climb'::text, 'invite_post'::text, 'twin_reveal'::text, 'hello_reply'::text, 'trip_booking'::text, 'duo'::text]));
  else raise notice 'm314 UNDO: v3 ledger rows exist (they stay on the record), kr8_rings_ledger_reason_check keeps the new reasons'; end if;
  if not exists (select 1 from public.kr8_daily_bonus where kind not in ('top1', 'top2', 'top3', 'climb')) then
    alter table public.kr8_daily_bonus drop constraint kr8_daily_bonus_kind_check;
    alter table public.kr8_daily_bonus add constraint kr8_daily_bonus_kind_check check (kind = any (array['top1'::text, 'top2'::text, 'top3'::text, 'climb'::text]));
  else raise notice 'm314 UNDO: race ranks 4-10 exist in kr8_daily_bonus, its kind check keeps top4..top10'; end if;
end $$;


insert into _t (name, ok, got) select 'undo: switch 0 and gate back to 25', (select value from public.kr8_rings_config where key = 'revamp_7dec') = 0
  and (select value from public.kr8_rings_config where key = 'min_rings_for_paid_seat') = 25, null;
insert into _t (name, ok, got) select 'undo: every kr8 function md5 identical to before m314 (patched ones restored exactly)',
  not exists (select 1 from _f0 f where md5(pg_get_functiondef(f.sig::regprocedure)) <> f.m), (select count(*) from _f0)::text || ' functions';
insert into _t (name, ok, got) select 'undo: no m314 function left', not exists (select 1 from pg_proc p where p.pronamespace = 'public'::regnamespace and p.oid::regprocedure::text not in (select sig from _f0) and p.proname like 'kr8%'),
  (select string_agg(p.proname, ',') from pg_proc p where p.pronamespace = 'public'::regnamespace and p.oid::regprocedure::text not in (select sig from _f0) and p.proname like 'kr8%');
insert into _t (name, ok, got) select 'undo: constraints back to their 5 Dec text', not exists (select 1 from _c0 c where c.def <> (select pg_get_constraintdef(o.oid) from pg_constraint o where o.conname = c.conname and o.conrelid::regclass::text = c.t)), null;
insert into _t (name, ok, got) select 'undo: triggers and cron jobs gone', not exists (select 1 from pg_trigger where tgname like 'kr8_rv_%') and not exists (select 1 from cron.job where jobname in ('kr8_m314_gate50', 'kr8_rv_q_autocheck')), null;
insert into _t (name, ok, got) select 'undo: live board identical to before m314',
  not exists ((select member_id, rings, rk from _b0) except (select member_id, rings, rk from public.kr8_week_board(public.kr8_week_start(now()), false))), null;

do $$ declare s text; begin
  select (select count(*) filter (where ok) || ' passed, ' || count(*) filter (where not ok) || ' failed of ' || count(*) from _t) || E'\n' ||
         string_agg(case when ok then 'PASS ' else 'FAIL ' end || lpad(n::text, 2, '0') || ' ' || name || coalesce('  [' || left(got, 160) || ']', ''), E'\n' order by n)
    into s from _t;
  raise exception E'M314_TESTS\n%', s;
end $$;

rollback;
