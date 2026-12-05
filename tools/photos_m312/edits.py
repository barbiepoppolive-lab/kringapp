# (function, old, new, expected occurrences). T/C/F = thumb/card/full.
def NU(a): return f"nullif({a}.photo, '')"
def P(uid, expr, size): return f"public.kr8_pic({uid}, {expr}, '{size}')"
E = [
 # People (card size; the People grid shows ~175 css px wide portraits)
 ('kr8_people', "select m.user_id, m.first_name, m.photo, m.langs", f"select m.user_id, m.first_name, {P('m.user_id','m.photo','card')}, m.langs", 1),
 ('kr8_people_find', "then null else f.photo end,", f"then null else {P('f.user_id','f.photo','card')} end,", 1),
 ('kr8_people_find2', "then null else f.photo end,", f"then null else {P('f.user_id','f.photo','card')} end,", 1),
 ('kr8_people_peek', "case when m.user_id = any(have) then null else m.photo end,", f"case when m.user_id = any(have) then null else {P('m.user_id','m.photo','card')} end,", 1),
 # Feed (author avatar + Ask answers avatars: thumb)
 ('kr8_feed', "case when auth.uid() is null then null else m.photo end,", f"case when auth.uid() is null then null else {P('m.user_id','m.photo','thumb')} end,", 1),
 ('kr8_feed', "case when auth.uid() is null then null else am.photo end)", f"case when auth.uid() is null then null else {P('am.user_id','am.photo','thumb')} end)", 1),
 ('kr8_feed_ranked', "case when auth.uid() is null then null else m.photo end,", f"case when auth.uid() is null then null else {P('m.user_id','m.photo','thumb')} end,", 1),
 ('kr8_feed_ranked', "case when auth.uid() is null then null else am.photo end)", f"case when auth.uid() is null then null else {P('am.user_id','am.photo','thumb')} end)", 1),
 ('kr8_feed_vote_cards', "else nullif(am.photo, '') end) j", f"else {P('am.user_id',NU('am'),'thumb')} end) j", 1),
 ('kr8_feed_new_faces', "'photo', nullif(m.photo, ''),", f"'photo', {P('m.user_id',NU('m'),'card')},", 2),
 # Profile (full image) and cards
 ('kr8_profile', "'photo', case when uid is null then null else m.photo end,", f"'photo', case when uid is null then null else {P('m.user_id','m.photo','card')} end,", 1),
 ('kr8_member_photos', "'photo', p.photo, 'body'", "'photo', public.kr8_post_pic(p.id, p.photo, 'full'), 'body'", 1),
 # landing / invite / reveal faces
 ('kr8_meet_faces', "select m.photo, m.gender, m.last_active_at,", f"select {P('m.user_id','m.photo','card')} as photo, m.gender, m.last_active_at,", 1),
 # tot reveal: the pool keeps the stored photo (it is read 3 times per call); only the one face shown per side is turned into a link
 ('kr8_tot_reveal', "'area', x.area, 'photo', x.photo, 'blur', x.thumb,", f"'area', x.area, 'photo', {P('x.user_id','x.photo','card')}, 'blur', x.thumb,", 1),
 ('kr8_tot_hello_target', "return jsonb_build_object('id', r.user_id, 'name', r.first, 'photo', r.photo);", f"return jsonb_build_object('id', r.user_id, 'name', r.first, 'photo', {P('r.user_id','r.photo','card')});", 1),
 ('kr8_board_peek', "from (select b.rk, b.rings, m.first_name, m.photo,", f"from (select b.rk, b.rings, m.first_name, {P('m.user_id','m.photo','thumb')} as photo,", 1),
 ('kr8_host_of_week', "select m.user_id, m.member_no, m.first_name, m.photo\n", f"select m.user_id, m.member_no, m.first_name, {P('m.user_id','m.photo','card')} as photo\n", 1),
 ('kr8_host_of_week', "select fm.first_name, fm.photo, fm.created_at from public.kr8_members fm, pick u", f"select fm.first_name, {P('fm.user_id','fm.photo','thumb')} as photo, fm.created_at from public.kr8_members fm, pick u", 1),
 ('kr8_ref_card', "then u.photo end,", f"then {P('u.user_id','u.photo','card')} end,", 1),
 ('kr8_ref_card', "select fm.first_name, fm.photo, fm.created_at from public.kr8_members fm, u", f"select fm.first_name, {P('fm.user_id','fm.photo','thumb')} as photo, fm.created_at from public.kr8_members fm, u", 1),
 ('kr8_first_hello_target', "'photo', m.photo);", f"'photo', {P('m.user_id','m.photo','card')});", 1),
 # boards (small faces: thumb). pv keys stay md5 of the stored photo, so the phone's board photo cache keeps matching.
 ('kr8_top10', "case when uid is null then null else m.photo end,", f"case when uid is null then null else {P('m.user_id','m.photo','thumb')} end,", 1),
 ('kr8_board_photos', "'photo', m.photo))", f"'photo', {P('m.user_id','m.photo','thumb')}))", 1),
 ('kr8_daily_top', "case when uid is null then null else m.photo end,", f"case when uid is null then null else {P('m.user_id','m.photo','thumb')} end,", 1),
 ('kr8_last_week_top3', "'photo', m.photo, 'rings'", f"'photo', {P('r.member_id','m.photo','thumb')}, 'rings'", 1),
 ('kr8_newcomers_board', "m.first_name, nullif(m.photo, '') photo", f"m.first_name, {P('b.member_id',NU('m'),'thumb')} photo", 1),
 ('kr8_recent_claims', "case when auth.uid() is null then null else m.photo end,", f"case when auth.uid() is null then null else {P('m.user_id','m.photo','thumb')} end,", 1),
 # small avatars elsewhere
 ('kr8_inbox', "case when t.secret and t.revealed_at is null then null else o.photo end,", f"case when t.secret and t.revealed_at is null then null else {P('o.user_id','o.photo','thumb')} end,", 1),
 ('kr8_reel_people', "'first_name', m.first_name, 'photo', m.photo)", f"'first_name', m.first_name, 'photo', {P('m.user_id','m.photo','thumb')})", 1),
 ('kr8_follow_list', "select m.user_id, m.first_name, m.photo, case", f"select m.user_id, m.first_name, {P('m.user_id','m.photo','thumb')}, case", 1),
 ('kr8_my_activity', "m.photo order by", f"{P('m.user_id','m.photo','thumb')} order by", 5),
 ('kr8_my_activity', "f.follower, m.first_name, m.photo,", f"f.follower, m.first_name, {P('m.user_id','m.photo','thumb')},", 1),
 ('kr8_my_blocks', "coalesce(m.first_name, '—'), m.photo, b.created_at", f"coalesce(m.first_name, '—'), {P('b.blocked','m.photo','thumb')}, b.created_at", 1),
 ('kr8_tag_candidates', "'photo', x.photo,", f"'photo', {P('x.user_id','x.photo','thumb')},", 1),
 ('kr8_onb_follow_suggest', "'photo', nullif(x.photo, ''),", f"'photo', {P('x.user_id',NU('x'),'card')},", 1),
 ('kr8_onb_alike', "'first_name', first_name, 'photo', photo, 'verified'", f"'first_name', first_name, 'photo', {P('user_id','photo','card')}, 'verified'", 1),
 ('kr8_task_vote_who', "then m.photo else null end,", f"then {P('m.user_id','m.photo','thumb')} else null end,", 1),
 ('kr8_treasure_picks', "then m.photo end) order by u.n)", f"then {P('m.user_id','m.photo','thumb')} end) order by u.n)", 1),
 ('kr8_bestie_state', "'photo', nullif(o.photo, '')),", f"'photo', {P('o.user_id',NU('o'),'thumb')}),", 1),
 ('kr8_twin_threads', "else t.reveal_seen_b end) then o.photo end,", f"else t.reveal_seen_b end) then {P('o.user_id','o.photo','card')} end,", 1),
]
