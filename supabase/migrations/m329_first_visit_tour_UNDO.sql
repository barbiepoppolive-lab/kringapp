-- UNDO m329: visitors back to 'join_prompt' only; link_visits.via back to reel/ask/install; the latest-post helper removed. Tour rows already logged stay.
begin;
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
  begin ip := public.kr8_caller_ip_hash(); exception when others then ip := null; end;
  if uid is null then
    if p_kind <> 'join_prompt' or d is null or coalesce(p_code, '') !~ '^[a-z_]{2,20}$' then return; end if;
    if (select count(*) from public.kr8_client_events where user_id is null and did = d and created_at > now() - interval '1 hour') >= 12 then return; end if;
    if ip is not null and (select count(*) from public.kr8_client_events where user_id is null and kind = 'join_prompt' and ip_hash = ip and created_at > now() - interval '1 hour') >= 40 then return; end if;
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
update public.link_visits set via = null where via = 'join';
alter table public.link_visits drop constraint if exists link_visits_via_check;
alter table public.link_visits add constraint link_visits_via_check check (via is null or via in ('reel', 'ask', 'install'));
drop function if exists public.kr8_ref_latest_post(text);
commit;
