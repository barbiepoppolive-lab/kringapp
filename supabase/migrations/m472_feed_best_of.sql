-- =====================================================================================================================
-- m472_feed_best_of.sql                                                                            23 Dec 2026
-- STATUS: APPLIED to the live database 23 Dec 2026 (switch on: feed_best_every = 4).
--
-- WHAT   Every Nth Reel in the Feed is one of the best OLDER Reels the viewer has not watched yet
--        (a person in frame, quality score 70+, any age up to 365 days).
-- WHY    The Feed only looks at the last 30 days (feed_window_days) and halves a Reel's rank every 36 hours.
--        Measured today: 75 approved Reels are already outside the window (48 of them quality 70+), and about
--        210 more fall out by 8 Jan. Good Reels disappear for good. Approved by the founder, with an off switch.
--
-- CHANGES ONLY public.kr8_feed_order_live(text, text). Same signature, same returned columns, still STABLE,
--        SECURITY DEFINER, search_path public, pg_temp. No temp tables. Every existing rule and comment kept.
--        kr8_feed_order / kr8_feed_cache_refresh / kr8_feed_ranked / kr8_feed / kr8_rcfg are NOT changed:
--        the guest cache is filled by calling kr8_feed_order_live, so it picks the change up by itself at its
--        next refresh (guests see a switch-on / switch-off after that refresh; signed-in members at once).
--
-- GUARD  This file refuses to run unless the live function body is still the one that was patched:
--          md5(pg_proc.prosrc) BEFORE = 27e9ac0a6a8c50849f8995b5bda0b336     (computed from live_before/kr8_feed_order_live.sql)
--          md5(pg_proc.prosrc) AFTER  = 9efdf3ff4680f13e44400d8008bdf32d
--
-- CONFIG (public.kr8_rings_config, read through kr8_rcfg(key, default)); this file inserts all four, switch OFF:
--          feed_best_every      0    0 = off. N = a best-of slot at slot 5, 5+N, 5+2N ... (4 -> 5, 9, 13, 17 ...)
--          feed_best_min_q      70   lowest quality score for an older Reel to be admitted / picked
--          feed_best_min_age_d  7    a Reel must be older than this many days to be a best-of pick
--          feed_best_max_age_d  365  how far back older Reels are admitted
--
-- SWITCH ON  (after the founder's go; one line):
--          update public.kr8_rings_config set value = 4 where key = 'feed_best_every';
--        optional, so signed-out visitors get it at once instead of at the next cache refresh:
--          select public.kr8_feed_cache_refresh();
-- SWITCH OFF (one line; behaviour is then exactly the pre-m472 Feed):
--          update public.kr8_rings_config set value = 0 where key = 'feed_best_every';
--        feed_ranked_on = 0 (the existing ranking kill switch) also switches best-of off.
-- UNDO   m472_feed_best_of_UNDO.sql (restores the previous body verbatim, deletes the four keys).
--
-- HOW IT WORKS (all inside kr8_feed_order_live; see DIFF.txt for every changed line)
--  1. Candidates. Today's set (inside feed_window_days) is unchanged. While the switch is on, Reels OLDER than the
--     window (up to feed_best_max_age_d) are also admitted when: kind reel, approved, self_in_frame is not false,
--     quality score >= feed_best_min_q. They pass through every existing filter of the same query (hidden, feed_off,
--     minor hold, blocks, hidden-by-viewer, guest rules, test accounts, 2+ open reports). They are marked "older".
--  2. Older Reels can never land in a normal slot: they sort after every current Reel, are never test-slot
--     candidates, the normal rule skips them while any current Reel is unplaced, and they are left out of the feed
--     average so no current Reel's score moves. They appear through a best-of slot, or after every current Reel.
--  3. Best-of eligible (any candidate, in the window or older): a Reel, not pending, older than feed_best_min_age_d
--     days, quality >= feed_best_min_q, not scenery only, no open report, not flagged duplicate, not watched by this
--     viewer, not the viewer's own Reel. Guests have no watch history; their picks rotate through the jitter.
--  4. Placement: a best-of slot falls due at slot 5, 5+N, 5+2N ... Own pending Reels and a test-slot pick keep
--     priority; if one of them took the slot the best-of pick moves to the next slot. The pick is the unplaced
--     eligible Reel with the highest q x quality-multiplier x demotions x jitter (freshness ignored), not by the
--     author of the slot above, inside the author-per-10 rule. Nothing eligible -> the normal rule fills the slot.
--     why reads: 'best of Kring slot (posted 23 days ago) — quality ...'
--
-- THREE THINGS DONE ON PURPOSE THAT THE BRIEF DID NOT SPELL OUT (say so if you want them out)
--  a. The best-of jitter is a second hash salted with the Bangkok date (same +/- feed_jitter_pct). Reason: the
--     guest cache calls this function with the fixed seed 'cache-slot-N', which has no date in it, so the existing
--     jitter would never rotate guest picks from day to day.
--  b. A viewer's own Reel is never their best-of pick (they have seen it).
--  c. A best-of pick is not a food Reel directly after a food Reel (the test slot has the same rule).
--
-- KNOWN LIMITS (also in the hand-back report)
--  - Slots are positions in kr8_feed_order. kr8_feed_ranked then shows verified authors first, so on the app
--    screen the picks keep their order but not always exactly every 4th place (true of test slots today too).
--    Same cause: older Reels by verified authors left at the tail still come before every Reel by an unverified
--    author, so unverified authors' Reels start that many places later. TESTPLAN check (g) shows the screen order.
--  - Guest picks rotate only as far as +/- feed_jitter_pct (15%) allows; the strongest older Reels stay on top.
--  - With the switch on the Feed list gets longer by the number of admitted older Reels (they sit at the tail).
--  - The order is recomputed on every page request (as today). A best-of pick that was just watched stops being
--    eligible, so the next page is built with a fresh pick in that slot; rows can shift by a place between pages,
--    the same way "already watched" demotion shifts them today.
--  - Candidate query: the date test stays a plain AND (feed_window_days while off, feed_best_max_age_d while on) so
--    it is still checked first and can use an index; the quality lookup only runs for rows outside the window.
--
-- TESTED ON A THROWAWAY LOCAL POSTGRES 16 (stub tables with the same names/columns, random data, two data sets):
--    compiles and runs; md5 guard values match what Postgres stores; switch off = byte-identical rows to the old
--    function over 528 calls (guest + 10 members x 4 seeds x 3 areas x 4 config variants) per data set; switch on:
--    no duplicates, row count = old + admitted, no current score moved, older Reels only in best-of slots or at the
--    tail, picks all eligible, author rules held, forced test-slot and pending collisions move the pick one slot on,
--    ranking kill switch, guest cache refresh, read-only transaction as a non-owner role, undo restores the old
--    definition byte for byte. NOT tested: anything against Kring's real tables, data, column types, RLS, PostgREST
--    or real timings. TESTPLAN.sql is for that.
-- =====================================================================================================================

begin;

-- 1. guard: the live body must be the one this patch was cut from ------------------------------------------------------
do $guard$
declare h text;
begin
  select md5(p.prosrc) into h from pg_catalog.pg_proc p
   where p.oid = to_regprocedure('public.kr8_feed_order_live(text,text)');
  if h is null then
    raise exception 'm472 guard: public.kr8_feed_order_live(text, text) not found';
  elsif h = '9efdf3ff4680f13e44400d8008bdf32d' then
    raise exception 'm472 guard: already applied (live body is the m472 version). Nothing to do.';
  elsif h <> '27e9ac0a6a8c50849f8995b5bda0b336' then
    raise exception 'm472 guard: live kr8_feed_order_live has changed since this patch was cut (md5 %, expected 27e9ac0a6a8c50849f8995b5bda0b336). Re-diff before applying.', h;
  end if;
end $guard$;

-- 2. config rows, switch OFF (stored exactly like every other key: kr8_rings_config(key, value), read by kr8_rcfg) -------
insert into public.kr8_rings_config (key, value)
select v.key, v.value
  from (values ('feed_best_every', 0), ('feed_best_min_q', 70), ('feed_best_min_age_d', 7), ('feed_best_max_age_d', 365)) v(key, value)
 where not exists (select 1 from public.kr8_rings_config c where c.key = v.key);

-- 3. the function ---------------------------------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.kr8_feed_order_live(p_area text DEFAULT NULL::text, p_seed text DEFAULT NULL::text)
 RETURNS TABLE(post_id uuid, pos integer, score numeric, why text)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  uid uuid := auth.uid();
  vkey text := case when auth.uid() is null then null else 'u:' || replace(auth.uid()::text, '-', '') end;
  seed text := coalesce(nullif(p_seed, ''), coalesce(auth.uid()::text, 'guest') || ':' || (now() at time zone 'Asia/Bangkok')::date::text);
  on_ int := public.kr8_rcfg('feed_ranked_on', 1);
  win int := greatest(public.kr8_rcfg('feed_window_days', 30), 1);
  hl numeric := greatest(public.kr8_rcfg('feed_half_life_h', 36), 1);
  alpha numeric := greatest(public.kr8_rcfg('feed_prior_views', 20), 1);
  ex_views int := public.kr8_rcfg('feed_explore_views', 25);
  ex_hours int := public.kr8_rcfg('feed_explore_hours', 72);
  ex_every int := public.kr8_rcfg('feed_explore_every', 4);
  ex_first int := public.kr8_rcfg('feed_first_boost', 0);   -- m430: a member's FIRST Reel gets the test slots first (0 = off)
  w_like numeric := public.kr8_rcfg('like', 1);
  w_save numeric := public.kr8_rcfg('save', 3);
  w_open numeric := public.kr8_rcfg('open', 5);
  mult numeric := public.kr8_rcfg('traveller_mult', 2);
  trav_ver int := public.kr8_rcfg('traveller_mult_needs_verified', 1);
  cap int := public.kr8_rcfg('opens_day_cap', 30);
  boff numeric := public.kr8_rcfg('feed_boardoff_pct', 60) / 100.0;
  rep numeric := public.kr8_rcfg('feed_reported_pct', 50) / 100.0;
  rep_drop int := greatest(public.kr8_rcfg('feed_report_drop', 2), 1);
  dupe numeric := public.kr8_rcfg('feed_dupe_pct', 70) / 100.0;
  v_seen numeric := public.kr8_rcfg('feed_seen_pct', 35) / 100.0;
  areab numeric := public.kr8_rcfg('feed_area_pct', 115) / 100.0;
  jit numeric := public.kr8_rcfg('feed_jitter_pct', 15) / 100.0;
  a_max int := greatest(public.kr8_rcfg('feed_author_per10', 2), 1);
  f_max int := greatest(public.kr8_rcfg('feed_food_per10', 2), 1);
  fq_on int := public.kr8_rcfg('fq_on', 1);
  fq_un numeric := public.kr8_rcfg('fq_unscored_pct', 90) / 100.0;
  scen numeric := public.kr8_rcfg('feed_scenery_pct', 85) / 100.0;   -- m259: Reels marked scenery only rank a little lower
  -- m472 (23 Dec 2026) best of Kring: every Nth slot is one of the best older Reels this viewer has not watched yet. 0 = off = exactly as before.
  bo_every int := case when on_ = 0 then 0 else greatest(public.kr8_rcfg('feed_best_every', 0), 0) end;   -- the ranking kill switch switches this off too
  bo_minq int := public.kr8_rcfg('feed_best_min_q', 70);
  bo_min_age int := greatest(public.kr8_rcfg('feed_best_min_age_d', 7), 0);
  bo_max_age int := greatest(public.kr8_rcfg('feed_best_max_age_d', 365), 1);
  bo_far int := case when bo_every > 0 then greatest(win, bo_max_age) else win end;   -- how far back the candidate query looks: the normal window while best-of is off
  olds boolean[]; bos boolean[]; bvs numeric[]; ages int[]; n_new int := 0; bo_due boolean := false;   -- m472: olds/bos/bvs/ages share the index of ids
  c record;
  ids uuid[]; firsts boolean[]; aus uuid[]; ars text[]; foods boolean[]; exps boolean[]; vws int[]; scs numeric[]; whys text[]; pend boolean[];
  placed boolean[];
  out_ids uuid[] := '{}'; out_aus uuid[] := '{}'; out_ars text[] := '{}'; out_food boolean[] := '{}';
  n int; i int; slot int; pick int; lvl int; best int; prev_au uuid; prev_ar text; prev_food boolean;
  a_cnt int; f_cnt int; lo int; note text;
begin
  -- 1-4 in one read-only query (PostgREST runs stable calls read-only, so no temp tables):
  --   candidates with kr8_feed's filters unchanged + the two guest rules, engagement, reports, flags, the feed average, scores.
  ids := '{}'; firsts := '{}'; aus := '{}'; ars := '{}'; foods := '{}'; exps := '{}'; vws := '{}'; scs := '{}'; whys := '{}'; pend := '{}';
  olds := '{}'; bos := '{}'; bvs := '{}'; ages := '{}';   -- m472
  for c in
    with base as (
      select p.id, p.author, p.area, p.created_at, coalesce(p.views_count, 0) views, coalesce(p.board_off, false) board_off, p.kind pkind, (p.kind = 'reel' and p.self_in_frame is false) scenery,
             (select q.score from public.kr8_reel_quality q where q.post_id = p.id) qscore,
             (p.kind = 'reel' and p.status = 'pending') pending,
             (p.created_at <= now() - make_interval(days => win)) older,   -- m472: outside the normal window; only ever admitted while best-of is on
             (p.kind = 'reel' and p.status = 'approved' and not exists (select 1 from public.kr8_posts q where q.author = p.author and q.kind = 'reel' and q.status = 'approved'
                and not coalesce(q.hidden, false) and (q.created_at, q.id) < (p.created_at, p.id))) first_reel,   -- m430
             (coalesce(p.body, '') || ' ' || coalesce((select string_agg(coalesce(pl.name_en, '') || ' ' || coalesce(pl.name_th, ''), ' ')
                                                      from public.kr8_post_places pp join public.kr8_places pl on pl.id = pp.place_id
                                                      where pp.post_id = p.id), ''))
               ~* '(street ?food|food|foodie|eat|eating|lunch|dinner|breakfast|brunch|dessert|noodle|restaurant|buffet|mookata|bbq|shabu|ramen|sushi|ของกิน|อาหาร|กิน|อร่อย|ขนม|ก๋วยเตี๋ยว|ส้มตำ|บุฟเฟ่ต์|ชาบู|หมูกระทะ|มื้อ)' food,
             -- engagement: the board's weights; traveller 2×; never the author's own, the Kring Team's or a linked duplicate account's
             (select coalesce(sum(case when lm.who = 'traveller' and (lm.verified or trav_ver = 0) then w_like * mult else w_like end), 0)
                from public.kr8_post_likes l join public.kr8_members lm on lm.user_id = l.user_id
               where l.post_id = p.id and l.user_id <> p.author and not public.kr8_is_team(l.user_id) and not public.kr8_linked(l.user_id, p.author))
           + (select coalesce(sum(case when sm.who = 'traveller' and (sm.verified or trav_ver = 0) then w_save * mult else w_save end), 0)
                from public.kr8_post_saves s join public.kr8_members sm on sm.user_id = s.user_id
               where s.post_id = p.id and s.user_id <> p.author and not public.kr8_is_team(s.user_id) and not public.kr8_linked(s.user_id, p.author))
           + w_open * (select coalesce(sum(least(d.n, cap)), 0) from (
                select count(*) n from public.kr8_share_opens o
                 where o.post_id = p.id and o.ok and o.opener is distinct from p.author
                   and (o.opener is null or not public.kr8_linked(o.opener, p.author))
                 group by o.bkk_date) d) e,
             (select count(distinct r.reporter) from public.kr8_reports r where r.post_id = p.id and r.handled_at is null and r.reporter <> p.author)::int reps,
             exists (select 1 from public.kr8_account_links l where (l.a = p.author or l.b = p.author) and l.dismissed_at is null and l.reason in ('face', 'device')) dup,
             (vkey is not null and exists (select 1 from public.kr8_post_views v where v.post_id = p.id and v.viewer_key = vkey)) seen,
             (uid is not null and p.area is not null and p.area <> 'Bangkok' and exists (
               select 1 from public.kr8_posts q where q.area = p.area and q.id <> p.id and q.created_at > now() - interval '60 days'
                 and (exists (select 1 from public.kr8_post_likes l where l.post_id = q.id and l.user_id = uid)
                   or exists (select 1 from public.kr8_post_saves s where s.post_id = q.id and s.user_id = uid)))) liked_area
      from public.kr8_posts p join public.kr8_members m on m.user_id = p.author
      where not p.hidden
        and (p.kind <> 'reel' or p.status = 'approved' or (p.status = 'pending' and p.author = uid))
        and (p.kind = 'reel' or (p.kind = 'photo' and p.music_track is not null))   -- m338: + photos with music · m251 (28 Nov): main Feed = Reels only; photos show on the member's profile (was: p.kind <> 'ask')
        and (p.kind not in ('reel', 'photo') or not coalesce(p.feed_off, false) or p.author = uid)   -- m226: a photo is on the feed only after the founder taps Feed   -- 0147 Hide from feed
        and (p.author = uid or not public.kr8_minor_held(p.author))   -- 0151 possible under 18: out of public feeds
        and p.created_at > now() - make_interval(days => bo_far)   -- m472: bo_far = win while best-of is off (the same test as before), else the best-of look-back
        and (p.created_at > now() - make_interval(days => win)   -- m472: past the normal window only approved Reels with a person in frame ...
          or (bo_every > 0 and p.kind = 'reel' and p.status = 'approved' and p.self_in_frame is not false))
        and (p.created_at > now() - make_interval(days => win)   -- m472: ... and a proven quality score
          or exists (select 1 from public.kr8_reel_quality q where q.post_id = p.id and q.score >= bo_minq))
        and (p_area is null or p.area = p_area)
        and (uid is null or not public.kr8_is_blocked(uid, p.author))
        and (uid is null or not exists (select 1 from public.kr8_post_hidden h where h.user_id = uid and h.post_id = p.id))
        and (uid is not null or not (coalesce(m.ghost, false) or public.kr8_is_team(p.author)))   -- guests: no ghosts, no Kring Team
        and not public.kr8_test_hidden(uid, p.author)   -- m225: test accounts only reach test accounts
    ),
    kept as (select * from base where pending or reps < rep_drop),   -- 2+ open reports from different members: out until handled
    avg as (select least(greatest(coalesce(case when sum(views) > 0 then sum(e) / sum(views) end, 0.1), 0.02), 2) mu from kept where not older),   -- m472: older Reels never move the feed average
    s as (
      select k.*,
             least(greatest(((k.e + alpha * avg.mu) / (k.views + alpha)) / avg.mu, 0.25), 4) q,
             power(0.5, greatest(extract(epoch from now() - k.created_at) / 3600.0, 0) / hl) fr,
             (case when k.board_off then boff else 1 end) * (case when k.reps > 0 then rep else 1 end) * (case when k.dup then dupe else 1 end) * (case when k.scenery then scen else 1 end) dm,
             (case when k.seen then v_seen else 1 end) * (case when k.liked_area then areab else 1 end) ps,
             -- 0151 quality multiplier: score 50 = ×1.0, 100 = ×1.6, 0 = ×0.4; not read yet ×0.9
             (case when fq_on = 0 or k.pkind <> 'reel' then 1 when k.qscore is null then fq_un else 0.4 + k.qscore * 0.012 end) qm,
             1 + jit * (2 * (('x' || substr(md5(seed || ':' || k.id::text), 1, 8))::bit(32)::bigint::numeric / 4294967296.0) - 1) jt,
             1 + jit * (2 * (('x' || substr(md5(seed || ':best:' || (now() at time zone 'Asia/Bangkok')::date::text || ':' || k.id::text), 1, 8))::bit(32)::bigint::numeric / 4294967296.0) - 1) bj   -- m472: best-of jitter, changes every Bangkok day
      from kept k cross join avg)
    select s.*, (s.q * s.fr * s.dm * s.ps * s.jt * s.qm)::numeric sc, (s.q * s.dm * s.qm * s.bj)::numeric bv from s   -- m472: bv = best-of value, freshness ignored
    order by s.pending desc, s.older, case when on_ = 0 then extract(epoch from s.created_at) else s.q * s.fr * s.dm * s.ps * s.jt * s.qm end desc, s.id
  loop
    ids := ids || c.id; firsts := firsts || (ex_first = 1 and c.first_reel); aus := aus || c.author; ars := ars || coalesce(c.area, ''); foods := foods || c.food; pend := pend || c.pending;
    exps := exps || (not c.pending and not c.older and (coalesce(c.qscore, 50) >= 40 or (ex_first = 1 and c.first_reel))   -- m430: no quality floor for a first Reel
                     and c.views < case when ex_first = 1 and c.first_reel then greatest(ex_views, 40) else ex_views end
                     and c.created_at > now() - make_interval(hours => ex_hours));
    vws := vws || c.views; scs := scs || round(c.sc, 4);
    whys := whys || (format('quality %s (pts %s / %s views) × fresh %s (%sh old)', round(c.q, 2), round(c.e, 1), c.views, round(c.fr, 2),
                            round(extract(epoch from now() - c.created_at) / 3600.0))
                     || case when c.board_off then ' · Feed-only ×' || boff else '' end
                     || case when c.reps > 0 then ' · open report ×' || rep else '' end
                     || case when c.dup then ' · duplicate-flag ×' || dupe else '' end
                     || case when c.scenery then ' · scenery only ×' || round(scen, 2) else '' end
                     || case when c.seen then ' · already watched ×' || v_seen else '' end
                     || case when c.liked_area then ' · your area ×' || areab else '' end
                     || case when c.food then ' · food' else '' end
                     || case when ex_first = 1 and c.first_reel then ' · first Reel' else '' end
                     || case when c.qscore is not null then ' · quality ' || c.qscore || '/100 ×' || round(c.qm, 2) when c.pkind = 'reel' then ' · quality not read yet ×' || round(c.qm, 2) else '' end);
    -- m472: best-of bookkeeping, appended in this same pass so every array keeps the index of ids
    olds := olds || coalesce(c.older, false); ages := ages || floor(extract(epoch from now() - c.created_at) / 86400.0)::int; bvs := bvs || coalesce(c.bv, 0);
    bos := bos || coalesce(bo_every > 0 and not c.pending and c.pkind = 'reel' and c.qscore >= bo_minq and not c.scenery and c.reps = 0 and not c.dup and not c.seen
                           and c.author is distinct from uid and c.created_at < now() - make_interval(days => bo_min_age), false);
    if not coalesce(c.older, false) then n_new := n_new + 1; end if;   -- n_new = current (in-window) Reels not placed yet
  end loop;
  n := coalesce(array_length(ids, 1), 0);
  if n = 0 then return; end if;

  if on_ = 0 then   -- kill switch: newest first, no re-order (own pending still first, as before)
    for i in 1..n loop post_id := ids[i]; pos := i; score := scs[i]; why := 'newest first (ranking off)'; return next; end loop;
    return;
  end if;

  -- 5. re-order: test slots for new Reels, author / food / area variety. Level 0 = every rule; each level drops one rule,
  --    so the feed is never shorter than the candidate list.
  placed := array_fill(false, array[n]);
  for slot in 1..n loop
    pick := null; note := null;
    prev_au := case when slot > 1 then out_aus[slot - 1] end;
    prev_ar := case when slot > 1 then out_ars[slot - 1] end;
    prev_food := case when slot > 1 then out_food[slot - 1] else false end;
    lo := greatest(slot - 9, 1);
    if bo_every > 0 and slot >= 5 and (slot - 5) % bo_every = 0 then bo_due := true; end if;   -- m472: a best-of slot is due at 5, 5+N, 5+2N ...
    -- own pending Reels first (they were at the top of kr8_feed too)
    for i in 1..n loop
      if not placed[i] and pend[i] then pick := i; note := 'your Reel waiting for approval'; exit; end if;
    end loop;
    -- test slot: least-viewed untested Reel (ties: the higher score), not by the author just above
    if pick is null and ex_every > 0 and slot >= 3 and (slot - 3) % ex_every = 0 then
      best := null;
      for i in 1..n loop
        if not placed[i] and exps[i] and aus[i] is distinct from prev_au and not (foods[i] and prev_food) and (best is null or (firsts[i] and not firsts[best]) or (firsts[i] = firsts[best] and vws[i] < vws[best])) then best := i; end if;   -- m430: first Reels before other new Reels
      end loop;
      if best is not null then pick := best; note := format(case when firsts[best] then 'test slot for a first Reel (%s views)' else 'test slot for a new Reel (%s views)' end, vws[best]); end if;
    end if;
    -- m472 best-of slot: the unplaced best-of Reel with the highest value ignoring freshness, not by the author just above, not food right after food,
    --   inside the author-per-10 rule. If a pending Reel or a test-slot pick already took this slot, the best-of pick waits for the next slot.
    --   If nothing qualifies the slot falls through to the normal rule below.
    if pick is null and bo_due then
      bo_due := false; best := null;
      for i in 1..n loop
        if not placed[i] and bos[i] and aus[i] is distinct from prev_au and not (foods[i] and prev_food) and (best is null or bvs[i] > bvs[best]) then
          select count(*) into a_cnt from generate_subscripts(out_aus, 1) j where j >= lo and out_aus[j] = aus[i];
          if a_cnt < a_max then best := i; end if;
        end if;
      end loop;
      if best is not null then pick := best; note := format('best of Kring slot (posted %s days ago)', ages[best]); end if;
    end if;
    if pick is null then
      for lvl in 0..3 loop
        for i in 1..n loop
          continue when placed[i];
          continue when olds[i] and n_new > 0;   -- m472: an older Reel only through the best-of slot, or after every current Reel
          if lvl < 3 and aus[i] is not distinct from prev_au then continue; end if;
          if lvl < 2 then
            select count(*) into a_cnt from generate_subscripts(out_aus, 1) j where j >= lo and out_aus[j] = aus[i];
            if a_cnt >= a_max then continue; end if;
            if foods[i] then
              select count(*) into f_cnt from generate_subscripts(out_food, 1) j where j >= lo and out_food[j];
              if f_cnt >= f_max or prev_food then continue; end if;
            end if;
          end if;
          if lvl < 1 and ars[i] <> '' and ars[i] <> 'Bangkok' and ars[i] = prev_ar then continue; end if;
          pick := i;
          note := case lvl when 0 then 'best score' when 1 then 'best score (same area as above: no other choice)'
                           when 2 then 'best score (variety rules relaxed: no other choice)' else 'only Reels left are by the same author' end;
          exit;
        end loop;
        exit when pick is not null;
      end loop;
    end if;
    placed[pick] := true;
    if not olds[pick] then n_new := n_new - 1; end if;   -- m472
    out_ids := out_ids || ids[pick]; out_aus := out_aus || aus[pick]; out_ars := out_ars || ars[pick]; out_food := out_food || foods[pick];
    post_id := ids[pick]; pos := slot; score := scs[pick]; why := note || ' — ' || whys[pick];
    return next;
  end loop;
end $function$
;

-- 4. verify before commit: right body, switch still off -------------------------------------------------------------------
do $verify$
declare h text;
begin
  select md5(p.prosrc) into h from pg_catalog.pg_proc p
   where p.oid = to_regprocedure('public.kr8_feed_order_live(text,text)');
  if h is distinct from '9efdf3ff4680f13e44400d8008bdf32d' then
    raise exception 'm472 verify: function body md5 is %, expected 9efdf3ff4680f13e44400d8008bdf32d. Rolled back.', h;
  end if;
  if public.kr8_rcfg('feed_best_every', 0) <> 0 then
    raise exception 'm472 verify: feed_best_every is % but must be 0 (off) right after this migration. Rolled back.', public.kr8_rcfg('feed_best_every', 0);
  end if;
  if (select count(*) from public.kr8_rings_config c where c.key in ('feed_best_every', 'feed_best_min_q', 'feed_best_min_age_d', 'feed_best_max_age_d')) <> 4 then
    raise exception 'm472 verify: expected exactly 4 feed_best_* rows in kr8_rings_config. Rolled back.';
  end if;
end $verify$;

commit;
