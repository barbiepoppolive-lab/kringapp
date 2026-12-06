-- m315 (round 7, 6 Dec 2026): a heart from a visitor (signed in, no card) pays +1 Ring to the author, behind a silent shield.
-- NOT APPLIED. The coordinator applies it after the founder says yes; even then nothing pays until
--   update public.kr8_rings_config set value = 1 where key = 'rv_visitor_heart';
-- Needs m314 (revamp_7dec) applied first. Undo: m315_visitor_heart_rings_UNDO.sql.
--
-- Rules (all checked server-side in kr8_visitor_like, one row per heart in kr8_visitor_hearts with accepted + reason):
--   * +1 Ring (rcfg rv_visitor_heart_rings) per ACCEPTED visitor heart, only for hearts from rv_visitor_heart_from (Mon 7 Dec 00:00 Bangkok)
--   * accepted only if: a device id is sent; that device has no other accepted heart for the same author today; the request's country is TH
--     (when Cloudflare tells us; same rule as opens_th_only); the visitor watched the Reel / saw the post >= rv_visitor_watch_ms (3 s);
--     fewer than opens_range_burst (3) accepted hearts to that author from the same /24 (IPv6 /48) in 10 minutes; the device was never
--     signed in as the author (or a linked account); the author's Rings from visitor hearts + share-link opens today < v2_opens_day_cap (10);
--     no Ring already paid today to that author through a share-link open from the same device (open + heart = 1 Ring max)
--   * rejected hearts still count in the public heart count and as race points (no tip-off); they just pay no Ring; the reason is kept
--   * the Ring is paid once per (post, device) even if the visitor un-hearts and hearts again
--   * kr8_visitor_hearts_me(): visitor hearts on my posts this week (the Me line); kr8_rv_rules() heart.visitor = 1 while the rule is live
--   * kr8_visitor_heart_push_send(): once a day (19:00 Bangkok), "N people outside Kring hearted your Reel" to authors with visitor hearts today
begin;

insert into public.kr8_rings_config (key, value, note) values
  ('rv_visitor_heart', 0, 'm315: 1 = a visitor heart that passes the shield pays rv_visitor_heart_rings to the author (founder''s yes needed)'),
  ('rv_visitor_heart_rings', 1, 'm315: Rings per accepted visitor heart'),
  ('rv_visitor_heart_from', 1796576400, 'm315: hearts from this time pay (Mon 7 Dec 2026 00:00 Bangkok); rules never change mid-week'),
  ('rv_visitor_watch_ms', 3000, 'm315: the visitor must have watched the Reel / seen the post this long before the heart (ms)'),
  ('rv_visitor_push_on', 1, 'm315: 1 = the daily "people outside Kring hearted your Reel" push runs (only while rv_visitor_heart = 1)')
on conflict (key) do nothing;

alter table public.kr8_visitor_hearts add column if not exists accepted boolean not null default false;
alter table public.kr8_visitor_hearts add column if not exists reason text;
alter table public.kr8_visitor_hearts add column if not exists author uuid;
alter table public.kr8_visitor_hearts add column if not exists bkk_day date;
alter table public.kr8_visitor_hearts add column if not exists net_range text;      -- md5 of the /24 (IPv6 /48), never the address
alter table public.kr8_visitor_hearts add column if not exists country text;
alter table public.kr8_visitor_hearts add column if not exists watch_ms int;
create index if not exists kr8_visitor_hearts_author_day on public.kr8_visitor_hearts (author, bkk_day);
comment on column public.kr8_visitor_hearts.reason is 'm315: why the heart paid no Ring (null = paid or rule off): off, before_start, no_device, device_today, not_th, short_watch, burst, own_device, day_cap, opened_today';

alter table public.kr8_rings_ledger drop constraint if exists kr8_rings_ledger_reason_check;
alter table public.kr8_rings_ledger add constraint kr8_rings_ledger_reason_check check (reason = any (array['reel_place', 'likes_50', 'friend_join', 'friend_welcome', 'checkin', 'streak', 'react3', 'weekly_top', 'reel_removed', 'claim', 'invite', 'invite_welcome', 'task', 'ask_open', 'ask_award', 'daily_top', 'daily_climb', 'invite_post', 'twin_reveal', 'hello_reply', 'trip_booking', 'duo',
  'daily_set', 'luck', 'answer_back', 'q_answered', 'rv_streak', 'visitor_heart']));

