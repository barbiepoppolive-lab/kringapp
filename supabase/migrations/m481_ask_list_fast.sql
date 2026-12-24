-- m481 (25 Dec 2026): the two public Ask BKK lists (website list page, question pages, sitemap) answer in a fraction of the time.
-- Same rows, same fields, same order as before (questions posted at the very same moment now keep a fixed order): only HOW it is worked out changed. Before, every rule ran once per answer and three
-- times over (2.3 s, cut off at 3 s when many visitors or robots came at once: 129 failures in one minute on 25 Dec 00:49 IST).
-- Now each author is checked once and the answers are read once.
-- UNDO: m481_ask_list_fast_UNDO.sql

-- authors of visible questions and answers who may be shown on the public site (the same two rules as kr8_ask_q_ok / kr8_ask_a_ok
-- with no viewer, and kr8_ask_pub_author_ok)
create or replace function public.kr8_ask_pub_authors()
 returns table (author uuid) language sql stable security definer set search_path to 'public', 'pg_temp'
as $function$
  -- "materialized": the author rules run once per person, not once per answer
  with x as materialized (
    select p.author from public.kr8_posts p where p.kind = 'ask' and not coalesce(p.hidden, false) and p.author is not null
    union
    select a.author from public.kr8_ask_answers a where not a.hidden and a.parent_id is null and a.author is not null
  )
  select x.author from x where public.kr8_ask_pub_author_ok(x.author) and not public.kr8_test_hidden(null, x.author)
$function$;
revoke all on function public.kr8_ask_pub_authors() from public, anon, authenticated;

create or replace function public.kr8_ask_public_list()
 returns jsonb language sql stable security definer set search_path to 'public', 'pg_temp'
as $function$
  with au as materialized (select author from public.kr8_ask_pub_authors()),
  q as materialized (
    select p.id, p.created_at from public.kr8_posts p join au on au.author = p.author
    where p.kind = 'ask' and not coalesce(p.hidden, false) and coalesce(p.status::text, 'approved') not in ('hidden', 'rejected', 'pending')
      and coalesce(p.ask_public, true) and btrim(coalesce(p.body, '')) <> ''
    order by p.created_at desc limit 5000),
  a as materialized (
    select a.post_id, max(a.created_at) as updated from public.kr8_ask_answers a join au on au.author = a.author
    where a.parent_id is null and not a.hidden and btrim(coalesce(a.body, '')) <> '' and a.post_id in (select id from q) group by a.post_id)
  select coalesce(jsonb_agg(jsonb_build_object('id', q.id, 'updated', a.updated,
      'tr', (select coalesce(jsonb_agg(t.target), '[]'::jsonb) from public.kr8_ask_tr t where t.kind = 'q' and t.ref = q.id and nullif(btrim(t.text), '') is not null)
    ) order by a.updated desc, q.id), '[]'::jsonb)
  from q join a on a.post_id = q.id
$function$;

create or replace function public.kr8_ask_public_list2()
 returns jsonb language sql stable security definer set search_path to 'public', 'pg_temp'
as $function$
  with au as materialized (select author from public.kr8_ask_pub_authors()),
  q as materialized (
    select p.id, p.body, p.area, p.created_at from public.kr8_posts p join au on au.author = p.author
    where p.kind = 'ask' and not coalesce(p.hidden, false) and coalesce(p.status::text, 'approved') not in ('hidden', 'rejected', 'pending')
      and coalesce(p.ask_public, true) and btrim(coalesce(p.body, '')) <> ''
    order by p.created_at desc limit 300),
  a as materialized (
    select a.id, a.post_id, a.author, a.body, a.created_at from public.kr8_ask_answers a join au on au.author = a.author
    where a.parent_id is null and not a.hidden and btrim(coalesce(a.body, '')) <> '' and a.post_id in (select id from q)),
  v as materialized (
    select a.id, count(*) as n from a join public.kr8_ask_votes v on v.target_kind = 'a' and v.target_id = a.id and v.value = 1 and v.user_id <> a.author group by a.id),
  s as (select a.post_id, max(a.created_at) as updated, count(*)::int as n from a group by a.post_id),
  t as (select distinct on (a.post_id) a.post_id, a.id, a.body from a left join v on v.id = a.id order by a.post_id, coalesce(v.n, 0) desc, a.created_at desc)
  select coalesce(jsonb_agg(jsonb_build_object('id', q.id, 'q', q.body, 'area', coalesce(nullif(q.area, ''), 'Bangkok'), 'at', q.created_at,
      'updated', s.updated, 'n', s.n,
      'top', jsonb_build_object('body', t.body, 'tr', (select coalesce(jsonb_object_agg(tt.target, tt.text), '{}'::jsonb) from public.kr8_ask_tr tt
                                                        where tt.kind = 'a' and tt.ref = t.id and nullif(btrim(tt.text), '') is not null)),
      'tr', (select coalesce(jsonb_object_agg(x.target, x.text), '{}'::jsonb) from public.kr8_ask_tr x
              where x.kind = 'q' and x.ref = q.id and nullif(btrim(x.text), '') is not null)
    ) order by q.created_at desc, q.id), '[]'::jsonb)
  from q join s on s.post_id = q.id join t on t.post_id = q.id
$function$;

notify pgrst, 'reload schema';
