-- UNDO for m402: removes the Lemon8 / Pantip posting queue. Rows are copied to a backup table first (nothing is lost).
create table if not exists public.kr8_social_posts_bak_m402 as select * from public.kr8_social_posts;
revoke all on table public.kr8_social_posts_bak_m402 from public, anon, authenticated;
drop function if exists public.kr8_social_post_put(text, date, text, text, text, text, text[], text[]);
drop function if exists public.kr8_admin_social_post_mark(uuid, text, text);
drop function if exists public.kr8_admin_social_posts(text);
drop table if exists public.kr8_social_posts;
-- the bucket is left in place on purpose (its images may be linked from live posts); to remove it later:
-- delete from storage.objects where bucket_id = 'kr8-social-posts'; delete from storage.buckets where id = 'kr8-social-posts';
