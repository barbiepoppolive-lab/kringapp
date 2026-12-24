-- m476 (24 Dec 2026): a member hears it when a person replies to them in Thread. Until now only a visitor who asked got one LINE ping; members got nothing.
-- What pings: a comment on your Thread post, an answer to your question, a reply to your comment or answer. Never: the parrots, yourself, hidden or blocked people.
-- Pace: looked at every 3 minutes, one message for everything new; none 22:00-08:00 Bangkok (they come together at 08:00); at most 4 a day per member.
-- LINE only for the first one of the day and only while the free monthly LINE room lasts (kr8_digest_line_room keeps 50 spare). Phone alerts cost nothing.
-- Installed switched OFF; turned on after the send test: update kr8_rings_config set value = 1 where key = 'reply_push_on'. Undo: m476_reply_alerts_UNDO.sql
insert into public.kr8_rings_config (key, value, note) values ('reply_push_on', 0, 'm476: Thread reply alerts, 1 = on'), ('reply_push_day_max', 4, 'm476: reply alerts a member gets a day at most')
  on conflict (key) do nothing;
insert into public.kr8_v3_state (key, ts) values ('reply_push', now()) on conflict (key) do update set ts = now();
create table if not exists public.kr8_reply_pings (id bigint generated always as identity primary key, user_id uuid not null references auth.users(id) on delete cascade, people int not null, post_id uuid not null, phones int, lines int, created_at timestamptz not null default now());
create index if not exists kr8_reply_pings_user on public.kr8_reply_pings (user_id, created_at desc);
alter table public.kr8_reply_pings enable row level security;
revoke all on public.kr8_reply_pings from public, anon, authenticated;

create or replace function public.kr8_reply_push_tick(p_dry boolean default false, p_since timestamptz default null) returns jsonb
language plpgsql security definer set search_path to 'public', 'pg_temp' as $f$
declare h int := extract(hour from (now() at time zone 'Asia/Bangkok'))::int; d0 timestamptz := date_trunc('day', now() at time zone 'Asia/Bangkok') at time zone 'Asia/Bangkok';
  upto timestamptz := now() - interval '1 minute';   -- a minute for the automatic checks to hide a bad one first
  since timestamptz; r record; th boolean; ti text; bo text; q jsonb; today int; sent int := 0; capped int := 0; outp jsonb := '[]';
