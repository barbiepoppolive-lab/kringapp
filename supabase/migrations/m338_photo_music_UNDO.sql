-- m338_photo_music_UNDO.sql: drops the 7-argument kr8_create_photo and kr8_post_music, puts kr8_feed_order + kr8_member_photos back from kr8_fn_backups '*_pre_music_10dec',
-- drops kr8_post_music, the music columns and the track table. Music photos already posted stay as plain photos.
begin;
drop function if exists public.kr8_post_music(uuid[]);
drop function if exists public.kr8_create_photo(text, text, text, uuid, text, numeric, text);
do $do$
declare r record;
begin
  for r in select distinct on (name) name, def from public.kr8_fn_backups
            where name in ('kr8_feed_order_pre_music_10dec', 'kr8_member_photos_pre_music_10dec')
            order by name, saved_at asc loop
    execute r.def;
  end loop;
end $do$;
alter table public.kr8_posts drop constraint if exists kr8_posts_music_ck;
alter table public.kr8_posts drop column if exists music_effect;
alter table public.kr8_posts drop column if exists music_start;
alter table public.kr8_posts drop column if exists music_track;
drop table if exists public.kr8_music_tracks;
commit;
