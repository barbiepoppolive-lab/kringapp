-- m479: the daily tasks row 'Post a Reel' counts Reels only (a Thread post showed 1/2). Read-only: no Rings or payments change.
CREATE OR REPLACE FUNCTION public.kr8_daily_set()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare uid uuid := auth.uid(); d date := public.kr8_bkk_day();
begin
  if uid is null then raise exception 'KR8_SIGN_IN'; end if;
  if not public.kr8_rv_view(uid) then return jsonb_build_object('on', false); end if;
  if not exists (select 1 from public.kr8_members where user_id = uid) then raise exception 'KR8_NO_CARD'; end if;
  return jsonb_build_object('on', true) || public.kr8_rv_daily_set_try(uid, d)
    || jsonb_build_object('posted_today', exists (select 1 from public.kr8_posts p where p.author = uid and p.kind in ('reel', 'photo', 'soi')
                                                    and p.status = 'approved' and not p.hidden and public.kr8_bkk_day(p.created_at) = d),
                          'streak', public.kr8_rv_streak(uid),
                          'reels_today', (select count(*) from public.kr8_posts p where p.author = uid and p.kind = 'reel'
                                            and p.status = 'approved' and not p.hidden and public.kr8_bkk_day(p.created_at) = d));
end $function$;
