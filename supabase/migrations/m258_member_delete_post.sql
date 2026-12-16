-- m258 (29 Nov, founder "Fix it chop chop", bug from member Otop): a member can delete their own Reel or photo.
-- Soft delete: hidden everywhere (feed, profile, board, search, web), row + video/photo file kept for later content use,
-- Rings it already earned keep counting (kr8_reel_scores treats a member-deleted post that was visible as still counting),
-- admin shows it as "deleted by member". Undo: m258_member_delete_post_UNDO.sql
alter table public.kr8_posts add column if not exists member_deleted_at timestamptz;
alter table public.kr8_posts add column if not exists hidden_before_delete boolean;

create or replace function public.kr8_delete_my_post(p_post uuid)
 returns jsonb language plpgsql security definer set search_path to 'public', 'pg_temp'
as $function$
declare uid uuid := auth.uid(); p public.kr8_posts;
begin
  if auth.uid() is null then raise exception 'KR8_SIGN_IN'; end if;
  if p_post is null then raise exception 'KR8_NO_POST'; end if;
  select * into p from public.kr8_posts where id = p_post for update;
  if p.id is null or p.author is distinct from uid or p.kind not in ('reel', 'photo') then raise exception 'KR8_NO_POST'; end if;
  if p.member_deleted_at is not null then return jsonb_build_object('id', p.id, 'kind', p.kind, 'deleted', true); end if;
  update public.kr8_posts set hidden_before_delete = coalesce(hidden, false), hidden = true, member_deleted_at = now() where id = p.id;
  return jsonb_build_object('id', p.id, 'kind', p.kind, 'deleted', true);
end $function$;
revoke execute on function public.kr8_delete_my_post(uuid) from public, anon;
grant execute on function public.kr8_delete_my_post(uuid) to authenticated;

