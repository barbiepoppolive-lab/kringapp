-- UNDO m285: Reel replies + the hello receiver guard. Chats already opened from a Reel stay as normal chats (their first message is
-- the sticker emoji + the line); only the Reel link, the sticker code and the setting are dropped.
begin;
drop trigger if exists kr8_hello_receiver_threads on public.kr8_threads;
drop function if exists public.kr8_hello_receiver_trg();
drop function if exists public.kr8_reel_hello(uuid, text, text);
drop function if exists public.kr8_reel_reply_info(uuid);
drop function if exists public.kr8_reel_replies();
drop function if exists public.kr8_reel_replies_on();
drop function if exists public.kr8_set_reel_replies(boolean);
drop function if exists public.kr8_reel_sticker_emoji(text);
alter table public.kr8_threads drop constraint if exists kr8_threads_reel_sticker_chk;
alter table public.kr8_threads drop column if exists reel_sticker;
alter table public.kr8_threads drop column if exists reel_post;
alter table public.kr8_members drop column if exists reel_replies_off;
commit;
