-- m336 engagement: daily claim + passed push + hearts/recap (9 Dec 2026, approved by founder). All new functions; nothing replaced, so no backups needed.
-- Shared guard: fraud-held (active case, role extra) or prize-banned members never get engagement grants or pushes.
create or replace function public.kr8_engage_blocked(p_user uuid)
 returns boolean language sql stable security definer set search_path to 'public', 'pg_temp'
as $function$
  select exists (select 1 from public.kr8_fraud_members m join public.kr8_fraud_cases c on c.id = m.case_id
                  where m.user_id = p_user and m.released_at is null and c.status = 'active')
      or exists (select 1 from public.kr8_prize_bans b where b.user_id = p_user and b.lifted_at is null)
$function$;
revoke execute on function public.kr8_engage_blocked(uuid) from public, anon, authenticated;

-- engage9/claim.sql  (9 Dec 2026)  NOT APPLIED. Needs founder approval. UNDO at the bottom.
-- A2 Daily claim sheet. Reuses what is already in the database:
--   * table kr8_checkins (member_id, day) — the app already writes a row on every open via kr8_checkin()
--   * kr8_streak(uid) logic (days in a row)
--   * Rings ledger reasons 'checkin' and 'streak' — both are ALREADY allowed by kr8_rings_ledger_reason_check (0046 daily check-in; kr8_checkin pays 0 today)
-- No new ledger reason, no new table. One claim per member per Bangkok day is enforced by the ledger's unique (member_id, reason, ref_id).
-- Off by default: kr8_rings_config 'daily_claim_on' = 0. The app hides the sheet while the state call says on=false (or the function is missing).
--   Day 1-6 of the 7-day strip = +1 Ring ('daily_claim' config, default 1). Day 7 = +1 and a +5 gift ('daily_claim_7', default 5, reason 'streak').
--   A missed day starts the strip again at day 1 (same as kr8_streak).

create or replace function public.kr8_daily_claim_state()
 returns jsonb language plpgsql stable security definer set search_path to 'public', 'pg_temp'
as $function$
declare uid uuid := auth.uid(); d date := public.kr8_bkk_day(); st int; pos int; claimed boolean;
begin
  if uid is null then raise exception 'KR8_SIGN_IN'; end if;
  if not exists (select 1 from public.kr8_members where user_id = uid) then raise exception 'KR8_NO_CARD'; end if;
  if public.kr8_rcfg('daily_claim_on', 0) <> 1 then return jsonb_build_object('on', false); end if;
  with g as (select x.day, x.day - (row_number() over (order by x.day))::int grp
               from (select c.day from public.kr8_checkins c where c.member_id = uid and c.day <= d union select d) x)
  select count(*)::int into st from g where grp = (select grp from g where day = d);
  pos := ((st - 1) % 7) + 1;
  claimed := exists (select 1 from public.kr8_rings_ledger where member_id = uid and reason = 'checkin' and ref_id = 'checkin:' || d);
  return jsonb_build_object('on', true, 'day', d, 'streak', st, 'pos', pos, 'claimed', claimed,
    'each', public.kr8_rcfg('daily_claim', 1), 'gift', public.kr8_rcfg('daily_claim_7', 5));
end $function$;

create or replace function public.kr8_daily_claim()
 returns jsonb language plpgsql security definer set search_path to 'public', 'pg_temp'
as $function$
declare uid uuid := auth.uid(); d date := public.kr8_bkk_day(); s jsonb; each int; gift int; added int := 0; n int;
begin
  if uid is null then raise exception 'KR8_SIGN_IN'; end if;
  if not exists (select 1 from public.kr8_members where user_id = uid) then raise exception 'KR8_NO_CARD'; end if;
  if public.kr8_rcfg('daily_claim_on', 0) <> 1 then raise exception 'KR8_CLAIM_OFF'; end if;
  perform pg_advisory_xact_lock(hashtext('dclaim-' || uid::text));
  insert into public.kr8_checkins (member_id, day) values (uid, d) on conflict do nothing;
  s := public.kr8_daily_claim_state();
  if public.kr8_engage_blocked(uid) then return s || jsonb_build_object('added', 0, 'blocked', true); end if;
  if (s->>'claimed')::boolean then return s || jsonb_build_object('added', 0); end if;
  each := (s->>'each')::int; gift := (s->>'gift')::int;
  if each > 0 then
    insert into public.kr8_rings_ledger (member_id, delta, reason, ref_id) values (uid, each, 'checkin', 'checkin:' || d) on conflict do nothing;
    get diagnostics n = row_count; added := added + n * each;
  end if;
  if (s->>'pos')::int = 7 and gift > 0 then
    insert into public.kr8_rings_ledger (member_id, delta, reason, ref_id) values (uid, gift, 'streak', 'streak:' || d) on conflict do nothing;
    get diagnostics n = row_count; added := added + n * gift;
  end if;
  return public.kr8_daily_claim_state() || jsonb_build_object('added', added);
end $function$;

revoke execute on function public.kr8_daily_claim_state() from public, anon;
revoke execute on function public.kr8_daily_claim() from public, anon;
grant execute on function public.kr8_daily_claim_state() to authenticated;
grant execute on function public.kr8_daily_claim() to authenticated;

