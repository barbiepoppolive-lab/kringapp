-- m327 (round 25, 7 Dec 2026, founder: never frame friends as "4"). NOT APPLIED. Needs m324. Undo: m327_board_friends_n_UNDO.sql.
-- kr8_board_friends now returns, per member, n = ALL new friends this week (no cap), stayed = how many of them did 3 task days,
-- and up to 3 friend photos (stayed first) for the small stack on the board.
begin;
create or replace function public.kr8_board_friends() returns jsonb
language plpgsql stable security definer set search_path to 'public', 'pg_temp' as $$
declare uid uuid := auth.uid(); w0 timestamptz := public.kr8_week_start(now()); t boolean; r jsonb;
begin
  if uid is null then raise exception 'KR8_SIGN_IN'; end if;
  t := public.kr8_is_test_member(uid);
  select coalesce(jsonb_agg(jsonb_build_object('user_id', x.inviter, 'n', x.n, 'stayed', x.st, 'friends', x.fr)), '[]'::jsonb) into r from (
    select f.inviter, count(*)::int n, (count(*) filter (where f.stayed))::int st,
           coalesce(jsonb_agg(jsonb_build_object('photo', f.photo, 'stayed', f.stayed) order by f.stayed desc, f.at) filter (where f.k <= 3), '[]'::jsonb) fr
      from (select l.member_id inviter, fm.photo, l.created_at at, s.stayed,
                   row_number() over (partition by l.member_id order by s.stayed desc, l.created_at) k
              from public.kr8_rings_ledger l join public.kr8_members fm on fm.user_id::text = l.ref_id
              cross join lateral (select public.kr8_friend_active_in(fm.user_id, w0) is not null stayed) s
             where l.reason = 'invite' and l.delta > 0 and l.created_at >= w0 and l.created_at < w0 + interval '7 days'
               and public.kr8_is_test_member(l.member_id) = t and not public.kr8_is_blocked(uid, l.member_id)) f
     group by f.inviter) x;
  return jsonb_build_object('rows', r);
end $$;
revoke all on function public.kr8_board_friends() from public, anon;
grant execute on function public.kr8_board_friends() to authenticated;
commit;
