-- m338_photo_music.sql  (10 Dec 2026)  "Photo with music" (founder approved the 4 screens, said "go" for this migration).
-- Adds only nullable columns + one small lookup table; old clients keep working (the old 4-argument kr8_create_photo is not touched).
--  1. kr8_music_tracks: the 15 Pixabay tracks shipped with the app (public/media/music/library.json). Server-only (RLS on, no policies).
--  2. kr8_posts: music_track, music_start (seconds), music_effect. Only photo posts may carry music (check constraint). Reels keep their own sound.
--  3. kr8_create_photo: new 7-argument form (+ p_music_track, p_music_start, p_music_effect), validated: track known + active,
--     start inside the track's length, effect in the allowed list.
--  4. kr8_feed_order: the main Feed stays Reels-only, plus photos WITH music (still behind the m226 rule: a photo reaches the
--     Feed only after it is promoted / feed_off = false, exactly like every other photo).
--  5. kr8_member_photos: each photo also returns its music (null when none).
--  6. kr8_post_music(uuid[]): music of up to 100 visible posts, for the feed (same audience as kr8_feed_ranked, which guests can read).
-- Backups: kr8_fn_backups rows '<name>_pre_music_10dec' (kr8_create_photo is backed up although its 4-argument form is not changed).  UNDO: m338_photo_music_UNDO.sql

-- 0. backups of every function this changes
insert into public.kr8_fn_backups (name, saved_at, def)
select p.proname || '_pre_music_10dec', now(), pg_get_functiondef(p.oid)
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname in ('kr8_create_photo', 'kr8_feed_order', 'kr8_member_photos');

