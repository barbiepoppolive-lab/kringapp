-- m304 (5 Dec): People tab for signed-OUT visitors ("Browsing is always open").
-- Live bug 5 Dec 01:13 IST: kr8_people_find2 / kr8_people_find are revoked from anon (m257), so a visitor's People tab got a 401
-- and stayed on "Loading people in Bangkok…". This is a separate, read-only, anon-safe list of public member cards.
--
-- Who is listed (same bar as the landing faces strip kr8_meet_faces, plus the People-tab exclusions):
--   face-checked (verified), promo_ok consent, not ghost, not under-18 hold, not prize-banned 'all', not QA/test (kr8_is_test_member),
--   not a Kring Team account (kr8_team_accounts), never #98, not fake-level red, has a real face photo and a first name.
-- What comes back: only the card fields the grid draws: id, first name, photo, area, languages, local/traveller, ✓, up to 3 interests,
-- gender only when the member shows it publicly, and "new this week". No bio, no last-seen, no online, no open-to, no counts/totals.
-- Filters a visitor can use: who, language, interest, new this week, name/interest search, and gender = the PUBLIC (show_gender) gender only
-- (the search-only gender of m280 is never used here). Online now / Open to more / Has clips / Nearby stay sign-in only.
-- Paging bounded: limit 1..60, offset 0..600. p_have = photos this phone already has (same trick as kr8_people_find2), max 400 ids.
begin;
create or replace function public.kr8_people_peek(
  p_show text default null, p_who text default null, p_lang text default null, p_int text default null,
  p_limit int default 60, p_offset int default 0, p_new boolean default false, p_q text default null, p_q_ints text[] default null,
  p_have uuid[] default null)
 returns table(user_id uuid, first_name text, photo text, area text, langs text[], who text, verified boolean, interests text[],
               gender text, is_new boolean)
 language plpgsql stable security definer set search_path to 'public', 'pg_temp'
as $function$
declare lim int; off int; q text; lng text; itr text; have uuid[]; qi text[];
begin
  if p_show is not null and p_show not in ('female', 'male', 'kathoey') then raise exception 'KR8_BAD_FILTER'; end if;
  if p_who is not null and p_who not in ('local', 'traveller') then raise exception 'KR8_BAD_FILTER'; end if;
  lim := least(greatest(coalesce(p_limit, 60), 1), 60);
  off := least(greatest(coalesce(p_offset, 0), 0), 600);
  q   := nullif(lower(btrim(left(coalesce(p_q, ''), 40))), '');
  lng := nullif(upper(btrim(left(coalesce(p_lang, ''), 8))), '');
  itr := nullif(btrim(left(coalesce(p_int, ''), 40)), '');
  have := (coalesce(p_have, '{}'::uuid[]))[1:400];
  qi := (select coalesce(array_agg(left(x, 40)), '{}') from unnest((coalesce(p_q_ints, '{}'::text[]))[1:20]) x);
  return query
  select m.user_id, m.first_name,
         case when m.user_id = any(have) then null else m.photo end,
         m.area, coalesce(m.langs, '{}'), m.who, true,
         (case when itr is not null and itr = any(coalesce(m.interests, '{}'))
               then array[itr] || array_remove(coalesce(m.interests, '{}'), itr) else coalesce(m.interests, '{}') end)[1:3],
         case when m.show_gender then m.gender end,
         coalesce(m.created_at > now() - interval '7 days', false)
    from public.kr8_members m
   where coalesce(m.verified, false)
     and coalesce(m.promo_ok, false)
     and not coalesce(m.ghost, false)
     and m.member_no is distinct from 98
     and m.photo_check is distinct from 'no_face'
     and length(coalesce(m.photo, '')) between 1 and 150000
     and coalesce(btrim(m.first_name), '') <> ''
     and not exists (select 1 from public.kr8_team_accounts t where t.user_id = m.user_id)
     and not exists (select 1 from public.kr8_prize_bans b where b.user_id = m.user_id and b.scope = 'all')
     and not public.kr8_minor_held(m.user_id)
     and not public.kr8_is_test_member(m.user_id)
     and public.kr8_fake_level(m.user_id) <> 'red'
     and (p_show is null or (m.show_gender and m.gender = p_show))
     and (p_who is null or m.who = p_who)
     and (not coalesce(p_new, false) or m.created_at > now() - interval '7 days')
     and (lng is null or exists (select 1 from unnest(coalesce(m.langs, '{}')) l where upper(l) = lng))
     and (itr is null or itr = any(coalesce(m.interests, '{}')))
     and (q is null or position(q in lower(m.first_name)) > 0 or coalesce(m.interests, '{}') && qi)
   order by public.kr8_aura(m.user_id) desc, (m.who = 'traveller') asc, public.kr8_people_score(m.user_id) desc, m.updated_at desc, m.user_id
   limit lim offset off;
end $function$;
revoke all on function public.kr8_people_peek(text, text, text, text, int, int, boolean, text, text[], uuid[]) from public;
grant execute on function public.kr8_people_peek(text, text, text, text, int, int, boolean, text, text[], uuid[]) to anon, authenticated;
commit;
