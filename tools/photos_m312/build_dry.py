import json, re
m = open('/home/claude/photos_work/out/m312_photos_storage.sql').read()
md5s = json.load(open('/home/claude/photos_work/out/m312_md5.json'))
inner = m.replace('\nbegin;\n', '\n', 1)
assert inner.rstrip().endswith('commit;')
inner = inner.rstrip()[:-len('commit;')]
assert '$m312dry$' not in inner
BEE = '8934fa9b-229e-4070-aa1a-06c0e63aee76'; FAH = '67b9aad4-6677-4d78-85a2-f6f53d53fbe2'
calls = [  # (name, role, expr, deterministic)
 ('people_find2 60', 'bee', "(select json_agg(t)::text from public.kr8_people_find2(p_limit=>60) t)", True),
 ('people 60', 'bee', "(select json_agg(t)::text from public.kr8_people(60) t)", True),
 ('people_find 60', 'bee', "(select json_agg(t)::text from public.kr8_people_find(p_limit=>60) t)", True),
 ('people_peek 60 (member)', 'bee', "(select json_agg(t)::text from public.kr8_people_peek(p_limit=>60) t)", True),
 ('feed_ranked 60', 'bee', "(select json_agg(t)::text from public.kr8_feed_ranked(null,60,0,'abcd1234') t)", True),
 ('feed 60', 'bee', "(select json_agg(t)::text from public.kr8_feed(null,60) t)", True),
 ('inbox', 'bee', "(select json_agg(t)::text from public.kr8_inbox() t)", True),
 ('recent_claims 20', 'bee', "(select json_agg(t)::text from public.kr8_recent_claims(20) t)", True),
 ('feed_vote_cards 6', 'bee', "public.kr8_feed_vote_cards(6)::text", True),
 ('top10 week', 'bee', "(select json_agg(t)::text from public.kr8_top10('week',null) t)", True),
 ('meet_faces', 'bee', "public.kr8_meet_faces(1)::text", False),
 ('host_of_week', 'bee', "public.kr8_host_of_week(1,null)::text", True),
 ('profile Fah', 'bee', f"public.kr8_profile('{FAH}')::text", True),
 ('profile own (Bee)', 'bee', "public.kr8_profile(null)::text", True),
 ('member_photos (poster)', 'bee', "public.kr8_member_photos(@AUTH)::text", True),
 ('board_photos 20', 'bee', "public.kr8_board_photos(@IDS)::text", True),
 ('reel_people', 'bee', "public.kr8_reel_people(@REELS)::text", True),
 ('follow_list', 'bee', f"(select json_agg(t)::text from public.kr8_follow_list('{BEE}','followers') t)", True),
 ('my_activity 50', 'bee', "(select json_agg(t)::text from public.kr8_my_activity(50) t)", True),
 ('my_blocks', 'bee', "(select json_agg(t)::text from public.kr8_my_blocks() t)", True),
 ('tag_candidates', 'bee', "public.kr8_tag_candidates('a',10)::text", True),
 ('onb_alike', 'bee', "public.kr8_onb_alike('any',null,12)::text", True),
 ('onb_follow_suggest', 'bee', "public.kr8_onb_follow_suggest(12)::text", True),
 ('first_hello_target', 'bee', "public.kr8_first_hello_target()::text", True),
 ('task_vote_who', 'bee', "(select json_agg(t)::text from public.kr8_task_vote_who(public.kr8_bkk_day()) t)", True),
 ('treasure_picks', 'bee', "public.kr8_treasure_picks(@ANS)::text", True),
 ('bestie_state', 'bee', "public.kr8_bestie_state()::text", True),
 ('twin_threads', 'bee', "public.kr8_twin_threads()::text", True),
 ('daily_top', 'bee', "public.kr8_daily_top()::text", True),
 ('last_week_top3', 'bee', "public.kr8_last_week_top3()::text", True),
 ('newcomers_board 10', 'bee', "public.kr8_newcomers_board(10)::text", True),
 ('feed_new_faces 48', 'bee', "public.kr8_feed_new_faces(48)::text", True),
 ('tot_hello_target', 'bee', "public.kr8_tot_hello_target(repeat('0',32))::text", True),
 ('people_peek 60', 'anon', "(select json_agg(t)::text from public.kr8_people_peek(p_limit=>60) t)", True),
 ('meet_faces', 'anon', "public.kr8_meet_faces(1)::text", False),
 ('board_peek', 'anon', "public.kr8_board_peek()::text", True),
 ('tot_reveal', 'anon', "public.kr8_tot_reveal()::text", False),
 ('ref_card k00076', 'anon', "public.kr8_ref_card('k00076')::text", True),
 ('host_of_week', 'anon', "public.kr8_host_of_week(1,null)::text", True),
 ('feed_ranked 60', 'anon', "(select json_agg(t)::text from public.kr8_feed_ranked(null,60,0,'abcd1234') t)", True),
 ('profile Fah', 'anon', f"public.kr8_profile('{FAH}')::text", True),
]
def setrole(r):
    if r == 'bee':
        return f"execute 'set local role authenticated'; perform set_config('request.jwt.claims', '{{\"sub\":\"{BEE}\",\"role\":\"authenticated\"}}', true);"
    return "execute 'set local role anon'; perform set_config('request.jwt.claims', '{\"role\":\"anon\"}', true);"