-- the request's country and /24 (Supabase passes Cloudflare's headers to PostgREST)
create or replace function public.kr8_req_net() returns jsonb language plpgsql stable security definer set search_path to 'public', 'pg_temp' as $$
declare h json; ip text; c text; r text;
begin
  begin h := current_setting('request.headers', true)::json; exception when others then h := null; end;
  c := upper(coalesce(h ->> 'cf-ipcountry', ''));
  ip := btrim(split_part(coalesce(h ->> 'cf-connecting-ip', h ->> 'x-real-ip', h ->> 'x-forwarded-for', ''), ',', 1));
  if ip ~ '^\d+\.\d+\.\d+\.\d+$' then r := md5('v4:' || regexp_replace(ip, '\.\d+$', ''));
  elsif ip like '%:%' then r := md5('v6:' || array_to_string((string_to_array(ip, ':'))[1:3], ':'));
  end if;
  return jsonb_build_object('country', nullif(c, ''), 'range', r);
end $$;
revoke all on function public.kr8_req_net() from public, anon, authenticated;

-- the shield: null = pays a Ring, else the reason it does not (called inside kr8_visitor_like, under its advisory lock)
create or replace function public.kr8_visitor_heart_why(p_post uuid, p_author uuid, p_did text, p_day date, p_country text, p_range text, p_watch int)
returns text language plpgsql stable security definer set search_path to 'public', 'pg_temp' as $$
declare cap int := public.kr8_rcfg('v2_opens_day_cap', 10); paid int;
begin
  if public.kr8_rcfg('rv_visitor_heart', 0) <> 1 or not public.kr8_rv_on() then return 'off'; end if;
  if now() < to_timestamp(public.kr8_rcfg('rv_visitor_heart_from', 2147483647)) then return 'before_start'; end if;
  if p_did is null or p_did = 'unknown-device' then return 'no_device'; end if;
  if exists (select 1 from public.kr8_visitor_hearts v where v.author = p_author and v.bkk_day = p_day and v.did = p_did and v.accepted) then return 'device_today'; end if;
  if p_country is not null and p_country <> 'TH' and public.kr8_rcfg('opens_th_only', 1) = 1 then return 'not_th'; end if;
  if coalesce(p_watch, 0) < public.kr8_rcfg('rv_visitor_watch_ms', 3000) then return 'short_watch'; end if;
  if p_range is not null and (select count(*) from public.kr8_visitor_hearts v where v.author = p_author and v.accepted and v.net_range = p_range
                               and v.created_at > now() - interval '10 minutes') >= greatest(public.kr8_rcfg('opens_range_burst', 3), 1) then return 'burst'; end if;
  if exists (select 1 from public.kr8_client_events e where e.did = p_did and e.user_id is not null
             and (e.user_id = p_author or public.kr8_linked(e.user_id, p_author))) then return 'own_device'; end if;
  if exists (select 1 from public.kr8_share_opens o join public.kr8_posts p on p.id = o.post_id
             where p.author = p_author and o.bkk_date = p_day and o.ok and o.app_did = p_did
               and exists (select 1 from public.kr8_rings_ledger l where l.member_id = p_author and l.ref_id = o.id::text and l.delta > 0)) then return 'opened_today'; end if;
  select coalesce(sum(l.delta), 0) into paid from public.kr8_rings_ledger l
   where l.member_id = p_author and l.reason in ('visitor_heart', 'ask_open') and l.delta > 0
     and l.created_at >= (p_day::timestamp at time zone 'Asia/Bangkok');
  if paid >= cap then return 'day_cap'; end if;
  return null;
end $$;
revoke all on function public.kr8_visitor_heart_why(uuid, uuid, text, date, text, text, int) from public, anon, authenticated;

-- kr8_visitor_like: same answer shape as m314 + p_watch_ms; the shield is silent (the heart always shows)
drop function if exists public.kr8_visitor_like(uuid, text);
create or replace function public.kr8_visitor_like(p_post uuid, p_did text, p_watch_ms int default null) returns jsonb
language plpgsql security definer set search_path to 'public', 'pg_temp' as $$
declare uid uuid := auth.uid(); au uuid; on_ boolean; n int; cnt boolean := true; d0 timestamptz := public.kr8_bkk_day()::timestamp at time zone 'Asia/Bangkok';
        d date := public.kr8_bkk_day(); net jsonb := public.kr8_req_net(); why text; w int := least(greatest(coalesce(p_watch_ms, 0), 0), 86400000);
