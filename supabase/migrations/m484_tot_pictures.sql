-- m484 (25 Dec 2026): matching pictures for This or That, 25 Dec to 8 Jan (free Adobe Stock photos of Thai / Asian people and Bangkok). Run only after the files are live.
update public.kr8_task_votes v set a_img = n.a, b_img = n.b from (values
  (date '2026-12-25', 'tp-25a.jpg', 'tp-25b.jpg'),
  (date '2026-12-26', 'tp-26a.jpg', 'tp-26b.jpg'),
  (date '2026-12-27', 'tp-27a.jpg', 'tp-27b.jpg'),
  (date '2026-12-28', 'tp-28a.jpg', 'tp-28b.jpg'),
  (date '2026-12-29', 'tp-29a.jpg', 'tp-29b.jpg'),
  (date '2026-12-30', 'tp-30a.jpg', 'tp-30b.jpg'),
  (date '2026-12-31', 'tp-31a.jpg', 'tp-31b.jpg'),
  (date '2027-01-01', 'tp-01a.jpg', 'tp-01b.jpg'),
  (date '2027-01-02', 'tp-02a.jpg', 'tp-02b.jpg'),
  (date '2027-01-03', 'tp-03a.jpg', 'tp-03b.jpg'),
  (date '2027-01-04', 'tp-04a.jpg', 'tp-04b.jpg'),
  (date '2027-01-05', 'tp-05a.jpg', 'tp-05b.jpg'),
  (date '2027-01-06', 'tp-06a.jpg', 'tp-06b.jpg'),
  (date '2027-01-07', 'tp-07a.jpg', 'tp-07b.jpg'),
  (date '2027-01-08', 'tp-08a.jpg', 'tp-08b.jpg')) n(day, a, b) where v.day = n.day;
-- 30 Dec 2026 is a Wednesday, the question said Friday night
update public.kr8_task_votes set q_en = 'A free night: board games at a café, or a late movie at the mall?', q_th = 'คืนว่างๆ: บอร์ดเกมที่คาเฟ่ หรือ ดูหนังรอบดึกที่ห้าง?' where day = '2026-12-30';
