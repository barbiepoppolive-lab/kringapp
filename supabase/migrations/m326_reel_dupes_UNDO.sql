-- m326_reel_dupes_UNDO.sql: back to before m326 (live definitions read 7 Dec 2026). Reels hidden by m326 stay hidden (unhide by hand).
begin;
drop trigger if exists kr8_reel_dup_ins on public.kr8_posts;
drop trigger if exists kr8_reel_dup_prints on public.kr8_reel_prints;
drop trigger if exists kr8_reel_quality_pay on public.kr8_reel_quality;
drop trigger if exists kr8_reel_copies on public.kr8_posts;
drop trigger if exists kr8_reel_ntfy on public.kr8_posts;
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
  v_status := case when approved_n >= 3 and hidden_n = 0 then 'approved' else 'pending' end;

  insert into public.kr8_posts (author, kind, area, body, video_path, poster_path, duration_ms, width, height, status, here_until)
  values (uid, 'reel', p_area, coalesce(btrim(p_body), ''), p_video_path, p_poster_path, p_duration_ms, p_width, p_height, v_status,
          case when p_here then now() + interval '2 hours' end)
  returning id into pid;
  return jsonb_build_object('id', pid, 'status', v_status);
end $function$;

drop function if exists public.kr8_reel_ntfy_trg();
drop function if exists public.kr8_fntfy_reel(uuid);
drop function if exists public.kr8_reel_copies_trg();
drop function if exists public.kr8_reel_quality_pay_trg();
drop function if exists public.kr8_reel_dup_prints_trg();
drop function if exists public.kr8_reel_dup_ins_trg();
drop function if exists public.kr8_reel_pay_ok(uuid);
drop function if exists public.kr8_reel_copies(uuid);
drop function if exists public.kr8_reel_copy_of(uuid);
drop function if exists public.kr8_reel_same_clip(uuid, uuid);
drop function if exists public.kr8_reel_size(text);
commit;
