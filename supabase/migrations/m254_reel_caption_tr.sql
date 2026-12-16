-- m254 (29 Nov 2026, founder: "the app is not getting auto translated"):
-- Reel / photo captions (kind 'r', ref = post id) and Reel comments (kind 'c', ref = comment id) are kept in kr8_ask_tr too,
-- translated once by kr8-ask-translate (the 10-minute kr8_ask_tr_sweep fills the backlog). Only the allowed kinds change.
alter table public.kr8_ask_tr drop constraint kr8_ask_tr_kind_check;
alter table public.kr8_ask_tr add constraint kr8_ask_tr_kind_check check (kind = any (array['q','qd','a','b','o','r','c']));
