-- m319 (round 13, 6 Dec 2026, founder): daily wins are saved and PAID AUTOMATICALLY at the Sunday close, in ฿50 steps.
-- NOT APPLIED. Needs m314 (live since 6 Dec, switch revamp_7dec = 0). Undo: m319_saved_payout_steps_UNDO.sql.
--
-- Rule (every number is a config key):
--   * Daily race prizes (฿60/30/20) and other small prizes go into the prize balance (kr8_saved_ledger, as in m314).
--   * At the Sunday close (cron right after kr8_close_v3) every member whose balance is >= rv_cashout_min (100) gets
--     floor(balance / rv_cashout_step) * rv_cashout_step (50) as ONE 'saved' prize (status won, the same TrueMoney prize flow as the
--     weekly board prizes). The rest stays in the balance for next week:  ฿130 -> ฿100 paid, ฿30 kept;  ฿170 -> ฿150 paid, ฿20 kept;
--     ฿90 -> nothing paid.
--   * Idempotent: one 'cashout' ledger row per (member, close day, is_test) (unique index); running the payout twice pays once.
--   * A member who is not face-checked / is banned (kr8_rv_ok_member false) is skipped; the balance waits.
--   * The member "Cash out" RPC no longer pays the full balance: kr8_saved_cashout() answers KR8_AUTO_PAYOUT.
--   * kr8_saved_balance() tells the app the step and that the payout is automatic (can_cash_out is always false).
-- Nothing pays while revamp_7dec = 0 (test members only, through revamp_7dec_qa, for QA with p_test = true).

insert into public.kr8_rings_config (key, value, note) values
  ('rv_cashout_step', 50, 'm319: the Sunday payout pays the balance in steps of this many baht (rest carries to next week)'),
  ('rv_payout_on', 1, 'm319: 1 = the Sunday-night automatic payout of the prize balance runs (only while revamp_7dec = 1)')
on conflict (key) do nothing;
update public.kr8_rings_config set note = 'm314/m319: the Sunday payout runs once the prize balance is at least this (baht)' where key = 'rv_cashout_min';

-- one payout per member per close day (the idempotent ledger key)
create unique index if not exists kr8_saved_ledger_payout on public.kr8_saved_ledger (member_id, day, is_test) where kind = 'cashout' and day is not null;

-- pay one member for one close day (internal; cron/owner only)
create or replace function public.kr8_saved_pay(p_uid uuid, p_day date) returns jsonb
language plpgsql security definer set search_path to 'public', 'pg_temp' as $$
declare bal int; mn int := public.kr8_rcfg('rv_cashout_min', 100); st int := greatest(1, public.kr8_rcfg('rv_cashout_step', 50));
        amt int; pid uuid; t boolean;
begin
  if p_uid is null or p_day is null then raise exception 'KR8_BAD_ARGS'; end if;
  perform pg_advisory_xact_lock(hashtext('kr8_saved:' || p_uid::text));
  t := public.kr8_is_test_member(p_uid);
  if exists (select 1 from public.kr8_saved_ledger where member_id = p_uid and day = p_day and is_test = t and kind = 'cashout') then
    return jsonb_build_object('member_id', p_uid, 'paid', 0, 'skipped', 'done');
  end if;
  bal := public.kr8_saved_balance_of(p_uid);
  if bal < mn then return jsonb_build_object('member_id', p_uid, 'paid', 0, 'balance_thb', bal, 'skipped', 'low'); end if;
  if bal > 100000 then return jsonb_build_object('member_id', p_uid, 'paid', 0, 'balance_thb', bal, 'skipped', 'check'); end if;
  if not public.kr8_rv_ok_member(p_uid) then return jsonb_build_object('member_id', p_uid, 'paid', 0, 'balance_thb', bal, 'skipped', 'verify_first'); end if;
  amt := (bal / st) * st;
  insert into public.kr8_prizes (member_id, kind, amount_thb, status, is_test) values (p_uid, 'saved', amt, 'won', t) returning id into pid;
  if pid is null then raise exception 'KR8_NO_PRIZE'; end if;
  insert into public.kr8_saved_ledger (member_id, delta_thb, kind, prize_id, day, is_test) values (p_uid, -amt, 'cashout', pid, p_day, t);
  return jsonb_build_object('member_id', p_uid, 'paid', amt, 'prize_id', pid, 'balance_thb', public.kr8_saved_balance_of(p_uid));
