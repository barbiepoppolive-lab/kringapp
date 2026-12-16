-- UNDO m342: drop the RPC (the app treats a missing RPC as "counts only") and restore the 4 help KB rows from the backup.
drop function if exists public.kr8_gate_friends_me();
update public.ob_kb k set value_text = b.value_text, updated_at = now() from public.ob_kb_bak_10dec b where k.key = b.key and k.lang = b.lang;
