-- m298 · Admin Growth: honest numbers (founder 4 Dec 2026). FILE ONLY, NOT APPLIED. Undo: m298_admin_honest_growth_UNDO.sql
-- kr8_admin_growth_honest(p_days) → the admin Growth tab shows "N people · M robots hidden" and splits sign-ins.
--   People   = new browser sessions in the period (first visit ever, not a member, not test) minus likely robots.
--   Robot    = ONE simple, documented rule: the session opened exactly 1 page AND its browser is a desktop one (no mobile /
--              in-app marker in the user agent). Kring is a phone app; real people open it on a phone and move on to a 2nd page.
--              (On 4 Dec: 109 of 147 new sessions matched; 102 of them were US visits at 02:00-04:59 Bangkok reading /ask/ pages.)
--   Sign-ins = accounts created in the period, split into: real new people (one per phone), extra accounts on a phone that
--              already used another account in the period (kr8_client_events.did, the app's own device id), and email codes
--              that were asked for but never used (no confirmed email). Read-only; admin only.
begin;
create or replace function public.kr8_admin_growth_honest(p_days int default 1)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  today date := (now() at time zone 'Asia/Bangkok')::date;
  d_from date := today - (greatest(1, least(coalesce(p_days, 1), 90)) - 1);
  t_from timestamptz := d_from::timestamp at time zone 'Asia/Bangkok';
  r jsonb; sess int; robots int; us_night int;
begin
  if not public.kr8_is_admin() then raise exception 'KR8_ADMIN_ONLY'; end if;
  with v as (
    select l.session_id sid, l.created_at at, l.country, coalesce(l.user_agent, '') ua, coalesce(l.member, false) mem
      from public.link_visits l where l.created_at >= t_from and not coalesce(l.is_test, false)
  ), s as (
    select sid, count(*) n, bool_or(mem) mem, bool_and(ua !~* '(mobile|android|iphone|ipad|ipod|line/|fban|fbav|instagram|tiktok)') desk,
           max(country) country, min(at) at
      from v group by sid
  ), s2 as (
    select s.* from s where not s.mem
       and not exists (select 1 from public.link_visits p where p.session_id = s.sid and p.created_at < t_from)
  )
  select count(*), count(*) filter (where n = 1 and desk),
         count(*) filter (where n = 1 and desk and country = 'US' and extract(hour from at at time zone 'Asia/Bangkok') between 2 and 4)
    into sess, robots, us_night from s2;

  with nu as (
    select u.id, u.created_at, u.email_confirmed_at, u.raw_app_meta_data->>'provider' prov from auth.users u where u.created_at >= t_from
  ), ev as (
    select e.did, e.user_id, min(e.created_at) first_at from public.kr8_client_events e
     where e.created_at >= t_from and e.user_id is not null and e.did is not null group by 1, 2
  ), dev as (
    select did, count(distinct user_id) n from ev group by did having count(distinct user_id) > 1
  ), extra as (   -- on a shared phone, every account after the phone's first one in the period
    select ev.user_id from ev join dev using (did)
     where ev.first_at > (select min(x.first_at) from ev x where x.did = ev.did)
  )
  select jsonb_build_object(
    'people', greatest(0, sess - robots), 'robots', robots,
    'rule', 'Hidden as a likely robot: opened exactly 1 page on a desktop browser (no phone or in-app marker). Kring is a phone app, so real people use a phone and open more than one page.',
    'robots_by', jsonb_build_array(jsonb_build_object('k', 'US, 02:00-04:59 Bangkok', 'n', us_night), jsonb_build_object('k', 'Other single-page desktop visits', 'n', robots - us_night)),
    'signins_real', (select count(*) from nu where (prov <> 'email' or email_confirmed_at is not null) and id not in (select user_id from extra)),
    'signins_extra', (select count(*) from nu where id in (select user_id from extra)),
    'email_unfinished', (select count(*) from nu where prov = 'email' and email_confirmed_at is null),
    'devices', coalesce((select jsonb_agg(jsonb_build_object('key', left(d.did, 8),
        'ip', (select host(se.ip) from auth.sessions se join ev on ev.user_id = se.user_id and ev.did = d.did order by se.created_at desc limit 1),
        'accounts', (select jsonb_agg(jsonb_build_object('name', m.first_name, 'no', m.member_no, 'is_new', exists (select 1 from nu where nu.id = ev.user_id),
                       'at', to_char(ev.first_at at time zone 'Asia/Bangkok', 'HH24:MI')) order by ev.first_at)
                       from ev left join public.kr8_members m on m.user_id = ev.user_id where ev.did = d.did)) order by d.n desc)
      from dev d), '[]'::jsonb))
    into r;
  return r;
end $$;
revoke all on function public.kr8_admin_growth_honest(int) from public, anon;
grant execute on function public.kr8_admin_growth_honest(int) to authenticated;
commit;