begin
  if not p_dry then
    select ts into since from public.kr8_v3_state where key = 'reply_push' for update;
    if public.kr8_rcfg('reply_push_on', 0) <> 1 then update public.kr8_v3_state set ts = upto where key = 'reply_push'; return jsonb_build_object('off', true); end if;
    if h < 8 or h >= 22 then return jsonb_build_object('quiet', true); end if;
    since := greatest(coalesce(since, upto), now() - interval '24 hours');
  else since := coalesce(p_since, now() - interval '24 hours'); end if;
  for r in
    with x as (
      select p.author to_user, c.author by_user, c.post_id, 'post' how, p.body own, c.created_at at from public.kr8_reel_comments c join public.kr8_posts p on p.id = c.post_id and p.kind = 'soi'
        where c.created_at > since and c.created_at <= upto and not c.hidden and c.deleted_at is null and c.reply_to is null
      union all
      select c.reply_to, c.author, c.post_id, 'reply', null, c.created_at from public.kr8_reel_comments c join public.kr8_posts p on p.id = c.post_id and p.kind = 'soi'
        where c.created_at > since and c.created_at <= upto and not c.hidden and c.deleted_at is null and c.reply_to is not null
      union all
      select p.author, a.author, a.post_id, 'question', p.body, a.created_at from public.kr8_ask_answers a join public.kr8_posts p on p.id = a.post_id and p.kind = 'ask'
        where a.created_at > since and a.created_at <= upto and not a.hidden and a.parent_id is null
      union all
      select t.author, a.author, a.post_id, 'reply', null, a.created_at from public.kr8_ask_answers a join public.kr8_ask_answers t on t.id = a.parent_id
        where a.created_at > since and a.created_at <= upto and not a.hidden),
    ok as (select x.* from x where x.to_user <> x.by_user and public.kr8_is_real_member(x.to_user) and public.kr8_comment_author_ok(x.by_user)
        and not exists (select 1 from public.kr8_blocks b where (b.blocker = x.to_user and b.blocked = x.by_user) or (b.blocker = x.by_user and b.blocked = x.to_user))
        and not exists (select 1 from public.kr8_team_accounts t where t.user_id = x.to_user)
        and not exists (select 1 from public.kr8_help_no_auto n where n.user_id = x.to_user))
    select ok.to_user, count(distinct ok.by_user)::int people, (array_agg(ok.by_user order by ok.at desc))[1] by_user, (array_agg(ok.post_id order by ok.at desc))[1] post_id,
           (array_agg(ok.how order by ok.at desc))[1] how, (array_agg(ok.own order by ok.at desc))[1] own, max(ok.at) at from ok group by ok.to_user
  loop
    select count(*)::int into today from public.kr8_reply_pings z where z.user_id = r.to_user and z.created_at >= d0;
    if today >= public.kr8_rcfg('reply_push_day_max', 4) then capped := capped + 1; continue; end if;
    th := public.kr8_push_lang(r.to_user) = 'th';
    select left(btrim(m.first_name), 24) into ti from public.kr8_members m where m.user_id = r.by_user;
    ti := coalesce(nullif(ti, ''), case when th then 'มีคน' else 'Someone' end);
    ti := case when r.people > 1 then case when th then 'มี ' || r.people || ' คนตอบคุณแล้ว 💬' else r.people || ' people replied to you 💬' end
               when r.how = 'question' then case when th then ti || ' ตอบคำถามของคุณแล้ว 💬' else ti || ' answered your question 💬' end
               when r.how = 'post' then case when th then ti || ' ตอบโพสต์ของคุณแล้ว 💬' else ti || ' replied to your post 💬' end
               else case when th then ti || ' ตอบกลับคุณแล้ว 💬' else ti || ' replied to you 💬' end end;
    r.own := btrim(regexp_replace(coalesce(r.own, ''), '\s+', ' ', 'g'));
    -- your own words, never the reply's: a phone's lock screen is public
    bo := case when r.people = 1 and r.own <> '' then '“' || left(r.own, 70) || case when length(r.own) > 70 then '…' else '' end || '”' else case when th then 'แตะเพื่ออ่านเลย' else 'Tap to read it.' end end;
    if p_dry then outp := outp || jsonb_build_object('to', left(r.to_user::text, 8), 'title', ti, 'body', bo, 'how', r.how, 'people', r.people); continue; end if;
    q := public.kr8_push_queue('friend', r.to_user, false, left(ti, 80), bo, case when exists (select 1 from public.kr8_posts p where p.id = r.post_id and p.kind = 'ask') then '/app/?ask=' || r.post_id else '/app/?feed=soi&say=' || r.post_id end,
      md5('reply:' || r.to_user || ':' || r.at)::uuid, today = 0 and public.kr8_digest_line_room() > 0);
    insert into public.kr8_reply_pings (user_id, people, post_id, phones, lines) values (r.to_user, r.people, r.post_id, (q ->> 'phones')::int, (q ->> 'lines')::int);
    sent := sent + 1;
  end loop;
  if p_dry then return jsonb_build_object('n', jsonb_array_length(outp), 'would_send', outp); end if;
  update public.kr8_v3_state set ts = upto where key = 'reply_push';
  return jsonb_build_object('sent', sent, 'capped', capped);
end $f$;
revoke all on function public.kr8_reply_push_tick(boolean, timestamptz) from public, anon, authenticated;
select cron.schedule('kr8_reply_push', '*/3 * * * *', 'select public.kr8_reply_push_tick()');
