\set ON_ERROR_STOP 1
update kr8_rings_config set value = 0 where key = 'daily2_from';
insert into kr8_members (user_id, member_no, first_name, created_at, test) values
 ('00000000-0000-0000-0000-00000000000a', 1, 'A', '2026-12-01', true), ('00000000-0000-0000-0000-00000000000d', 4, 'D', '2026-12-01', true);
insert into kr8_members (user_id, member_no, first_name, created_at, ref_code, inviter, test) values
 ('00000000-0000-0000-0000-00000000000b', 2, 'B', '2026-12-11 19:30+07', 'x', '00000000-0000-0000-0000-00000000000a', true),
 ('00000000-0000-0000-0000-00000000000c', 3, 'C', '2026-12-11 20:30+07', 'x', '00000000-0000-0000-0000-00000000000a', true);
insert into kr8_rings_ledger (member_id, delta, reason, ref_id, created_at) values
 ('00000000-0000-0000-0000-00000000000a', 5, 'post', 'p1', '2026-12-11 19:00+07'),
 ('00000000-0000-0000-0000-00000000000a', 3, 'post', 'p2', '2026-12-11 21:00+07'),
 ('00000000-0000-0000-0000-00000000000d', 9, 'post', 'p3', '2026-12-11 23:00+07'),
 ('00000000-0000-0000-0000-00000000000b', 3, 'daily_set', 'day:2026-12-11', '2026-12-11 19:45+07');
insert into kr8_posts (id, kind, status, author, body, created_at) values
 ('10000000-0000-0000-0000-000000000001', 'soi', 'approved', '00000000-0000-0000-0000-00000000000d', 'before close', '2026-12-11 19:50+07'),
 ('10000000-0000-0000-0000-000000000002', 'soi', 'approved', '00000000-0000-0000-0000-00000000000a', 'after close', '2026-12-11 20:10+07');
insert into kr8_post_likes (post_id, user_id, created_at) values ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', '2026-12-11 19:55+07'),
 ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000b', '2026-12-11 20:20+07');
select 'day 19:59' t, kr8_d2_day('2026-12-14 19:59+07') union all select 'day 20:00', kr8_d2_day('2026-12-14 20:00+07') union all select 'day 23:59', kr8_d2_day('2026-12-14 23:59+07');
select 'bounds 15', d0 at time zone 'Asia/Bangkok', d1 at time zone 'Asia/Bangkok' from kr8_d2_bounds('2026-12-15');
select 'rings 11', * from kr8_d2_rings('2026-12-11', true);
select 'rings 12', * from kr8_d2_rings('2026-12-12', true);
select 'friends 11', * from kr8_d2_friends('2026-12-11', true);
select 'friends 12', * from kr8_d2_friends('2026-12-12', true);
select 'cands 11', kind, body, votes from kr8_best_post_cands('2026-12-11', true);
select 'cands 12', kind, body, votes from kr8_best_post_cands('2026-12-12', true);
select 'settle 11', kr8_daily2_settle('2026-12-11', true);
select 'results', day, seat, member_id, rings, thb, full_icon from kr8_daily2_results;
select 'best ledger', member_id, delta, reason, ref_id from kr8_rings_ledger where reason = 'best_post';
-- first race clipped to switch-on
update kr8_rings_config set value = extract(epoch from timestamptz '2026-12-14 00:15+07')::int where key = 'daily2_from';
select 'first race', d0 at time zone 'Asia/Bangkok', d1 at time zone 'Asia/Bangkok' from kr8_d2_bounds('2026-12-14');
select 'from_day', kr8_d2_from_day();
-- close hour 24 = the old midnight behaviour
update kr8_rings_config set value = 24 where key = 'daily2_close_hour'; update kr8_rings_config set value = 0 where key = 'daily2_from';
select 'h24 day 23:59', kr8_d2_day('2026-12-14 23:59+07'), 'bounds', (select d0 at time zone 'Asia/Bangkok' from kr8_d2_bounds('2026-12-16')), (select d1 at time zone 'Asia/Bangkok' from kr8_d2_bounds('2026-12-16'));
select 'h24 rings 11', * from kr8_d2_rings('2026-12-11', true);
