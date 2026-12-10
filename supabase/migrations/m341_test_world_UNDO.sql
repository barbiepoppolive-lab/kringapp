-- UNDO m341 Kring Test world (10 Dec). Nothing real is touched by any of this.
-- 1) the one changed function back to how it was
do $$ declare d text; begin
  select def into d from public.kr8_fn_backups where name = 'kr8_test_hidden_pre_testworld_10dec';
  if d is not null then execute d; end if;
end $$;
-- 2) hide every test-world card (ghost), so nothing of it shows anywhere even after the walls come down
select set_config('kr8.ghost_set', '1', true);
update public.kr8_members set ghost = true, here_until = null where user_id in (select user_id from public.kr8_test_world);
-- 3) the triggers (the guard on 18 tables, member, post, reply triggers)
do $$ declare t text; begin
  foreach t in array array['kr8_post_likes','kr8_post_saves','kr8_reel_comments','kr8_follows','kr8_threads','kr8_messages','kr8_ask_answers',
    'kr8_ask_votes','kr8_ask_reactions','kr8_profile_views','kr8_post_views','kr8_besties','kr8_duo_streaks','kr8_task_reason_ups','kr8_ask_local',
    'kr8_push_subs','kr8_roast_comments','kr8_task_vote_reasons'] loop
    if to_regclass('public.' || t) is not null then execute format('drop trigger if exists kr8_tw_guard on public.%I', t); end if;
  end loop;
end $$;
drop trigger if exists kr8_ab_tw_member on public.kr8_members;
drop trigger if exists kr8_tw_member_after on public.kr8_members;
drop trigger if exists zz_kr8_tw_post on public.kr8_posts;
drop trigger if exists zz_kr8_tw_post_likes on public.kr8_posts;
drop trigger if exists zz_kr8_tw_reply on public.kr8_messages;
-- 4) the functions (the tables kr8_test_world / kr8_test_world_tpl and the ghosted accounts can stay; they are inert)
drop function if exists public.kr8_test_reset(boolean), public.kr8_admin_test_signin(), public.kr8_test_me(), public.kr8_tw_new_gen(boolean),
  public.kr8_tw_pw(), public.kr8_tw_user(text), public.kr8_tw_reply_trg(), public.kr8_tw_post_likes_trg(), public.kr8_tw_post_trg(),
  public.kr8_tw_member_after_trg(), public.kr8_tw_member_trg(), public.kr8_tw_guard_trg(), public.kr8_tw_cross(uuid, uuid);
-- kr8_in_test_world is still used by nothing after step 1; drop it last
drop function if exists public.kr8_in_test_world(uuid);
