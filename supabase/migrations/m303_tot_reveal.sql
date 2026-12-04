-- m303 · This or That reveal for signed-out visitors (founder 4 Dec 2026 20:15 IST). FILE ONLY, NOT APPLIED.
-- Undo: m303_tot_reveal_UNDO.sql
--   kr8_tot_reveal(): the landing's This or That with a face payoff. Picks today's pair question when BOTH sides have at least
--     3 members who may appear; otherwise the newest pair question of the last 30 days that does; otherwise today's question with
--     reveal = false (the page then shows the plain sheet, never fake people).
--   Per side it returns 3 or 4 members who really voted that side on that question:
--     · one "face" card: first name, area, the real photo (the payoff), its server blur and an opaque token k (md5 of member + day);
--     · the other cards: initial, area and the 12x16 px server blur only (kr8_twin_blur) — no name, no photo, no id.
--   and one word for the line under the pick ('major' | 'minor' | 'split'), worked out from all votes. Never a count per side,
--   never a member id. 'n' (votes today) only when the question is today's.
--   The face card: the best photo among the voters on that side, scored from signals Kring already has —
--     q   = photo light + contrast measured on the server-made thumb (kr8_twin_blur.q, filled by the kr8-twin-blur robot),
--     fm  = the member's latest face-check match with their card photo (a clear, front-facing face scores high),
--     act = active in the last 7 days;
--     plus a small hourly shuffle (0.06) so members with near-equal photos take turns; a clearly better photo still wins.
--   kr8_tot_hello_target(k): after sign-up, turns the token back into that member (id, first name, photo) for the say-hi,
--     only if they are STILL eligible (same rules), voted on a question of the last 31 days, and neither side blocked the other.
--   Who may appear (kr8_tot_reveal_pool, internal): face-checked (verified), photo check ok, a real face photo (data:image, not an
--     icon), first name set, on the public strip (promo_ok), not ghosted, not a QA account, not a minor hold, no prize ban of
--     any scope, not a team account (kr8_team_accounts, member 44 "Kring Team"), not member 98 (same rule as kr8_meet_faces),
--     and a current server blur exists (so a blurred card never needs the real photo).
begin;

-- photo quality from the thumb (0..1), filled by the kr8-twin-blur robot; cleared whenever the photo (md5) changes
alter table public.kr8_twin_blur add column if not exists q real;
create or replace function public.kr8_twin_blur_q_reset()
returns trigger language plpgsql set search_path = public, pg_temp as $$
begin
  if new.photo_md5 is distinct from old.photo_md5 then new.q := null; end if;
  return new;
end $$;
revoke execute on function public.kr8_twin_blur_q_reset() from public, anon, authenticated;
drop trigger if exists kr8_twin_blur_q_reset on public.kr8_twin_blur;
create trigger kr8_twin_blur_q_reset before update on public.kr8_twin_blur for each row execute function public.kr8_twin_blur_q_reset();

create or replace function public.kr8_twin_blur_q_todo(p_limit integer default 200)
returns table (user_id uuid, photo_md5 text, thumb text)
language sql stable security definer set search_path = public, pg_temp as $$
  select b.user_id, b.photo_md5, b.thumb from public.kr8_twin_blur b where b.q is null order by b.made_at desc
   limit least(greatest(coalesce(p_limit, 200), 1), 300)
$$;
create or replace function public.kr8_twin_blur_q_set(p_user uuid, p_md5 text, p_q real)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if p_q is null or p_q < 0 or p_q > 1 or p_q = 'NaN'::real then raise exception 'KR8_BAD_Q'; end if;
  if p_md5 is null or p_md5 !~ '^[0-9a-f]{32}$' then raise exception 'KR8_BAD_Q'; end if;
  update public.kr8_twin_blur set q = p_q where user_id = p_user and photo_md5 = p_md5;
end $$;
revoke execute on function public.kr8_twin_blur_q_todo(integer), public.kr8_twin_blur_q_set(uuid, text, real) from public, anon, authenticated;
grant execute on function public.kr8_twin_blur_q_todo(integer), public.kr8_twin_blur_q_set(uuid, text, real) to service_role;

