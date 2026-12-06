-- m319 UNDO: back to m314's saved balance (member cash-out of the whole balance at ฿100+); the Sunday payout job stops.
-- Ledger rows and prizes already paid stay (they are real payouts).
do $$ begin if exists (select 1 from cron.job where jobname = 'kr8_saved_payout') then perform cron.unschedule('kr8_saved_payout'); end if; end $$;
drop function if exists public.kr8_saved_payout_run(boolean, date);
drop function if exists public.kr8_saved_pay(uuid, date);
drop index if exists public.kr8_saved_ledger_payout;
delete from public.kr8_rings_config where key in ('rv_cashout_step', 'rv_payout_on');
update public.kr8_rings_config set note = 'm314: saved balance cash-out minimum (baht)' where key = 'rv_cashout_min';
-- m314's versions, verbatim:
create or replace function public.kr8_saved_balance() returns jsonb
language plpgsql stable security definer set search_path to 'public', 'pg_temp' as $$
declare uid uuid := auth.uid(); bal int;
begin
  if uid is null then raise exception 'KR8_SIGN_IN'; end if;
  if not exists (select 1 from public.kr8_members where user_id = uid) then raise exception 'KR8_NO_CARD'; end if;
  bal := public.kr8_saved_balance_of(uid);
  return jsonb_build_object('balance_thb', bal, 'cashout_min_thb', public.kr8_rcfg('rv_cashout_min', 100),
    'can_cash_out', bal >= public.kr8_rcfg('rv_cashout_min', 100),
    'history', coalesce((select jsonb_agg(jsonb_build_object('at', s.created_at, 'kind', s.kind, 'day', s.day, 'rank', s.rank, 'thb', s.delta_thb,
                                                            'prize_id', s.prize_id, 'status', p.status) order by s.created_at desc)
                           from public.kr8_saved_ledger s left join public.kr8_prizes p on p.id = s.prize_id where s.member_id = uid), '[]'::jsonb));
end $$;

create or replace function public.kr8_saved_cashout() returns jsonb
language plpgsql security definer set search_path to 'public', 'pg_temp' as $$
declare uid uuid := auth.uid(); bal int; pid uuid; t boolean;
begin
  if uid is null then raise exception 'KR8_SIGN_IN'; end if;
  if not exists (select 1 from public.kr8_members where user_id = uid) then raise exception 'KR8_NO_CARD'; end if;
  if not public.kr8_rv_ok_member(uid) then raise exception 'KR8_VERIFY_FIRST'; end if;
  perform pg_advisory_xact_lock(hashtext('kr8_saved:' || uid::text));
  bal := public.kr8_saved_balance_of(uid);
  if bal < public.kr8_rcfg('rv_cashout_min', 100) then raise exception 'KR8_BALANCE_LOW'; end if;
  if bal > 100000 then raise exception 'KR8_BALANCE_CHECK'; end if;
  t := public.kr8_is_test_member(uid);
  insert into public.kr8_prizes (member_id, kind, amount_thb, status, is_test) values (uid, 'saved', bal, 'won', t) returning id into pid;
  if pid is null then raise exception 'KR8_NO_PRIZE'; end if;
  insert into public.kr8_saved_ledger (member_id, delta_thb, kind, prize_id, is_test) values (uid, -bal, 'cashout', pid, t);
  return jsonb_build_object('prize_id', pid, 'amount_thb', bal, 'balance_thb', public.kr8_saved_balance_of(uid));
end $$;

revoke all on function public.kr8_saved_cashout() from public, anon;
grant execute on function public.kr8_saved_cashout() to authenticated;
revoke all on function public.kr8_saved_balance() from public, anon;
grant execute on function public.kr8_saved_balance() to authenticated;