CREATE OR REPLACE FUNCTION public.kr8_reel_scores(p_from timestamp with time zone, p_to timestamp with time zone, p_until timestamp with time zone, p_test boolean, p_author uuid DEFAULT NULL::uuid)
 RETURNS TABLE(post_id uuid, author uuid, posted_at timestamp with time zone, l_local integer, l_trav integer, s_local integer, s_trav integer, opens integer, score integer)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  with cfg as (select public.kr8_rcfg('like', 1) w_like, public.kr8_rcfg('save', 3) w_save, public.kr8_rcfg('open', 5) w_open,
                      public.kr8_rcfg('traveller_mult', 2) mult, public.kr8_rcfg('opens_day_cap', 30) cap,
                      public.kr8_rcfg('v2_opens_day_cap', 10) cap2,
                      to_timestamp(public.kr8_rcfg('board_v2_from', 2147483647)) v2_from,
                      public.kr8_rcfg('v2_liker_full_n', 3) full_n, public.kr8_rcfg('v2_liker_after_pct', 50) / 100.0 after_w,
                      public.kr8_rcfg('v2_unv_day_cap', 2) unv_cap, public.kr8_rcfg('v2_unv_min_age_hours', 24) unv_age),
  reels0 as (
    select p.id, p.author, p.created_at, p.created_at >= cfg.v2_from v2, public.kr8_week_start(p.created_at) wk
    from public.kr8_posts p, cfg
    where p.kind = 'reel' and p.status = 'approved' and (not p.hidden or (p.member_deleted_at is not null and not coalesce(p.hidden_before_delete, true)))
      and p.created_at >= p_from and p.created_at < p_to
      and (p_author is null or p.author = p_author)
      and not p.board_off   -- 0074
      and exists (select 1 from public.kr8_post_places pp join public.kr8_places pl on pl.id = pp.place_id   -- 0072
                  where pp.post_id = p.id and (not pl.outside_bkk or p.created_at >= to_timestamp(public.kr8_rcfg('nationwide_from', 2147483647))))   -- m189 (founder 21 Nov): Reels from any Thai province count from Mon 23 Nov
      and exists (select 1 from public.kr8_members am where am.user_id = p.author and not am.ghost)
      and public.kr8_fake_level(p.author) <> 'red'   /*fake0124*/
      and public.kr8_is_test_member(p.author) = p_test
      and not public.kr8_is_team(p.author)
  ),
  reels as (select * from reels0 where not reels0.v2 or not public.kr8_reel_self_repost(reels0.id)),   -- 0174 v2: own clip re-uploaded earns nothing
  ppl as (   -- members whose likes and saves count
    select m.user_id, (m.who = 'traveller' and (m.verified or public.kr8_rcfg('traveller_mult_needs_verified', 1) = 0)) as trav,
           -- 0174 v2: only face-checked members with no all-prizes ban and no under-18 hold count on v2 Reels
           (coalesce(m.verified, false) and not public.kr8_minor_held(m.user_id)
            and not exists (select 1 from public.kr8_prize_bans b where b.user_id = m.user_id and b.scope = 'all')) ok2,
           -- 0175: old weeks keep the 72h rule for unverified likers
           (m.verified or m.created_at < now() - make_interval(hours => public.kr8_rcfg('liker_min_age_hours', 72))) old_ok,
           -- 0175 v2: an unverified liker (no face check) may add 1 Ring per Reel, capped per author per Bangkok day
           (not coalesce(m.verified, false) and not public.kr8_minor_held(m.user_id)
            and not exists (select 1 from public.kr8_prize_bans b where b.user_id = m.user_id and b.scope = 'all')) ok_unv,
           m.created_at joined_at
    from public.kr8_members m
    where coalesce(m.photo, '') <> '' and btrim(coalesce(m.first_name, '')) <> '' and public.kr8_is_test_member(m.user_id) = p_test and not public.kr8_is_team(m.user_id)
      and not m.ghost and public.kr8_fake_counts(m.user_id)   /*fake0124*/
      and (m.verified or m.created_at < now() - make_interval(hours => least(public.kr8_rcfg('liker_min_age_hours', 72), public.kr8_rcfg('v2_unv_min_age_hours', 24))))
  ),
  -- 0174 v2: the same liker on the same author counts full on that author's first 3 Reels of the week, half after
  lk0 as (
    select r.id, r.v2, c.trav, row_number() over (partition by l.user_id, r.author, r.wk order by l.created_at, r.id) rn
    from reels r join public.kr8_post_likes l on l.post_id = r.id and l.user_id <> r.author and l.created_at < p_until
    join ppl c on c.user_id = l.user_id
    where not public.kr8_linked(l.user_id, r.author) and (case when r.v2 then c.ok2 else c.old_ok end)
  ),
  -- 0175 v2: unverified likes. All of the author's v2 Reels share one daily cap (Bangkok day of the like), so rank over every
  -- eligible v2 Reel of the author, not just this window. One like per member per Reel = max 1 Ring per liker per Reel.
  ur as (
    select p.id, p.author from public.kr8_posts p, cfg
    where p.kind = 'reel' and p.status = 'approved' and (not p.hidden or (p.member_deleted_at is not null and not coalesce(p.hidden_before_delete, true))) and not p.board_off
      and (p.created_at >= cfg.v2_from or public.kr8_rcfg('unv_cap_old_reels', 1) = 1)   -- m188 (founder 21 Nov): capped Rings for likes without a face check on every Reel
      and p.author in (select distinct reels.author from reels where reels.v2 or public.kr8_rcfg('unv_cap_old_reels', 1) = 1)
      and exists (select 1 from public.kr8_post_places pp join public.kr8_places pl on pl.id = pp.place_id
                  where pp.post_id = p.id and (not pl.outside_bkk or p.created_at >= to_timestamp(public.kr8_rcfg('nationwide_from', 2147483647))))   -- m189 (founder 21 Nov): Reels from any Thai province count from Mon 23 Nov
      and not public.kr8_reel_self_repost(p.id)
  ),
  lu0 as (
    select ur.id, row_number() over (partition by ur.author, (l.created_at at time zone 'Asia/Bangkok')::date
                                     order by l.created_at, l.user_id, ur.id) rn
    from ur join public.kr8_post_likes l on l.post_id = ur.id and l.user_id <> ur.author and l.created_at < p_until
    join ppl c on c.user_id = l.user_id, cfg
    where c.ok_unv and l.created_at >= c.joined_at + make_interval(hours => cfg.unv_age)
      and not public.kr8_linked(l.user_id, ur.author)
  ),
  lu as (select lu0.id, count(*)::int n from lu0, cfg where lu0.rn <= cfg.unv_cap group by lu0.id),
  lk as (
    select lk0.id, count(*) filter (where not trav)::int a, count(*) filter (where trav)::int b,
           sum(case when not lk0.v2 or rn <= cfg.full_n then 1.0 else cfg.after_w end) filter (where not trav) wa,
           sum(case when not lk0.v2 or rn <= cfg.full_n then 1.0 else cfg.after_w end) filter (where trav) wb
    from lk0, cfg group by lk0.id
  ),
  sv0 as (
    select r.id, r.v2, c.trav, row_number() over (partition by s.user_id, r.author, r.wk order by s.created_at, r.id) rn
    from reels r join public.kr8_post_saves s on s.post_id = r.id and s.user_id <> r.author and s.created_at < p_until
    join ppl c on c.user_id = s.user_id
    where not public.kr8_linked(s.user_id, r.author) and (case when r.v2 then c.ok2 else c.old_ok end)
  ),
  sv as (
    select sv0.id, count(*) filter (where not trav)::int a, count(*) filter (where trav)::int b,
           sum(case when not sv0.v2 or rn <= cfg.full_n then 1.0 else cfg.after_w end) filter (where not trav) wa,
           sum(case when not sv0.v2 or rn <= cfg.full_n then 1.0 else cfg.after_w end) filter (where trav) wb
    from sv0, cfg group by sv0.id
  ),
  od as (
    select r.id, r.v2, o.bkk_date, count(*)::int n
    from reels r join public.kr8_share_opens o on o.post_id = r.id and o.ok and o.created_at < p_until
    where o.opener is distinct from r.author and (o.opener is null or public.kr8_fake_counts(o.opener))   /*fake0124*/
      and (o.opener is null or not public.kr8_linked(o.opener, r.author))
      and not exists (select 1 from public.kr8_share_opens mine where mine.opener = r.author and (mine.session = o.session or mine.device = o.device))
    group by r.id, r.v2, o.bkk_date
  ),
  op as (select od.id, sum(least(od.n, case when od.v2 then cfg.cap2 else cfg.cap end))::int n from od, cfg group by od.id)
  select r.id, r.author, r.created_at,
         coalesce(lk.a, 0) + coalesce(lu.n, 0), coalesce(lk.b, 0), coalesce(sv.a, 0), coalesce(sv.b, 0), coalesce(op.n, 0),
         round(coalesce(lk.wa, 0) * cfg.w_like + coalesce(lu.n, 0) + coalesce(lk.wb, 0) * cfg.w_like * cfg.mult
          + coalesce(sv.wa, 0) * cfg.w_save + coalesce(sv.wb, 0) * cfg.w_save * cfg.mult
          + coalesce(op.n, 0) * cfg.w_open)::int
  from reels r cross join cfg left join lk on lk.id = r.id left join lu on lu.id = r.id left join sv on sv.id = r.id left join op on op.id = r.id
$function$;

