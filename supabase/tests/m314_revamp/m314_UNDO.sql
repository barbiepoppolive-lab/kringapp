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
begin;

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

commit;
