-- m317 UNDO (the spike rows in kr8_reach_spikes stay as history): no new outside Rings; Daily set / photo / race points back to their old values. Rings already paid stay (earned under the
-- published rules); kr8_reach_views, kr8_vid_users and link_visits.net_range stay as history (harmless).
begin;
update public.kr8_rings_config set value = 0 where key = 'rv4_on';
update public.kr8_rings_config c set value = u.value from public.kr8_m317_undo u where c.key = u.key;
do $$ begin perform cron.unschedule('kr8_rv4_reach_top'); exception when others then null; end $$;
drop trigger if exists kr8_rv4_reach on public.link_visits;
drop trigger if exists kr8_rv4_friends3 on public.kr8_rings_ledger;
drop function if exists public.kr8_rv4_reach_trg();
drop function if exists public.kr8_rv4_friends3_trg();
drop function if exists public.kr8_rv4_reach_top_run(date);
drop function if exists public.kr8_rv4_reach_top(date);
drop function if exists public.kr8_reach_today();
drop function if exists public.kr8_admin_reach_views(int);
drop function if exists public.kr8_vid_me(text);
create or replace function pg_temp.m317u_patch(p_sig text, p_old text, p_new text) returns void language plpgsql as $p$
declare d text := pg_get_functiondef(p_sig::regprocedure);
begin if position(p_old in d) > 0 then execute replace(d, p_old, p_new); end if; end $p$;
select pg_temp.m317u_patch('link_visits_fill()',
  $p$  begin new.net_range := public.kr8_req_net() ->> 'range'; exception when others then new.net_range := null; end;   -- m317
$p$, '');
select pg_temp.m317u_patch('kr8_week_board_at(timestamp with time zone,timestamp with time zone,boolean)',
  $p$, 'reach_quest', 'reach_top', 'friends3')$p$, $p$)$p$);
select pg_temp.m317u_patch('kr8_week_board(timestamp with time zone,boolean)',
  $p$, 'reach_quest', 'reach_top', 'friends3')$p$, $p$)$p$);
select pg_temp.m317u_patch('kr8_visitor_like(uuid,text,integer)',
  $p$
    if why is null and exists (select 1 from public.kr8_reach_views rv join public.kr8_vid_users vu on vu.vid = rv.vid
                               where vu.user_id = uid and rv.member_id = au and rv.day = d and rv.counted) then why := 'viewed_today'; end if;   -- m317$p$, '');
select pg_temp.m317u_patch('kr8_visitor_heart_why(uuid,uuid,text,date,text,text,integer)',
  $p$  -- m317 (founder 6 Dec): no daily cap while rv4_on = 1 unless rv4_outside_day_cap > 0 (then shared with the reach quests)
  if public.kr8_rcfg('rv4_on', 1) <> 1 and paid >= cap then return 'day_cap'; end if;
  if public.kr8_rcfg('rv4_on', 1) = 1 and public.kr8_rcfg('rv4_outside_day_cap', 0) > 0
     and (select coalesce(sum(l.delta), 0) from public.kr8_rings_ledger l where l.member_id = p_author
        and l.reason in ('visitor_heart', 'reach_quest') and l.delta > 0 and l.created_at >= (p_day::timestamp at time zone 'Asia/Bangkok'))
     >= public.kr8_rcfg('rv4_outside_day_cap', 0) then return 'day_cap'; end if;$p$, $p$  if paid >= cap then return 'day_cap'; end if;$p$);
select pg_temp.m317u_patch('kr8_visitor_like(uuid,text,integer)',
  $p$
      perform public.kr8_rv4_spike_check(au, d);   -- m317 spike flag$p$, '');
-- the rules feed: drop the 'reach' block
do $$
declare d text := pg_get_functiondef('kr8_rv_rules()'::regprocedure); i int := position(',
    ''reach'', jsonb_build_object(' in d); j int;
begin
  if i = 0 then return; end if;
  j := position('''friends3'', public.kr8_rcfg(''rv4_friends3_bonus'', 30)))' in d);
  execute left(d, i - 1) || substr(d, j + length('''friends3'', public.kr8_rcfg(''rv4_friends3_bonus'', 30)))') - 1);
end $$;
drop function if exists public.kr8_rv4_pay_outside(uuid, int, text, text);
drop function if exists public.kr8_admin_reach_spikes(int);
drop function if exists public.kr8_rv4_spike_check(uuid, date);
commit;
