-- m402 (13 Dec, founder: "Lemon8 + Pantip one-tap, like the Reddit one"). NOT APPLIED. Undo: m402_social_posts_l8_UNDO.sql
-- Neither app has a posting API, so the admin card is one tap on the founder's phone: Copy caption · Save images · Open app · Mark posted · Skip.
-- One row = one carousel set for one platform on one day (work/carousel/<day>/c<n>/ → platform lemon8 and/or pantip).
-- Separate table (social_queue stays Reddit-only: its columns are subreddit / thread_url / reply_text and its rails are Reddit rules).

create table if not exists public.kr8_social_posts (
  id          uuid primary key default gen_random_uuid(),
  platform    text not null check (platform in ('lemon8', 'pantip')),
  day         date not null default ((now() at time zone 'Asia/Bangkok')::date),
  set_code    text not null check (set_code ~ '^c[0-9]{1,2}$'),
  title       text check (title is null or char_length(title) <= 120),           -- Pantip topic title / Lemon8 first line (Thai)
  caption_th  text not null check (char_length(caption_th) between 2 and 2200),  -- what gets posted (stays Thai)
  caption_en  text check (caption_en is null or char_length(caption_en) <= 2200), -- English under it, admin only
  tags        text[] not null default '{}' check (cardinality(tags) <= 30),
  images      text[] not null check (cardinality(images) between 1 and 20),      -- public URLs in the kr8-social-posts bucket, slide order
  status      text not null default 'pending' check (status in ('pending', 'posted', 'skipped')),
  posted_at   timestamptz,
  posted_url  text check (posted_url is null or posted_url ~ '^https://'),
  done_by     uuid,
  created_at  timestamptz not null default now(),
  unique (platform, day, set_code)
);
create index if not exists kr8_social_posts_status_idx on public.kr8_social_posts (status, day desc);
alter table public.kr8_social_posts enable row level security;   -- no policies: only the functions below (and service_role) touch it
revoke all on table public.kr8_social_posts from public, anon, authenticated;

-- slide images: public read (they are about to be public posts anyway), written only by the loader with the service key
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('kr8-social-posts', 'kr8-social-posts', true, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = true, file_size_limit = 5242880, allowed_mime_types = array['image/jpeg','image/png','image/webp'];

-- admin list (newest day first, slide order kept)
create or replace function public.kr8_admin_social_posts(p_status text default 'pending')
returns setof public.kr8_social_posts language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null then raise exception 'unauthenticated'; end if;
  if not public.kr8_is_admin() then raise exception 'KR8_ADMIN_ONLY'; end if;
  if p_status is distinct from 'pending' and p_status is distinct from 'posted' and p_status is distinct from 'skipped' then raise exception 'KR8_BAD_STATUS'; end if;
  return query select * from public.kr8_social_posts s where s.status = p_status
    order by s.day desc, s.platform, s.set_code limit 60;
end $$;
revoke execute on function public.kr8_admin_social_posts(text) from public, anon;
grant execute on function public.kr8_admin_social_posts(text) to authenticated;

-- Mark posted / Skip (pending → posted|skipped) and Undo (posted|skipped → pending, within 2 hours)
create or replace function public.kr8_admin_social_post_mark(p_id uuid, p_status text, p_url text default null)
returns text language plpgsql security definer set search_path = public, pg_temp as $$
declare r public.kr8_social_posts;
begin
  if auth.uid() is null then raise exception 'unauthenticated'; end if;
  if not public.kr8_is_admin() then raise exception 'KR8_ADMIN_ONLY'; end if;
  if p_status is distinct from 'posted' and p_status is distinct from 'skipped' and p_status is distinct from 'pending' then raise exception 'KR8_BAD_STATUS'; end if;
  if p_url is not null and (p_url !~ '^https://' or char_length(p_url) > 500) then raise exception 'KR8_BAD_URL'; end if;
  select * into r from public.kr8_social_posts where id = p_id for update;
  if r.id is null then raise exception 'KR8_NOT_FOUND'; end if;
  if p_status = 'pending' then
    if r.status = 'pending' then return 'pending'; end if;
    if coalesce(r.posted_at, r.created_at) < now() - interval '2 hours' then raise exception 'KR8_UNDO_TOO_LATE'; end if;
    update public.kr8_social_posts set status = 'pending', posted_at = null, posted_url = null, done_by = null where id = p_id;
    return 'pending';
  end if;
  if r.status is distinct from 'pending' then raise exception 'KR8_SOCIAL_NOT_PENDING'; end if;
  update public.kr8_social_posts set status = p_status, posted_at = now(), posted_url = p_url, done_by = auth.uid() where id = p_id;
  return p_status;
end $$;
revoke execute on function public.kr8_admin_social_post_mark(uuid, text, text) from public, anon;
grant execute on function public.kr8_admin_social_post_mark(uuid, text, text) to authenticated;

-- loader (service key only): one row per platform per set. A re-run of the same day updates a still-pending row, never a posted one.
create or replace function public.kr8_social_post_put(p_platform text, p_day date, p_set text, p_title text, p_caption_th text, p_caption_en text, p_tags text[], p_images text[])
returns uuid language plpgsql security definer set search_path = public, pg_temp as $$
declare v uuid;
begin
  insert into public.kr8_social_posts as s (platform, day, set_code, title, caption_th, caption_en, tags, images)
  values (p_platform, p_day, p_set, p_title, p_caption_th, p_caption_en, coalesce(p_tags, '{}'), p_images)
  on conflict (platform, day, set_code) do update set title = excluded.title, caption_th = excluded.caption_th, caption_en = excluded.caption_en,
    tags = excluded.tags, images = excluded.images
    where s.status = 'pending'
  returning id into v;
  return v;   -- null when that set was already posted / skipped
end $$;
revoke execute on function public.kr8_social_post_put(text, date, text, text, text, text, text[], text[]) from public, anon, authenticated;
grant execute on function public.kr8_social_post_put(text, date, text, text, text, text, text[], text[]) to service_role;