-- (switch is turned on by the release script)  insert into public.kr8_rings_config (key, value) values ('daily_claim_on', 1) on conflict (key) do update set value = 1;
-- UNDO:  drop function public.kr8_daily_claim(); drop function public.kr8_daily_claim_state(); delete from public.kr8_rings_config where key in ('daily_claim_on','daily_claim','daily_claim_7');

-- engage9/push.sql  (9 Dec 2026)  NOT APPLIED, NOT SCHEDULED. Needs founder approval.
-- C2c lock-screen push, the same "you got passed" event as the Feed banner. Sent through the EXISTING kr8_push_queue (phone push only, p_line = false;
-- same sender as the 23:59 countdown push kr8_countdown_push). One push per member per Bangkok day. Never to someone who was active in the last 10 minutes.
-- Message (the two parrots speak; Mango = มะม่วง, Kaew = แก้ว):
--   EN  title "Mango & Kaew"        body "{name} passed you. Mango laughed. Kaew didn't. Fix it?"
--   TH  title "มะม่วงกับแก้ว"          body "{name} แซงคุณแล้ว มะม่วงขำใหญ่ แก้วไม่ขำด้วย ไปโพสต์แก้หน่อยไหม"
-- Tap opens the app on the Feed (/app/?go=post is not used; the in-app "You got passed" banner has the Post now button).
-- To run it: select cron.schedule('kr8-passed-push', '*/15 * * * *', 'select public.kr8_passed_push_tick()');   -- as the other kr8 ticks are scheduled; only ticks between 09:00 and 21:30 Bangkok send.

create table if not exists public.kr8_passed_snap (
  member_id uuid primary key references public.kr8_members(user_id) on delete cascade,
  week date not null, rk int not null, rings int not null, at timestamptz not null default now());
alter table public.kr8_passed_snap enable row level security;   -- no policies: only the SECURITY DEFINER tick reads or writes it

create or replace function public.kr8_passed_push_tick()
 returns integer language plpgsql security definer set search_path to 'public', 'pg_temp'
as $function$
declare w0 timestamptz := public.kr8_week_start(now()); wk date := (public.kr8_week_start(now()) at time zone 'Asia/Bangkok')::date; d date := public.kr8_bkk_day();
        hr int := extract(hour from (now() at time zone 'Asia/Bangkok'))::int; r record; n int := 0; th boolean; nm text; curj jsonb;
begin
  if public.kr8_rcfg('passed_push_on', 0) <> 1 then return 0; end if;
  select coalesce(jsonb_agg(jsonb_build_object('member_id', x.member_id, 'rk', x.rk, 'rings', x.rings)), '[]'::jsonb) into curj
    from public.kr8_week_board_fast(w0, false) x where x.rings > 0 and x.rk <= 30;
  if hr >= 9 and hr < 21 then
    for r in
      select distinct on (me.member_id) me.member_id uid, pass.member_id passer, f.first_name
        from jsonb_to_recordset(curj) as me(member_id uuid, rk int, rings int)
        join public.kr8_passed_snap s on s.member_id = me.member_id and s.week = wk
        join public.kr8_passed_snap sp on sp.week = wk and sp.rk > s.rk
        join jsonb_to_recordset(curj) as pass(member_id uuid, rk int, rings int) on pass.member_id = sp.member_id and pass.rk < me.rk
        join public.kr8_members f on f.user_id = pass.member_id
        join public.kr8_members m on m.user_id = me.member_id
       where coalesce(m.last_active_at, 'epoch') < now() - interval '10 minutes' and not coalesce(f.ghost, false)
         and not public.kr8_engage_blocked(me.member_id)
       order by me.member_id, pass.rk desc
    loop
      th := public.kr8_push_lang(r.uid) = 'th';
      nm := left(coalesce(nullif(btrim(r.first_name), ''), case when th then 'มีคน' else 'Someone' end), 24);
      perform public.kr8_push_queue('board', r.uid, false,
        case when th then 'มะม่วงกับแก้ว' else 'Mango & Kaew' end,
        case when th then nm || ' แซงคุณแล้ว มะม่วงขำใหญ่ แก้วไม่ขำด้วย ไปโพสต์แก้หน่อยไหม' else nm || ' passed you. Mango laughed. Kaew didn''t. Fix it?' end,
        '/app/', md5('passed:' || d::text || ':' || r.uid::text)::uuid, false);
      n := n + 1;
    end loop;
  end if;
  insert into public.kr8_passed_snap (member_id, week, rk, rings)
    select c.member_id, wk, c.rk, c.rings from jsonb_to_recordset(curj) as c(member_id uuid, rk int, rings int)
    on conflict (member_id) do update set week = excluded.week, rk = excluded.rk, rings = excluded.rings, at = now();
  update public.kr8_passed_snap s set rk = 999999, at = now()
   where s.week = wk and s.rk <> 999999 and not exists (select 1 from jsonb_to_recordset(curj) as c(member_id uuid, rk int, rings int) where c.member_id = s.member_id);
  return n;
