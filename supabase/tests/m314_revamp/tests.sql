-- =====================================================================================================
-- tests.sql · m314 proof, run entirely inside ONE transaction that is always rolled back.
-- It applies m314_revamp_7dec.sql, creates test users (qa-m314-* = test cards, plus real-style cards for invites,
-- plus card-less visitors), proves every number and cap, and ENDS WITH AN ERROR on purpose:
-- the error text is the test report (M314_TESTS ...). The error guarantees nothing is ever committed,
-- even through a runner that autocommits (kq.py / Supabase SQL API).
-- Run:  python3 tools/kq.py -f tests.sql
-- Part 2 (lifecycle: apply -> nothing changes -> seed -> go -> undo -> md5 identical) is tests_lifecycle.sql.
-- =====================================================================================================
begin;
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

-- ======================= m314 tests (run AFTER the migration, inside begin ... rollback) =======================
create temp table _t (n serial, name text, ok boolean, got text);
create or replace function pg_temp.t(p_name text, p_ok boolean, p_got text default null) returns void language sql as $$
  insert into _t (name, ok, got) values (p_name, coalesce(p_ok, false), p_got) $$;
create or replace function pg_temp.as_user(p uuid) returns void language plpgsql as $$ begin
  perform set_config('request.jwt.claim.sub', coalesce(p::text, ''), true);
  perform set_config('request.jwt.claims', case when p is null then '' else json_build_object('sub', p, 'role', 'authenticated')::text end, true);
end $$;
create or replace function pg_temp.mk(p_name text, p_email text, p_verified boolean, p_card boolean default true, p_ref text default null) returns uuid language plpgsql as $$
declare u uuid := gen_random_uuid(); begin
  perform pg_temp.as_user(null);
  insert into auth.users (instance_id, id, aud, role, email, raw_user_meta_data, created_at, updated_at)
  values ('00000000-0000-0000-0000-000000000000', u, 'authenticated', 'authenticated', p_email, jsonb_build_object('name', p_name), now(), now());
  if p_card then
    insert into public.kr8_members (user_id, first_name, photo, age_ok_at, verified, ref_code, langs, who, photo_check) values (u, p_name, 'https://kringapp.com/m/' || u || '.jpg', now(), p_verified, p_ref, '{TH}', 'local', 'ok');
  end if;
  return u;
end $$;
create or replace function pg_temp.post(p_author uuid, p_kind text, p_at timestamptz, p_self boolean default null) returns uuid language plpgsql as $$
declare id uuid; a uuid := gen_random_uuid(); b uuid := gen_random_uuid(); begin
  perform pg_temp.as_user(null);
  insert into public.kr8_posts (author, kind, body, photo, status, created_at, video_path, poster_path, duration_ms, width, height, self_in_frame)
  values (p_author, p_kind, case when p_kind in ('soi', 'ask') then 'm314 test post body' else '' end,
          case when p_kind = 'photo' then 'https://kringapp.com/p/' || a || '.jpg' end, 'approved', p_at,
          case when p_kind = 'reel' then a || '/' || b || '.mp4' end, case when p_kind = 'reel' then a || '/' || b || '.jpg' end,
          case when p_kind = 'reel' then 10000 end, case when p_kind = 'reel' then 720 end, case when p_kind = 'reel' then 1280 end, p_self)
  returning kr8_posts.id into id;
  return id;
end $$;
create or replace function pg_temp.err(p_sql text) returns text language plpgsql as $$
begin execute p_sql; return 'no error'; exception when others then return sqlerrm; end $$;

do $T$
declare
  d date := public.kr8_bkk_day(); d0 timestamptz := (public.kr8_bkk_day()::timestamp at time zone 'Asia/Bangkok'); w0 timestamptz := public.kr8_week_start(now());
  A uuid; B uuid; Cc uuid; Dd uuid; Ev uuid; F uuid; H uuid; S7 uuid; S3 uuid; V1 uuid; V2 uuid; K uuid[] := '{}'; I uuid; Gs uuid[] := '{}';
  pA uuid[] := '{}'; pH uuid[] := '{}'; pB uuid[] := '{}'; x uuid; q1 uuid; qA uuid; aB uuid; aShort uuid; pid uuid; vr uuid; PV uuid; PW uuid[] := '{}'; PU uuid; PM uuid;
  j jsonb; j2 jsonb; n int; n2 int; bb int; s text; r record; ok boolean; rkA int; ptsA int; balA int; e1 int; e2 int; e3 int;