create or replace function public.kr8_tot_reveal_pool()
returns table (user_id uuid, first text, ini text, area text, photo text, thumb text, last_active_at timestamptz, q real, fm numeric)
language sql stable security definer set search_path = public, pg_temp as $$
  select m.user_id,
         left(split_part(btrim(m.first_name), ' ', 1), 18),
         -- the initial: first letter or digit (skips symbols and a Thai leading vowel: "โอ๊ต" -> "อ")
         coalesce(nullif(upper(left(regexp_replace(btrim(m.first_name), '^[^[:alnum:]]*[เแโใไ]?', ''), 1)), ''), '•'),
         nullif(btrim(coalesce(m.area, '')), ''),
         m.photo, bl.thumb, m.last_active_at, bl.q,
         (select least(d.match, 1) from public.kr8_face_decisions d
           where d.user_id = m.user_id and d.decision in ('pass', 'review') and d.match is not null order by d.created_at desc limit 1)
    from public.kr8_members m
    join public.kr8_twin_blur bl on bl.user_id = m.user_id and bl.photo_md5 = md5(coalesce(m.photo, ''))
   where coalesce(m.verified, false)
     and m.photo_check = 'ok'
     and m.photo like 'data:image/%' and length(m.photo) <= 150000
     and coalesce(btrim(m.first_name), '') <> ''
     and coalesce(m.promo_ok, false)
     and not coalesce(m.ghost, false)
     and not coalesce(m.qa, false)
     and m.member_no is distinct from 98
     and not exists (select 1 from public.kr8_team_accounts t where t.user_id = m.user_id)
     and not exists (select 1 from public.kr8_prize_bans b where b.user_id = m.user_id)
     and not public.kr8_minor_held(m.user_id)
$$;
revoke execute on function public.kr8_tot_reveal_pool() from public, anon, authenticated;

create or replace function public.kr8_tot_reveal()
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  today date := public.kr8_bkk_day();
  d date;
  v public.kr8_task_votes;
  pa int; pb int; n int := 0;
  seed text := to_char(date_trunc('hour', now()), 'YYYYMMDDHH24');
  tw jsonb := '{}'::jsonb; s text; k int;
  line jsonb := '{}'::jsonb;
