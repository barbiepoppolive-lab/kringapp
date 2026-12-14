-- m420 (15 Dec 2026): founder review gate for the daily 6 content pieces (Reels + carousels).
-- NOT APPLIED. Prepared only. Undo: m420_content_queue_UNDO.sql.
--
-- Flow: the maker on the laptop renders 6 pieces -> tools/content_machine/queue_day.py uploads media to the private
-- bucket kr8-content and calls kr8_content_put() (service role) -> rows arrive as 'review' -> the founder decides in
-- admin #content (Approve / Change + note / Drop / Approve all) -> tools/content_machine/publish_due.py (service role)
-- calls kr8_content_due() at slot time and kr8_content_mark_posted() per platform.
-- Rule: only 'approved' rows are ever returned to the publisher. A 'review' or 'change' row whose slot time passes is
-- turned 'held' by kr8_content_due() and is never posted unless the founder approves it again (then it posts on the next run).
--
-- Bucket convention followed: kr8-help-shots (m337): private bucket with size + type limits, read only through an
-- admin-checked storage policy, files opened with short signed URLs from the admin page. Uploads: service key only
-- (no insert policy for anyone). Paths: <day>/s<slot>/<file>, e.g. 2026-12-16/s1/final.mp4

-- ───────── table ─────────
create table if not exists public.kr8_content_queue (
  id            uuid primary key default gen_random_uuid(),
  day           date not null,
  slot          int  not null check (slot between 1 and 12),
  slot_time     timestamptz not null,
  format        text not null check (format in ('reel', 'carousel')),
  title_en      text not null default '' check (char_length(title_en) <= 200),
  caption_th    text not null default '' check (char_length(caption_th) <= 2200),
  caption_en    text not null default '' check (char_length(caption_en) <= 2200),
  stage         text check (stage is null or char_length(stage) <= 60),          -- awareness stage (design doc 11)
  why_en        text check (why_en is null or char_length(why_en) <= 400),        -- why it should work, one line
  media         jsonb not null default '[]'::jsonb
                check (jsonb_typeof(media) = 'array' and jsonb_array_length(media) between 0 and 20),
  cover_path    text check (cover_path is null or char_length(cover_path) <= 300),
  platforms     text[] not null default '{}'
                check (platforms <@ array['instagram','tiktok','youtube','x','facebook','threads','line','lemon8','pantip']::text[]
                       and cardinality(platforms) <= 9),
  status        text not null default 'review'
                check (status in ('review', 'approved', 'change', 'dropped', 'posted', 'held', 'failed')),
  status_reason text check (status_reason is null or char_length(status_reason) <= 300),   -- why held / failed
  founder_note  text check (founder_note is null or char_length(founder_note) <= 500),
  decided_at    timestamptz,
  decided_by    uuid,
  posted        jsonb not null default '{}'::jsonb check (jsonb_typeof(posted) = 'object'),  -- {"instagram":{"ok":true,"link":"https://…","at":"…"}}
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (day, slot)
);
create index if not exists kr8_content_queue_due on public.kr8_content_queue (slot_time) where status = 'approved';

alter table public.kr8_content_queue enable row level security;
-- no policies: nobody reads or writes the table directly; only the functions below (security definer) and the service role
revoke all on table public.kr8_content_queue from public, anon, authenticated;

