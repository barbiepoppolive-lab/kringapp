-- UNDO m481: the two lists as they were on 25 Dec 2026 (read from the live database)
CREATE OR REPLACE FUNCTION public.kr8_ask_public_list()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'updated', s.updated, 'tr', s.tr) order by s.updated desc), '[]'::jsonb)
  from (
    select p.id, (select max(x.created_at) from public.kr8_ask_pub_answers(p.id) x) as updated,
           (select coalesce(jsonb_agg(t.target), '[]'::jsonb) from public.kr8_ask_tr t where t.kind = 'q' and t.ref = p.id and nullif(btrim(t.text), '') is not null) as tr
    from public.kr8_posts p
    where p.kind = 'ask' and public.kr8_ask_q_ok(null, p.id) and public.kr8_ask_pub_author_ok(p.author) and coalesce(p.ask_public, true) and btrim(coalesce(p.body, '')) <> ''
    order by p.created_at desc limit 5000
  ) s where s.updated is not null
$function$

;

CREATE OR REPLACE FUNCTION public.kr8_ask_public_list2()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select coalesce(jsonb_agg(s.j order by s.created desc), '[]'::jsonb) from (
    select p.created_at as created, jsonb_build_object('id', p.id, 'q', p.body, 'area', coalesce(nullif(p.area, ''), 'Bangkok'), 'at', p.created_at,
        'updated', (select max(x.created_at) from public.kr8_ask_pub_answers(p.id) x),
        'n', (select count(*)::int from public.kr8_ask_pub_answers(p.id)),
        'top', (select jsonb_build_object('body', t.body, 'tr', (select coalesce(jsonb_object_agg(tt.target, tt.text), '{}'::jsonb) from public.kr8_ask_tr tt
                                                      where tt.kind = 'a' and tt.ref = t.id and nullif(btrim(tt.text), '') is not null))
                  from (select x.* from public.kr8_ask_pub_answers(p.id) x
                        order by (select count(*) from public.kr8_ask_votes v where v.target_kind = 'a' and v.target_id = x.id and v.value = 1 and v.user_id <> x.author) desc,
                                 x.created_at desc limit 1) t),
        'tr', (select coalesce(jsonb_object_agg(t.target, t.text), '{}'::jsonb) from public.kr8_ask_tr t
               where t.kind = 'q' and t.ref = p.id and nullif(btrim(t.text), '') is not null)) as j
    from public.kr8_posts p
    where p.kind = 'ask' and public.kr8_ask_q_ok(null, p.id) and public.kr8_ask_pub_author_ok(p.author) and coalesce(p.ask_public, true) and btrim(coalesce(p.body, '')) <> ''
    order by p.created_at desc limit 300
  ) s where (s.j ->> 'n')::int > 0
$function$
;

drop function if exists public.kr8_ask_pub_authors();
notify pgrst, 'reload schema';
