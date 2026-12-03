/**
 * Deals tab, "want" version (3 Dec 2026). Photo-first tiles over the same verified facts as the Trip Kit (tripKit.ts, coupons.json, RESEARCH.md).
 * Nothing here is invented: a struck-through price appears only where RESEARCH.md gives both prices (Let's Relax, Hungry Hub).
 */
import { KIT, type KitCard, type Lt } from './tripKit';

export type Cat = 'arrive' | 'see' | 'eat' | 'around' | 'leave';
export interface Tile { id: string; cat: Cat; photo: string; chip: Lt; title?: Lt; src?: Lt }
export interface Hero { id: string; photo: string; badge: Lt; title: Lt; old?: Lt; now: Lt; src: Lt }

/** Two cards that are not in the checklist: both from coupons.json (Grab HELLO, Bolt first ride). */
const EXTRA: KitCard[] = [
  { id: 'grab', stage: 'city', icon: 'car',
    title: { en: 'Grab, first ride', th: 'Grab เที่ยวแรก' }, chip: { en: '40% off', th: 'ลด 40%' },
    what: { en: 'New Grab users: 40% off, up to ฿45 a ride.', th: 'ผู้ใช้ Grab ใหม่ ลด 40% สูงสุด ฿45 ต่อเที่ยว' },
    price: { en: 'Minimum fare ฿110. Pickup and drop-off both inside Bangkok.', th: 'ค่าโดยสารขั้นต่ำ ฿110 รับและส่งในกรุงเทพฯ ทั้งคู่' },
    codes: [{ service_key: 'ride_hailing', provider: 'Grab Thailand', code: 'HELLO' }],
    cta: { label: { en: 'See the offer', th: 'ดูโปรโมชัน' }, url: 'https://www.grab.com/th/en/campaign/grab-promo-codes/', affiliate: false },
    ask: { en: 'Hi! Is a 110 baht minimum fare normal for a Grab ride in Bangkok?', th: 'สวัสดี Grab ในกรุงเทพฯ ค่าโดยสารขั้นต่ำ 110 บาท ปกติใช่ไหม' } },
  { id: 'bolt', stage: 'city', icon: 'car',
    title: { en: 'Bolt, first ride', th: 'Bolt เที่ยวแรก' }, chip: { en: '60% off', th: 'ลด 60%' },
    what: { en: 'New Bolt account: 60% off your first ride, up to ฿75.', th: 'บัญชี Bolt ใหม่ ลด 60% เที่ยวแรก สูงสุด ฿75' },
    price: { en: 'Look for it under Promotions in the Bolt app.', th: 'ดูได้ที่ Promotions ในแอป Bolt' },
    ask: { en: 'Hi! Is Bolt usually cheaper than Grab in Bangkok?', th: 'สวัสดี ในกรุงเทพฯ Bolt ถูกกว่า Grab ไหม' } },
  { id: 'saily', stage: 'before', icon: 'esim',
    title: { en: 'Saily eSIM', th: 'Saily eSIM' }, chip: { en: 'from US$2.99', th: 'เริ่ม US$2.99' },
    what: { en: 'A second eSIM to compare. Data only, no Thai phone number.', th: 'อีกตัวเลือก eSIM ไว้เทียบ เฉพาะอินเทอร์เน็ต ไม่มีเบอร์โทรไทย' },
    price: { en: 'Saily 1 GB, 7 days US$2.99.', th: 'Saily 1 GB 7 วัน US$2.99' },
    cta: { label: { en: 'See Saily plans', th: 'ดูแพ็กเกจ Saily' }, url: 'https://saily.tpk.mx/G1or8izA', affiliate: true } },
  { id: 'yesim', stage: 'before', icon: 'esim',
    title: { en: 'Yesim eSIM', th: 'Yesim eSIM' }, chip: { en: 'eSIM', th: 'eSIM' },
    what: { en: 'A third eSIM option for Thailand. Compare the plans before you pay.', th: 'อีกหนึ่งตัวเลือก eSIM สำหรับไทย เทียบแพ็กเกจก่อนจ่าย' },
    cta: { label: { en: 'See Yesim plans', th: 'ดูแพ็กเกจ Yesim' }, url: 'https://yesim.tpk.mx/LH3SOLQR', affiliate: true } },
  { id: 'wpick', stage: 'before', icon: 'car',
    title: { en: 'Welcome Pickups', th: 'Welcome Pickups' }, chip: { en: 'Fixed price', th: 'ราคาคงที่' },
    what: { en: 'A driver waits at arrivals. Book on the website.', th: 'คนขับรอที่ขาเข้า จองผ่านเว็บ' },
    cta: { label: { en: 'Book a pickup', th: 'จองรถรับ' }, url: 'https://tpk.mx/BnsZgC2u', affiliate: true } },
  { id: 'kkday', stage: 'city', icon: 'ticket',
    title: { en: 'KKday tours and tickets', th: 'ทัวร์และตั๋ว KKday' }, chip: { en: 'Tours & tickets', th: 'ทัวร์และตั๋ว' },
    what: { en: 'Day trips, tickets and activities in Bangkok and beyond.', th: 'ทริปเช้าไปเย็นกลับ ตั๋ว และกิจกรรมในกรุงเทพฯ และที่อื่น' },
    cta: { label: { en: 'See ideas', th: 'ดูไอเดีย' }, url: 'https://kkday.tpk.mx/kuFCf55p', affiliate: true } },
  { id: 'nakhon', stage: 'city', icon: 'spa',
    title: { en: 'Nakhon Spa weekday code', th: 'โค้ดวันธรรมดา Nakhon Spa' }, chip: { en: '10% off', th: 'ลด 10%' },
    what: { en: '10% off all treatments, Monday to Thursday, 10:00 to 14:00.', th: 'ลด 10% ทุกทรีตเมนต์ จันทร์ถึงพฤหัสบดี 10:00 ถึง 14:00' },
    price: { en: 'Code from the spa’s own ad. Confirm the dates with the spa. EmSphere, 8th floor.', th: 'โค้ดจากโฆษณาของสปาเอง ถามสปาเรื่องวันที่ใช้ได้ EmSphere ชั้น 8' },
    codes: [{ service_key: 'spa', provider: 'Nakhon Spa Bangkok', code: 'LOVESPAWEEKDAY1115' }] },
];
export const card = (id: string): KitCard | undefined => KIT.find((c) => c.id === id) || EXTRA.find((c) => c.id === id);

