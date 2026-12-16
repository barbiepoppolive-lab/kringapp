-- m287 (founder 3 Dec): the in-app "Kring may feature my posts in promotion" switch is removed; promotion use lives in the Terms (§4).
-- Members who turned the old switch OFF stay out (their stored kr8_members.promo_ok = false is kept and is the "no promo" flag).
-- Everyone else is covered by the Terms. Support can flip "Exclude from promo" per member in the admin when someone asks in Help.
-- Nothing is deleted: kr8_set_promo / kr8_promo_get stay for old app versions still open on phones.
begin;

-- admin changes are logged like member changes
alter table public.kr8_terms_log drop constraint kr8_terms_log_source_check;
alter table public.kr8_terms_log add constraint kr8_terms_log_source_check check (source = any (array['signup', 'update', 'settings', 'admin']));

-- who the Reel team may feature: real members who are not excluded (same columns as before)
create or replace view public.kr8_promo_ok_members as
 select m.member_no, left(split_part(btrim(m.first_name), ' ', 1), 24) as first_name, m.area, m.ig_handle, m.tiktok_handle,
        m.promo_ok_at as promo_on_since, m.terms_version, m.terms_accepted_at,
        (select count(*) from public.kr8_posts p where p.author = m.user_id and p.status = 'approved' and not p.hidden) as approved_posts,
        m.user_id
   from public.kr8_members m
  where m.promo_ok is not false and not coalesce(m.ghost, false) and not public.kr8_is_team(m.user_id) and not public.kr8_is_test_member(m.user_id);

-- the "no promo" list: never use anything of theirs in promotion
create or replace view public.kr8_no_promo_members as
 select m.member_no, left(split_part(btrim(m.first_name), ' ', 1), 24) as first_name, true as no_promo, m.promo_ok_at as excluded_since, m.user_id
   from public.kr8_members m
  where m.promo_ok is false;
revoke all on public.kr8_no_promo_members from public, anon, authenticated;

create or replace function public.kr8_admin_no_promo_members()
 returns jsonb language plpgsql stable security definer set search_path to 'public', 'pg_temp'
as $function$
declare r jsonb;
begin
  if auth.uid() is null then raise exception 'unauthenticated'; end if;
  if not public.kr8_is_admin() then raise exception 'KR8_FORBIDDEN'; end if;
  select coalesce(jsonb_agg(to_jsonb(v) order by v.member_no), '[]'::jsonb) into r from public.kr8_no_promo_members v;
  return r;
end $function$;
revoke execute on function public.kr8_admin_no_promo_members() from public, anon;
grant execute on function public.kr8_admin_no_promo_members() to authenticated;

-- support's switch: p_no = true -> excluded from promotion, false -> covered by the Terms again
create or replace function public.kr8_admin_set_no_promo(p_user uuid, p_no boolean)
 returns jsonb language plpgsql security definer set search_path to 'public', 'pg_temp'
as $function$
declare v text; no_ boolean := coalesce(p_no, true);
begin
  if auth.uid() is null then raise exception 'unauthenticated'; end if;
  if not public.kr8_is_admin() then raise exception 'KR8_FORBIDDEN'; end if;
  select m.terms_version into v from public.kr8_members m where m.user_id = p_user for update;
  if not found then raise exception 'KR8_NO_MEMBER'; end if;
  update public.kr8_members set promo_ok = not no_, promo_ok_at = now() where user_id = p_user;
  insert into public.kr8_terms_log (user_id, terms_version, kind, promo, source)
    values (p_user, coalesce(v, 'none'), case when no_ then 'promo_off' else 'promo_on' end, not no_, 'admin');
  return jsonb_build_object('user_id', p_user, 'no_promo', no_);
end $function$;
revoke execute on function public.kr8_admin_set_no_promo(uuid, boolean) from public, anon;
grant execute on function public.kr8_admin_set_no_promo(uuid, boolean) to authenticated;

commit;
