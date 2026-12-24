-- m478 (24 Dec): a member deletes their own Thread post / question and their own Ask BKK answer or reply.
-- Soft delete only: the row stays, hidden = true + member_deleted_at. Every list, count and public page already
-- leaves hidden rows out. Replies under a deleted post or answer are hidden with it (the screens have no "deleted" row).
-- Rings already earned stay. Deleted posts still count towards the day's posting limit, and the paid refs are unchanged,
-- so posting, deleting and posting again cannot earn a second payment. Reels / photos keep kr8_delete_my_post (m258).
alter table public.kr8_ask_answers add column if not exists member_deleted_at timestamptz;

create or replace function public.kr8_delete_my_words(p_kind text, p_id uuid)
returns jsonb language plpgsql security definer set search_path to 'public', 'pg_temp' as $$
declare uid uuid := auth.uid(); n int;
begin
  if uid is null then raise exception 'KR8_SIGN_IN'; end if;
  if p_kind = 'post' then
    update public.kr8_posts set hidden_before_delete = case when member_deleted_at is null then coalesce(hidden, false) else hidden_before_delete end,
           hidden = true, member_deleted_at = coalesce(member_deleted_at, now())
     where id = p_id and author = uid and kind in ('soi', 'ask');
  elsif p_kind = 'answer' then
    update public.kr8_ask_answers set hidden = true, member_deleted_at = coalesce(member_deleted_at, now())
     where id = p_id and author = uid;
  else
    raise exception 'KR8_NO_POST';
  end if;
  get diagnostics n = row_count;
  if n = 0 then raise exception 'KR8_NO_POST'; end if;
  return jsonb_build_object('id', p_id, 'deleted', true);
end $$;
revoke execute on function public.kr8_delete_my_words(text, uuid) from public, anon;
grant execute on function public.kr8_delete_my_words(text, uuid) to authenticated;

-- an admin "undo" or any later update must not bring back what its author deleted
create or replace function public.kr8_stay_deleted_trg()
returns trigger language plpgsql set search_path to 'public', 'pg_temp' as $$
begin
  if old.member_deleted_at is not null and new.member_deleted_at is not null then new.hidden := true; end if;
  return new;
end $$;
revoke execute on function public.kr8_stay_deleted_trg() from public, anon;
drop trigger if exists kr8_stay_deleted on public.kr8_ask_answers;
create trigger kr8_stay_deleted before update on public.kr8_ask_answers for each row execute function public.kr8_stay_deleted_trg();
drop trigger if exists kr8_stay_deleted on public.kr8_posts;
create trigger kr8_stay_deleted before update on public.kr8_posts for each row when (old.kind in ('soi', 'ask')) execute function public.kr8_stay_deleted_trg();
notify pgrst, 'reload schema';
