-- m312 UNDO DRY RUN: applies m312, then the UNDO, checks every function is back to its exact 5 Dec text. Ends in an exception: nothing kept.
do $undodry$
declare r record; bad text := ''; res jsonb;
begin
  execute $m312in$-- m312_photos_storage (5 Dec 2026, founder-approved speed fix; apply AFTER the weekly board closes, Mon 7 Dec morning BKK)
-- People and Feed were slow on weak 4G: ~227 member photos are stored inside the data as data: URLs, so one People call was ~2 MB.
-- This moves the PICTURES to Storage (public bucket kr8-avatars, random file names) and makes the RPCs send short links.
--
-- What it does
--   1. bucket kr8-avatars (public read by exact name only; no list/insert/delete policy, so nobody can list or upload; the robot
--      and the one-off script upload with the service role)
--   2. kr8_photo_store: one row per stored photo (kind member|post, id, md5 of the data: URL it was made from, full/card/thumb links)
--   3. kr8_photo_bak_m312: a copy of every data: URL as it is today. NOTHING in kr8_members / kr8_posts is changed or deleted:
--      the data: URLs stay where they are; face checks, gender/quality robots, twin blur and admin keep reading them as before.
--   4. kr8_pic(user, photo, size) / kr8_post_pic(post, photo, size): the link for the CURRENT photo (md5 must match) or, when
--      there is none yet, the old data: URL (so nothing ever shows empty). The viewer's own photo always stays the data: URL
--      (edit card / face check round-trips stay exactly as today). Switch: kr8_settings photo_urls = '0' -> data: URLs everywhere.
--   5. 35 read RPCs send links instead of data (People/peek/find = card, Feed avatars = thumb, profile = card (same size as the original; the People photo is reused, no second download), boards = thumb...).
--      Same output columns and names; pv keys stay md5 of the stored photo, filters still read the stored photo.
--   6. new photos from now on: robot kr8-photo-store (edge function, cron every 10 min, same robot key as kr8-twin-blur) stores
--      photos saved after this migration; the one-off script upload_photos.py does everything older (re-runnable).
-- Undo: m312_photos_storage_UNDO.sql (functions back to their 5 Dec text; tables, bucket and files are kept, nothing deleted).