export const CATS: { id: Cat; title: Lt }[] = [
  { id: 'arrive', title: { en: 'Arrive smart', th: 'ถึงไทยแบบสบาย ๆ' } },
  { id: 'see', title: { en: 'Do & see', th: 'เที่ยวและชม' } },
  { id: 'eat', title: { en: 'Eat & relax', th: 'กินและพักผ่อน' } },
  { id: 'around', title: { en: 'Get around', th: 'เดินทางในเมือง' } },
  { id: 'leave', title: { en: 'Before you leave', th: 'ก่อนกลับ' } },
];
const E = 'photos/experiences/', P = 'media/places/', T = 'media/trip/', F = 'media/forplaces/';
export const TILES: Tile[] = [
  { id: 'esim', cat: 'arrive', photo: T + 'airalo.webp', chip: { en: 'from US$2.99', th: 'เริ่ม US$2.99' } },
  { id: 'pickup', cat: 'arrive', photo: T + 'welcomepickups.webp', chip: { en: 'Fixed price', th: 'ราคาคงที่' } },
  { id: 'wpick', cat: 'arrive', photo: T + 'welcomepickups.webp', chip: { en: 'Fixed price', th: 'ราคาคงที่' } },
  { id: 'tdac', cat: 'arrive', photo: E + 'pretrip-map.jpg', chip: { en: 'Free', th: 'ฟรี' } },
  { id: 'touts', cat: 'arrive', photo: P + 'one-bangkok.jpg', chip: { en: '฿50 surcharge', th: 'ค่าสนามบิน ฿50' } },
  { id: 'sim', cat: 'arrive', photo: P + 'centralworld.jpg', chip: { en: 'from ฿449', th: 'เริ่ม ฿449' } },
  { id: 'money', cat: 'arrive', photo: E + 'shopping-market.jpg', chip: { en: 'ATM fee ฿250', th: 'ค่า ATM ฿250' } },
  { id: 'pass', cat: 'see', photo: T + 'tagthai-hero.webp', chip: { en: 'from ฿2,590', th: 'เริ่ม ฿2,590' } },
  { id: 'todo', cat: 'see', photo: E + 'wat-arun-temple.jpg', chip: { en: 'Boat ฿18', th: 'เรือ ฿18' } },
  { id: 'kkday', cat: 'see', photo: E + 'cooking-class.jpg', chip: { en: 'Tours & tickets', th: 'ทัวร์และตั๋ว' } },
  { id: 'buffet', cat: 'eat', photo: E + 'rooftop-dining-hero.jpg', chip: { en: '2 for 1', th: '2 จ่าย 1' } },
  { id: 'spa', cat: 'eat', photo: F + 'venue.webp', chip: { en: '฿2,250', th: '฿2,250' } },
  { id: 'nakhon', cat: 'eat', photo: E + 'salon-park.jpg', chip: { en: '10% off', th: 'ลด 10%' } },
  { id: 'grab', cat: 'around', photo: P + 'rama-viii-bridge.jpg', chip: { en: '40% off', th: 'ลด 40%' } },
  { id: 'bolt', cat: 'around', photo: E + 'yaowarat-food.jpg', chip: { en: '60% off', th: 'ลด 60%' } },
  { id: 'pattaya', cat: 'around', photo: E + 'chao-phraya-sunset.jpg', chip: { en: 'from ฿1,000', th: 'เริ่ม ฿1,000' } },
  { id: 'bags', cat: 'leave', photo: T + 'radicalstorage.webp', chip: { en: 'Short stay', th: 'ฝากสั้น' } },
  { id: 'ride', cat: 'leave', photo: T + 'welcomepickups.webp', chip: { en: 'Fixed price', th: 'ราคาคงที่' } },
];
export const HEROES: Hero[] = [
  { id: 'spa', photo: F + 'venue.webp', badge: { en: 'Free ฿440 ampoule', th: 'แถมแอมพูล ฿440' },
    title: { en: 'Facial and foot massage', th: 'ทรีตเมนต์หน้าและนวดเท้า' }, old: { en: '฿2,475', th: '฿2,475' }, now: { en: '฿2,250', th: '฿2,250' },
    src: { en: 'Let’s Relax Spa · until 31 Jan 2027', th: 'Let’s Relax Spa · ถึง 31 ม.ค. 2027' } },
  { id: 'buffet', photo: E + 'rooftop-dining-hero.jpg', badge: { en: '2 for 1', th: '2 จ่าย 1' },
    title: { en: 'Hotel breakfast buffet', th: 'บุฟเฟ่ต์เช้าโรงแรม' }, old: { en: '฿1,700', th: '฿1,700' }, now: { en: 'about ฿850 each', th: 'ประมาณ ฿850 ต่อคน' },
    src: { en: 'Hungry Hub · book for two', th: 'Hungry Hub · จอง 2 ท่าน' } },
  { id: 'pass', photo: T + 'tagthai-hero.webp', badge: { en: '5 spots in 3 days', th: '5 ที่ใน 3 วัน' },
    title: { en: 'Bangkok Pass', th: 'Bangkok Pass' }, now: { en: 'from ฿2,590', th: 'เริ่ม ฿2,590' },
    src: { en: 'TAGTHAi', th: 'TAGTHAi' } },
  { id: 'bolt', photo: E + 'yaowarat-food.jpg', badge: { en: '60% off', th: 'ลด 60%' },
    title: { en: 'Your first Bolt ride', th: 'เที่ยวแรกกับ Bolt' }, now: { en: 'up to ฿75 off', th: 'ลดสูงสุด ฿75' },
    src: { en: 'Bolt · new accounts', th: 'Bolt · บัญชีใหม่' } },
];

