-- m431 (15 Dec 2026, women-growth audit): two small personal dings through the EXISTING ding pipeline
-- (kr8_push_queue -> kr8_push_outbox -> kringapp.com/api/push, LINE via the Kring OA). NOT applied. Undo: m431_author_pings_UNDO.sql
--   A. "Your first Reel got N likes"  - once per first Reel, 1-48 h after approval, at author_ping_likes+ likes from other members
--   B. "You're N Rings from a prize seat today" - daily race (daily2) only, afternoon window, N <= author_ping_gap_max
-- Rules: LINE to women only (gender = 'female'; push_queue also blocks 'male'); at most ONE personal ding per member per Bangkok day
--   (any kind except reward/verified counts, so digest/comeback/friend dings already sent today block these and vice versa as far
--   as order allows); quiet hours = Bangkok author_ping_from_h..author_ping_to_h and nobody active in the last digest_quiet_hours;
--   LINE only while kr8_digest_line_room() (push_line_cap, digest_line_month_cap, live OA quota) leaves more than author_ping_line_spare;
--   at most author_ping_run_max per run; members in kr8_help_no_auto, ghosts, test, minor-held, prize-banned never get one.
-- Kind 'admin' on purpose: the live worker (functions/_lib/push-core.js buildPayload) prints row.title/row.body ONLY for kind 'admin'.
-- Switch: author_ping_on = 0 after applying (dry run only). Founder turns it on with: update kr8_rings_config set value = 1 where key = 'author_ping_on';
-- and adds the cron line at the bottom (left commented out).

insert into public.kr8_rings_config (key, value, note) values
  ('author_ping_on', 0, 'm431: 1 = send first-Reel-likes and race-gap dings (0 = dry run only)'),
  ('author_ping_likes', 2, 'm431: likes from others on a first Reel before the "your first Reel got N likes" ding'),
  ('author_ping_gap_max', 5, 'm431: race-gap ding only when this many Rings or fewer from a seat'),
  ('author_ping_gap_from_h', 16, 'm431: race-gap ding from this Bangkok hour (race closes at daily2_close_hour)'),
  ('author_ping_from_h', 10, 'm431: no dings before this Bangkok hour'),
  ('author_ping_to_h', 21, 'm431: no dings from this Bangkok hour'),
  ('author_ping_line_spare', 20, 'm431: keep this many LINE messages of the month for other dings'),
  ('author_ping_run_max', 30, 'm431: most dings per run')
on conflict (key) do nothing;

create or replace function public.kr8_author_ping_run(p_dry boolean default true)
 returns jsonb
 language plpgsql
 security definer
 set search_path to 'public', 'pg_temp'
as $function$
declare
  on_ int := public.kr8_rcfg('author_ping_on', 0);
  d date := public.kr8_bkk_day();
  d0 timestamptz := public.kr8_day_start(public.kr8_bkk_day());
  hr int := extract(hour from (now() at time zone 'Asia/Bangkok'))::int;
  h_from int := least(greatest(public.kr8_rcfg('author_ping_from_h', 10), 0), 23);
  h_to int := least(greatest(public.kr8_rcfg('author_ping_to_h', 21), 1), 24);
  g_from int := least(greatest(public.kr8_rcfg('author_ping_gap_from_h', 16), 0), 23);
  close_h int := least(greatest(public.kr8_rcfg('daily2_close_hour', 20), 1), 24);
  min_likes int := least(greatest(public.kr8_rcfg('author_ping_likes', 2), 1), 50);
  gap_max int := least(greatest(public.kr8_rcfg('author_ping_gap_max', 5), 1), 50);
  quiet int := least(greatest(public.kr8_rcfg('digest_quiet_hours', 6), 0), 48);
  run_max int := least(greatest(public.kr8_rcfg('author_ping_run_max', 30), 0), 200);
  room int := public.kr8_digest_line_room() - greatest(public.kr8_rcfg('author_ping_line_spare', 20), 0);
  race_on boolean := public.kr8_rcfg('daily_rules_v2', 0) = 1;
  done uuid[] := '{}';
  r record; th boolean; t text; b text; ln boolean; n int := 0; nl int := 0; out jsonb := '[]'::jsonb; floor_r int; q jsonb;
