-- m342 (10 Dec): kr8_gate_friends_me() — this week's invited friends for the signed-in member (Weekly board → More → Prize entry).
-- Same rules as kr8_week_friends: invite this week, not voided, not same phone, friend account created this week.
create or replace function public.kr8_gate_friends_me()
returns jsonb language plpgsql stable security definer set search_path to 'public','pg_temp' as $f$
declare uid uuid := auth.uid(); w0 timestamptz := public.kr8_week_start(now()); r jsonb;
begin
  if uid is null then raise exception 'KR8_SIGN_IN'; end if;
  select coalesce(jsonb_agg(jsonb_build_object('name', m.first_name, 'photo', m.photo, 'days', public.kr8_friend_task_days(m.user_id, w0),
           'active', public.kr8_friend_active_in(m.user_id, w0) is not null) order by (public.kr8_friend_active_in(m.user_id, w0) is null), f.joined_at), '[]'::jsonb)
    into r
    from (select l.ref_id::uuid friend, min(l.created_at) joined_at from public.kr8_rings_ledger l
           where l.member_id = uid and l.reason = 'invite' and l.delta > 0 and l.created_at >= w0 and l.created_at < w0 + interval '7 days'
             and l.ref_id ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' group by 1) f
    join public.kr8_members m on m.user_id = f.friend
   where m.created_at >= w0 and not public.kr8_same_phone(uid, f.friend) and not public.kr8_invite_voided(uid, f.friend);
  return jsonb_build_object('friends', r, 'min_friends', coalesce(public.kr8_rcfg('rv_min_friends', 4), 4),
    'active_days', greatest(public.kr8_rcfg('rv_friend_active_days', 3), 1));
end $f$;
revoke all on function public.kr8_gate_friends_me() from public, anon;
grant execute on function public.kr8_gate_friends_me() to authenticated;
-- help KB (ob_kb kb_06_board_*, kb_10_prizes_*): "need 4 friends" wording → "4 friends unlock prize money · keep inviting" (backup: ob_kb_bak_10dec)