-- 1. bucket
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('kr8-avatars', 'kr8-avatars', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

-- 2. store
create table if not exists public.kr8_photo_store (
  kind text not null check (kind in ('member', 'post')),
  ref_id uuid not null,
  src_md5 text not null check (src_md5 ~ '^[0-9a-f]{32}$'),
  full_url text not null, card_url text not null, thumb_url text not null,
  w int, h int, full_bytes int, card_bytes int, thumb_bytes int,
  created_at timestamptz not null default now(),
  primary key (kind, ref_id, src_md5),
  constraint kr8_photo_store_urls check (full_url like 'https://pedxoxpammnyfnizljyj.supabase.co/storage/v1/object/public/kr8-avatars/%'
    and card_url like 'https://pedxoxpammnyfnizljyj.supabase.co/storage/v1/object/public/kr8-avatars/%'
    and thumb_url like 'https://pedxoxpammnyfnizljyj.supabase.co/storage/v1/object/public/kr8-avatars/%')
);
alter table public.kr8_photo_store enable row level security;
revoke all on public.kr8_photo_store from public, anon, authenticated;

create table if not exists public.kr8_photo_store_skip (
  kind text not null, ref_id uuid not null, src_md5 text not null, reason text, at timestamptz not null default now(),
  primary key (kind, ref_id, src_md5));
alter table public.kr8_photo_store_skip enable row level security;
revoke all on public.kr8_photo_store_skip from public, anon, authenticated;

-- 3. backup of every data: URL as it is now (the originals also stay in place)
create table if not exists public.kr8_photo_bak_m312 as
  select 'member'::text as kind, m.user_id as ref_id, md5(m.photo) as src_md5, m.photo, now() as copied_at
    from public.kr8_members m where m.photo like 'data:%'
  union all
  select 'post', p.id, md5(p.photo), p.photo, now() from public.kr8_posts p where p.photo like 'data:%';
alter table public.kr8_photo_bak_m312 enable row level security;
revoke all on public.kr8_photo_bak_m312 from public, anon, authenticated;

insert into public.kr8_settings (key, value, updated_at) values
  ('photo_urls', '1', now()),                 -- '0' = every RPC sends the data: URLs again (instant, no deploy)
  ('photo_store_robot', '1', now()),          -- '0' = the robot stops storing new photos
  ('photo_store_since', now()::text, now())   -- the robot only does photos saved after this; older ones are the script's
on conflict (key) do nothing;

-- 4. the link helpers
create or replace function public.kr8_pic(p_user uuid, p_photo text, p_size text default 'thumb')
 returns text language sql stable security definer set search_path to 'public', 'pg_temp'
as $f$
  select case
    when p_photo is null or left(p_photo, 11) <> 'data:image/' or p_user is null then p_photo
    when p_user = auth.uid() then p_photo                                    -- own photo: unchanged (edit card, face check)
    when coalesce((select s.value from public.kr8_settings s where s.key = 'photo_urls'), '1') <> '1' then p_photo
    else coalesce((select case p_size when 'full' then ps.full_url when 'card' then ps.card_url else ps.thumb_url end
                     from public.kr8_photo_store ps
                    where ps.kind = 'member' and ps.ref_id = p_user and ps.src_md5 = md5(p_photo)), p_photo)
  end
$f$;
create or replace function public.kr8_post_pic(p_post uuid, p_photo text, p_size text default 'full')
 returns text language sql stable security definer set search_path to 'public', 'pg_temp'
as $f$
  select case
    when p_photo is null or left(p_photo, 11) <> 'data:image/' or p_post is null then p_photo
    when coalesce((select s.value from public.kr8_settings s where s.key = 'photo_urls'), '1') <> '1' then p_photo
    else coalesce((select case p_size when 'full' then ps.full_url when 'card' then ps.card_url else ps.thumb_url end
                     from public.kr8_photo_store ps
                    where ps.kind = 'post' and ps.ref_id = p_post and ps.src_md5 = md5(p_photo)), p_photo)
  end
$f$;
revoke execute on function public.kr8_pic(uuid, text, text) from public, anon, authenticated;
revoke execute on function public.kr8_post_pic(uuid, text, text) from public, anon, authenticated;

-- 5. robot (kr8-photo-store edge function): photos saved after this migration
create or replace function public.kr8_photo_store_todo(p_limit int default 12)
 returns table(kind text, ref_id uuid, src_md5 text, photo text)
 language sql stable security definer set search_path to 'public', 'pg_temp'
as $f$
  with since as (select coalesce((select s.value::timestamptz from public.kr8_settings s where s.key = 'photo_store_since'), 'infinity'::timestamptz) t)
  select * from (
    (select 'member'::text, m.user_id, md5(m.photo), m.photo
       from public.kr8_members m, since
      where m.photo like 'data:image/%' and length(m.photo) <= 600000 and coalesce(m.updated_at, m.created_at) >= since.t
        and not exists (select 1 from public.kr8_photo_store ps where ps.kind = 'member' and ps.ref_id = m.user_id and ps.src_md5 = md5(m.photo))
        and not exists (select 1 from public.kr8_photo_store_skip k where k.kind = 'member' and k.ref_id = m.user_id and k.src_md5 = md5(m.photo))
      order by m.updated_at desc nulls last limit greatest(1, least(coalesce(p_limit, 12), 30)))
    union all
    (select 'post'::text, p.id, md5(p.photo), p.photo
       from public.kr8_posts p, since
      where p.photo like 'data:image/%' and length(p.photo) <= 600000 and p.created_at >= since.t
        and not exists (select 1 from public.kr8_photo_store ps where ps.kind = 'post' and ps.ref_id = p.id and ps.src_md5 = md5(p.photo))
        and not exists (select 1 from public.kr8_photo_store_skip k where k.kind = 'post' and k.ref_id = p.id and k.src_md5 = md5(p.photo))
      order by p.created_at desc limit greatest(1, least(coalesce(p_limit, 12), 30)))
  ) x limit greatest(1, least(coalesce(p_limit, 12), 30))
$f$;
create or replace function public.kr8_photo_store_put(p_kind text, p_ref uuid, p_md5 text, p_full text, p_card text, p_thumb text,
  p_w int default null, p_h int default null, p_full_b int default null, p_card_b int default null, p_thumb_b int default null)
 returns boolean language plpgsql security definer set search_path to 'public', 'pg_temp'
as $f$
begin
  if p_kind not in ('member', 'post') or p_ref is null or p_md5 !~ '^[0-9a-f]{32}$' then raise exception 'KR8_BAD_INPUT'; end if;
  insert into public.kr8_photo_store (kind, ref_id, src_md5, full_url, card_url, thumb_url, w, h, full_bytes, card_bytes, thumb_bytes)
  values (p_kind, p_ref, p_md5, p_full, p_card, p_thumb, p_w, p_h, p_full_b, p_card_b, p_thumb_b)
  on conflict (kind, ref_id, src_md5) do nothing;
  return found;
end $f$;
create or replace function public.kr8_photo_store_skip_add(p_kind text, p_ref uuid, p_md5 text, p_reason text)
 returns void language sql security definer set search_path to 'public', 'pg_temp'
as $f$
  insert into public.kr8_photo_store_skip (kind, ref_id, src_md5, reason) values (p_kind, p_ref, p_md5, left(p_reason, 300))
  on conflict (kind, ref_id, src_md5) do nothing
$f$;
create or replace function public.kr8_photo_store_kick()
 returns void language plpgsql security definer set search_path to 'public', 'pg_temp'
as $f$
declare k text;
begin
  if coalesce((select s.value from public.kr8_settings s where s.key = 'photo_store_robot'), '1') <> '1' then return; end if;
  if not exists (select 1 from public.kr8_photo_store_todo(1)) then return; end if;
  select decrypted_secret into k from vault.decrypted_secrets where name = 'face_robot_key' limit 1;
  if k is null or length(k) < 32 then return; end if;
  perform net.http_post(
    url := 'https://pedxoxpammnyfnizljyj.supabase.co/functions/v1/kr8-photo-store',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-kring-robot', k),
    body := '{"limit":12}'::jsonb,
    timeout_milliseconds := 60000);
exception when others then null;
end $f$;
revoke execute on function public.kr8_photo_store_todo(int) from public, anon, authenticated;
revoke execute on function public.kr8_photo_store_put(text, uuid, text, text, text, text, int, int, int, int, int) from public, anon, authenticated;
revoke execute on function public.kr8_photo_store_skip_add(text, uuid, text, text) from public, anon, authenticated;
revoke execute on function public.kr8_photo_store_kick() from public, anon, authenticated;
grant execute on function public.kr8_photo_store_todo(int) to service_role;
grant execute on function public.kr8_photo_store_put(text, uuid, text, text, text, text, int, int, int, int, int) to service_role;
grant execute on function public.kr8_photo_store_skip_add(text, uuid, text, text) to service_role;

select cron.schedule('kr8_photo_store', '8-59/10 * * * *', 'select public.kr8_photo_store_kick()')
 where not exists (select 1 from cron.job where jobname = 'kr8_photo_store');

-- 6. the read RPCs send links (generated from the live 5 Dec text; exact replacements, nothing else changed)

do $guard$ declare r record; cur text; begin
  for r in select * from (values
    ('kr8_people', '8f02667139348927c8d6b8a8c82e41d9'),
    ('kr8_people_find', '7a53942e2206c869fb5e9c8d298a051a'),
    ('kr8_people_find2', 'b12f83c2c62dd9b9a888a4129e13fd86'),
    ('kr8_people_peek', '2ceef5ba46beed5cdb7eb855b2c0177b'),
    ('kr8_feed', '73ea79f678ed80bcc4e87cbba330aa27'),
    ('kr8_feed_ranked', 'de387cb2d6ec6c48bcf6d1a82cf75aac'),
    ('kr8_feed_vote_cards', '3272b944ebe8e8c518d16d914c275a48'),
    ('kr8_feed_new_faces', '3a23cc868483d1db64d12d9f56e9ea35'),
    ('kr8_profile', 'ad764b7b8f126ca888e8d7430d681a0a'),
    ('kr8_member_photos', '04b57e0a4ac7593247ee943f910f8134'),
    ('kr8_meet_faces', '25374615b27545631a8fa81bae90a0c4'),
    ('kr8_tot_reveal', '965cb896820e193124d76d92e995c709'),
    ('kr8_tot_hello_target', 'f75f69bc8e1da6df180ce67425ff31dd'),
    ('kr8_board_peek', '456e738a7777af26a0237b432e4a51b2'),
    ('kr8_host_of_week', '645447e69f9615a2e6d959b6b48d249d'),
    ('kr8_ref_card', '7a32ada460e0c3595ead3d910b377029'),
    ('kr8_first_hello_target', '850934ff46ab9f6a4d0a522956671edd'),
    ('kr8_top10', '134dbe0025439699d4c3d52ba8d29329'),
    ('kr8_board_photos', '473628aeea715cf5c802d60f23e40494'),
    ('kr8_daily_top', '48f93304b63bb9e5358efbca2460b640'),
    ('kr8_last_week_top3', '9ed3e018db98e73f63859b34bed9107f'),
    ('kr8_newcomers_board', 'd35f4788b7b96af3812b5fe4b2d26c7f'),
    ('kr8_recent_claims', '531bd6052b4571683bff468637a86e8b'),
    ('kr8_inbox', 'b4038b8a40961f87b87c748d078ea420'),
    ('kr8_reel_people', 'd952911b5ec418ced115472b96b49fda'),
    ('kr8_follow_list', '6c5f3ba46eeabc17ef4d1ad2218cddcb'),
    ('kr8_my_activity', 'a3f2631e5fceb04e91e070be993a9af2'),
    ('kr8_my_blocks', '9074b85da84a3bfd119fdf0026298eef'),
    ('kr8_tag_candidates', '9fad58bd21de273e5ab544354e622ba3'),
    ('kr8_onb_follow_suggest', '323ada64c5ce1911f88fb75845a73dd8'),
    ('kr8_onb_alike', '45925e5a8d600d08462dfceee79b5617'),
    ('kr8_task_vote_who', 'be1e0bc86991a7be4836c46838dcfcb5'),
    ('kr8_treasure_picks', '18a3384a05aa6c2357d0a0b8ee9517b7'),
    ('kr8_bestie_state', '01642d4da1145976e9c91f8fac8519c7'),
    ('kr8_twin_threads', '89550c7d260fc14123d340e249f110a7')) v(fn, h) loop
    select md5(pg_get_functiondef(p.oid)) into cur from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.proname = r.fn and p.prokind = 'f';
    if cur is distinct from r.h then raise exception 'm312: % is not the text this file was built from (changed since 5 Dec?). Nothing applied.', r.fn; end if;
  end loop;
end $guard$;


-- kr8_people
CREATE OR REPLACE FUNCTION public.kr8_people(p_limit integer DEFAULT 60)
 RETURNS TABLE(user_id uuid, first_name text, photo text, langs text[], bio text, area text, who text, here boolean, verified boolean)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select m.user_id, m.first_name, public.kr8_pic(m.user_id, m.photo, 'card'), m.langs, m.bio, m.area, m.who,
         coalesce(m.here_until > now(), false), m.verified
  from public.kr8_members m
  cross join (select auth.uid() is not null and public.kr8_is_admin() as yes) adm          -- 0077
  where auth.uid() is not null
    and (exists (select 1 from public.kr8_members me where me.user_id = auth.uid()) or adm.yes)
    and m.user_id is distinct from auth.uid()
    and not public.kr8_is_blocked(auth.uid(), m.user_id)
    -- m210: an unchecked member is listed (verified = false → no ✓)
    and public.kr8_fake_level(m.user_id) <> 'red'                                          /*fake0124*/
    and (adm.yes or not public.kr8_minor_held(m.user_id))                                  -- 0151
    and (adm.yes or m.photo_check is distinct from 'no_face')                              -- 0162
    and not public.kr8_test_hidden(auth.uid(), m.user_id)   -- m225
    and (adm.yes or not coalesce(m.ghost, false))                                          -- m206: ghosts are not people
  order by public.kr8_people_score(m.user_id) desc, m.updated_at desc                      -- 0151
  limit least(greatest(coalesce(p_limit, 60), 1), 200)
$function$;

-- kr8_people_find
CREATE OR REPLACE FUNCTION public.kr8_people_find(p_show text DEFAULT NULL::text, p_online boolean DEFAULT false, p_more boolean DEFAULT false, p_new boolean DEFAULT false, p_clips boolean DEFAULT false, p_near boolean DEFAULT false, p_lang text DEFAULT NULL::text, p_int text DEFAULT NULL::text, p_q text DEFAULT NULL::text, p_q_ints text[] DEFAULT NULL::text[], p_who text DEFAULT NULL::text, p_have uuid[] DEFAULT NULL::uuid[], p_limit integer DEFAULT 60, p_offset integer DEFAULT 0)
 RETURNS TABLE(user_id uuid, first_name text, photo text, langs text[], bio text, area text, who text, here boolean, verified boolean, interests text[], reels integer, badges text[], last_rank integer, gender text, open_to text[], is_new boolean, active boolean, total integer)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare uid uuid := auth.uid(); adm boolean; myarea text; q text; lim int; off int;
begin
  if uid is null then raise exception 'unauthenticated'; end if;
  adm := public.kr8_is_admin();
  if not adm and not exists (select 1 from public.kr8_members me where me.user_id = uid) then return; end if;
  if p_show is not null and p_show not in ('female', 'male', 'kathoey') then raise exception 'KR8_BAD_FILTER'; end if;
  if p_who is not null and p_who not in ('local', 'traveller') then raise exception 'KR8_BAD_FILTER'; end if;
  lim := least(greatest(coalesce(p_limit, 60), 1), 100);
  off := least(greatest(coalesce(p_offset, 0), 0), 5000);
  q := nullif(lower(btrim(left(coalesce(p_q, ''), 60))), '');
  select lower(btrim(coalesce(me.area, ''))) into myarea from public.kr8_members me where me.user_id = uid;
  return query
  with base as (
    select m.*,
           (select count(*)::int from public.kr8_posts p where p.author = m.user_id and p.kind = 'reel' and not p.hidden and p.status = 'approved') as n_reels
    from public.kr8_members m
    where m.user_id is distinct from uid
      and not public.kr8_is_blocked(uid, m.user_id)
      and public.kr8_fake_level(m.user_id) <> 'red'                                   -- same exclusions as kr8_people
      and not public.kr8_minor_held(m.user_id)   -- m281: admin sees what members see (no under-18-hold cards)
      and m.photo_check is distinct from 'no_face'   -- m281: admin sees what members see (no faceless photos)
      and not public.kr8_test_hidden(uid, m.user_id)
      and not coalesce(m.ghost, false)   -- m281: admin sees what members see (no ghosts)
      and (p_show is null or coalesce((select pg.gender from public.kr8_people_gender pg where pg.user_id = m.user_id), case when m.show_gender then m.gender end) = p_show)   -- m280: search-only gender (own, photo >=95%, or admin pick); never returned
      and (p_who is null or m.who = p_who)
      and (not coalesce(p_online, false) or m.here_until > now() or m.last_active_at > now() - interval '10 minutes')
      and (not coalesce(p_more, false) or 'more' = any(coalesce(m.open_to, '{}')))
      and (not coalesce(p_new, false) or m.created_at > now() - interval '7 days')
      and (not coalesce(p_near, false) or myarea = '' or lower(btrim(coalesce(m.area, ''))) = myarea)
      and (p_lang is null or exists (select 1 from unnest(coalesce(m.langs, '{}')) l where upper(l) = upper(p_lang)))
      and (p_int is null or p_int = any(coalesce(m.interests, '{}')))
      and (q is null or position(q in lower(coalesce(m.first_name, ''))) > 0 or position(q in lower(coalesce(m.bio, ''))) > 0
           or position(q in lower(array_to_string(coalesce(m.langs, '{}'), ' · '))) > 0
           or coalesce(m.interests, '{}') && coalesce(p_q_ints, '{}'))
  ), f as (
    select b.*, count(*) over () as n from base b where not coalesce(p_clips, false) or b.n_reels > 0
  )
  select f.user_id, f.first_name,
         case when f.user_id = any(coalesce(p_have, '{}')) then null else public.kr8_pic(f.user_id, f.photo, 'card') end,
         f.langs, f.bio, f.area, f.who, coalesce(f.here_until > now(), false), f.verified,
         coalesce(f.interests, '{}'), f.n_reels,
         coalesce((select array_agg(b.badge order by b.granted_at) from public.kr8_member_badges b where b.user_id = f.user_id), '{}'),
         (select w.rank from public.kr8_week_results w where w.member_id = f.user_id and not w.is_test and w.rank between 1 and 8
            and w.week = (select max(x.week) from public.kr8_week_results x where not x.is_test) limit 1),
         case when f.show_gender then f.gender end,
         coalesce(f.open_to, '{}'), coalesce(f.created_at > now() - interval '7 days', false),
         coalesce(f.last_active_at > now() - interval '10 minutes', false), f.n::int
  from f
  order by public.kr8_people_score(f.user_id) desc, f.updated_at desc
  limit lim offset off;
end $function$;

-- kr8_people_find2
CREATE OR REPLACE FUNCTION public.kr8_people_find2(p_show text DEFAULT NULL::text, p_online boolean DEFAULT false, p_more boolean DEFAULT false, p_new boolean DEFAULT false, p_clips boolean DEFAULT false, p_near boolean DEFAULT false, p_lang text DEFAULT NULL::text, p_int text DEFAULT NULL::text, p_q text DEFAULT NULL::text, p_q_ints text[] DEFAULT NULL::text[], p_who text DEFAULT NULL::text, p_have uuid[] DEFAULT NULL::uuid[], p_limit integer DEFAULT 60, p_offset integer DEFAULT 0, p_only uuid[] DEFAULT NULL::uuid[], p_ids_only boolean DEFAULT false)
 RETURNS TABLE(user_id uuid, first_name text, photo text, langs text[], bio text, area text, who text, here boolean, verified boolean, interests text[], reels integer, badges text[], last_rank integer, gender text, open_to text[], is_new boolean, active boolean, total integer)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare uid uuid := auth.uid(); adm boolean; myarea text; q text; lim int; off int;
begin
  if uid is null then raise exception 'unauthenticated'; end if;
  adm := public.kr8_is_admin();
  if not adm and not exists (select 1 from public.kr8_members me where me.user_id = uid) then return; end if;
  if p_show is not null and p_show not in ('female', 'male', 'kathoey') then raise exception 'KR8_BAD_FILTER'; end if;
  if p_who is not null and p_who not in ('local', 'traveller') then raise exception 'KR8_BAD_FILTER'; end if;
  lim := case when coalesce(p_ids_only, false) then 2000 else least(greatest(coalesce(p_limit, 60), 1), 100) end;   -- m277: the id list comes whole
  off := least(greatest(coalesce(p_offset, 0), 0), 5000);
  q := nullif(lower(btrim(left(coalesce(p_q, ''), 60))), '');
  select lower(btrim(coalesce(me.area, ''))) into myarea from public.kr8_members me where me.user_id = uid;
  return query
  with base as (
    select m.*,
           (select count(*)::int from public.kr8_posts p where p.author = m.user_id and p.kind = 'reel' and not p.hidden and p.status = 'approved') as n_reels
    from public.kr8_members m
    where m.user_id is distinct from uid
      and (p_only is null or m.user_id = any(p_only))   -- m277: one page of a frozen id list
      and not public.kr8_is_blocked(uid, m.user_id)
      and public.kr8_fake_level(m.user_id) <> 'red'                                   -- same exclusions as kr8_people
      and not public.kr8_minor_held(m.user_id)   -- m281: admin sees what members see (no under-18-hold cards)
      and m.photo_check is distinct from 'no_face'   -- m281: admin sees what members see (no faceless photos)
      and not public.kr8_test_hidden(uid, m.user_id)
      and not coalesce(m.ghost, false)   -- m281: admin sees what members see (no ghosts)
      and (p_show is null or coalesce((select pg.gender from public.kr8_people_gender pg where pg.user_id = m.user_id), case when m.show_gender then m.gender end) = p_show)   -- m280: search-only gender (own, photo >=95%, or admin pick); never returned
      and (p_who is null or m.who = p_who)
      and (not coalesce(p_online, false) or m.here_until > now() or m.last_active_at > now() - interval '10 minutes')
      and (not coalesce(p_more, false) or 'more' = any(coalesce(m.open_to, '{}')))
      and (not coalesce(p_new, false) or m.created_at > now() - interval '7 days')
      and (not coalesce(p_near, false) or myarea = '' or lower(btrim(coalesce(m.area, ''))) = myarea)
      and (p_lang is null or exists (select 1 from unnest(coalesce(m.langs, '{}')) l where upper(l) = upper(p_lang)))
      and (p_int is null or p_int = any(coalesce(m.interests, '{}')))
      and (q is null or position(q in lower(coalesce(m.first_name, ''))) > 0 or position(q in lower(coalesce(m.bio, ''))) > 0
           or position(q in lower(array_to_string(coalesce(m.langs, '{}'), ' · '))) > 0
           or coalesce(m.interests, '{}') && coalesce(p_q_ints, '{}'))
  ), f as (
    select b.*, count(*) over () as n from base b where not coalesce(p_clips, false) or b.n_reels > 0
  )
  select f.user_id, case when coalesce(p_ids_only, false) then null else f.first_name end,
         case when coalesce(p_ids_only, false) or f.user_id = any(coalesce(p_have, '{}')) then null else public.kr8_pic(f.user_id, f.photo, 'card') end,
         f.langs, f.bio, f.area, f.who, coalesce(f.here_until > now(), false), f.verified,
         coalesce(f.interests, '{}'), f.n_reels,
         coalesce((select array_agg(b.badge order by b.granted_at) from public.kr8_member_badges b where b.user_id = f.user_id), '{}'),
         (select w.rank from public.kr8_week_results w where w.member_id = f.user_id and not w.is_test and w.rank between 1 and 8
            and w.week = (select max(x.week) from public.kr8_week_results x where not x.is_test) limit 1),
         case when f.show_gender then f.gender end,
         coalesce(f.open_to, '{}'), coalesce(f.created_at > now() - interval '7 days', false),
         coalesce(f.last_active_at > now() - interval '10 minutes', false), f.n::int
  from f
  order by case when p_only is not null then array_position(p_only, f.user_id) end,   -- m277: keep the frozen order
           coalesce(f.verified, false) desc, public.kr8_aura(f.user_id) desc, (f.photo is null) asc,   -- m282: aura after face-checked (f.who = 'traveller') asc,   -- m276: face-checked first; stable for paging
           public.kr8_people_score(f.user_id) desc, f.updated_at desc, f.user_id
  limit lim offset off;
end $function$;

-- kr8_people_peek
CREATE OR REPLACE FUNCTION public.kr8_people_peek(p_show text DEFAULT NULL::text, p_who text DEFAULT NULL::text, p_lang text DEFAULT NULL::text, p_int text DEFAULT NULL::text, p_limit integer DEFAULT 60, p_offset integer DEFAULT 0, p_new boolean DEFAULT false, p_q text DEFAULT NULL::text, p_q_ints text[] DEFAULT NULL::text[], p_have uuid[] DEFAULT NULL::uuid[])
 RETURNS TABLE(user_id uuid, first_name text, photo text, area text, langs text[], who text, verified boolean, interests text[], gender text, is_new boolean)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare lim int; off int; q text; lng text; itr text; have uuid[]; qi text[];
begin
  if p_show is not null and p_show not in ('female', 'male', 'kathoey') then raise exception 'KR8_BAD_FILTER'; end if;
  if p_who is not null and p_who not in ('local', 'traveller') then raise exception 'KR8_BAD_FILTER'; end if;
  lim := least(greatest(coalesce(p_limit, 60), 1), 60);
  off := least(greatest(coalesce(p_offset, 0), 0), 600);
  q   := nullif(lower(btrim(left(coalesce(p_q, ''), 40))), '');
  lng := nullif(upper(btrim(left(coalesce(p_lang, ''), 8))), '');
  itr := nullif(btrim(left(coalesce(p_int, ''), 40)), '');
  have := (coalesce(p_have, '{}'::uuid[]))[1:400];
  qi := (select coalesce(array_agg(left(x, 40)), '{}') from unnest((coalesce(p_q_ints, '{}'::text[]))[1:20]) x);
  return query
  select m.user_id, m.first_name,
         case when m.user_id = any(have) then null else public.kr8_pic(m.user_id, m.photo, 'card') end,
         m.area, coalesce(m.langs, '{}'), m.who, true,
         (case when itr is not null and itr = any(coalesce(m.interests, '{}'))
               then array[itr] || array_remove(coalesce(m.interests, '{}'), itr) else coalesce(m.interests, '{}') end)[1:3],
         case when m.show_gender then m.gender end,
         coalesce(m.created_at > now() - interval '7 days', false)
    from public.kr8_members m
   where coalesce(m.verified, false)
     and coalesce(m.promo_ok, false)
     and not coalesce(m.ghost, false)
     and m.member_no is distinct from 98
     and m.photo_check is distinct from 'no_face'
     and length(coalesce(m.photo, '')) between 1 and 150000
     and coalesce(btrim(m.first_name), '') <> ''
     and not exists (select 1 from public.kr8_team_accounts t where t.user_id = m.user_id)
     and not exists (select 1 from public.kr8_prize_bans b where b.user_id = m.user_id and b.scope = 'all')
     and not public.kr8_minor_held(m.user_id)
     and not public.kr8_is_test_member(m.user_id)
     and public.kr8_fake_level(m.user_id) <> 'red'
     and (p_show is null or (m.show_gender and m.gender = p_show))
     and (p_who is null or m.who = p_who)
     and (not coalesce(p_new, false) or m.created_at > now() - interval '7 days')
     and (lng is null or exists (select 1 from unnest(coalesce(m.langs, '{}')) l where upper(l) = lng))
     and (itr is null or itr = any(coalesce(m.interests, '{}')))
     and (q is null or position(q in lower(m.first_name)) > 0 or coalesce(m.interests, '{}') && qi)
   order by public.kr8_aura(m.user_id) desc, (m.who = 'traveller') asc, public.kr8_people_score(m.user_id) desc, m.updated_at desc, m.user_id
   limit lim offset off;
end $function$;

-- kr8_feed
CREATE OR REPLACE FUNCTION public.kr8_feed(p_area text DEFAULT NULL::text, p_limit integer DEFAULT 40)
 RETURNS TABLE(id uuid, kind text, area text, body text, photo text, event_id text, here boolean, created_at timestamp with time zone, author_id uuid, author_name text, author_photo text, author_langs text[], author_who text, mine boolean, answers jsonb, video_path text, poster_path text, duration_ms integer, reel_status text, likes integer, liked boolean, saved boolean, views integer, ig_handle text, venue_id text, venue_name text, venue_name_th text, deal_id text, deal_en text, deal_th text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select p.id, p.kind, p.area, p.body, p.photo, p.event_id, coalesce(p.here_until > now(), false), p.created_at,
         case when auth.uid() is null then null else p.author end,
         m.first_name,
         case when auth.uid() is null then null else public.kr8_pic(m.user_id, m.photo, 'thumb') end,
         m.langs, m.who, p.author = auth.uid(),
         coalesce((select jsonb_agg(jsonb_build_object('id', a.id, 'body', a.body, 'name', am.first_name, 'who', am.who,
                                                       'photo', case when auth.uid() is null then null else public.kr8_pic(am.user_id, am.photo, 'thumb') end)
                                    order by a.created_at)
                   from public.kr8_answers a join public.kr8_members am on am.user_id = a.author
                   where a.post_id = p.id and (auth.uid() is null or not public.kr8_is_blocked(auth.uid(), a.author))), '[]'::jsonb),
         p.video_path, p.poster_path, p.duration_ms, case when p.kind = 'reel' then p.status end,
         p.likes_count,
         exists (select 1 from public.kr8_post_likes l where l.post_id = p.id and l.user_id = auth.uid()),
         exists (select 1 from public.kr8_post_saves s where s.post_id = p.id and s.user_id = auth.uid()),
         case when p.author = auth.uid() or adm.yes then p.views_count end,   -- views: creator + team only
         case when public.kr8_face_gate(auth.uid()) then null else m.ig_handle end,   -- m207
         v.id, v.name, v.name_th, t.id, t.deal_en, t.deal_th
  from public.kr8_posts p join public.kr8_members m on m.user_id = p.author
  cross join (select public.kr8_is_admin() as yes) adm
  left join public.kr8_venues v on v.id = p.venue_id and v.status = 'live'
  left join lateral (select t.id, t.deal_en, t.deal_th from public.kr8_treats t
                     where t.venue_id = v.id and t.active and (t.ends_at is null or t.ends_at > now())
                     order by t.created_at desc limit 1) t on true
  where not p.hidden
    and (p.kind <> 'reel' or p.status = 'approved' or (p.status = 'pending' and p.author = auth.uid()))
    and (p.kind not in ('reel', 'photo') or not coalesce(p.feed_off, false) or p.author = auth.uid())   -- m226: a photo is on the feed only after the founder taps Feed   -- 0147 Hide from feed
    and (p.author = auth.uid() or not public.kr8_minor_held(p.author))   -- 0151
    and (p.author = auth.uid() or (not coalesce(m.ghost, false) and not public.kr8_is_test_member(p.author)))   -- 0193: never test / paused cards (signed-out fallback too)
    and p.kind = 'reel'   -- m251 (28 Nov): main Feed = Reels only, photos on profiles. Was: p.kind <> 'ask'  -- 0057: questions live in kr8_ask_feed; without this they would push Reels out of the 40-row feed
    and p.created_at > now() - interval '14 days'
    and (p_area is null or p.area = p_area)
    and (auth.uid() is null or not public.kr8_is_blocked(auth.uid(), p.author))
    and (auth.uid() is null or not exists (select 1 from public.kr8_post_hidden h where h.user_id = auth.uid() and h.post_id = p.id))
  order by p.created_at desc
  limit least(greatest(coalesce(p_limit, 40), 1), 100)
$function$;

-- kr8_feed_ranked
CREATE OR REPLACE FUNCTION public.kr8_feed_ranked(p_area text DEFAULT NULL::text, p_limit integer DEFAULT 40, p_offset integer DEFAULT 0, p_seed text DEFAULT NULL::text)
 RETURNS TABLE(id uuid, kind text, area text, body text, photo text, event_id text, here boolean, created_at timestamp with time zone, author_id uuid, author_name text, author_photo text, author_langs text[], author_who text, mine boolean, answers jsonb, video_path text, poster_path text, duration_ms integer, reel_status text, likes integer, liked boolean, saved boolean, views integer, ig_handle text, venue_id text, venue_name text, venue_name_th text, deal_id text, deal_en text, deal_th text, rank integer)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select p.id, p.kind, p.area, p.body, p.photo, p.event_id, coalesce(p.here_until > now(), false), p.created_at,
         case when auth.uid() is null then null else p.author end,
         m.first_name,
         case when auth.uid() is null then null else public.kr8_pic(m.user_id, m.photo, 'thumb') end,
         m.langs, m.who, p.author = auth.uid(),
         coalesce((select jsonb_agg(jsonb_build_object('id', a.id, 'body', a.body, 'name', am.first_name, 'who', am.who,
                                                       'photo', case when auth.uid() is null then null else public.kr8_pic(am.user_id, am.photo, 'thumb') end)
                                    order by a.created_at)
                   from public.kr8_answers a join public.kr8_members am on am.user_id = a.author
                   where a.post_id = p.id and (auth.uid() is null or not public.kr8_is_blocked(auth.uid(), a.author))), '[]'::jsonb),
         p.video_path, p.poster_path, p.duration_ms, case when p.kind = 'reel' then p.status end,
         p.likes_count,
         exists (select 1 from public.kr8_post_likes l where l.post_id = p.id and l.user_id = auth.uid()),
         exists (select 1 from public.kr8_post_saves s where s.post_id = p.id and s.user_id = auth.uid()),
         case when p.author = auth.uid() or adm.yes then p.views_count end,   -- views: creator + team only
         case when public.kr8_face_gate(auth.uid()) then null else m.ig_handle end,   -- m207
         v.id, v.name, v.name_th, t.id, t.deal_en, t.deal_th,
         o.pos
  from public.kr8_feed_order(p_area, p_seed) o
  join public.kr8_posts p on p.id = o.post_id
  join public.kr8_members m on m.user_id = p.author
  cross join (select public.kr8_is_admin() as yes) adm
  left join public.kr8_venues v on v.id = p.venue_id and v.status = 'live'
  left join lateral (select t.id, t.deal_en, t.deal_th from public.kr8_treats t
                     where t.venue_id = v.id and t.active and (t.ends_at is null or t.ends_at > now())
                     order by t.created_at desc limit 1) t on true
  order by coalesce(m.verified, false) desc, o.pos
  offset greatest(coalesce(p_offset, 0), 0)
  limit least(greatest(coalesce(p_limit, 40), 1), 100)
$function$;

-- kr8_feed_vote_cards
CREATE OR REPLACE FUNCTION public.kr8_feed_vote_cards(p_limit integer DEFAULT 6)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare uid uuid := auth.uid(); n int; out_ jsonb;
begin
  if uid is null then raise exception 'KR8_SIGN_IN'; end if;
  n := least(greatest(coalesce(p_limit, 6), 1), 12);
  select coalesce(jsonb_agg(q.j order by q.created_at desc), '[]'::jsonb) into out_
  from (
    select p.created_at, jsonb_build_object(
             'id', p.id, 'body', p.body, 'details', p.ask_details, 'official', public.kr8_is_team(p.author), 'at', p.created_at,
             'answers', (select count(*) from public.kr8_ask_answers a where a.post_id = p.id and a.parent_id is null and public.kr8_ask_a_ok(uid, a.id)),
             'voters', (select count(distinct v.user_id) from public.kr8_ask_votes v join public.kr8_ask_answers a on a.id = v.target_id
                         where v.target_kind = 'a' and v.value = 1 and a.post_id = p.id and a.parent_id is null),
             'top', (select jsonb_agg(t.j order by t.score desc, t.created_at) from (
                       select a.score, a.created_at, jsonb_build_object('id', a.id, 'body', left(a.body, 180), 'score', a.score,
                                'name', case when public.kr8_is_team(a.author) then 'Kring Team' else am.first_name end,
                                'photo', case when public.kr8_is_team(a.author) then null else public.kr8_pic(am.user_id, nullif(am.photo, ''), 'thumb') end) j
                       from public.kr8_ask_answers a join public.kr8_members am on am.user_id = a.author
                       where a.post_id = p.id and a.parent_id is null and btrim(coalesce(a.body, '')) <> '' and a.author <> uid
                         and public.kr8_ask_a_ok(uid, a.id)
                       order by a.score desc, a.created_at
                       limit 3) t)) j
    from public.kr8_posts p
    where p.kind = 'ask' and public.kr8_ask_q_ok(uid, p.id)
      -- skip what this member already took part in: answered, or voted on the question or any of its answers
      and not exists (select 1 from public.kr8_ask_answers a where a.post_id = p.id and a.author = uid)
      and not exists (select 1 from public.kr8_ask_votes v where v.user_id = uid and v.target_kind = 'q' and v.target_id = p.id)
      and not exists (select 1 from public.kr8_ask_votes v join public.kr8_ask_answers a on a.id = v.target_id
                      where v.user_id = uid and v.target_kind = 'a' and a.post_id = p.id)
      -- a vote needs a real choice: at least 2 answers from other members
      and (select count(*) from public.kr8_ask_answers a where a.post_id = p.id and a.parent_id is null and a.author <> uid
             and btrim(coalesce(a.body, '')) <> '' and public.kr8_ask_a_ok(uid, a.id)) >= 2
    order by p.created_at desc
    limit n
  ) q;
  return out_;
end $function$;

-- kr8_feed_new_faces
CREATE OR REPLACE FUNCTION public.kr8_feed_new_faces(p_hours integer DEFAULT 24)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare uid uuid := auth.uid(); h int; reels jsonb; ans jsonb;
begin
  if uid is null then raise exception 'KR8_SIGN_IN'; end if;
  h := least(greatest(coalesce(p_hours, 24), 1), 168);
  -- first approved Reel of each member; it counts as new for h hours from its approval
  with firsts as (
    select distinct on (p.author) p.id, p.author, p.created_at, coalesce(p.reviewed_at, p.created_at) appr, p.poster_path, p.video_path,
           p.body, p.likes_count, p.feed_off
    from public.kr8_posts p
    where p.kind = 'reel' and p.status = 'approved' and not coalesce(p.hidden, false)
    order by p.author, p.created_at, p.id
  )
  select coalesce(jsonb_agg(x.j order by x.appr desc), '[]'::jsonb) into reels
  from (
    select f.appr, jsonb_build_object('k', 'reel', 'id', f.id, 'author_id', f.author, 'name', m.first_name,
             'photo', public.kr8_pic(m.user_id, nullif(m.photo, ''), 'card'), 'poster_path', f.poster_path, 'video_path', f.video_path, 'body', f.body,
             'likes', coalesce(f.likes_count, 0), 'mine', f.author = uid, 'verified', coalesce(m.verified, false),
             'liked', exists (select 1 from public.kr8_post_likes l where l.post_id = f.id and l.user_id = uid),
             'saved', exists (select 1 from public.kr8_post_saves s where s.post_id = f.id and s.user_id = uid),
             'at', f.appr) j
    from firsts f join public.kr8_members m on m.user_id = f.author
    where f.appr > now() - make_interval(hours => h)
      and not coalesce(f.feed_off, false)
      and not coalesce(m.ghost, false) and not public.kr8_is_team(f.author)
      and not public.kr8_minor_held(f.author) and not public.kr8_test_hidden(uid, f.author)
      and not public.kr8_is_blocked(uid, f.author)
      and not exists (select 1 from public.kr8_post_hidden hh where hh.user_id = uid and hh.post_id = f.id)
      and not exists (select 1 from public.kr8_reports r where r.post_id = f.id and r.handled_at is null)
    order by f.appr desc
    limit 15
  ) x;

  -- first Ask BKK answer of each member (text only; a photo-only answer may still be waiting for its check)
  with firsts as (
    select distinct on (a.author) a.id, a.post_id, a.author, a.body, a.created_at, a.hidden
    from public.kr8_ask_answers a
    order by a.author, a.created_at, a.id
  )
  select coalesce(jsonb_agg(x.j order by x.created_at desc), '[]'::jsonb) into ans
  from (
    select f.created_at, jsonb_build_object('k', 'ans', 'id', f.id, 'post_id', f.post_id, 'author_id', f.author,
             'name', m.first_name, 'photo', public.kr8_pic(m.user_id, nullif(m.photo, ''), 'card'), 'body', left(f.body, 140), 'mine', f.author = uid,
             'verified', coalesce(m.verified, false), 'at', f.created_at) j
    from firsts f join public.kr8_members m on m.user_id = f.author
    where f.created_at > now() - make_interval(hours => h)
      and not f.hidden and btrim(coalesce(f.body, '')) <> ''
      and not coalesce(m.ghost, false) and not public.kr8_is_team(f.author)
      and not public.kr8_minor_held(f.author) and not public.kr8_test_hidden(uid, f.author)
      and public.kr8_ask_a_ok(uid, f.id) and public.kr8_ask_q_ok(uid, f.post_id)
      -- one tile per person: someone who also has a new Reel shows with the Reel
      and not exists (select 1 from jsonb_array_elements(reels) r where (r->>'author_id')::uuid = f.author)
    order by f.created_at desc
    limit 6
  ) x;

  return jsonb_build_object('hours', h, 'items', reels || ans);
end $function$;

-- kr8_profile
CREATE OR REPLACE FUNCTION public.kr8_profile(p_user uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare uid uuid := auth.uid(); tgt uuid := coalesce(p_user, auth.uid()); m public.kr8_members; r jsonb; gated boolean;
begin
  if tgt is null then raise exception 'KR8_SIGN_IN'; end if;
  select * into m from public.kr8_members where user_id = tgt;
  if m.user_id is null or (uid is not null and tgt <> uid and public.kr8_is_blocked(uid, tgt)) then raise exception 'KR8_NO_PERSON'; end if;
  gated := public.kr8_face_gate(uid);   -- m207: an unchecked viewer sees no socials, not even on their own card's screen
  select jsonb_build_object(
    'user_id', m.user_id, 'first_name', m.first_name,
    'photo', case when uid is null then null else public.kr8_pic(m.user_id, m.photo, 'card') end,
    'langs', m.langs, 'bio', m.bio, 'area', m.area, 'who', m.who, 'verified', m.verified,
    'ig_handle', case when gated and tgt <> uid then null else m.ig_handle end,
    'interests', m.interests, 'member_no', 'KR ' || lpad(((('x' || substr(md5(m.user_id::text), 1, 8))::bit(32)::bigint % 9000) + 1000)::text, 4, '0'),
    'online', case when uid is null then null else coalesce(m.last_active_at > now() - interval '5 minutes', false) end,
    'here', case when uid is null then null else coalesce(m.here_until > now(), false) end,
    'mine', uid is not null and tgt = uid,
    -- m207: the app reads this to show "you are hidden" on the member's own profile
    'gated', case when uid is not null and tgt = uid then gated end,
    'level', public.kr8_level_of(tgt),
    'followers', (select count(*) from public.kr8_follows f where f.followee = tgt),
    'following', (select count(*) from public.kr8_follows f where f.follower = tgt),
    'likes', (select coalesce(sum(p.likes_count), 0) from public.kr8_posts p where p.author = tgt and p.kind = 'reel' and not p.hidden),
    'gifts', (select count(*) from public.kr8_reel_awards a join public.kr8_posts p on p.id = a.reel_id where p.author = tgt),
    'i_follow', uid is not null and exists (select 1 from public.kr8_follows f where f.follower = uid and f.followee = tgt),
    'follows_me', uid is not null and exists (select 1 from public.kr8_follows f where f.follower = tgt and f.followee = uid),
    'reels', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'poster_path', p.poster_path, 'likes', p.likes_count,
                                                           'status', p.status) order by p.created_at desc)
                       from (select * from public.kr8_posts p where p.author = tgt and p.kind = 'reel' and not p.hidden
                               and (p.status = 'approved' or (uid is not null and tgt = uid))
                             order by p.created_at desc limit 12) p), '[]'::jsonb),
    -- 0184: the member keeps the followers / following lists to themself (the counts stay)
    'lists_private', coalesce(m.lists_private, false),
    -- 0251: profile builder step 6 (one question + the member's answer)
    'qa_q', m.qa_q, 'qa_answer', m.qa_answer,
    -- m211: profile badges
    'badges', coalesce((select jsonb_agg(b.badge order by b.granted_at) from public.kr8_member_badges b where b.user_id = tgt), '[]'::jsonb),
    'last_week', (select jsonb_build_object('rank', w.rank, 'week', w.week, 'week_no', extract(week from w.week)::int)
                    from public.kr8_week_results w
                   where w.member_id = tgt and not w.is_test and w.rank between 1 and 8
                     and w.week = (select max(x.week) from public.kr8_week_results x where not x.is_test)
                   limit 1),
    -- m212: answer streak (consecutive Bangkok days with an Ask BKK answer or a This-or-That vote); the app shows it from 2 days
    'streak', public.kr8_onb_answer_streak(tgt),
    -- m256: People tab Variant B, what the member is open to (friends / chat / more)
    'open_to', coalesce(to_jsonb(m.open_to), '[]'::jsonb)
  ) into r;
  return r;
end $function$;

