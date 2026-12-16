drop function if exists public.kr8_admin_visitors(text), public.kr8_admin_member_faces(uuid), public.kr8_admin_member_chats(uuid), public.kr8_admin_chat_thread(uuid, uuid);
-- the log table is kept on purpose (it is an audit trail)
