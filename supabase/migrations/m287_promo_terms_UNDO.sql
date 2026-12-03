-- UNDO m287: views, admin functions and the log rule back to 3 Dec. Members' promo_ok values are left as they are
-- (any "Exclude from promo" flips support made stay recorded in kr8_terms_log).
begin;
drop function if exists public.kr8_admin_set_no_promo(uuid, boolean);
drop function if exists public.kr8_admin_no_promo_members();
drop view if exists public.kr8_no_promo_members;
create or replace view public.kr8_promo_ok_members as
 select m.member_no, left(split_part(btrim(m.first_name), ' ', 1), 24) as first_name, m.area, m.ig_handle, m.tiktok_handle,
        m.promo_ok_at as promo_on_since, m.terms_version, m.terms_accepted_at,
        (select count(*) from public.kr8_posts p where p.author = m.user_id and p.status = 'approved' and not p.hidden) as approved_posts,
        m.user_id
   from public.kr8_members m
  where m.promo_ok is true and m.terms_version >= public.kr8_promo_terms_min() and not coalesce(m.ghost, false) and not public.kr8_is_team(m.user_id) and not public.kr8_is_test_member(m.user_id);
update public.kr8_terms_log set source = 'settings' where source = 'admin';
alter table public.kr8_terms_log drop constraint kr8_terms_log_source_check;
alter table public.kr8_terms_log add constraint kr8_terms_log_source_check check (source = any (array['signup', 'update', 'settings']));
commit;
