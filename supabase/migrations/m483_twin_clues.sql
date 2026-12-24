-- m483 (25 Dec 2026): the secret chat gives one clue per message each (area is clue 1 and was already sent). Undo: m483_twin_clues_UNDO.sql
create or replace function public.kr8_twin_threads()
 returns jsonb
 language sql
 stable security definer
 set search_path to 'public', 'pg_temp'
as $function$
  select coalesce(jsonb_agg(z.j order by z.last_at desc), '[]'::jsonb) from (
    select t.last_at, jsonb_build_object(
      'thread_id', t.id, 'revealed', t.revealed_at is not null,
      'reveal_new', t.revealed_at is not null and not (case when t.user_a = auth.uid() then t.reveal_seen_a else t.reveal_seen_b end),
      'day', t.twin_day, 'opened_by_me', t.opened_by = auth.uid(), 'started', t.created_at,
      'choice_en', case t.twin_pick when 'a' then v.a_en when 'b' then v.b_en end,
      'choice_th', case t.twin_pick when 'a' then v.a_th when 'b' then v.b_th end,
      'gender', o.gender, 'who', o.who, 'area', nullif(btrim(coalesce(o.area, '')), ''),
      'thumb', case when t.revealed_at is null then (select bl.thumb from public.kr8_twin_blur bl where bl.user_id = o.user_id and bl.photo_md5 = md5(coalesce(o.photo, ''))) end,
      'mine', c.mine, 'theirs', c.theirs,
      -- 25 Dec (m483): four clues of the This or That mystery. The KIND of every clue is always sent (the app says "Next clue: their area");
      -- its VALUE only once BOTH sides sent that many messages. Built from what this member really has, so no clue is ever empty. Never the name.
      'clues', jsonb_build_array(
        jsonb_build_object('k', 'area', 'v', case when k.lv >= 1 then to_jsonb(nullif(btrim(coalesce(o.area, '')), '')) end),
        jsonb_build_object('k', k.k2, 'v', case when k.lv >= 2 then case k.k2 when 'into' then to_jsonb((o.interests)[1:2]) when 'pick' then k.picks -> 0 else to_jsonb((o.langs)[1:3]) end end),
        jsonb_build_object('k', k.k3, 'v', case when k.lv >= 3 then case k.k3 when 'pick' then k.picks -> (case when k.k2 = 'pick' then 1 else 0 end) else to_jsonb(to_char(o.created_at at time zone 'Asia/Bangkok', 'YYYY-MM')) end end),
        jsonb_build_object('k', 'letter', 'v', case when k.lv >= 4 then to_jsonb(upper(substr(regexp_replace(btrim(coalesce(o.first_name, '')), '^[เแโใไ]', ''), 1, 1))) end)),
      'name', case when t.revealed_at is not null then o.first_name end,
      'other_id', case when t.revealed_at is not null then o.user_id end,
      'photo', case when t.revealed_at is not null and not (case when t.user_a = auth.uid() then t.reveal_seen_a else t.reveal_seen_b end) then o.photo end,
      'my_photo', case when t.revealed_at is not null and not (case when t.user_a = auth.uid() then t.reveal_seen_a else t.reveal_seen_b end)
                        then (select me.photo from public.kr8_members me where me.user_id = auth.uid()) end) j
    from public.kr8_threads t
    join public.kr8_members o on o.user_id = case when t.user_a = auth.uid() then t.user_b else t.user_a end
    left join public.kr8_task_votes v on v.day = t.twin_day
    cross join lateral (
      select count(*) filter (where m.sender = auth.uid())::int mine, count(*) filter (where m.sender = o.user_id)::int theirs
      from public.kr8_messages m
      where m.thread_id = t.id and length(regexp_replace(m.body, '[\s​‌‍﻿]', '', 'g')) >= 2) c
    cross join lateral (
      select w.lv, w.picks, w.k2,
             case when jsonb_array_length(w.picks) > (case when w.k2 = 'pick' then 1 else 0 end) then 'pick' else 'since' end k3
      from (select u.lv, u.picks, case when coalesce(array_length(o.interests, 1), 0) > 0 then 'into' when jsonb_array_length(u.picks) > 0 then 'pick' else 'speaks' end k2
            from (select least(c.mine, c.theirs) lv,
                         -- her two latest picks on other days (names of the voters are already public under each vote)
                         coalesce((select jsonb_agg(jsonb_build_object('en', q.en, 'th', q.th) order by q.day desc) from (
                           select pk.day, case pk.pick when 'a' then tv.a_en else tv.b_en end en, case pk.pick when 'a' then tv.a_th else tv.b_th end th
                           from public.kr8_task_vote_picks pk join public.kr8_task_votes tv on tv.day = pk.day and tv.kind = 'pair'
                           where pk.member_id = o.user_id and pk.pick in ('a', 'b') and pk.day <> t.twin_day order by pk.day desc limit 2) q), '[]'::jsonb) picks) u) w) k
    where auth.uid() is not null and t.secret and auth.uid() in (t.user_a, t.user_b) and not public.kr8_is_blocked(t.user_a, t.user_b)
    order by t.last_at desc limit 100
  ) z
$function$;
