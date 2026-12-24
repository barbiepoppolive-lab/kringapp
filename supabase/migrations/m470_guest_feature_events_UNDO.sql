-- UNDO m470: kr8_log_client back to the m334 body (visitors: join_prompt and tour only). Rows already logged stay.
begin;
do $g$
declare src text := pg_get_functiondef('public.kr8_log_client(text,text,text,text,text)'::regprocedure);
begin
  if position('feature_open' in src) = 0 then raise exception 'm470 is not applied, nothing to undo'; end if;
end $g$;
CREATE OR REPLACE FUNCTION public.kr8_log_client(p_kind text, p_code text DEFAULT NULL::text, p_detail text DEFAULT NULL::text, p_ua text DEFAULT NULL::text, p_did text DEFAULT NULL::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare uid uuid := auth.uid(); ip text; d text := nullif(left(btrim(coalesce(p_did, '')), 64), '');
begin
  if p_kind is null or p_kind !~ '^[a-z_]{2,30}$' then return; end if;
  if d is not null and d !~ '^[A-Za-z0-9-]{16,64}$' then d := null; end if;
  begin ip := public.kr8_caller_ip_hash(); exception when others then ip := null; end;   -- live-only helper; never blocks the log
  if uid is null then
    -- visitors (not signed in) may only log the join sheet and the tour, with a device id, a few times an hour
    if p_kind not in ('join_prompt', 'tour') or d is null or coalesce(p_code, '') !~ '^[a-z0-9_]{2,20}$' then return; end if;
    if p_kind = 'join_prompt' then
      if p_code !~ '^[a-z_]{2,20}$' then return; end if;
      if (select count(*) from public.kr8_client_events where user_id is null and kind = 'join_prompt' and did = d and created_at > now() - interval '1 hour') >= 12 then return; end if;
      if ip is not null and (select count(*) from public.kr8_client_events where user_id is null and kind = 'join_prompt' and ip_hash = ip and created_at > now() - interval '1 hour') >= 40 then return; end if;
    else
      if p_code !~ '^(tour_land_view|tour_take_look|tour_skip|tour_step_[1-6]|tour_vote|soft_ask_view|join_click|later_click|tour_segment|tour_lead|bubble_view)$' then return; end if;
      if (select count(*) from public.kr8_client_events where user_id is null and kind = 'tour' and did = d and created_at > now() - interval '1 hour') >= 40 then return; end if;
      if ip is not null and (select count(*) from public.kr8_client_events where user_id is null and kind = 'tour' and ip_hash = ip and created_at > now() - interval '1 hour') >= 120 then return; end if;
    end if;
    insert into public.kr8_client_events (user_id, kind, code, detail, ua, did, ip_hash)
    values (null, p_kind, left(p_code, 20), left(p_detail, 120), left(p_ua, 160), d, ip);
    return;
  end if;
  if (select count(*) from public.kr8_client_events where user_id = uid and created_at > now() - interval '1 hour') >= 60 then return; end if;
  insert into public.kr8_client_events (user_id, kind, code, detail, ua, did, ip_hash)
  values (uid, p_kind, left(p_code, 60), left(p_detail, 300), left(p_ua, 160), d, ip);
end $function$;
revoke execute on function public.kr8_log_client(text,text,text,text,text) from public;
grant execute on function public.kr8_log_client(text,text,text,text,text) to anon, authenticated;
commit;
