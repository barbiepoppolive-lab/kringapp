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
-- Then run help_answers_v3.sql (the help bot's answers to Rings v3; it refuses to run before this file). Undo: help_answers_v3_UNDO.sql.
-- =====================================================================================================
begin;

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

commit;