CREATE OR REPLACE FUNCTION public.kr8_robot_protect_run()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  rmode text;
  d0 timestamptz := ((now() at time zone 'Asia/Kolkata')::date)::timestamp at time zone 'Asia/Kolkata';
  w0 timestamptz := public.kr8_week_start(now());
  near_week_close boolean := now() >= (w0 + interval '7 days' - interval '6 hours');
  rec record;
  gate text;

  n_links int := 0;
  n_scam int := 0;
  n_shared int := 0;
  n_farm int := 0;
  n_hidden int := 0;
  open_rep_posts int := 0;
  active_scam int := 0;
  active_farm int := 0;
begin
  if public.kr8_autopilot_paused() then
    return jsonb_build_object('skipped', 'paused', 'at', now());
  end if;

  rmode := public.kr8_robot_mode('protect');
  if rmode = 'off' then
    return jsonb_build_object('skipped', 'off', 'at', now());
  end if;

  -- 1. Repeated blocked-link tries
  if to_regclass('public.kr8_link_tries') is not null then
    for rec in
      select lt.user_id,
             count(*) filter (where lt.at > now() - interval '7 days')::int as tries_7d,
             count(*)::int as tries_all,
             max(lt.at) as latest_at
        from public.kr8_link_tries lt
        join public.kr8_members m on m.user_id = lt.user_id
       where not public.kr8_is_test_member(lt.user_id)
         and not public.kr8_is_team(lt.user_id)
       group by lt.user_id
      having count(*) filter (where lt.at > now() - interval '7 days') >= 3
          or count(*) >= 5
    loop
      n_links := n_links + 1;
      insert into public.kr8_protect_flags (user_id, flag_key, severity, summary, detail, last_at)
      values (
        rec.user_id, 'link_tries',
        case when rec.tries_7d >= 6 then 'red' else 'amber' end,
        format('%s blocked web-link attempt(s) in 7d (%s total)', rec.tries_7d, rec.tries_all),
        jsonb_build_object('tries_7d', rec.tries_7d, 'tries_total', rec.tries_all, 'latest_at', rec.latest_at),
        rec.latest_at
      )
      on conflict (user_id, flag_key) do update
         set severity = excluded.severity, summary = excluded.summary, detail = excluded.detail, last_at = excluded.last_at,
             dismissed_at = case when kr8_protect_flags.dismissed_at is not null and excluded.last_at > kr8_protect_flags.dismissed_at then null else kr8_protect_flags.dismissed_at end;
    end loop;
  end if;

  -- 2. Money / scam / LINE-ID hunting phrases in chat
  if to_regclass('public.kr8_messages') is not null then
    for rec in
      with hits as (
        select msg.sender as user_id, public.kr8_chat_scam_reason(msg.body) as reason, msg.created_at
          from public.kr8_messages msg
          join public.kr8_members m on m.user_id = msg.sender
         where msg.created_at > now() - interval '14 days'
           and not public.kr8_is_test_member(msg.sender)
           and not public.kr8_is_team(msg.sender)
      )
      select h.user_id, count(*)::int as hit_count,
             (array_agg(h.reason order by (case h.reason when 'money_request' then 1 when 'crypto_or_gambling' then 2 else 3 end), h.created_at desc))[1] as top_reason,
             max(h.created_at) as latest_at
        from hits h where h.reason is not null group by h.user_id
    loop
      n_scam := n_scam + 1;
      insert into public.kr8_protect_flags (user_id, flag_key, severity, summary, detail, last_at)
      values (
        rec.user_id, 'scam_chat',
        case when rec.top_reason in ('money_request', 'crypto_or_gambling') then 'red' else 'amber' end,
        format('%s (%s message%s in 14d)', replace(rec.top_reason, '_', ' '), rec.hit_count, case when rec.hit_count = 1 then '' else 's' end),
        jsonb_build_object('reason', rec.top_reason, 'hits_14d', rec.hit_count, 'latest_at', rec.latest_at),
        rec.latest_at
      )
      on conflict (user_id, flag_key) do update
         set severity = excluded.severity, summary = excluded.summary, detail = excluded.detail, last_at = excluded.last_at,
             dismissed_at = case when kr8_protect_flags.dismissed_at is not null and excluded.last_at > kr8_protect_flags.dismissed_at then null else kr8_protect_flags.dismissed_at end;
    end loop;
  end if;

  -- 3. Shared face / device / Wi-Fi signals across members
  for rec in
    with links as (
      select u.uid as user_id,
             array_agg(distinct l.reason order by l.reason) as reasons,
             count(distinct u.other_id)::int as peers,
             max(l.last_at) as latest_at
        from public.kr8_account_links l
        cross join lateral (values (l.a, l.b), (l.b, l.a)) u(uid, other_id)
        join public.kr8_members m on m.user_id = u.uid
       where l.dismissed_at is null
         and not public.kr8_is_test_member(u.uid)
         and not public.kr8_is_team(u.uid)
       group by u.uid
    )
    select * from links
  loop
    n_shared := n_shared + 1;
    insert into public.kr8_protect_flags (user_id, flag_key, severity, summary, detail, last_at)
    values (
      rec.user_id, 'shared_signals',
      case when 'face' = any(rec.reasons) or 'device' = any(rec.reasons) then 'amber' else 'grey' end,
      format('Shared %s with %s other account(s)', array_to_string(rec.reasons, ' / '), rec.peers),
      jsonb_build_object('reasons', to_jsonb(rec.reasons), 'peers', rec.peers, 'latest_at', rec.latest_at),
      coalesce(rec.latest_at, now())
    )
    on conflict (user_id, flag_key) do update
       set severity = excluded.severity, summary = excluded.summary, detail = excluded.detail, last_at = excluded.last_at;
  end loop;

  -- 4a. Mutual pair Ring farming
  for rec in
    with interactions as (
      select l.user_id as giver, p.author as receiver, l.created_at
        from public.kr8_post_likes l join public.kr8_posts p on p.id = l.post_id
       where p.kind = 'reel' and (not p.hidden or (p.member_deleted_at is not null and not coalesce(p.hidden_before_delete, true))) and l.user_id <> p.author
      union all
      select s.user_id as giver, p.author as receiver, s.created_at
        from public.kr8_post_saves s join public.kr8_posts p on p.id = s.post_id
       where p.kind = 'reel' and (not p.hidden or (p.member_deleted_at is not null and not coalesce(p.hidden_before_delete, true))) and s.user_id <> p.author
    ),
    totals as (select giver, count(*)::int as total_given from interactions group by giver having count(*) >= 3),
    pairs as (select i.giver, i.receiver, count(*)::int as pair_given, max(i.created_at) as latest_at from interactions i group by i.giver, i.receiver)
    select p1.giver as user_id, p1.receiver as partner_id, om.member_no as partner_no, p1.pair_given, t1.total_given, p2.pair_given as partner_back, greatest(p1.latest_at, p2.latest_at) as latest_at
      from pairs p1
      join totals t1 on t1.giver = p1.giver
      join pairs p2 on p2.giver = p1.receiver and p2.receiver = p1.giver
      join public.kr8_members m on m.user_id = p1.giver
      join public.kr8_members om on om.user_id = p1.receiver
     where p1.pair_given >= 3 and p2.pair_given >= 2
       and (p1.pair_given::numeric / greatest(t1.total_given, 1)) >= 0.80
       and not public.kr8_is_test_member(p1.giver) and not public.kr8_is_team(p1.giver)
  loop
    n_farm := n_farm + 1;
    insert into public.kr8_protect_flags (user_id, flag_key, severity, summary, detail, last_at)
    values (
      rec.user_id, 'ring_farming', 'amber',
      format('%s/%s Reel likes+saves went to #%s (%s back)', rec.pair_given, rec.total_given, coalesce(rec.partner_no::text, '?'), rec.partner_back),
      jsonb_build_object('partner_id', rec.partner_id, 'partner_no', rec.partner_no, 'given_to_partner', rec.pair_given, 'total_given', rec.total_given, 'received_from_partner', rec.partner_back),
      rec.latest_at
    )
    on conflict (user_id, flag_key) do update
       set severity = excluded.severity, summary = excluded.summary, detail = excluded.detail, last_at = excluded.last_at,
           dismissed_at = case when kr8_protect_flags.dismissed_at is not null and excluded.last_at > kr8_protect_flags.dismissed_at then null else kr8_protect_flags.dismissed_at end;
  end loop;

  -- 4b. T-398 [A-13 + B-13]: Anonymous share-open Ring farming (`>= 20` anon opens with `< 2` verified likes/saves)
  --     and same-`ref_code` cohort inbreeding (`>= 75%` of `>= 5` Reel interactions from same recruiter link)
  if to_regclass('public.kr8_share_opens') is not null then
    for rec in
      select p.author as user_id,
             count(*) filter (where o.opener is null)::int as anon_opens,
             max(o.created_at) as latest_at,
             (select count(*)::int from public.kr8_post_likes lk join public.kr8_members lm on lm.user_id = lk.user_id
               where lk.post_id = p.id and lk.user_id <> p.author and coalesce(lm.verified, false)) as ver_likes
        from public.kr8_posts p
        join public.kr8_share_opens o on o.post_id = p.id and o.ok and o.created_at >= w0
       where p.kind = 'reel' and (not coalesce(p.hidden, false) or (p.member_deleted_at is not null and not coalesce(p.hidden_before_delete, true)))
         and not public.kr8_is_test_member(p.author) and not public.kr8_is_team(p.author)
       group by p.id, p.author
      having count(*) filter (where o.opener is null) >= 20
    loop
      if rec.ver_likes < 2 then
        n_farm := n_farm + 1;
        insert into public.kr8_protect_flags (user_id, flag_key, severity, summary, detail, last_at)
        values (
          rec.user_id, 'ring_farming', 'amber',
          format('%s anonymous share-link opens with %s verified likes this week', rec.anon_opens, rec.ver_likes),
          jsonb_build_object('mode', 'share_open_spike', 'anon_opens', rec.anon_opens, 'verified_likes', rec.ver_likes),
          rec.latest_at
        )
        on conflict (user_id, flag_key) do update
           set severity = excluded.severity, summary = excluded.summary, detail = excluded.detail, last_at = excluded.last_at,
               dismissed_at = case when kr8_protect_flags.dismissed_at is not null and excluded.last_at > kr8_protect_flags.dismissed_at then null else kr8_protect_flags.dismissed_at end;
      end if;
    end loop;
  end if;

  for rec in
    with rx as (
      select p.author, l.user_id as giver, l.created_at
        from public.kr8_post_likes l join public.kr8_posts p on p.id = l.post_id
       where p.kind = 'reel' and (not coalesce(p.hidden, false) or (p.member_deleted_at is not null and not coalesce(p.hidden_before_delete, true))) and l.user_id <> p.author and l.created_at >= w0
      union all
      select p.author, s.user_id as giver, s.created_at
        from public.kr8_post_saves s join public.kr8_posts p on p.id = s.post_id
       where p.kind = 'reel' and (not coalesce(p.hidden, false) or (p.member_deleted_at is not null and not coalesce(p.hidden_before_delete, true))) and s.user_id <> p.author and s.created_at >= w0
    )
    select rx.author as user_id,
           count(*)::int as total_in,
           count(*) filter (where lower(coalesce(gm.ref_code, '')) = lower(coalesce(am.ref_code, '')) and coalesce(am.ref_code, '') <> '')::int as same_ref_in,
           max(rx.created_at) as latest_at,
           am.ref_code
      from rx
      join public.kr8_members am on am.user_id = rx.author
      join public.kr8_members gm on gm.user_id = rx.giver
     where not public.kr8_is_test_member(rx.author) and not public.kr8_is_team(rx.author)
     group by rx.author, am.ref_code
    having count(*) >= 5
       and (count(*) filter (where lower(coalesce(gm.ref_code, '')) = lower(coalesce(am.ref_code, '')) and coalesce(am.ref_code, '') <> '')::numeric / count(*)) >= 0.75
  loop
    n_farm := n_farm + 1;
    insert into public.kr8_protect_flags (user_id, flag_key, severity, summary, detail, last_at)
    values (
      rec.user_id, 'ring_farming', 'amber',
      format('%s/%s inbound Reel likes+saves came from same invite cohort (%s)', rec.same_ref_in, rec.total_in, coalesce(rec.ref_code, '?')),
      jsonb_build_object('mode', 'cohort_inbreeding', 'ref_code', rec.ref_code, 'same_ref_in', rec.same_ref_in, 'total_in', rec.total_in),
      rec.latest_at
    )
    on conflict (user_id, flag_key) do update
       set severity = excluded.severity, summary = excluded.summary, detail = excluded.detail, last_at = excluded.last_at,
           dismissed_at = case when kr8_protect_flags.dismissed_at is not null and excluded.last_at > kr8_protect_flags.dismissed_at then null else kr8_protect_flags.dismissed_at end;
  end loop;

  -- 5. T-398 [C-3.2 + A-16]: Anti-brigading `>= 3` reports auto-hide (require >=3 credible reporters & protect Sunday Top-10 near close)
  for rec in
    select p.id as post_id, p.author, p.kind, p.status, p.hidden, p.review_note, m.member_no,
           count(distinct r.reporter)::int as reporters,
           count(distinct r.reporter) filter (where coalesce(rm.verified, false) or rm.created_at < now() - interval '24 hours')::int as credible_reporters,
           exists (select 1 from public.kr8_week_board(w0, false) b where b.member_id = p.author and b.rk <= 10) as is_top10
      from public.kr8_reports r
      join public.kr8_posts p on p.id = r.post_id
      left join public.kr8_members m on m.user_id = p.author
      left join public.kr8_members rm on rm.user_id = r.reporter
     where r.post_id is not null and r.handled_at is null
       and not coalesce(rm.ghost, false)
     group by p.id, p.author, p.kind, p.status, p.hidden, p.review_note, m.member_no
    having count(distinct r.reporter) >= 3
  loop
    open_rep_posts := open_rep_posts + 1;

    if not coalesce(rec.hidden, false) and rec.credible_reporters >= 3 and not (near_week_close and rec.is_top10) then
      gate := public.kr8_robot_can_act('protect');
      if gate = 'on' then
        update public.kr8_posts set hidden = true where id = rec.post_id and not coalesce(hidden, false);
        if found then
          n_hidden := n_hidden + 1;
          perform public.kr8_robot_record(
            'protect', 'auto_hide_reported_post', 'post:' || left(rec.post_id::text, 8),
            jsonb_build_object('post_id', rec.post_id, 'author_no', rec.member_no, 'reporters', rec.reporters, 'credible_reporters', rec.credible_reporters,
                               'note', format('Auto-hid %s by #%s after %s credible reports (founder decides final action)', rec.kind, coalesce(rec.member_no::text, '?'), rec.credible_reporters)),
            jsonb_build_object('kind', 'unhide_post', 'post_id', rec.post_id, 'prev_hidden', false, 'prev_status', rec.status, 'prev_note', rec.review_note),
            false
          );
        end if;
      elsif gate = 'dry_run' then
        -- T-398 [A-16]: align dedupe to IST `d0` matching `kr8_robot_can_act`
        if not exists (
          select 1 from public.kr8_robot_log l
           where l.robot = 'protect' and l.action = 'would_hide_reported_post'
             and l.detail ->> 'post_id' = rec.post_id::text and l.at >= d0
        ) then
          n_hidden := n_hidden + 1;
          perform public.kr8_robot_record(
            'protect', 'would_hide_reported_post', 'post:' || left(rec.post_id::text, 8),
            jsonb_build_object('post_id', rec.post_id, 'author_no', rec.member_no, 'reporters', rec.reporters,
                               'note', format('Would auto-hide %s by #%s (%s credible reports)', rec.kind, coalesce(rec.member_no::text, '?'), rec.credible_reporters)),
            null, true
          );
        end if;
      end if;
    elsif coalesce(rec.hidden, false) and not exists (
      select 1 from public.kr8_robot_log l
       where l.robot = 'protect' and l.action = 'auto_hide_reported_post' and l.detail ->> 'post_id' = rec.post_id::text
    ) and rmode = 'on' then
      perform public.kr8_robot_record(
        'protect', 'auto_hide_reported_post', 'post:' || left(rec.post_id::text, 8),
        jsonb_build_object('post_id', rec.post_id, 'author_no', rec.member_no, 'reporters', rec.reporters,
                           'note', format('Post by #%s hidden at %s reports — awaiting founder review', coalesce(rec.member_no::text, '?'), rec.reporters)),
        jsonb_build_object('kind', 'unhide_post', 'post_id', rec.post_id, 'prev_hidden', false, 'prev_status', rec.status, 'prev_note', rec.review_note),
        false
      );
    end if;
  end loop;

  -- 6. Reconcile founder alerts in Alert Centre
  select count(*)::int into active_scam from public.kr8_protect_flags where flag_key = 'scam_chat' and dismissed_at is null
    and not public.kr8_is_test_member(user_id) and not public.kr8_is_team(user_id);   -- 0179
  select count(*)::int into active_farm from public.kr8_protect_flags where flag_key = 'ring_farming' and dismissed_at is null
    and not public.kr8_is_test_member(user_id) and not public.kr8_is_team(user_id);   -- 0179

  if active_scam > 0 then
    perform public.kr8_alert_raise('protect:scam_chat', 'protect', 'amber',
      active_scam || ' member(s) flagged for money / scam / LINE-hunting chat',
      'Robots never auto-ban. Check flagged account(s) in Autopilot or People and decide.',
      '#autopilot', jsonb_build_object('flagged_members', active_scam));
  else
    perform public.kr8_alert_clear('protect:scam_chat');
  end if;

  if active_farm > 0 then
    perform public.kr8_alert_raise('protect:ring_farming', 'protect', 'amber',
      active_farm || ' member(s) flagged for Ring-farming or share-link spikes',
      'Tap to see who and why. Prizes still pay automatically; the claim robot refuses an account whose fake-engagement check is red.',
      '#autopilot', jsonb_build_object('flagged_members', active_farm));
  else
    perform public.kr8_alert_clear('protect:ring_farming');
  end if;

  if open_rep_posts > 0 then
    perform public.kr8_alert_raise('protect:reported_posts', 'protect', 'amber',
      open_rep_posts || ' post(s) reached 3+ reports · your decision needed',
      'Check reported post(s) in Needs you to restore or keep hidden.',
      '#inbox', jsonb_build_object('posts', open_rep_posts));
  else
    perform public.kr8_alert_clear('protect:reported_posts');
  end if;

  update public.kr8_robot
     set last_run = now(), last_ok = true,
         last_note = format('%s · scam %s · links %s · farm %s · 3+ rep %s', upper(rmode), active_scam, n_links, active_farm, open_rep_posts)
   where name = 'protect';

  insert into public.kr8_heartbeat (job, every_sec, last_beat, last_ok, detail)
  values ('kr8_protect', 900, now(), true, jsonb_build_object('mode', rmode, 'scam_chat', active_scam, 'ring_farming', active_farm, 'reported_posts', open_rep_posts))
  on conflict (job) do update set every_sec = excluded.every_sec, last_beat = excluded.last_beat, last_ok = excluded.last_ok, detail = excluded.detail;

  return jsonb_build_object(
    'at', now(), 'mode', rmode, 'link_tries_flagged', n_links, 'scam_chat_flagged', active_scam,
    'shared_signals_flagged', n_shared, 'ring_farming_flagged', active_farm,
    'reported_posts_3plus', open_rep_posts, 'posts_hidden_now', n_hidden
  );