begin
  -- the question: today's if both sides have >= 3 members who may appear, else the newest such pair question (30 days)
  select q.day into d from (
    select p.day, count(*) filter (where p.pick = 'a') na, count(*) filter (where p.pick = 'b') nb
      from public.kr8_task_vote_picks p
      join public.kr8_tot_reveal_pool() e on e.user_id = p.member_id
      join public.kr8_task_votes t on t.day = p.day
     where p.day between today - 30 and today and t.kind = 'pair'
       and coalesce(t.q_en, '') <> '' and coalesce(t.q_th, '') <> '' and coalesce(t.a_img, '') <> '' and coalesce(t.b_img, '') <> ''
     group by p.day) q
   where q.na >= 3 and q.nb >= 3
   order by (q.day = today) desc, q.day desc
   limit 1;

  if d is null then
    -- nobody to reveal: today's plain question (same shape as kr8_tot_public, reveal = false), or nothing
    select * into v from public.kr8_task_votes where day = today;
    if v.day is null or v.kind <> 'pair' then return null; end if;
    select count(*)::int into n from public.kr8_task_vote_picks p where p.day = today;
    return jsonb_build_object('day', today, 'live', true, 'reveal', false, 'q_en', v.q_en, 'q_th', v.q_th, 'a_en', v.a_en, 'a_th', v.a_th,
      'b_en', v.b_en, 'b_th', v.b_th, 'a_img', v.a_img, 'b_img', v.b_img, 'n', n, 'a_blur', '[]'::jsonb, 'b_blur', '[]'::jsonb);
  end if;

  select * into v from public.kr8_task_votes where day = d;
  select count(*) filter (where p.pick = 'a')::int, count(*) filter (where p.pick = 'b')::int into pa, pb
    from public.kr8_task_vote_picks p join public.kr8_members m on m.user_id = p.member_id
   where p.day = d and not coalesce(m.qa, false);
  if d = today then select count(*)::int into n from public.kr8_task_vote_picks p where p.day = today; end if;
  -- one word per side; 'split' when the smaller side has at least 40 %
  line := jsonb_build_object(
    'a', case when pa + pb = 0 or abs(pa - pb)::numeric / (pa + pb) <= 0.2 then 'split' when pa > pb then 'major' else 'minor' end,
    'b', case when pa + pb = 0 or abs(pa - pb)::numeric / (pa + pb) <= 0.2 then 'split' when pb > pa then 'major' else 'minor' end);

  foreach s in array array['a', 'b'] loop
    select count(*)::int into k from public.kr8_task_vote_picks p join public.kr8_tot_reveal_pool() e on e.user_id = p.member_id
     where p.day = d and p.pick = s;
    k := least(k, 4);
    tw := tw || jsonb_build_object(s, (
      select coalesce(jsonb_agg(case when x.rn = 1
               then jsonb_build_object('face', true, 'name', x.first, 'i', x.ini, 'area', x.area, 'photo', x.photo, 'blur', x.thumb,
                                       'k', md5(x.user_id::text || ':kr8tot:' || d::text))
               else jsonb_build_object('face', false, 'i', x.ini, 'area', x.area, 'blur', x.thumb) end order by x.rn), '[]'::jsonb)
        from (select e.*, row_number() over (order by
                  0.45 * coalesce(e.q, 0.5) + 0.40 * coalesce(e.fm, 0.6) + 0.15 * (e.last_active_at > now() - interval '7 days')::int
                  + 0.06 * get_byte(decode(md5(e.user_id::text || d::text || seed), 'hex'), 0) / 255.0 desc) rn
                from public.kr8_task_vote_picks p join public.kr8_tot_reveal_pool() e on e.user_id = p.member_id
               where p.day = d and p.pick = s) x
       where x.rn <= k));
  end loop;

  return jsonb_build_object('day', d, 'live', d = today, 'reveal', true, 'q_en', v.q_en, 'q_th', v.q_th, 'a_en', v.a_en, 'a_th', v.a_th,
    'b_en', v.b_en, 'b_th', v.b_th, 'a_img', v.a_img, 'b_img', v.b_img, 'n', n, 'a_blur', '[]'::jsonb, 'b_blur', '[]'::jsonb,
    'a_line', line->'a', 'b_line', line->'b', 'a_tw', tw->'a', 'b_tw', tw->'b');
end $$;
revoke execute on function public.kr8_tot_reveal() from public, anon, authenticated;
grant execute on function public.kr8_tot_reveal() to anon;

-- after sign-up: "Say hi to <name>" opens the say-hi to that member, if they may still appear (never sends anything itself)
create or replace function public.kr8_tot_hello_target(p_k text)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare uid uuid := auth.uid(); r record;
begin
  if uid is null then raise exception 'unauthenticated'; end if;
  if p_k is null or length(p_k) <> 32 or p_k !~ '^[0-9a-f]{32}$' then return null; end if;
  select e.user_id, e.first, e.photo into r
    from public.kr8_task_vote_picks p join public.kr8_tot_reveal_pool() e on e.user_id = p.member_id
   where p.day between public.kr8_bkk_day() - 31 and public.kr8_bkk_day()
     and md5(e.user_id::text || ':kr8tot:' || p.day::text) = p_k
     and e.user_id is distinct from uid
     and not exists (select 1 from public.kr8_blocks b where (b.blocker = uid and b.blocked = e.user_id) or (b.blocker = e.user_id and b.blocked = uid))
   limit 1;
  if r.user_id is null then return null; end if;
  return jsonb_build_object('id', r.user_id, 'name', r.first, 'photo', r.photo);
end $$;
revoke execute on function public.kr8_tot_hello_target(text) from public, anon, authenticated;
grant execute on function public.kr8_tot_hello_target(text) to authenticated;

commit;
