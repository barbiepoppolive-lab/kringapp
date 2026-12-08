-- UNDO for m330: removes kr8_luck_set_goal and restores kr8_luck_today without the goal field. The goal column stays (harmless, nullable).
begin;
drop function if exists public.kr8_luck_set_goal(text);
create or replace function public.kr8_luck_today() returns jsonb
language plpgsql stable security definer set search_path to 'public', 'pg_temp' as $$
declare uid uuid := auth.uid(); d date := public.kr8_bkk_day(); dr public.kr8_luck_draws; base jsonb;
begin
  if uid is null then raise exception 'KR8_SIGN_IN'; end if;
  if public.kr8_rcfg('luck_on', 1) <> 1 then return jsonb_build_object('on', false, 'day', d); end if;  -- m328 hold
  base := jsonb_build_object('on', public.kr8_rv_view(uid), 'day', d) || public.kr8_rv_prompt(d);
  if not public.kr8_rv_view(uid) then return base; end if;
  if not exists (select 1 from public.kr8_members where user_id = uid) then return base || jsonb_build_object('visitor', true); end if;
  select * into dr from public.kr8_luck_draws where member_id = uid and day = d;
  return base || jsonb_build_object('visitor', false, 'flipped', dr.member_id is not null, 'boost', dr.boost, 'golden', coalesce(dr.boost = 10, false),
    'posted', exists (select 1 from public.kr8_posts p where p.author = uid and p.kind = 'soi' and p.status = 'approved' and not p.hidden
                       and (p.created_at at time zone 'Asia/Bangkok')::date = d),
    'paid', dr.paid_at is not null, 'week', public.kr8_luck_week_of(uid));
end $$;
commit;
