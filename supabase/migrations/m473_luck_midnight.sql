-- m473 (24 Dec 2026): the Luck card turns over at Bangkok midnight (founder's locked flow), not at 8 pm with the daily tasks.
-- Also mends an old fault: the bonus Rings were matched on the calendar day while the card's day turned at 8 pm, so a card drawn or posted
-- between 8 pm and midnight was never paid. The daily set (8 pm to 8 pm) now counts a card by the time it was drawn.
-- New: the member's "did yesterday's come true?" answer. Undo: m473_luck_midnight_UNDO.sql. Apply between 00:00 and 20:00 Bangkok.
do $g$ declare r record; begin
  if (select md5(prosrc) from pg_proc where proname = 'kr8_luck_flip' and pronamespace = 'public'::regnamespace) is distinct from '411ac5b44a8aba005374028f7842cb0f' then raise exception 'm473: kr8_luck_flip changed since this file was written, stop'; end if;
  if (select md5(prosrc) from pg_proc where proname = 'kr8_luck_set_goal' and pronamespace = 'public'::regnamespace) is distinct from '93ec7af964544d2cf5531ed5e5cdda7f' then raise exception 'm473: kr8_luck_set_goal changed since this file was written, stop'; end if;
  if (select md5(prosrc) from pg_proc where proname = 'kr8_luck_today' and pronamespace = 'public'::regnamespace) is distinct from 'a7a3c794d4ca332c97fc3887817a3d59' then raise exception 'm473: kr8_luck_today changed since this file was written, stop'; end if;
  if (select md5(prosrc) from pg_proc where proname = 'kr8_luck_week_of' and pronamespace = 'public'::regnamespace) is distinct from '5e15baf0b3c3289525621e5e6ed99c68' then raise exception 'm473: kr8_luck_week_of changed since this file was written, stop'; end if;
  if (select md5(prosrc) from pg_proc where proname = 'kr8_rv_daily_set_try' and pronamespace = 'public'::regnamespace) is distinct from '94a81b373ea8dcd298976fdcf2a1d1ba' then raise exception 'm473: kr8_rv_daily_set_try changed since this file was written, stop'; end if;
end $g$;
create or replace function public.kr8_luck_day(t timestamp with time zone default now()) returns date language sql stable set search_path to 'public', 'pg_temp' as $function$ select (t at time zone 'Asia/Bangkok')::date $function$;
revoke all on function public.kr8_luck_day(timestamp with time zone) from public, anon;
grant execute on function public.kr8_luck_day(timestamp with time zone) to authenticated, service_role;
alter table public.kr8_luck_draws add column if not exists came_true boolean;
create or replace function public.kr8_luck_flip() returns jsonb language plpgsql security definer set search_path to 'public', 'pg_temp' as $function$
declare uid uuid := auth.uid(); d date := public.kr8_luck_day(); dr public.kr8_luck_draws; r numeric; b int; already boolean := true; paid int := 0;
begin
  if uid is null then raise exception 'KR8_SIGN_IN'; end if;
  if not public.kr8_rv_for(uid) then raise exception 'KR8_OFF'; end if;
  if not exists (select 1 from public.kr8_members where user_id = uid) then raise exception 'KR8_NO_CARD'; end if;
  if not public.kr8_rv_ok_member(uid) then raise exception 'KR8_VERIFY_FIRST'; end if;
  perform pg_advisory_xact_lock(hashtext('kr8_luck:' || uid::text));
  select * into dr from public.kr8_luck_draws where member_id = uid and day = d;
  if dr.member_id is null then
    already := false;
    r := round((random() * 100)::numeric, 4);   -- drawn on the server at flip time
    b := public.kr8_rv_luck_boost(r);
    insert into public.kr8_luck_draws (member_id, day, colour, boost, roll) values (uid, d, public.kr8_rv_colour(d)->>'colour', b, r)
      returning * into dr;
    paid := public.kr8_rv_luck_pay(uid, d);        -- already posted in today's Soi -> paid now
    perform public.kr8_rv_daily_set_try(uid, public.kr8_bkk_day());
  end if;
  return jsonb_build_object('day', d, 'boost', dr.boost, 'golden', dr.boost = 10, 'already', already,
                            'posted', exists (select 1 from public.kr8_posts p where p.author = uid and p.kind = 'soi' and p.status = 'approved' and not p.hidden
                                               and public.kr8_luck_day(p.created_at) = d),
                            'paid', exists (select 1 from public.kr8_luck_draws x where x.member_id = uid and x.day = d and x.paid_at is not null))
         || public.kr8_rv_prompt(d);
end $function$;
create or replace function public.kr8_luck_today() returns jsonb language plpgsql stable security definer set search_path to 'public', 'pg_temp' as $function$
declare uid uuid := auth.uid(); d date := public.kr8_luck_day(); dr public.kr8_luck_draws; base jsonb;
begin
  if uid is null then raise exception 'KR8_SIGN_IN'; end if;
  if public.kr8_rcfg('luck_on', 1) <> 1 then return jsonb_build_object('on', false, 'day', d); end if;  -- m328 hold
  base := jsonb_build_object('on', public.kr8_rv_view(uid), 'day', d, 'resets', 'midnight') || public.kr8_rv_prompt(d);
  if not public.kr8_rv_view(uid) then return base; end if;
  if not exists (select 1 from public.kr8_members where user_id = uid) then return base || jsonb_build_object('visitor', true); end if;
  select * into dr from public.kr8_luck_draws where member_id = uid and day = d;
  return base || jsonb_build_object('visitor', false, 'flipped', dr.member_id is not null, 'boost', dr.boost, 'golden', coalesce(dr.boost = 10, false),
    'goal', dr.goal,
    'posted', exists (select 1 from public.kr8_posts p where p.author = uid and p.kind = 'soi' and p.status = 'approved' and not p.hidden
                       and public.kr8_luck_day(p.created_at) = d),
    'paid', dr.paid_at is not null, 'week', public.kr8_luck_week_of(uid));
end $function$;
create or replace function public.kr8_luck_set_goal(p_goal text) returns jsonb language plpgsql security definer set search_path to 'public', 'pg_temp' as $function$
declare uid uuid := auth.uid(); d date := public.kr8_luck_day(); g text;
begin
  if uid is null then raise exception 'KR8_SIGN_IN'; end if;
  if p_goal is null or p_goal not in ('money','love','work','luck','charm') then raise exception 'KR8_BAD_GOAL'; end if;
  perform pg_advisory_xact_lock(hashtext('kr8_luck:' || uid::text));
  -- only today's existing draw (made by kr8_luck_flip), and only while no goal is stored: first pick wins
  update public.kr8_luck_draws set goal = p_goal where member_id = uid and day = d and goal is null;
  select goal into g from public.kr8_luck_draws where member_id = uid and day = d;
  return jsonb_build_object('day', d, 'goal', g, 'locked', g is not null);
end $function$;
create or replace function public.kr8_luck_week_of(p_uid uuid) returns jsonb language sql stable security definer set search_path to 'public', 'pg_temp' as $function$
  select coalesce(jsonb_agg(jsonb_build_object('day', g::date, 'colour', public.kr8_rv_colour(g::date)->>'colour', 'colour_hex', public.kr8_rv_colour(g::date)->>'colour_hex',
                                               'flipped', d.member_id is not null, 'boost', d.boost, 'golden', coalesce(d.boost = 10, false), 'paid', d.paid_at is not null, 'goal', d.goal, 'came_true', d.came_true) order by g), '[]'::jsonb)
    from generate_series(public.kr8_luck_day() - 6, public.kr8_luck_day(), interval '1 day') g
    left join public.kr8_luck_draws d on d.member_id = p_uid and d.day = g::date $function$;
create or replace function public.kr8_rv_daily_set_try(p_uid uuid, p_day date default null::date) returns jsonb language plpgsql security definer set search_path to 'public', 'pg_temp' as $function$
declare d date := coalesce(p_day, public.kr8_bkk_day()); d0 timestamptz; f boolean; v boolean; h int; done boolean; paid boolean;
begin
  d0 := public.kr8_day_start((d)::date);
  f := exists (select 1 from public.kr8_luck_draws where member_id = p_uid and flipped_at >= d0 and flipped_at < d0 + interval '1 day');
  v := exists (select 1 from public.kr8_task_vote_picks where member_id = p_uid and day = d)
       or not exists (select 1 from public.kr8_task_votes where day = d);   -- no This or That that day = dot counts as done
  select count(distinct l.post_id) into h from public.kr8_post_likes l join public.kr8_posts p on p.id = l.post_id
   where l.user_id = p_uid and p.author <> p_uid and l.created_at >= d0 and l.created_at < d0 + interval '1 day';
  done := f and v and h >= public.kr8_rcfg('rv_daily_set_hearts', 3);
  if done and public.kr8_rv_for(p_uid) and public.kr8_rv_ok_member(p_uid) then
    insert into public.kr8_rings_ledger (member_id, delta, reason, ref_id) values (p_uid, public.kr8_rcfg('rv_daily_set', 5), 'daily_set', 'day:' || d)
      on conflict do nothing;
  end if;
  paid := exists (select 1 from public.kr8_rings_ledger where member_id = p_uid and reason = 'daily_set' and ref_id = 'day:' || d);
  return jsonb_build_object('day', d, 'flip', f, 'vote', v, 'hearts', h, 'hearts_goal', public.kr8_rcfg('rv_daily_set_hearts', 3),
                            'done', done, 'paid', paid, 'rings', public.kr8_rcfg('rv_daily_set', 5));
end $function$;
create or replace function public.kr8_luck_true(p_day date, p_yes boolean) returns jsonb language plpgsql security definer set search_path to 'public', 'pg_temp' as $function$
declare uid uuid := auth.uid(); n int;
begin
  if uid is null then raise exception 'KR8_SIGN_IN'; end if;
  if p_yes is null or p_day is null or p_day >= public.kr8_luck_day() or p_day < public.kr8_luck_day() - 7 then raise exception 'KR8_BAD_DAY'; end if;
  update public.kr8_luck_draws set came_true = p_yes where member_id = uid and day = p_day and came_true is null;   -- first answer stays
  get diagnostics n = row_count;
  return jsonb_build_object('day', p_day, 'saved', n = 1);
end $function$;
revoke all on function public.kr8_luck_true(date, boolean) from public, anon;
grant execute on function public.kr8_luck_true(date, boolean) to authenticated, service_role;