begin
  if auth.uid() is not null and not public.kr8_is_admin() then raise exception 'KR8_ADMIN_ONLY'; end if;   -- cron (postgres) or the founder
  if on_ <> 1 and not coalesce(p_dry, true) then return jsonb_build_object('skipped', 'switch off'); end if;
  if not coalesce(p_dry, true) and (hr < h_from or hr >= h_to) then return jsonb_build_object('skipped', 'quiet hours', 'hour', hr); end if;
  perform pg_advisory_xact_lock(hashtext('kr8_author_ping_run'));

  -- A. first Reel likes
  for r in
    with firsts as (
      select distinct on (p.author) p.id, p.author, coalesce(p.reviewed_at, p.created_at) appr, p.hidden
        from public.kr8_posts p
       where p.kind = 'reel' and p.status = 'approved' and not coalesce(p.hidden, false)
       order by p.author, p.created_at, p.id)
    select f.id post, f.author uid, m.gender, m.member_no,
           (select count(*)::int from public.kr8_post_likes l
             where l.post_id = f.id and l.user_id <> f.author and not public.kr8_is_team(l.user_id) and not public.kr8_linked(l.user_id, f.author)) likes
      from firsts f join public.kr8_members m on m.user_id = f.author
     where f.appr between now() - interval '48 hours' and now() - interval '1 hour'
       and public.kr8_is_real_member(f.author) and not coalesce(m.ghost, false) and not public.kr8_minor_held(f.author)
       and not exists (select 1 from public.kr8_help_no_auto x where x.user_id = f.author)
       and not exists (select 1 from public.kr8_prize_bans_active bn where bn.member_no = m.member_no)
       and not exists (select 1 from public.kr8_push_msgs x where x.kind = 'admin' and x.ref_id = md5('frl:' || f.id::text)::uuid)
     order by f.appr
  loop
    continue when r.likes < min_likes;
    exit when n >= run_max;
    continue when coalesce(public.kr8_last_seen(r.uid), '-infinity') > now() - make_interval(hours => quiet);
    continue when exists (select 1 from public.kr8_push_msgs x where x.to_user = r.uid and x.created_at >= d0 and x.kind not in ('reward', 'verified'));
    ln := coalesce(r.gender, '') = 'female' and room - nl > 0
          and exists (select 1 from public.kr8_line_links ll join public.kr8_push_line x on x.line_sub = ll.line_sub where ll.user_id = r.uid and x.friend);
    continue when not ln and not exists (select 1 from public.kr8_push_subs s where s.user_id = r.uid);   -- nothing would reach her
    th := public.kr8_push_lang(r.uid) = 'th';
    t := case when th then 'รีลแรกของคุณได้ ' || r.likes || ' ไลก์แล้ว 💗' else 'Your first Reel got ' || r.likes || case when r.likes = 1 then ' like 💗' else ' likes 💗' end end;
    b := case when th then 'คนในกรุงเทพฯ ชอบรีลของคุณ · แตะเพื่อดูรีลของคุณ' else 'People in Bangkok like it · tap to see your Reel' end;
    out := out || jsonb_build_object('type', 'first_reel_likes', 'no', r.member_no, 'line', ln, 'title', t, 'body', b);
    if not coalesce(p_dry, true) then
      q := public.kr8_push_queue('admin', r.uid, false, t, b, '/app/?reel=' || r.post::text, md5('frl:' || r.post::text)::uuid, ln);
      nl := nl + coalesce((q ->> 'lines')::int, 0);
    elsif ln then nl := nl + 1;
    end if;
    done := done || r.uid; n := n + 1;
  end loop;

  -- B. daily race: N Rings from a prize seat (afternoon, before the race closes)
  if race_on and (coalesce(p_dry, true) or (hr >= g_from and hr < close_h)) then
    select min(s.rings) into floor_r from public.kr8_d2_seats(d, false) s
     where s.seat is not null and s.seat > public.kr8_rcfg('daily2_full_seats', 5);
    if floor_r is not null and (select count(*) from public.kr8_d2_seats(d, false) s where s.seat is not null and s.seat > public.kr8_rcfg('daily2_full_seats', 5))
                               >= public.kr8_rcfg('daily2_seats', 14) - public.kr8_rcfg('daily2_full_seats', 5) then
      for r in
        select x.member_id uid, x.rings, m.gender, m.member_no, floor_r - x.rings + 1 gap
          from public.kr8_d2_rings(d, false) x join public.kr8_members m on m.user_id = x.member_id
         where x.rings > 0 and floor_r - x.rings + 1 between 1 and gap_max
           and not exists (select 1 from public.kr8_d2_seats(d, false) s where s.member_id = x.member_id and s.seat is not null)
           and public.kr8_is_real_member(x.member_id) and not coalesce(m.ghost, false) and not public.kr8_minor_held(x.member_id)
           and not exists (select 1 from public.kr8_help_no_auto h where h.user_id = x.member_id)
           and not exists (select 1 from public.kr8_prize_bans_active bn where bn.member_no = m.member_no)
         order by gap, x.rings desc
      loop
        exit when n >= run_max;
        continue when r.uid = any (done);
        continue when coalesce(public.kr8_last_seen(r.uid), '-infinity') > now() - make_interval(hours => quiet);
        continue when exists (select 1 from public.kr8_push_msgs x where x.to_user = r.uid and x.created_at >= d0 and x.kind not in ('reward', 'verified'));
        ln := coalesce(r.gender, '') = 'female' and room - nl > 0
              and exists (select 1 from public.kr8_line_links ll join public.kr8_push_line x on x.line_sub = ll.line_sub where ll.user_id = r.uid and x.friend);
        continue when not ln and not exists (select 1 from public.kr8_push_subs s where s.user_id = r.uid);
        th := public.kr8_push_lang(r.uid) = 'th';
        t := case when th then case when r.gap = 1 then 'อีก 1 ริงก็ได้ที่นั่งรางวัลวันนี้' else 'อีก ' || r.gap || ' ริงก็ได้ที่นั่งรางวัลวันนี้' end
                  else 'You''re ' || r.gap || case when r.gap = 1 then ' Ring' else ' Rings' end || ' from a prize seat today' end;
        b := case when th then 'แข่งวันนี้ปิด ' || close_h || ':00 น. · โพสต์รูปหรือรีลวันนี้ได้ริงเพิ่ม'
                  else 'Today''s race closes at ' || close_h || ':00 · a photo or Reel today adds Rings' end;
        out := out || jsonb_build_object('type', 'race_gap', 'no', r.member_no, 'gap', r.gap, 'line', ln, 'title', t, 'body', b);
        if not coalesce(p_dry, true) then
          q := public.kr8_push_queue('admin', r.uid, false, t, b, '/app/?go=weekly', md5('d2gap:' || d::text || ':' || r.uid::text)::uuid, ln);
          nl := nl + coalesce((q ->> 'lines')::int, 0);
        elsif ln then nl := nl + 1;
        end if;
        done := done || r.uid; n := n + 1;
      end loop;
    end if;
  end if;

  return jsonb_build_object('dry', coalesce(p_dry, true), 'on', on_ = 1, 'hour', hr, 'n', n, 'line', nl, 'line_room', room, 'floor', floor_r, 'msgs', out);
end $function$;

revoke execute on function public.kr8_author_ping_run(boolean) from public, anon, authenticated;

-- cron, ONLY after the founder says yes (every 30 min; the function itself keeps quiet hours):
-- select cron.schedule('kr8_author_ping', '*/30 * * * *', $$select public.kr8_author_ping_run(false)$$);
