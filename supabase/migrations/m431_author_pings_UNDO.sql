-- UNDO m431
do $$ begin perform cron.unschedule('kr8_author_ping'); exception when others then null; end $$;
drop function if exists public.kr8_author_ping_run(boolean);
delete from public.kr8_rings_config where key in ('author_ping_on','author_ping_likes','author_ping_gap_max','author_ping_gap_from_h','author_ping_from_h','author_ping_to_h','author_ping_line_spare','author_ping_run_max');