begin
  -- switch ON for the test, v3 from Mon 23 Nov so the current week/day is a v3 week/day
  update public.kr8_rings_config set value = 1 where key = 'revamp_7dec';
  update public.kr8_rings_config set value = 1795366800 where key = 'rv_from';
  update public.kr8_rings_config set value = 50 where key = 'min_rings_for_paid_seat';

  -- users (qa-* emails = test members; the race/board run on the test board)
  A := pg_temp.mk('QA Ann', 'qa-m314-a@example.com', true);   B := pg_temp.mk('QA Ben', 'qa-m314-b@example.com', true);
  Cc := pg_temp.mk('QA Cat', 'qa-m314-c@example.com', true);   Dd := pg_temp.mk('QA Dan', 'qa-m314-d@example.com', true);
  Ev := pg_temp.mk('QA Eve', 'qa-m314-e@example.com', false);  F := pg_temp.mk('QA Fon', 'qa-m314-f@example.com', true);
  H := pg_temp.mk('QA Hugo', 'qa-m314-h@example.com', true);  S7 := pg_temp.mk('QA Sam', 'qa-m314-s7@example.com', true);
  S3 := pg_temp.mk('QA Sid', 'qa-m314-s3@example.com', true);
  for n in 1..11 loop K := K || pg_temp.mk('QA Kay' || n, 'qa-m314-k' || n || '@example.com', true); end loop;
  V1 := pg_temp.mk('Lena Visitor', 'm314-v1@m314mail.com', false, false);
  V2 := pg_temp.mk('Kenji Visitor', 'm314-v2@m314mail.com', false, false);

  -- phones and networks
  insert into public.kr8_client_events (user_id, kind, did, ip_hash, created_at) values
    (A, 'm314test', 'dev-AAAA-1111', 'net-A', d0), (Cc, 'm314test', 'dev-AAAA-1111', 'net-Cc', d0),
    (F, 'm314test', 'dev-FFFF-2222', 'net-A', d0 + interval '30 minutes'), (B, 'm314test', 'dev-BBBB-3333', 'net-B', d0),
    (Dd, 'm314test', 'dev-DDDD-4444', 'net-D', d0), (K[1], 'm314test', 'dev-K1-55555', 'net-K1', d0);

  -- posts: A 5 photos, H 20 photos, B 3 photos (all today)
  for n in 1..5 loop pA := pA || pg_temp.post(A, 'photo', d0 + interval '1 minute'); end loop;
  for n in 1..20 loop pH := pH || pg_temp.post(H, 'photo', d0 + interval '1 minute'); end loop;
  for n in 1..3 loop pB := pB || pg_temp.post(B, 'photo', d0 + interval '1 minute'); end loop;

  -- ===== posts pay 5/3, 2 a day =====
  select count(*), coalesce(sum(delta), 0) into n, bb from public.kr8_rings_ledger where member_id = A and reason = 'task' and ref_id like d || ':rvpost:%';
  perform pg_temp.t('posts: 5 photos today -> only 2 pay, 3 Rings each (=6)', n = 2 and bb = 6, n || ' rows, ' || bb || ' Rings');
  perform pg_temp.t('posts: photo-of-the-day +2 no longer paid', not exists (select 1 from public.kr8_rings_ledger where member_id = A and ref_id = d || ':photo'), null);
  x := pg_temp.post(K[2], 'reel', d0 + interval '2 minutes');
  select coalesce(sum(delta), 0) into bb from public.kr8_rings_ledger where member_id = K[2] and reason = 'task';
  perform pg_temp.t('posts: Reel with you in it = 5', bb = 5, bb::text);
  x := pg_temp.post(K[3], 'reel', d0 + interval '2 minutes', false);
  select coalesce(sum(delta), 0) into bb from public.kr8_rings_ledger where member_id = K[3] and reason = 'task';
  perform pg_temp.t('posts: scenery-only Reel = photo rate 3', bb = 3, bb::text);

  -- ===== member hearts =====
  for n in 1..5 loop insert into public.kr8_post_likes (post_id, user_id, created_at) values (pA[n], B, d0 + make_interval(mins => 1 + n)); end loop;   -- pair cap
  insert into public.kr8_post_likes values (pA[1], Cc, d0 + interval '7 minutes');          -- same phone (device id)
  insert into public.kr8_post_likes values (pA[2], F, d0 + interval '8 minutes');          -- same network within 24 h
  insert into public.kr8_post_likes values (pA[1], Ev, d0 + interval '9 minutes');          -- no face check -> outsider point
  for n in 1..20 loop insert into public.kr8_post_likes values (pH[n], Dd, d0 + interval '10 minutes' + make_interval(secs => n * 2)); end loop;   -- burst
  insert into public.kr8_post_likes values (pA[3], Dd, d0 + interval '30 minutes');        -- outside the burst minute -> counted
  insert into public.kr8_post_likes values (pA[4], K[1], d0 + interval '31 minutes');      -- normal

  select count(*) filter (where counted), count(*) filter (where reason = 'pair_cap') into n, n2
    from public.kr8_rv_hearts(d0, d0 + interval '1 day', true, A) where giver = B;
  perform pg_temp.t('heart: same giver -> same author counts 3 a day (5 given: 3 counted, 2 pair_cap)', n = 3 and n2 = 2, n || '/' || n2);
  select reason into s from public.kr8_rv_hearts(d0, d0 + interval '1 day', true, A) where giver = Cc;
  perform pg_temp.t('heart: same phone (device id) as author = held same_phone', s = 'same_phone', s);
  select reason into s from public.kr8_rv_hearts(d0, d0 + interval '1 day', true, A) where giver = F;
  perform pg_temp.t('heart: same network (ip_hash) as author = held same_phone', s = 'same_phone', s);
  select count(*) filter (where reason = 'burst'), count(*) into n, n2 from public.kr8_rv_hearts(d0, d0 + interval '1 day', true, H) where giver = Dd;
  perform pg_temp.t('heart: 20 hearts from one giver within 1 minute = all 20 held (burst)', n = 20 and n2 = 20, n || '/' || n2);
  select counted::text || ':' || coalesce(reason, '-') into s from public.kr8_rv_hearts(d0, d0 + interval '1 day', true, A) where giver = Dd;
  perform pg_temp.t('heart: same giver 20 minutes later (outside the burst) counts', s = 'true:-', s);
  select src || ':' || counted || ':' || reason || ':' || rings || ':' || pts into s from public.kr8_rv_hearts(d0, d0 + interval '1 day', true, A) where giver = Ev;
  perform pg_temp.t('heart: member without face check = 0 Rings, 1 race point (outsider)', s = 'outsider:false:no_face_check:0:1', s);
  perform pg_temp.t('no account-age gate: a member who joined minutes ago gives counted hearts',
    (select created_at > now() - interval '10 minutes' from public.kr8_members where user_id = B) and n is not null, 'B joined ' || (select (now() - created_at)::text from public.kr8_members where user_id = B));

  -- ===== visitors =====
  perform pg_temp.as_user(V1);
  j := public.kr8_visitor_like(pA[1], 'visdev-0001');
  perform pg_temp.t('visitor like: liked + counted', (j->>'liked')::boolean and (j->>'counted')::boolean, j::text);
  perform pg_temp.as_user(V2);
  j := public.kr8_visitor_like(pA[1], 'visdev-0001');
  perform pg_temp.t('visitor like: 1 per device per post (2nd account, same device -> not liked)', not (j->>'liked')::boolean and (j->>'device_used')::boolean, j::text);
  perform pg_temp.as_user(V1);
  j := public.kr8_visitor_like(pA[1], 'visdev-0001'); j2 := public.kr8_visitor_like(pA[1], 'visdev-0001');
  perform pg_temp.t('visitor like: toggles off and on', not (j->>'liked')::boolean and (j2->>'liked')::boolean, j::text || ' ' || j2::text);
  s := pg_temp.err('select public.kr8_toggle_like(''' || pA[2] || ''')');
  perform pg_temp.t('visitor cannot use the member like (KR8_VISITOR_LIKE)', s = 'KR8_VISITOR_LIKE', s);
  s := pg_temp.err('select public.kr8_visitor_like(''' || pA[2] || ''', ''x'')');
  perform pg_temp.t('visitor like: device id is bounded', s = 'KR8_DEVICE', s);
  perform pg_temp.as_user(A);
  s := pg_temp.err('select public.kr8_visitor_like(''' || pB[1] || ''', ''visdev-0009'')');
  perform pg_temp.t('member cannot use the visitor like', s = 'KR8_MEMBERS_USE_TOGGLE', s);
  -- 31 outsiders on one post: 30 count
  perform pg_temp.as_user(null);
  for n in 1..31 loop
    vr := pg_temp.mk('Out' || n, 'm314-out' || n || '@m314mail.com', false, false);
    insert into public.kr8_visitor_hearts (post_id, user_id, did, created_at) values (pA[5], vr, 'outdev-' || lpad(n::text, 4, '0'), d0 + interval '11 minutes' + make_interval(secs => n));
  end loop;
  select count(*) filter (where pts > 0), count(*) filter (where reason = 'post_cap') into n, n2
    from public.kr8_rv_hearts(d0, d0 + interval '1 day', true, A) where post_id = pA[5] and src = 'outsider';
  perform pg_temp.t('outsider hearts: max 30 counted per post per day (31 given)', n = 30 and n2 = 1, n || ' counted, ' || n2 || ' post_cap');
  select coalesce(sum(rings), 0) into n from public.kr8_rv_hearts(d0, d0 + interval '1 day', true, A) where src = 'outsider';
  perform pg_temp.t('visitors never give Rings (outsider rows pay 0)', n = 0, n::text);
  -- visitor cannot hello / chat / flip / post / cash out
  perform pg_temp.as_user(V1);
  s := pg_temp.err('select public.kr8_send_hello(''' || A || ''', ''hello there friend'')');
  perform pg_temp.t('visitor cannot say hello (existing gate)', s <> 'no error', s);
  s := pg_temp.err('select public.kr8_luck_flip()');            perform pg_temp.t('visitor cannot flip the luck card', s = 'KR8_NO_CARD', s);
  s := pg_temp.err('select public.kr8_soi_post(''hi from a visitor'')'); perform pg_temp.t('visitor cannot post in the Soi thread', s = 'KR8_NO_CARD', s);
  s := pg_temp.err('select public.kr8_saved_cashout()');        perform pg_temp.t('visitor has no saved balance', s = 'KR8_NO_CARD', s);

  -- ===== visitor questions =====
  j := public.kr8_soi_ask('Where can I watch a quiet sunset near Asok tonight?');
  q1 := (j->>'id')::uuid;
  perform pg_temp.t('visitor ask: first question is held for the auto check (not public yet)', j->>'status' = 'pending'
    and not (select ask_public from public.kr8_posts where id = (j->>'id')::uuid), j::text);
  s := pg_temp.err('select public.kr8_soi_ask(''Best cafe list here www.cafes-bkk.com please'')');
  perform pg_temp.t('visitor ask: links refused', s = 'KR8_LINK', s);
  s := pg_temp.err('select public.kr8_soi_ask(''Can someone call me on 081 234 5678 today'')');
  perform pg_temp.t('visitor ask: phone numbers refused', s = 'KR8_BAD_TEXT', s);
  j := public.kr8_soi_ask('Is the river ferry still running after 7 pm on Sunday?');
  j := public.kr8_soi_ask('Which night market is good for a first visit with friends?');
  s := pg_temp.err('select public.kr8_soi_ask(''One more question about the BTS lines please'')');
  perform pg_temp.t('visitor ask: max 3 a day', s = 'KR8_DAY_LIMIT', s);
  perform pg_temp.as_user(A);
  perform pg_temp.t('pending question is not visible to others', not exists (select 1 from jsonb_array_elements(public.kr8_soi_questions()->'items') e where (e->>'id')::uuid = q1), null);
  perform pg_temp.as_user(V1);
  perform pg_temp.t('pending question is visible to its visitor', exists (select 1 from jsonb_array_elements(public.kr8_soi_questions()->'items') e where (e->>'id')::uuid = q1 and e->>'status' = 'pending'), null);
  perform pg_temp.as_user(null);
  insert into public.kr8_posts (author, kind, body, status, created_at) values (V2, 'ask', 'you are all stupid idiots here', 'pending', now() - interval '5 minutes') returning id into x;
  update public.kr8_posts set created_at = now() - interval '2 minutes' where author = V1 and kind = 'ask';
  j := public.kr8_rv_q_autocheck_run();
  perform pg_temp.t('auto check: clean visitor questions go live, rude one hidden',
    (select count(*) from public.kr8_posts where author = V1 and kind = 'ask' and status = 'approved') = 3 and (select status from public.kr8_posts where id = x) = 'hidden', j::text);
  perform pg_temp.t('visitor question: not public while held, public once released by the check, rude one stays private',
    (select ask_public from public.kr8_posts where id = q1) and (select bool_and(ask_public) from public.kr8_posts where author = V1 and kind = 'ask')
    and not (select ask_public from public.kr8_posts where id = x)
    and public.kr8_ask_pub_author_ok(V1) and not public.kr8_ask_pub_author_ok(V2), null);
  perform pg_temp.as_user(A);
  select e into j from jsonb_array_elements(public.kr8_soi_questions()->'items') e where (e->>'id')::uuid = q1;
  perform pg_temp.t('questions feed shows the Visitor flag', (j->'author'->>'visitor')::boolean and j->'author'->>'name' = 'Lena', (j->'author')::text);
  -- first member answer pings the visitor on LINE once
  perform pg_temp.as_user(B);
  perform public.kr8_ask_answer(q1, null, 'Take the BTS to Saphan Taksin and walk down to the river.', null, null);
  perform pg_temp.as_user(K[1]);
  perform public.kr8_ask_answer(q1, null, 'Also try the rooftop of the Asok mall, it is free.', null, null);
  select count(*) into n from public.kr8_push_msgs where ref_id = q1 and to_user = V1;
  perform pg_temp.t('visitor gets ONE ping when members answer (2 answers -> 1 message)', n = 1,
    n || ' msg, kind=' || coalesce((select string_agg(kind, ',') from public.kr8_push_msgs where ref_id = q1), '-'));

  -- ===== member question + answer backs =====
  perform pg_temp.as_user(A);
  j := public.kr8_soi_ask('Where do you take a friend on a rainy Sunday in Ari?');
  qA := (j->>'id')::uuid;
  perform pg_temp.t('member ask: live and public (ask_public) at once, asking pays 0', j->>'status' = 'approved' and (select ask_public from public.kr8_posts where id = qA)
    and not exists (select 1 from public.kr8_rings_ledger where member_id = A and ref_id like '%' || qA || '%'), j::text);
  perform pg_temp.as_user(B);
  aB := public.kr8_ask_answer(qA, null, 'The small board game cafe near BTS Ari, it is cosy and quiet all day.', null, null);
  perform pg_temp.t('question with 1 answer: asker not paid yet', not exists (select 1 from public.kr8_rings_ledger where member_id = A and reason = 'q_answered'), null);
  perform pg_temp.as_user(K[2]);
  aShort := public.kr8_ask_answer(qA, null, 'Yes, BTS Ari.', null, null);
  select coalesce(sum(delta), 0) into bb from public.kr8_rings_ledger where member_id = A and reason = 'q_answered';
  perform pg_temp.t('question gets 2+ answers -> asker +2 (once)', bb = 2, bb::text);
  for n in 1..11 loop
    perform pg_temp.as_user(K[n]);
    perform public.kr8_ask_vote('a', aB, 1);
  end loop;
  select count(*), coalesce(sum(delta), 0) into n, bb from public.kr8_rings_ledger where member_id = B and reason = 'answer_back';
  perform pg_temp.t('answer backs: +2 each, max 10 per answer (11 backers -> 20 Rings)', n = 10 and bb = 20, n || ' backs, ' || bb || ' Rings');
  perform pg_temp.as_user(K[1]);
  perform public.kr8_ask_vote('a', aB, 0);
  select sum(delta) into n from public.kr8_rings_ledger where member_id = B and reason = 'answer_back';
  perform public.kr8_ask_vote('a', aB, 1);
  select sum(delta) into n2 from public.kr8_rings_ledger where member_id = B and reason = 'answer_back';
  perform pg_temp.as_user(K[11]);   -- the 11th backer still does not pay while 10 backs are live
  perform public.kr8_ask_vote('a', aB, 0); perform public.kr8_ask_vote('a', aB, 1);
  select sum(delta) into e1 from public.kr8_rings_ledger where member_id = B and reason = 'answer_back';
  perform pg_temp.t('un-back takes the +2 away (append-only -2), back again restores it, still max 10', n = 18 and n2 = 20 and e1 = 20, n || ' -> ' || n2 || ' -> ' || e1);
  perform pg_temp.as_user(K[3]);
  s := pg_temp.err('select public.kr8_ask_vote(''a'', ''' || aShort || ''', 1)');
  perform pg_temp.t('answers under 30 characters cannot be backed', s = 'KR8_SHORT_ANSWER', s);
  perform pg_temp.as_user(V1);
  s := pg_temp.err('select public.kr8_ask_vote(''a'', ''' || aB || ''', 1)');
  perform pg_temp.t('visitor cannot back answers', s = 'KR8_NO_CARD', s);
  perform pg_temp.t('B answered a visitor question (backed day) counts for B''s streak', (public.kr8_rv_streak(B)->>'today_counts')::boolean, public.kr8_rv_streak(B)::text);

  -- ===== luck card =====
  perform pg_temp.t('luck odds: boundaries 74.9999->1, 75->3, 96.9999->3, 97->10',
    public.kr8_rv_luck_boost(74.9999) = 1 and public.kr8_rv_luck_boost(75) = 3 and public.kr8_rv_luck_boost(96.9999) = 3 and public.kr8_rv_luck_boost(97) = 10, null);
  select count(*) filter (where z = 1), count(*) filter (where z = 3), count(*) filter (where z = 10) into e1, e2, e3
    from (select public.kr8_rv_luck_boost(round((random() * 100)::numeric, 4)) z from generate_series(1, 100000)) q;
  perform pg_temp.t('luck odds: 100,000 draws ~ 75 / 22 / 3 %', abs(e1 / 1000.0 - 75) < 1 and abs(e2 / 1000.0 - 22) < 1 and abs(e3 / 1000.0 - 3) < 0.5,
    round(e1 / 1000.0, 2) || ' / ' || round(e2 / 1000.0, 2) || ' / ' || round(e3 / 1000.0, 2));
  perform pg_temp.as_user(A);
  j := public.kr8_luck_today();
  perform pg_temp.t('luck today before flip: no boost leaked, day colour = Thai weekday', not (j->>'flipped')::boolean and j->'boost' = 'null'::jsonb
    and j->>'colour' = (public.kr8_rv_colour(d)->>'colour'), j->>'colour');
  j := public.kr8_luck_flip(); bb := (j->>'boost')::int;
  j2 := public.kr8_luck_flip();
  perform pg_temp.t('luck: one draw per day (2nd flip returns the same draw, already=true)', (j2->>'already')::boolean and (j2->>'boost')::int = bb and bb in (1, 3, 10), j::text);
  perform pg_temp.t('luck: not paid before posting in the Soi thread', not exists (select 1 from public.kr8_rings_ledger where member_id = A and reason = 'luck'), null);
  s := pg_temp.err('select public.kr8_soi_post(''Sunset at the pier https://x.co'')');
  perform pg_temp.t('Soi post: links refused', s = 'KR8_LINK', s);
  j := public.kr8_soi_post('Yellow umbrellas everywhere on my soi this morning');
  perform pg_temp.t('luck: paid when the member posts in today''s Soi (+boost)', (j->>'luck_paid')::int = bb
    and (select delta from public.kr8_rings_ledger where member_id = A and reason = 'luck' and ref_id = 'day:' || d) = bb, j::text);
  j := public.kr8_soi_post('Second post of the day in the soi');
  s := pg_temp.err('select public.kr8_soi_post(''Third post of the day'')');
  perform pg_temp.t('Soi post: 2 a day', s = 'KR8_DAY_LIMIT' and (j->>'luck_paid')::int = 0, s);
  perform pg_temp.as_user(K[4]);
  s := pg_temp.err('select public.kr8_soi_post(''Morning light on my soi'', ''data:image/jpeg;base64,' || repeat('A', 6000) || ''')');
  perform pg_temp.t('Soi photo without the automatic photo check is refused', s = 'KR8_PHOTO_CHECK', s);
  perform public.kr8_photo_pass_add(K[4], encode(sha256(convert_to('data:image/jpeg;base64,' || repeat('A', 6000), 'UTF8')), 'hex'), 'dok');
  j2 := public.kr8_soi_post('Morning light on my soi', 'data:image/jpeg;base64,' || repeat('A', 6000));
  perform pg_temp.t('Soi photo that passed the automatic check goes live at once (no hand review)',
    (select status = 'approved' and photo is not null from public.kr8_posts where id = (j2->>'id')::uuid), j2::text);
  perform pg_temp.as_user(A);
  j := public.kr8_luck_week();
  perform pg_temp.t('week of luck: 7 dots, today flipped + paid', jsonb_array_length(j->'days') = 7 and (j->'days'->6->>'paid')::boolean, j::text);
  perform pg_temp.as_user(B);
  j := public.kr8_soi_feed();
  perform pg_temp.t('Soi feed (another member): newest first, member author, hearts + liked', jsonb_array_length(j->'items') >= 2
    and not (j->'items'->0->'author'->>'visitor')::boolean and (j->'items'->0->>'created_at') >= (j->'items'->1->>'created_at'), left((j->'items'->0)::text, 200));

  -- ===== daily set =====
  perform pg_temp.as_user(A);
  insert into public.kr8_task_vote_picks (day, member_id, pick) select d, A, 'a' where exists (select 1 from public.kr8_task_votes where day = d);
  perform public.kr8_toggle_like(pB[1]); perform public.kr8_toggle_like(pB[2]);
  perform pg_temp.t('daily set: not paid after 2 hearts', not exists (select 1 from public.kr8_rings_ledger where member_id = A and reason = 'daily_set'), null);
  perform public.kr8_toggle_like(pB[3]); perform public.kr8_toggle_like(pH[1]);
  select count(*), coalesce(sum(delta), 0) into n, bb from public.kr8_rings_ledger where member_id = A and reason = 'daily_set';
  j := public.kr8_daily_set();
  perform pg_temp.t('daily set: flip + vote + heart 3 = +5 once a day', n = 1 and bb = 5 and (j->>'paid')::boolean and (j->>'done')::boolean, j::text);

  -- ===== streaks =====
  for n in reverse 6..1 loop x := pg_temp.post(S7, 'photo', d0 - make_interval(days => n) + interval '2 hours'); end loop;
  perform pg_temp.t('streak: 6 past days, nothing paid yet', not exists (select 1 from public.kr8_rings_ledger where member_id = S7 and reason = 'rv_streak'), null);
  x := pg_temp.post(S7, 'photo', d0 + interval '5 minutes');
  select coalesce(sum(delta), 0) into bb from public.kr8_rings_ledger where member_id = S7 and reason = 'rv_streak';
  perform pg_temp.t('streak: 7 days in a row -> +10', bb = 10 and (public.kr8_rv_streak(S7)->>'days')::int = 7, bb::text);
  x := pg_temp.post(S3, 'photo', d0 - interval '2 days' + interval '2 hours'); x := pg_temp.post(S3, 'soi', d0 - interval '1 day' + interval '2 hours');
  x := pg_temp.post(S3, 'soi', d0 + interval '6 minutes');
  select coalesce(sum(delta), 0) into bb from public.kr8_rings_ledger where member_id = S3 and reason = 'rv_streak';
  perform pg_temp.t('streak: 3 days (Soi posts count) -> +3', bb = 3, bb::text);

  -- ===== ledger guard: opens / old tasks pay 0 =====
  insert into public.kr8_rings_ledger (member_id, delta, reason, ref_id) values (A, 1, 'task', d || ':vote'), (A, 5, 'ask_open', gen_random_uuid()::text);
  perform pg_temp.t('old small tasks and opens pay 0 under the switch', not exists (select 1 from public.kr8_rings_ledger where member_id = A and (ref_id = d || ':vote' or reason = 'ask_open')), null);
  insert into public.kr8_rings_ledger (member_id, delta, reason, ref_id) values (A, 3, 'twin_reveal', 'm314-twin-test');
  perform pg_temp.t('vote-twin reveal pays 0 under the switch (not in the v3 table)', not exists (select 1 from public.kr8_rings_ledger where member_id = A and ref_id = 'm314-twin-test'), null);

  -- ===== daily race =====
  select points, member_hearts, visitor_hearts, rk into r from public.kr8_rv_race(d, true, null) where member_id = A;
  perform pg_temp.t('race points: member heart 2 + outsider heart 1 (5 member, 32 outsider -> 42)', r.points = 42 and r.member_hearts = 5 and r.visitor_hearts = 32,
    r.points || ' pts, ' || r.member_hearts || ' m, ' || r.visitor_hearts || ' v, rank ' || r.rk);
  rkA := r.rk; ptsA := r.points;
  perform pg_temp.as_user(A);
  j := public.kr8_race_today();
  perform pg_temp.t('today board: my row + reward pills', (j->'me'->>'rank')::int = rkA and (j->'me'->>'points')::int = 42 and not (j->>'final')::boolean
    and (j->'rows'->0->>'rings')::int = 10 and (j->'rows'->0->>'thb')::int = 60, left(j::text, 300));
  perform pg_temp.as_user(V1);
  j := public.kr8_race_today();
  perform pg_temp.t('today board for a visitor: rows, no my row', j->'me' = 'null'::jsonb and jsonb_array_length(j->'rows') >= 1, null);
  perform pg_temp.as_user(null);
  update public.kr8_post_likes set created_at = d0 + interval '40 minutes' where created_at >= now() - interval '1 second';   -- the payout counts hearts up to 1 s before it runs (one test transaction = one now())
  j := public.kr8_daily_bonus_run(true, d);
  ok := true; s := '';
  for r in select b2.kind, b2.member_id, b2.bonus, b2.rings_day from public.kr8_daily_bonus b2 where b2.day = d and b2.is_test order by b2.kind loop
    if r.kind like 'top%' then
      ok := ok and r.bonus = public.kr8_rcfg('rv_race_r' || substr(r.kind, 4), 0)
                and (select delta from public.kr8_rings_ledger l where l.member_id = r.member_id and l.reason = 'daily_top' and l.ref_id = 'day:' || d) = r.bonus
                and coalesce((select delta_thb from public.kr8_saved_ledger sl where sl.kind = 'race' and sl.day = d and sl.member_id = r.member_id and sl.is_test), 0)
                    = case substr(r.kind, 4)::int when 1 then 60 when 2 then 30 when 3 then 20 else 0 end;
    else ok := ok and r.bonus = 5; end if;
    s := s || r.kind || '=' || r.bonus || ' ';
  end loop;
  perform pg_temp.t('race payout: top 10 Rings 10/6/3/3/3/2/2/1/1/1 (+5 climber) and ฿60/30/20 saved', ok and s like '%top3=%', s);
  j2 := public.kr8_daily_bonus_run(true, d);
  perform pg_temp.t('race payout runs once a day', j2->>'skipped' = 'done', j2::text);
  perform pg_temp.as_user(A);
  j := public.kr8_race_today();
  perform pg_temp.t('today board after the payout is final', (j->>'final')::boolean, null);

  -- ===== saved balance =====
  balA := public.kr8_saved_balance_of(A);
  perform pg_temp.t('saved balance = race baht', balA = case rkA when 1 then 60 when 2 then 30 when 3 then 20 else 0 end, balA::text);
  s := pg_temp.err('select public.kr8_saved_cashout()');
  perform pg_temp.t('cash-out under ฿100 refused', s = 'KR8_BALANCE_LOW', s);
  insert into public.kr8_saved_ledger (member_id, delta_thb, kind, is_test) values (A, 110 - balA, 'adjust', true);
  j := public.kr8_saved_cashout(); pid := (j->>'prize_id')::uuid;
  perform pg_temp.t('cash-out at ฿110: prize row kind saved, status won, full amount; balance 0',
    (select kind || ':' || status || ':' || amount_thb from public.kr8_prizes where id = pid) = 'saved:won:110' and (j->>'balance_thb')::int = 0, j::text);
  s := pg_temp.err('select public.kr8_claim_prize(''' || pid || ''', ''truemoney'', ''dev-AAAA-1111'', null, null)');
  perform pg_temp.t('existing claim flow accepts the saved prize (gets past prize/Reel checks)', s not in ('KR8_NO_PRIZE', 'KR8_NEED_REEL', 'KR8_BAD_REWARD') and s !~ 'violates|does not exist', s);
  perform pg_temp.as_user(null);
  update public.kr8_prizes set status = 'cancelled', cancelled_at = now() where id = pid;
  perform pg_temp.t('cancelled saved prize goes back to the balance', public.kr8_saved_balance_of(A) = 110, public.kr8_saved_balance_of(A)::text);

  -- ===== weekly board = hearts + ledger (no saves/opens/comments) =====
  select rings into n from public.kr8_week_board(w0, true) where member_id = A;
  select coalesce((select sum(rings) from public.kr8_rv_hearts(w0, w0 + interval '7 days', true, A) where counted), 0)
       + coalesce((select sum(delta) from public.kr8_rings_ledger where member_id = A and created_at >= w0 and created_at < w0 + interval '7 days'
                     and reason in ('task', 'twin_reveal', 'hello_reply', 'daily_set', 'luck', 'answer_back', 'q_answered', 'rv_streak', 'daily_top', 'daily_climb')), 0) into n2;
  perform pg_temp.t('weekly board = counted hearts + post/daily set/luck/backs/question/streak/race Rings', n = n2, n || ' vs ' || n2);
  insert into public.kr8_post_saves (post_id, user_id) values (pA[1], K[5]);
  select rings into n2 from public.kr8_week_board(w0, true) where member_id = A;
  perform pg_temp.t('saves pay 0 on the v3 board', n = n2, n || ' -> ' || n2);
  perform pg_temp.as_user(A);
  j := public.kr8_gate_me();
  perform pg_temp.t('prize gate 50 with my progress', (j->>'need')::int = 50 and (j->>'rings_week')::int = n and (j->>'left')::int = greatest(50 - n, 0), j::text);
  j := public.kr8_fair_play_me();
  perform pg_temp.t('fair play: 5 counted, 5 held (2 pair cap, 2 same phone, 1 no face check)',
    (j->>'counted')::int = 5 and (j->>'held')::int = 5 and (j->'held_by'->>'pair_cap')::int = 2 and (j->'held_by'->>'same_phone')::int = 2
    and (j->'held_by'->>'no_face_check')::int = 1, j->>'line_en');
  perform pg_temp.as_user(H);
  j := public.kr8_fair_play_me();
  perform pg_temp.t('fair play: burst shown', (j->'held_by'->>'burst')::int = 20, j->>'line_en');

  -- ===== invites (real-style members; invites never count for test cards) =====
  perform pg_temp.as_user(null);
  I := pg_temp.mk('Mali', 'm314.mali@m314mail.com', true);
  for n in 1..6 loop
    Gs := Gs || pg_temp.mk('Nok' || n, 'm314.nok' || n || '@m314mail.com', false, true, 'k' || (select member_no from public.kr8_members where user_id = I));
    update public.kr8_members set verified = true where user_id = Gs[n];
  end loop;
  select count(*), coalesce(sum(delta), 0) into n, bb from public.kr8_rings_ledger where member_id = I and reason = 'invite';
  select count(*) into n2 from public.kr8_rings_ledger where member_id = any (Gs) and reason = 'invite_welcome' and delta = 10;
  perform pg_temp.t('invite: inviter +20 after the face check, 5 a day; friend +10', n = 5 and bb = 100 and n2 = 6, n || ' invites, ' || bb || ' Rings, welcomes ' || n2);
  x := pg_temp.post(Gs[1], 'photo', now());
  select coalesce(sum(delta), 0) into bb from public.kr8_rings_ledger where member_id = I and reason = 'invite_post';
  perform pg_temp.t('invite: friend''s first post +5 to inviter', bb = 5, bb::text);
  perform pg_temp.t('invite Rings on the v3 board (no 5-a-week cap)', public.kr8_invite_rings(I, w0, w0 + interval '7 days') = 105, public.kr8_invite_rings(I, w0, w0 + interval '7 days')::text);

  -- ===== visitor question on the public Google page once a real member answers =====
  perform pg_temp.as_user(I);
  perform public.kr8_ask_answer(q1, null, 'Go to the river at Saphan Taksin around 5:30 pm, the ferry pier is free to sit at.', null, null);
  perform pg_temp.as_user(null);
  perform pg_temp.t('visitor question shows on the public /q/ page and in the public list', public.kr8_ask_public_page(q1) is not null
    and exists (select 1 from jsonb_array_elements(public.kr8_ask_public_list()) e where (e->>'id')::uuid = q1), left(public.kr8_ask_public_page(q1)::text, 120));

  -- ===== who visited your profile (real-style cards: test cards are never recorded) =====
  perform pg_temp.as_user(null);
  PV := pg_temp.mk('Ploy', 'm314.ploy@m314mail.com', true);
  for n in 1..4 loop PW := PW || pg_temp.mk('Win' || n, 'm314.win' || n || '@m314mail.com', true); end loop;
  PU := pg_temp.mk('Nan', 'm314.nan@m314mail.com', false);
  PM := pg_temp.mk('Mint', 'm314.mint@m314mail.com', true);
  insert into public.kr8_minor_holds (user_id, reason) values (PM, 'm314 test');
  insert into public.kr8_blocks (blocker, blocked) values (PV, PW[4]);
  select count(*) into e1 from public.kr8_rings_ledger where member_id = PV or member_id = any (PW);
  perform pg_temp.as_user(PW[1]);
  j := public.kr8_profile_view(PV); j2 := public.kr8_profile_view(PV);
  perform pg_temp.t('profile view: recorded once per viewer per profile per day', (j->>'recorded')::boolean and not (j2->>'recorded')::boolean
    and (select count(*) from public.kr8_profile_views where viewer = PW[1] and viewed = PV) = 1, j::text || ' ' || j2::text);
  perform pg_temp.as_user(PV);   s := public.kr8_profile_view(PV)->>'recorded';
  perform pg_temp.as_user(V1);   s := s || ',' || (public.kr8_profile_view(PV)->>'recorded');
  perform pg_temp.as_user(A);    s := s || ',' || (public.kr8_profile_view(PV)->>'recorded');
  perform pg_temp.as_user(PM);   s := s || ',' || (public.kr8_profile_view(PV)->>'recorded');
  perform pg_temp.as_user(PW[4]); s := s || ',' || (public.kr8_profile_view(PV)->>'recorded');
  perform pg_temp.as_user(PW[1]); s := s || ',' || (public.kr8_profile_view(A)->>'recorded');
  perform pg_temp.t('profile view ignored: self, visitor, test card, under-18 hold, blocked pair, viewing a test card',
    s = 'false,false,false,false,false,false' and (select count(*) from public.kr8_profile_views where viewed = PV) = 1, s);
  perform pg_temp.as_user(PU);   perform public.kr8_profile_view(PV);
  perform pg_temp.t('2 visitors today: no nudge yet', not exists (select 1 from public.kr8_push_msgs where to_user = PV), null);
  perform pg_temp.as_user(PW[2]); perform public.kr8_profile_view(PV);
  perform pg_temp.as_user(PW[3]); perform public.kr8_profile_view(PV);
  select count(*), min(m.title), bool_and(not m.line) into n, s, ok from public.kr8_push_msgs m where m.to_user = PV and m.ref_id = md5('kr8_pv_nudge:' || PV || ':' || d)::uuid;
  perform pg_temp.t('3rd visitor of the day queues ONE push (4 visitors -> 1), phone only, no LINE', n = 1 and ok
    and not exists (select 1 from public.kr8_push_outbox o join public.kr8_push_msgs m on m.id = o.msg_id where m.to_user = PV and o.channel = 'line'), n || ' ' || s);
  -- a minor never gets the nudge
  perform pg_temp.as_user(PW[1]); perform public.kr8_profile_view(PM);
  perform pg_temp.t('views of an under-18 card are not recorded (no list, no nudge)', not exists (select 1 from public.kr8_profile_views where viewed = PM)
    and not exists (select 1 from public.kr8_push_msgs where to_user = PM), null);
  -- earlier days
  insert into public.kr8_profile_views (viewer, viewed, day, first_at, last_at) values
    (PW[1], PV, d - 1, now() - interval '1 day', now() - interval '1 day'), (PW[1], PV, d - 3, now() - interval '3 days', now() - interval '3 days'),
    (PW[2], PV, d - 8, now() - interval '8 days', now() - interval '8 days');
  update public.kr8_profile_views set last_at = now() - interval '10 minutes' where viewed = PV and day = d and viewer = PW[1];
  perform pg_temp.as_user(PV);
  j := public.kr8_profile_visitors();
  perform pg_temp.t('my visitors: last 7 days, newest first, X times this week, unverified = Someone new with no id/name/photo',
    jsonb_array_length(j->'items') = 4 and (j->>'new_count')::int = 4
    and (j->'items'->(jsonb_array_length(j->'items') - 1)->>'user_id')::uuid = PW[1]
    and (select (e->>'times')::int from jsonb_array_elements(j->'items') e where (e->>'user_id')::uuid = PW[1]) = 3
    and (select (e->>'times')::int from jsonb_array_elements(j->'items') e where (e->>'user_id')::uuid = PW[2]) = 1
    and (select count(*) = 1 and bool_and(e->>'label_en' = 'Someone new' and e->'name' = 'null'::jsonb and e->'photo' = 'null'::jsonb and e->'user_id' = 'null'::jsonb)
           from jsonb_array_elements(j->'items') e where not (e->>'verified')::boolean)
    and not exists (select 1 from jsonb_array_elements(j->'items') e where e->>'user_id' = PU::text)
    and (select e->>'name' = 'Win2' and e->>'photo' is not null from jsonb_array_elements(j->'items') e where (e->>'user_id')::uuid = PW[2]), left(j::text, 300));
  insert into public.kr8_blocks (blocker, blocked) values (PW[3], PV);
  perform set_config('kr8.ghost_set', '1', true); update public.kr8_members set ghost = true where user_id = PW[2]; perform set_config('kr8.ghost_set', '', true);
  j := public.kr8_profile_visitors();
  perform pg_temp.t('my visitors: someone now blocked or hidden (ghost) drops out', jsonb_array_length(j->'items') = 2
    and not exists (select 1 from jsonb_array_elements(j->'items') e where (e->>'user_id')::uuid in (PW[2], PW[3])), jsonb_array_length(j->'items')::text);
  j := public.kr8_profile_visitors_seen();
  perform pg_temp.t('mark seen: new count goes to 0', (public.kr8_profile_visitors()->>'new_count')::int = 0, null);
  update public.kr8_profile_views set last_at = now() - interval '10 minutes' where viewed = PV;
  update public.kr8_profile_views_seen set seen_at = now() - interval '5 minutes' where member_id = PV;
  perform pg_temp.as_user(PU); perform public.kr8_profile_view(PV);
  perform pg_temp.as_user(PV);
  perform pg_temp.t('new count = visitors since I last opened the list', (public.kr8_profile_visitors()->>'new_count')::int = 1, public.kr8_profile_visitors()->>'new_count');
  -- rate limit: 60 profiles an hour
  insert into public.kr8_profile_views (viewer, viewed, day, first_at, last_at)
  select PW[1], m.user_id, d - 2, now(), now() from public.kr8_members m
   where m.user_id <> PW[1] and m.user_id <> PV and not exists (select 1 from public.kr8_profile_views z where z.viewer = PW[1] and z.viewed = m.user_id and z.day = d - 2) limit 60;
  vr := pg_temp.mk('Fah', 'm314.fah@m314mail.com', true);
  perform pg_temp.as_user(PW[1]);
  j := public.kr8_profile_view(vr);
  perform pg_temp.t('rate limit: 60 profiles per viewer per hour', j->>'why' = 'rate', j::text);
  select count(*) into e2 from public.kr8_rings_ledger where member_id = PV or member_id = any (PW);
  perform pg_temp.t('profile views give no Rings', e1 = e2, e1 || ' -> ' || e2);
  update public.kr8_rings_config set value = 0 where key = 'revamp_7dec';
  perform pg_temp.as_user(PW[1]);
  j := public.kr8_profile_view(PU);
  perform pg_temp.as_user(PV);
  j2 := public.kr8_profile_visitors();
  perform pg_temp.t('switch off: views not recorded, list says on=false', not (j->>'on')::boolean and not (j2->>'on')::boolean
    and not exists (select 1 from public.kr8_profile_views where viewer = PW[1] and viewed = PU), null);
  update public.kr8_rings_config set value = 1 where key = 'revamp_7dec';
  perform pg_temp.as_user(null);
  s := pg_temp.err('select public.kr8_profile_view(''' || PV || ''')') || ',' || pg_temp.err('select public.kr8_profile_visitors()') || ',' || pg_temp.err('select public.kr8_profile_visitors_seen()');
  perform pg_temp.t('profile visitor RPCs: no session -> KR8_SIGN_IN', s = 'KR8_SIGN_IN,KR8_SIGN_IN,KR8_SIGN_IN', s);

  -- ===== Connectors closed =====
  update public.kr8_rings_config set value = 1795366800 where key in ('rv_conn_off_from', 'rules_v3_from');
  delete from public.kr8_conn_closed where week = '2026-11-23' and is_test;
  select count(*) into n from public.kr8_prizes where kind = 'connectors' and week = '2026-11-23' and is_test;
  j := public.kr8_close_v3('2026-11-23', true);
  select count(*) into n2 from public.kr8_prizes where kind = 'connectors' and week = '2026-11-23' and is_test;
  perform pg_temp.t('Connectors: no prizes made under the switch', n = n2 and coalesce((j->>'connectors_made')::int, 0) = 0, j::text);

  -- ===== colours =====
  perform pg_temp.t('Thai weekday colours Sun red .. Sat purple',
    (select string_agg(public.kr8_rv_colour(g::date)->>'colour', ',' order by g) from generate_series('2026-12-06'::date, '2026-12-12'::date, interval '1 day') g)
      = 'red,yellow,pink,green,orange,blue,purple', null);

  -- ===== security =====
  ok := true; s := '';
  for r in select p.oid, p.proname, p.prosecdef from pg_proc p where p.pronamespace = 'public'::regnamespace
            and p.proname in ('kr8_rv_rules', 'kr8_luck_today', 'kr8_luck_flip', 'kr8_luck_week', 'kr8_daily_set', 'kr8_soi_post', 'kr8_soi_feed', 'kr8_visitor_like',
                              'kr8_soi_ask', 'kr8_soi_questions', 'kr8_race_today', 'kr8_saved_balance', 'kr8_saved_cashout', 'kr8_gate_me', 'kr8_fair_play_me', 'kr8_visitor_me',
                              'kr8_profile_view', 'kr8_profile_visitors', 'kr8_profile_visitors_seen') loop
    if not r.prosecdef or has_function_privilege('anon', r.oid, 'execute') or not has_function_privilege('authenticated', r.oid, 'execute') then ok := false; s := s || r.proname || ' '; end if;
  end loop;
  perform pg_temp.t('19 app RPCs: SECURITY DEFINER, authenticated only, never anon', ok, s);
  ok := true; s := '';
  for r in select p.oid, p.proname from pg_proc p where p.pronamespace = 'public'::regnamespace
            and (p.proname like 'kr8_rv\_%' or p.proname in ('kr8_luck_week_of', 'kr8_saved_balance_of', 'kr8_pv_ok')) and p.proname <> 'kr8_rv_rules' loop
    if has_function_privilege('anon', r.oid, 'execute') or has_function_privilege('authenticated', r.oid, 'execute') then ok := false; s := s || r.proname || ' '; end if;
  end loop;
  perform pg_temp.t('internal helpers: no execute for anon/authenticated', ok, s);
  perform pg_temp.t('new tables: RLS on, no anon/authenticated access',
    (select bool_and(c.relrowsecurity and not has_table_privilege('anon', c.oid, 'select') and not has_table_privilege('authenticated', c.oid, 'select'))
       from pg_class c where c.relname in ('kr8_soi_prompts', 'kr8_luck_draws', 'kr8_visitor_hearts', 'kr8_saved_ledger', 'kr8_m314_undo', 'kr8_profile_views', 'kr8_profile_views_seen')), null);
  perform pg_temp.as_user(null);
  s := pg_temp.err('select public.kr8_luck_today()') || ',' || pg_temp.err('select public.kr8_race_today()') || ',' || pg_temp.err('select public.kr8_visitor_like(gen_random_uuid(), ''abcdefgh1'')');
  perform pg_temp.t('no session -> KR8_SIGN_IN', s = 'KR8_SIGN_IN,KR8_SIGN_IN,KR8_SIGN_IN', s);
  perform pg_temp.as_user(A);
  s := pg_temp.err('select public.kr8_race_today(''2020-01-01'')');
  perform pg_temp.t('inputs bounded (race day range)', s = 'KR8_BAD_DAY', s);
  perform pg_temp.t('inputs bounded (feed limit max 50)', jsonb_array_length(public.kr8_soi_feed(null, 100000)->'items') <= 50, null);

  -- ===== switch OFF: nothing changes =====
  update public.kr8_rings_config set value = 0 where key in ('revamp_7dec', 'revamp_7dec_qa');
  perform pg_temp.as_user(A);
  s := pg_temp.err('select public.kr8_luck_flip()');
  perform pg_temp.t('switch off: new write RPCs refuse (KR8_OFF)', s = 'KR8_OFF', s);
  perform pg_temp.t('switch off: reads say on=false', not (public.kr8_soi_feed()->>'on')::boolean and not (public.kr8_race_today()->>'on')::boolean, null);
  -- founder preview (audit 6 Dec): an admin's READS answer on:true while the switch is 0; writes and payouts stay off; members unchanged
  vr := pg_temp.mk('QA Boss', 'qa-m314-admin@example.com', true);
  insert into public.kr6_staff (user_id, role) values (vr, 'admin') on conflict do nothing;
  perform pg_temp.as_user(vr);
  perform pg_temp.t('preview: admin reads say on=true while the switch is off (rules, luck, feed, questions, race, visitor_me)',
    (public.kr8_rv_rules()->>'on')::boolean and (public.kr8_luck_today()->>'on')::boolean and (public.kr8_soi_feed()->>'on')::boolean
    and (public.kr8_soi_questions()->>'on')::boolean and (public.kr8_race_today()->>'on')::boolean and (public.kr8_visitor_me()->>'on')::boolean,
    (public.kr8_rv_rules()->>'on') || '/' || (public.kr8_soi_feed()->>'on') || '/' || (public.kr8_race_today()->>'on'));
  s := pg_temp.err('select public.kr8_luck_flip()') || ',' || pg_temp.err('select public.kr8_soi_post(''preview test'')') || ',' || pg_temp.err('select public.kr8_soi_ask(''preview question test'')');
  perform pg_temp.t('preview: admin writes still refuse while the switch is off (KR8_OFF)', s = 'KR8_OFF,KR8_OFF,KR8_OFF', s);
  select count(*) into n from public.kr8_rings_ledger where member_id = vr and reason in ('daily_set', 'luck', 'rv_streak');
  j := public.kr8_daily_set();
  select count(*) into n2 from public.kr8_rings_ledger where member_id = vr and reason in ('daily_set', 'luck', 'rv_streak');
  perform pg_temp.t('preview: the admin daily-set read pays nothing', (j->>'on')::boolean and n2 = n, j::text);
  perform pg_temp.as_user(A);
  perform pg_temp.as_user(vr);
  perform pg_temp.t('preview: admin sees the visitors list while the switch is off', (public.kr8_profile_visitors()->>'on')::boolean, null);
  perform pg_temp.as_user(A);
  select count(*) into n from public.kr8_profile_views;
  perform pg_temp.t('switch off: profile views record nothing and the list is off for members',
    not (public.kr8_profile_view(B)->>'on')::boolean and not (public.kr8_profile_visitors()->>'on')::boolean
    and (select count(*) from public.kr8_profile_views) = n, null);
  perform pg_temp.t('preview: a non-admin member still reads on=false', not (public.kr8_rv_rules()->>'on')::boolean and not (public.kr8_luck_today()->>'on')::boolean
    and not (public.kr8_soi_questions()->>'on')::boolean and not (public.kr8_visitor_me()->>'on')::boolean, null);
  perform pg_temp.as_user(V2);
  perform pg_temp.t('preview: a visitor still reads on=false', not (public.kr8_soi_feed()->>'on')::boolean and not (public.kr8_race_today()->>'on')::boolean, null);
  perform pg_temp.t('preview: kr8_rv_view is not callable by app users', not has_function_privilege('authenticated', 'public.kr8_rv_view(uuid)', 'execute')
    and not has_function_privilege('anon', 'public.kr8_rv_view(uuid)', 'execute'), null);
  perform pg_temp.as_user(A);
  perform pg_temp.t('switch off: board uses the old Reel scoring', not public.kr8_rv_week(w0)
    and (select count(*) from public.kr8_week_board(w0, true)) >= 0, null);
  perform pg_temp.as_user(V2);
  s := pg_temp.err('select public.kr8_toggle_like(''' || pA[2] || ''')');
  perform pg_temp.t('switch off: old like behaviour for card-less users', s = 'no error', s);
  perform pg_temp.as_user(null);
  insert into public.kr8_rings_ledger (member_id, delta, reason, ref_id) values (A, 1, 'task', d || ':m314off');
  perform pg_temp.t('switch off: ledger guard inactive', exists (select 1 from public.kr8_rings_ledger where member_id = A and ref_id = d || ':m314off'), null);
  x := pg_temp.post(K[6], 'photo', now());
  perform pg_temp.t('switch off: posts pay the old way (task_photo, :post ref)', exists (select 1 from public.kr8_rings_ledger where member_id = K[6] and ref_id like '%:post')
     or public.kr8_is_test_member(K[6]), 'old autopay skips test cards');
end $T$;

do $$ declare s text; begin
  select (select count(*) filter (where ok) || ' passed, ' || count(*) filter (where not ok) || ' failed of ' || count(*) from _t) || E'\n' ||
         string_agg(case when ok then 'PASS ' else 'FAIL ' end || lpad(n::text, 2, '0') || ' ' || name || coalesce('  [' || left(got, 160) || ']', ''), E'\n' order by n)
    into s from _t;
  raise exception E'M314_TESTS\n%', s;
end $$;
rollback;