begin
  if uid is null then raise exception 'KR8_SIGN_IN'; end if;
  if not public.kr8_rv_on() then raise exception 'KR8_OFF'; end if;
  if exists (select 1 from public.kr8_members where user_id = uid) then raise exception 'KR8_MEMBERS_USE_TOGGLE'; end if;
  if p_did is null or length(p_did) < 8 or length(p_did) > 80 or p_did !~ '^[A-Za-z0-9_.:-]+$' then raise exception 'KR8_DEVICE'; end if;
  au := public.kr8_reel_open(p_post);
  if au is null then raise exception 'KR8_NOT_FOUND'; end if;
  if au = uid then raise exception 'KR8_OWN_POST'; end if;
  perform pg_advisory_xact_lock(hashtext('kr8_vlike:' || p_post::text || ':' || p_did));
  perform pg_advisory_xact_lock(hashtext('kr8_vlike_author:' || au::text));
  delete from public.kr8_visitor_hearts where post_id = p_post and user_id = uid;
  if found then
    on_ := false;   -- an un-heart keeps a paid Ring: the ledger ref (post, device) is unique, so heart again pays nothing
    update public.kr8_posts set likes_count = greatest(likes_count - 1, 0) where id = p_post;
  else
    if exists (select 1 from public.kr8_visitor_hearts where post_id = p_post and did = p_did) then
      return jsonb_build_object('liked', false, 'hearts', (select likes_count from public.kr8_posts where id = p_post), 'visitor', true, 'counted', false, 'device_used', true);
    end if;
    select count(*) into n from public.kr8_visitor_hearts where user_id = uid and created_at > now() - interval '1 day';
    if n >= 300 then raise exception 'KR8_SLOW_DOWN'; end if;
    why := public.kr8_visitor_heart_why(p_post, au, p_did, d, net ->> 'country', net ->> 'range', w);
    if why is null and exists (select 1 from public.kr8_rings_ledger where member_id = au and reason = 'visitor_heart' and ref_id = 'vh:' || p_post || ':' || p_did) then why := 'device_today'; end if;
    insert into public.kr8_visitor_hearts (post_id, user_id, did, accepted, reason, author, bkk_day, net_range, country, watch_ms)
    values (p_post, uid, p_did, why is null, why, au, d, net ->> 'range', net ->> 'country', w);
    if why is null then
      insert into public.kr8_rings_ledger (member_id, delta, reason, ref_id)
      values (au, public.kr8_rcfg('rv_visitor_heart_rings', 1), 'visitor_heart', 'vh:' || p_post || ':' || p_did) on conflict do nothing;
    end if;
    on_ := true;
    update public.kr8_posts set likes_count = likes_count + 1 where id = p_post;
    select count(*) <= public.kr8_rcfg('rv_race_visitor_cap', 30) into cnt from public.kr8_visitor_hearts v where v.post_id = p_post and v.created_at >= d0;
  end if;
  -- 'counted' = race points (unchanged); whether a Ring was paid is never told to the visitor
  return jsonb_build_object('liked', on_, 'hearts', (select likes_count from public.kr8_posts where id = p_post), 'visitor', true, 'counted', on_ and cnt);
end $$;
revoke all on function public.kr8_visitor_like(uuid, text, int) from public, anon;
grant execute on function public.kr8_visitor_like(uuid, text, int) to authenticated;

-- the weekly board counts visitor_heart Rings in revamp weeks (same patch style as m314 7.)
create or replace function pg_temp.m315_patch(p_sig text, p_old text, p_new text) returns void language plpgsql as $p$
declare d text := pg_get_functiondef(p_sig::regprocedure); n int;
begin
  if position(p_new in d) > 0 then return; end if;   -- already patched
  n := (length(d) - length(replace(d, p_old, ''))) / greatest(length(p_old), 1);
  if n <> 1 then raise exception 'm315 patch: fragment found % times in % (must be 1): %', n, p_sig, left(p_old, 120); end if;
  execute replace(d, p_old, p_new);
end $p$;
select pg_temp.m315_patch('kr8_week_board_at(timestamp with time zone,timestamp with time zone,boolean)',
  $p$l.reason in ('daily_set', 'luck', 'answer_back', 'q_answered', 'rv_streak')$p$,
  $p$l.reason in ('daily_set', 'luck', 'answer_back', 'q_answered', 'rv_streak', 'visitor_heart')$p$);
select pg_temp.m315_patch('kr8_week_board(timestamp with time zone,boolean)',
  $p$l.reason in ('daily_set', 'luck', 'answer_back', 'q_answered', 'rv_streak')$p$,
  $p$l.reason in ('daily_set', 'luck', 'answer_back', 'q_answered', 'rv_streak', 'visitor_heart')$p$);

