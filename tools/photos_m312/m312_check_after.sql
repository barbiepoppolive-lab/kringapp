-- m312 AFTER CHECK (run after the upload): payload of the main RPCs as test member Bee and as a visitor. Read-only: ends in an
-- exception, so nothing is kept. Run: python3 sqlrun.py m312_check_after.sql check_out.json && python3 dry_report.py check_out.json check.json
do $chk$
declare res jsonb := '{"before":{},"switch_off":{},"after":{}}'::jsonb; txt text; t0 timestamptz; ms float8;
  v_ids text; v_auth text; v_ans text; v_reels text;
begin
  v_ids := quote_literal((select array_agg(user_id)::text from (select user_id from public.kr8_members where verified and photo like 'data:%' order by user_id limit 20) x)) || '::uuid[]';
  v_auth := 'null::uuid'; v_ans := 'null::uuid[]'; v_reels := 'null::uuid[]';
  res := res || jsonb_build_object('data_members', (select count(*) from public.kr8_members where photo like 'data:image/%'),
    'stored_members', (select count(*) from public.kr8_members m where exists (select 1 from public.kr8_photo_store s where s.kind = 'member' and s.ref_id = m.user_id and s.src_md5 = md5(m.photo))),
    'stored_posts', (select count(*) from public.kr8_posts p where exists (select 1 from public.kr8_photo_store s where s.kind = 'post' and s.ref_id = p.id and s.src_md5 = md5(p.photo))),
    'switch', (select value from public.kr8_settings where key = 'photo_urls'));
  begin execute 'set local role authenticated'; perform set_config('request.jwt.claims', '{"sub":"8934fa9b-229e-4070-aa1a-06c0e63aee76","role":"authenticated"}', true);
    t0 := clock_timestamp(); execute 'select ' || replace(replace(replace(replace('(select json_agg(t)::text from public.kr8_people_find2(p_limit=>60) t)', '@IDS', v_ids), '@AUTH', v_auth), '@ANS', v_ans), '@REELS', v_reels) into txt; ms := extract(epoch from clock_timestamp() - t0) * 1000;
    execute 'reset role';
    res := jsonb_set(res, array['after', '00 bee people_find2 60'], jsonb_build_object('bytes', length(coalesce(txt, '')), 'md5', md5(coalesce(txt, '')),
      'data', (length(coalesce(txt, '')) - length(replace(coalesce(txt, ''), 'data:image/', ''))) / 11,
      'urls', (length(coalesce(txt, '')) - length(replace(coalesce(txt, ''), '/object/public/kr8-avatars/', ''))) / 28, 'ms', round(ms::numeric, 1)));
  exception when others then execute 'reset role'; res := jsonb_set(res, array['after', '00 bee people_find2 60'], jsonb_build_object('error', sqlerrm));
  end;
  begin execute 'set local role authenticated'; perform set_config('request.jwt.claims', '{"sub":"8934fa9b-229e-4070-aa1a-06c0e63aee76","role":"authenticated"}', true);
    t0 := clock_timestamp(); execute 'select ' || replace(replace(replace(replace('(select json_agg(t)::text from public.kr8_people(60) t)', '@IDS', v_ids), '@AUTH', v_auth), '@ANS', v_ans), '@REELS', v_reels) into txt; ms := extract(epoch from clock_timestamp() - t0) * 1000;
    execute 'reset role';
    res := jsonb_set(res, array['after', '01 bee people 60'], jsonb_build_object('bytes', length(coalesce(txt, '')), 'md5', md5(coalesce(txt, '')),
      'data', (length(coalesce(txt, '')) - length(replace(coalesce(txt, ''), 'data:image/', ''))) / 11,
      'urls', (length(coalesce(txt, '')) - length(replace(coalesce(txt, ''), '/object/public/kr8-avatars/', ''))) / 28, 'ms', round(ms::numeric, 1)));
  exception when others then execute 'reset role'; res := jsonb_set(res, array['after', '01 bee people 60'], jsonb_build_object('error', sqlerrm));
  end;
  begin execute 'set local role authenticated'; perform set_config('request.jwt.claims', '{"sub":"8934fa9b-229e-4070-aa1a-06c0e63aee76","role":"authenticated"}', true);
    t0 := clock_timestamp(); execute 'select ' || replace(replace(replace(replace('(select json_agg(t)::text from public.kr8_people_peek(p_limit=>60) t)', '@IDS', v_ids), '@AUTH', v_auth), '@ANS', v_ans), '@REELS', v_reels) into txt; ms := extract(epoch from clock_timestamp() - t0) * 1000;
    execute 'reset role';
    res := jsonb_set(res, array['after', '02 bee people_peek 60 (member)'], jsonb_build_object('bytes', length(coalesce(txt, '')), 'md5', md5(coalesce(txt, '')),
      'data', (length(coalesce(txt, '')) - length(replace(coalesce(txt, ''), 'data:image/', ''))) / 11,
      'urls', (length(coalesce(txt, '')) - length(replace(coalesce(txt, ''), '/object/public/kr8-avatars/', ''))) / 28, 'ms', round(ms::numeric, 1)));
  exception when others then execute 'reset role'; res := jsonb_set(res, array['after', '02 bee people_peek 60 (member)'], jsonb_build_object('error', sqlerrm));
  end;
  begin execute 'set local role authenticated'; perform set_config('request.jwt.claims', '{"sub":"8934fa9b-229e-4070-aa1a-06c0e63aee76","role":"authenticated"}', true);
    t0 := clock_timestamp(); execute 'select ' || replace(replace(replace(replace('(select json_agg(t)::text from public.kr8_feed_ranked(null,60,0,''abcd1234'') t)', '@IDS', v_ids), '@AUTH', v_auth), '@ANS', v_ans), '@REELS', v_reels) into txt; ms := extract(epoch from clock_timestamp() - t0) * 1000;
    execute 'reset role';
    res := jsonb_set(res, array['after', '03 bee feed_ranked 60'], jsonb_build_object('bytes', length(coalesce(txt, '')), 'md5', md5(coalesce(txt, '')),
      'data', (length(coalesce(txt, '')) - length(replace(coalesce(txt, ''), 'data:image/', ''))) / 11,
      'urls', (length(coalesce(txt, '')) - length(replace(coalesce(txt, ''), '/object/public/kr8-avatars/', ''))) / 28, 'ms', round(ms::numeric, 1)));
  exception when others then execute 'reset role'; res := jsonb_set(res, array['after', '03 bee feed_ranked 60'], jsonb_build_object('error', sqlerrm));
  end;
  begin execute 'set local role authenticated'; perform set_config('request.jwt.claims', '{"sub":"8934fa9b-229e-4070-aa1a-06c0e63aee76","role":"authenticated"}', true);
    t0 := clock_timestamp(); execute 'select ' || replace(replace(replace(replace('(select json_agg(t)::text from public.kr8_feed(null,60) t)', '@IDS', v_ids), '@AUTH', v_auth), '@ANS', v_ans), '@REELS', v_reels) into txt; ms := extract(epoch from clock_timestamp() - t0) * 1000;
    execute 'reset role';
    res := jsonb_set(res, array['after', '04 bee feed 60'], jsonb_build_object('bytes', length(coalesce(txt, '')), 'md5', md5(coalesce(txt, '')),
      'data', (length(coalesce(txt, '')) - length(replace(coalesce(txt, ''), 'data:image/', ''))) / 11,
      'urls', (length(coalesce(txt, '')) - length(replace(coalesce(txt, ''), '/object/public/kr8-avatars/', ''))) / 28, 'ms', round(ms::numeric, 1)));
  exception when others then execute 'reset role'; res := jsonb_set(res, array['after', '04 bee feed 60'], jsonb_build_object('error', sqlerrm));
  end;
  begin execute 'set local role authenticated'; perform set_config('request.jwt.claims', '{"sub":"8934fa9b-229e-4070-aa1a-06c0e63aee76","role":"authenticated"}', true);
    t0 := clock_timestamp(); execute 'select ' || replace(replace(replace(replace('(select json_agg(t)::text from public.kr8_inbox() t)', '@IDS', v_ids), '@AUTH', v_auth), '@ANS', v_ans), '@REELS', v_reels) into txt; ms := extract(epoch from clock_timestamp() - t0) * 1000;
    execute 'reset role';
    res := jsonb_set(res, array['after', '05 bee inbox'], jsonb_build_object('bytes', length(coalesce(txt, '')), 'md5', md5(coalesce(txt, '')),
      'data', (length(coalesce(txt, '')) - length(replace(coalesce(txt, ''), 'data:image/', ''))) / 11,
      'urls', (length(coalesce(txt, '')) - length(replace(coalesce(txt, ''), '/object/public/kr8-avatars/', ''))) / 28, 'ms', round(ms::numeric, 1)));
  exception when others then execute 'reset role'; res := jsonb_set(res, array['after', '05 bee inbox'], jsonb_build_object('error', sqlerrm));
  end;
  begin execute 'set local role authenticated'; perform set_config('request.jwt.claims', '{"sub":"8934fa9b-229e-4070-aa1a-06c0e63aee76","role":"authenticated"}', true);
    t0 := clock_timestamp(); execute 'select ' || replace(replace(replace(replace('(select json_agg(t)::text from public.kr8_recent_claims(20) t)', '@IDS', v_ids), '@AUTH', v_auth), '@ANS', v_ans), '@REELS', v_reels) into txt; ms := extract(epoch from clock_timestamp() - t0) * 1000;
    execute 'reset role';
    res := jsonb_set(res, array['after', '06 bee recent_claims 20'], jsonb_build_object('bytes', length(coalesce(txt, '')), 'md5', md5(coalesce(txt, '')),
      'data', (length(coalesce(txt, '')) - length(replace(coalesce(txt, ''), 'data:image/', ''))) / 11,
      'urls', (length(coalesce(txt, '')) - length(replace(coalesce(txt, ''), '/object/public/kr8-avatars/', ''))) / 28, 'ms', round(ms::numeric, 1)));
  exception when others then execute 'reset role'; res := jsonb_set(res, array['after', '06 bee recent_claims 20'], jsonb_build_object('error', sqlerrm));
  end;
  begin execute 'set local role authenticated'; perform set_config('request.jwt.claims', '{"sub":"8934fa9b-229e-4070-aa1a-06c0e63aee76","role":"authenticated"}', true);
    t0 := clock_timestamp(); execute 'select ' || replace(replace(replace(replace('(select json_agg(t)::text from public.kr8_top10(''week'',null) t)', '@IDS', v_ids), '@AUTH', v_auth), '@ANS', v_ans), '@REELS', v_reels) into txt; ms := extract(epoch from clock_timestamp() - t0) * 1000;
    execute 'reset role';
    res := jsonb_set(res, array['after', '07 bee top10 week'], jsonb_build_object('bytes', length(coalesce(txt, '')), 'md5', md5(coalesce(txt, '')),
      'data', (length(coalesce(txt, '')) - length(replace(coalesce(txt, ''), 'data:image/', ''))) / 11,
      'urls', (length(coalesce(txt, '')) - length(replace(coalesce(txt, ''), '/object/public/kr8-avatars/', ''))) / 28, 'ms', round(ms::numeric, 1)));
  exception when others then execute 'reset role'; res := jsonb_set(res, array['after', '07 bee top10 week'], jsonb_build_object('error', sqlerrm));
  end;
  begin execute 'set local role authenticated'; perform set_config('request.jwt.claims', '{"sub":"8934fa9b-229e-4070-aa1a-06c0e63aee76","role":"authenticated"}', true);
    t0 := clock_timestamp(); execute 'select ' || replace(replace(replace(replace('public.kr8_meet_faces(1)::text', '@IDS', v_ids), '@AUTH', v_auth), '@ANS', v_ans), '@REELS', v_reels) into txt; ms := extract(epoch from clock_timestamp() - t0) * 1000;
    execute 'reset role';
    res := jsonb_set(res, array['after', '08 bee meet_faces'], jsonb_build_object('bytes', length(coalesce(txt, '')), 'md5', md5(coalesce(txt, '')),
      'data', (length(coalesce(txt, '')) - length(replace(coalesce(txt, ''), 'data:image/', ''))) / 11,
      'urls', (length(coalesce(txt, '')) - length(replace(coalesce(txt, ''), '/object/public/kr8-avatars/', ''))) / 28, 'ms', round(ms::numeric, 1)));
  exception when others then execute 'reset role'; res := jsonb_set(res, array['after', '08 bee meet_faces'], jsonb_build_object('error', sqlerrm));
  end;
  begin execute 'set local role authenticated'; perform set_config('request.jwt.claims', '{"sub":"8934fa9b-229e-4070-aa1a-06c0e63aee76","role":"authenticated"}', true);
    t0 := clock_timestamp(); execute 'select ' || replace(replace(replace(replace('public.kr8_host_of_week(1,null)::text', '@IDS', v_ids), '@AUTH', v_auth), '@ANS', v_ans), '@REELS', v_reels) into txt; ms := extract(epoch from clock_timestamp() - t0) * 1000;
    execute 'reset role';
    res := jsonb_set(res, array['after', '09 bee host_of_week'], jsonb_build_object('bytes', length(coalesce(txt, '')), 'md5', md5(coalesce(txt, '')),
      'data', (length(coalesce(txt, '')) - length(replace(coalesce(txt, ''), 'data:image/', ''))) / 11,
      'urls', (length(coalesce(txt, '')) - length(replace(coalesce(txt, ''), '/object/public/kr8-avatars/', ''))) / 28, 'ms', round(ms::numeric, 1)));
  exception when others then execute 'reset role'; res := jsonb_set(res, array['after', '09 bee host_of_week'], jsonb_build_object('error', sqlerrm));
  end;
  begin execute 'set local role authenticated'; perform set_config('request.jwt.claims', '{"sub":"8934fa9b-229e-4070-aa1a-06c0e63aee76","role":"authenticated"}', true);
    t0 := clock_timestamp(); execute 'select ' || replace(replace(replace(replace('public.kr8_profile(''67b9aad4-6677-4d78-85a2-f6f53d53fbe2'')::text', '@IDS', v_ids), '@AUTH', v_auth), '@ANS', v_ans), '@REELS', v_reels) into txt; ms := extract(epoch from clock_timestamp() - t0) * 1000;
    execute 'reset role';
    res := jsonb_set(res, array['after', '10 bee profile Fah'], jsonb_build_object('bytes', length(coalesce(txt, '')), 'md5', md5(coalesce(txt, '')),
      'data', (length(coalesce(txt, '')) - length(replace(coalesce(txt, ''), 'data:image/', ''))) / 11,
      'urls', (length(coalesce(txt, '')) - length(replace(coalesce(txt, ''), '/object/public/kr8-avatars/', ''))) / 28, 'ms', round(ms::numeric, 1)));
  exception when others then execute 'reset role'; res := jsonb_set(res, array['after', '10 bee profile Fah'], jsonb_build_object('error', sqlerrm));
  end;
  begin execute 'set local role authenticated'; perform set_config('request.jwt.claims', '{"sub":"8934fa9b-229e-4070-aa1a-06c0e63aee76","role":"authenticated"}', true);
    t0 := clock_timestamp(); execute 'select ' || replace(replace(replace(replace('public.kr8_profile(null)::text', '@IDS', v_ids), '@AUTH', v_auth), '@ANS', v_ans), '@REELS', v_reels) into txt; ms := extract(epoch from clock_timestamp() - t0) * 1000;
    execute 'reset role';
    res := jsonb_set(res, array['after', '11 bee profile own (Bee)'], jsonb_build_object('bytes', length(coalesce(txt, '')), 'md5', md5(coalesce(txt, '')),
      'data', (length(coalesce(txt, '')) - length(replace(coalesce(txt, ''), 'data:image/', ''))) / 11,
      'urls', (length(coalesce(txt, '')) - length(replace(coalesce(txt, ''), '/object/public/kr8-avatars/', ''))) / 28, 'ms', round(ms::numeric, 1)));
  exception when others then execute 'reset role'; res := jsonb_set(res, array['after', '11 bee profile own (Bee)'], jsonb_build_object('error', sqlerrm));
  end;
  begin execute 'set local role authenticated'; perform set_config('request.jwt.claims', '{"sub":"8934fa9b-229e-4070-aa1a-06c0e63aee76","role":"authenticated"}', true);
    t0 := clock_timestamp(); execute 'select ' || replace(replace(replace(replace('public.kr8_board_photos(@IDS)::text', '@IDS', v_ids), '@AUTH', v_auth), '@ANS', v_ans), '@REELS', v_reels) into txt; ms := extract(epoch from clock_timestamp() - t0) * 1000;
    execute 'reset role';
    res := jsonb_set(res, array['after', '12 bee board_photos 20'], jsonb_build_object('bytes', length(coalesce(txt, '')), 'md5', md5(coalesce(txt, '')),
      'data', (length(coalesce(txt, '')) - length(replace(coalesce(txt, ''), 'data:image/', ''))) / 11,
      'urls', (length(coalesce(txt, '')) - length(replace(coalesce(txt, ''), '/object/public/kr8-avatars/', ''))) / 28, 'ms', round(ms::numeric, 1)));
  exception when others then execute 'reset role'; res := jsonb_set(res, array['after', '12 bee board_photos 20'], jsonb_build_object('error', sqlerrm));
  end;
  begin execute 'set local role anon'; perform set_config('request.jwt.claims', '{"role":"anon"}', true);
    t0 := clock_timestamp(); execute 'select ' || replace(replace(replace(replace('(select json_agg(t)::text from public.kr8_people_peek(p_limit=>60) t)', '@IDS', v_ids), '@AUTH', v_auth), '@ANS', v_ans), '@REELS', v_reels) into txt; ms := extract(epoch from clock_timestamp() - t0) * 1000;
    execute 'reset role';
    res := jsonb_set(res, array['after', '13 anon people_peek 60'], jsonb_build_object('bytes', length(coalesce(txt, '')), 'md5', md5(coalesce(txt, '')),
      'data', (length(coalesce(txt, '')) - length(replace(coalesce(txt, ''), 'data:image/', ''))) / 11,
      'urls', (length(coalesce(txt, '')) - length(replace(coalesce(txt, ''), '/object/public/kr8-avatars/', ''))) / 28, 'ms', round(ms::numeric, 1)));
  exception when others then execute 'reset role'; res := jsonb_set(res, array['after', '13 anon people_peek 60'], jsonb_build_object('error', sqlerrm));
  end;
  begin execute 'set local role anon'; perform set_config('request.jwt.claims', '{"role":"anon"}', true);
    t0 := clock_timestamp(); execute 'select ' || replace(replace(replace(replace('public.kr8_meet_faces(1)::text', '@IDS', v_ids), '@AUTH', v_auth), '@ANS', v_ans), '@REELS', v_reels) into txt; ms := extract(epoch from clock_timestamp() - t0) * 1000;
    execute 'reset role';
    res := jsonb_set(res, array['after', '14 anon meet_faces'], jsonb_build_object('bytes', length(coalesce(txt, '')), 'md5', md5(coalesce(txt, '')),
      'data', (length(coalesce(txt, '')) - length(replace(coalesce(txt, ''), 'data:image/', ''))) / 11,
      'urls', (length(coalesce(txt, '')) - length(replace(coalesce(txt, ''), '/object/public/kr8-avatars/', ''))) / 28, 'ms', round(ms::numeric, 1)));
  exception when others then execute 'reset role'; res := jsonb_set(res, array['after', '14 anon meet_faces'], jsonb_build_object('error', sqlerrm));
  end;
  begin execute 'set local role anon'; perform set_config('request.jwt.claims', '{"role":"anon"}', true);
    t0 := clock_timestamp(); execute 'select ' || replace(replace(replace(replace('public.kr8_board_peek()::text', '@IDS', v_ids), '@AUTH', v_auth), '@ANS', v_ans), '@REELS', v_reels) into txt; ms := extract(epoch from clock_timestamp() - t0) * 1000;
    execute 'reset role';
    res := jsonb_set(res, array['after', '15 anon board_peek'], jsonb_build_object('bytes', length(coalesce(txt, '')), 'md5', md5(coalesce(txt, '')),
      'data', (length(coalesce(txt, '')) - length(replace(coalesce(txt, ''), 'data:image/', ''))) / 11,
      'urls', (length(coalesce(txt, '')) - length(replace(coalesce(txt, ''), '/object/public/kr8-avatars/', ''))) / 28, 'ms', round(ms::numeric, 1)));
  exception when others then execute 'reset role'; res := jsonb_set(res, array['after', '15 anon board_peek'], jsonb_build_object('error', sqlerrm));
  end;
  begin execute 'set local role anon'; perform set_config('request.jwt.claims', '{"role":"anon"}', true);
    t0 := clock_timestamp(); execute 'select ' || replace(replace(replace(replace('public.kr8_tot_reveal()::text', '@IDS', v_ids), '@AUTH', v_auth), '@ANS', v_ans), '@REELS', v_reels) into txt; ms := extract(epoch from clock_timestamp() - t0) * 1000;
    execute 'reset role';
    res := jsonb_set(res, array['after', '16 anon tot_reveal'], jsonb_build_object('bytes', length(coalesce(txt, '')), 'md5', md5(coalesce(txt, '')),
      'data', (length(coalesce(txt, '')) - length(replace(coalesce(txt, ''), 'data:image/', ''))) / 11,
      'urls', (length(coalesce(txt, '')) - length(replace(coalesce(txt, ''), '/object/public/kr8-avatars/', ''))) / 28, 'ms', round(ms::numeric, 1)));
  exception when others then execute 'reset role'; res := jsonb_set(res, array['after', '16 anon tot_reveal'], jsonb_build_object('error', sqlerrm));
  end;
  begin execute 'set local role anon'; perform set_config('request.jwt.claims', '{"role":"anon"}', true);
    t0 := clock_timestamp(); execute 'select ' || replace(replace(replace(replace('public.kr8_ref_card(''k00076'')::text', '@IDS', v_ids), '@AUTH', v_auth), '@ANS', v_ans), '@REELS', v_reels) into txt; ms := extract(epoch from clock_timestamp() - t0) * 1000;
    execute 'reset role';
    res := jsonb_set(res, array['after', '17 anon ref_card k00076'], jsonb_build_object('bytes', length(coalesce(txt, '')), 'md5', md5(coalesce(txt, '')),
      'data', (length(coalesce(txt, '')) - length(replace(coalesce(txt, ''), 'data:image/', ''))) / 11,
      'urls', (length(coalesce(txt, '')) - length(replace(coalesce(txt, ''), '/object/public/kr8-avatars/', ''))) / 28, 'ms', round(ms::numeric, 1)));
  exception when others then execute 'reset role'; res := jsonb_set(res, array['after', '17 anon ref_card k00076'], jsonb_build_object('error', sqlerrm));
  end;
  begin execute 'set local role anon'; perform set_config('request.jwt.claims', '{"role":"anon"}', true);
    t0 := clock_timestamp(); execute 'select ' || replace(replace(replace(replace('public.kr8_host_of_week(1,null)::text', '@IDS', v_ids), '@AUTH', v_auth), '@ANS', v_ans), '@REELS', v_reels) into txt; ms := extract(epoch from clock_timestamp() - t0) * 1000;
    execute 'reset role';
    res := jsonb_set(res, array['after', '18 anon host_of_week'], jsonb_build_object('bytes', length(coalesce(txt, '')), 'md5', md5(coalesce(txt, '')),
      'data', (length(coalesce(txt, '')) - length(replace(coalesce(txt, ''), 'data:image/', ''))) / 11,
      'urls', (length(coalesce(txt, '')) - length(replace(coalesce(txt, ''), '/object/public/kr8-avatars/', ''))) / 28, 'ms', round(ms::numeric, 1)));
  exception when others then execute 'reset role'; res := jsonb_set(res, array['after', '18 anon host_of_week'], jsonb_build_object('error', sqlerrm));
  end;
  begin execute 'set local role anon'; perform set_config('request.jwt.claims', '{"role":"anon"}', true);
    t0 := clock_timestamp(); execute 'select ' || replace(replace(replace(replace('(select json_agg(t)::text from public.kr8_feed_ranked(null,60,0,''abcd1234'') t)', '@IDS', v_ids), '@AUTH', v_auth), '@ANS', v_ans), '@REELS', v_reels) into txt; ms := extract(epoch from clock_timestamp() - t0) * 1000;
    execute 'reset role';
    res := jsonb_set(res, array['after', '19 anon feed_ranked 60'], jsonb_build_object('bytes', length(coalesce(txt, '')), 'md5', md5(coalesce(txt, '')),
      'data', (length(coalesce(txt, '')) - length(replace(coalesce(txt, ''), 'data:image/', ''))) / 11,
      'urls', (length(coalesce(txt, '')) - length(replace(coalesce(txt, ''), '/object/public/kr8-avatars/', ''))) / 28, 'ms', round(ms::numeric, 1)));
  exception when others then execute 'reset role'; res := jsonb_set(res, array['after', '19 anon feed_ranked 60'], jsonb_build_object('error', sqlerrm));
  end;
  begin execute 'set local role anon'; perform set_config('request.jwt.claims', '{"role":"anon"}', true);
    t0 := clock_timestamp(); execute 'select ' || replace(replace(replace(replace('public.kr8_profile(''67b9aad4-6677-4d78-85a2-f6f53d53fbe2'')::text', '@IDS', v_ids), '@AUTH', v_auth), '@ANS', v_ans), '@REELS', v_reels) into txt; ms := extract(epoch from clock_timestamp() - t0) * 1000;
    execute 'reset role';
    res := jsonb_set(res, array['after', '20 anon profile Fah'], jsonb_build_object('bytes', length(coalesce(txt, '')), 'md5', md5(coalesce(txt, '')),
      'data', (length(coalesce(txt, '')) - length(replace(coalesce(txt, ''), 'data:image/', ''))) / 11,
      'urls', (length(coalesce(txt, '')) - length(replace(coalesce(txt, ''), '/object/public/kr8-avatars/', ''))) / 28, 'ms', round(ms::numeric, 1)));
  exception when others then execute 'reset role'; res := jsonb_set(res, array['after', '20 anon profile Fah'], jsonb_build_object('error', sqlerrm));
  end;
  res := jsonb_set(res, '{before}', res->'after'); res := jsonb_set(res, '{switch_off}', res->'after');
  raise exception 'M312_DRY_RESULT %', res::text;
end $chk$;
