import json, sys, os, hashlib
H = lambda t: hashlib.md5(t.encode('utf-8')).hexdigest()
sys.path.insert(0, os.path.dirname(__file__))
from edits import E
D = '/home/claude/photos_work/defs'
live = {x['proname']: x for x in json.load(open('/mnt/user-data/uploads/explore/bus/drop/photos_storage_5dec/defs_live.json'))}
PUB = "https://pedxoxpammnyfnizljyj.supabase.co/storage/v1/object/public/kr8-avatars/"

head = r"""-- m312_photos_storage (5 Dec 2026, founder-approved speed fix; apply AFTER the weekly board closes, Mon 7 Dec morning BKK)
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
begin;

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
"""

out = [head]
undo = [r"""-- m312_photos_storage_UNDO (5 Dec 2026): every RPC m312 changed goes back to its exact 5 Dec text (data: URLs again),
-- the robot stops. KEPT (nothing deleted): kr8_photo_store, kr8_photo_store_skip, kr8_photo_bak_m312, the kr8-avatars bucket and its
-- files, the kr8_settings keys (photo_urls is set to '0'). The member photos themselves were never changed by m312.
-- Faster partial undo with no SQL file: update kr8_settings set value = '0' where key = 'photo_urls';  (data: URLs everywhere at once)
begin;
update public.kr8_settings set value = '0', updated_at = now() where key in ('photo_urls', 'photo_store_robot');
select cron.unschedule('kr8_photo_store') where exists (select 1 from cron.job where jobname = 'kr8_photo_store');
"""]
done = {}
for fn, old, new, n in E:
    done.setdefault(fn, live[fn]['def'])
    s = done[fn]
    assert s.count(old) == n, (fn, old)
    done[fn] = s.replace(old, new)
def guard(pairs, what):
    vals = ',\n    '.join(f"('{fn}', '{h}')" for fn, h in pairs)
    return (f"do $guard$ declare r record; cur text; begin\n  for r in select * from (values\n    {vals}) v(fn, h) loop\n"
            "    select md5(pg_get_functiondef(p.oid)) into cur from pg_proc p join pg_namespace n on n.oid = p.pronamespace\n"
            "     where n.nspname = 'public' and p.proname = r.fn and p.prokind = 'f';\n"
            f"    if cur is distinct from r.h then raise exception 'm312{what}: % is not the text this file was built from (changed since 5 Dec?). Nothing applied.', r.fn; end if;\n"
            "  end loop;\nend $guard$;\n")
out.insert(1, guard([(fn, H(live[fn]['def'])) for fn in done], '') + '\n')
undo.insert(1, guard([(fn, H(done[fn])) for fn in done], ' UNDO') + '\n')
json.dump({fn: {'before': H(live[fn]['def']), 'after': H(done[fn])} for fn in done}, open('/home/claude/photos_work/out/m312_md5.json', 'w'), indent=1)
for fn in done:
    new = done[fn].rstrip()
    assert new != live[fn]['def'].rstrip()
    out.append(f"-- {fn}\n{new};\n")
    undo.append(f"-- {fn}\n{live[fn]['def'].rstrip()};\n")
out.append(r"""
-- 7. self-check: every changed function still answers the anon / member roles exactly as before (privileges unchanged by CREATE OR REPLACE)
do $chk$
begin
  if has_function_privilege('anon', 'public.kr8_pic(uuid, text, text)', 'execute') then raise exception 'kr8_pic must not be callable by anon'; end if;
  if not has_function_privilege('anon', 'public.kr8_people_peek(text, text, text, text, integer, integer, boolean, text, text[], uuid[])', 'execute') then raise exception 'peek lost anon'; end if;
  if has_function_privilege('anon', 'public.kr8_people_find2(text, boolean, boolean, boolean, boolean, boolean, text, text, text, text[], text, uuid[], integer, integer, uuid[], boolean)', 'execute') then raise exception 'find2 gained anon'; end if;
end $chk$;

commit;
""")
undo.append("""
drop function if exists public.kr8_photo_store_kick();
drop function if exists public.kr8_photo_store_todo(int);
drop function if exists public.kr8_photo_store_put(text, uuid, text, text, text, text, int, int, int, int, int);
drop function if exists public.kr8_photo_store_skip_add(text, uuid, text, text);
drop function if exists public.kr8_pic(uuid, text, text);
drop function if exists public.kr8_post_pic(uuid, text, text);
commit;
""")
os.makedirs('/home/claude/photos_work/out', exist_ok=True)
open('/home/claude/photos_work/out/m312_photos_storage.sql', 'w').write('\n'.join(out))
open('/home/claude/photos_work/out/m312_photos_storage_UNDO.sql', 'w').write('\n'.join(undo))
print('functions changed:', len(done), sorted(done))