-- kr8_member_photos
CREATE OR REPLACE FUNCTION public.kr8_member_photos(p_user uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'KR8_SIGN_IN'; end if;
  if p_user <> uid and (public.kr8_is_blocked(uid, p_user) or public.kr8_test_hidden(uid, p_user) or public.kr8_minor_held(p_user)) then return '[]'::jsonb; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'photo', public.kr8_post_pic(p.id, p.photo, 'full'), 'body', p.body, 'at', p.created_at, 'likes', p.likes_count,
           'feed', not coalesce(p.feed_off, false), 'reason', case when p_user = uid and p.feed_off_reason like 'q:%' then substr(p.feed_off_reason, 3) end,
           'liked', exists (select 1 from public.kr8_post_likes l where l.post_id = p.id and l.user_id = uid),
           'saved', exists (select 1 from public.kr8_post_saves s where s.post_id = p.id and s.user_id = uid),
           'comments', (select count(*)::int from public.kr8_reel_comments c where c.post_id = p.id and public.kr8_comment_shown(c.id)),
           'place', (select jsonb_build_object('en', pl.name_en, 'th', pl.name_th) from public.kr8_post_places pp join public.kr8_places pl on pl.id = pp.place_id where pp.post_id = p.id limit 1))
           order by p.created_at desc)
     from (select * from public.kr8_posts p where p.author = p_user and p.kind = 'photo' and not p.hidden and p.status = 'approved' order by p.created_at desc limit 30) p), '[]'::jsonb);
end $function$;

-- kr8_meet_faces
CREATE OR REPLACE FUNCTION public.kr8_meet_faces(p_seed integer DEFAULT 0)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  with ok as (
    select public.kr8_pic(m.user_id, m.photo, 'card') as photo, m.gender, m.last_active_at,
           row_number() over (partition by (m.gender = 'male') order by (m.last_active_at > now() - interval '24 hours') desc nulls last,
                              md5(m.user_id::text || coalesce(p_seed, 0)::text)) as g_rank,
           row_number() over (order by (m.last_active_at > now() - interval '24 hours') desc nulls last, md5(m.user_id::text || coalesce(p_seed, 0)::text)) as any_rank
      from public.kr8_members m
     where coalesce(m.verified, false) and not coalesce(m.ghost, false) and coalesce(m.promo_ok, false) and m.member_no is distinct from 98
       and not public.kr8_minor_held(m.user_id) and length(coalesce(m.photo, '')) between 1 and 150000 and coalesce(btrim(m.first_name), '') <> ''
       and not exists (select 1 from public.kr8_prize_bans b where b.user_id = m.user_id and b.scope = 'all')
  ), pick as (
    select *, case when gender = 'male' and g_rank <= 2 then 0 when gender = 'female' and g_rank <= 3 then 1 else 2 end as tier from ok
  ), five as (
    select photo, (last_active_at > now() - interval '10 minutes') as online from pick order by tier, any_rank limit 5
  )
  select coalesce(jsonb_agg(jsonb_build_object('photo', photo, 'online', coalesce(online, false)) order by random()), '[]'::jsonb) from five
$function$;

-- kr8_tot_reveal
CREATE OR REPLACE FUNCTION public.kr8_tot_reveal()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  today date := public.kr8_bkk_day();
  d date;
  v public.kr8_task_votes;
  pa int; pb int; n int := 0;
  seed text := to_char(date_trunc('hour', now()), 'YYYYMMDDHH24');
  tw jsonb := '{}'::jsonb; s text; k int;
  line jsonb := '{}'::jsonb;
begin
  -- the question: today's if both sides have >= 3 members who may appear, else the newest such pair question (30 days)
  select q.day into d from (
    select p.day, count(*) filter (where p.pick = 'a') na, count(*) filter (where p.pick = 'b') nb
      from public.kr8_task_vote_picks p
      join public.kr8_tot_reveal_pool() e on e.user_id = p.member_id
      join public.kr8_task_votes t on t.day = p.day
     where p.day between today - 30 and today and t.kind = 'pair'
       and coalesce(t.q_en, '') <> '' and coalesce(t.q_th, '') <> '' and coalesce(t.a_img, '') <> '' and coalesce(t.b_img, '') <> ''
     group by p.day) q
   where q.na >= 3 and q.nb >= 3
   order by (q.day = today) desc, q.day desc
   limit 1;

  if d is null then
    -- nobody to reveal: today's plain question (same shape as kr8_tot_public, reveal = false), or nothing
    select * into v from public.kr8_task_votes where day = today;
    if v.day is null or v.kind <> 'pair' then return null; end if;
    select count(*)::int into n from public.kr8_task_vote_picks p where p.day = today;
    return jsonb_build_object('day', today, 'live', true, 'reveal', false, 'q_en', v.q_en, 'q_th', v.q_th, 'a_en', v.a_en, 'a_th', v.a_th,
      'b_en', v.b_en, 'b_th', v.b_th, 'a_img', v.a_img, 'b_img', v.b_img, 'n', n, 'a_blur', '[]'::jsonb, 'b_blur', '[]'::jsonb);
  end if;

  select * into v from public.kr8_task_votes where day = d;
  select count(*) filter (where p.pick = 'a')::int, count(*) filter (where p.pick = 'b')::int into pa, pb
    from public.kr8_task_vote_picks p join public.kr8_members m on m.user_id = p.member_id
   where p.day = d and not coalesce(m.qa, false);
  if d = today then select count(*)::int into n from public.kr8_task_vote_picks p where p.day = today; end if;
  -- one word per side; 'split' when the smaller side has at least 40 %
  line := jsonb_build_object(
    'a', case when pa + pb = 0 or abs(pa - pb)::numeric / (pa + pb) <= 0.2 then 'split' when pa > pb then 'major' else 'minor' end,
    'b', case when pa + pb = 0 or abs(pa - pb)::numeric / (pa + pb) <= 0.2 then 'split' when pb > pa then 'major' else 'minor' end);

  foreach s in array array['a', 'b'] loop
    select count(*)::int into k from public.kr8_task_vote_picks p join public.kr8_tot_reveal_pool() e on e.user_id = p.member_id
     where p.day = d and p.pick = s;
    k := least(k, 4);
    tw := tw || jsonb_build_object(s, (
      select coalesce(jsonb_agg(case when x.rn = 1
               then jsonb_build_object('face', true, 'name', x.first, 'i', x.ini, 'area', x.area, 'photo', public.kr8_pic(x.user_id, x.photo, 'card'), 'blur', x.thumb,
                                       'k', md5(x.user_id::text || ':kr8tot:' || d::text))
               else jsonb_build_object('face', false, 'i', x.ini, 'area', x.area, 'blur', x.thumb) end order by x.rn), '[]'::jsonb)
        from (select e.*, row_number() over (order by
                  0.45 * coalesce(e.q, 0.5) + 0.40 * coalesce(e.fm, 0.6) + 0.15 * (e.last_active_at > now() - interval '7 days')::int
                  + 0.06 * get_byte(decode(md5(e.user_id::text || d::text || seed), 'hex'), 0) / 255.0 desc) rn
                from public.kr8_task_vote_picks p join public.kr8_tot_reveal_pool() e on e.user_id = p.member_id
               where p.day = d and p.pick = s) x
       where x.rn <= k));
  end loop;

  return jsonb_build_object('day', d, 'live', d = today, 'reveal', true, 'q_en', v.q_en, 'q_th', v.q_th, 'a_en', v.a_en, 'a_th', v.a_th,
    'b_en', v.b_en, 'b_th', v.b_th, 'a_img', v.a_img, 'b_img', v.b_img, 'n', n, 'a_blur', '[]'::jsonb, 'b_blur', '[]'::jsonb,
    'a_line', line->'a', 'b_line', line->'b', 'a_tw', tw->'a', 'b_tw', tw->'b');
end $function$;

