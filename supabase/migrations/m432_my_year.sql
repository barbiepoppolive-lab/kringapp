-- m432 (15 Dec 2026, women-growth audit): "My Kring 2026" numbers for the year-end card (src/v8/yearRecap.tsx). NOT applied.
-- The member's OWN numbers only: Reels posted (approved, not hidden/deleted), Rings earned (positive ledger rows), friends invited
-- (distinct friends credited with an 'invite' row). No ranks, no totals of all members. Bangkok calendar year. Undo: m432_my_year_UNDO.sql
-- Until applied, the app hides the row (the RPC call fails and the card stays off).
create or replace function public.kr8_my_year(p_year integer default null)
 returns jsonb
 language plpgsql
 stable security definer
 set search_path to 'public', 'pg_temp'
as $function$
declare uid uuid := auth.uid(); y int; t0 timestamptz; t1 timestamptz;
begin
  if uid is null then raise exception 'KR8_SIGN_IN'; end if;
  y := coalesce(p_year, extract(year from (now() at time zone 'Asia/Bangkok'))::int);
  if y < 2025 or y > 2100 then raise exception 'KR8_BAD_YEAR'; end if;
  t0 := make_timestamptz(y, 1, 1, 0, 0, 0, 'Asia/Bangkok');
  t1 := make_timestamptz(y + 1, 1, 1, 0, 0, 0, 'Asia/Bangkok');
  return jsonb_build_object(
    'year', y,
    'reels', (select count(*)::int from public.kr8_posts p where p.author = uid and p.kind = 'reel' and p.status = 'approved'
               and not coalesce(p.hidden, false) and p.member_deleted_at is null and p.created_at >= t0 and p.created_at < t1),
    'rings', (select coalesce(sum(l.delta), 0)::int from public.kr8_rings_ledger l where l.member_id = uid and l.delta > 0 and l.created_at >= t0 and l.created_at < t1),
    'friends', (select count(distinct l.ref_id)::int from public.kr8_rings_ledger l where l.member_id = uid and l.reason = 'invite' and l.created_at >= t0 and l.created_at < t1));
end $function$;
revoke execute on function public.kr8_my_year(integer) from public, anon;
grant execute on function public.kr8_my_year(integer) to authenticated;