end $function$;

CREATE OR REPLACE FUNCTION public.kr8_create_reel(p_video_path text, p_poster_path text, p_duration_ms integer, p_width integer, p_height integer, p_area text, p_body text DEFAULT NULL::text, p_here boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare uid uuid := auth.uid(); n int; v_size bigint; v_mime text; v_status text; pid uuid; approved_n int; hidden_n int;
begin
  if uid is null then raise exception 'KR8_SIGN_IN'; end if;
  if not exists (select 1 from public.kr8_members where user_id = uid) then raise exception 'KR8_NO_CARD'; end if;
  if p_area is null or not public.kr8_area_ok(p_area) then raise exception 'KR8_BAD_AREA'; end if;   -- area pin is required
  if coalesce(btrim(p_body), '') <> '' and not public.kr8_text_ok(p_body, 280) then raise exception 'KR8_BAD_TEXT'; end if;
  if p_duration_ms is null or p_duration_ms not between 4500 and 61000 then raise exception 'KR8_REEL_LENGTH'; end if;
  if p_width is null or p_height is null or p_height <= p_width then raise exception 'KR8_REEL_VERTICAL'; end if;
  if p_video_path is null or split_part(p_video_path, '/', 1) <> uid::text
     or p_video_path !~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.(mp4|webm|mov)$' then raise exception 'KR8_REEL_FILE'; end if;
  if p_poster_path is null or split_part(p_poster_path, '/', 1) <> uid::text
     or p_poster_path !~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.jpg$' then raise exception 'KR8_REEL_FILE'; end if;
  if to_regclass('storage.objects') is not null then
    execute $q$select (metadata->>'size')::bigint, metadata->>'mimetype' from storage.objects
               where bucket_id = 'kr8-reels' and name = $1$q$ into v_size, v_mime using p_video_path;
    if v_mime is null or v_mime !~ '^video/' or coalesce(v_size, 0) > 52428800 then raise exception 'KR8_REEL_FILE'; end if;
    execute $q$select metadata->>'mimetype' from storage.objects where bucket_id = 'kr8-reels' and name = $1$q$ into v_mime using p_poster_path;
    if v_mime is distinct from 'image/jpeg' then raise exception 'KR8_REEL_FILE'; end if;
  end if;
  if exists (select 1 from public.kr8_posts where video_path = p_video_path) then raise exception 'KR8_REEL_FILE'; end if;
  select count(*) into n from public.kr8_posts where author = uid and kind = 'reel' and created_at > now() - interval '1 day';
  if n >= 10 then raise exception 'KR8_SLOW_DOWN'; end if;

  -- trusted creators (3+ approved Reels, none hidden) go straight to the feed; everyone else waits for review
  select count(*) filter (where status = 'approved' and (not hidden or (member_deleted_at is not null and not coalesce(hidden_before_delete, true)))), count(*) filter (where status = 'hidden' or (hidden and (member_deleted_at is null or coalesce(hidden_before_delete, true))))
    into approved_n, hidden_n from public.kr8_posts where author = uid and kind = 'reel';
  v_status := case when approved_n >= 3 and hidden_n = 0 then 'approved' else 'pending' end;

  insert into public.kr8_posts (author, kind, area, body, video_path, poster_path, duration_ms, width, height, status, here_until)
  values (uid, 'reel', p_area, coalesce(btrim(p_body), ''), p_video_path, p_poster_path, p_duration_ms, p_width, p_height, v_status,
          case when p_here then now() + interval '2 hours' end)
  returning id into pid;
  return jsonb_build_object('id', pid, 'status', v_status);
end $function$;

CREATE OR REPLACE FUNCTION public.kr8_member_reels(p_user uuid, p_limit integer DEFAULT 60)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare uid uuid := auth.uid(); w0 timestamptz := public.kr8_week_start(now()); t boolean; r jsonb;
begin
  if p_user is null or not exists (select 1 from public.kr8_members where user_id = p_user) then raise exception 'KR8_NO_PERSON'; end if;
  if uid is not null and uid <> p_user and public.kr8_is_blocked(uid, p_user) then raise exception 'KR8_NO_PERSON'; end if;
  t := public.kr8_is_test_member(p_user);
  with sc as (select x.post_id, x.score from public.kr8_reel_scores('2020-01-01'::timestamptz, w0 + interval '7 days', w0 + interval '7 days', t, p_user) x),
  rows as (
    select p.id, p.poster_path, p.video_path, p.body, p.created_at,
           case when p.hidden or p.status = 'hidden' then 'hidden' else p.status end as status,
           case when (p.hidden or p.status = 'hidden') and uid = p_user then p.review_note end as note,
           p.likes_count, p.saves_count,
           p.created_at >= w0 as this_week, coalesce(sc.score, 0) as rings,
           (select jsonb_build_object('id', pl.id, 'name_en', pl.name_en, 'name_th', pl.name_th)
              from public.kr8_post_places pp join public.kr8_places pl on pl.id = pp.place_id where pp.post_id = p.id order by pp.position limit 1) as place,
           uid is not null and exists (select 1 from public.kr8_post_likes l where l.post_id = p.id and l.user_id = uid) as liked,
           uid is not null and exists (select 1 from public.kr8_post_saves s where s.post_id = p.id and s.user_id = uid) as saved
    from public.kr8_posts p left join sc on sc.post_id = p.id
    where p.author = p_user and p.kind = 'reel' and p.video_path is not null and p.member_deleted_at is null
      and ((p.status = 'approved' and not p.hidden)
           or (uid = p_user and p.status = 'pending' and not p.hidden)
           or (uid = p_user and (p.hidden or p.status = 'hidden') and p.reviewed_at is not null))
    order by p.created_at desc
    limit least(greatest(coalesce(p_limit, 60), 1), 120))
  select jsonb_build_object(
    'user_id', p_user, 'mine', coalesce(uid = p_user, false),
    'best', (select id from rows where this_week and status = 'approved' order by rings desc, created_at asc limit 1),
    'reels', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'poster_path', poster_path, 'video_path', video_path, 'body', body, 'created_at', created_at,
                 'status', status, 'note', note, 'likes', likes_count, 'saves', saves_count, 'this_week', this_week, 'rings', rings, 'place', place,
                 'liked', liked, 'saved', saved) order by created_at desc) from rows), '[]'::jsonb))
  into r;
  return r;
