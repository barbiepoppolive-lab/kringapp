-- Undo m478. No existing function was changed, so there is no old text to restore. The column stays (dropping it would
-- lose which rows their authors deleted); deleted rows stay hidden.
drop trigger if exists kr8_stay_deleted on public.kr8_ask_answers;
drop trigger if exists kr8_stay_deleted on public.kr8_posts;
drop function if exists public.kr8_stay_deleted_trg();
drop function if exists public.kr8_delete_my_words(text, uuid);
notify pgrst, 'reload schema';