-- kr8_tot_hello_target
CREATE OR REPLACE FUNCTION public.kr8_tot_hello_target(p_k text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare uid uuid := auth.uid(); r record;
begin
  if uid is null then raise exception 'unauthenticated'; end if;
  if p_k is null or length(p_k) <> 32 or p_k !~ '^[0-9a-f]{32}$' then return null; end if;
  select e.user_id, e.first, e.photo into r
    from public.kr8_task_vote_picks p join public.kr8_tot_reveal_pool() e on e.user_id = p.member_id
   where p.day between public.kr8_bkk_day() - 31 and public.kr8_bkk_day()
     and md5(e.user_id::text || ':kr8tot:' || p.day::text) = p_k
     and e.user_id is distinct from uid
     and not exists (select 1 from public.kr8_blocks b where (b.blocker = uid and b.blocked = e.user_id) or (b.blocker = e.user_id and b.blocked = uid))
   limit 1;
  if r.user_id is null then return null; end if;
  return jsonb_build_object('id', r.user_id, 'name', r.first, 'photo', public.kr8_pic(r.user_id, r.photo, 'card'));
end $function$;

-- kr8_board_peek
CREATE OR REPLACE FUNCTION public.kr8_board_peek()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare w0 timestamptz := public.kr8_week_start(now());
begin
  return jsonb_build_object(
    'ends_at', w0 + interval '7 days',
    'top', coalesce((
      select jsonb_agg(jsonb_build_object(
               'rank', x.rk, 'rings', x.rings, 'prize', public.kr8_prize_for(x.rk::int),
               'name', case when x.ok then left(split_part(btrim(x.first_name), ' ', 1), 18) end,
               'photo', case when x.ok then x.photo end) order by x.rk, x.rings desc)
        from (select b.rk, b.rings, m.first_name, public.kr8_pic(m.user_id, m.photo, 'thumb') as photo,
                     (coalesce(m.verified, false)
                      and m.photo_check = 'ok'
                      and m.photo like 'data:image/%' and length(m.photo) <= 150000
                      and coalesce(btrim(m.first_name), '') <> ''
                      and coalesce(m.promo_ok, false)
                      and not coalesce(m.ghost, false)
                      and not coalesce(m.qa, false)
                      and m.member_no is distinct from 98
                      and not exists (select 1 from public.kr8_team_accounts t where t.user_id = m.user_id)
                      and not exists (select 1 from public.kr8_prize_bans pb where pb.user_id = m.user_id)
                      and not public.kr8_minor_held(m.user_id)) as ok
                from public.kr8_week_board_fast(w0, false) b
                join public.kr8_members m on m.user_id = b.member_id
               where b.rk <= 3 and b.rings > 0
               order by b.rk
               limit 3) x), '[]'::jsonb));
end $function$;

-- kr8_host_of_week
CREATE OR REPLACE FUNCTION public.kr8_host_of_week(p_seed integer DEFAULT 0, p_post uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare r jsonb;
begin
  with ok as (
    select m.user_id, m.member_no, m.first_name, public.kr8_pic(m.user_id, m.photo, 'card') as photo
      from public.kr8_members m
     where coalesce(m.verified, false) and not coalesce(m.ghost, false) and coalesce(m.promo_ok, false)
       and m.member_no is distinct from 98
       and not public.kr8_minor_held(m.user_id)
       and length(coalesce(m.photo, '')) between 1 and 150000 and coalesce(btrim(m.first_name), '') <> ''
       and not exists (select 1 from public.kr8_protect_flags f where f.user_id = m.user_id and f.dismissed_at is null and f.severity <> 'grey')
       and not exists (select 1 from public.kr8_prize_bans b where b.user_id = m.user_id and b.scope = 'all')
  ), reel as (
    select distinct on (p.author) p.author, p.id as post_id, p.poster_path, p.video_path
      from public.kr8_posts p
     where p.kind = 'reel' and p.status = 'approved' and not coalesce(p.hidden, false) and not coalesce(p.feed_off, false)
       and p.member_deleted_at is null and p.poster_path is not null and p.video_path like '%.mp4'
       and (p_post is null or p.id = p_post)
     order by p.author, p.created_at desc
  ), pool as (
    select o.*, rl.post_id, rl.poster_path, rl.video_path, w.rk,
           row_number() over (order by w.rk) as n
      from ok o join reel rl on rl.author = o.user_id
      left join public.kr8_week_board_cache w on w.member_id = o.user_id and not w.is_test
     where p_post is not null or w.rk is not null
  ), pick as (
    select * from pool
     where case when p_post is not null then true else n <= 5 and n - 1 = abs(coalesce(p_seed, 0)) % least(5, (select count(*) from pool)) end
     limit 1
  ), f as (
    select fm.first_name, public.kr8_pic(fm.user_id, fm.photo, 'thumb') as photo, fm.created_at from public.kr8_members fm, pick u
     where lower(coalesce(fm.ref_code, '')) in ('k' || lpad(u.member_no::text, 5, '0'), 'host-' || u.member_no::text)
       and fm.user_id <> u.user_id and coalesce(fm.verified, false) and not coalesce(fm.ghost, false) and not public.kr8_minor_held(fm.user_id)
       and coalesce(fm.promo_ok, false) and fm.member_no is distinct from 98 and not exists (select 1 from public.kr8_prize_bans b where b.user_id = fm.user_id and b.scope = 'all')
       and length(coalesce(fm.photo, '')) between 1 and 150000 and coalesce(btrim(fm.first_name), '') <> ''
  )
  select jsonb_build_object('member_no', u.member_no, 'name', u.first_name, 'photo', u.photo, 'ref', 'host-' || u.member_no,
           'post_id', u.post_id, 'poster_path', u.poster_path, 'video_path', u.video_path,
           'friends', coalesce((select jsonb_agg(jsonb_build_object('name', x.first_name, 'photo', x.photo) order by x.created_at desc)
                                  from (select * from f order by created_at desc limit 2) x), '[]'::jsonb),
           'friends_n', (select count(*)::int from f))
    into r from pick u;
  return r;   -- null when nobody qualifies (the app then shows no landing)
end $function$;

-- kr8_ref_card
CREATE OR REPLACE FUNCTION public.kr8_ref_card(p_code text)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  with c as (select lower(btrim(coalesce(p_code, ''))) code),
  u as (
    select m.* from public.kr8_members m, c
     where m.member_no = (case when c.code ~ '^k[0-9]{5,7}$' then substring(c.code from 2)::int end)
        or m.user_id = (select r.user_id from public.kr8_ref_campaigns r where r.code = c.code)
     limit 1),
  -- m270 (screen 12 C): friends who already joined through this personal link. Public by design: first name + photo only,
  -- face-verified, visible, adult-cleared members; never anyone else.
  f as (
    select fm.first_name, public.kr8_pic(fm.user_id, fm.photo, 'thumb') as photo, fm.created_at from public.kr8_members fm, u
     where lower(coalesce(fm.ref_code, '')) ~ '^k0*[0-9]{1,7}$' and substring(lower(fm.ref_code) from 2)::int = u.member_no
       and fm.user_id <> u.user_id and coalesce(fm.verified, false) and not coalesce(fm.ghost, false) and not public.kr8_minor_held(fm.user_id)
       and length(coalesce(fm.photo, '')) between 1 and 150000 and coalesce(btrim(fm.first_name), '') <> '')
  select jsonb_build_object('name', u.first_name,
           'photo', case when length(coalesce(u.photo, '')) between 1 and 150000 then public.kr8_pic(u.user_id, u.photo, 'card') end,
           'friends', coalesce((select jsonb_agg(jsonb_build_object('name', x.first_name, 'photo', x.photo) order by x.created_at desc)
                                  from (select * from f order by created_at desc limit 2) x), '[]'::jsonb),
           'friends_n', (select count(*)::int from f))
    from u
   where coalesce(u.verified, false) and not coalesce(u.ghost, false) and not public.kr8_minor_held(u.user_id)
$function$;

-- kr8_first_hello_target
CREATE OR REPLACE FUNCTION public.kr8_first_hello_target()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare uid uuid := auth.uid(); inv uuid; m public.kr8_members;
begin
  if uid is null then raise exception 'KR8_SIGN_IN'; end if;
  inv := public.kr8_duo_inviter_of(uid);
  if inv is null or inv = uid then return null; end if;
  select * into m from public.kr8_members where user_id = inv;
  if m.user_id is null or not coalesce(m.verified, false) or coalesce(m.ghost, false) or public.kr8_minor_held(inv) or public.kr8_is_blocked(uid, inv) then return null; end if;
  if exists (select 1 from public.kr8_threads t where t.user_a = least(uid, inv) and t.user_b = greatest(uid, inv)) then return null; end if;
  return jsonb_build_object('id', m.user_id, 'name', m.first_name, 'photo', public.kr8_pic(m.user_id, m.photo, 'card'));
end $function$;

-- kr8_top10
CREATE OR REPLACE FUNCTION public.kr8_top10(p_period text DEFAULT 'today'::text, p_area text DEFAULT NULL::text)
 RETURNS TABLE(rank integer, reel_id uuid, user_id uuid, first_name text, photo text, area text, body text, venue_name text, poster_path text, points integer, prize text, is_me boolean)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare uid uuid := auth.uid();
begin
  if p_period not in ('today', 'week', 'area') then raise exception 'KR8_BAD_PERIOD'; end if;
  return query
    with b as (
      select wb.rk::int as rk, wb.member_id, wb.rings::int as rings, (wb.reels->>0)::uuid as rid
      from public.kr8_week_board_fast(public.kr8_week_start(now()), false) wb
    ), f as (
      select b.*, p.area as parea, p.body as pbody, p.poster_path as pposter, p.venue_id
      from b left join public.kr8_posts p on p.id = b.rid
      where (p_period <> 'area' or p.area = p_area)
        and (uid is null or not public.kr8_is_blocked(uid, b.member_id))
    ), r as (
      select f.*, (case when p_period = 'area' then row_number() over (order by f.rk) else f.rk end)::int as nr from f
    )
    select r.nr, r.rid, r.member_id, m.first_name, case when uid is null then null else public.kr8_pic(m.user_id, m.photo, 'thumb') end, r.parea, left(r.pbody, 60),
           v.name, r.pposter, r.rings, null::text, r.member_id = uid
    from r join public.kr8_members m on m.user_id = r.member_id
    left join public.kr8_venues v on v.id = r.venue_id
    where r.nr <= 10
    order by r.nr;
end $function$;

-- kr8_board_photos
CREATE OR REPLACE FUNCTION public.kr8_board_photos(p_ids uuid[])
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare uid uuid := auth.uid(); t boolean; w0 timestamptz := public.kr8_week_start(now());
begin
  if uid is null then raise exception 'KR8_SIGN_IN'; end if;
  if p_ids is null or cardinality(p_ids) = 0 then return '[]'::jsonb; end if;
  if cardinality(p_ids) > 40 then raise exception 'KR8_TOO_MANY'; end if;
  t := public.kr8_is_test_member(uid);
  return coalesce((
    select jsonb_agg(jsonb_build_object('id', m.user_id, 'pv', left(md5(m.photo), 12), 'photo', public.kr8_pic(m.user_id, m.photo, 'thumb')))
      from public.kr8_members m
     where m.user_id = any(p_ids) and m.photo is not null
       and (m.user_id in (select b.member_id from public.kr8_week_board_fast(w0, t) b)
            or (coalesce(m.verified, false) and not coalesce(m.ghost, false)))   -- m265: friends, last week's winners, Rising 50 (face-checked members' card photos, as on People)
       and (m.user_id = uid or not public.kr8_is_blocked(uid, m.user_id))), '[]'::jsonb);
end $function$;

-- kr8_daily_top
CREATE OR REPLACE FUNCTION public.kr8_daily_top()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare uid uuid := auth.uid(); t boolean; c jsonb; who jsonb;
begin
  t := uid is not null and public.kr8_is_test_member(uid);
  select x.data into c from public.kr8_daily_top_cache x where x.is_test = t;
  if c is null or not coalesce((c->>'on')::boolean, false) then return jsonb_build_object('on', false); end if;
  select coalesce(jsonb_object_agg(m.user_id, jsonb_build_object('first_name', m.first_name, 'photo', case when uid is null then null else public.kr8_pic(m.user_id, m.photo, 'thumb') end,
                                                                  'me', m.user_id = uid)), '{}'::jsonb)
    into who from public.kr8_members m
   where m.user_id in (select (e->>'member_id')::uuid from jsonb_array_elements(coalesce(c->'top', '[]'::jsonb)) e
                       union select (c->'climber'->>'member_id')::uuid where jsonb_typeof(c->'climber') = 'object')
     and (uid is null or not public.kr8_is_blocked(uid, m.user_id));
  return c || jsonb_build_object('who', who,
    'bonus', jsonb_build_array(public.kr8_rcfg('daily_top_1', 10), public.kr8_rcfg('daily_top_2', 6), public.kr8_rcfg('daily_top_3', 3)),
    'climb', public.kr8_rcfg('daily_climb', 5));
end $function$;

-- kr8_last_week_top3
CREATE OR REPLACE FUNCTION public.kr8_last_week_top3()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  with t as (select public.kr8_is_test_member(auth.uid()) v),
       w as (select max(c.week) wk from public.kr8_week_closed c, t where c.is_test = t.v)
  select case when (select wk from w) is null then null else jsonb_build_object('week', (select wk from w), 'top',
    coalesce((select jsonb_agg(jsonb_build_object('rank', r.rank, 'name', coalesce(m.first_name, ''), 'photo', public.kr8_pic(r.member_id, m.photo, 'thumb'), 'rings', r.rings) order by r.rank)
       from public.kr8_week_results r
       join t on r.is_test = t.v join w on r.week = w.wk
       left join public.kr8_members m on m.user_id = r.member_id
       where r.rank <= 10), '[]'::jsonb)) end
$function$;

-- kr8_newcomers_board
CREATE OR REPLACE FUNCTION public.kr8_newcomers_board(p_limit integer DEFAULT 10)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare uid uuid := auth.uid(); t boolean; w0 timestamptz := public.kr8_week_start(now()); rows_ jsonb; me jsonb; mine_new boolean;
begin
  if uid is null then raise exception 'KR8_SIGN_IN'; end if;
  t := public.kr8_is_test_member(uid);
  mine_new := exists (select 1 from public.kr8_members where user_id = uid and created_at >= w0);
  with b as (select x.member_id, x.rings, x.rk from public.kr8_week_board_fast(w0, t) x),
  n as (select b.member_id, b.rings, (row_number() over (order by b.rk))::int nr, m.first_name, public.kr8_pic(b.member_id, nullif(m.photo, ''), 'thumb') photo
          from b join public.kr8_members m on m.user_id = b.member_id
         where m.created_at >= w0 and not public.kr8_is_team(m.user_id)
           and (m.user_id = uid or not exists (select 1 from public.kr8_blocks k where (k.blocker = uid and k.blocked = m.user_id) or (k.blocker = m.user_id and k.blocked = uid))))
  select coalesce((select jsonb_agg(jsonb_build_object('rank', nr, 'user_id', member_id, 'first_name', first_name, 'photo', photo, 'rings', rings, 'me', member_id = uid) order by nr)
                     from n where nr <= least(greatest(coalesce(p_limit, 10), 3), 20)), '[]'::jsonb),
         (select jsonb_build_object('rank', a.nr, 'rings', a.rings,
                   'next', (select jsonb_build_object('rank', u.nr, 'need', u.rings - a.rings + 1) from n u where u.nr = a.nr - 1))
            from n a where a.member_id = uid)
    into rows_, me;
  return jsonb_build_object('week_start', w0, 'ends_at', w0 + interval '7 days', 'mine_new', mine_new, 'top', 3, 'rows', rows_, 'me', me);
end $function$;

-- kr8_recent_claims
CREATE OR REPLACE FUNCTION public.kr8_recent_claims(p_limit integer DEFAULT 8)
 RETURNS TABLE(first_name text, photo text, brand text, amount integer, value integer, at timestamp with time zone)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select m.first_name, case when auth.uid() is null then null else public.kr8_pic(m.user_id, m.photo, 'thumb') end, c.brand, c.amount_thb,
         coalesce(c.value_thb, public.kr8_reward_value(c.brand, c.amount_thb)), c.assigned_at
  from public.kr8_reward_claims c join public.kr8_members m on m.user_id = c.member_id
  where c.status = 'assigned' and (not c.is_test or (auth.uid() is not null and public.kr8_is_test_member(auth.uid())))
  order by c.assigned_at desc
  limit least(greatest(coalesce(p_limit, 8), 1), 20)
$function$;

-- kr8_inbox
CREATE OR REPLACE FUNCTION public.kr8_inbox()
 RETURNS TABLE(thread_id uuid, status text, opened_by_me boolean, other_id uuid, other_name text, other_photo text, other_langs text[], other_verified boolean, other_area text, last_body text, last_sender_me boolean, last_at timestamp with time zone, unread integer)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select t.id, t.status, t.opened_by = auth.uid(),
         -- m282: an unrevealed secret chat (vote twins) never names the other person
         case when t.secret and t.revealed_at is null then null else o.user_id end,
         case when t.secret and t.revealed_at is null then (case when public.kr8_push_lang(auth.uid()) = 'th' then 'แฝดโหวต' else 'Vote twin' end) else o.first_name end,
         case when t.secret and t.revealed_at is null then null else public.kr8_pic(o.user_id, o.photo, 'thumb') end,
         case when t.secret and t.revealed_at is null then '{}'::text[] else o.langs end,
         o.verified, o.area,
         lm.body, lm.sender = auth.uid(), t.last_at,
         (select count(*)::int from public.kr8_messages mm where mm.thread_id = t.id and mm.sender <> auth.uid()
            and mm.created_at > greatest(
              coalesce((select max(m2.created_at) from public.kr8_messages m2 where m2.thread_id = t.id and m2.sender = auth.uid()), 'epoch'),
              coalesce((select r.read_at from public.kr8_thread_reads r where r.thread_id = t.id and r.user_id = auth.uid()), 'epoch')))
  from public.kr8_threads t
  join public.kr8_members o on o.user_id = case when t.user_a = auth.uid() then t.user_b else t.user_a end
  left join lateral (select body, sender from public.kr8_messages m where m.thread_id = t.id order by m.id desc limit 1) lm on true
  where auth.uid() in (t.user_a, t.user_b) and not public.kr8_is_blocked(t.user_a, t.user_b)
    -- m207: the Kring Team thread always shows; any other thread is hidden while either side is unchecked
    and (public.kr8_is_team_thread(t.id)
         or (not public.kr8_face_gate(auth.uid()) and not public.kr8_face_gate(o.user_id)))
  order by t.last_at desc
  limit 200
$function$;

-- kr8_reel_people
CREATE OR REPLACE FUNCTION public.kr8_reel_people(p_posts uuid[])
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select coalesce(jsonb_agg(jsonb_build_object('post_id', x.post_id, 'people', x.people)), '[]'::jsonb)
  from (select pp.post_id,
               jsonb_agg(jsonb_build_object('user_id', m.user_id, 'first_name', m.first_name, 'photo', public.kr8_pic(m.user_id, m.photo, 'thumb'))
                         order by pp.created_at, m.first_name) people
          from public.kr8_post_people pp
          join public.kr8_posts p on p.id = pp.post_id
          join public.kr8_members m on m.user_id = pp.user_id
         where pp.post_id = any ((coalesce(p_posts, '{}'::uuid[]))[1:100])
           and ((p.status = 'approved' and not p.hidden) or p.author = auth.uid())
           and (auth.uid() is null or not public.kr8_is_blocked(auth.uid(), m.user_id))
           and not coalesce(m.ghost, false)                                                 -- m206
         group by pp.post_id) x
$function$;

-- kr8_follow_list
CREATE OR REPLACE FUNCTION public.kr8_follow_list(p_user uuid, p_kind text)
 RETURNS TABLE(user_id uuid, first_name text, photo text, ig_handle text, who text, verified boolean, i_follow boolean, follows_me boolean)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare uid uuid := auth.uid(); gated boolean;
begin
  if uid is null then raise exception 'KR8_SIGN_IN'; end if;
  if p_kind not in ('followers', 'following') then raise exception 'KR8_BAD_KIND'; end if;
  if p_user is distinct from uid and public.kr8_is_blocked(uid, p_user) then raise exception 'KR8_NO_PERSON'; end if;
  -- 0184: a private list is shown only to its owner and to the admin
  if p_user is distinct from uid and not public.kr8_is_admin()
     and coalesce((select m.lists_private from public.kr8_members m where m.user_id = p_user), false)
  then raise exception 'KR8_LIST_PRIVATE'; end if;
  gated := public.kr8_face_gate(uid);   -- m207: no socials for an unchecked viewer
  return query
    select m.user_id, m.first_name, public.kr8_pic(m.user_id, m.photo, 'thumb'), case when gated then null else m.ig_handle end, m.who, m.verified,
           exists (select 1 from public.kr8_follows x where x.follower = uid and x.followee = m.user_id),
           exists (select 1 from public.kr8_follows x where x.follower = m.user_id and x.followee = uid)
      from public.kr8_follows f
      join public.kr8_members m on m.user_id = case when p_kind = 'followers' then f.follower else f.followee end
     where (case when p_kind = 'followers' then f.followee else f.follower end) = p_user
       and not public.kr8_is_blocked(uid, m.user_id)
       and (not coalesce(m.ghost, false) or public.kr8_is_admin())                          -- m206
       -- m210: unchecked members are listed (verified = false → no ✓)
     order by f.created_at desc
     limit 500;
end $function$;

-- kr8_my_activity
CREATE OR REPLACE FUNCTION public.kr8_my_activity(p_limit integer DEFAULT 50)
 RETURNS TABLE(kind text, at timestamp with time zone, actor_id uuid, actor_name text, actor_photo text, post_id uuid, poster_path text, n integer, rank integer, prize text, i_follow boolean)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'KR8_SIGN_IN'; end if;
  return query
  select * from (
    -- someone followed me
    select 'follow'::text, f.created_at, f.follower, m.first_name, public.kr8_pic(m.user_id, m.photo, 'thumb'), null::uuid, null::text, 1, null::int, null::text,
           exists (select 1 from public.kr8_follows x where x.follower = uid and x.followee = f.follower)
    from public.kr8_follows f join public.kr8_members m on m.user_id = f.follower
    where f.followee = uid and not public.kr8_is_blocked(uid, f.follower)
    union all
    -- likes on my Reels, one line per Reel per Bangkok day: latest liker + how many
    select 'like', max(l.created_at), (array_agg(l.user_id order by l.created_at desc))[1],
           (array_agg(m.first_name order by l.created_at desc))[1], (array_agg(public.kr8_pic(m.user_id, m.photo, 'thumb') order by l.created_at desc))[1],
           p.id, p.poster_path, count(*)::int, null, null, null
    from public.kr8_post_likes l join public.kr8_posts p on p.id = l.post_id join public.kr8_members m on m.user_id = l.user_id
    where p.author = uid and not public.kr8_is_blocked(uid, l.user_id)
    group by p.id, p.poster_path, (l.created_at at time zone 'Asia/Bangkok')::date
    union all
    -- 0189: comments on my Reels, one line per Reel per Bangkok day: latest commenter + how many (never my own comments;
    -- 0191: never a reply to me, which has its own line below)
    select 'comment', max(c.created_at), (array_agg(c.author order by c.created_at desc))[1],
           (array_agg(m.first_name order by c.created_at desc))[1], (array_agg(public.kr8_pic(m.user_id, m.photo, 'thumb') order by c.created_at desc))[1],
           p.id, p.poster_path, count(*)::int, null, left((array_agg(c.body order by c.created_at desc))[1], 80), null
    from public.kr8_reel_comments c join public.kr8_posts p on p.id = c.post_id join public.kr8_members m on m.user_id = c.author
    where p.author = uid and c.author <> uid and c.reply_to is distinct from uid and public.kr8_comment_shown(c.id)
    group by p.id, p.poster_path, (c.created_at at time zone 'Asia/Bangkok')::date
    union all
    -- 0191: replies to my comments, one line per Reel per Bangkok day; rank = 1 marks "replied to your comment"
    select 'comment', max(c.created_at), (array_agg(c.author order by c.created_at desc))[1],
           (array_agg(m.first_name order by c.created_at desc))[1], (array_agg(public.kr8_pic(m.user_id, m.photo, 'thumb') order by c.created_at desc))[1],
           p.id, p.poster_path, count(*)::int, 1, left((array_agg(c.body order by c.created_at desc))[1], 80), null
    from public.kr8_reel_comments c join public.kr8_posts p on p.id = c.post_id join public.kr8_members m on m.user_id = c.author
    where c.reply_to = uid and c.author <> uid and public.kr8_comment_shown(c.id)
    group by p.id, p.poster_path, (c.created_at at time zone 'Asia/Bangkok')::date
    union all
    -- 0182: at most ONE friend-verify line per Bangkok day: an unverified member liked one of my board-v2 Reels
    select 'friend_verify', max(l.created_at) + interval '1 second', (array_agg(l.user_id order by l.created_at desc))[1],
           (array_agg(m.first_name order by l.created_at desc))[1], (array_agg(public.kr8_pic(m.user_id, m.photo, 'thumb') order by l.created_at desc))[1],
           (array_agg(p.id order by l.created_at desc))[1], (array_agg(p.poster_path order by l.created_at desc))[1],
           count(distinct l.user_id)::int, null, null, null
    from public.kr8_post_likes l join public.kr8_posts p on p.id = l.post_id join public.kr8_members m on m.user_id = l.user_id
    where p.author = uid and l.user_id <> uid and public.kr8_rcfg('friend_verify_nudge_on', 1) = 1
      and not coalesce(m.verified, false) and not coalesce(m.ghost, false) and not public.kr8_is_team(l.user_id)
      and not public.kr8_is_blocked(uid, l.user_id) and not public.kr8_linked(l.user_id, uid)
      and (p.created_at >= to_timestamp(public.kr8_rcfg('board_v2_from', 2147483647)) or public.kr8_is_test_member(uid))
    group by (l.created_at at time zone 'Asia/Bangkok')::date
    union all
    -- m213b: replies to my Ask BKK answers, one line per question per Bangkok day: latest replier + how many; the reply text
    -- travels in "prize". Only while activity_ask_reply_on = 1 (the app build that knows kind 'ask_reply').
    select 'ask_reply', max(r.created_at), (array_agg(r.author order by r.created_at desc))[1],
           (array_agg(m.first_name order by r.created_at desc))[1], (array_agg(public.kr8_pic(m.user_id, m.photo, 'thumb') order by r.created_at desc))[1],
           a.post_id, null::text, count(*)::int, null::int, left((array_agg(r.body order by r.created_at desc))[1], 80), null::boolean
    from public.kr8_ask_answers r join public.kr8_ask_answers a on a.id = r.parent_id join public.kr8_members m on m.user_id = r.author
    where a.author = uid and r.author <> uid and not coalesce(r.hidden, false) and not public.kr8_is_blocked(uid, r.author)
      and public.kr8_ask_q_ok(uid, a.post_id) and public.kr8_rcfg('activity_ask_reply_on', 0) = 1
    group by a.post_id, (r.created_at at time zone 'Asia/Bangkok')::date
    union all
    -- Top 5 gifts won (old manual awards)
    select 'gift', a.awarded_at, null, null, null, p.id, p.poster_path, 1, a.rank, a.prize, null
    from public.kr8_reel_awards a join public.kr8_posts p on p.id = a.reel_id where p.author = uid
    union all
    -- my Reel was approved by the team
    select 'approved', p.reviewed_at, null, null, null, p.id, p.poster_path, 1, null, null, null
    from public.kr8_posts p where p.author = uid and p.kind = 'reel' and p.status = 'approved' and p.reviewed_at is not null and not p.hidden
    union all
    -- my Reel was hidden by the team (audit P2-3): the reason travels in "prize"
    select 'hidden', p.reviewed_at, null, null, null, p.id, p.poster_path, 1, null, p.review_note, null
    from public.kr8_posts p where p.author = uid and p.kind = 'reel' and p.status = 'hidden' and p.reviewed_at is not null
  ) a
  order by 2 desc
  limit least(greatest(coalesce(p_limit, 50), 1), 100);
end $function$;

-- kr8_my_blocks
CREATE OR REPLACE FUNCTION public.kr8_my_blocks()
 RETURNS TABLE(user_id uuid, first_name text, photo text, blocked_at timestamp with time zone)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select b.blocked, coalesce(m.first_name, '—'), public.kr8_pic(b.blocked, m.photo, 'thumb'), b.created_at
  from public.kr8_blocks b left join public.kr8_members m on m.user_id = b.blocked
  where b.blocker = auth.uid()
  order by b.created_at desc
$function$;

-- kr8_tag_candidates
CREATE OR REPLACE FUNCTION public.kr8_tag_candidates(p_q text DEFAULT NULL::text, p_limit integer DEFAULT 30)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare uid uuid := auth.uid(); q text := lower(btrim(coalesce(p_q, ''))); t boolean; r jsonb; gated boolean;
begin
  if uid is null then raise exception 'KR8_SIGN_IN'; end if;
  t := public.kr8_is_test_member(uid);
  gated := public.kr8_face_gate(uid);   -- m207
  select coalesce(jsonb_agg(jsonb_build_object('user_id', x.user_id, 'first_name', x.first_name, 'photo', public.kr8_pic(x.user_id, x.photo, 'thumb'),
                                               'who', x.who, 'area', x.area,
                                               'ig_handle', case when gated then null else x.ig_handle end)
                            order by x.f desc, x.last_active_at desc nulls last), '[]'::jsonb)
    into r
    from (select m.user_id, m.first_name, m.photo, m.who, m.area, m.ig_handle, m.last_active_at,
                 exists (select 1 from public.kr8_follows f where f.follower = uid and f.followee = m.user_id) f
            from public.kr8_members m
           where m.user_id is distinct from uid
             and btrim(coalesce(m.first_name, '')) <> ''
             and coalesce(m.photo, '') <> ''
             and public.kr8_is_test_member(m.user_id) = t
             and not public.kr8_is_blocked(uid, m.user_id)
             and not coalesce(m.ghost, false)                                              -- m206: a ghost cannot be tagged
             and not public.kr8_minor_held(m.user_id)                                      -- m210: an under-18 hold is never taggable
             -- m210: an unchecked member can be tagged (visible, no ✓)
             and (q = '' or lower(m.first_name) like '%' || replace(replace(q, '%', ''), '_', '') || '%'
                         or lower(coalesce(m.ig_handle, '')) like '%' || replace(replace(q, '%', ''), '_', '') || '%')
           order by 7 desc nulls last
           limit least(greatest(coalesce(p_limit, 30), 1), 60)) x;
  return r;
end $function$;

-- kr8_onb_follow_suggest
CREATE OR REPLACE FUNCTION public.kr8_onb_follow_suggest(p_limit integer DEFAULT 4)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare uid uuid := auth.uid(); me public.kr8_members; t boolean;
begin
  if uid is null then raise exception 'KR8_SIGN_IN'; end if;
  select * into me from public.kr8_members where user_id = uid;
  if me.user_id is null then return jsonb_build_object('eligible', false); end if;
  t := public.kr8_is_test_member(uid);
  return jsonb_build_object(
    'eligible', coalesce(me.verified, false) and not coalesce(me.ghost, false),
    'following', (select count(*) from public.kr8_follows f where f.follower = uid),
    'area', me.area,
    'people', case when not coalesce(me.verified, false) then '[]'::jsonb else coalesce((
      select jsonb_agg(jsonb_build_object('user_id', x.user_id, 'first_name', x.first_name, 'photo', public.kr8_pic(x.user_id, nullif(x.photo, ''), 'card'), 'area', x.area,
                                          'reels', x.reels, 'verified', true) order by x.o1 desc, x.last_active_at desc nulls last)
      from (select m.user_id, m.first_name, m.photo, m.area, m.last_active_at,
                   (m.area = me.area and coalesce(me.area, 'Bangkok') <> 'Bangkok') o1,
                   (select count(*)::int from public.kr8_posts p where p.author = m.user_id and p.kind = 'reel' and p.status = 'approved' and not p.hidden) reels
              from public.kr8_members m
             where m.user_id <> uid and coalesce(m.verified, false) and not coalesce(m.ghost, false)
               and coalesce(m.photo, '') <> '' and btrim(coalesce(m.first_name, '')) <> ''
               and not public.kr8_is_team(m.user_id) and not public.kr8_minor_held(m.user_id)
               and public.kr8_is_test_member(m.user_id) = t
               and not exists (select 1 from public.kr8_follows f where f.follower = uid and f.followee = m.user_id)
               and not exists (select 1 from public.kr8_blocks b where (b.blocker = uid and b.blocked = m.user_id) or (b.blocker = m.user_id and b.blocked = uid))
               and not public.kr8_linked(uid, m.user_id)
               and exists (select 1 from public.kr8_posts p where p.author = m.user_id and p.kind = 'reel' and p.status = 'approved' and not p.hidden)
             order by o1 desc, m.last_active_at desc nulls last
             limit least(greatest(coalesce(p_limit, 4), 1), 8)) x), '[]'::jsonb) end);
end $function$;

-- kr8_onb_alike
CREATE OR REPLACE FUNCTION public.kr8_onb_alike(p_kind text DEFAULT 'any'::text, p_ref text DEFAULT NULL::text, p_limit integer DEFAULT 12)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare uid uuid := auth.uid(); v_day date; v_post uuid; n_av int; lim int := greatest(1, least(coalesce(p_limit, 12), 20)); r jsonb;
begin
  if uid is null then raise exception 'KR8_SIGN_IN'; end if;
  if p_kind is null or p_kind not in ('any', 'vote', 'ask') then raise exception 'KR8_BAD_INPUT'; end if;
  if p_ref is not null and length(p_ref) > 40 then raise exception 'KR8_BAD_INPUT'; end if;
  begin
    if p_kind = 'vote' and p_ref is not null then v_day := p_ref::date; end if;
    if p_kind = 'ask' and p_ref is not null then v_post := p_ref::uuid; end if;
  exception when others then raise exception 'KR8_BAD_INPUT';
  end;
  if not exists (select 1 from public.kr8_members where user_id = uid) then return jsonb_build_object('eligible', false, 'answers', 0, 'people', '[]'::jsonb); end if;
  select (select count(*) from public.kr8_ask_answers a where a.author = uid and a.parent_id is null and not coalesce(a.hidden, false))
       + (select count(*) from public.kr8_task_vote_picks v where v.member_id = uid) into n_av;
  if n_av < 2 or public.kr8_face_gate(uid) then
    return jsonb_build_object('eligible', false, 'answers', n_av, 'people', '[]'::jsonb);
  end if;
  with my_votes as (
    select v.day, v.pick from public.kr8_task_vote_picks v
     where v.member_id = uid and v.day <> public.kr8_bkk_day() and p_kind in ('any', 'vote')   -- m282: today's side = vote twins (secret) and (v_day is null or v.day = v_day)
  ), my_asks as (
    select distinct a.post_id from public.kr8_ask_answers a
     where a.author = uid and a.parent_id is null and not coalesce(a.hidden, false)
       and p_kind in ('any', 'ask') and (v_post is null or a.post_id = v_post)
  ), hits as (
    select p.member_id as who, 'v' as k, p.day::text as ref from public.kr8_task_vote_picks p
      join my_votes v on v.day = p.day and v.pick = p.pick
     where p.member_id <> uid
    union
    select a.author, 'a', a.post_id::text from public.kr8_ask_answers a
      join my_asks q on q.post_id = a.post_id
     where a.author <> uid and a.parent_id is null and not coalesce(a.hidden, false)
  ), agg as (
    select who, count(*) filter (where k = 'v')::int as nv, count(*) filter (where k = 'a')::int as na from hits group by who
  ), pick as (
    select m.user_id, m.first_name, m.photo, coalesce(m.verified, false) as verified, agg.nv, agg.na, m.last_active_at
      from agg join public.kr8_members m on m.user_id = agg.who
     where not coalesce(m.ghost, false) and not public.kr8_test_hidden(uid, m.user_id)
       and not public.kr8_face_gate(m.user_id)   -- m216: unchecked members can vote now; never offered for Follow
       and not public.kr8_is_blocked(uid, m.user_id)
       and not exists (select 1 from public.kr8_follows f where f.follower = uid and f.followee = m.user_id)
     order by coalesce(m.verified, false) desc, agg.nv + agg.na desc, m.last_active_at desc nulls last
     limit lim
  )
  select coalesce(jsonb_agg(jsonb_build_object('user_id', user_id, 'first_name', first_name, 'photo', public.kr8_pic(user_id, photo, 'card'), 'verified', verified,
                                               'same_votes', nv, 'same_questions', na)
                            order by verified desc, nv + na desc, last_active_at desc nulls last), '[]'::jsonb)
    into r from pick;
  return jsonb_build_object('eligible', true, 'answers', n_av, 'people', r);
end $function$;

-- kr8_task_vote_who
CREATE OR REPLACE FUNCTION public.kr8_task_vote_who(p_day date DEFAULT NULL::date)
 RETURNS TABLE(first_name text, photo text, pick text, n integer)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare uid uuid := auth.uid(); d date := coalesce(p_day, public.kr8_bkk_day()); tot int;
begin
  if uid is null then raise exception 'KR8_SIGN_IN'; end if;
  -- the member sees other voters only after voting themselves
  if not exists (select 1 from public.kr8_task_vote_picks p where p.day = d and p.member_id = uid) then return; end if;
  -- m216: unchecked members can vote now; they see no names, and their own name/photo is never listed
  if public.kr8_face_gate(uid) then return; end if;

  select count(*)::int into tot
    from public.kr8_task_vote_picks p
    join public.kr8_members m on m.user_id = p.member_id
   where p.day = d
     and p.member_id is distinct from uid
     and not coalesce(m.ghost, false)
     and not coalesce(m.qa, false)
     and coalesce(btrim(m.first_name), '') <> ''
     and not public.kr8_face_gate(m.user_id);

  return query
    select btrim(m.first_name),
           case when length(coalesce(m.photo, '')) between 1 and 120000 then public.kr8_pic(m.user_id, m.photo, 'thumb') else null end,
           null::text,   -- m282: never which side a named voter took (vote twins stay secret)
           tot
      from public.kr8_task_vote_picks p
      join public.kr8_members m on m.user_id = p.member_id
     where p.day = d
       and p.member_id is distinct from uid
       and not coalesce(m.ghost, false)
       and not coalesce(m.qa, false)
       and coalesce(btrim(m.first_name), '') <> ''
     and not public.kr8_face_gate(m.user_id)
     order by p.at desc
     limit 3;
end $function$;

-- kr8_treasure_picks
CREATE OR REPLACE FUNCTION public.kr8_treasure_picks(p_ids uuid[])
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select coalesce(jsonb_agg(jsonb_build_object('id', a.id,
           'photo', case when m.verified and m.photo_check is distinct from 'no_face' and coalesce(m.photo, '') ~ '^(data:image/|https://)'
                          and m.promo_ok is not false and not coalesce(m.ghost, false) and not public.kr8_is_team(m.user_id)
                          and not public.kr8_is_test_member(m.user_id) and not public.kr8_minor_held(m.user_id)
                         then public.kr8_pic(m.user_id, m.photo, 'thumb') end) order by u.n), '[]'::jsonb)
    from unnest((coalesce(p_ids, '{}'::uuid[]))[1:8]) with ordinality as u(id, n)
    join public.kr8_ask_answers a on a.id = u.id
    join public.kr8_members m on m.user_id = a.author
   where a.parent_id is null and not a.hidden and btrim(coalesce(a.body, '')) <> ''
     and public.kr8_ask_a_ok(null, a.id) and public.kr8_ask_pub_author_ok(a.author)
$function$;

-- kr8_bestie_state
CREATE OR REPLACE FUNCTION public.kr8_bestie_state()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare uid uuid := auth.uid(); d date := public.kr8_bkk_day();
begin
  if uid is null then raise exception 'KR8_SIGN_IN'; end if;
  return jsonb_build_object('day', d, 'items', coalesce((
    select jsonb_agg(jsonb_build_object('id', s.id, 'status', s.status, 'mine_invite', s.inviter = uid,
             'partner', jsonb_build_object('user_id', o.user_id, 'first_name', o.first_name, 'photo', public.kr8_pic(o.user_id, nullif(o.photo, ''), 'thumb')),
             'started_on', s.started_on,
             'streak', case when s.status = 'active' then public.kr8_bestie_count(uid, o.user_id, s.started_on) end,
             'nudged_me', exists (select 1 from public.kr8_bestie_nudges n where n.bestie_id = s.id and n.sender <> uid and n.day = d),
             'nudge_new', exists (select 1 from public.kr8_bestie_nudges n where n.bestie_id = s.id and n.sender <> uid and n.day = d and n.seen_at is null),
             'i_nudged', exists (select 1 from public.kr8_bestie_nudges n where n.bestie_id = s.id and n.sender = uid and n.day = d))
           order by (s.status = 'active') desc, s.created_at)
      from public.kr8_besties s join public.kr8_members o on o.user_id = case when s.a = uid then s.b else s.a end
     where uid in (s.a, s.b) and s.status in ('pending', 'active')
       and not exists (select 1 from public.kr8_blocks b where (b.blocker = uid and b.blocked = o.user_id) or (b.blocker = o.user_id and b.blocked = uid))
       and not coalesce(o.ghost, false)), '[]'::jsonb));
end $function$;

-- kr8_twin_threads
CREATE OR REPLACE FUNCTION public.kr8_twin_threads()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select coalesce(jsonb_agg(z.j order by z.last_at desc), '[]'::jsonb) from (
    select t.last_at, jsonb_build_object(
      'thread_id', t.id, 'revealed', t.revealed_at is not null,
      'reveal_new', t.revealed_at is not null and not (case when t.user_a = auth.uid() then t.reveal_seen_a else t.reveal_seen_b end),
      'day', t.twin_day, 'opened_by_me', t.opened_by = auth.uid(), 'started', t.created_at,
      'choice_en', case t.twin_pick when 'a' then v.a_en when 'b' then v.b_en end,
      'choice_th', case t.twin_pick when 'a' then v.a_th when 'b' then v.b_th end,
      'gender', o.gender, 'who', o.who, 'area', nullif(btrim(coalesce(o.area, '')), ''),
      'thumb', case when t.revealed_at is null then (select bl.thumb from public.kr8_twin_blur bl where bl.user_id = o.user_id and bl.photo_md5 = md5(coalesce(o.photo, ''))) end,
      'mine', c.mine, 'theirs', c.theirs,
      'name', case when t.revealed_at is not null then o.first_name end,
      'other_id', case when t.revealed_at is not null then o.user_id end,
      'photo', case when t.revealed_at is not null and not (case when t.user_a = auth.uid() then t.reveal_seen_a else t.reveal_seen_b end) then public.kr8_pic(o.user_id, o.photo, 'card') end,
      'my_photo', case when t.revealed_at is not null and not (case when t.user_a = auth.uid() then t.reveal_seen_a else t.reveal_seen_b end)
                        then (select me.photo from public.kr8_members me where me.user_id = auth.uid()) end) j
    from public.kr8_threads t
    join public.kr8_members o on o.user_id = case when t.user_a = auth.uid() then t.user_b else t.user_a end
    left join public.kr8_task_votes v on v.day = t.twin_day
    cross join lateral (
      select count(*) filter (where m.sender = auth.uid())::int mine, count(*) filter (where m.sender = o.user_id)::int theirs
      from public.kr8_messages m
      where m.thread_id = t.id and length(regexp_replace(m.body, '[\s​‌‍﻿]', '', 'g')) >= 2) c
    where auth.uid() is not null and t.secret and auth.uid() in (t.user_a, t.user_b) and not public.kr8_is_blocked(t.user_a, t.user_b)
    order by t.last_at desc limit 100
  ) z
$function$;


-- 7. self-check: every changed function still answers the anon / member roles exactly as before (privileges unchanged by CREATE OR REPLACE)
do $chk$
begin
  if has_function_privilege('anon', 'public.kr8_pic(uuid, text, text)', 'execute') then raise exception 'kr8_pic must not be callable by anon'; end if;
  if not has_function_privilege('anon', 'public.kr8_people_peek(text, text, text, text, integer, integer, boolean, text, text[], uuid[])', 'execute') then raise exception 'peek lost anon'; end if;
  if has_function_privilege('anon', 'public.kr8_people_find2(text, boolean, boolean, boolean, boolean, boolean, text, text, text, text[], text, uuid[], integer, integer, uuid[], boolean)', 'execute') then raise exception 'find2 gained anon'; end if;
end $chk$;

$m312in$;
  execute $undoin$-- m312_photos_storage_UNDO (5 Dec 2026): every RPC m312 changed goes back to its exact 5 Dec text (data: URLs again),
-- the robot stops. KEPT (nothing deleted): kr8_photo_store, kr8_photo_store_skip, kr8_photo_bak_m312, the kr8-avatars bucket and its
-- files, the kr8_settings keys (photo_urls is set to '0'). The member photos themselves were never changed by m312.
-- Faster partial undo with no SQL file: update kr8_settings set value = '0' where key = 'photo_urls';  (data: URLs everywhere at once)
update public.kr8_settings set value = '0', updated_at = now() where key in ('photo_urls', 'photo_store_robot');
select cron.unschedule('kr8_photo_store') where exists (select 1 from cron.job where jobname = 'kr8_photo_store');

do $guard$ declare r record; cur text; begin
  for r in select * from (values
    ('kr8_people', '40b73d07a3dc8a3b6d6cd2745199d79f'),
    ('kr8_people_find', '1201352cdf6a27d791a5e5284b39a502'),
    ('kr8_people_find2', '2937b8d88583bfdb28a7cf81d61c9708'),
    ('kr8_people_peek', 'b1241095ba510e48ca1c1a285b52e7f3'),
    ('kr8_feed', '0df8ab0334c8d9e1a954268e37588a4f'),
    ('kr8_feed_ranked', '4cd8597031c44b6e8cd8b7fd56b3e015'),
    ('kr8_feed_vote_cards', '37c5403d3efb31e2979a1b0ccabf19b9'),
    ('kr8_feed_new_faces', '987d260c2afaa21070b2eae1eb05d396'),
    ('kr8_profile', 'df98e7d9a03082e046ee9c7680698636'),
    ('kr8_member_photos', '986805217450f0bc9820b67a87eb3792'),
    ('kr8_meet_faces', '0779990e0405dbe7b9b39bd2f85086ab'),
    ('kr8_tot_reveal', 'e0e30147c72685083ce388589c20973d'),
    ('kr8_tot_hello_target', 'b262fe7291ca43667c0f5acb0d5c656f'),
    ('kr8_board_peek', '9e3b994b43a9576e5e1464263ca04a93'),
    ('kr8_host_of_week', 'c5fc2ca36ea6720cbbfe7f6b00683ec7'),
    ('kr8_ref_card', 'f5f890d795598963f32bcd273bc3e462'),
    ('kr8_first_hello_target', '9935ebfa00d15a0df1e9fc7ccb3079d2'),
    ('kr8_top10', '08b4287397c2cce7790ac6e984ec607b'),
    ('kr8_board_photos', '2f37f0e00eea30548f79174c99937e53'),
    ('kr8_daily_top', '423386c46ca26de3a9798e1e8f64e02d'),
    ('kr8_last_week_top3', 'a77b135ad4b5ad4a66ab5faf442f2209'),
    ('kr8_newcomers_board', 'db776a17cf14229e365d69fd92b08ecd'),
    ('kr8_recent_claims', '197b1fb7f1868d322c3a0fdd06a987e5'),
    ('kr8_inbox', '1e2ac1c3eede76c2e2b6a0881d636adc'),
    ('kr8_reel_people', '62217eac368293b067912708d99e8363'),
    ('kr8_follow_list', 'ed3450cba61602c69c99be4e3b6d167f'),
    ('kr8_my_activity', 'd3baabaf7b8af598d8f6c4e467f7b437'),
    ('kr8_my_blocks', '7fd88b779bda6f3ee69f87be4e764ffd'),
    ('kr8_tag_candidates', '875c38e0e91df7da96e3a1fae695e27f'),
    ('kr8_onb_follow_suggest', 'e4b1d6005542106d38f005b948029fa0'),
    ('kr8_onb_alike', '289906737533b444db1b7059d4c60431'),
    ('kr8_task_vote_who', 'd9df978366b64d981a40aa5c86fcec29'),
    ('kr8_treasure_picks', '9520f2bd2be237b3f934852797c417b8'),
    ('kr8_bestie_state', '3bced2e35356af4ee109906e36c238f6'),
    ('kr8_twin_threads', '10aa816708ee986723d5419f3a2a46f9')) v(fn, h) loop
    select md5(pg_get_functiondef(p.oid)) into cur from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.proname = r.fn and p.prokind = 'f';
    if cur is distinct from r.h then raise exception 'm312 UNDO: % is not the text this file was built from (changed since 5 Dec?). Nothing applied.', r.fn; end if;
  end loop;
end $guard$;


-- kr8_people
CREATE OR REPLACE FUNCTION public.kr8_people(p_limit integer DEFAULT 60)
 RETURNS TABLE(user_id uuid, first_name text, photo text, langs text[], bio text, area text, who text, here boolean, verified boolean)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select m.user_id, m.first_name, m.photo, m.langs, m.bio, m.area, m.who,
         coalesce(m.here_until > now(), false), m.verified
  from public.kr8_members m
  cross join (select auth.uid() is not null and public.kr8_is_admin() as yes) adm          -- 0077
  where auth.uid() is not null
    and (exists (select 1 from public.kr8_members me where me.user_id = auth.uid()) or adm.yes)
    and m.user_id is distinct from auth.uid()
    and not public.kr8_is_blocked(auth.uid(), m.user_id)
    -- m210: an unchecked member is listed (verified = false → no ✓)
    and public.kr8_fake_level(m.user_id) <> 'red'                                          /*fake0124*/
    and (adm.yes or not public.kr8_minor_held(m.user_id))                                  -- 0151
    and (adm.yes or m.photo_check is distinct from 'no_face')                              -- 0162
    and not public.kr8_test_hidden(auth.uid(), m.user_id)   -- m225
    and (adm.yes or not coalesce(m.ghost, false))                                          -- m206: ghosts are not people
  order by public.kr8_people_score(m.user_id) desc, m.updated_at desc                      -- 0151
  limit least(greatest(coalesce(p_limit, 60), 1), 200)
$function$;

-- kr8_people_find
CREATE OR REPLACE FUNCTION public.kr8_people_find(p_show text DEFAULT NULL::text, p_online boolean DEFAULT false, p_more boolean DEFAULT false, p_new boolean DEFAULT false, p_clips boolean DEFAULT false, p_near boolean DEFAULT false, p_lang text DEFAULT NULL::text, p_int text DEFAULT NULL::text, p_q text DEFAULT NULL::text, p_q_ints text[] DEFAULT NULL::text[], p_who text DEFAULT NULL::text, p_have uuid[] DEFAULT NULL::uuid[], p_limit integer DEFAULT 60, p_offset integer DEFAULT 0)
 RETURNS TABLE(user_id uuid, first_name text, photo text, langs text[], bio text, area text, who text, here boolean, verified boolean, interests text[], reels integer, badges text[], last_rank integer, gender text, open_to text[], is_new boolean, active boolean, total integer)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare uid uuid := auth.uid(); adm boolean; myarea text; q text; lim int; off int;
begin
  if uid is null then raise exception 'unauthenticated'; end if;
  adm := public.kr8_is_admin();
  if not adm and not exists (select 1 from public.kr8_members me where me.user_id = uid) then return; end if;
  if p_show is not null and p_show not in ('female', 'male', 'kathoey') then raise exception 'KR8_BAD_FILTER'; end if;
  if p_who is not null and p_who not in ('local', 'traveller') then raise exception 'KR8_BAD_FILTER'; end if;
  lim := least(greatest(coalesce(p_limit, 60), 1), 100);
  off := least(greatest(coalesce(p_offset, 0), 0), 5000);
  q := nullif(lower(btrim(left(coalesce(p_q, ''), 60))), '');
  select lower(btrim(coalesce(me.area, ''))) into myarea from public.kr8_members me where me.user_id = uid;
  return query
  with base as (
    select m.*,
           (select count(*)::int from public.kr8_posts p where p.author = m.user_id and p.kind = 'reel' and not p.hidden and p.status = 'approved') as n_reels
    from public.kr8_members m
    where m.user_id is distinct from uid
      and not public.kr8_is_blocked(uid, m.user_id)
      and public.kr8_fake_level(m.user_id) <> 'red'                                   -- same exclusions as kr8_people
      and not public.kr8_minor_held(m.user_id)   -- m281: admin sees what members see (no under-18-hold cards)
      and m.photo_check is distinct from 'no_face'   -- m281: admin sees what members see (no faceless photos)
      and not public.kr8_test_hidden(uid, m.user_id)
      and not coalesce(m.ghost, false)   -- m281: admin sees what members see (no ghosts)
      and (p_show is null or coalesce((select pg.gender from public.kr8_people_gender pg where pg.user_id = m.user_id), case when m.show_gender then m.gender end) = p_show)   -- m280: search-only gender (own, photo >=95%, or admin pick); never returned
      and (p_who is null or m.who = p_who)
      and (not coalesce(p_online, false) or m.here_until > now() or m.last_active_at > now() - interval '10 minutes')
      and (not coalesce(p_more, false) or 'more' = any(coalesce(m.open_to, '{}')))
      and (not coalesce(p_new, false) or m.created_at > now() - interval '7 days')
      and (not coalesce(p_near, false) or myarea = '' or lower(btrim(coalesce(m.area, ''))) = myarea)
      and (p_lang is null or exists (select 1 from unnest(coalesce(m.langs, '{}')) l where upper(l) = upper(p_lang)))
      and (p_int is null or p_int = any(coalesce(m.interests, '{}')))
      and (q is null or position(q in lower(coalesce(m.first_name, ''))) > 0 or position(q in lower(coalesce(m.bio, ''))) > 0
           or position(q in lower(array_to_string(coalesce(m.langs, '{}'), ' · '))) > 0
           or coalesce(m.interests, '{}') && coalesce(p_q_ints, '{}'))
  ), f as (
    select b.*, count(*) over () as n from base b where not coalesce(p_clips, false) or b.n_reels > 0
  )
  select f.user_id, f.first_name,
         case when f.user_id = any(coalesce(p_have, '{}')) then null else f.photo end,
         f.langs, f.bio, f.area, f.who, coalesce(f.here_until > now(), false), f.verified,
         coalesce(f.interests, '{}'), f.n_reels,
         coalesce((select array_agg(b.badge order by b.granted_at) from public.kr8_member_badges b where b.user_id = f.user_id), '{}'),
         (select w.rank from public.kr8_week_results w where w.member_id = f.user_id and not w.is_test and w.rank between 1 and 8
            and w.week = (select max(x.week) from public.kr8_week_results x where not x.is_test) limit 1),
         case when f.show_gender then f.gender end,
         coalesce(f.open_to, '{}'), coalesce(f.created_at > now() - interval '7 days', false),
         coalesce(f.last_active_at > now() - interval '10 minutes', false), f.n::int
  from f
  order by public.kr8_people_score(f.user_id) desc, f.updated_at desc
  limit lim offset off;
end $function$;

-- kr8_people_find2
CREATE OR REPLACE FUNCTION public.kr8_people_find2(p_show text DEFAULT NULL::text, p_online boolean DEFAULT false, p_more boolean DEFAULT false, p_new boolean DEFAULT false, p_clips boolean DEFAULT false, p_near boolean DEFAULT false, p_lang text DEFAULT NULL::text, p_int text DEFAULT NULL::text, p_q text DEFAULT NULL::text, p_q_ints text[] DEFAULT NULL::text[], p_who text DEFAULT NULL::text, p_have uuid[] DEFAULT NULL::uuid[], p_limit integer DEFAULT 60, p_offset integer DEFAULT 0, p_only uuid[] DEFAULT NULL::uuid[], p_ids_only boolean DEFAULT false)
 RETURNS TABLE(user_id uuid, first_name text, photo text, langs text[], bio text, area text, who text, here boolean, verified boolean, interests text[], reels integer, badges text[], last_rank integer, gender text, open_to text[], is_new boolean, active boolean, total integer)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare uid uuid := auth.uid(); adm boolean; myarea text; q text; lim int; off int;
begin
  if uid is null then raise exception 'unauthenticated'; end if;
  adm := public.kr8_is_admin();
  if not adm and not exists (select 1 from public.kr8_members me where me.user_id = uid) then return; end if;
  if p_show is not null and p_show not in ('female', 'male', 'kathoey') then raise exception 'KR8_BAD_FILTER'; end if;
  if p_who is not null and p_who not in ('local', 'traveller') then raise exception 'KR8_BAD_FILTER'; end if;
  lim := case when coalesce(p_ids_only, false) then 2000 else least(greatest(coalesce(p_limit, 60), 1), 100) end;   -- m277: the id list comes whole
  off := least(greatest(coalesce(p_offset, 0), 0), 5000);
  q := nullif(lower(btrim(left(coalesce(p_q, ''), 60))), '');
  select lower(btrim(coalesce(me.area, ''))) into myarea from public.kr8_members me where me.user_id = uid;
  return query
  with base as (
    select m.*,
           (select count(*)::int from public.kr8_posts p where p.author = m.user_id and p.kind = 'reel' and not p.hidden and p.status = 'approved') as n_reels
    from public.kr8_members m
    where m.user_id is distinct from uid
      and (p_only is null or m.user_id = any(p_only))   -- m277: one page of a frozen id list
      and not public.kr8_is_blocked(uid, m.user_id)
      and public.kr8_fake_level(m.user_id) <> 'red'                                   -- same exclusions as kr8_people
      and not public.kr8_minor_held(m.user_id)   -- m281: admin sees what members see (no under-18-hold cards)
      and m.photo_check is distinct from 'no_face'   -- m281: admin sees what members see (no faceless photos)
      and not public.kr8_test_hidden(uid, m.user_id)
      and not coalesce(m.ghost, false)   -- m281: admin sees what members see (no ghosts)
      and (p_show is null or coalesce((select pg.gender from public.kr8_people_gender pg where pg.user_id = m.user_id), case when m.show_gender then m.gender end) = p_show)   -- m280: search-only gender (own, photo >=95%, or admin pick); never returned
      and (p_who is null or m.who = p_who)
      and (not coalesce(p_online, false) or m.here_until > now() or m.last_active_at > now() - interval '10 minutes')
      and (not coalesce(p_more, false) or 'more' = any(coalesce(m.open_to, '{}')))
      and (not coalesce(p_new, false) or m.created_at > now() - interval '7 days')
      and (not coalesce(p_near, false) or myarea = '' or lower(btrim(coalesce(m.area, ''))) = myarea)
      and (p_lang is null or exists (select 1 from unnest(coalesce(m.langs, '{}')) l where upper(l) = upper(p_lang)))
      and (p_int is null or p_int = any(coalesce(m.interests, '{}')))
      and (q is null or position(q in lower(coalesce(m.first_name, ''))) > 0 or position(q in lower(coalesce(m.bio, ''))) > 0
           or position(q in lower(array_to_string(coalesce(m.langs, '{}'), ' · '))) > 0
           or coalesce(m.interests, '{}') && coalesce(p_q_ints, '{}'))
  ), f as (
    select b.*, count(*) over () as n from base b where not coalesce(p_clips, false) or b.n_reels > 0
  )
  select f.user_id, case when coalesce(p_ids_only, false) then null else f.first_name end,
         case when coalesce(p_ids_only, false) or f.user_id = any(coalesce(p_have, '{}')) then null else f.photo end,
         f.langs, f.bio, f.area, f.who, coalesce(f.here_until > now(), false), f.verified,
         coalesce(f.interests, '{}'), f.n_reels,
         coalesce((select array_agg(b.badge order by b.granted_at) from public.kr8_member_badges b where b.user_id = f.user_id), '{}'),
         (select w.rank from public.kr8_week_results w where w.member_id = f.user_id and not w.is_test and w.rank between 1 and 8
            and w.week = (select max(x.week) from public.kr8_week_results x where not x.is_test) limit 1),
         case when f.show_gender then f.gender end,
         coalesce(f.open_to, '{}'), coalesce(f.created_at > now() - interval '7 days', false),
         coalesce(f.last_active_at > now() - interval '10 minutes', false), f.n::int
  from f
  order by case when p_only is not null then array_position(p_only, f.user_id) end,   -- m277: keep the frozen order
           coalesce(f.verified, false) desc, public.kr8_aura(f.user_id) desc, (f.photo is null) asc,   -- m282: aura after face-checked (f.who = 'traveller') asc,   -- m276: face-checked first; stable for paging
           public.kr8_people_score(f.user_id) desc, f.updated_at desc, f.user_id
  limit lim offset off;
end $function$;

-- kr8_people_peek
CREATE OR REPLACE FUNCTION public.kr8_people_peek(p_show text DEFAULT NULL::text, p_who text DEFAULT NULL::text, p_lang text DEFAULT NULL::text, p_int text DEFAULT NULL::text, p_limit integer DEFAULT 60, p_offset integer DEFAULT 0, p_new boolean DEFAULT false, p_q text DEFAULT NULL::text, p_q_ints text[] DEFAULT NULL::text[], p_have uuid[] DEFAULT NULL::uuid[])
 RETURNS TABLE(user_id uuid, first_name text, photo text, area text, langs text[], who text, verified boolean, interests text[], gender text, is_new boolean)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare lim int; off int; q text; lng text; itr text; have uuid[]; qi text[];
begin
  if p_show is not null and p_show not in ('female', 'male', 'kathoey') then raise exception 'KR8_BAD_FILTER'; end if;
  if p_who is not null and p_who not in ('local', 'traveller') then raise exception 'KR8_BAD_FILTER'; end if;
  lim := least(greatest(coalesce(p_limit, 60), 1), 60);
  off := least(greatest(coalesce(p_offset, 0), 0), 600);
  q   := nullif(lower(btrim(left(coalesce(p_q, ''), 40))), '');
  lng := nullif(upper(btrim(left(coalesce(p_lang, ''), 8))), '');
  itr := nullif(btrim(left(coalesce(p_int, ''), 40)), '');
  have := (coalesce(p_have, '{}'::uuid[]))[1:400];
  qi := (select coalesce(array_agg(left(x, 40)), '{}') from unnest((coalesce(p_q_ints, '{}'::text[]))[1:20]) x);
  return query
  select m.user_id, m.first_name,
         case when m.user_id = any(have) then null else m.photo end,
         m.area, coalesce(m.langs, '{}'), m.who, true,
         (case when itr is not null and itr = any(coalesce(m.interests, '{}'))
               then array[itr] || array_remove(coalesce(m.interests, '{}'), itr) else coalesce(m.interests, '{}') end)[1:3],
         case when m.show_gender then m.gender end,
         coalesce(m.created_at > now() - interval '7 days', false)
    from public.kr8_members m
   where coalesce(m.verified, false)
     and coalesce(m.promo_ok, false)
     and not coalesce(m.ghost, false)
     and m.member_no is distinct from 98
     and m.photo_check is distinct from 'no_face'
     and length(coalesce(m.photo, '')) between 1 and 150000
     and coalesce(btrim(m.first_name), '') <> ''
     and not exists (select 1 from public.kr8_team_accounts t where t.user_id = m.user_id)
     and not exists (select 1 from public.kr8_prize_bans b where b.user_id = m.user_id and b.scope = 'all')
     and not public.kr8_minor_held(m.user_id)
     and not public.kr8_is_test_member(m.user_id)
     and public.kr8_fake_level(m.user_id) <> 'red'
     and (p_show is null or (m.show_gender and m.gender = p_show))
     and (p_who is null or m.who = p_who)
     and (not coalesce(p_new, false) or m.created_at > now() - interval '7 days')
     and (lng is null or exists (select 1 from unnest(coalesce(m.langs, '{}')) l where upper(l) = lng))
     and (itr is null or itr = any(coalesce(m.interests, '{}')))
     and (q is null or position(q in lower(m.first_name)) > 0 or coalesce(m.interests, '{}') && qi)
   order by public.kr8_aura(m.user_id) desc, (m.who = 'traveller') asc, public.kr8_people_score(m.user_id) desc, m.updated_at desc, m.user_id
   limit lim offset off;
end $function$;

-- kr8_feed
CREATE OR REPLACE FUNCTION public.kr8_feed(p_area text DEFAULT NULL::text, p_limit integer DEFAULT 40)
 RETURNS TABLE(id uuid, kind text, area text, body text, photo text, event_id text, here boolean, created_at timestamp with time zone, author_id uuid, author_name text, author_photo text, author_langs text[], author_who text, mine boolean, answers jsonb, video_path text, poster_path text, duration_ms integer, reel_status text, likes integer, liked boolean, saved boolean, views integer, ig_handle text, venue_id text, venue_name text, venue_name_th text, deal_id text, deal_en text, deal_th text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select p.id, p.kind, p.area, p.body, p.photo, p.event_id, coalesce(p.here_until > now(), false), p.created_at,
         case when auth.uid() is null then null else p.author end,
         m.first_name,
         case when auth.uid() is null then null else m.photo end,
         m.langs, m.who, p.author = auth.uid(),
         coalesce((select jsonb_agg(jsonb_build_object('id', a.id, 'body', a.body, 'name', am.first_name, 'who', am.who,
                                                       'photo', case when auth.uid() is null then null else am.photo end)
                                    order by a.created_at)
                   from public.kr8_answers a join public.kr8_members am on am.user_id = a.author
                   where a.post_id = p.id and (auth.uid() is null or not public.kr8_is_blocked(auth.uid(), a.author))), '[]'::jsonb),
         p.video_path, p.poster_path, p.duration_ms, case when p.kind = 'reel' then p.status end,
         p.likes_count,
         exists (select 1 from public.kr8_post_likes l where l.post_id = p.id and l.user_id = auth.uid()),
         exists (select 1 from public.kr8_post_saves s where s.post_id = p.id and s.user_id = auth.uid()),
         case when p.author = auth.uid() or adm.yes then p.views_count end,   -- views: creator + team only
         case when public.kr8_face_gate(auth.uid()) then null else m.ig_handle end,   -- m207
         v.id, v.name, v.name_th, t.id, t.deal_en, t.deal_th
  from public.kr8_posts p join public.kr8_members m on m.user_id = p.author
  cross join (select public.kr8_is_admin() as yes) adm
  left join public.kr8_venues v on v.id = p.venue_id and v.status = 'live'
  left join lateral (select t.id, t.deal_en, t.deal_th from public.kr8_treats t
                     where t.venue_id = v.id and t.active and (t.ends_at is null or t.ends_at > now())
                     order by t.created_at desc limit 1) t on true
  where not p.hidden
    and (p.kind <> 'reel' or p.status = 'approved' or (p.status = 'pending' and p.author = auth.uid()))
    and (p.kind not in ('reel', 'photo') or not coalesce(p.feed_off, false) or p.author = auth.uid())   -- m226: a photo is on the feed only after the founder taps Feed   -- 0147 Hide from feed
    and (p.author = auth.uid() or not public.kr8_minor_held(p.author))   -- 0151
    and (p.author = auth.uid() or (not coalesce(m.ghost, false) and not public.kr8_is_test_member(p.author)))   -- 0193: never test / paused cards (signed-out fallback too)
    and p.kind = 'reel'   -- m251 (28 Nov): main Feed = Reels only, photos on profiles. Was: p.kind <> 'ask'  -- 0057: questions live in kr8_ask_feed; without this they would push Reels out of the 40-row feed
    and p.created_at > now() - interval '14 days'
    and (p_area is null or p.area = p_area)
    and (auth.uid() is null or not public.kr8_is_blocked(auth.uid(), p.author))
    and (auth.uid() is null or not exists (select 1 from public.kr8_post_hidden h where h.user_id = auth.uid() and h.post_id = p.id))
  order by p.created_at desc
  limit least(greatest(coalesce(p_limit, 40), 1), 100)
$function$;

-- kr8_feed_ranked
CREATE OR REPLACE FUNCTION public.kr8_feed_ranked(p_area text DEFAULT NULL::text, p_limit integer DEFAULT 40, p_offset integer DEFAULT 0, p_seed text DEFAULT NULL::text)
 RETURNS TABLE(id uuid, kind text, area text, body text, photo text, event_id text, here boolean, created_at timestamp with time zone, author_id uuid, author_name text, author_photo text, author_langs text[], author_who text, mine boolean, answers jsonb, video_path text, poster_path text, duration_ms integer, reel_status text, likes integer, liked boolean, saved boolean, views integer, ig_handle text, venue_id text, venue_name text, venue_name_th text, deal_id text, deal_en text, deal_th text, rank integer)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select p.id, p.kind, p.area, p.body, p.photo, p.event_id, coalesce(p.here_until > now(), false), p.created_at,
         case when auth.uid() is null then null else p.author end,
         m.first_name,
         case when auth.uid() is null then null else m.photo end,
         m.langs, m.who, p.author = auth.uid(),
         coalesce((select jsonb_agg(jsonb_build_object('id', a.id, 'body', a.body, 'name', am.first_name, 'who', am.who,
                                                       'photo', case when auth.uid() is null then null else am.photo end)
                                    order by a.created_at)
                   from public.kr8_answers a join public.kr8_members am on am.user_id = a.author
                   where a.post_id = p.id and (auth.uid() is null or not public.kr8_is_blocked(auth.uid(), a.author))), '[]'::jsonb),
         p.video_path, p.poster_path, p.duration_ms, case when p.kind = 'reel' then p.status end,
         p.likes_count,
         exists (select 1 from public.kr8_post_likes l where l.post_id = p.id and l.user_id = auth.uid()),
         exists (select 1 from public.kr8_post_saves s where s.post_id = p.id and s.user_id = auth.uid()),
         case when p.author = auth.uid() or adm.yes then p.views_count end,   -- views: creator + team only
         case when public.kr8_face_gate(auth.uid()) then null else m.ig_handle end,   -- m207
         v.id, v.name, v.name_th, t.id, t.deal_en, t.deal_th,
         o.pos
  from public.kr8_feed_order(p_area, p_seed) o
  join public.kr8_posts p on p.id = o.post_id
  join public.kr8_members m on m.user_id = p.author
  cross join (select public.kr8_is_admin() as yes) adm
  left join public.kr8_venues v on v.id = p.venue_id and v.status = 'live'
  left join lateral (select t.id, t.deal_en, t.deal_th from public.kr8_treats t
                     where t.venue_id = v.id and t.active and (t.ends_at is null or t.ends_at > now())
                     order by t.created_at desc limit 1) t on true
  order by coalesce(m.verified, false) desc, o.pos
  offset greatest(coalesce(p_offset, 0), 0)
  limit least(greatest(coalesce(p_limit, 40), 1), 100)
$function$;

-- kr8_feed_vote_cards
CREATE OR REPLACE FUNCTION public.kr8_feed_vote_cards(p_limit integer DEFAULT 6)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare uid uuid := auth.uid(); n int; out_ jsonb;
begin
  if uid is null then raise exception 'KR8_SIGN_IN'; end if;
  n := least(greatest(coalesce(p_limit, 6), 1), 12);
  select coalesce(jsonb_agg(q.j order by q.created_at desc), '[]'::jsonb) into out_
  from (
    select p.created_at, jsonb_build_object(
             'id', p.id, 'body', p.body, 'details', p.ask_details, 'official', public.kr8_is_team(p.author), 'at', p.created_at,
             'answers', (select count(*) from public.kr8_ask_answers a where a.post_id = p.id and a.parent_id is null and public.kr8_ask_a_ok(uid, a.id)),
             'voters', (select count(distinct v.user_id) from public.kr8_ask_votes v join public.kr8_ask_answers a on a.id = v.target_id
                         where v.target_kind = 'a' and v.value = 1 and a.post_id = p.id and a.parent_id is null),
             'top', (select jsonb_agg(t.j order by t.score desc, t.created_at) from (
                       select a.score, a.created_at, jsonb_build_object('id', a.id, 'body', left(a.body, 180), 'score', a.score,
                                'name', case when public.kr8_is_team(a.author) then 'Kring Team' else am.first_name end,
                                'photo', case when public.kr8_is_team(a.author) then null else nullif(am.photo, '') end) j
                       from public.kr8_ask_answers a join public.kr8_members am on am.user_id = a.author
                       where a.post_id = p.id and a.parent_id is null and btrim(coalesce(a.body, '')) <> '' and a.author <> uid
                         and public.kr8_ask_a_ok(uid, a.id)
                       order by a.score desc, a.created_at
                       limit 3) t)) j
    from public.kr8_posts p
    where p.kind = 'ask' and public.kr8_ask_q_ok(uid, p.id)
      -- skip what this member already took part in: answered, or voted on the question or any of its answers
      and not exists (select 1 from public.kr8_ask_answers a where a.post_id = p.id and a.author = uid)
      and not exists (select 1 from public.kr8_ask_votes v where v.user_id = uid and v.target_kind = 'q' and v.target_id = p.id)
      and not exists (select 1 from public.kr8_ask_votes v join public.kr8_ask_answers a on a.id = v.target_id
                      where v.user_id = uid and v.target_kind = 'a' and a.post_id = p.id)
      -- a vote needs a real choice: at least 2 answers from other members
      and (select count(*) from public.kr8_ask_answers a where a.post_id = p.id and a.parent_id is null and a.author <> uid
             and btrim(coalesce(a.body, '')) <> '' and public.kr8_ask_a_ok(uid, a.id)) >= 2
    order by p.created_at desc
    limit n
  ) q;
  return out_;
end $function$;

-- kr8_feed_new_faces
CREATE OR REPLACE FUNCTION public.kr8_feed_new_faces(p_hours integer DEFAULT 24)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare uid uuid := auth.uid(); h int; reels jsonb; ans jsonb;
begin
  if uid is null then raise exception 'KR8_SIGN_IN'; end if;
  h := least(greatest(coalesce(p_hours, 24), 1), 168);
  -- first approved Reel of each member; it counts as new for h hours from its approval
  with firsts as (
    select distinct on (p.author) p.id, p.author, p.created_at, coalesce(p.reviewed_at, p.created_at) appr, p.poster_path, p.video_path,
           p.body, p.likes_count, p.feed_off
    from public.kr8_posts p
    where p.kind = 'reel' and p.status = 'approved' and not coalesce(p.hidden, false)
    order by p.author, p.created_at, p.id
  )
  select coalesce(jsonb_agg(x.j order by x.appr desc), '[]'::jsonb) into reels
  from (
    select f.appr, jsonb_build_object('k', 'reel', 'id', f.id, 'author_id', f.author, 'name', m.first_name,
             'photo', nullif(m.photo, ''), 'poster_path', f.poster_path, 'video_path', f.video_path, 'body', f.body,
             'likes', coalesce(f.likes_count, 0), 'mine', f.author = uid, 'verified', coalesce(m.verified, false),
             'liked', exists (select 1 from public.kr8_post_likes l where l.post_id = f.id and l.user_id = uid),
             'saved', exists (select 1 from public.kr8_post_saves s where s.post_id = f.id and s.user_id = uid),
             'at', f.appr) j
    from firsts f join public.kr8_members m on m.user_id = f.author
    where f.appr > now() - make_interval(hours => h)
      and not coalesce(f.feed_off, false)
      and not coalesce(m.ghost, false) and not public.kr8_is_team(f.author)
      and not public.kr8_minor_held(f.author) and not public.kr8_test_hidden(uid, f.author)
      and not public.kr8_is_blocked(uid, f.author)
      and not exists (select 1 from public.kr8_post_hidden hh where hh.user_id = uid and hh.post_id = f.id)
      and not exists (select 1 from public.kr8_reports r where r.post_id = f.id and r.handled_at is null)
    order by f.appr desc
    limit 15
  ) x;

  -- first Ask BKK answer of each member (text only; a photo-only answer may still be waiting for its check)
  with firsts as (
    select distinct on (a.author) a.id, a.post_id, a.author, a.body, a.created_at, a.hidden
    from public.kr8_ask_answers a
    order by a.author, a.created_at, a.id
  )
  select coalesce(jsonb_agg(x.j order by x.created_at desc), '[]'::jsonb) into ans
  from (
    select f.created_at, jsonb_build_object('k', 'ans', 'id', f.id, 'post_id', f.post_id, 'author_id', f.author,
             'name', m.first_name, 'photo', nullif(m.photo, ''), 'body', left(f.body, 140), 'mine', f.author = uid,
             'verified', coalesce(m.verified, false), 'at', f.created_at) j
    from firsts f join public.kr8_members m on m.user_id = f.author
    where f.created_at > now() - make_interval(hours => h)
      and not f.hidden and btrim(coalesce(f.body, '')) <> ''
      and not coalesce(m.ghost, false) and not public.kr8_is_team(f.author)
      and not public.kr8_minor_held(f.author) and not public.kr8_test_hidden(uid, f.author)
      and public.kr8_ask_a_ok(uid, f.id) and public.kr8_ask_q_ok(uid, f.post_id)
      -- one tile per person: someone who also has a new Reel shows with the Reel
      and not exists (select 1 from jsonb_array_elements(reels) r where (r->>'author_id')::uuid = f.author)
    order by f.created_at desc
    limit 6
  ) x;

  return jsonb_build_object('hours', h, 'items', reels || ans);
end $function$;

-- kr8_profile
CREATE OR REPLACE FUNCTION public.kr8_profile(p_user uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare uid uuid := auth.uid(); tgt uuid := coalesce(p_user, auth.uid()); m public.kr8_members; r jsonb; gated boolean;
begin
  if tgt is null then raise exception 'KR8_SIGN_IN'; end if;
  select * into m from public.kr8_members where user_id = tgt;
  if m.user_id is null or (uid is not null and tgt <> uid and public.kr8_is_blocked(uid, tgt)) then raise exception 'KR8_NO_PERSON'; end if;
  gated := public.kr8_face_gate(uid);   -- m207: an unchecked viewer sees no socials, not even on their own card's screen
  select jsonb_build_object(
    'user_id', m.user_id, 'first_name', m.first_name,
    'photo', case when uid is null then null else m.photo end,
    'langs', m.langs, 'bio', m.bio, 'area', m.area, 'who', m.who, 'verified', m.verified,
    'ig_handle', case when gated and tgt <> uid then null else m.ig_handle end,
    'interests', m.interests, 'member_no', 'KR ' || lpad(((('x' || substr(md5(m.user_id::text), 1, 8))::bit(32)::bigint % 9000) + 1000)::text, 4, '0'),
    'online', case when uid is null then null else coalesce(m.last_active_at > now() - interval '5 minutes', false) end,
    'here', case when uid is null then null else coalesce(m.here_until > now(), false) end,
    'mine', uid is not null and tgt = uid,
    -- m207: the app reads this to show "you are hidden" on the member's own profile
    'gated', case when uid is not null and tgt = uid then gated end,
    'level', public.kr8_level_of(tgt),
    'followers', (select count(*) from public.kr8_follows f where f.followee = tgt),
    'following', (select count(*) from public.kr8_follows f where f.follower = tgt),
    'likes', (select coalesce(sum(p.likes_count), 0) from public.kr8_posts p where p.author = tgt and p.kind = 'reel' and not p.hidden),
    'gifts', (select count(*) from public.kr8_reel_awards a join public.kr8_posts p on p.id = a.reel_id where p.author = tgt),
    'i_follow', uid is not null and exists (select 1 from public.kr8_follows f where f.follower = uid and f.followee = tgt),
    'follows_me', uid is not null and exists (select 1 from public.kr8_follows f where f.follower = tgt and f.followee = uid),
    'reels', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'poster_path', p.poster_path, 'likes', p.likes_count,
                                                           'status', p.status) order by p.created_at desc)
                       from (select * from public.kr8_posts p where p.author = tgt and p.kind = 'reel' and not p.hidden
                               and (p.status = 'approved' or (uid is not null and tgt = uid))
                             order by p.created_at desc limit 12) p), '[]'::jsonb),
    -- 0184: the member keeps the followers / following lists to themself (the counts stay)
    'lists_private', coalesce(m.lists_private, false),
    -- 0251: profile builder step 6 (one question + the member's answer)
    'qa_q', m.qa_q, 'qa_answer', m.qa_answer,
    -- m211: profile badges
    'badges', coalesce((select jsonb_agg(b.badge order by b.granted_at) from public.kr8_member_badges b where b.user_id = tgt), '[]'::jsonb),
    'last_week', (select jsonb_build_object('rank', w.rank, 'week', w.week, 'week_no', extract(week from w.week)::int)
                    from public.kr8_week_results w
                   where w.member_id = tgt and not w.is_test and w.rank between 1 and 8
                     and w.week = (select max(x.week) from public.kr8_week_results x where not x.is_test)
                   limit 1),
    -- m212: answer streak (consecutive Bangkok days with an Ask BKK answer or a This-or-That vote); the app shows it from 2 days
    'streak', public.kr8_onb_answer_streak(tgt),
    -- m256: People tab Variant B, what the member is open to (friends / chat / more)
    'open_to', coalesce(to_jsonb(m.open_to), '[]'::jsonb)
  ) into r;
  return r;