end $function$;

CREATE OR REPLACE FUNCTION public.kr8_post_is_visible(p_post uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select exists (select 1 from public.kr8_posts p where p.id = p_post and p.member_deleted_at is null
                 and ((p.status = 'approved' and not p.hidden) or p.author = auth.uid()))
$function$;

CREATE OR REPLACE FUNCTION public.kr8_admin_reels(p_status text DEFAULT 'pending'::text, p_limit integer DEFAULT 100)
 RETURNS TABLE(id uuid, author_id uuid, author_name text, ref_code text, area text, body text, created_at timestamp with time zone, video_path text, poster_path text, duration_ms integer, width integer, height integer, status text, author_approved integer, reviewed_at timestamp with time zone)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  if not public.kr8_is_admin() then raise exception 'KR8_ADMIN_ONLY'; end if;
  return query
    select p.id, p.author,
           case when m.verified then m.first_name else m.first_name || '  ⚠ NO FACE CHECK' end,
           m.ref_code, p.area, p.body, p.created_at, p.video_path, p.poster_path, p.duration_ms,
           p.width, p.height, case when p.member_deleted_at is not null then 'deleted by member' when p.hidden then 'hidden' else p.status end,
           (select count(*)::int from public.kr8_posts q where q.author = p.author and q.kind = 'reel' and q.status = 'approved' and not q.hidden),
           p.reviewed_at
    from public.kr8_posts p join public.kr8_members m on m.user_id = p.author
    where p.kind = 'reel' and (p_status is null or (case when p.member_deleted_at is not null then 'deleted by member' when p.hidden then 'hidden' else p.status end) = p_status)
    order by case when p_status = 'pending' then p.created_at end asc, p.created_at desc
    limit least(greatest(coalesce(p_limit, 100), 1), 300);
end $function$;

CREATE OR REPLACE FUNCTION public.kr8_admin_v2_member(p_user uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare m public.kr8_members; w0 timestamptz := public.kr8_week_start(now()); r jsonb;
begin
  if not public.kr8_is_admin() then raise exception 'KR8_ADMIN_ONLY'; end if;
  select * into m from public.kr8_members where user_id = p_user;
  select jsonb_build_object(
    'user_id', p_user, 'kind', public.kr8_admin_v2_kind(p_user),
    'trust', public.kr8_trust(p_user),
    'card', case when m.user_id is null then null else jsonb_build_object('no', m.member_no, 'name', m.first_name, 'photo', nullif(m.photo, ''), 'who', m.who,
            'area', m.area, 'bio', m.bio, 'langs', to_jsonb(m.langs), 'interests', to_jsonb(m.interests), 'gender', m.gender, 'show_gender', m.show_gender,
            'ig', m.ig_handle, 'tt', m.tiktok_handle, 'verified', m.verified, 'photo_check', m.photo_check, 'ref', m.ref_code, 'src', m.src_code,
            'joined_at', m.created_at, 'last_active_at', m.last_active_at, 'age_ok_at', m.age_ok_at, 'ghost', m.ghost) end,
    'email_hint', (select left(split_part(u.email, '@', 1), 2) || '…@' || split_part(u.email, '@', 2) from auth.users u where u.id = p_user),
    'signed_up_at', (select u.created_at from auth.users u where u.id = p_user),
    'last_sign_in_at', (select u.last_sign_in_at from auth.users u where u.id = p_user),
    'line', exists (select 1 from public.kr8_line_links k where k.user_id = p_user),
    'consents', jsonb_build_object('terms_version', m.terms_version, 'terms_at', m.terms_accepted_at, 'promo_ok', m.promo_ok, 'promo_at', m.promo_ok_at,
            'web_reels', m.web_reels, 'web_reels_at', m.web_reels_at,
            'log', coalesce((select jsonb_agg(jsonb_build_object('at', t.at, 'version', t.terms_version, 'kind', t.kind, 'promo', t.promo, 'source', t.source) order by t.at desc)
                    from public.kr8_terms_log t where t.user_id = p_user), '[]'::jsonb)),
    'reels', coalesce((select jsonb_agg(jsonb_build_object('id', x.id, 'status', x.status, 'hidden', x.hidden, 'deleted_at', x.member_deleted_at, 'board_off', x.board_off, 'board_off_reason', x.board_off_reason,
            'likes', x.likes_count, 'saves', x.saves_count, 'shares', x.shares_count, 'views', x.views_count, 'at', x.created_at, 'poster_path', x.poster_path,
            'reviewed_at', x.reviewed_at, 'note', x.review_note) order by x.created_at desc)
            from public.kr8_posts x where x.author = p_user and x.kind = 'reel'), '[]'::jsonb),
    'deleted_photos', coalesce((select jsonb_agg(jsonb_build_object('id', x.id, 'at', x.created_at, 'deleted_at', x.member_deleted_at, 'photo', x.photo) order by x.member_deleted_at desc)
            from public.kr8_posts x where x.author = p_user and x.kind = 'photo' and x.member_deleted_at is not null), '[]'::jsonb),
    'rings_week', (select jsonb_build_object('likes', sum(s.l_local + s.l_trav), 'saves', sum(s.s_local + s.s_trav), 'opens', sum(s.opens), 'score', sum(s.score))
            from public.kr8_reel_scores(w0, w0 + interval '7 days', now(), false, p_user) s),
    'board', (select jsonb_build_object('rank', b.rk, 'rings', b.rings) from public.kr8_week_board(w0, false) b where b.member_id = p_user),
    'rings_ledger', coalesce((select jsonb_agg(jsonb_build_object('at', l.created_at, 'delta', l.delta, 'reason', l.reason) order by l.created_at desc)
            from (select * from public.kr8_rings_ledger where member_id = p_user order by created_at desc limit 40) l), '[]'::jsonb),
    'results', coalesce((select jsonb_agg(jsonb_build_object('week', w.week, 'rank', w.rank, 'rings', w.rings) order by w.week desc)
            from public.kr8_week_results w where w.member_id = p_user and not w.is_test), '[]'::jsonb),
    'claims', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'brand', c.brand, 'amount', c.amount_thb, 'status', c.status, 'held', c.held,
            'used', c.used_at is not null, 'created_at', c.created_at, 'assigned_at', c.assigned_at, 'hold_reason', h.reason, 'decided', h.decided,
            'decided_at', h.decided_at, 'decide_note', h.decide_note) order by c.created_at desc)
            from public.kr8_reward_claims c left join public.kr8_claim_holds h on h.claim_id = c.id where c.member_id = p_user), '[]'::jsonb),
    'referrals', coalesce((select jsonb_agg(jsonb_build_object('user_id', r2.user_id, 'no', r2.member_no, 'name', r2.first_name, 'joined_at', r2.created_at) order by r2.created_at desc)
            from public.kr8_members r2 where m.member_no is not null and lower(coalesce(r2.ref_code, '')) ~ ('^k0*' || m.member_no || '$')), '[]'::jsonb),
    'links', coalesce((select jsonb_agg(jsonb_build_object('user_id', o.uid, 'no', om.member_no, 'name', om.first_name, 'reason', l.reason, 'dist', (l.detail ->> 'dist')::real,
            'detail', l.detail, 'at', l.first_at, 'dismissed', l.dismissed_at is not null) order by l.first_at)
            from public.kr8_account_links l cross join lateral (select case when l.a = p_user then l.b else l.a end as uid) o
            left join public.kr8_members om on om.user_id = o.uid where p_user in (l.a, l.b)), '[]'::jsonb),
    'checks', coalesce((select jsonb_agg(jsonb_build_object('id', v.id, 'status', v.status, 'auto', v.live_check ->> 'auto', 'reason', v.reject_reason,
            'at', v.created_at, 'reviewed_at', v.reviewed_at, 'by_admin', v.reviewed_by is not null) order by v.created_at desc)
            from public.kr8_verifications v where v.user_id = p_user), '[]'::jsonb),
    'admin_log', coalesce((select jsonb_agg(jsonb_build_object('at', g.at, 'action', g.action) order by g.at desc) from public.kr8_admin_actions_log g
            where g.detail::text ilike '%' || p_user::text || '%' or (m.member_no is not null and g.detail::text ~ ('#' || m.member_no || '([^0-9]|$)'))), '[]'::jsonb)
  ) into r;
  return r;
end $function$;
