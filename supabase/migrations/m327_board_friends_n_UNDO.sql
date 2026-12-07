-- m327 UNDO: kr8_board_friends back to m324 (up to 4 friends, no counts)
begin;
create or replace function public.kr8_board_friends() returns jsonb
language plpgsql stable security definer set search_path to 'public', 'pg_temp' as $$
declare uid uuid := auth.uid(); w0 timestamptz := public.kr8_week_start(now()); t boolean; r jsonb;
begin
  if uid is null then raise exception 'KR8_SIGN_IN'; end if;
  t := public.kr8_is_test_member(uid);
  select coalesce(jsonb_agg(jsonb_build_object('user_id', x.inviter, 'friends', x.fr)), '[]'::jsonb) into r from (
    select f.inviter, jsonb_agg(jsonb_build_object('photo', f.photo, 'stayed', f.stayed) order by f.stayed desc, f.at) fr from (
      select l.member_id inviter, fm.photo, l.created_at at, public.kr8_friend_active_in(fm.user_id, w0) is not null stayed,
             row_number() over (partition by l.member_id order by (public.kr8_friend_active_in(fm.user_id, w0) is not null) desc, l.created_at) n
        from public.kr8_rings_ledger l join public.kr8_members fm on fm.user_id::text = l.ref_id
       where l.reason = 'invite' and l.delta > 0 and l.created_at >= w0 and l.created_at < w0 + interval '7 days'
         and public.kr8_is_test_member(l.member_id) = t and not public.kr8_is_blocked(uid, l.member_id)) f
     where f.n <= 4 group by f.inviter) x;
  return jsonb_build_object('rows', r);
end $$;
revoke all on function public.kr8_board_friends() from public, anon;
grant execute on function public.kr8_board_friends() to authenticated;
commit;