/** Locals' pick: which deal a real Reel's place belongs with. Only places that truly fit; any other Reel is not shown. */
export const PICK_FOR: { re: RegExp; tile: string }[] = [{ re: /arun|chao ?phraya|riverside/i, tile: 'todo' }];
export interface Pick { post_id: string; first_name: string; caption: string; place_en: string; poster_path: string | null }
export const cleanName = (s: string): string => (s || '').replace(/[^\p{L}\p{N} ]/gu, '').trim().split(/\s+/)[0] || '';
export const cleanCaption = (s: string): string => (s || '').replace(/#\S+/g, '').replace(/\s+/g, ' ').trim();

/** The one "Thailand eSIM" tile opens a sheet with these three options, each with its own button. */
export const ESIM_OPTS: { name: string; sub: Lt; label: Lt; url: string }[] = [
  { name: 'Saily', sub: { en: 'from US$2.99 · 1 GB, 7 days', th: 'เริ่ม US$2.99 · 1 GB 7 วัน' }, label: { en: 'See Saily', th: 'ดู Saily' }, url: 'https://saily.tpk.mx/G1or8izA' },
  { name: 'Airalo', sub: { en: 'unlimited 7 days US$20', th: 'เน็ตไม่อั้น 7 วัน US$20' }, label: { en: 'See Airalo', th: 'ดู Airalo' }, url: 'https://airalo.tpk.mx/nlhtRbJg' },
  { name: 'Yesim', sub: { en: 'compare the plans', th: 'เทียบแพ็กเกจ' }, label: { en: 'See Yesim', th: 'ดู Yesim' }, url: 'https://yesim.tpk.mx/LH3SOLQR' },
];
