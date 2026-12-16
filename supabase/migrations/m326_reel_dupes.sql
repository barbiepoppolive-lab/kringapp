-- m326 (round 24, 7 Dec 2026, founder "Fix"): stop junk and duplicate Reels. NOT APPLIED. Needs m325. Undo: m326_reel_dupes_UNDO.sql.
--  1. Same clip: a Reel matching one of the SAME author's earlier Reels (last 30 days) is hidden with a bilingual note and earns no Rings.
--     Match = duration within 150 ms AND (the same file size in storage, or a matching rich print dhash <= 6 bits). Checked at insert
--     (file size; prints do not exist yet) and again when the prints arrive (kr8_reel_prints insert); a later copy is hidden and, if it
--     was paid, unpaid by the m325 trigger.
--  2. Reel Rings only after the check: kr8_rv_post_pay pays a Reel only once kr8_reel_quality says suggest = 'feed' or a person was seen
--     (any frame person >= 80); the pay runs when the check lands (kr8_reel_quality trigger). Reels still go live as before.
--  3. Hide one copy, hide all: hiding (status hidden / hidden) or feed-off on a Reel applies to every copy of the same clip by that author.
--  4. Junk strikes: 2+ hidden Reels in the last 14 days -> new Reels wait for approval (replaces "any hidden Reel ever").
--     Every Reel that goes live at once sends the founder an ntfy with a one-tap Hide (admin #hide/<post>, English).
begin;

create or replace function public.kr8_reel_size(p_path text) returns bigint
language sql stable security definer set search_path to 'public', 'pg_temp' as $$
  select (o.metadata ->> 'size')::bigint from storage.objects o where o.bucket_id = 'kr8-reels' and o.name = p_path $$;

-- are posts a and b the same clip by the same author?
create or replace function public.kr8_reel_same_clip(a uuid, b uuid) returns boolean
language sql stable security definer set search_path to 'public', 'pg_temp' as $$
  select exists (
    select 1 from public.kr8_posts p join public.kr8_posts q on q.id = b
     where p.id = a and p.id <> q.id and p.author = q.author and p.kind = 'reel' and q.kind = 'reel'
       and abs(coalesce(p.duration_ms, -1000) - coalesce(q.duration_ms, -5000)) <= 150
       and (public.kr8_reel_size(p.video_path) = public.kr8_reel_size(q.video_path)
            or exists (select 1 from public.kr8_reel_prints x join public.kr8_reel_prints y on y.post_id = q.id
                        where x.post_id = p.id and public.kr8_print_rich(x.dhash) and public.kr8_print_rich(y.dhash)
                          and bit_count((x.dhash # y.dhash)::bit(64)) <= 6))) $$;

-- the earlier Reel this one copies (null = none)
create or replace function public.kr8_reel_copy_of(p_post uuid) returns uuid
language sql stable security definer set search_path to 'public', 'pg_temp' as $$
  select q.id from public.kr8_posts p join public.kr8_posts q on q.author = p.author and q.kind = 'reel' and q.id <> p.id
                   and q.created_at < p.created_at and q.created_at > p.created_at - interval '30 days'
                   and abs(coalesce(p.duration_ms, -1000) - coalesce(q.duration_ms, -5000)) <= 150
   where p.id = p_post and p.kind = 'reel' and public.kr8_reel_same_clip(p.id, q.id)
   order by q.created_at limit 1 $$;

-- every copy of the same clip by that author (both directions, 30 days)
create or replace function public.kr8_reel_copies(p_post uuid) returns setof uuid
language sql stable security definer set search_path to 'public', 'pg_temp' as $$
  select q.id from public.kr8_posts p join public.kr8_posts q on q.author = p.author and q.kind = 'reel' and q.id <> p.id
                   and q.created_at between p.created_at - interval '30 days' and p.created_at + interval '30 days'
                   and abs(coalesce(p.duration_ms, -1000) - coalesce(q.duration_ms, -5000)) <= 150
   where p.id = p_post and p.kind = 'reel' and public.kr8_reel_same_clip(p.id, q.id) $$;



-- 1a. at insert: the same file (size + duration) as an earlier Reel of the author -> hidden, no Rings
create or replace function public.kr8_reel_dup_ins_trg() returns trigger
language plpgsql security definer set search_path to 'public', 'pg_temp' as $$
declare sz bigint;
begin
  if new.kind <> 'reel' or new.video_path is null then return new; end if;
  sz := public.kr8_reel_size(new.video_path);
  if sz is not null and exists (select 1 from public.kr8_posts q where q.author = new.author and q.kind = 'reel' and q.created_at > now() - interval '30 days'
                                   and abs(coalesce(q.duration_ms, -5000) - coalesce(new.duration_ms, -1000)) <= 150 and public.kr8_reel_size(q.video_path) = sz) then
    new.status := 'hidden'; new.reviewed_at := now();
    new.review_note := 'คลิปนี้ซ้ำกับรีลก่อนหน้าของคุณ โพสต์คลิปใหม่เพื่อรับริงนะ' || chr(10) || 'This is the same clip as your earlier Reel. Post a new one to earn Rings.';
  end if;
  return new;
exception when others then raise warning 'kr8_reel_dup_ins_trg: %', sqlerrm; return new;
end $$;
drop trigger if exists kr8_reel_dup_ins on public.kr8_posts;
create trigger kr8_reel_dup_ins before insert on public.kr8_posts for each row when (new.kind = 'reel') execute function public.kr8_reel_dup_ins_trg();

-- 1b. when the prints arrive: a later copy of an earlier Reel -> hidden (the m325 trigger takes back any Rings)
create or replace function public.kr8_reel_dup_prints_trg() returns trigger
language plpgsql security definer set search_path to 'public', 'pg_temp' as $$
declare pid uuid := coalesce(new.post_id, (select p.id from public.kr8_posts p where p.video_path = new.video_path limit 1));
begin
  if pid is null then return null; end if;
  if exists (select 1 from public.kr8_posts p where p.id = pid and p.kind = 'reel' and p.status <> 'hidden' and not coalesce(p.hidden, false)
                and p.created_at > now() - interval '30 days')
     and public.kr8_reel_copy_of(pid) is not null then
    update public.kr8_posts set status = 'hidden', reviewed_at = now(), review_note = 'คลิปนี้ซ้ำกับรีลก่อนหน้าของคุณ โพสต์คลิปใหม่เพื่อรับริงนะ' || chr(10) || 'This is the same clip as your earlier Reel. Post a new one to earn Rings.' where id = pid;
  end if;
  return null;
exception when others then raise warning 'kr8_reel_dup_prints_trg: %', sqlerrm; return null;
end $$;
drop trigger if exists kr8_reel_dup_prints on public.kr8_reel_prints;
create trigger kr8_reel_dup_prints after insert on public.kr8_reel_prints for each row execute function public.kr8_reel_dup_prints_trg();

-- 2. Rings only after the check
create or replace function public.kr8_reel_pay_ok(p_post uuid) returns boolean
language sql stable security definer set search_path to 'public', 'pg_temp' as $$
  select exists (select 1 from public.kr8_reel_quality q where q.post_id = p_post
                   and (q.suggest = 'feed' or exists (select 1 from jsonb_array_elements(coalesce(q.features -> 'frames', '[]'::jsonb)) f
                                                      where coalesce((f ->> 'person')::numeric, 0) >= 80))) $$;
CREATE OR REPLACE FUNCTION public.kr8_rv_post_pay(p_post uuid)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare p public.kr8_posts; d date; n int; k int;
begin
  select * into p from public.kr8_posts where id = p_post;
  if p.id is null or p.kind not in ('reel', 'photo') or p.status <> 'approved' or coalesce(p.hidden, false) then return 0; end if;
  if not public.kr8_rv_ok_member(p.author) then return 0; end if;
  if p.kind = 'reel' and not public.kr8_reel_pay_ok(p.id) then return 0; end if;   -- m326: Rings only after the quality / person check
  d := (p.created_at at time zone 'Asia/Bangkok')::date;
  if d < public.kr8_bkk_day() - 1 then return 0; end if;
  perform pg_advisory_xact_lock(hashtext('kr8_rv_post:' || p.author::text));
  if exists (select 1 from public.kr8_rings_ledger where member_id = p.author and reason = 'task' and ref_id = d::text || ':rvpost:' || p.id) then return 0; end if;
  select count(*) filter (where ref_id like d::text || ':rvpost:%') - count(*) filter (where ref_id like d::text || ':undo:rvpost:%') into k
    from public.kr8_rings_ledger where member_id = p.author and reason = 'task';
  if k >= public.kr8_rcfg('rv_post_day', 2) then return 0; end if;
  n := case when p.kind = 'reel' and p.self_in_frame is distinct from false then public.kr8_rcfg('rv_post_reel', 5) else public.kr8_rcfg('rv_post_photo', 3) end;
  insert into public.kr8_rings_ledger (member_id, delta, reason, ref_id) values (p.author, n, 'task', d::text || ':rvpost:' || p.id)
    on conflict (member_id, reason, ref_id) do nothing;
  return n;
end $function$;

CREATE OR REPLACE FUNCTION public.kr8_rv_post_unpay(p_post uuid)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare p public.kr8_posts; d date; paid int; q record; k int; n int;
begin
  select * into p from public.kr8_posts where id = p_post;
  if p.id is null then return 0; end if;
  d := (p.created_at at time zone 'Asia/Bangkok')::date;
  perform pg_advisory_xact_lock(hashtext('kr8_rv_post:' || p.author::text));
  select delta into paid from public.kr8_rings_ledger where member_id = p.author and reason = 'task' and ref_id = d::text || ':rvpost:' || p.id;
  if paid is null or exists (select 1 from public.kr8_rings_ledger where member_id = p.author and reason = 'task' and ref_id = d::text || ':undo:rvpost:' || p.id) then return 0; end if;
  insert into public.kr8_rings_ledger (member_id, delta, reason, ref_id) values (p.author, -paid, 'task', d::text || ':undo:rvpost:' || p.id);
  -- give the freed slot to the next good, unpaid post of that same day (any day, so backfills are fair)
  for q in select x.* from public.kr8_posts x
            where x.author = p.author and x.kind in ('reel','photo') and x.status = 'approved' and not coalesce(x.hidden, false)
              and (x.created_at at time zone 'Asia/Bangkok')::date = d
              and (x.kind <> 'reel' or public.kr8_reel_pay_ok(x.id))   -- m326
              and not exists (select 1 from public.kr8_rings_ledger l where l.member_id = p.author and l.reason = 'task' and l.ref_id = d::text || ':rvpost:' || x.id)
            order by x.created_at loop
    select count(*) filter (where ref_id like d::text || ':rvpost:%') - count(*) filter (where ref_id like d::text || ':undo:rvpost:%') into k
      from public.kr8_rings_ledger where member_id = p.author and reason = 'task';
    exit when k >= public.kr8_rcfg('rv_post_day', 2);
    n := case when q.kind = 'reel' and q.self_in_frame is distinct from false then public.kr8_rcfg('rv_post_reel', 5) else public.kr8_rcfg('rv_post_photo', 3) end;
    insert into public.kr8_rings_ledger (member_id, delta, reason, ref_id) values (p.author, n, 'task', d::text || ':rvpost:' || q.id)
      on conflict (member_id, reason, ref_id) do nothing;
  end loop;
  return paid;
end $function$;

create or replace function public.kr8_reel_quality_pay_trg() returns trigger
language plpgsql security definer set search_path to 'public', 'pg_temp' as $$
begin
  if public.kr8_reel_pay_ok(new.post_id) and exists (select 1 from public.kr8_posts p where p.id = new.post_id and public.kr8_rv_for(p.author)) then
    perform public.kr8_rv_post_pay(new.post_id);
  end if;
  return null;
exception when others then raise warning 'kr8_reel_quality_pay_trg: %', sqlerrm; return null;
end $$;
drop trigger if exists kr8_reel_quality_pay on public.kr8_reel_quality;
create trigger kr8_reel_quality_pay after insert or update of suggest, features on public.kr8_reel_quality for each row execute function public.kr8_reel_quality_pay_trg();

-- 3. hide one copy -> hide all; feed-off one copy -> feed-off all (never the other way)
create or replace function public.kr8_reel_copies_trg() returns trigger
language plpgsql security definer set search_path to 'public', 'pg_temp' as $$
begin
  if pg_trigger_depth() > 1 then return null; end if;
  -- an automatic same-clip hide (rule 1) never reaches the original: only a real hide / feed-off spreads
  if position('same clip as your earlier Reel' in coalesce(new.review_note, '')) > 0 then return null; end if;
  if (new.status = 'hidden' or coalesce(new.hidden, false)) and not (old.status = 'hidden' or coalesce(old.hidden, false)) then
    update public.kr8_posts set status = 'hidden', reviewed_at = now(), review_note = coalesce(new.review_note, review_note)
     where id in (select public.kr8_reel_copies(new.id)) and status <> 'hidden' and not coalesce(hidden, false);
  end if;
  if coalesce(new.feed_off, false) and not coalesce(old.feed_off, false) then
    update public.kr8_posts set feed_off = true, feed_off_reason = new.feed_off_reason, feed_off_at = now(), feed_off_by = new.feed_off_by
     where id in (select public.kr8_reel_copies(new.id)) and not coalesce(feed_off, false);
  end if;
  return null;
exception when others then raise warning 'kr8_reel_copies_trg: %', sqlerrm; return null;
end $$;
drop trigger if exists kr8_reel_copies on public.kr8_posts;
create trigger kr8_reel_copies after update of status, hidden, feed_off on public.kr8_posts for each row when (new.kind = 'reel') execute function public.kr8_reel_copies_trg();

-- 4. junk strikes
CREATE OR REPLACE FUNCTION public.kr8_create_reel(p_video_path text, p_poster_path text, p_duration_ms integer, p_width integer, p_height integer, p_area text, p_body text DEFAULT NULL::text, p_here boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare uid uuid := auth.uid(); n int; v_size bigint; v_mime text; v_status text; pid uuid; approved_n int; hidden_n int;
begin
  if uid is null then raise exception 'KR8_SIGN_IN'; end if;
  if not exists (select 1 from public.kr8_members where user_id = uid) then raise exception 'KR8_NO_CARD'; end if;
  if p_area is null or not public.kr8_area_ok(p_area) then raise exception 'KR8_BAD_AREA'; end if;   -- area pin is required
  if coalesce(btrim(p_body), '') <> '' and not public.kr8_text_ok(p_body, 280) then raise exception 'KR8_BAD_TEXT'; end if;
  if p_duration_ms is null or p_duration_ms not between 4500 and 61000 then raise exception 'KR8_REEL_LENGTH'; end if;
  if p_width is null or p_height is null or p_height <= p_width then raise exception 'KR8_REEL_VERTICAL'; end if;
  if p_video_path is null or split_part(p_video_path, '/', 1) <> uid::text
     or p_video_path !~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.(mp4|webm|mov)$' then raise exception 'KR8_REEL_FILE'; end if;
  if p_poster_path is null or split_part(p_poster_path, '/', 1) <> uid::text
     or p_poster_path !~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.jpg$' then raise exception 'KR8_REEL_FILE'; end if;
  if to_regclass('storage.objects') is not null then
    execute $q$select (metadata->>'size')::bigint, metadata->>'mimetype' from storage.objects
               where bucket_id = 'kr8-reels' and name = $1$q$ into v_size, v_mime using p_video_path;
    if v_mime is null or v_mime !~ '^video/' or coalesce(v_size, 0) > 52428800 then raise exception 'KR8_REEL_FILE'; end if;
    execute $q$select metadata->>'mimetype' from storage.objects where bucket_id = 'kr8-reels' and name = $1$q$ into v_mime using p_poster_path;
    if v_mime is distinct from 'image/jpeg' then raise exception 'KR8_REEL_FILE'; end if;
  end if;
  if exists (select 1 from public.kr8_posts where video_path = p_video_path) then raise exception 'KR8_REEL_FILE'; end if;
  select count(*) into n from public.kr8_posts where author = uid and kind = 'reel' and created_at > now() - interval '1 day';
  if n >= 10 then raise exception 'KR8_SLOW_DOWN'; end if;

  -- trusted creators (3+ approved Reels, none hidden) go straight to the feed; everyone else waits for review
  select count(*) filter (where status = 'approved' and (not hidden or (member_deleted_at is not null and not coalesce(hidden_before_delete, true)))), count(*) filter (where status = 'hidden' or (hidden and (member_deleted_at is null or coalesce(hidden_before_delete, true))))
    into approved_n, hidden_n from public.kr8_posts where author = uid and kind = 'reel';
  -- m326 junk strikes: 2+ hidden Reels in the last 14 days -> new Reels wait for approval (instead of: any hidden Reel ever)
  select count(*) into hidden_n from public.kr8_posts where author = uid and kind = 'reel' and created_at > now() - interval '14 days'
     and (status = 'hidden' or (hidden and member_deleted_at is null));
  v_status := case when approved_n >= 3 and hidden_n < 2 then 'approved' else 'pending' end;

  insert into public.kr8_posts (author, kind, area, body, video_path, poster_path, duration_ms, width, height, status, here_until)
  values (uid, 'reel', p_area, coalesce(btrim(p_body), ''), p_video_path, p_poster_path, p_duration_ms, p_width, p_height, v_status,
          case when p_here then now() + interval '2 hours' end)
  returning id into pid;
  return jsonb_build_object('id', pid, 'status', v_status);
end $function$;

-- 4b. every Reel that goes live at once -> the founder gets an ntfy with a one-tap Hide (English)
create or replace function public.kr8_fntfy_reel(p_post uuid) returns bigint
language plpgsql security definer set search_path to 'public', 'extensions', 'pg_temp' as $$
declare p public.kr8_posts; m public.kr8_members; t text; rid bigint;
begin
  select * into p from public.kr8_posts where id = p_post;
  select * into m from public.kr8_members where user_id = p.author;
  t := (select s.decrypted_secret from vault.decrypted_secrets s where s.name = 'founder_ntfy_topic' limit 1);
  if p.id is null or t is null or t !~ '^[A-Za-z0-9_-]{6,64}$' then return null; end if;
  select net.http_post(url := 'https://ntfy.sh/',
    body := jsonb_build_object('topic', t, 'title', left(public.kr8_fn_en('New Reel live · #' || coalesce(m.member_no::text, '?') || ' ' || coalesce(m.first_name, '')), 160),
              'message', left(public.kr8_fn_en(round(coalesce(p.duration_ms, 0) / 1000.0, 1) || ' s · ' || coalesce(p.area, '') || '. It is already in the feed. Tap Hide to take it down.'), 900),
              'priority', 3, 'tags', '["movie_camera"]'::jsonb,
              'click', 'https://kringapp.com/app/admin.html#inbox/case/r%3A' || p.author::text,
              'actions', jsonb_build_array(jsonb_build_object('action', 'view', 'label', 'Hide', 'url', 'https://kringapp.com/app/admin.html#hide/' || p.id::text, 'clear', true))),
    timeout_milliseconds := 10000) into rid;
  return rid;
exception when others then raise warning 'kr8_fntfy_reel: %', sqlerrm; return null;
end $$;
create or replace function public.kr8_reel_ntfy_trg() returns trigger
language plpgsql security definer set search_path to 'public', 'pg_temp' as $$
begin
  if not public.kr8_is_test_member(new.author) then perform public.kr8_fntfy_reel(new.id); end if;
  return null;
exception when others then return null;
end $$;
drop trigger if exists kr8_reel_ntfy on public.kr8_posts;
create trigger kr8_reel_ntfy after insert on public.kr8_posts for each row when (new.kind = 'reel' and new.status = 'approved') execute function public.kr8_reel_ntfy_trg();

revoke all on function public.kr8_reel_size(text) from public, anon, authenticated;
revoke all on function public.kr8_reel_same_clip(uuid, uuid) from public, anon, authenticated;
revoke all on function public.kr8_reel_copy_of(uuid) from public, anon, authenticated;
revoke all on function public.kr8_reel_copies(uuid) from public, anon, authenticated;
revoke all on function public.kr8_reel_pay_ok(uuid) from public, anon, authenticated;
revoke all on function public.kr8_reel_dup_ins_trg() from public, anon, authenticated;
revoke all on function public.kr8_reel_dup_prints_trg() from public, anon, authenticated;
revoke all on function public.kr8_reel_quality_pay_trg() from public, anon, authenticated;
revoke all on function public.kr8_reel_copies_trg() from public, anon, authenticated;
revoke all on function public.kr8_fntfy_reel(uuid) from public, anon, authenticated;
revoke all on function public.kr8_reel_ntfy_trg() from public, anon, authenticated;
commit;
