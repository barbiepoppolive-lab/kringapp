-- m310 (5 Dec 2026): Treasure tab "Locals' picks". FILE ONLY until the founder says go (the Treasure 3D deploy script applies it first).
-- The app sends the curated Ask BKK answer ids (treasureData.ts LOCAL_PICKS, max 8). For each one that is still public it returns
-- { id, photo }: photo = the answerer's card photo only when the member is face-checked (verified), has a real photo (not 'no_face'),
-- said promo-ok (promo_ok is not false, the same rule as kr8_promo_ok_members), and is not team / test / ghost / minor-held; otherwise null.
-- An answer that was hidden, deleted or whose author is no longer public is simply not returned, so it drops out of the tab.
-- Read-only. Callable signed out on purpose (Treasure is a public tab), like kr8_ask_thread / kr8_ask_public_page; it exposes less than
-- kr8_ask_person does for anonymous viewers (adds the promo-ok rule, at most 8 answers, no names, no ids of people).
begin;
create or replace function public.kr8_treasure_picks(p_ids uuid[])
 returns jsonb language sql stable security definer set search_path to 'public', 'pg_temp'
as $function$
  select coalesce(jsonb_agg(jsonb_build_object('id', a.id,
           'photo', case when m.verified and m.photo_check is distinct from 'no_face' and coalesce(m.photo, '') ~ '^(data:image/|https://)'
                          and m.promo_ok is not false and not coalesce(m.ghost, false) and not public.kr8_is_team(m.user_id)
                          and not public.kr8_is_test_member(m.user_id) and not public.kr8_minor_held(m.user_id)
                         then m.photo end) order by u.n), '[]'::jsonb)
    from unnest((coalesce(p_ids, '{}'::uuid[]))[1:8]) with ordinality as u(id, n)
    join public.kr8_ask_answers a on a.id = u.id
    join public.kr8_members m on m.user_id = a.author
   where a.parent_id is null and not a.hidden and btrim(coalesce(a.body, '')) <> ''
     and public.kr8_ask_a_ok(null, a.id) and public.kr8_ask_pub_author_ok(a.author)
$function$;
revoke execute on function public.kr8_treasure_picks(uuid[]) from public;
grant execute on function public.kr8_treasure_picks(uuid[]) to anon, authenticated;
commit;
