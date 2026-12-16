-- go_extra.sql · LAST step of the 7 Dec go-live (after revamp_go.sql and help_answers_v3.sql). One transaction.
-- 1. checks that every switch m315–m319 needs is on (they are inserted ON by their migrations, except the visitor heart)
-- 2. turns on the visitor heart Ring (m315: a heart from a signed-in visitor that passes the shield pays +1 Ring)
-- 3. shows what is live. Undo: go_extra_UNDO.sql (visitor heart Ring off; nothing else changes).
begin;
do $$ declare k text; begin
  if public.kr8_rcfg('revamp_7dec', 0) <> 1 then raise exception 'go_extra: run revamp_go.sql first (revamp_7dec is 0)'; end if;
  foreach k in array array['rv4_on', 'rv5_on', 'rv_payout_on', 'rv_visitor_push_on'] loop
    if not exists (select 1 from public.kr8_rings_config where key = k) then raise exception 'go_extra: % missing (apply m315-m319 first)', k; end if;
  end loop;
  foreach k in array array['rv_visitor_heart_from', 'rv4_from', 'rv5_from'] loop
    if (select value from public.kr8_rings_config where key = k) <> 1796576400 then raise exception 'go_extra: % is not Mon 7 Dec 00:00 Bangkok', k; end if;
  end loop;
  if to_regproc('public.kr8_saved_payout_run') is null or not exists (select 1 from cron.job where jobname = 'kr8_saved_payout' and active) then
    raise exception 'go_extra: m319 Sunday payout job missing'; end if;
end $$;
update public.kr8_rings_config set value = 1 where key in ('rv4_on', 'rv5_on', 'rv_payout_on', 'rv_visitor_push_on') and value <> 1;
update public.kr8_rings_config set value = 1, note = note || ' · ON ' || to_char(now() at time zone 'Asia/Kolkata', 'DD Mon HH24:MI') || ' IST'
 where key = 'rv_visitor_heart' and value <> 1;
select key, value from public.kr8_rings_config
 where key in ('revamp_7dec', 'min_rings_for_paid_seat', 'rv_visitor_heart', 'rv_visitor_push_on', 'rv4_on', 'rv5_on', 'rv_payout_on', 'rv_cashout_min', 'rv_cashout_step')
union all select 'cron:' || jobname, case when active then 1 else 0 end from cron.job
 where jobname in ('kr8_saved_payout', 'kr8_rv_q_autocheck', 'kr8_m314_gate50', 'kr8_visitor_heart_push', 'kr8_close_v3')
order by 1;
commit;
