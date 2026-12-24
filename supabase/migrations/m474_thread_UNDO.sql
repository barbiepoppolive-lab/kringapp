-- undo m474: Thread goes back to the two older lists (the app copes with either). Parrot replies and tags are dropped with their tables.
select cron.unschedule('kr8_parrot_sweep');
drop trigger if exists zz_kr8_parrots on public.kr8_posts;
do $p$ declare d text; b text := $b$
     and not exists (select 1 from public.kr8_spot_passes s where s.user_id = uid and s.created_at > now() - interval '2 hours' and s.sha = encode(sha256(convert_to(p_photo, 'UTF8')), 'hex')) then$b$;
begin select pg_get_functiondef(oid) into d from pg_proc where proname = 'kr8_soi_post' and pronamespace = 'public'::regnamespace; if position(b in d) > 0 then execute replace(d, b, ' then'); end if; end $p$;
drop function if exists public.kr8_thread_feed(timestamptz, int), public.kr8_thread_photo(uuid), public.kr8_thread_tag(uuid, text), public.kr8_thread_item(public.kr8_posts, uuid, text, int), public.kr8_thread_author(uuid, uuid, text), public.kr8_thread_ok(uuid, public.kr8_posts),
  public.kr8_parrot_on_save(), public.kr8_parrot_sweep(), public.kr8_parrot_call(jsonb), public.kr8_parrot_soft(text);
drop table if exists public.kr8_parrot_replies, public.kr8_thread_tags, public.kr8_spot_passes;
delete from public.kr8_rings_config where key = 'parrots_on'; delete from public.kr8_translate_config where key = 'parrots_daily_total';
