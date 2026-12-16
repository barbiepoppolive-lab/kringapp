-- soi_prompts_seed.sql · Soi daily prompts + luck-card fortune lines, 6–19 Dec 2026 (14 days)
-- Run any time after m314 (inert until the switch is on). Re-runnable: existing days are updated.
-- Day colours = Thai weekday colours: Sun red, Mon yellow, Tue pink, Wed green, Thu orange, Fri blue, Sat purple.
-- Every Thai line has its English beside it in the comment above the row.
insert into public.kr8_soi_prompts (day, colour, prompt_th, prompt_en, fortune_th, fortune_en) values
-- Sun 6 Dec · red
--   TH prompt: "Today, what red thing did you see on the street near home?"   EN: Show us something red on your street today.
--   TH fortune: "Today a small kindness comes back to you."                     EN: A small kindness comes back to you today.
('2026-12-06', 'red', 'วันนี้เจออะไรสีแดงบนถนนแถวบ้านบ้าง', 'Show us something red on your street today.',
 'วันนี้ความใจดีเล็ก ๆ จะย้อนกลับมาหาคุณ', 'A small kindness comes back to you today.'),
-- Mon 7 Dec · yellow
--   TH prompt: "What's yellow in your day today?"                               EN: What's yellow in your day?
--   TH fortune: "Good news arrives before noon."                                EN: Good news finds you before lunch.
('2026-12-07', 'yellow', 'วันนี้มีอะไรสีเหลืองในวันของคุณบ้าง', 'What''s yellow in your day?',
 'ข่าวดีจะมาถึงก่อนเที่ยง', 'Good news finds you before lunch.'),
-- Tue 8 Dec · pink
--   TH prompt: "On the way today, who made you smile?"                          EN: Who made you smile on the way today?
--   TH fortune: "Someone is glad you are here. Greet them first."               EN: Someone is happy you exist. Say hi first.
('2026-12-08', 'pink', 'ระหว่างทางวันนี้ ใครทำให้คุณยิ้มได้บ้าง', 'Who made you smile on the way today?',
 'มีคนดีใจที่มีคุณอยู่ ทักเขาก่อนเลย', 'Someone is happy you exist. Say hi first.'),
-- Wed 9 Dec · green
--   TH prompt: "The green corner you love most in your city."                   EN: Your favourite green corner of the city.
--   TH fortune: "Today a relaxed hour is waiting for you."                      EN: A calm hour is waiting for you today.
('2026-12-09', 'green', 'มุมสีเขียวที่คุณชอบที่สุดในเมือง', 'Your favourite green corner of the city.',
 'วันนี้มีชั่วโมงสบาย ๆ รอคุณอยู่', 'A calm hour is waiting for you today.'),
-- Thu 10 Dec · orange
--   TH prompt: "On your way today, what orange thing did you see?"              EN: Something orange you saw on your way today.
--   TH fortune: "People see your effort, even if they don't say it."            EN: Your effort is noticed, even if no one says it.
('2026-12-10', 'orange', 'ระหว่างเดินทางวันนี้เห็นอะไรสีส้มบ้าง', 'Something orange you saw on your way today.',
 'ความตั้งใจของคุณมีคนเห็นนะ แม้เขาจะไม่ได้พูด', 'Your effort is noticed, even if no one says it.'),
-- Fri 11 Dec · blue
--   TH prompt: "Sky, river or sea: show us your blue today."                    EN: Sky, river or sea: show us your blue today.
--   TH fortune: "A free evening brings a nice surprise."                        EN: A free evening brings a nice surprise.
('2026-12-11', 'blue', 'ฟ้า แม่น้ำ หรือทะเล อวดสีฟ้าของคุณวันนี้หน่อย', 'Sky, river or sea: show us your blue today.',
 'เย็นนี้ว่าง ๆ จะมีเรื่องดีมาเซอร์ไพรส์', 'A free evening brings a nice surprise.'),
-- Sat 12 Dec · purple
--   TH prompt: "What are you doing this Saturday? Show us one moment."          EN: What are you up to this Saturday? Show us one moment.
--   TH fortune: "Today, try saying yes to one small plan."                      EN: Say yes to one small plan today.
('2026-12-12', 'purple', 'เสาร์นี้ทำอะไรอยู่ อวดสักโมเมนต์หน่อย', 'What are you up to this Saturday? Show us one moment.',
 'วันนี้ลองตอบตกลงกับแผนเล็ก ๆ สักอย่าง', 'Say yes to one small plan today.'),
