-- m433 (15 Dec 2026, patch13, tester fault A): a member's OWN This or That reason is always returned to herself, even for QA/test
-- accounts. Only change vs live: the test-member filter keeps the viewer's own row: (r.member_id = uid or not kr8_is_test_member(...)).
-- Other people still never see a test member's reason. Real members were never affected (their own row already came back with mine=true).
-- NOT applied. Undo: m433_own_reason_visible_UNDO.sql (restores the 15 Dec live body).
create or replace function public.kr8_task_reasons_today(p_day date default null::date)
 returns jsonb
 language plpgsql
 stable security definer
 set search_path to 'public', 'pg_temp'
as $function$
declare uid uuid := auth.uid(); d date := coalesce(p_day, public.kr8_bkk_day()); v_pick text; v_list jsonb;
begin
  if uid is null then raise exception 'KR8_SIGN_IN'; end if;
  if not exists (select 1 from public.kr8_members where user_id = uid) then raise exception 'KR8_NO_CARD'; end if;
  select pick into v_pick from public.kr8_task_vote_picks where day = d and member_id = uid;
  if v_pick is null and d >= public.kr8_bkk_day() then
    return jsonb_build_object('day', d, 'voted', false, 'presets', public.kr8_task_reason_presets(d), 'reasons', '[]'::jsonb);
  end if;
  select coalesce(jsonb_agg(x.j order by x.ups desc, x.created_at), '[]'::jsonb) into v_list from (
    select r.ups, r.created_at,
           jsonb_build_object(
             'id', r.id, 'pick', r.pick, 'key', r.reason_key,
             'th', case when r.reason_key is null then r.free_text else e.th end,
             'en', case when r.reason_key is null then r.free_text else e.en end,
             'own_words', r.reason_key is null,
             'ups', r.ups,
             'mine', r.member_id = uid,
             'upvoted', exists (select 1 from public.kr8_task_reason_ups u where u.reason_id = r.id and u.voter = uid),
             'name', public.kr8_ask_person(r.member_id) ->> 'name',
             'photo', public.kr8_ask_person(r.member_id) ->> 'photo') as j
      from public.kr8_task_vote_reasons r
      left join lateral (
        select el->>'th' as th, el->>'en' as en
          from jsonb_array_elements(coalesce(public.kr8_task_reason_presets(r.day) -> r.pick, '[]'::jsonb)) el
         where el->>'k' = r.reason_key
      ) e on true
     where r.day = d
       and (r.member_id = uid or not public.kr8_is_test_member(r.member_id))
       and not public.kr8_is_blocked(uid, r.member_id)
  ) x;
  return jsonb_build_object('day', d, 'voted', v_pick is not null, 'my_pick', v_pick,
                            'presets', public.kr8_task_reason_presets(d), 'reasons', v_list);
end $function$;
