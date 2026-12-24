-- m474 (24 Dec 2026): Thread is one open feed (decision #373). Posts and questions together, readable without signing in, a parrot reply on every
-- post, "Spotted" / "Plan" tags, and street photos with nobody in them for Spotted. Nothing here pays or takes Rings.
-- New: kr8_thread_tags, kr8_parrot_replies, kr8_spot_passes, kr8_thread_feed, kr8_thread_photo, kr8_thread_tag, kr8_parrot_* and a 10-minute sweep.
-- Changed: kr8_soi_post only (a spot pass counts as a photo pass). Undo: m474_thread_UNDO.sql
do $g$ begin
  if (select md5(prosrc) from pg_proc where proname = 'kr8_soi_post' and pronamespace = 'public'::regnamespace) is distinct from '6bc3fbd9b540b6a61c2716fba87fdaa0' then raise exception 'm474: kr8_soi_post changed since this file was written, stop'; end if;
  if to_regclass('public.kr8_parrot_replies') is not null then raise exception 'm474: already applied'; end if;
end $g$;

create table public.kr8_thread_tags (post_id uuid primary key references public.kr8_posts(id) on delete cascade, tag text not null check (tag in ('spotted', 'plan')), created_at timestamptz not null default now());
create table public.kr8_parrot_replies (post_id uuid not null references public.kr8_posts(id) on delete cascade, side text not null check (side in ('kaew', 'mango', 'quiet')),
  en text, th text, model text, created_at timestamptz not null default now(), primary key (post_id, side), check (side = 'quiet' or (coalesce(en, '') <> '' and coalesce(th, '') <> '')));
create index kr8_parrot_replies_at on public.kr8_parrot_replies (created_at);
create table public.kr8_spot_passes (user_id uuid not null, sha text not null check (sha ~ '^[0-9a-f]{64}$'), created_at timestamptz not null default now(), primary key (user_id, sha));
alter table public.kr8_thread_tags enable row level security; alter table public.kr8_parrot_replies enable row level security; alter table public.kr8_spot_passes enable row level security;
revoke all on public.kr8_thread_tags, public.kr8_parrot_replies, public.kr8_spot_passes from anon, authenticated;
grant select, insert, update, delete on public.kr8_parrot_replies, public.kr8_spot_passes, public.kr8_thread_tags to service_role;

-- who may be shown to this viewer (signed out: no test, ghost or held-minor cards)
create function public.kr8_thread_ok(p_viewer uuid, p_post public.kr8_posts) returns boolean language sql stable security definer set search_path to 'public', 'pg_temp' as $f$
  select case when p_post.kind = 'ask' then public.kr8_ask_q_ok(p_viewer, p_post.id) and (p_viewer is not null or public.kr8_ask_pub_author_ok(p_post.author))
    else p_post.kind = 'soi' and p_post.status = 'approved' and not coalesce(p_post.hidden, false) and not public.kr8_test_hidden(p_viewer, p_post.author)
      and case when p_viewer is null then not public.kr8_is_ghost(p_post.author) and not public.kr8_minor_held(p_post.author)
               else not public.kr8_is_blocked(p_viewer, p_post.author) and not exists (select 1 from public.kr8_post_hidden h where h.user_id = p_viewer and h.post_id = p_post.id) end end $f$;

create function public.kr8_thread_author(p_uid uuid, p_viewer uuid, p_salt text) returns jsonb language sql stable security definer set search_path to 'public', 'pg_temp' as $f$
  select case when p_viewer is not null then public.kr8_rv_author(p_uid, p_viewer) - 'photo'
    else jsonb_build_object('id', public.kr8_ask_key(p_uid, p_salt), 'name', coalesce(public.kr8_ask_person(p_uid) ->> 'name', ''),
      'visitor', not exists (select 1 from public.kr8_members m where m.user_id = p_uid), 'me', false) end $f$;

create function public.kr8_thread_item(p public.kr8_posts, v uuid, salt text, n_prev int) returns jsonb language sql stable security definer set search_path to 'public', 'pg_temp' as $f$
  select jsonb_build_object('id', p.id, 'kind', p.kind, 'official', public.kr8_is_team(p.author), 'author', public.kr8_thread_author(p.author, v, salt), 'body', p.body, 'status', p.status,
    'has_photo', p.kind = 'soi' and p.photo is not null, 'tag', (select t.tag from public.kr8_thread_tags t where t.post_id = p.id), 'created_at', p.created_at,
    'hearts', case when p.kind = 'ask' then coalesce(p.ask_score, 0) else coalesce(p.likes_count, 0) end,
    'liked', v is not null and case when p.kind = 'ask' then exists (select 1 from public.kr8_ask_votes a where a.user_id = v and a.target_kind = 'q' and a.target_id = p.id and a.value = 1)
      else exists (select 1 from public.kr8_post_likes l where l.post_id = p.id and l.user_id = v) or exists (select 1 from public.kr8_visitor_hearts h where h.post_id = p.id and h.user_id = v) end,
    'replies', case when p.kind = 'ask' then (select count(*) from public.kr8_ask_answers a where a.post_id = p.id and a.parent_id is null and public.kr8_ask_a_ok(v, a.id)) else coalesce(public.kr8_comment_count(p.id), 0) end,
    'parrots', coalesce((select jsonb_agg(jsonb_build_object('side', r.side, 'en', r.en, 'th', r.th) order by r.side) from public.kr8_parrot_replies r where r.post_id = p.id and r.side <> 'quiet'), '[]'::jsonb),
    -- no parrot yet: 'typing' for two minutes, then 'spare' (the phone shows one of its own harmless lines), 'quiet' = this post gets none
    'wait', case when exists (select 1 from public.kr8_parrot_replies r where r.post_id = p.id) then case when exists (select 1 from public.kr8_parrot_replies r where r.post_id = p.id and r.side <> 'quiet') then null else 'quiet' end
      when p.created_at > now() - interval '2 minutes' then 'typing' when public.kr8_parrot_soft(p.body) then 'quiet' else 'spare' end,
    'preview', case when p.kind = 'ask' then coalesce((select jsonb_agg(x.j order by x.score desc, x.created_at) from (
        select a.score, a.created_at, jsonb_build_object('id', a.id, 'kind', 'a', 'name', public.kr8_thread_author(a.author, v, salt) ->> 'name', 'by', public.kr8_ask_key(a.author, salt), 'body', left(a.body, 300)) j
          from public.kr8_ask_answers a where a.post_id = p.id and a.parent_id is null and btrim(a.body) <> '' and public.kr8_ask_a_ok(v, a.id) order by a.score desc, a.created_at limit n_prev) x), '[]'::jsonb)
      when v is null then '[]'::jsonb
      else coalesce((select jsonb_agg(x.j) from (select jsonb_build_object('id', c.id, 'kind', 'c', 'name', public.kr8_thread_author(c.author, v, salt) ->> 'name', 'by', public.kr8_ask_key(c.author, salt), 'body', left(c.body, 300)) j
          from public.kr8_reel_comments c where c.post_id = p.id and c.parent_id is null and public.kr8_comment_shown(c.id) order by c.created_at desc limit 1) x), '[]'::jsonb) end) $f$;

-- posts a joke must never land on: loss, illness, danger, self-harm, the monarchy, politics, religion
create function public.kr8_parrot_soft(t text) returns boolean language sql immutable set search_path to 'public', 'pg_temp' as $f$
  select coalesce(t, '') ~* '(passed away|died|dead|death|funeral|suicid|kill|hospital|cancer|sick|accident|rape|assault|harass|abuse|depress|lonely|scam|stolen|police|king|queen|royal|monarch|politic|election|protest|religio|monk|เสียชีวิต|ตาย|งานศพ|ฆ่า|โรงพยาบาล|มะเร็ง|ป่วย|อุบัติเหตุ|ข่มขืน|ทำร้าย|คุกคาม|ซึมเศร้า|เหงา|โดนโกง|ถูกโกง|ขโมย|ตำรวจ|กษัตริย์|ราชวงศ์|ในหลวง|ราชินี|พระองค์|การเมือง|เลือกตั้ง|ประท้วง|ม็อบ|ศาสนา)' $f$;

create function public.kr8_thread_feed(p_before timestamptz default null, p_limit int default 30) returns jsonb language plpgsql stable security definer set search_path to 'public', 'pg_temp' as $f$
declare v uuid := auth.uid(); salt text := gen_random_uuid()::text; lim int := least(greatest(coalesce(p_limit, 30), 1), 40); items jsonb; pin jsonb; ppl jsonb; last_at timestamptz; n int;
begin
  if not public.kr8_rv_on() and (v is null or not public.kr8_rv_view(v)) then return jsonb_build_object('on', false, 'items', '[]'::jsonb); end if;
  if p_before is null then   -- today's question: the newest one from the team, spoken by Mango
    select public.kr8_thread_item(p, v, salt, 2) into pin from public.kr8_posts p where p.kind = 'ask' and public.kr8_is_team(p.author) and p.created_at > now() - interval '3 days' and public.kr8_thread_ok(v, p) order by p.created_at desc limit 1;
  end if;
  with pg as materialized (
    select p from public.kr8_posts p where p.kind in ('soi', 'ask') and not coalesce(p.hidden, false) and not public.kr8_is_team(p.author) and (p_before is null or p.created_at < p_before)
       and (public.kr8_thread_ok(v, p) or (v is not null and p.kind = 'ask' and p.author = v and p.status = 'pending')) order by p.created_at desc limit lim)
  select coalesce(jsonb_agg(public.kr8_thread_item(pg.p, v, salt, 1) order by (pg.p).created_at desc), '[]'::jsonb), min((pg.p).created_at), count(*) into items, last_at, n from pg;
  -- each face once, not once per post (a face is ~25 KB)
  select jsonb_object_agg(k.id, case when v is not null then nullif(m.photo, '') else public.kr8_ask_person(m.user_id) ->> 'photo' end) into ppl
    from (select distinct z.id from jsonb_array_elements(items || case when pin is null then '[]'::jsonb else jsonb_build_array(pin) end) x
            cross join lateral (select x -> 'author' ->> 'id' id union all select y ->> 'by' from jsonb_array_elements(x -> 'preview') y) z) k
    join public.kr8_members m on public.kr8_ask_key(m.user_id, salt) = k.id where not public.kr8_is_team(m.user_id);
  return jsonb_build_object('on', true, 'pin', pin, 'items', items, 'people', coalesce(ppl, '{}'::jsonb), 'next', case when n = lim then last_at end);
end $f$;

-- one post's photo, asked for only when it comes on screen (a photo is ~150 KB, so the list itself stays small)
create function public.kr8_thread_photo(p_id uuid) returns text language sql stable security definer set search_path to 'public', 'pg_temp' as $f$
  select p.photo from public.kr8_posts p where p.id = p_id and p.kind = 'soi' and public.kr8_thread_ok(auth.uid(), p) $f$;

create function public.kr8_thread_tag(p_post uuid, p_tag text) returns boolean language plpgsql security definer set search_path to 'public', 'pg_temp' as $f$
begin
  if auth.uid() is null then raise exception 'KR8_SIGN_IN'; end if;
  if p_tag not in ('spotted', 'plan') then raise exception 'KR8_BAD_TAG'; end if;
  if not exists (select 1 from public.kr8_posts where id = p_post and author = auth.uid() and kind = 'soi' and created_at > now() - interval '10 minutes') then return false; end if;
  insert into public.kr8_thread_tags (post_id, tag) values (p_post, p_tag) on conflict (post_id) do update set tag = excluded.tag; return true;
end $f$;

-- the parrots: a saved post asks the kr8-parrots function for a reply; the sweep catches any it missed in the last day
create function public.kr8_parrot_call(p_body jsonb) returns void language plpgsql security definer set search_path to 'public', 'pg_temp' as $f$
declare k text;
begin
  if public.kr8_rcfg('parrots_on', 0) <> 1 then return; end if;
  select decrypted_secret into k from vault.decrypted_secrets where name = 'face_robot_key' limit 1;
  if k is null or length(k) < 32 then return; end if;
  perform net.http_post(url := 'https://pedxoxpammnyfnizljyj.supabase.co/functions/v1/kr8-parrots', headers := jsonb_build_object('Content-Type', 'application/json', 'x-kring-robot', k), body := p_body, timeout_milliseconds := 60000);
exception when others then null;   -- a parrot must never block saving a post
end $f$;
create function public.kr8_parrot_on_save() returns trigger language plpgsql security definer set search_path to 'public', 'pg_temp' as $f$
begin
  if new.kind not in ('soi', 'ask') or new.status is distinct from 'approved' or coalesce(new.hidden, false) or coalesce(btrim(new.body), '') = '' then return null; end if;
  if tg_op = 'UPDATE' and old.status = 'approved' and new.body is not distinct from old.body then return null; end if;
  perform public.kr8_parrot_call(jsonb_build_object('ids', jsonb_build_array(new.id))); return null;
exception when others then return null;
end $f$;
create trigger zz_kr8_parrots after insert or update of status, body on public.kr8_posts for each row execute function public.kr8_parrot_on_save();
create function public.kr8_parrot_sweep() returns int language plpgsql security definer set search_path to 'public', 'pg_temp' as $f$
declare l jsonb;
begin
  select jsonb_agg(x.id) into l from (select p.id from public.kr8_posts p where p.kind in ('soi', 'ask') and p.status = 'approved' and not coalesce(p.hidden, false) and coalesce(btrim(p.body), '') <> ''
     and p.created_at between now() - interval '1 day' and now() - interval '3 minutes' and not exists (select 1 from public.kr8_parrot_replies r where r.post_id = p.id) order by p.created_at desc limit 8) x;
  if l is null then return 0; end if;
  perform public.kr8_parrot_call(jsonb_build_object('ids', l)); return jsonb_array_length(l);
end $f$;
insert into public.kr8_rings_config (key, value) values ('parrots_on', 0) on conflict (key) do nothing;   -- switched on after five real posts were read and checked
insert into public.kr8_translate_config (key, value) values ('parrots_daily_total', 300) on conflict (key) do nothing;
select cron.schedule('kr8_parrot_sweep', '7-59/10 * * * *', 'select public.kr8_parrot_sweep()');

-- Spotted: a street photo with nobody in it passed kr8-spot-check (kept apart, so it never opens the photo feed)
do $p$ declare d text; a text := $a$x.sha = encode(sha256(convert_to(p_photo, 'UTF8')), 'hex')) then$a$; b text := $b$x.sha = encode(sha256(convert_to(p_photo, 'UTF8')), 'hex'))
     and not exists (select 1 from public.kr8_spot_passes s where s.user_id = uid and s.created_at > now() - interval '2 hours' and s.sha = encode(sha256(convert_to(p_photo, 'UTF8')), 'hex')) then$b$;
begin
  select pg_get_functiondef(oid) into d from pg_proc where proname = 'kr8_soi_post' and pronamespace = 'public'::regnamespace;
  if position(a in d) = 0 then raise exception 'm474: photo line not found in kr8_soi_post'; end if;
  execute replace(d, a, b);
end $p$;

revoke all on function public.kr8_thread_ok(uuid, public.kr8_posts), public.kr8_thread_author(uuid, uuid, text), public.kr8_thread_item(public.kr8_posts, uuid, text, int), public.kr8_parrot_soft(text), public.kr8_parrot_call(jsonb), public.kr8_parrot_on_save(), public.kr8_parrot_sweep(),
  public.kr8_thread_feed(timestamptz, int), public.kr8_thread_photo(uuid), public.kr8_thread_tag(uuid, text) from public, anon, authenticated;
grant execute on function public.kr8_thread_feed(timestamptz, int), public.kr8_thread_photo(uuid) to anon, authenticated;
grant execute on function public.kr8_thread_tag(uuid, text) to authenticated;