end $$;

-- the Sunday run: every member with a balance >= min (p_day = the Bangkok Sunday that just closed)
create or replace function public.kr8_saved_payout_run(p_test boolean default false, p_day date default null) returns jsonb
language plpgsql security definer set search_path to 'public', 'pg_temp' as $$
declare d date := coalesce(p_day, public.kr8_bkk_day(now()) - 1); r record; j jsonb; n int := 0; total int := 0; skipped int := 0;
begin
  if auth.uid() is not null and not public.kr8_is_admin() then raise exception 'KR8_ADMIN_ONLY'; end if;
  if public.kr8_rcfg('rv_payout_on', 1) <> 1 then return jsonb_build_object('day', d, 'skipped', 'off'); end if;
  if not (public.kr8_rv_day(d) or (p_test and public.kr8_rcfg('revamp_7dec_qa', 1) = 1)) then return jsonb_build_object('day', d, 'skipped', 'switch'); end if;
  for r in select s.member_id from public.kr8_saved_ledger s
            where s.member_id is not null and s.is_test = p_test
            group by s.member_id having sum(s.delta_thb) >= public.kr8_rcfg('rv_cashout_min', 100) loop
    j := public.kr8_saved_pay(r.member_id, d);
    if coalesce((j->>'paid')::int, 0) > 0 then n := n + 1; total := total + (j->>'paid')::int; else skipped := skipped + 1; end if;
  end loop;
  return jsonb_build_object('day', d, 'paid_members', n, 'paid_thb', total, 'skipped', skipped);
end $$;

-- the member RPC no longer pays the whole balance: the payout is automatic on Sunday night
create or replace function public.kr8_saved_cashout() returns jsonb
language plpgsql security definer set search_path to 'public', 'pg_temp' as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'KR8_SIGN_IN'; end if;
  if not exists (select 1 from public.kr8_members where user_id = uid) then raise exception 'KR8_NO_CARD'; end if;
  raise exception 'KR8_AUTO_PAYOUT';   -- m319: paid Sunday night in ฿50 steps once the balance is ฿100+
end $$;

create or replace function public.kr8_saved_balance() returns jsonb
language plpgsql stable security definer set search_path to 'public', 'pg_temp' as $$
declare uid uuid := auth.uid(); bal int; mn int := public.kr8_rcfg('rv_cashout_min', 100); st int := greatest(1, public.kr8_rcfg('rv_cashout_step', 50));
begin
  if uid is null then raise exception 'KR8_SIGN_IN'; end if;
  if not exists (select 1 from public.kr8_members where user_id = uid) then raise exception 'KR8_NO_CARD'; end if;
  bal := public.kr8_saved_balance_of(uid);
  return jsonb_build_object('balance_thb', bal, 'cashout_min_thb', mn, 'step_thb', st, 'auto', true, 'can_cash_out', false,
    'next_pay_thb', case when bal >= mn then (bal / st) * st else 0 end,
    'history', coalesce((select jsonb_agg(jsonb_build_object('at', s.created_at, 'kind', s.kind, 'day', s.day, 'rank', s.rank, 'thb', s.delta_thb,
                                                            'prize_id', s.prize_id, 'status', p.status) order by s.created_at desc)
                           from public.kr8_saved_ledger s left join public.kr8_prizes p on p.id = s.prize_id where s.member_id = uid), '[]'::jsonb));
end $$;

revoke all on function public.kr8_saved_pay(uuid, date) from public, anon, authenticated;
revoke all on function public.kr8_saved_payout_run(boolean, date) from public, anon, authenticated;
revoke all on function public.kr8_saved_cashout() from public, anon;
grant execute on function public.kr8_saved_cashout() to authenticated;
revoke all on function public.kr8_saved_balance() from public, anon;
grant execute on function public.kr8_saved_balance() to authenticated;

-- the Sunday close: 00:09 Mon Bangkok (17:09 UTC Sun), right after kr8_close_v3 (17:06) and the Sunday race payout (16:59)
do $$ begin
  if exists (select 1 from cron.job where jobname = 'kr8_saved_payout') then perform cron.unschedule('kr8_saved_payout'); end if;
  perform cron.schedule('kr8_saved_payout', '9 17 * * 0', 'select public.kr8_saved_payout_run(false); select public.kr8_saved_payout_run(true);');
end $$;