-- Sun 13 Dec · red
--   TH prompt: "The neighbour or shop owner you always greet."                  EN: The neighbour or shop owner you always say hi to.
--   TH fortune: "Today an old friend is thinking of you."                       EN: An old friend is thinking of you today.
('2026-12-13', 'red', 'เพื่อนบ้านหรือเจ้าของร้านที่คุณทักทายทุกครั้ง', 'The neighbour or shop owner you always say hi to.',
 'วันนี้เพื่อนเก่ากำลังคิดถึงคุณ', 'An old friend is thinking of you today.'),
-- Mon 14 Dec · yellow
--   TH prompt: "Monday morning view: where do you start the week?"              EN: Your Monday view: where are you starting the week?
--   TH fortune: "New week, new chance. You start off well."                     EN: A fresh week, a fresh chance. You start ahead.
('2026-12-14', 'yellow', 'วิวเช้าวันจันทร์ เริ่มสัปดาห์ที่ไหน', 'Your Monday view: where are you starting the week?',
 'สัปดาห์ใหม่ โอกาสใหม่ คุณออกตัวได้ดี', 'A fresh week, a fresh chance. You start ahead.'),
-- Tue 15 Dec · pink
--   TH prompt: "What did you see today that felt very Thai?"                   EN: Something you saw today that felt very Thai.
--   TH fortune: "Your laugh will give someone a good day."                      EN: Your laugh will make someone's day.
('2026-12-15', 'pink', 'วันนี้เห็นอะไรที่รู้สึกว่าไทยมาก ๆ', 'Something you saw today that felt very Thai.',
 'เสียงหัวเราะของคุณจะทำให้ใครสักคนมีวันที่ดี', 'Your laugh will make someone''s day.'),
-- Wed 16 Dec · green
--   TH prompt: "A park, a plant, or a tree you pass every day."                 EN: A park, a plant or a tree you pass every day.
--   TH fortune: "Slow down a little. Luck walks at your pace."                  EN: Slow down a little. Luck walks at your pace.
('2026-12-16', 'green', 'สวน ต้นไม้ หรือกระถางที่คุณเดินผ่านทุกวัน', 'A park, a plant or a tree you pass every day.',
 'ช้าลงอีกนิด โชคเดินตามจังหวะคุณ', 'Slow down a little. Luck walks at your pace.'),
-- Thu 17 Dec · orange
--   TH prompt: "This week, who taught you something new?"                       EN: Who taught you something new this week?
--   TH fortune: "A new idea comes in an ordinary moment."                       EN: A new idea arrives in an ordinary moment.
('2026-12-17', 'orange', 'สัปดาห์นี้ใครสอนอะไรใหม่ ๆ ให้คุณบ้าง', 'Who taught you something new this week?',
 'ไอเดียใหม่จะมาในจังหวะธรรมดา ๆ', 'A new idea arrives in an ordinary moment.'),
-- Fri 18 Dec · blue
--   TH prompt: "Friday evening light where you are."                            EN: Friday evening light where you are.
--   TH fortune: "This week ends better than it began."                          EN: The week ends better than it started.
('2026-12-18', 'blue', 'แสงเย็นวันศุกร์ตรงที่คุณอยู่', 'Friday evening light where you are.',
 'สัปดาห์นี้จบดีกว่าตอนเริ่ม', 'The week ends better than it started.'),
-- Sat 19 Dec · purple
--   TH prompt: "Show us one place in your city that visitors should see."       EN: Show us one place in your city a visitor should see.
--   TH fortune: "Someone far away is sending you good thoughts."                EN: Someone far away is sending you good thoughts.
('2026-12-19', 'purple', 'อวดที่หนึ่งในเมืองคุณที่คนมาเที่ยวควรได้เห็น', 'Show us one place in your city a visitor should see.',
 'มีคนไกล ๆ ส่งความคิดดี ๆ มาให้คุณ', 'Someone far away is sending you good thoughts.')
on conflict (day) do update set colour = excluded.colour, prompt_th = excluded.prompt_th, prompt_en = excluded.prompt_en,
  fortune_th = excluded.fortune_th, fortune_en = excluded.fortune_en;

-- check: 14 rows and every colour matches the Thai weekday
select count(*) as days, bool_and(colour = public.kr8_rv_colour(day)->>'colour') as colours_ok
  from public.kr8_soi_prompts where day between '2026-12-06' and '2026-12-19';
