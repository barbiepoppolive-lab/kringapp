-- m337 (9 Dec): members can attach a photo in the Kring Team help chat. Private bucket, signed URLs, 5 per Bangkok day. Nothing is deleted.
alter table public.kr8_messages add column if not exists image_path text;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'kr8_messages_image_path_chk') then
    alter table public.kr8_messages add constraint kr8_messages_image_path_chk
      check (image_path is null or image_path ~ '^[0-9a-f-]{36}/[A-Za-z0-9._-]{1,100}$');
  end if;
end $$;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('kr8-help-shots', 'kr8-help-shots', false, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = false, file_size_limit = 5242880, allowed_mime_types = array['image/jpeg','image/png','image/webp'];

-- may this member upload now: has a Kring Team help thread, and fewer than 12 uploads in 24 h (the 5 a day on messages is enforced in the send RPC)
create or replace function public.kr8_help_can_upload() returns boolean
  language sql stable security definer set search_path to 'public', 'pg_temp' as $$
  select auth.uid() is not null
     and exists (select 1 from public.kr8_threads t
                  where auth.uid() in (t.user_a, t.user_b)
                    and (public.kr8_is_team(t.user_a) or public.kr8_is_team(t.user_b))
                    and not (public.kr8_is_team(t.user_a) and public.kr8_is_team(t.user_b)))
     and (select count(*) from storage.objects o
           where o.bucket_id = 'kr8-help-shots' and (storage.foldername(o.name))[1] = auth.uid()::text
             and o.created_at > now() - interval '1 day') < 12
$$;
revoke execute on function public.kr8_help_can_upload() from public, anon;
grant execute on function public.kr8_help_can_upload() to authenticated;

drop policy if exists kr8_help_shots_ins on storage.objects;
create policy kr8_help_shots_ins on storage.objects for insert to authenticated
  with check (bucket_id = 'kr8-help-shots' and (storage.foldername(name))[1] = auth.uid()::text and public.kr8_help_can_upload());
drop policy if exists kr8_help_shots_sel on storage.objects;
create policy kr8_help_shots_sel on storage.objects for select to authenticated
  using (bucket_id = 'kr8-help-shots' and ((storage.foldername(name))[1] = auth.uid()::text or public.kr8_is_admin() or public.kr8_is_team(auth.uid())));

-- send: the member's photo as a message in the Kring Team thread (text = optional caption, else a camera emoji)
create or replace function public.kr8_send_help_image(p_thread uuid, p_path text, p_body text default null) returns bigint
  language plpgsql security definer set search_path to 'public', 'pg_temp' as $$
declare uid uuid := auth.uid(); t public.kr8_threads; mid bigint; n int;
begin
  if uid is null then raise exception 'KR8_SIGN_IN'; end if;
  select * into t from public.kr8_threads where id = p_thread;
  if t.id is null or (uid is distinct from t.user_a and uid is distinct from t.user_b) then raise exception 'KR8_NO_THREAD'; end if;
  if not public.kr8_is_team_thread(t.id) then raise exception 'KR8_HELP_ONLY'; end if;
  if p_path is null or split_part(p_path, '/', 1) is distinct from uid::text or p_path !~ '^[0-9a-f-]{36}/[A-Za-z0-9._-]{1,100}$' then raise exception 'KR8_BAD_PATH'; end if;
  if not exists (select 1 from storage.objects o where o.bucket_id = 'kr8-help-shots' and o.name = p_path) then raise exception 'KR8_NO_IMAGE'; end if;
  if exists (select 1 from public.kr8_messages m where m.image_path = p_path) then raise exception 'KR8_BAD_PATH'; end if;
  select count(*) into n from public.kr8_messages m
   where m.sender = uid and m.image_path is not null and (m.created_at at time zone 'Asia/Bangkok')::date = public.kr8_bkk_day();
  if n >= 5 then raise exception 'KR8_IMG_LIMIT'; end if;
  mid := public.kr8_send_message(p_thread, coalesce(nullif(left(btrim(coalesce(p_body, '')), 480), ''), '📷'));
  update public.kr8_messages set image_path = p_path where id = mid and sender = uid;
  return mid;
end $$;
revoke execute on function public.kr8_send_help_image(uuid, text, text) from public, anon;
grant execute on function public.kr8_send_help_image(uuid, text, text) to authenticated;

-- read: image paths of my own thread (the signed URL itself is made by the client; storage RLS decides)
create or replace function public.kr8_thread_images(p_thread uuid, p_after bigint default 0) returns table(id bigint, image_path text)
  language plpgsql stable security definer set search_path to 'public', 'pg_temp' as $$
begin
  if auth.uid() is null then raise exception 'KR8_SIGN_IN'; end if;
  return query
    select m.id, m.image_path from public.kr8_messages m join public.kr8_threads t on t.id = m.thread_id
     where m.thread_id = p_thread and m.image_path is not null and m.id > coalesce(p_after, 0)
       and (auth.uid() is not distinct from t.user_a or auth.uid() is not distinct from t.user_b)
       and public.kr8_is_team_thread(t.id)
     order by m.id limit 200;
end $$;
revoke execute on function public.kr8_thread_images(uuid, bigint) from public, anon;
grant execute on function public.kr8_thread_images(uuid, bigint) to authenticated;

-- admin help thread: one more key per message ('image_path'); old body is saved in kr8_fn_backups first (run separately)
create or replace function public.kr8_admin_help_thread(p_member uuid) returns jsonb
  language plpgsql stable security definer set search_path to 'public', 'pg_temp' as $$
declare last_team bigint;
begin
  if not public.kr8_is_admin() then raise exception 'KR8_ADMIN_ONLY'; end if;
  if p_member is null then raise exception 'KR8_NO_PERSON'; end if;
  select max(x.id) into last_team
    from public.kr8_messages x join public.kr8_threads t on t.id = x.thread_id
   where p_member in (t.user_a, t.user_b) and (public.kr8_is_team(t.user_a) or public.kr8_is_team(t.user_b))
     and x.sender <> p_member;
  return jsonb_build_object(
    'member', p_member,
    'messages', coalesce((select jsonb_agg(jsonb_build_object(
        'id', h.id, 'from', case when h.sender = p_member then 'member' else 'team' end, 'body', h.body, 'at', h.created_at, 'image_path', h.image_path,
        'translation_en', ai.translation_en, 'suggested_reply', ai.suggested_reply, 'suggested_reply_en', ai.suggested_reply_en) order by h.id)
      from (select x.* from public.kr8_messages x join public.kr8_threads t on t.id = x.thread_id
             where p_member in (t.user_a, t.user_b) and (public.kr8_is_team(t.user_a) or public.kr8_is_team(t.user_b))
               and not (public.kr8_is_team(t.user_a) and public.kr8_is_team(t.user_b))
             order by x.id desc limit 300) h
      left join public.kr8_help_ai ai on ai.message_id = h.id), '[]'::jsonb),
    'unanswered', (select count(*)::int from public.kr8_messages x join public.kr8_threads t on t.id = x.thread_id
                    where p_member in (t.user_a, t.user_b) and (public.kr8_is_team(t.user_a) or public.kr8_is_team(t.user_b))
                      and x.sender = p_member and x.id > coalesce(last_team, 0)
                      and not public.kr8_is_ack(x.body)
                      and x.id > public.kr8_help_closed_upto(t.id)),
    'flags', coalesce((select jsonb_agg(jsonb_build_object('key', f.flag_key, 'severity', f.severity, 'summary', f.summary, 'at', f.last_at) order by f.last_at desc)
      from public.kr8_protect_flags f where f.user_id = p_member and f.dismissed_at is null), '[]'::jsonb));
end $$;