def run_all(tag):
    out = []
    for i, (name, role, expr, det) in enumerate(calls):
        out.append(f"""  begin {setrole(role)}
    t0 := clock_timestamp(); execute 'select ' || replace(replace(replace(replace({lit(expr)}, '@IDS', v_ids), '@AUTH', v_auth), '@ANS', v_ans), '@REELS', v_reels) into txt; ms := extract(epoch from clock_timestamp() - t0) * 1000;
    execute 'reset role';
    res := jsonb_set(res, array['{tag}', '{i:02d} {role} {name}'], jsonb_build_object('bytes', length(coalesce(txt, '')), 'md5', md5(coalesce(txt, '')),
      'data', (length(coalesce(txt, '')) - length(replace(coalesce(txt, ''), 'data:image/', ''))) / 11,
      'urls', (length(coalesce(txt, '')) - length(replace(coalesce(txt, ''), '/object/public/kr8-avatars/', ''))) / 28, 'ms', round(ms::numeric, 1)));
  exception when others then execute 'reset role'; res := jsonb_set(res, array['{tag}', '{i:02d} {role} {name}'], jsonb_build_object('error', sqlerrm));
  end;""")
    return '\n'.join(out)
def lit(s): return "'" + s.replace("'", "''") + "'"
checks = ',\n'.join(f"('{fn}', '{v['after']}')" for fn, v in md5s.items())
dry = f"""-- m312 DRY RUN against live: everything below is inside one DO block that ends with an exception, so NOTHING is kept.
do $m312dry$
declare res jsonb := '{{"before":{{}},"switch_off":{{}},"after":{{}}}}'::jsonb; txt text; t0 timestamptz; ms float8; r record; bad text := '';
  pub text := 'https://pedxoxpammnyfnizljyj.supabase.co/storage/v1/object/public/kr8-avatars/';
  v_ids text; v_auth text; v_ans text; v_reels text;
begin
  v_ids := quote_literal((select array_agg(user_id)::text from (select user_id from public.kr8_members where verified and photo like 'data:%' order by user_id limit 20) x)) || '::uuid[]';
  v_auth := quote_literal((select p.author::text from public.kr8_posts p where p.kind = 'photo' and p.photo like 'data:%' and not p.hidden and p.status = 'approved' group by p.author order by count(*) desc limit 1)) || '::uuid';
  v_ans := quote_literal((select array_agg(id)::text from (select a.id from public.kr8_ask_answers a order by a.created_at desc limit 8) x)) || '::uuid[]';
  v_reels := quote_literal((select array_agg(post_id)::text from (select distinct post_id from public.kr8_post_people limit 60) x)) || '::uuid[]';
  res := res || jsonb_build_object('data_members', (select count(*) from public.kr8_members where photo like 'data:image/%'),
                                   'data_posts', (select count(*) from public.kr8_posts where photo like 'data:image/%'));
  -- 1. outputs BEFORE m312
{run_all('before')}
  -- 2. apply m312 (same text as the file, without begin/commit)
  execute {"$m312in$" + inner + "$m312in$"};
  -- 3. pg re-renders each changed function exactly as the UNDO guard expects
  for r in select * from (values {checks}) v(fn, h) loop
    if (select md5(pg_get_functiondef(p.oid)) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = r.fn and p.prokind = 'f') is distinct from r.h
      then bad := bad || r.fn || ' '; end if;
  end loop;
  res := res || jsonb_build_object('rerender_mismatch', bad, 'backup_rows', (select count(*) from public.kr8_photo_bak_m312),
    'bucket', (select to_jsonb(b) - 'owner' - 'owner_id' from storage.buckets b where id = 'kr8-avatars'),
    'cron', (select schedule from cron.job where jobname = 'kr8_photo_store'), 'robot_todo_now', (select count(*) from public.kr8_photo_store_todo(30)));
  -- 4. fake links for every stored data: photo (this transaction only), as the upload script would record them
  insert into public.kr8_photo_store (kind, ref_id, src_md5, full_url, card_url, thumb_url)
  select 'member', user_id, md5(photo), pub || 'm/' || md5(photo) || '.jpg', pub || 'm/' || md5(photo) || '_c.webp', pub || 'm/' || md5(photo) || '_t.webp'
    from public.kr8_members where photo like 'data:image/%';
  insert into public.kr8_photo_store (kind, ref_id, src_md5, full_url, card_url, thumb_url)
  select 'post', id, md5(photo), pub || 'p/' || md5(photo) || '.jpg', pub || 'p/' || md5(photo) || '_c.webp', pub || 'p/' || md5(photo) || '_t.webp'
    from public.kr8_posts where photo like 'data:image/%';
  -- 5. switch off: must equal BEFORE byte for byte
  update public.kr8_settings set value = '0' where key = 'photo_urls';
{run_all('switch_off')}
  -- 6. switch on: links
  update public.kr8_settings set value = '1' where key = 'photo_urls';
{run_all('after')}
  -- 7. a member saving a new photo: the old link is not used for it (md5 differs) and the robot picks it up
  update public.kr8_members set photo = (select photo from public.kr8_members where user_id = '{BEE}') || '', updated_at = now() where user_id = '{FAH}';
  res := res || jsonb_build_object('robot_todo_after_new_photo', (select jsonb_agg(jsonb_build_object('kind', kind, 'ref', ref_id)) from public.kr8_photo_store_todo(30)));
  {setrole('bee')}
  execute 'select public.kr8_profile(''{FAH}'')->>''photo''' into txt;
  execute 'reset role';
  res := res || jsonb_build_object('fah_profile_photo_after_change', left(txt, 30));
  raise exception 'M312_DRY_RESULT %', res::text;
end $m312dry$;
"""
open('/home/claude/photos_work/out/m312_dry.sql', 'w').write(dry)
print(len(dry))
