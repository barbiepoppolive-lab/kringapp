-- m315 UNDO: visitor hearts pay no Ring again (m314 behaviour). Ring rows already paid stay in the ledger (they were earned under the
-- published rule); the extra kr8_visitor_hearts columns and the 'visitor_heart' ledger reason stay (harmless, keep the history).
begin;
update public.kr8_rings_config set value = 0 where key = 'rv_visitor_heart';
do $$ begin perform cron.unschedule('kr8_visitor_heart_push'); exception when others then null; end $$;
drop function if exists public.kr8_visitor_heart_push_send();
drop function if exists public.kr8_admin_visitor_hearts(int);
drop function if exists public.kr8_visitor_hearts_me();
drop function if exists public.kr8_visitor_like(uuid, text, int);
drop function if exists public.kr8_visitor_heart_why(uuid, uuid, text, date, text, text, int);
drop function if exists public.kr8_req_net();
-- m314's kr8_visitor_like, as it was
create or replace function public.kr8_visitor_like(p_post uuid, p_did text) returns jsonb
language plpgsql security definer set search_path to 'public', 'pg_temp' as $$
declare uid uuid := auth.uid(); au uuid; on_ boolean; n int; cnt boolean := true; d0 timestamptz := public.kr8_bkk_day()::timestamp at time zone 'Asia/Bangkok';
begin
  if uid is null then raise exception 'KR8_SIGN_IN'; end if;
  if not public.kr8_rv_on() then raise exception 'KR8_OFF'; end if;
  if exists (select 1 from public.kr8_members where user_id = uid) then raise exception 'KR8_MEMBERS_USE_TOGGLE'; end if;
  if p_did is null or length(p_did) < 8 or length(p_did) > 80 or p_did !~ '^[A-Za-z0-9_.:-]+$' then raise exception 'KR8_DEVICE'; end if;
  au := public.kr8_reel_open(p_post);
  if au is null then raise exception 'KR8_NOT_FOUND'; end if;
  if au = uid then raise exception 'KR8_OWN_POST'; end if;
  perform pg_advisory_xact_lock(hashtext('kr8_vlike:' || p_post::text || ':' || p_did));
  delete from public.kr8_visitor_hearts where post_id = p_post and user_id = uid;
  if found then
    on_ := false;
    update public.kr8_posts set likes_count = greatest(likes_count - 1, 0) where id = p_post;
  else
    if exists (select 1 from public.kr8_visitor_hearts where post_id = p_post and did = p_did) then
      return jsonb_build_object('liked', false, 'hearts', (select likes_count from public.kr8_posts where id = p_post), 'visitor', true, 'counted', false, 'device_used', true);
    end if;
    select count(*) into n from public.kr8_visitor_hearts where user_id = uid and created_at > now() - interval '1 day';
    if n >= 300 then raise exception 'KR8_SLOW_DOWN'; end if;
    insert into public.kr8_visitor_hearts (post_id, user_id, did) values (p_post, uid, p_did);
    on_ := true;
    update public.kr8_posts set likes_count = likes_count + 1 where id = p_post;
    select count(*) <= public.kr8_rcfg('rv_race_visitor_cap', 30) into cnt from public.kr8_visitor_hearts v where v.post_id = p_post and v.created_at >= d0;
  end if;
  return jsonb_build_object('liked', on_, 'hearts', (select likes_count from public.kr8_posts where id = p_post), 'visitor', true, 'counted', on_ and cnt);
end $$;

revoke all on function public.kr8_visitor_like(uuid, text) from public, anon;
grant execute on function public.kr8_visitor_like(uuid, text) to authenticated;
create or replace function pg_temp.m315u_patch(p_sig text, p_old text, p_new text) returns void language plpgsql as $p$
declare d text := pg_get_functiondef(p_sig::regprocedure);
begin if position(p_old in d) > 0 then execute replace(d, p_old, p_new); end if; end $p$;
select pg_temp.m315u_patch('kr8_week_board_at(timestamp with time zone,timestamp with time zone,boolean)',
  $p$'q_answered', 'rv_streak', 'visitor_heart')$p$, $p$'q_answered', 'rv_streak')$p$);
select pg_temp.m315u_patch('kr8_week_board(timestamp with time zone,boolean)',
  $p$'q_answered', 'rv_streak', 'visitor_heart')$p$, $p$'q_answered', 'rv_streak')$p$);
select pg_temp.m315u_patch('kr8_rv_rules()',
  $p$'visitor', case when public.kr8_rcfg('rv_visitor_heart', 0) = 1 then public.kr8_rcfg('rv_visitor_heart_rings', 1) else 0 end)$p$, $p$'visitor', 0)$p$);
commit;
