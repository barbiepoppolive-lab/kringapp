-- m304 · Visitor Me board peek (founder 5 Dec 2026 01:12 IST: "I need that glowing orb for weekly leaderboard prize here"). FILE ONLY, NOT APPLIED.
-- Undo: m304_visitor_board_peek_UNDO.sql
--   kr8_board_peek(): for signed-out visitors (anon only). This week's top 3 of the real weekly board (kr8_week_board_fast, live board,
--   not the test board) and when the week ends. Per row ONLY: rank, Rings, that seat's prize (kr8_prize_for), first name (first word,
--   18 chars) and the card photo, and the name + photo only when the member may appear publicly: the same rule as the This or That
--   reveal (kr8_tot_reveal_pool, m303) without the blur-row requirement: face-checked (verified), photo check ok, a real face photo
--   (data:image, <= 150 KB), first name set, on the public strip (promo_ok), not ghosted, not a QA account, member 98 never, not a
--   team account, no prize ban of any scope, not a minor hold. Anyone else in the top 3 comes back as rank + Rings + prize only
--   (the app shows a locked "Kring member" seat). Never a member id, area, member number, board size or any count.
--   The app falls back to the plain prize + countdown (no faces) by itself while this function is missing.
begin;

create or replace function public.kr8_board_peek()
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare w0 timestamptz := public.kr8_week_start(now());
begin
  return jsonb_build_object(
    'ends_at', w0 + interval '7 days',
    'top', coalesce((
      select jsonb_agg(jsonb_build_object(
               'rank', x.rk, 'rings', x.rings, 'prize', public.kr8_prize_for(x.rk::int),
               'name', case when x.ok then left(split_part(btrim(x.first_name), ' ', 1), 18) end,
               'photo', case when x.ok then x.photo end) order by x.rk, x.rings desc)
        from (select b.rk, b.rings, m.first_name, m.photo,
                     (coalesce(m.verified, false)
                      and m.photo_check = 'ok'
                      and m.photo like 'data:image/%' and length(m.photo) <= 150000
                      and coalesce(btrim(m.first_name), '') <> ''
                      and coalesce(m.promo_ok, false)
                      and not coalesce(m.ghost, false)
                      and not coalesce(m.qa, false)
                      and m.member_no is distinct from 98
                      and not exists (select 1 from public.kr8_team_accounts t where t.user_id = m.user_id)
                      and not exists (select 1 from public.kr8_prize_bans pb where pb.user_id = m.user_id)
                      and not public.kr8_minor_held(m.user_id)) as ok
                from public.kr8_week_board_fast(w0, false) b
                join public.kr8_members m on m.user_id = b.member_id
               where b.rk <= 3 and b.rings > 0
               order by b.rk
               limit 3) x), '[]'::jsonb));
end $$;
revoke execute on function public.kr8_board_peek() from public, anon, authenticated;
grant execute on function public.kr8_board_peek() to anon;

commit;
