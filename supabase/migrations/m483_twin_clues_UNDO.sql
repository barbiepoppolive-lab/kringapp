-- back to the live definition before m483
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
    where auth.uid() is not null and t.secret and auth.uid() in (t.user_a, t.user_b) and not public.kr8_is_blocked(t.user_a, t.user_b)
    order by t.last_at desc limit 100
  ) z
$function$;
