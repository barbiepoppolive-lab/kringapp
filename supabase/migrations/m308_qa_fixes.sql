-- m308 (5 Dec, qa-fixes-5dec): two parts. Part 1 = kr8_reel_author (iPhone QA #9). Part 2 = Thai place names (iPhone QA #15).
-- m308 (5 Dec, overnight iPhone QA #9): a signed-out visitor taps a member's name or photo on a Reel → that member's public card.
-- kr8_feed_ranked keeps author ids away from signed-out phones; this answers for ONE Reel at a time: the author of a visible,
-- approved Reel (the same member kr8_profile already shows to visitors). Nothing else is returned. Read only.
create or replace function public.kr8_reel_author(p_post uuid)
returns uuid
language sql stable security definer
set search_path = public, pg_temp
as $$
  select p.author
  from public.kr8_posts p
  join public.kr8_members m on m.user_id = p.author
  where p.id = p_post and p.kind = 'reel' and not p.hidden and p.status = 'approved'
  limit 1
$$;
revoke all on function public.kr8_reel_author(uuid) from public;
grant execute on function public.kr8_reel_author(uuid) to anon, authenticated;

-- m308 (5 Dec, overnight iPhone QA #15): Thai mode showed English place names on Reels ("Central Park Rama II · Bang Khun Thian").
-- Thai names for the places members tag on Reels that had none (well-known public places only; shop / cafe / hotel brand names stay
-- as written). Only fills an EMPTY name_th, and only when name_en is still the one listed here (a renamed place is left alone).
-- Data only, no function change. Undo: m308_place_names_th_UNDO.sql (empties exactly these again).
update public.kr8_places p set name_th = v.th
from (values
  ('f7510c55-839a-49d9-8157-1f6a57d824b5'::uuid, 'Amphawa', 'อัมพวา'),
  ('b8713be0-c6c5-41b9-ae2a-17d70dfe1ea2'::uuid, 'Assumption College Thonburi', 'โรงเรียนอัสสัมชัญธนบุรี'),
  ('4dfd2656-e80a-4aa8-ae74-6c6e99f949a4'::uuid, 'Bang Khae', 'บางแค'),
  ('6c4d259b-02ca-4528-8707-89995250f6cf'::uuid, 'Bangkapi Market', 'ตลาดบางกะปิ'),
  ('80b6cadc-efc0-42de-a90b-b894f0a63905'::uuid, 'Bangkok', 'กรุงเทพฯ'),
  ('39bec9c9-ee3e-41a5-8ddb-803be9c76217'::uuid, 'Bhumibol Bridge 1', 'สะพานภูมิพล 1'),
  ('c1d2c350-c38e-4f71-8926-172e6633c82b'::uuid, 'BTS Sukhumvit Line', 'รถไฟฟ้าบีทีเอส สายสุขุมวิท'),
  ('6a8fe2bd-4cb6-4bee-9111-7dff8e1d81fa'::uuid, 'Central Park Rama II', 'เซ็นทรัล พระราม 2'),
  ('b78d1ddd-8121-4450-879f-65c6b68e4b01'::uuid, 'Charoen Nakhon', 'เจริญนคร'),
  ('4dd87f18-6cfb-4a5a-9480-c1339c895c67'::uuid, 'Don Mueang', 'ดอนเมือง'),
  ('b9fa1da7-0729-40dd-843c-ad82c588f451'::uuid, 'Lak Si', 'หลักสี่'),
  ('71736e8a-82fa-4e8e-9f88-216afef7bae7'::uuid, 'Lat Pla Khao', 'ลาดปลาเค้า'),
  ('26c9e521-7497-4249-b443-2de4f6886c25'::uuid, 'Patthavikorn Market', 'ตลาดปัฐวิกรณ์'),
  ('102e3a65-d8af-4468-8b6b-db5e56cd4c97'::uuid, 'Ram Inthra', 'รามอินทรา'),
  ('e937c1b4-1ca4-4cba-911d-b712cc3cf819'::uuid, 'Ramkhamhaeng', 'รามคำแหง'),
  ('48b22b57-8244-4f5b-ace5-29621cfc1257'::uuid, 'Robinson Lifestyle Lat Krabang', 'โรบินสัน ไลฟ์สไตล์ ลาดกระบัง'),
  ('818189fc-ea35-498a-ba9a-4863165f96b8'::uuid, 'Robinson Lifestyle Latkrabang', 'โรบินสัน ไลฟ์สไตล์ ลาดกระบัง'),
  ('be4e68e1-5bd3-424c-b856-4d446c7563f3'::uuid, 'Rommani Nat Park', 'สวนรมณีนาถ'),
  ('6816658c-e803-4ca0-850e-7bbc3b92f99e'::uuid, 'Sai Mai', 'สายไหม'),
  ('83fc2900-320c-4e3d-bbdb-e114203cf622'::uuid, 'Sanam Luang', 'สนามหลวง'),
  ('b3011fcf-b051-49f1-a840-ac1a7fbda2b9'::uuid, 'Sathon', 'สาทร'),
  ('fe7589fa-3591-490e-90ae-90383ea9cece'::uuid, 'Sathorn', 'สาทร'),
  ('48b21448-312d-49ec-9914-6c4bfe88334f'::uuid, 'Seacon Bangkae', 'ซีคอน บางแค'),
  ('1d71dd2e-191a-4964-a958-76ce8c6e3f8b'::uuid, 'Siam Amazing Park', 'สยามอะเมซิ่งพาร์ค'),
  ('2cad13c0-a49a-43f3-b403-d495f749de32'::uuid, 'Siriraj Medical Museum', 'พิพิธภัณฑ์การแพทย์ศิริราช'),
  ('ce463e04-9bad-4ac9-b1be-5ac9568888f1'::uuid, 'Suan Rot Fai Driving Range', 'สนามไดรฟ์กอล์ฟ สวนรถไฟ'),
  ('dd38bac6-a7c7-4d4a-9074-5170e38f8ca2'::uuid, 'Suvarnabhumi Airport', 'สนามบินสุวรรณภูมิ'),
  ('2fde4ae1-73b5-4f7b-84f2-60bfa94b906a'::uuid, 'The Golden Mount', 'ภูเขาทอง'),
  ('5a67d0d4-9f09-45ba-a75a-45d9b427182a'::uuid, 'Union Mall', 'ยูเนี่ยน มอลล์'),
  ('f5872c5d-aade-45c4-bad0-a2721aad3dd0'::uuid, 'Wat Arun', 'วัดอรุณ'),
  ('b6d25e62-3a8a-4fcf-8815-34553f429226'::uuid, 'Wat Arun Ratchawararam', 'วัดอรุณราชวราราม'),
  ('9272a18e-5d10-41df-9b81-acefcf0f0152'::uuid, 'Wat Dan', 'วัดด่าน'),
  ('447729c4-8d4c-4f51-b15b-8a9b24c53b46'::uuid, 'Wat Kanlayanamit Woramahawihan', 'วัดกัลยาณมิตรวรมหาวิหาร'),
  ('29753946-8937-43dd-8a8b-3c3a2a5af8ab'::uuid, 'Wat Mangkon Kamalawat', 'วัดมังกรกมลาวาส'),
  ('bb1d1bde-c202-4213-9324-2f4487386d3e'::uuid, 'Wat Phra Chettuphon Wimon Mangkhalaram Ratchaworamahawihan', 'วัดโพธิ์'),
  ('ae1283d9-a341-43d6-a666-c2d9c64a95ac'::uuid, 'Wat Saket Ratchawora Mahawihan', 'วัดสระเกศราชวรมหาวิหาร'),
  ('1dc9aad4-7f51-4a08-8e98-ce9102703568'::uuid, 'Wat Saket Ratchaworamahawihan', 'วัดสระเกศราชวรมหาวิหาร')
) as v(id, en, th)
where p.id = v.id and p.name_en = v.en and coalesce(p.name_th, '') = '';
