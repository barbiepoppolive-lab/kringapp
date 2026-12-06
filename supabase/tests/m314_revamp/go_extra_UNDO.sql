-- go_extra UNDO: the visitor heart Ring off again (hearts from visitors stay race points only). Nothing else changes.
update public.kr8_rings_config set value = 0 where key = 'rv_visitor_heart';