-- ───────── storage bucket (private) ─────────
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('kr8-content', 'kr8-content', false, 52428800, array['video/mp4','image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = false, file_size_limit = 52428800, allowed_mime_types = array['video/mp4','image/jpeg','image/png','image/webp'];

drop policy if exists kr8_content_sel on storage.objects;
create policy kr8_content_sel on storage.objects for select to authenticated
  using (bucket_id = 'kr8-content' and public.kr8_is_admin());

-- ───────── admin: list one day (default = today in Bangkok) ─────────
create or replace function public.kr8_admin_content_list(p_day date default null)
returns setof public.kr8_content_queue
language plpgsql stable security definer set search_path to 'public', 'pg_temp' as $$
declare d date := coalesce(p_day, (now() at time zone 'Asia/Bangkok')::date);
begin
  if auth.uid() is null then raise exception 'unauthenticated'; end if;
  if not public.kr8_is_admin() then raise exception 'KR8_ADMIN_ONLY'; end if;
  if d < (now() at time zone 'Asia/Bangkok')::date - 60 or d > (now() at time zone 'Asia/Bangkok')::date + 7 then
    raise exception 'KR8_CONTENT_BAD_DAY';
  end if;
  return query select * from public.kr8_content_queue q where q.day = d order by q.slot;
end $$;

-- ───────── admin: one decision on one piece ─────────
-- approve: from review / change / held / failed / dropped (a held or failed piece approved late posts on the next publisher run)
-- change : note required (1..500); the maker re-makes it and queue_day.py puts it back to 'review'
-- drop   : never posts
-- posted pieces cannot be changed
create or replace function public.kr8_admin_content_decide(p_id uuid, p_action text, p_note text default null)
returns public.kr8_content_queue
language plpgsql security definer set search_path to 'public', 'pg_temp' as $$
declare r public.kr8_content_queue; n text := nullif(btrim(coalesce(p_note, '')), '');
begin
  if auth.uid() is null then raise exception 'unauthenticated'; end if;
  if not public.kr8_is_admin() then raise exception 'KR8_ADMIN_ONLY'; end if;
  if p_id is null then raise exception 'KR8_CONTENT_NOT_FOUND'; end if;
  if p_action is null or p_action not in ('approve', 'change', 'drop') then raise exception 'KR8_CONTENT_BAD_ACTION'; end if;
  if n is not null and char_length(n) > 500 then raise exception 'KR8_CONTENT_NOTE_LONG'; end if;
  if p_action = 'change' and n is null then raise exception 'KR8_CONTENT_NOTE_REQUIRED'; end if;

  select * into r from public.kr8_content_queue where id = p_id for update;
  if not found then raise exception 'KR8_CONTENT_NOT_FOUND'; end if;
  if r.status = 'posted' then raise exception 'KR8_CONTENT_ALREADY_POSTED'; end if;

  update public.kr8_content_queue set
    status        = case p_action when 'approve' then 'approved' when 'change' then 'change' else 'dropped' end,
    founder_note  = case when p_action = 'approve' and n is null then founder_note else n end,
    status_reason = null,
    decided_at    = now(),
    decided_by    = auth.uid(),
    updated_at    = now()
  where id = p_id
  returning * into r;
  return r;
end $$;

-- ───────── admin: approve every piece still in review for a day (not past its slot time) ─────────
create or replace function public.kr8_admin_content_approve_all(p_day date default null)
returns int
language plpgsql security definer set search_path to 'public', 'pg_temp' as $$
declare d date := coalesce(p_day, (now() at time zone 'Asia/Bangkok')::date); k int;
begin
  if auth.uid() is null then raise exception 'unauthenticated'; end if;
  if not public.kr8_is_admin() then raise exception 'KR8_ADMIN_ONLY'; end if;
  if d < (now() at time zone 'Asia/Bangkok')::date - 7 or d > (now() at time zone 'Asia/Bangkok')::date + 7 then
    raise exception 'KR8_CONTENT_BAD_DAY';
  end if;
  update public.kr8_content_queue
     set status = 'approved', status_reason = null, decided_at = now(), decided_by = auth.uid(), updated_at = now()
   where day = d and status = 'review' and slot_time > now();
  get diagnostics k = row_count;
  return k;
end $$;

-- ───────── service: maker puts / re-puts one piece (queue_day.py) ─────────
-- New piece -> 'review'. A piece in review / change / held / failed is replaced and goes back to 'review' (the founder's
-- last note stays for reference). approved / posted / dropped pieces are left alone unless p_force (approved/dropped only;
-- posted never). Returns the row, or null when it was left alone.
create or replace function public.kr8_content_put(p jsonb, p_force boolean default false)
returns public.kr8_content_queue
language plpgsql security definer set search_path to 'public', 'pg_temp' as $$
declare r public.kr8_content_queue; cur public.kr8_content_queue; d date; s int;
begin
  if auth.uid() is not null
     or (coalesce(nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role', '') <> 'service_role'
         and session_user not in ('postgres', 'supabase_admin')) then
    raise exception 'KR8_SERVICE_ONLY';
  end if;
  if p is null or jsonb_typeof(p) <> 'object' then raise exception 'KR8_CONTENT_BAD_INPUT'; end if;
  d := (p ->> 'day')::date; s := (p ->> 'slot')::int;
  if d is null or s is null then raise exception 'KR8_CONTENT_BAD_INPUT'; end if;
  select * into cur from public.kr8_content_queue where day = d and slot = s for update;
  if found and (cur.status = 'posted' or (cur.status in ('approved', 'dropped') and not coalesce(p_force, false))) then
    return null;
  end if;
  insert into public.kr8_content_queue as q (day, slot, slot_time, format, title_en, caption_th, caption_en, stage, why_en, media, cover_path, platforms, status)
  values (d, s, (p ->> 'slot_time')::timestamptz, p ->> 'format', coalesce(p ->> 'title_en', ''), coalesce(p ->> 'caption_th', ''),
          coalesce(p ->> 'caption_en', ''), p ->> 'stage', p ->> 'why_en', coalesce(p -> 'media', '[]'::jsonb), p ->> 'cover_path',
          coalesce(array(select jsonb_array_elements_text(p -> 'platforms')), '{}'), 'review')
  on conflict (day, slot) do update set
    slot_time = excluded.slot_time, format = excluded.format, title_en = excluded.title_en, caption_th = excluded.caption_th,
    caption_en = excluded.caption_en, stage = excluded.stage, why_en = excluded.why_en, media = excluded.media,
    cover_path = excluded.cover_path, platforms = excluded.platforms, status = 'review', status_reason = null,
    decided_at = null, decided_by = null, posted = '{}'::jsonb, updated_at = now()
  returning * into r;
  return r;
end $$;

-- ───────── service: what the publisher may post now ─────────
-- Side effect first: every 'review' / 'change' piece whose slot time has passed becomes 'held' (never posted).
-- Then: approved pieces whose slot time has passed and that are not fully posted (max 24 at a time).
create or replace function public.kr8_content_due()
returns setof public.kr8_content_queue
language plpgsql security definer set search_path to 'public', 'pg_temp' as $$
begin
  if auth.uid() is not null
     or (coalesce(nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role', '') <> 'service_role'
         and session_user not in ('postgres', 'supabase_admin')) then
    raise exception 'KR8_SERVICE_ONLY';
  end if;
  update public.kr8_content_queue
     set status = 'held', updated_at = now(),
         status_reason = case status when 'change' then 'Change asked, new version not approved by slot time'
                                     else 'Not approved by slot time' end
   where status in ('review', 'change') and slot_time <= now();
  return query select * from public.kr8_content_queue q
    where q.status = 'approved' and q.slot_time <= now() and q.slot_time > now() - interval '3 days'
    order by q.slot_time limit 24;
end $$;

-- ───────── service: publisher writes one platform result back ─────────
-- ok + every platform ok -> 'posted'; not ok -> 'failed' with the reason (founder can Approve again to retry; the
-- publisher skips platforms already ok in posted{}).
create or replace function public.kr8_content_mark_posted(p_id uuid, p_platform text, p_link text default null, p_ok boolean default true, p_error text default null)
returns public.kr8_content_queue
language plpgsql security definer set search_path to 'public', 'pg_temp' as $$
declare r public.kr8_content_queue; ok_all boolean;
begin
  if auth.uid() is not null
     or (coalesce(nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role', '') <> 'service_role'
         and session_user not in ('postgres', 'supabase_admin')) then
    raise exception 'KR8_SERVICE_ONLY';
  end if;
  if p_link is not null and (char_length(p_link) > 500 or p_link !~ '^https://') then raise exception 'KR8_CONTENT_BAD_LINK'; end if;
  if p_error is not null and char_length(p_error) > 300 then p_error := left(p_error, 300); end if;
  select * into r from public.kr8_content_queue where id = p_id for update;
  if not found then raise exception 'KR8_CONTENT_NOT_FOUND'; end if;
  if p_platform is null or not (p_platform = any (r.platforms)) then raise exception 'KR8_CONTENT_BAD_PLATFORM'; end if;
  if r.status not in ('approved', 'failed') then raise exception 'KR8_CONTENT_NOT_APPROVED'; end if;

  r.posted := r.posted || jsonb_build_object(p_platform, jsonb_build_object('ok', coalesce(p_ok, false), 'link', p_link, 'error', p_error, 'at', now()));
  select bool_and(coalesce((r.posted -> pl ->> 'ok')::boolean, false)) into ok_all from unnest(r.platforms) pl;
  update public.kr8_content_queue set
    posted        = r.posted,
    status        = case when not coalesce(p_ok, false) then 'failed' when ok_all then 'posted' else status end,
    status_reason = case when not coalesce(p_ok, false) then left(p_platform || ': ' || coalesce(p_error, 'post failed'), 300) else status_reason end,
    updated_at    = now()
  where id = p_id
  returning * into r;
  return r;
end $$;

-- ───────── who may call what ─────────
revoke execute on function public.kr8_admin_content_list(date) from public, anon;
revoke execute on function public.kr8_admin_content_decide(uuid, text, text) from public, anon;
revoke execute on function public.kr8_admin_content_approve_all(date) from public, anon;
grant execute on function public.kr8_admin_content_list(date) to authenticated;
grant execute on function public.kr8_admin_content_decide(uuid, text, text) to authenticated;
grant execute on function public.kr8_admin_content_approve_all(date) to authenticated;

revoke execute on function public.kr8_content_put(jsonb, boolean) from public, anon, authenticated;
revoke execute on function public.kr8_content_due() from public, anon, authenticated;
revoke execute on function public.kr8_content_mark_posted(uuid, text, text, boolean, text) from public, anon, authenticated;
grant execute on function public.kr8_content_put(jsonb, boolean) to service_role;
grant execute on function public.kr8_content_due() to service_role;
grant execute on function public.kr8_content_mark_posted(uuid, text, text, boolean, text) to service_role;

notify pgrst, 'reload schema';

/* ───────── DRY RUN (paste into the SQL editor; everything rolls back) ─────────
begin;
-- (paste the whole migration above here first)
insert into public.kr8_content_queue (day, slot, slot_time, format, title_en, platforms)
values ((now() at time zone 'Asia/Bangkok')::date, 1, now() + interval '2 hours', 'reel', 'Dry run 1', array['instagram','tiktok']),
       ((now() at time zone 'Asia/Bangkok')::date, 2, now() - interval '1 minute', 'carousel', 'Dry run 2 (slot passed)', array['instagram']);
-- act as an admin: put a real admin's auth.users id in "sub"
select set_config('request.jwt.claims', json_build_object('sub', (select u.id from auth.users u join public.kr8_admin_emails a on a.email = lower(u.email) limit 1), 'role', 'authenticated')::text, true);
set local role authenticated;
select slot, status from public.kr8_admin_content_list(null);                        -- 2 rows, both 'review'
select public.kr8_admin_content_approve_all(null);                                     -- 1 (slot 2 already past its time)
select slot, status, founder_note from public.kr8_admin_content_list(null);          -- slot 1 approved, slot 2 still review
-- (the table itself is closed to admins too; decide by id from the list above, e.g.)
-- select status from public.kr8_admin_content_decide('<id of slot 1>', 'change', 'Hook weak');   -- 'change'
-- select status from public.kr8_admin_content_decide('<id of slot 1>', 'change', null);          -- ERROR KR8_CONTENT_NOTE_REQUIRED (aborts: rollback)
-- as the publisher:
reset role;
select set_config('request.jwt.claims', '{"role":"service_role"}', true);
select slot, status from public.kr8_content_due();                                      -- nothing yet (slot 1 is 2 h away); slot 2 is now 'held'
-- (tested 15 Dec on a local Postgres 16 with stub auth/storage: 30 checks incl. anon/member/no-sub/fake-service denials, held, late approve, posted, failed, put rules)
select slot, status, status_reason from public.kr8_content_queue where title_en like 'Dry run%';
rollback;
*/