end $function$;

-- kr8_member_photos
CREATE OR REPLACE FUNCTION public.kr8_member_photos(p_user uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'KR8_SIGN_IN'; end if;
  if p_user <> uid and (public.kr8_is_blocked(uid, p_user) or public.kr8_test_hidden(uid, p_user) or public.kr8_minor_held(p_user)) then return '[]'::jsonb; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'photo', p.photo, 'body', p.body, 'at', p.created_at, 'likes', p.likes_count,
           'feed', not coalesce(p.feed_off, false), 'reason', case when p_user = uid and p.feed_off_reason like 'q:%' then substr(p.feed_off_reason, 3) end,
           'liked', exists (select 1 from public.kr8_post_likes l where l.post_id = p.id and l.user_id = uid),
           'saved', exists (select 1 from public.kr8_post_saves s where s.post_id = p.id and s.user_id = uid),
           'comments', (select count(*)::int from public.kr8_reel_comments c where c.post_id = p.id and public.kr8_comment_shown(c.id)),
           'place', (select jsonb_build_object('en', pl.name_en, 'th', pl.name_th) from public.kr8_post_places pp join public.kr8_places pl on pl.id = pp.place_id where pp.post_id = p.id limit 1))
           order by p.created_at desc)
     from (select * from public.kr8_posts p where p.author = p_user and p.kind = 'photo' and not p.hidden and p.status = 'approved' order by p.created_at desc limit 30) p), '[]'::jsonb);