end $function$;
revoke execute on function public.kr8_passed_push_tick() from public, anon, authenticated;
-- (switch is turned on by the release script)  insert into public.kr8_rings_config (key, value) values ('passed_push_on', 1) on conflict (key) do update set value = 1;
-- UNDO: select cron.unschedule('kr8-passed-push'); drop function public.kr8_passed_push_tick(); drop table public.kr8_passed_snap; update public.kr8_rings_config set value = 0 where key = 'passed_push_on';

-- engage9/hearts_recap.sql  (9 Dec 2026)  NOT APPLIED. Read-only functions, no writes, no Rings.
-- E1 "12 people hearted your Reel" and G1 Monday recap need two numbers the app cannot read today: who hearted my Reels since a time, and last week's hearts + top Reel.
-- The app works without them (it falls back to the like counts of my own Reels on this phone, no avatars) and uses them as soon as they exist.

create or replace function public.kr8_engage_hearts(p_since timestamptz)
 returns jsonb language plpgsql stable security definer set search_path to 'public', 'pg_temp'
as $function$
declare uid uuid := auth.uid(); n int; who jsonb; top jsonb; since timestamptz := greatest(coalesce(p_since, now() - interval '3 days'), now() - interval '14 days');
begin
  if uid is null then raise exception 'KR8_SIGN_IN'; end if;
  select count(distinct l.user_id)::int into n from public.kr8_post_likes l join public.kr8_posts p on p.id = l.post_id
   where p.author = uid and p.kind = 'reel' and not coalesce(p.hidden, false) and p.member_deleted_at is null and l.user_id is distinct from uid and l.created_at > since;
  select coalesce(jsonb_agg(jsonb_build_object('user_id', x.user_id, 'first_name', x.first_name, 'photo', x.photo)), '[]'::jsonb) into who
    from (select m.user_id, m.first_name, m.photo from (select l.user_id, max(l.created_at) at from public.kr8_post_likes l join public.kr8_posts p on p.id = l.post_id
            where p.author = uid and p.kind = 'reel' and not coalesce(p.hidden, false) and p.member_deleted_at is null and l.user_id is distinct from uid and l.created_at > since group by l.user_id order by max(l.created_at) desc limit 5) q
            join public.kr8_members m on m.user_id = q.user_id and not coalesce(m.ghost, false)) x;
  select jsonb_build_object('id', t.id, 'poster_path', t.poster_path, 'n', t.k) into top
    from (select p.id, p.poster_path, count(*) k from public.kr8_post_likes l join public.kr8_posts p on p.id = l.post_id
           where p.author = uid and p.kind = 'reel' and not coalesce(p.hidden, false) and p.member_deleted_at is null and l.user_id is distinct from uid and l.created_at > since group by p.id, p.poster_path order by count(*) desc limit 1) t;
  return jsonb_build_object('n', n, 'who', who, 'reel', top);
end $function$;

create or replace function public.kr8_week_recap()
 returns jsonb language plpgsql stable security definer set search_path to 'public', 'pg_temp'
as $function$
declare uid uuid := auth.uid(); r jsonb; w0 timestamptz; hearts int; top jsonb;
begin
  if uid is null then raise exception 'KR8_SIGN_IN'; end if;
  r := public.kr8_last_week_me(uid);
  if r is null then return null; end if;
  w0 := ((r->>'week')::date)::timestamp at time zone 'Asia/Bangkok';
  select count(*)::int into hearts from public.kr8_post_likes l join public.kr8_posts p on p.id = l.post_id
   where p.author = uid and l.user_id is distinct from uid and l.created_at >= w0 and l.created_at < w0 + interval '7 days';
  select jsonb_build_object('id', t.id, 'poster_path', t.poster_path, 'hearts', t.k, 'place', null) into top
    from (select p.id, p.poster_path, count(*) k from public.kr8_post_likes l join public.kr8_posts p on p.id = l.post_id
           where p.author = uid and p.kind = 'reel' and not coalesce(p.hidden, false) and p.member_deleted_at is null and l.user_id is distinct from uid and l.created_at >= w0 and l.created_at < w0 + interval '7 days'
           group by p.id, p.poster_path order by count(*) desc limit 1) t;
  return jsonb_build_object('week', r->>'week', 'rings', (r->>'rings')::int, 'rank', (r->>'rank')::int, 'hearts', coalesce(hearts, 0), 'reel', top);
end $function$;

revoke execute on function public.kr8_engage_hearts(timestamptz) from public, anon;
revoke execute on function public.kr8_week_recap() from public, anon;
grant execute on function public.kr8_engage_hearts(timestamptz) to authenticated;
grant execute on function public.kr8_week_recap() to authenticated;
-- UNDO: drop function public.kr8_engage_hearts(timestamptz); drop function public.kr8_week_recap();

insert into public.kr8_rings_config (key, value, note) values ('daily_claim_on', 1, 'engage 9 Dec: daily claim sheet'), ('passed_push_on', 1, 'engage 9 Dec: passed push') on conflict (key) do update set value = 1, updated_at = now();
select cron.schedule('kr8-passed-push', '*/30 * * * *', 'select public.kr8_passed_push_tick()');
