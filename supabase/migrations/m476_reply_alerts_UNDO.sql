-- undo m476 (quick stop without this file: update public.kr8_rings_config set value = 0 where key = 'reply_push_on')
select cron.unschedule('kr8_reply_push');
drop function if exists public.kr8_reply_push_tick(boolean, timestamptz);
drop table if exists public.kr8_reply_pings;
delete from public.kr8_v3_state where key = 'reply_push';
delete from public.kr8_rings_config where key in ('reply_push_on', 'reply_push_day_max');
