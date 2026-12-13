-- UNDO m401 · back to the midnight close. daily2_close_hour = 24 makes every m401 function behave exactly like m400 (race day = Bangkok day,
-- window 00:00 → 24:00). The settle cron (if GO already ran) moves back to 00:05 Bangkok (17:05 UTC). Safe to run at any time.
update public.kr8_rings_config set value = 24, updated_at = now(), note = coalesce(note, '') || ' · m401 undo: midnight close' where key = 'daily2_close_hour';
select cron.alter_job(jobid, schedule := '5 17 * * *') from cron.job where jobname = 'kr8_daily2_settle';
select key, value from public.kr8_rings_config where key = 'daily2_close_hour';