-- the rules feed: heart.visitor = Rings per visitor heart while the rule is live (the app shows "+1" then, "0" before)
select pg_temp.m315_patch('kr8_rv_rules()',
  $p$'same_phone_or_network', 0, 'visitor', 0)$p$,
  $p$'same_phone_or_network', 0, 'visitor', case when public.kr8_rcfg('rv_visitor_heart', 0) = 1 then public.kr8_rcfg('rv_visitor_heart_rings', 1) else 0 end)$p$);

-- Me: visitor hearts on my posts this week (all of them: this is traffic, not Rings)
create or replace function public.kr8_visitor_hearts_me() returns jsonb
language plpgsql stable security definer set search_path to 'public', 'pg_temp' as $$
declare uid uuid := auth.uid(); w0 timestamptz := public.kr8_week_start(now());
begin
  if uid is null then raise exception 'KR8_SIGN_IN'; end if;
  return jsonb_build_object('on', public.kr8_rv_for(uid),
    'week', (select count(distinct v.did) from public.kr8_visitor_hearts v join public.kr8_posts p on p.id = v.post_id where p.author = uid and v.created_at >= w0),
    'today', (select count(distinct v.did) from public.kr8_visitor_hearts v join public.kr8_posts p on p.id = v.post_id where p.author = uid and v.created_at >= (public.kr8_bkk_day()::timestamp at time zone 'Asia/Bangkok')),
    'accepted_week', (select count(*) from public.kr8_visitor_hearts v where v.author = uid and v.accepted and v.created_at >= w0));
end $$;
revoke all on function public.kr8_visitor_hearts_me() from public, anon;
grant execute on function public.kr8_visitor_hearts_me() to authenticated;

-- admin: who and why (newest first)
create or replace function public.kr8_admin_visitor_hearts(p_limit int default 200) returns table(at timestamptz, post_id uuid, author uuid, author_name text,
  visitor uuid, did text, accepted boolean, reason text, country text, watch_ms int)
language plpgsql stable security definer set search_path to 'public', 'pg_temp' as $$
begin
  if not public.kr8_is_admin() then raise exception 'KR8_FORBIDDEN'; end if;
  return query select v.created_at, v.post_id, v.author, m.first_name, v.user_id, v.did, v.accepted, v.reason, v.country, v.watch_ms
    from public.kr8_visitor_hearts v left join public.kr8_members m on m.user_id = v.author
   order by v.created_at desc limit least(greatest(coalesce(p_limit, 200), 1), 1000);
end $$;
revoke all on function public.kr8_admin_visitor_hearts(int) from public, anon;
grant execute on function public.kr8_admin_visitor_hearts(int) to authenticated;

-- daily push (max 1 a day per author, push ref de-dup): "3 people outside Kring hearted your Reel"
create or replace function public.kr8_visitor_heart_push_send() returns jsonb
language plpgsql security definer set search_path to 'public', 'pg_temp' as $$
declare d date := public.kr8_bkk_day(); r record; th boolean; n_push int := 0;
begin
  if public.kr8_rcfg('rv_visitor_heart', 0) <> 1 or public.kr8_rcfg('rv_visitor_push_on', 1) <> 1 then return jsonb_build_object('skipped', 'switch off'); end if;
  for r in select v.author, count(distinct v.did)::int n from public.kr8_visitor_hearts v
            join public.kr8_members m on m.user_id = v.author
           where v.bkk_day = d and not coalesce(m.ghost, false) group by v.author having count(distinct v.did) >= 1 loop
    th := public.kr8_push_lang(r.author) = 'th';
    perform public.kr8_push_queue('admin', r.author, false,
      case when th then 'มีคนนอกกริ๊งชอบรีลคุณ' else 'People outside Kring like your Reel' end,
      case when th then 'คนนอกกริ๊ง ' || r.n || ' คนกดหัวใจรีลของคุณวันนี้ · แชร์อีกเพื่อเก็บริงเพิ่ม'
           else r.n || case when r.n = 1 then ' person' else ' people' end || ' outside Kring hearted your Reel today · share it again for more Rings' end,
      '/app/?tab=me', md5('vheart:' || d || ':' || r.author)::uuid, true);
    n_push := n_push + 1;
  end loop;
  return jsonb_build_object('day', d, 'push', n_push, 'at', now());
end $$;
revoke all on function public.kr8_visitor_heart_push_send() from public, anon, authenticated;
grant execute on function public.kr8_visitor_heart_push_send() to service_role;
select cron.schedule('kr8_visitor_heart_push', '0 12 * * *', $c$select public.kr8_visitor_heart_push_send()$c$);   -- 19:00 Bangkok daily

commit;
