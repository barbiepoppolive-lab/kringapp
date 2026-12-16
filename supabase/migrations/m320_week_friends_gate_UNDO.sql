-- m320 UNDO: weekly prizes need the Rings gate only again; the rules feed loses rv5.min_friends. Prizes already created stay.
begin;
create or replace function pg_temp.m320u_patch(p_sig text, p_old text, p_new text) returns void language plpgsql as $p$
declare d text := pg_get_functiondef(p_sig::regprocedure);
begin if position(p_old in d) > 0 then execute replace(d, p_old, p_new); end if; end $p$;
select pg_temp.m320u_patch('kr8_close_week(date,boolean)',
  $p$
        and public.kr8_week_qualifies(r.rings, public.kr8_week_friends(r.member_id, w0), flr, w0)   -- m320: + 4 friends joined$p$, '');
select pg_temp.m320u_patch('kr8_rv_rules()', $p$, 'min_friends', public.kr8_rcfg('rv_week_min_friends', 4)),$p$, $p$),$p$);
select pg_temp.m320u_patch('kr8_gate_me()', $p$,
                            'friends_week', public.kr8_week_friends(uid, public.kr8_week_start(now())), 'min_friends', public.kr8_rcfg('rv_week_min_friends', 4));   -- m320$p$, $p$);$p$);
drop function if exists public.kr8_week_qualifies(integer, integer, integer, timestamptz);
drop function if exists public.kr8_week_friends(uuid, timestamptz);
delete from public.kr8_rings_config where key = 'rv_week_min_friends';
commit;