end $function$;

-- kr8_meet_faces
CREATE OR REPLACE FUNCTION public.kr8_meet_faces(p_seed integer DEFAULT 0)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  with ok as (
    select m.photo, m.gender, m.last_active_at,
           row_number() over (partition by (m.gender = 'male') order by (m.last_active_at > now() - interval '24 hours') desc nulls last,
                              md5(m.user_id::text || coalesce(p_seed, 0)::text)) as g_rank,
           row_number() over (order by (m.last_active_at > now() - interval '24 hours') desc nulls last, md5(m.user_id::text || coalesce(p_seed, 0)::text)) as any_rank
      from public.kr8_members m
     where coalesce(m.verified, false) and not coalesce(m.ghost, false) and coalesce(m.promo_ok, false) and m.member_no is distinct from 98
       and not public.kr8_minor_held(m.user_id) and length(coalesce(m.photo, '')) between 1 and 150000 and coalesce(btrim(m.first_name), '') <> ''
       and not exists (select 1 from public.kr8_prize_bans b where b.user_id = m.user_id and b.scope = 'all')
  ), pick as (
    select *, case when gender = 'male' and g_rank <= 2 then 0 when gender = 'female' and g_rank <= 3 then 1 else 2 end as tier from ok
  ), five as (
    select photo, (last_active_at > now() - interval '10 minutes') as online from pick order by tier, any_rank limit 5
  )
  select coalesce(jsonb_agg(jsonb_build_object('photo', photo, 'online', coalesce(online, false)) order by random()), '[]'::jsonb) from five
$function$;

-- kr8_tot_reveal
CREATE OR REPLACE FUNCTION public.kr8_tot_reveal()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  today date := public.kr8_bkk_day();
  d date;
  v public.kr8_task_votes;
  pa int; pb int; n int := 0;
  seed text := to_char(date_trunc('hour', now()), 'YYYYMMDDHH24');
  tw jsonb := '{}'::jsonb; s text; k int;
  line jsonb := '{}'::jsonb;
begin
  -- the question: today's if both sides have >= 3 members who may appear, else the newest such pair question (30 days)
  select q.day into d from (
    select p.day, count(*) filter (where p.pick = 'a') na, count(*) filter (where p.pick = 'b') nb
      from public.kr8_task_vote_picks p
      join public.kr8_tot_reveal_pool() e on e.user_id = p.member_id
      join public.kr8_task_votes t on t.day = p.day
     where p.day between today - 30 and today and t.kind = 'pair'
       and coalesce(t.q_en, '') <> '' and coalesce(t.q_th, '') <> '' and coalesce(t.a_img, '') <> '' and coalesce(t.b_img, '') <> ''
     group by p.day) q
   where q.na >= 3 and q.nb >= 3
   order by (q.day = today) desc, q.day desc
   limit 1;

  if d is null then
    -- nobody to reveal: today's plain question (same shape as kr8_tot_public, reveal = false), or nothing
    select * into v from public.kr8_task_votes where day = today;
    if v.day is null or v.kind <> 'pair' then return null; end if;
    select count(*)::int into n from public.kr8_task_vote_picks p where p.day = today;
    return jsonb_build_object('day', today, 'live', true, 'reveal', false, 'q_en', v.q_en, 'q_th', v.q_th, 'a_en', v.a_en, 'a_th', v.a_th,
      'b_en', v.b_en, 'b_th', v.b_th, 'a_img', v.a_img, 'b_img', v.b_img, 'n', n, 'a_blur', '[]'::jsonb, 'b_blur', '[]'::jsonb);
  end if;

  select * into v from public.kr8_task_votes where day = d;
  select count(*) filter (where p.pick = 'a')::int, count(*) filter (where p.pick = 'b')::int into pa, pb
    from public.kr8_task_vote_picks p join public.kr8_members m on m.user_id = p.member_id
   where p.day = d and not coalesce(m.qa, false);
  if d = today then select count(*)::int into n from public.kr8_task_vote_picks p where p.day = today; end if;
  -- one word per side; 'split' when the smaller side has at least 40 %
  line := jsonb_build_object(
    'a', case when pa + pb = 0 or abs(pa - pb)::numeric / (pa + pb) <= 0.2 then 'split' when pa > pb then 'major' else 'minor' end,
    'b', case when pa + pb = 0 or abs(pa - pb)::numeric / (pa + pb) <= 0.2 then 'split' when pb > pa then 'major' else 'minor' end);

  foreach s in array array['a', 'b'] loop
    select count(*)::int into k from public.kr8_task_vote_picks p join public.kr8_tot_reveal_pool() e on e.user_id = p.member_id
     where p.day = d and p.pick = s;
    k := least(k, 4);
    tw := tw || jsonb_build_object(s, (
      select coalesce(jsonb_agg(case when x.rn = 1
               then jsonb_build_object('face', true, 'name', x.first, 'i', x.ini, 'area', x.area, 'photo', x.photo, 'blur', x.thumb,
                                       'k', md5(x.user_id::text || ':kr8tot:' || d::text))
               else jsonb_build_object('face', false, 'i', x.ini, 'area', x.area, 'blur', x.thumb) end order by x.rn), '[]'::jsonb)
        from (select e.*, row_number() over (order by
                  0.45 * coalesce(e.q, 0.5) + 0.40 * coalesce(e.fm, 0.6) + 0.15 * (e.last_active_at > now() - interval '7 days')::int
                  + 0.06 * get_byte(decode(md5(e.user_id::text || d::text || seed), 'hex'), 0) / 255.0 desc) rn
                from public.kr8_task_vote_picks p join public.kr8_tot_reveal_pool() e on e.user_id = p.member_id
               where p.day = d and p.pick = s) x
       where x.rn <= k));
  end loop;

  return jsonb_build_object('day', d, 'live', d = today, 'reveal', true, 'q_en', v.q_en, 'q_th', v.q_th, 'a_en', v.a_en, 'a_th', v.a_th,
    'b_en', v.b_en, 'b_th', v.b_th, 'a_img', v.a_img, 'b_img', v.b_img, 'n', n, 'a_blur', '[]'::jsonb, 'b_blur', '[]'::jsonb,
    'a_line', line->'a', 'b_line', line->'b', 'a_tw', tw->'a', 'b_tw', tw->'b');
