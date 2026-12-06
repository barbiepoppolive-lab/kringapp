-- m318 UNDO: boards rank as before (hearts daily, Rings weekly); LINE opens excluded again. Data is untouched.
begin;
update public.kr8_rings_config set value = 0 where key = 'rv5_on';
create or replace function pg_temp.m318u_patch(p_sig text, p_old text, p_new text) returns void language plpgsql as $p$
declare d text := pg_get_functiondef(p_sig::regprocedure);
begin if position(p_old in d) > 0 then execute replace(d, p_old, p_new); end if; end $p$;
select pg_temp.m318u_patch('kr8_week_board(timestamp with time zone,boolean)', $p$  select t.author, t.rings, (row_number() over (order by case when public.kr8_rv5_week(p_w0) then coalesce(z.pts, 0) else t.rings end desc,
                                                  case when public.kr8_rv5_week(p_w0) then z.last_at end asc nulls last,
                                                  t.rings desc, t.first_at asc, mm.member_no asc))::int, t.first_at, t.reels   -- m318: reach ranks revamp weeks
  from t join public.kr8_members mm on mm.user_id = t.author
  left join public.kr8_rv5_scores(p_w0, p_w0 + interval '7 days', p_test) z on z.member_id = t.author$p$, $p$  select t.author, t.rings, (row_number() over (order by t.rings desc, t.first_at asc, mm.member_no asc))::int, t.first_at, t.reels
  from t join public.kr8_members mm on mm.user_id = t.author$p$);
select pg_temp.m318u_patch('kr8_week_board_at(timestamp with time zone,timestamp with time zone,boolean)', $p$  select t.author, t.rings, (row_number() over (order by case when public.kr8_rv5_week(p_w0) then coalesce(z.pts, 0) else t.rings end desc,
                                                  case when public.kr8_rv5_week(p_w0) then z.last_at end asc nulls last,
                                                  t.rings desc, t.first_at asc, mm.member_no asc))::int, t.first_at, t.reels   -- m318: reach ranks revamp weeks
  from t join public.kr8_members mm on mm.user_id = t.author
  left join public.kr8_rv5_scores(p_w0, least(p_asof, p_w0 + interval '7 days'), p_test) z on z.member_id = t.author$p$, $p$  select t.author, t.rings, (row_number() over (order by t.rings desc, t.first_at asc, mm.member_no asc))::int, t.first_at, t.reels
  from t join public.kr8_members mm on mm.user_id = t.author$p$);
select pg_temp.m318u_patch('kr8_share_open(text,text,text,text,text,text,text,text)',
  $p$  if v_src = 'line' and not public.kr8_rv5_on() then v_ok := false; v_why := 'line';   -- m318: LINE counts in rv5 weeks$p$,
  $p$  if v_src = 'line' then v_ok := false; v_why := 'line';$p$);
select pg_temp.m318u_patch('kr8_rv_rules()',
  $p$
    'rv5', jsonb_build_object('on', public.kr8_rv5_on(), 'view', public.kr8_rcfg('rv5_pts_view', 1), 'vheart', public.kr8_rcfg('rv5_pts_vheart', 2),
      'friend', public.kr8_rcfg('rv5_pts_friend', 25)),$p$, '');
-- m314's daily race, as it was
create or replace function public.kr8_rv_race(p_day date, p_test boolean, p_asof timestamptz default null)
returns table(member_id uuid, points integer, member_hearts integer, visitor_hearts integer, last_at timestamptz, member_no integer, rk integer)
language sql stable security definer set search_path to 'public', 'pg_temp' as $$
  with b as (select (p_day::timestamp at time zone 'Asia/Bangkok') d0, ((p_day + 1)::timestamp at time zone 'Asia/Bangkok') d1),
  h as (select h.author, sum(h.pts)::int pts,
               (count(*) filter (where h.src = 'member' and h.counted))::int mh,
               (count(*) filter (where h.src = 'outsider' and h.pts > 0))::int vh,
               max(h.at) filter (where h.pts > 0) last_at
          from b, public.kr8_rv_hearts(b.d0, least(coalesce(p_asof, b.d1), b.d1), p_test) h group by h.author)
  select h.author, h.pts, h.mh, h.vh, h.last_at, m.member_no,
         (row_number() over (order by h.pts desc, h.last_at asc nulls last, m.member_no asc))::int
    from h join public.kr8_members m on m.user_id = h.author
   where h.pts > 0 and coalesce(m.verified, false) and not m.ghost and not public.kr8_is_team(h.author)
     and not public.kr8_minor_held(h.author)
     and not exists (select 1 from public.kr8_prize_bans x where x.user_id = h.author and x.scope = 'all')
$$;

revoke all on function public.kr8_rv_race(date, boolean, timestamptz) from public, anon, authenticated;
drop function if exists public.kr8_rv_race_hearts(date, boolean, timestamptz);
drop function if exists public.kr8_rv5_people(text);
drop function if exists public.kr8_rv5_scores(timestamptz, timestamptz, boolean);
drop function if exists public.kr8_rv5_day(date);
drop function if exists public.kr8_rv5_week(timestamptz);
drop function if exists public.kr8_rv5_on();
commit;
