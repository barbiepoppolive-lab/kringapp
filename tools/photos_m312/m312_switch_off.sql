-- m312 instant switch: every RPC sends the old data: URLs again (no deploy, nothing deleted). Back on: value = '1'.
update public.kr8_settings set value = '0', updated_at = now() where key = 'photo_urls' returning key, value;
