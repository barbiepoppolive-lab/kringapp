-- m324 dry run part 1 (before the migration, same transaction): snapshots
create temp table _m324_md5 on commit drop as
  select p.oid::regprocedure::text sig, md5(pg_get_functiondef(p.oid)) h from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.prokind = 'f';
create temp table _m324_wk_before on commit drop as
  select b.rk, m.first_name name, m.member_no no, b.rings, public.kr8_week_friends(b.member_id, public.kr8_week_start(now())) stayed,
         (select count(*) from public.kr8_rings_ledger l where l.member_id = b.member_id and l.reason = 'invite' and l.created_at >= public.kr8_week_start(now()))::int joined
    from public.kr8_week_board(public.kr8_week_start(now()), false) b join public.kr8_members m on m.user_id = b.member_id where b.rk <= 10;
create temp table _m324_day_before on commit drop as
  select r.rk, m.first_name name, m.member_no no, r.points from public.kr8_rv_race(public.kr8_bkk_day(), false, null) r join public.kr8_members m on m.user_id = r.member_id where r.rk <= 5;
