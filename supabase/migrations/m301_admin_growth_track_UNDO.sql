-- UNDO m301 (admin Growth tracking). Read-only functions only; nothing else to restore.
begin;
drop function if exists public.kr8_admin_growth_track(text);
drop function if exists public.kr8_gt_head(timestamptz, timestamptz);
drop function if exists public.kr8_gt_active(timestamptz);
drop function if exists public.kr8_gt_first_act();
drop function if exists public.kr8_gt_members();
drop function if exists public.kr8_gt_visits(timestamptz, timestamptz);
drop function if exists public.kr8_gt_host(text, text);
drop function if exists public.kr8_gt_src(text, text);
commit;
