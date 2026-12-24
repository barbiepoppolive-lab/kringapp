-- back to the pictures and the 30 Dec wording before m484
update public.kr8_task_votes v set a_img = n.a, b_img = n.b from (values
  (date '2026-12-25', 'tot-mall-night.jpg', 'tot-1222-a.jpg'),
  (date '2026-12-26', 'tot-1223-a.jpg', 'tot-1223-b.jpg'),
  (date '2026-12-27', 'tot-1224-a.jpg', 'tot-1224-b.jpg'),
  (date '2026-12-28', 'tot-1213-a.jpg', 'tot-1213-b.jpg'),
  (date '2026-12-29', 'tot-countdown-river.jpg', 'tot-rooftop-bar.jpg'),
  (date '2026-12-30', 'tot-1220-a.jpg', 'tot-1220-b.jpg'),
  (date '2026-12-31', 'tot-1215-a.jpg', 'tot-1215-b.jpg'),
  (date '2027-01-01', 'tot-1214-a.jpg', 'tot-1214-b.jpg'),
  (date '2027-01-02', 'tot-1216-a.jpg', 'tot-1216-b.jpg'),
  (date '2027-01-03', 'tot-1217-a.jpg', 'tot-1217-b.jpg'),
  (date '2027-01-04', 'tot-1218-a.jpg', 'tot-1218-b.jpg'),
  (date '2027-01-05', 'tot-1219-a.jpg', 'tot-1219-b.jpg'),
  (date '2027-01-06', 'tot-1221-a.jpg', 'tot-1221-b.jpg'),
  (date '2027-01-07', 'tot-1222-a.jpg', 'tot-1222-b.jpg'),
  (date '2027-01-08', 'tot-1212-a.jpg', 'tot-1212-b.jpg')) n(day, a, b) where v.day = n.day;
update public.kr8_task_votes set q_en = 'Friday night: board games at a café, or a late movie at the mall?', q_th = 'คืนวันศุกร์: บอร์ดเกมที่คาเฟ่ หรือ ดูหนังรอบดึกที่ห้าง?' where day = '2026-12-30';
