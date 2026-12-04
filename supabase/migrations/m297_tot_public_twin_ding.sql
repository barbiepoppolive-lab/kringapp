-- m297 · This or That for new visitors + "your secret twin said hi" ding (founder 3 Dec 23:00). FILE ONLY, NOT APPLIED.
-- Undo: m297_tot_public_twin_ding_UNDO.sql
--   kr8_tot_public(): today's This or That for anyone, signed out included: the question, the two photos (place files), a live
--     vote count and up to 3 server-made 12x16 px blurs per side (kr8_twin_blur, m282). Never a name, photo, member id or per-side
--     count: the blurs only appear once at least 8 people voted, so a side's row can't be used to count it.
--   kr8_twin_hello_ding: when a secret (vote-twin) chat is opened, the other twin gets "Your secret twin said hi 👀 · reply to see
--     their face" through the existing push / LINE outbox (kr8_push_queue). Free, no new service. Never names the sender.
begin;

create or replace function public.kr8_tot_public()
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare d date := public.kr8_bkk_day(); v public.kr8_task_votes; n int; a jsonb := '[]'::jsonb; b jsonb := '[]'::jsonb;
begin
  select * into v from public.kr8_task_votes where day = d;
  if v.day is null or v.kind <> 'pair' then return null; end if;
  select count(*)::int into n from public.kr8_task_vote_picks p where p.day = d;
  if n >= 8 then
    select coalesce(jsonb_agg(x.thumb), '[]'::jsonb) into a from (
      select bl.thumb from public.kr8_task_vote_picks p join public.kr8_members m on m.user_id = p.member_id
        join public.kr8_twin_blur bl on bl.user_id = m.user_id and bl.photo_md5 = md5(coalesce(m.photo, ''))
       where p.day = d and p.pick = 'a' and coalesce(m.verified, false) and not coalesce(m.ghost, false) and not public.kr8_minor_held(m.user_id)
       order by md5(p.member_id::text || d::text) limit 3) x;
    select coalesce(jsonb_agg(x.thumb), '[]'::jsonb) into b from (
      select bl.thumb from public.kr8_task_vote_picks p join public.kr8_members m on m.user_id = p.member_id
        join public.kr8_twin_blur bl on bl.user_id = m.user_id and bl.photo_md5 = md5(coalesce(m.photo, ''))
       where p.day = d and p.pick = 'b' and coalesce(m.verified, false) and not coalesce(m.ghost, false) and not public.kr8_minor_held(m.user_id)
       order by md5(p.member_id::text || d::text) limit 3) x;
  end if;
  return jsonb_build_object('day', d, 'q_en', v.q_en, 'q_th', v.q_th, 'a_en', v.a_en, 'a_th', v.a_th, 'b_en', v.b_en, 'b_th', v.b_th,
    'a_img', v.a_img, 'b_img', v.b_img, 'n', n, 'a_blur', a, 'b_blur', b);
end $$;
revoke execute on function public.kr8_tot_public() from public;
grant execute on function public.kr8_tot_public() to anon, authenticated;

create or replace function public.kr8_twin_hello_ding_trg()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
declare other uuid; th boolean;
begin
  if not coalesce(new.secret, false) then return new; end if;
  other := case when new.user_a = new.opened_by then new.user_b else new.user_a end;
  th := public.kr8_push_lang(other) = 'th';
  begin
    perform public.kr8_push_queue('admin', other, false,
      case when th then 'แฝดลับทักคุณมาแล้ว 👀' else 'Your secret twin said hi 👀' end,
      case when th then 'ตอบกลับเพื่อเห็นหน้ากัน · คุยครบคนละ 5 ข้อความ' else 'Reply to see their face · faces show after 5 messages each' end,
      '/app/', new.id, true);
  exception when others then null;   -- a ding never blocks the chat
  end;
  return new;
end $$;
revoke all on function public.kr8_twin_hello_ding_trg() from public, anon, authenticated;
drop trigger if exists kr8_twin_hello_ding on public.kr8_threads;
create trigger kr8_twin_hello_ding after insert on public.kr8_threads for each row when (new.secret) execute function public.kr8_twin_hello_ding_trg();

commit;