end $function$;

-- kr8_tot_hello_target
CREATE OR REPLACE FUNCTION public.kr8_tot_hello_target(p_k text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare uid uuid := auth.uid(); r record;
begin
  if uid is null then raise exception 'unauthenticated'; end if;
  if p_k is null or length(p_k) <> 32 or p_k !~ '^[0-9a-f]{32}$' then return null; end if;
  select e.user_id, e.first, e.photo into r
    from public.kr8_task_vote_picks p join public.kr8_tot_reveal_pool() e on e.user_id = p.member_id
   where p.day between public.kr8_bkk_day() - 31 and public.kr8_bkk_day()
     and md5(e.user_id::text || ':kr8tot:' || p.day::text) = p_k
     and e.user_id is distinct from uid
     and not exists (select 1 from public.kr8_blocks b where (b.blocker = uid and b.blocked = e.user_id) or (b.blocker = e.user_id and b.blocked = uid))
   limit 1;
  if r.user_id is null then return null; end if;
  return jsonb_build_object('id', r.user_id, 'name', r.first, 'photo', r.photo);
end $function$;

-- kr8_board_peek
CREATE OR REPLACE FUNCTION public.kr8_board_peek()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare w0 timestamptz := public.kr8_week_start(now());
begin
  return jsonb_build_object(
    'ends_at', w0 + interval '7 days',
    'top', coalesce((
      select jsonb_agg(jsonb_build_object(
               'rank', x.rk, 'rings', x.rings, 'prize', public.kr8_prize_for(x.rk::int),
               'name', case when x.ok then left(split_part(btrim(x.first_name), ' ', 1), 18) end,
               'photo', case when x.ok then x.photo end) order by x.rk, x.rings desc)
        from (select b.rk, b.rings, m.first_name, m.photo,
                     (coalesce(m.verified, false)
                      and m.photo_check = 'ok'
                      and m.photo like 'data:image/%' and length(m.photo) <= 150000
                      and coalesce(btrim(m.first_name), '') <> ''
                      and coalesce(m.promo_ok, false)
                      and not coalesce(m.ghost, false)
                      and not coalesce(m.qa, false)
                      and m.member_no is distinct from 98
                      and not exists (select 1 from public.kr8_team_accounts t where t.user_id = m.user_id)
                      and not exists (select 1 from public.kr8_prize_bans pb where pb.user_id = m.user_id)
                      and not public.kr8_minor_held(m.user_id)) as ok
                from public.kr8_week_board_fast(w0, false) b
                join public.kr8_members m on m.user_id = b.member_id
               where b.rk <= 3 and b.rings > 0
               order by b.rk
               limit 3) x), '[]'::jsonb));
end $function$;

-- kr8_host_of_week
CREATE OR REPLACE FUNCTION public.kr8_host_of_week(p_seed integer DEFAULT 0, p_post uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare r jsonb;
begin
  with ok as (
    select m.user_id, m.member_no, m.first_name, m.photo
      from public.kr8_members m
     where coalesce(m.verified, false) and not coalesce(m.ghost, false) and coalesce(m.promo_ok, false)
       and m.member_no is distinct from 98
       and not public.kr8_minor_held(m.user_id)
       and length(coalesce(m.photo, '')) between 1 and 150000 and coalesce(btrim(m.first_name), '') <> ''
       and not exists (select 1 from public.kr8_protect_flags f where f.user_id = m.user_id and f.dismissed_at is null and f.severity <> 'grey')
       and not exists (select 1 from public.kr8_prize_bans b where b.user_id = m.user_id and b.scope = 'all')
  ), reel as (
    select distinct on (p.author) p.author, p.id as post_id, p.poster_path, p.video_path
      from public.kr8_posts p
     where p.kind = 'reel' and p.status = 'approved' and not coalesce(p.hidden, false) and not coalesce(p.feed_off, false)
       and p.member_deleted_at is null and p.poster_path is not null and p.video_path like '%.mp4'
       and (p_post is null or p.id = p_post)
     order by p.author, p.created_at desc
  ), pool as (
    select o.*, rl.post_id, rl.poster_path, rl.video_path, w.rk,
           row_number() over (order by w.rk) as n
      from ok o join reel rl on rl.author = o.user_id
      left join public.kr8_week_board_cache w on w.member_id = o.user_id and not w.is_test
     where p_post is not null or w.rk is not null
  ), pick as (
    select * from pool
     where case when p_post is not null then true else n <= 5 and n - 1 = abs(coalesce(p_seed, 0)) % least(5, (select count(*) from pool)) end
     limit 1
  ), f as (
    select fm.first_name, fm.photo, fm.created_at from public.kr8_members fm, pick u
     where lower(coalesce(fm.ref_code, '')) in ('k' || lpad(u.member_no::text, 5, '0'), 'host-' || u.member_no::text)
       and fm.user_id <> u.user_id and coalesce(fm.verified, false) and not coalesce(fm.ghost, false) and not public.kr8_minor_held(fm.user_id)
       and coalesce(fm.promo_ok, false) and fm.member_no is distinct from 98 and not exists (select 1 from public.kr8_prize_bans b where b.user_id = fm.user_id and b.scope = 'all')
       and length(coalesce(fm.photo, '')) between 1 and 150000 and coalesce(btrim(fm.first_name), '') <> ''
  )
  select jsonb_build_object('member_no', u.member_no, 'name', u.first_name, 'photo', u.photo, 'ref', 'host-' || u.member_no,
           'post_id', u.post_id, 'poster_path', u.poster_path, 'video_path', u.video_path,
           'friends', coalesce((select jsonb_agg(jsonb_build_object('name', x.first_name, 'photo', x.photo) order by x.created_at desc)
                                  from (select * from f order by created_at desc limit 2) x), '[]'::jsonb),
           'friends_n', (select count(*)::int from f))
    into r from pick u;
  return r;   -- null when nobody qualifies (the app then shows no landing)
end $function$;

-- kr8_ref_card
CREATE OR REPLACE FUNCTION public.kr8_ref_card(p_code text)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  with c as (select lower(btrim(coalesce(p_code, ''))) code),
  u as (
    select m.* from public.kr8_members m, c
     where m.member_no = (case when c.code ~ '^k[0-9]{5,7}$' then substring(c.code from 2)::int end)
        or m.user_id = (select r.user_id from public.kr8_ref_campaigns r where r.code = c.code)
     limit 1),
  -- m270 (screen 12 C): friends who already joined through this personal link. Public by design: first name + photo only,
  -- face-verified, visible, adult-cleared members; never anyone else.
  f as (
    select fm.first_name, fm.photo, fm.created_at from public.kr8_members fm, u
     where lower(coalesce(fm.ref_code, '')) ~ '^k0*[0-9]{1,7}$' and substring(lower(fm.ref_code) from 2)::int = u.member_no
       and fm.user_id <> u.user_id and coalesce(fm.verified, false) and not coalesce(fm.ghost, false) and not public.kr8_minor_held(fm.user_id)
       and length(coalesce(fm.photo, '')) between 1 and 150000 and coalesce(btrim(fm.first_name), '') <> '')
  select jsonb_build_object('name', u.first_name,
           'photo', case when length(coalesce(u.photo, '')) between 1 and 150000 then u.photo end,
           'friends', coalesce((select jsonb_agg(jsonb_build_object('name', x.first_name, 'photo', x.photo) order by x.created_at desc)
                                  from (select * from f order by created_at desc limit 2) x), '[]'::jsonb),
           'friends_n', (select count(*)::int from f))
    from u
   where coalesce(u.verified, false) and not coalesce(u.ghost, false) and not public.kr8_minor_held(u.user_id)
$function$;

-- kr8_first_hello_target
CREATE OR REPLACE FUNCTION public.kr8_first_hello_target()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare uid uuid := auth.uid(); inv uuid; m public.kr8_members;
begin
  if uid is null then raise exception 'KR8_SIGN_IN'; end if;
  inv := public.kr8_duo_inviter_of(uid);
  if inv is null or inv = uid then return null; end if;
  select * into m from public.kr8_members where user_id = inv;
  if m.user_id is null or not coalesce(m.verified, false) or coalesce(m.ghost, false) or public.kr8_minor_held(inv) or public.kr8_is_blocked(uid, inv) then return null; end if;
  if exists (select 1 from public.kr8_threads t where t.user_a = least(uid, inv) and t.user_b = greatest(uid, inv)) then return null; end if;
  return jsonb_build_object('id', m.user_id, 'name', m.first_name, 'photo', m.photo);
end $function$;

-- kr8_top10
CREATE OR REPLACE FUNCTION public.kr8_top10(p_period text DEFAULT 'today'::text, p_area text DEFAULT NULL::text)
 RETURNS TABLE(rank integer, reel_id uuid, user_id uuid, first_name text, photo text, area text, body text, venue_name text, poster_path text, points integer, prize text, is_me boolean)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare uid uuid := auth.uid();
begin
  if p_period not in ('today', 'week', 'area') then raise exception 'KR8_BAD_PERIOD'; end if;
  return query
    with b as (
      select wb.rk::int as rk, wb.member_id, wb.rings::int as rings, (wb.reels->>0)::uuid as rid
      from public.kr8_week_board_fast(public.kr8_week_start(now()), false) wb
    ), f as (
      select b.*, p.area as parea, p.body as pbody, p.poster_path as pposter, p.venue_id
      from b left join public.kr8_posts p on p.id = b.rid
      where (p_period <> 'area' or p.area = p_area)
        and (uid is null or not public.kr8_is_blocked(uid, b.member_id))
    ), r as (
      select f.*, (case when p_period = 'area' then row_number() over (order by f.rk) else f.rk end)::int as nr from f
    )
    select r.nr, r.rid, r.member_id, m.first_name, case when uid is null then null else m.photo end, r.parea, left(r.pbody, 60),
           v.name, r.pposter, r.rings, null::text, r.member_id = uid
    from r join public.kr8_members m on m.user_id = r.member_id
    left join public.kr8_venues v on v.id = r.venue_id
    where r.nr <= 10
    order by r.nr;
end $function$;

-- kr8_board_photos
CREATE OR REPLACE FUNCTION public.kr8_board_photos(p_ids uuid[])
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare uid uuid := auth.uid(); t boolean; w0 timestamptz := public.kr8_week_start(now());
begin
  if uid is null then raise exception 'KR8_SIGN_IN'; end if;
  if p_ids is null or cardinality(p_ids) = 0 then return '[]'::jsonb; end if;
  if cardinality(p_ids) > 40 then raise exception 'KR8_TOO_MANY'; end if;
  t := public.kr8_is_test_member(uid);
  return coalesce((
    select jsonb_agg(jsonb_build_object('id', m.user_id, 'pv', left(md5(m.photo), 12), 'photo', m.photo))
      from public.kr8_members m
     where m.user_id = any(p_ids) and m.photo is not null
       and (m.user_id in (select b.member_id from public.kr8_week_board_fast(w0, t) b)
            or (coalesce(m.verified, false) and not coalesce(m.ghost, false)))   -- m265: friends, last week's winners, Rising 50 (face-checked members' card photos, as on People)
       and (m.user_id = uid or not public.kr8_is_blocked(uid, m.user_id))), '[]'::jsonb);
end $function$;

-- kr8_daily_top
CREATE OR REPLACE FUNCTION public.kr8_daily_top()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare uid uuid := auth.uid(); t boolean; c jsonb; who jsonb;
begin
  t := uid is not null and public.kr8_is_test_member(uid);
  select x.data into c from public.kr8_daily_top_cache x where x.is_test = t;
  if c is null or not coalesce((c->>'on')::boolean, false) then return jsonb_build_object('on', false); end if;
  select coalesce(jsonb_object_agg(m.user_id, jsonb_build_object('first_name', m.first_name, 'photo', case when uid is null then null else m.photo end,
                                                                  'me', m.user_id = uid)), '{}'::jsonb)
    into who from public.kr8_members m
   where m.user_id in (select (e->>'member_id')::uuid from jsonb_array_elements(coalesce(c->'top', '[]'::jsonb)) e
                       union select (c->'climber'->>'member_id')::uuid where jsonb_typeof(c->'climber') = 'object')
     and (uid is null or not public.kr8_is_blocked(uid, m.user_id));
  return c || jsonb_build_object('who', who,
    'bonus', jsonb_build_array(public.kr8_rcfg('daily_top_1', 10), public.kr8_rcfg('daily_top_2', 6), public.kr8_rcfg('daily_top_3', 3)),
    'climb', public.kr8_rcfg('daily_climb', 5));
end $function$;

-- kr8_last_week_top3
CREATE OR REPLACE FUNCTION public.kr8_last_week_top3()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  with t as (select public.kr8_is_test_member(auth.uid()) v),
       w as (select max(c.week) wk from public.kr8_week_closed c, t where c.is_test = t.v)
  select case when (select wk from w) is null then null else jsonb_build_object('week', (select wk from w), 'top',
    coalesce((select jsonb_agg(jsonb_build_object('rank', r.rank, 'name', coalesce(m.first_name, ''), 'photo', m.photo, 'rings', r.rings) order by r.rank)
       from public.kr8_week_results r
       join t on r.is_test = t.v join w on r.week = w.wk
       left join public.kr8_members m on m.user_id = r.member_id
       where r.rank <= 10), '[]'::jsonb)) end
$function$;

-- kr8_newcomers_board
CREATE OR REPLACE FUNCTION public.kr8_newcomers_board(p_limit integer DEFAULT 10)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare uid uuid := auth.uid(); t boolean; w0 timestamptz := public.kr8_week_start(now()); rows_ jsonb; me jsonb; mine_new boolean;
begin
  if uid is null then raise exception 'KR8_SIGN_IN'; end if;
  t := public.kr8_is_test_member(uid);
  mine_new := exists (select 1 from public.kr8_members where user_id = uid and created_at >= w0);
  with b as (select x.member_id, x.rings, x.rk from public.kr8_week_board_fast(w0, t) x),
  n as (select b.member_id, b.rings, (row_number() over (order by b.rk))::int nr, m.first_name, nullif(m.photo, '') photo
          from b join public.kr8_members m on m.user_id = b.member_id
         where m.created_at >= w0 and not public.kr8_is_team(m.user_id)
           and (m.user_id = uid or not exists (select 1 from public.kr8_blocks k where (k.blocker = uid and k.blocked = m.user_id) or (k.blocker = m.user_id and k.blocked = uid))))
  select coalesce((select jsonb_agg(jsonb_build_object('rank', nr, 'user_id', member_id, 'first_name', first_name, 'photo', photo, 'rings', rings, 'me', member_id = uid) order by nr)
                     from n where nr <= least(greatest(coalesce(p_limit, 10), 3), 20)), '[]'::jsonb),
         (select jsonb_build_object('rank', a.nr, 'rings', a.rings,
                   'next', (select jsonb_build_object('rank', u.nr, 'need', u.rings - a.rings + 1) from n u where u.nr = a.nr - 1))
            from n a where a.member_id = uid)
    into rows_, me;
  return jsonb_build_object('week_start', w0, 'ends_at', w0 + interval '7 days', 'mine_new', mine_new, 'top', 3, 'rows', rows_, 'me', me);
end $function$;

-- kr8_recent_claims
CREATE OR REPLACE FUNCTION public.kr8_recent_claims(p_limit integer DEFAULT 8)
 RETURNS TABLE(first_name text, photo text, brand text, amount integer, value integer, at timestamp with time zone)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select m.first_name, case when auth.uid() is null then null else m.photo end, c.brand, c.amount_thb,
         coalesce(c.value_thb, public.kr8_reward_value(c.brand, c.amount_thb)), c.assigned_at
  from public.kr8_reward_claims c join public.kr8_members m on m.user_id = c.member_id
  where c.status = 'assigned' and (not c.is_test or (auth.uid() is not null and public.kr8_is_test_member(auth.uid())))
  order by c.assigned_at desc
  limit least(greatest(coalesce(p_limit, 8), 1), 20)
$function$;

-- kr8_inbox
CREATE OR REPLACE FUNCTION public.kr8_inbox()
 RETURNS TABLE(thread_id uuid, status text, opened_by_me boolean, other_id uuid, other_name text, other_photo text, other_langs text[], other_verified boolean, other_area text, last_body text, last_sender_me boolean, last_at timestamp with time zone, unread integer)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select t.id, t.status, t.opened_by = auth.uid(),
         -- m282: an unrevealed secret chat (vote twins) never names the other person
         case when t.secret and t.revealed_at is null then null else o.user_id end,
         case when t.secret and t.revealed_at is null then (case when public.kr8_push_lang(auth.uid()) = 'th' then 'แฝดโหวต' else 'Vote twin' end) else o.first_name end,
         case when t.secret and t.revealed_at is null then null else o.photo end,
         case when t.secret and t.revealed_at is null then '{}'::text[] else o.langs end,
         o.verified, o.area,
         lm.body, lm.sender = auth.uid(), t.last_at,
         (select count(*)::int from public.kr8_messages mm where mm.thread_id = t.id and mm.sender <> auth.uid()
            and mm.created_at > greatest(
              coalesce((select max(m2.created_at) from public.kr8_messages m2 where m2.thread_id = t.id and m2.sender = auth.uid()), 'epoch'),
              coalesce((select r.read_at from public.kr8_thread_reads r where r.thread_id = t.id and r.user_id = auth.uid()), 'epoch')))
  from public.kr8_threads t
  join public.kr8_members o on o.user_id = case when t.user_a = auth.uid() then t.user_b else t.user_a end
  left join lateral (select body, sender from public.kr8_messages m where m.thread_id = t.id order by m.id desc limit 1) lm on true
  where auth.uid() in (t.user_a, t.user_b) and not public.kr8_is_blocked(t.user_a, t.user_b)
    -- m207: the Kring Team thread always shows; any other thread is hidden while either side is unchecked
    and (public.kr8_is_team_thread(t.id)
         or (not public.kr8_face_gate(auth.uid()) and not public.kr8_face_gate(o.user_id)))
  order by t.last_at desc
  limit 200
$function$;

-- kr8_reel_people
CREATE OR REPLACE FUNCTION public.kr8_reel_people(p_posts uuid[])
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select coalesce(jsonb_agg(jsonb_build_object('post_id', x.post_id, 'people', x.people)), '[]'::jsonb)
  from (select pp.post_id,
               jsonb_agg(jsonb_build_object('user_id', m.user_id, 'first_name', m.first_name, 'photo', m.photo)
                         order by pp.created_at, m.first_name) people
          from public.kr8_post_people pp
          join public.kr8_posts p on p.id = pp.post_id
          join public.kr8_members m on m.user_id = pp.user_id
         where pp.post_id = any ((coalesce(p_posts, '{}'::uuid[]))[1:100])
           and ((p.status = 'approved' and not p.hidden) or p.author = auth.uid())
           and (auth.uid() is null or not public.kr8_is_blocked(auth.uid(), m.user_id))
           and not coalesce(m.ghost, false)                                                 -- m206
         group by pp.post_id) x
$function$;

-- kr8_follow_list
CREATE OR REPLACE FUNCTION public.kr8_follow_list(p_user uuid, p_kind text)
 RETURNS TABLE(user_id uuid, first_name text, photo text, ig_handle text, who text, verified boolean, i_follow boolean, follows_me boolean)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare uid uuid := auth.uid(); gated boolean;
begin
  if uid is null then raise exception 'KR8_SIGN_IN'; end if;
  if p_kind not in ('followers', 'following') then raise exception 'KR8_BAD_KIND'; end if;
  if p_user is distinct from uid and public.kr8_is_blocked(uid, p_user) then raise exception 'KR8_NO_PERSON'; end if;
  -- 0184: a private list is shown only to its owner and to the admin
  if p_user is distinct from uid and not public.kr8_is_admin()
     and coalesce((select m.lists_private from public.kr8_members m where m.user_id = p_user), false)
  then raise exception 'KR8_LIST_PRIVATE'; end if;
  gated := public.kr8_face_gate(uid);   -- m207: no socials for an unchecked viewer
  return query
    select m.user_id, m.first_name, m.photo, case when gated then null else m.ig_handle end, m.who, m.verified,
           exists (select 1 from public.kr8_follows x where x.follower = uid and x.followee = m.user_id),
           exists (select 1 from public.kr8_follows x where x.follower = m.user_id and x.followee = uid)
      from public.kr8_follows f
      join public.kr8_members m on m.user_id = case when p_kind = 'followers' then f.follower else f.followee end
     where (case when p_kind = 'followers' then f.followee else f.follower end) = p_user
       and not public.kr8_is_blocked(uid, m.user_id)
       and (not coalesce(m.ghost, false) or public.kr8_is_admin())                          -- m206
       -- m210: unchecked members are listed (verified = false → no ✓)
     order by f.created_at desc
     limit 500;
end $function$;

-- kr8_my_activity
CREATE OR REPLACE FUNCTION public.kr8_my_activity(p_limit integer DEFAULT 50)
 RETURNS TABLE(kind text, at timestamp with time zone, actor_id uuid, actor_name text, actor_photo text, post_id uuid, poster_path text, n integer, rank integer, prize text, i_follow boolean)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'KR8_SIGN_IN'; end if;
  return query
  select * from (
    -- someone followed me
    select 'follow'::text, f.created_at, f.follower, m.first_name, m.photo, null::uuid, null::text, 1, null::int, null::text,
           exists (select 1 from public.kr8_follows x where x.follower = uid and x.followee = f.follower)
    from public.kr8_follows f join public.kr8_members m on m.user_id = f.follower
    where f.followee = uid and not public.kr8_is_blocked(uid, f.follower)
    union all
    -- likes on my Reels, one line per Reel per Bangkok day: latest liker + how many
    select 'like', max(l.created_at), (array_agg(l.user_id order by l.created_at desc))[1],
           (array_agg(m.first_name order by l.created_at desc))[1], (array_agg(m.photo order by l.created_at desc))[1],
           p.id, p.poster_path, count(*)::int, null, null, null
    from public.kr8_post_likes l join public.kr8_posts p on p.id = l.post_id join public.kr8_members m on m.user_id = l.user_id
    where p.author = uid and not public.kr8_is_blocked(uid, l.user_id)
    group by p.id, p.poster_path, (l.created_at at time zone 'Asia/Bangkok')::date
    union all
    -- 0189: comments on my Reels, one line per Reel per Bangkok day: latest commenter + how many (never my own comments;
    -- 0191: never a reply to me, which has its own line below)
    select 'comment', max(c.created_at), (array_agg(c.author order by c.created_at desc))[1],
           (array_agg(m.first_name order by c.created_at desc))[1], (array_agg(m.photo order by c.created_at desc))[1],
           p.id, p.poster_path, count(*)::int, null, left((array_agg(c.body order by c.created_at desc))[1], 80), null
    from public.kr8_reel_comments c join public.kr8_posts p on p.id = c.post_id join public.kr8_members m on m.user_id = c.author
    where p.author = uid and c.author <> uid and c.reply_to is distinct from uid and public.kr8_comment_shown(c.id)
    group by p.id, p.poster_path, (c.created_at at time zone 'Asia/Bangkok')::date
    union all
    -- 0191: replies to my comments, one line per Reel per Bangkok day; rank = 1 marks "replied to your comment"
    select 'comment', max(c.created_at), (array_agg(c.author order by c.created_at desc))[1],
           (array_agg(m.first_name order by c.created_at desc))[1], (array_agg(m.photo order by c.created_at desc))[1],
           p.id, p.poster_path, count(*)::int, 1, left((array_agg(c.body order by c.created_at desc))[1], 80), null
    from public.kr8_reel_comments c join public.kr8_posts p on p.id = c.post_id join public.kr8_members m on m.user_id = c.author
    where c.reply_to = uid and c.author <> uid and public.kr8_comment_shown(c.id)
    group by p.id, p.poster_path, (c.created_at at time zone 'Asia/Bangkok')::date
    union all
    -- 0182: at most ONE friend-verify line per Bangkok day: an unverified member liked one of my board-v2 Reels
    select 'friend_verify', max(l.created_at) + interval '1 second', (array_agg(l.user_id order by l.created_at desc))[1],
           (array_agg(m.first_name order by l.created_at desc))[1], (array_agg(m.photo order by l.created_at desc))[1],
           (array_agg(p.id order by l.created_at desc))[1], (array_agg(p.poster_path order by l.created_at desc))[1],
           count(distinct l.user_id)::int, null, null, null
    from public.kr8_post_likes l join public.kr8_posts p on p.id = l.post_id join public.kr8_members m on m.user_id = l.user_id
    where p.author = uid and l.user_id <> uid and public.kr8_rcfg('friend_verify_nudge_on', 1) = 1
      and not coalesce(m.verified, false) and not coalesce(m.ghost, false) and not public.kr8_is_team(l.user_id)
      and not public.kr8_is_blocked(uid, l.user_id) and not public.kr8_linked(l.user_id, uid)
      and (p.created_at >= to_timestamp(public.kr8_rcfg('board_v2_from', 2147483647)) or public.kr8_is_test_member(uid))
    group by (l.created_at at time zone 'Asia/Bangkok')::date
    union all
    -- m213b: replies to my Ask BKK answers, one line per question per Bangkok day: latest replier + how many; the reply text
    -- travels in "prize". Only while activity_ask_reply_on = 1 (the app build that knows kind 'ask_reply').
    select 'ask_reply', max(r.created_at), (array_agg(r.author order by r.created_at desc))[1],
           (array_agg(m.first_name order by r.created_at desc))[1], (array_agg(m.photo order by r.created_at desc))[1],
           a.post_id, null::text, count(*)::int, null::int, left((array_agg(r.body order by r.created_at desc))[1], 80), null::boolean
    from public.kr8_ask_answers r join public.kr8_ask_answers a on a.id = r.parent_id join public.kr8_members m on m.user_id = r.author
    where a.author = uid and r.author <> uid and not coalesce(r.hidden, false) and not public.kr8_is_blocked(uid, r.author)
      and public.kr8_ask_q_ok(uid, a.post_id) and public.kr8_rcfg('activity_ask_reply_on', 0) = 1
    group by a.post_id, (r.created_at at time zone 'Asia/Bangkok')::date
    union all
    -- Top 5 gifts won (old manual awards)
    select 'gift', a.awarded_at, null, null, null, p.id, p.poster_path, 1, a.rank, a.prize, null
    from public.kr8_reel_awards a join public.kr8_posts p on p.id = a.reel_id where p.author = uid
    union all
    -- my Reel was approved by the team
    select 'approved', p.reviewed_at, null, null, null, p.id, p.poster_path, 1, null, null, null
    from public.kr8_posts p where p.author = uid and p.kind = 'reel' and p.status = 'approved' and p.reviewed_at is not null and not p.hidden
    union all
    -- my Reel was hidden by the team (audit P2-3): the reason travels in "prize"
    select 'hidden', p.reviewed_at, null, null, null, p.id, p.poster_path, 1, null, p.review_note, null
    from public.kr8_posts p where p.author = uid and p.kind = 'reel' and p.status = 'hidden' and p.reviewed_at is not null
  ) a
  order by 2 desc
  limit least(greatest(coalesce(p_limit, 50), 1), 100);
end $function$;

-- kr8_my_blocks
CREATE OR REPLACE FUNCTION public.kr8_my_blocks()
 RETURNS TABLE(user_id uuid, first_name text, photo text, blocked_at timestamp with time zone)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select b.blocked, coalesce(m.first_name, '—'), m.photo, b.created_at
  from public.kr8_blocks b left join public.kr8_members m on m.user_id = b.blocked
  where b.blocker = auth.uid()
  order by b.created_at desc
$function$;

-- kr8_tag_candidates
CREATE OR REPLACE FUNCTION public.kr8_tag_candidates(p_q text DEFAULT NULL::text, p_limit integer DEFAULT 30)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare uid uuid := auth.uid(); q text := lower(btrim(coalesce(p_q, ''))); t boolean; r jsonb; gated boolean;
begin
  if uid is null then raise exception 'KR8_SIGN_IN'; end if;
  t := public.kr8_is_test_member(uid);
  gated := public.kr8_face_gate(uid);   -- m207
  select coalesce(jsonb_agg(jsonb_build_object('user_id', x.user_id, 'first_name', x.first_name, 'photo', x.photo,
                                               'who', x.who, 'area', x.area,
                                               'ig_handle', case when gated then null else x.ig_handle end)
                            order by x.f desc, x.last_active_at desc nulls last), '[]'::jsonb)
    into r
    from (select m.user_id, m.first_name, m.photo, m.who, m.area, m.ig_handle, m.last_active_at,
                 exists (select 1 from public.kr8_follows f where f.follower = uid and f.followee = m.user_id) f
            from public.kr8_members m
           where m.user_id is distinct from uid
             and btrim(coalesce(m.first_name, '')) <> ''
             and coalesce(m.photo, '') <> ''
             and public.kr8_is_test_member(m.user_id) = t
             and not public.kr8_is_blocked(uid, m.user_id)
             and not coalesce(m.ghost, false)                                              -- m206: a ghost cannot be tagged
             and not public.kr8_minor_held(m.user_id)                                      -- m210: an under-18 hold is never taggable
             -- m210: an unchecked member can be tagged (visible, no ✓)
             and (q = '' or lower(m.first_name) like '%' || replace(replace(q, '%', ''), '_', '') || '%'
                         or lower(coalesce(m.ig_handle, '')) like '%' || replace(replace(q, '%', ''), '_', '') || '%')
           order by 7 desc nulls last
           limit least(greatest(coalesce(p_limit, 30), 1), 60)) x;
  return r;
end $function$;

-- kr8_onb_follow_suggest
CREATE OR REPLACE FUNCTION public.kr8_onb_follow_suggest(p_limit integer DEFAULT 4)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare uid uuid := auth.uid(); me public.kr8_members; t boolean;
begin
  if uid is null then raise exception 'KR8_SIGN_IN'; end if;
  select * into me from public.kr8_members where user_id = uid;
  if me.user_id is null then return jsonb_build_object('eligible', false); end if;
  t := public.kr8_is_test_member(uid);
  return jsonb_build_object(
    'eligible', coalesce(me.verified, false) and not coalesce(me.ghost, false),
    'following', (select count(*) from public.kr8_follows f where f.follower = uid),
    'area', me.area,
    'people', case when not coalesce(me.verified, false) then '[]'::jsonb else coalesce((
      select jsonb_agg(jsonb_build_object('user_id', x.user_id, 'first_name', x.first_name, 'photo', nullif(x.photo, ''), 'area', x.area,
                                          'reels', x.reels, 'verified', true) order by x.o1 desc, x.last_active_at desc nulls last)
      from (select m.user_id, m.first_name, m.photo, m.area, m.last_active_at,
                   (m.area = me.area and coalesce(me.area, 'Bangkok') <> 'Bangkok') o1,
                   (select count(*)::int from public.kr8_posts p where p.author = m.user_id and p.kind = 'reel' and p.status = 'approved' and not p.hidden) reels
              from public.kr8_members m
             where m.user_id <> uid and coalesce(m.verified, false) and not coalesce(m.ghost, false)
               and coalesce(m.photo, '') <> '' and btrim(coalesce(m.first_name, '')) <> ''
               and not public.kr8_is_team(m.user_id) and not public.kr8_minor_held(m.user_id)
               and public.kr8_is_test_member(m.user_id) = t
               and not exists (select 1 from public.kr8_follows f where f.follower = uid and f.followee = m.user_id)
               and not exists (select 1 from public.kr8_blocks b where (b.blocker = uid and b.blocked = m.user_id) or (b.blocker = m.user_id and b.blocked = uid))
               and not public.kr8_linked(uid, m.user_id)
               and exists (select 1 from public.kr8_posts p where p.author = m.user_id and p.kind = 'reel' and p.status = 'approved' and not p.hidden)
             order by o1 desc, m.last_active_at desc nulls last
             limit least(greatest(coalesce(p_limit, 4), 1), 8)) x), '[]'::jsonb) end);
end $function$;

-- kr8_onb_alike
CREATE OR REPLACE FUNCTION public.kr8_onb_alike(p_kind text DEFAULT 'any'::text, p_ref text DEFAULT NULL::text, p_limit integer DEFAULT 12)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare uid uuid := auth.uid(); v_day date; v_post uuid; n_av int; lim int := greatest(1, least(coalesce(p_limit, 12), 20)); r jsonb;
begin
  if uid is null then raise exception 'KR8_SIGN_IN'; end if;
  if p_kind is null or p_kind not in ('any', 'vote', 'ask') then raise exception 'KR8_BAD_INPUT'; end if;
  if p_ref is not null and length(p_ref) > 40 then raise exception 'KR8_BAD_INPUT'; end if;
  begin
    if p_kind = 'vote' and p_ref is not null then v_day := p_ref::date; end if;
    if p_kind = 'ask' and p_ref is not null then v_post := p_ref::uuid; end if;
  exception when others then raise exception 'KR8_BAD_INPUT';
  end;
  if not exists (select 1 from public.kr8_members where user_id = uid) then return jsonb_build_object('eligible', false, 'answers', 0, 'people', '[]'::jsonb); end if;
  select (select count(*) from public.kr8_ask_answers a where a.author = uid and a.parent_id is null and not coalesce(a.hidden, false))
       + (select count(*) from public.kr8_task_vote_picks v where v.member_id = uid) into n_av;
  if n_av < 2 or public.kr8_face_gate(uid) then
    return jsonb_build_object('eligible', false, 'answers', n_av, 'people', '[]'::jsonb);
  end if;
  with my_votes as (
    select v.day, v.pick from public.kr8_task_vote_picks v
     where v.member_id = uid and v.day <> public.kr8_bkk_day() and p_kind in ('any', 'vote')   -- m282: today's side = vote twins (secret) and (v_day is null or v.day = v_day)
  ), my_asks as (
    select distinct a.post_id from public.kr8_ask_answers a
     where a.author = uid and a.parent_id is null and not coalesce(a.hidden, false)
       and p_kind in ('any', 'ask') and (v_post is null or a.post_id = v_post)
  ), hits as (
    select p.member_id as who, 'v' as k, p.day::text as ref from public.kr8_task_vote_picks p
      join my_votes v on v.day = p.day and v.pick = p.pick
     where p.member_id <> uid
    union
    select a.author, 'a', a.post_id::text from public.kr8_ask_answers a
      join my_asks q on q.post_id = a.post_id
     where a.author <> uid and a.parent_id is null and not coalesce(a.hidden, false)
  ), agg as (
    select who, count(*) filter (where k = 'v')::int as nv, count(*) filter (where k = 'a')::int as na from hits group by who
  ), pick as (
    select m.user_id, m.first_name, m.photo, coalesce(m.verified, false) as verified, agg.nv, agg.na, m.last_active_at
      from agg join public.kr8_members m on m.user_id = agg.who
     where not coalesce(m.ghost, false) and not public.kr8_test_hidden(uid, m.user_id)
       and not public.kr8_face_gate(m.user_id)   -- m216: unchecked members can vote now; never offered for Follow
       and not public.kr8_is_blocked(uid, m.user_id)
       and not exists (select 1 from public.kr8_follows f where f.follower = uid and f.followee = m.user_id)
     order by coalesce(m.verified, false) desc, agg.nv + agg.na desc, m.last_active_at desc nulls last
     limit lim
  )
  select coalesce(jsonb_agg(jsonb_build_object('user_id', user_id, 'first_name', first_name, 'photo', photo, 'verified', verified,
                                               'same_votes', nv, 'same_questions', na)
                            order by verified desc, nv + na desc, last_active_at desc nulls last), '[]'::jsonb)
    into r from pick;
  return jsonb_build_object('eligible', true, 'answers', n_av, 'people', r);
end $function$;

-- kr8_task_vote_who
CREATE OR REPLACE FUNCTION public.kr8_task_vote_who(p_day date DEFAULT NULL::date)
 RETURNS TABLE(first_name text, photo text, pick text, n integer)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare uid uuid := auth.uid(); d date := coalesce(p_day, public.kr8_bkk_day()); tot int;
begin
  if uid is null then raise exception 'KR8_SIGN_IN'; end if;
  -- the member sees other voters only after voting themselves
  if not exists (select 1 from public.kr8_task_vote_picks p where p.day = d and p.member_id = uid) then return; end if;
  -- m216: unchecked members can vote now; they see no names, and their own name/photo is never listed
  if public.kr8_face_gate(uid) then return; end if;

  select count(*)::int into tot
    from public.kr8_task_vote_picks p
    join public.kr8_members m on m.user_id = p.member_id
   where p.day = d
     and p.member_id is distinct from uid
     and not coalesce(m.ghost, false)
     and not coalesce(m.qa, false)
     and coalesce(btrim(m.first_name), '') <> ''
     and not public.kr8_face_gate(m.user_id);

  return query
    select btrim(m.first_name),
           case when length(coalesce(m.photo, '')) between 1 and 120000 then m.photo else null end,
           null::text,   -- m282: never which side a named voter took (vote twins stay secret)
           tot
      from public.kr8_task_vote_picks p
      join public.kr8_members m on m.user_id = p.member_id
     where p.day = d
       and p.member_id is distinct from uid
       and not coalesce(m.ghost, false)
       and not coalesce(m.qa, false)
       and coalesce(btrim(m.first_name), '') <> ''
     and not public.kr8_face_gate(m.user_id)
     order by p.at desc
     limit 3;
end $function$;

-- kr8_treasure_picks
CREATE OR REPLACE FUNCTION public.kr8_treasure_picks(p_ids uuid[])
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select coalesce(jsonb_agg(jsonb_build_object('id', a.id,
           'photo', case when m.verified and m.photo_check is distinct from 'no_face' and coalesce(m.photo, '') ~ '^(data:image/|https://)'
                          and m.promo_ok is not false and not coalesce(m.ghost, false) and not public.kr8_is_team(m.user_id)
                          and not public.kr8_is_test_member(m.user_id) and not public.kr8_minor_held(m.user_id)
                         then m.photo end) order by u.n), '[]'::jsonb)
    from unnest((coalesce(p_ids, '{}'::uuid[]))[1:8]) with ordinality as u(id, n)
    join public.kr8_ask_answers a on a.id = u.id
    join public.kr8_members m on m.user_id = a.author
   where a.parent_id is null and not a.hidden and btrim(coalesce(a.body, '')) <> ''
     and public.kr8_ask_a_ok(null, a.id) and public.kr8_ask_pub_author_ok(a.author)
$function$;

-- kr8_bestie_state
CREATE OR REPLACE FUNCTION public.kr8_bestie_state()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare uid uuid := auth.uid(); d date := public.kr8_bkk_day();
begin
  if uid is null then raise exception 'KR8_SIGN_IN'; end if;
  return jsonb_build_object('day', d, 'items', coalesce((
    select jsonb_agg(jsonb_build_object('id', s.id, 'status', s.status, 'mine_invite', s.inviter = uid,
             'partner', jsonb_build_object('user_id', o.user_id, 'first_name', o.first_name, 'photo', nullif(o.photo, '')),
             'started_on', s.started_on,
             'streak', case when s.status = 'active' then public.kr8_bestie_count(uid, o.user_id, s.started_on) end,
             'nudged_me', exists (select 1 from public.kr8_bestie_nudges n where n.bestie_id = s.id and n.sender <> uid and n.day = d),
             'nudge_new', exists (select 1 from public.kr8_bestie_nudges n where n.bestie_id = s.id and n.sender <> uid and n.day = d and n.seen_at is null),
             'i_nudged', exists (select 1 from public.kr8_bestie_nudges n where n.bestie_id = s.id and n.sender = uid and n.day = d))
           order by (s.status = 'active') desc, s.created_at)
      from public.kr8_besties s join public.kr8_members o on o.user_id = case when s.a = uid then s.b else s.a end
     where uid in (s.a, s.b) and s.status in ('pending', 'active')
       and not exists (select 1 from public.kr8_blocks b where (b.blocker = uid and b.blocked = o.user_id) or (b.blocker = o.user_id and b.blocked = uid))
       and not coalesce(o.ghost, false)), '[]'::jsonb));
end $function$;

-- kr8_twin_threads
CREATE OR REPLACE FUNCTION public.kr8_twin_threads()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select coalesce(jsonb_agg(z.j order by z.last_at desc), '[]'::jsonb) from (
    select t.last_at, jsonb_build_object(
      'thread_id', t.id, 'revealed', t.revealed_at is not null,
      'reveal_new', t.revealed_at is not null and not (case when t.user_a = auth.uid() then t.reveal_seen_a else t.reveal_seen_b end),
      'day', t.twin_day, 'opened_by_me', t.opened_by = auth.uid(), 'started', t.created_at,
      'choice_en', case t.twin_pick when 'a' then v.a_en when 'b' then v.b_en end,
      'choice_th', case t.twin_pick when 'a' then v.a_th when 'b' then v.b_th end,
      'gender', o.gender, 'who', o.who, 'area', nullif(btrim(coalesce(o.area, '')), ''),
      'thumb', case when t.revealed_at is null then (select bl.thumb from public.kr8_twin_blur bl where bl.user_id = o.user_id and bl.photo_md5 = md5(coalesce(o.photo, ''))) end,
      'mine', c.mine, 'theirs', c.theirs,
      'name', case when t.revealed_at is not null then o.first_name end,
      'other_id', case when t.revealed_at is not null then o.user_id end,
      'photo', case when t.revealed_at is not null and not (case when t.user_a = auth.uid() then t.reveal_seen_a else t.reveal_seen_b end) then o.photo end,
      'my_photo', case when t.revealed_at is not null and not (case when t.user_a = auth.uid() then t.reveal_seen_a else t.reveal_seen_b end)
                        then (select me.photo from public.kr8_members me where me.user_id = auth.uid()) end) j
    from public.kr8_threads t
    join public.kr8_members o on o.user_id = case when t.user_a = auth.uid() then t.user_b else t.user_a end
    left join public.kr8_task_votes v on v.day = t.twin_day
    cross join lateral (
      select count(*) filter (where m.sender = auth.uid())::int mine, count(*) filter (where m.sender = o.user_id)::int theirs
      from public.kr8_messages m
      where m.thread_id = t.id and length(regexp_replace(m.body, '[\s​‌‍﻿]', '', 'g')) >= 2) c
    where auth.uid() is not null and t.secret and auth.uid() in (t.user_a, t.user_b) and not public.kr8_is_blocked(t.user_a, t.user_b)
    order by t.last_at desc limit 100
  ) z
$function$;


drop function if exists public.kr8_photo_store_kick();
drop function if exists public.kr8_photo_store_todo(int);
drop function if exists public.kr8_photo_store_put(text, uuid, text, text, text, text, int, int, int, int, int);
drop function if exists public.kr8_photo_store_skip_add(text, uuid, text, text);
drop function if exists public.kr8_pic(uuid, text, text);
drop function if exists public.kr8_post_pic(uuid, text, text);
$undoin$;
  for r in select * from (values ('kr8_people', '8f02667139348927c8d6b8a8c82e41d9'),
('kr8_people_find', '7a53942e2206c869fb5e9c8d298a051a'),
('kr8_people_find2', 'b12f83c2c62dd9b9a888a4129e13fd86'),
('kr8_people_peek', '2ceef5ba46beed5cdb7eb855b2c0177b'),
('kr8_feed', '73ea79f678ed80bcc4e87cbba330aa27'),
('kr8_feed_ranked', 'de387cb2d6ec6c48bcf6d1a82cf75aac'),
('kr8_feed_vote_cards', '3272b944ebe8e8c518d16d914c275a48'),
('kr8_feed_new_faces', '3a23cc868483d1db64d12d9f56e9ea35'),
('kr8_profile', 'ad764b7b8f126ca888e8d7430d681a0a'),
('kr8_member_photos', '04b57e0a4ac7593247ee943f910f8134'),
('kr8_meet_faces', '25374615b27545631a8fa81bae90a0c4'),
('kr8_tot_reveal', '965cb896820e193124d76d92e995c709'),
('kr8_tot_hello_target', 'f75f69bc8e1da6df180ce67425ff31dd'),
('kr8_board_peek', '456e738a7777af26a0237b432e4a51b2'),
('kr8_host_of_week', '645447e69f9615a2e6d959b6b48d249d'),
('kr8_ref_card', '7a32ada460e0c3595ead3d910b377029'),
('kr8_first_hello_target', '850934ff46ab9f6a4d0a522956671edd'),
('kr8_top10', '134dbe0025439699d4c3d52ba8d29329'),
('kr8_board_photos', '473628aeea715cf5c802d60f23e40494'),
('kr8_daily_top', '48f93304b63bb9e5358efbca2460b640'),
('kr8_last_week_top3', '9ed3e018db98e73f63859b34bed9107f'),
('kr8_newcomers_board', 'd35f4788b7b96af3812b5fe4b2d26c7f'),
('kr8_recent_claims', '531bd6052b4571683bff468637a86e8b'),
('kr8_inbox', 'b4038b8a40961f87b87c748d078ea420'),
('kr8_reel_people', 'd952911b5ec418ced115472b96b49fda'),
('kr8_follow_list', '6c5f3ba46eeabc17ef4d1ad2218cddcb'),
('kr8_my_activity', 'a3f2631e5fceb04e91e070be993a9af2'),
('kr8_my_blocks', '9074b85da84a3bfd119fdf0026298eef'),
('kr8_tag_candidates', '9fad58bd21de273e5ab544354e622ba3'),
('kr8_onb_follow_suggest', '323ada64c5ce1911f88fb75845a73dd8'),
('kr8_onb_alike', '45925e5a8d600d08462dfceee79b5617'),
('kr8_task_vote_who', 'be1e0bc86991a7be4836c46838dcfcb5'),
('kr8_treasure_picks', '18a3384a05aa6c2357d0a0b8ee9517b7'),
('kr8_bestie_state', '01642d4da1145976e9c91f8fac8519c7'),
('kr8_twin_threads', '89550c7d260fc14123d340e249f110a7')) v(fn, h) loop
    if (select md5(pg_get_functiondef(p.oid)) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = r.fn and p.prokind = 'f') is distinct from r.h
      then bad := bad || r.fn || ' '; end if;
  end loop;
  res := jsonb_build_object('functions', 35, 'not_restored', bad, 'kr8_pic_left', to_regprocedure('public.kr8_pic(uuid,text,text)') is not null,
    'cron_left', exists (select 1 from cron.job where jobname = 'kr8_photo_store'), 'switch', (select value from public.kr8_settings where key = 'photo_urls'),
    'tables_kept', to_regclass('public.kr8_photo_store') is not null and to_regclass('public.kr8_photo_bak_m312') is not null);
  raise exception 'M312_UNDO_RESULT %', res::text;
end $undodry$;