-- 1. track list (server copy of the app's library: id + length, for validation)
create table if not exists public.kr8_music_tracks (
  id text primary key check (id ~ '^[a-z0-9-]{2,40}$'),
  title text not null,
  artist text not null,
  duration_s numeric(7,2) not null check (duration_s > 15),
  licence text not null default 'Pixabay Content License',
  source_url text,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
alter table public.kr8_music_tracks enable row level security;
revoke all on public.kr8_music_tracks from public, anon, authenticated;
insert into public.kr8_music_tracks (id, title, artist, duration_s, source_url) values
  ('dance-upbeat-pop', 'Dance Upbeat Pop', 'Kulakovka', 132.05, 'https://pixabay.com/music/dance-dance-upbeat-pop-611603/'),
  ('party-pop', 'Party Pop', 'AtlasAudio', 201.04, 'https://pixabay.com/music/dance-party-pop-606271/'),
  ('i-promise-you', 'I Promise You', 'ElectroAnimals', 154.17, 'https://pixabay.com/music/pop-i-promise-you-645047/'),
  ('lofi-music', 'LoFi Music', 'prettyjohn1', 75.86, 'https://pixabay.com/music/lofi-lofi-lofi-music-587176/'),
  ('lofi-background', 'Lofi Background', 'BLESKSOUND', 177.21, 'https://pixabay.com/music/lofi-lofi-background-643152/'),
  ('synthwave-monume', 'Synthwave', 'Monume', 146.86, 'https://pixabay.com/music/synthwave-synthwave-636319/'),
  ('synthwave-no-copyright', 'Synthwave Night', 'MiroMaxMusic', 133.54, 'https://pixabay.com/music/synth-pop-synthwave-no-copyright-630654/'),
  ('synthwave-pop', 'Synthwave Pop', 'Kulakovka', 143.78, 'https://pixabay.com/music/synthwave-synthwave-pop-620528/'),
  ('soul-dive', 'Soul Dive', 'DeltaX-Music', 170.42, 'https://pixabay.com/music/beats-soul-dive-646268/'),
  ('trace-urban-night', 'Trace - Urban Night', 'Rockot', 66.22, 'https://pixabay.com/music/rnb-trace-smoky-urban-night-beat-1min-creators-version-644545/'),
  ('trace-rnb-groove', 'Trace - R&B Groove', 'Rockot', 182.70, 'https://pixabay.com/music/rnb-trace-sensual-rampb-groove-644548/'),
  ('edm-house', 'EDM House', 'DJDoblina', 128.31, 'https://pixabay.com/music/electronic-edm-house-510192/'),
  ('fragmento-edm', 'Fragmento EDM', 'fanchisanchez', 94.34, 'https://pixabay.com/music/dance-fragmento-edm-599109/'),
  ('acoustic-guitar', 'Acoustic Guitar', 'tape-echo', 144.98, 'https://pixabay.com/music/ambient-acoustic-guitar-636462/'),
  ('just-fly', 'Just Fly', 'Rockot', 187.72, 'https://pixabay.com/music/soft-house-just-fly-warm-organic-house-amp-travel-music-647184/')
on conflict (id) do update set title = excluded.title, artist = excluded.artist, duration_s = excluded.duration_s, source_url = excluded.source_url;

-- 2. post columns (nullable; every existing row stays null)
alter table public.kr8_posts add column if not exists music_track text references public.kr8_music_tracks(id);
alter table public.kr8_posts add column if not exists music_start numeric(6,2);
alter table public.kr8_posts add column if not exists music_effect text;
do $do$ begin
  if not exists (select 1 from pg_constraint where conname = 'kr8_posts_music_ck') then
    alter table public.kr8_posts add constraint kr8_posts_music_ck check (
      (music_track is null and music_start is null and music_effect is null)
      or (kind = 'photo' and music_track is not null and music_start >= 0
          and music_effect in ('none', 'zoom', 'pulse', 'pan', 'shake', 'fade')));
  end if;
end $do$;

-- 3. kr8_create_photo, 7-argument form with music. The old 4-argument form is left exactly as it is (old clients call it by
--    its 4 names; the new form has no defaults on the music arguments, so a 4-name call can only match the old one).
--    The new app always sends all 7 (null music = a plain photo).
create or replace function public.kr8_create_photo(p_photo text, p_area text, p_body text, p_place uuid,
  p_music_track text, p_music_start numeric, p_music_effect text)
 returns uuid language plpgsql security definer set search_path to 'public', 'pg_temp'
as $function$
declare uid uuid := auth.uid(); m public.kr8_members; pid uuid; d date := public.kr8_bkk_day(); b text := nullif(btrim(coalesce(p_body, '')), '');
  tr text := nullif(btrim(coalesce(p_music_track, '')), ''); fx text := coalesce(nullif(btrim(coalesce(p_music_effect, '')), ''), 'none');
  st numeric := p_music_start; len numeric;
begin
  if uid is null then raise exception 'KR8_SIGN_IN'; end if;
  select * into m from public.kr8_members where user_id = uid;
  if m.user_id is null then raise exception 'KR8_NO_CARD'; end if;
  if not coalesce(m.verified, false) or coalesce(m.ghost, false) then raise exception 'KR8_VERIFY_FIRST'; end if;
  if p_photo is null or p_photo !~ '^data:image/jpeg;base64,[A-Za-z0-9+/=]+$' or length(p_photo) > 560000 or length(p_photo) < 4000 then raise exception 'KR8_BAD_PHOTO'; end if;
  -- m242: only a photo that passed the daily-photo check (a bit of the member in it)
  if not exists (select 1 from public.kr8_photo_passes x where x.user_id = uid and x.verdict in ('dok','dun') and x.created_at > now() - interval '2 hours'
                   and x.sha = encode(sha256(convert_to(p_photo, 'UTF8')), 'hex')) then raise exception 'KR8_PHOTO_CHECK'; end if;
  if b is not null and not public.kr8_text_ok(b, 140) then raise exception 'KR8_BAD_TEXT'; end if;
  if not public.kr8_area_ok(coalesce(p_area, 'Bangkok')) then raise exception 'KR8_BAD_AREA'; end if;
  -- m338: music (optional). Known active track, start inside the track, effect from the list. No track = no music at all.
  if tr is null then
    if st is not null or nullif(btrim(coalesce(p_music_effect, '')), '') is not null then raise exception 'KR8_BAD_MUSIC'; end if;
    fx := null;
  else
    select t.duration_s into len from public.kr8_music_tracks t where t.id = tr and t.active;
    if len is null then raise exception 'KR8_BAD_MUSIC'; end if;
    st := coalesce(st, 0);
    if st = 'NaN'::numeric or st < 0 or st > len - 1 then raise exception 'KR8_BAD_MUSIC'; end if;
    st := round(st, 2);
    if fx not in ('none', 'zoom', 'pulse', 'pan', 'shake', 'fade') then raise exception 'KR8_BAD_MUSIC'; end if;
  end if;
  perform pg_advisory_xact_lock(hashtext('kr8_photo:' || uid::text));
  if exists (select 1 from public.kr8_posts x where x.author = uid and x.kind = 'photo' and not x.hidden and (x.created_at at time zone 'Asia/Bangkok')::date = d) then
    raise exception 'KR8_PHOTO_DAY';
  end if;
  insert into public.kr8_posts (author, kind, area, body, photo, status, feed_off, feed_off_reason, feed_off_at, music_track, music_start, music_effect)
  values (uid, 'photo', coalesce(p_area, 'Bangkok'), coalesce(b, ''), p_photo, 'approved', true, null, now(), tr, case when tr is null then null else st end, fx)
  returning id into pid;
  if p_place is not null and exists (select 1 from public.kr8_places where id = p_place) then
    insert into public.kr8_post_places (post_id, place_id, position) values (pid, p_place, 1) on conflict do nothing;
  end if;
  return pid;
end $function$;
revoke execute on function public.kr8_create_photo(text, text, text, uuid, text, numeric, text) from public, anon;
grant execute on function public.kr8_create_photo(text, text, text, uuid, text, numeric, text) to authenticated, service_role;

-- 4. Feed: Reels + photos with music (one marked line changed; the rest of kr8_feed_order is untouched)
do $do$
declare d text := pg_get_functiondef('public.kr8_feed_order(text,text)'::regprocedure); n text;
begin
  n := replace(d, $q$and p.kind = 'reel'   -- m251$q$, $q$and (p.kind = 'reel' or (p.kind = 'photo' and p.music_track is not null))   -- m338: + photos with music · m251$q$);
  if n = d then raise exception 'm338: kr8_feed_order marker not found'; end if;
  execute n;
end $do$;

-- 5. Profile photos: + music
do $do$
declare d text := pg_get_functiondef('public.kr8_member_photos(uuid)'::regprocedure); n text;
begin
  n := replace(d, $q$'place', (select jsonb_build_object$q$,
    $q$'music', case when p.music_track is null then null else jsonb_build_object('track', p.music_track, 'start', p.music_start, 'effect', p.music_effect) end,
           'place', (select jsonb_build_object$q$);
  if n = d then raise exception 'm338: kr8_member_photos marker not found'; end if;
  execute n;
end $do$;

-- 6. music for posts on the feed (guests read the feed too, so anon may call this; it only returns what the feed already shows)
create or replace function public.kr8_post_music(p_ids uuid[])
 returns jsonb language sql stable security definer set search_path to 'public', 'pg_temp'
as $function$
  select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'track', p.music_track, 'start', p.music_start, 'effect', p.music_effect)), '[]'::jsonb)
    from public.kr8_posts p
   where p.id = any ((coalesce(p_ids, '{}'::uuid[]))[1:100])
     and p.music_track is not null and p.kind = 'photo' and not p.hidden and p.status = 'approved'
     and (not coalesce(p.feed_off, false) or p.author = auth.uid())
$function$;
revoke execute on function public.kr8_post_music(uuid[]) from public;
grant execute on function public.kr8_post_music(uuid[]) to anon, authenticated, service_role;
