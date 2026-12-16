-- UNDO m420_content_queue: removes the review-gate functions, the table (and its rows) and the kr8-content bucket policy.
-- The bucket itself is emptied only if you uncomment the two lines at the end (Supabase blocks deleting a bucket with files).
drop function if exists public.kr8_content_mark_posted(uuid, text, text, boolean, text);
drop function if exists public.kr8_content_due();
drop function if exists public.kr8_content_put(jsonb, boolean);
drop function if exists public.kr8_admin_content_approve_all(date);
drop function if exists public.kr8_admin_content_decide(uuid, text, text);
drop function if exists public.kr8_admin_content_list(date);
drop policy if exists kr8_content_sel on storage.objects;
drop table if exists public.kr8_content_queue;
-- delete from storage.objects where bucket_id = 'kr8-content';
-- delete from storage.buckets where id = 'kr8-content';
notify pgrst, 'reload schema';
