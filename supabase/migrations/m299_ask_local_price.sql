-- m299 (founder 4 Dec): Deals → Trip Kit "Is this a fair price? Ask a local" becomes ONE TAP.
-- kr8_ask_local_price(p_deal, p_text) sends the deal's ready-made question to 3 Thai locals as normal hellos
-- (kr8_send_hello → kr8_threads / kr8_messages), so their replies land in the traveller's normal chats.
-- Locals picked: face-checked, Thai-language Kring Locals, active in the last 7 days, not ghost / team / held-as-minor /
-- red on kr8_fake_level / on kr8_prize_bans, not linked to the sender (kr8_linked: face / device), not blocked, no chat
-- with the sender yet, no "answer my question first" gate, and not already asked 3 times today (rotation: the least-asked
-- locals today first). Test members only ever reach test members (so QA never pings real locals).
-- Sender limits: 3 asks per Bangkok day; the same deal once per day (a repeat tap returns the earlier result).
-- No Rings, no prizes: plain hellos earn nothing (m286 only rewards vote-twin / Reel chats).
-- Amounts in kr8_rings_config. UNDO: m299_ask_local_price_UNDO.sql
begin;

insert into public.kr8_rings_config (key, value, note) values
  ('ask_local_n', 3, 'm299: Thai locals each one-tap "Ask a local" question goes to'),
  ('ask_local_day', 3, 'm299: one-tap "Ask a local" questions a member can send per Bangkok day'),
  ('ask_local_per_local_day', 3, 'm299: most one-tap questions a single local receives per Bangkok day')
on conflict (key) do nothing;

create table if not exists public.kr8_ask_local (
  id bigserial primary key,
  ask_id uuid not null,
  sender uuid not null references public.kr8_members(user_id) on delete cascade,
  deal text not null,
  local_id uuid not null references public.kr8_members(user_id) on delete cascade,
  thread_id uuid references public.kr8_threads(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists kr8_ask_local_sender_at on public.kr8_ask_local (sender, created_at);
create index if not exists kr8_ask_local_local_at on public.kr8_ask_local (local_id, created_at);
alter table public.kr8_ask_local enable row level security;   -- no policies: read and written only by the function below
revoke all on table public.kr8_ask_local from public, anon, authenticated;
revoke all on sequence public.kr8_ask_local_id_seq from public, anon, authenticated;

create or replace function public.kr8_ask_local_price(p_deal text, p_text text)
 returns jsonb
 language plpgsql
 security definer
 set search_path to 'public', 'pg_temp'
as $function$
declare uid uuid := auth.uid();
        d0 timestamptz := date_trunc('day', now() at time zone 'Asia/Bangkok') at time zone 'Asia/Bangkok';
        want int := greatest(1, least(5, public.kr8_rcfg('ask_local_n', 3)));
        cap int := greatest(0, public.kr8_rcfg('ask_local_day', 3));
        per_local int := greatest(1, public.kr8_rcfg('ask_local_per_local_day', 3));
        v_deal text; body text; prev int; asks int; aid uuid := gen_random_uuid(); r record; tid uuid; n int := 0; me_test boolean;
begin
  if auth.uid() is null then raise exception 'KR8_SIGN_IN'; end if;   -- unauthenticated
  if not exists (select 1 from public.kr8_members where user_id = uid) then raise exception 'KR8_NO_CARD'; end if;
  if public.kr8_face_gate(uid) then raise exception 'KR8_VERIFY_FIRST'; end if;
  -- bounded inputs: a short deal id, a question of 3..200 characters (checked before and after masking)
  v_deal := lower(btrim(coalesce(p_deal, '')));
  if v_deal !~ '^[a-z0-9_-]{1,32}$' then raise exception 'KR8_BAD_TEXT'; end if;
  if p_text is null or length(p_text) > 400 then raise exception 'KR8_BAD_TEXT'; end if;
  body := btrim(public.kr6_mask(p_text));   -- the existing guard: folds Thai / full-width digits, strips zero-width, masks contacts
  if length(body) < 3 or not public.kr8_text_ok(body, 200) then raise exception 'KR8_BAD_TEXT'; end if;

  perform pg_advisory_xact_lock(hashtext('ask_local:' || uid::text));
  select count(*)::int into prev from public.kr8_ask_local where sender = uid and deal = v_deal and created_at >= d0;
  if prev > 0 then return jsonb_build_object('status', 'already', 'sent', prev); end if;
  select count(distinct ask_id)::int into asks from public.kr8_ask_local where sender = uid and created_at >= d0;
  if asks >= cap then return jsonb_build_object('status', 'limit', 'sent', 0, 'cap', cap); end if;

  me_test := public.kr8_is_test_member(uid);
  for r in
    with c as (
      select m.user_id, m.last_active_at,
             (select count(*) from public.kr8_ask_local x where x.local_id = m.user_id and x.created_at >= d0) as asked
        from public.kr8_members m
       where m.user_id is distinct from uid
         and coalesce(m.verified, false) and not coalesce(m.ghost, false)
         and m.who = 'local' and upper(coalesce(m.langs[1], '')) = 'TH'
         and m.last_active_at > now() - interval '7 days'
         and not exists (select 1 from public.kr8_prize_bans b where b.user_id = m.user_id)
         and not exists (select 1 from public.kr8_threads t where t.user_a = least(uid, m.user_id) and t.user_b = greatest(uid, m.user_id))
         and not (coalesce(m.open_q_on, false) and btrim(coalesce(m.open_q, '')) <> '')
    )
    select c.user_id from c
     where c.asked < per_local
       and public.kr8_is_test_member(c.user_id) = me_test
       and not public.kr8_is_team(c.user_id) and not public.kr8_minor_held(c.user_id)
       and public.kr8_fake_level(c.user_id) is distinct from 'red'
       and not public.kr8_linked(uid, c.user_id) and not public.kr8_is_blocked(uid, c.user_id)
     order by c.asked asc, (c.last_active_at > now() - interval '1 day') desc, random()
     limit 30
  loop
    begin
      perform pg_advisory_xact_lock(hashtext('ask_local_l:' || r.user_id::text));
      if (select count(*) from public.kr8_ask_local x where x.local_id = r.user_id and x.created_at >= d0) < per_local then
        tid := public.kr8_send_hello(r.user_id, body);   -- the normal hello: all its checks, triggers and the 15-a-day limit apply
        insert into public.kr8_ask_local (ask_id, sender, deal, local_id, thread_id) values (aid, uid, v_deal, r.user_id, tid);
        n := n + 1;
      end if;
    exception when others then
      if sqlerrm = 'KR8_DAILY_LIMIT' then exit; end if;   -- the sender's 15 hellos a day are used up
    end;
    exit when n >= want;
  end loop;
  return jsonb_build_object('status', case when n > 0 then 'sent' else 'none' end, 'sent', n, 'left', greatest(0, cap - asks - (n > 0)::int));
end $function$;
revoke execute on function public.kr8_ask_local_price(text, text) from public, anon;
grant execute on function public.kr8_ask_local_price(text, text) to authenticated;

commit;
