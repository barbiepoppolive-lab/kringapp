/**
 * Treasure 3D (5 Dec 2026, founder "Go for treasure 3d" + "exact prices in a lucrative manner" + "a For Thais version").
 * Money-first: every bookable card goes to a partner link already in the app (Travelpayouts tpk.mx shortlinks, TAGTHAi affid=kringbkk),
 * and withSubId() adds the member's sub_id at tap time. Two sets, one switch at the top:
 *   'visit' (traveller-tagged members, English visitors signed out): trip essentials first.
 *   'life'  (Thai / local members, Thai visitors signed out): long weekend away, with someone special, weekend in Bangkok.
 *
 * PRICES: real public prices, checked 5 Dec 2026 (IST) on each partner's own product page; source URL + date on every price, full list in
 * PRICES.md next to the screenshots. Converted prices carry "≈" (US$1 = ฿34.067, £1 = ฿44.0752, currencyconvert.online, 4 Dec 2026 07:00 UTC
 * and 05:00 UTC). Where the partner shows baht itself (Kiwitaxi airport → city ฿971) that number is used as is. A price that could not be
 * confirmed is null and shows "See price". No percentages, no made-up "was" prices, no comparison without a source.
 */
import type { Lt } from './tripKit';

export type TreasureMode = 'visit' | 'life';
export const CHECKED: Lt = { en: 'checked 5 Dec', th: 'เช็กราคา 5 ธ.ค.' };
export const FX = { usd: 34.067, gbp: 44.0752, src: 'https://currencyconvert.online/usd/thb', srcGbp: 'https://currencyconvert.online/gbp/thb', at: '2026-12-04' };

export interface Price {
  /** baht shown on the card; null = could not be confirmed → "See price" */ thb: number | null;
  /** true when converted from another currency (shown with ≈) */ approx: boolean;
  /** the partner's own figure, shown in the detail */ orig: string;
  src: string; checked: string;
}
export interface Product {
  id: string; partner: string; photo: string; pos?: string;
  title: Lt; price: Price;
  /** what the price buys, in a few words */ unit: Lt;
  /** tangible line ("≈ ฿15 a day", "≈ ฿886 each for 2"); only where it is true */ per?: Lt;
  /** 2 short lines: what's included */ incl: Lt[];
  /** true badges only */ badges: Lt[];
  url: string; book: Lt;
  /** a second option on the same card (detail only) */ alt?: { label: Lt; price: Price; url: string };
  /** not on the partner's affiliate programme (no commission); kept because the founder asked for it */ noCommission?: boolean;
  /** placeholder slot (e.g. flowers once Potico replies): never rendered */ hidden?: boolean;
}

const T = 'media/trip/';
const D = '2026-12-05';
const usd = (n: number) => Math.round(n * FX.usd);
const SAILY = 'https://saily.tpk.mx/G1or8izA';
const AIRALO = 'https://airalo.tpk.mx/nlhtRbJg';
const KIWI = 'https://kiwitaxi.tpk.mx/qu5KO4vP';
const WELCOME = 'https://tpk.mx/BnsZgC2u';
const KLOOK = 'https://klook.tpk.mx/w8u5zsYQ';
const TAGTHAI = 'https://www.tagthai.com/pass/bangkok-day-pass?affid=kringbkk&utm_campaign=kringbkk&utm_medium=affiliate&utm_source=kringbkk&utmid=54&utm_content=Kring-deals';
const BOOK: Lt = { en: 'Book', th: 'จอง' };
const FREE24: Lt = { en: 'Free cancellation 24 h before', th: 'ยกเลิกฟรีก่อน 24 ชม.' };

export const PRODUCTS: Record<string, Product> = {
  esim: { id: 'esim', partner: 'Saily', photo: T + 'airalo.webp', pos: '50% 30%',
    title: { en: 'Thailand eSIM', th: 'eSIM สำหรับไทย' },
    price: { thb: usd(2.99), approx: true, orig: 'US$2.99', src: 'https://saily.com/esim-thailand/', checked: D },
    unit: { en: '1 GB · 7 days', th: '1 GB · 7 วัน' }, per: { en: '≈ ฿15 a day', th: '≈ ฿15 ต่อวัน' },
    incl: [{ en: 'Online the moment you land', th: 'ลงเครื่องปุ๊บ ออนไลน์ได้เลย' }, { en: 'Data only, no Thai number', th: 'เฉพาะอินเทอร์เน็ต ไม่มีเบอร์ไทย' }],
    badges: [{ en: 'Best price we found', th: 'ถูกสุดที่เราเจอ' }, { en: 'Book before you land', th: 'จองก่อนบินถึง' }],
    url: SAILY, book: { en: 'Get eSIM', th: 'รับ eSIM' },
    alt: { label: { en: 'Airalo unlimited, 7 days', th: 'Airalo เน็ตไม่อั้น 7 วัน' },
      price: { thb: usd(20), approx: true, orig: 'US$20', src: 'https://www.airalo.com/thailand-esim', checked: D }, url: AIRALO } },
  pickup: { id: 'pickup', partner: 'Kiwitaxi', photo: T + 'welcomepickups.webp', pos: '50% 35%',
    title: { en: 'Airport → city hotel', th: 'สนามบิน → โรงแรมในเมือง' },
    price: { thb: 971, approx: false, orig: 'US$27 (Kiwitaxi shows ฿971)', src: 'https://kiwitaxi.com/en/thailand/suvarnabhumi-airport', checked: D },
    unit: { en: 'Suvarnabhumi → Bangkok, per car', th: 'สุวรรณภูมิ → กรุงเทพฯ ราคาต่อคัน' }, per: { en: '≈ ฿486 each for 2', th: 'คนละ ≈ ฿486 เมื่อไป 2 คน' },
    incl: [{ en: 'Driver waits with your name sign', th: 'คนขับถือป้ายชื่อรอที่ขาเข้า' }, { en: 'Tolls included, 90 min free waiting', th: 'รวมค่าทางด่วน รอฟรี 90 นาที' }],
    badges: [{ en: 'Book before you land', th: 'จองก่อนบินถึง' }, FREE24],
    url: KIWI, book: { en: 'Book pickup', th: 'จองรถรับ' },
    alt: { label: { en: 'Welcome Pickups', th: 'Welcome Pickups' }, price: { thb: null, approx: false, orig: 'page did not load on 5 Dec', src: 'https://www.welcomepickups.com/bangkok/airport-transfer/', checked: D }, url: WELCOME } },
  pattaya: { id: 'pattaya', partner: 'Kiwitaxi', photo: T + 'deal-pattaya.webp', pos: '50% 55%',
    title: { en: 'Bangkok → Pattaya', th: 'กรุงเทพฯ → พัทยา' },
    price: { thb: usd(52), approx: true, orig: 'US$52', src: 'https://kiwitaxi.com/en/thailand/bangkok-city-pattaya', checked: D },
    unit: { en: 'Private car, up to 4', th: 'รถส่วนตัว นั่งได้ 4 คน' }, per: { en: '≈ ฿886 each for 2', th: 'คนละ ≈ ฿886 เมื่อไป 2 คน' },
    incl: [{ en: 'Door to door, tolls included', th: 'รับส่งถึงที่ รวมค่าทางด่วน' }, { en: 'Price fixed before you book', th: 'เห็นราคาก่อนจอง ไม่มีมิเตอร์' }],
    badges: [{ en: 'Free cancellation 16 h before', th: 'ยกเลิกฟรีก่อน 16 ชม.' }],
    url: KIWI, book: { en: 'Book ride', th: 'จองรถ' } },
  huahin: { id: 'huahin', partner: 'Kiwitaxi', photo: T + 'day-huahin.webp', pos: '50% 50%',
    title: { en: 'Airport → Hua Hin', th: 'สนามบิน → หัวหิน' },
    price: { thb: usd(63), approx: true, orig: 'US$63', src: 'https://kiwitaxi.com/en/thailand/suvarnabhumi-airport', checked: D },
    unit: { en: 'Private car from Suvarnabhumi', th: 'รถส่วนตัวจากสุวรรณภูมิ' }, per: { en: '≈ ฿1,073 each for 2', th: 'คนละ ≈ ฿1,073 เมื่อไป 2 คน' },
    incl: [{ en: 'Straight to the beach, about 3 h 45', th: 'ตรงถึงทะเล ประมาณ 3 ชม. 45 นาที' }, { en: 'Tolls included, name sign at arrivals', th: 'รวมค่าทางด่วน ถือป้ายชื่อรอ' }],
    badges: [FREE24], url: KIWI, book: { en: 'Book ride', th: 'จองรถ' } },
  khaoyai: { id: 'khaoyai', partner: 'Klook', photo: T + 'day-khaoyai.webp', pos: '50% 45%',
    title: { en: 'Khao Yai day trip', th: 'เที่ยวเขาใหญ่ 1 วัน' },
    price: { thb: usd(80.25), approx: true, orig: 'US$80.25 · Khao Yai National Park Tour from Bangkok, Full Day', src: 'https://www.klook.com/activity/78546-khao-yai-national-park-tour-from-bangkok-full-day-tour/', checked: D },
    unit: { en: 'Full day from Bangkok, 11 h', th: 'เต็มวันจากกรุงเทพฯ 11 ชม.' },
    incl: [{ en: 'Haew Suwat waterfall, KM 33 trail, deer at Lam Takhong', th: 'น้ำตกเหวสุวัต เส้นทาง กม.33 ดูกวางที่ลำตะคอง' }, { en: 'Hotel pickup or meet at MBK Center', th: 'รับที่โรงแรม หรือเจอกันที่ MBK' }],
    badges: [{ en: '4.6 ★ · 1K+ booked', th: '4.6 ★ · จองแล้ว 1K+' }], url: KLOOK, book: BOOK },
  ayutthaya: { id: 'ayutthaya', partner: 'Klook', photo: T + 'day-ayutthaya.webp', pos: '50% 60%',
    title: { en: 'Ayutthaya day trip', th: 'เที่ยวอยุธยา 1 วัน' },
    price: { thb: usd(24.75), approx: true, orig: 'US$24.75 · Ayutthaya Temples One Day Tour from Bangkok', src: 'https://www.klook.com/activity/33742-ayuthaya-must-visit-temples-tour-bangkok/', checked: D },
    unit: { en: 'Day tour from Bangkok, 8 h', th: 'ทัวร์ 1 วันจากกรุงเทพฯ 8 ชม.' },
    incl: [{ en: 'Guide and transport from Bangkok', th: 'มีไกด์ และรถรับส่งจากกรุงเทพฯ' }, { en: 'Bang Pa-In palace; temple tickets paid there', th: 'แวะพระราชวังบางปะอิน ค่าเข้าวัดจ่ายหน้างาน' }],
    badges: [{ en: '4.8 ★ · 30K+ booked', th: '4.8 ★ · จองแล้ว 30K+' }], url: KLOOK, book: BOOK },
  floating: { id: 'floating', partner: 'Klook', photo: T + 'deal-kkday.webp', pos: '50% 50%',
    title: { en: 'Floating market + train market', th: 'ตลาดน้ำ + ตลาดร่มหุบ' },
    price: { thb: usd(29.4), approx: true, orig: 'US$29.40 · Damnoen Saduak Floating Market and Maeklong Railway Market Tour', src: 'https://www.klook.com/activity/3020-floating-markets-day-tour-bangkok/', checked: D },
    unit: { en: 'Day tour from Siam, 8 h', th: 'ทัวร์ 1 วันจากสยาม 8 ชม.' },
    incl: [{ en: 'Damnoen Saduak by boat, the Maeklong train', th: 'นั่งเรือดำเนินสะดวก ดูรถไฟแม่กลอง' }, { en: 'Licensed guide, air-con car', th: 'ไกด์มีใบอนุญาต รถแอร์' }],
    badges: [{ en: '4.8 ★ · 300K+ booked', th: '4.8 ★ · จองแล้ว 300K+' }], url: KLOOK, book: BOOK },
  river: { id: 'river', partner: 'Klook', photo: T + 'deal-todo.webp', pos: '50% 50%',
    title: { en: 'River boat day pass', th: 'บัตรเรือเจ้าพระยา 1 วัน' },
    price: { thb: usd(4.69), approx: true, orig: 'US$4.69 · Chao Phraya River Hop-on Hop-Off Boat 1-Day Pass', src: 'https://www.klook.com/activity/12514-chao-phraya-hop-on-hop-off-day-pass-bangkok/', checked: D },
    unit: { en: 'All day, 10 piers', th: 'ทั้งวัน 10 ท่าเรือ' },
    incl: [{ en: 'Unlimited rides, 08:30–19:45', th: 'ขึ้นลงได้ไม่จำกัด 08:30–19:45' }, { en: 'A boat every 30 min, from Sathorn pier', th: 'เรือทุก 30 นาที ขึ้นที่ท่าสาทร' }],
    badges: [FREE24], url: KLOOK, book: BOOK },
  pass: { id: 'pass', partner: 'TAGTHAi', photo: T + 'tagthai-hero.webp', pos: '50% 40%',
    title: { en: 'Bangkok Pass', th: 'บัตรเที่ยวกรุงเทพฯ' },
    price: { thb: usd(76.85), approx: true, orig: 'US$76.85 · Bangkok Pass, 5 benefits in 3 days', src: 'https://tagthai.com/pass/bangkok-day-pass', checked: D },
    unit: { en: '5 places in 3 days', th: '5 ที่ ใน 3 วัน' }, per: { en: '≈ ฿524 a place', th: 'ที่ละ ≈ ฿524' },
    incl: [{ en: 'SkyWalk, Wat Arun with Thai costume, Ancient City', th: 'สกายวอล์ก วัดอรุณพร้อมชุดไทย เมืองโบราณ' }, { en: 'Pick any 5 of 30+ places', th: 'เลือก 5 จาก 30+ ที่' }],
    badges: [], url: TAGTHAI, book: BOOK },
  skywalk: { id: 'skywalk', partner: 'Klook', photo: T + 'tagthai-t-skywalk.webp', pos: '50% 50%',
    title: { en: 'Mahanakhon SkyWalk', th: 'มหานคร สกายวอล์ก' },
    price: { thb: Math.round(22.45 * FX.gbp), approx: true, orig: '£22.45 · Skywalk (10:00–15:30) + Skyverse', src: 'https://www.klook.com/en-GB/activity/16870-king-power-mahanakhon-skywalk-ticket-bangkok/', checked: D },
    unit: { en: 'SkyWalk + Skyverse, 10:00–15:30', th: 'สกายวอล์ก + สกายเวิร์ส 10:00–15:30' },
    incl: [{ en: 'Glass floor 314 m over Bangkok', th: 'พื้นกระจกสูง 314 เมตร' }, { en: 'In Silom, a short ride from One Bangkok', th: 'ย่านสีลม นั่งรถต่อจากวัน แบงค็อกไม่ไกล' }],
    badges: [{ en: '4.7 ★ · 300K+ booked', th: '4.7 ★ · จองแล้ว 300K+' }], url: KLOOK, book: BOOK },
  cruise: { id: 'cruise', partner: 'Klook', photo: T + 'klook.webp', pos: '50% 50%',
    title: { en: 'River cruise at night', th: 'ล่องเรือเจ้าพระยายามค่ำ' },
    price: { thb: usd(25.15), approx: true, orig: 'US$25.15 · Chao Phraya Princess Dinner Cruise', src: 'https://www.klook.com/en-US/activity/375-chao-phraya-princess-cruise-bangkok/', checked: D },
    unit: { en: 'Evening cruise, 19:30–21:30', th: 'ล่องเรือยามค่ำ 19:30–21:30' },
    incl: [{ en: '2-hour buffet, live band', th: 'บุฟเฟต์ 2 ชั่วโมง ดนตรีสด' }, { en: 'Boards at ICONSIAM pier', th: 'ขึ้นเรือที่ท่าไอคอนสยาม' }],
    badges: [FREE24], url: KLOOK, book: BOOK },
  spa: { id: 'spa', partner: 'Let’s Relax', photo: T + 'deal-spa.webp', pos: '50% 40%',
    title: { en: 'Spa afternoon', th: 'บ่ายสบาย ๆ ที่สปา' },
    price: { thb: 2250, approx: false, orig: '฿2,250 Radiance Escape (facial + 60-min foot massage), until 31 Jan 2027', src: 'https://www.instagram.com/p/DgbkxJUjx8o/', checked: D },
    unit: { en: 'Facial + 60-min foot massage', th: 'ทรีตเมนต์หน้า + นวดเท้า 60 นาที' },
    incl: [{ en: 'Free ฿440 ampoule', th: 'แถมแอมพูลมูลค่า ฿440' }, { en: 'All branches, until 31 Jan', th: 'ทุกสาขา ถึง 31 ม.ค.' }],
    badges: [], url: 'https://line.me/R/ti/p/@letsrelaxspa', book: { en: 'Book on LINE', th: 'จองทาง LINE' }, noCommission: true },
  ancient: { id: 'ancient', partner: 'Klook', photo: T + 'tagthai-t-tuktuk.webp',
    title: { en: 'Ancient City', th: 'เมืองโบราณ' },
    price: { thb: null, approx: false, orig: 'no price on the page on 5 Dec', src: 'https://www.klook.com/activity/368-ancient-city-erawan-museum-ticket-bangkok/', checked: D },
    unit: { en: 'Samut Prakan, near Bang Na', th: 'สมุทรปราการ ใกล้บางนา' }, incl: [], badges: [], url: KLOOK, book: BOOK },
  flowers: { id: 'flowers', partner: 'Potico', photo: '', title: { en: 'Flowers delivered', th: 'ส่งดอกไม้' },
    price: { thb: null, approx: false, orig: 'waiting for Potico', src: '', checked: D }, unit: { en: '', th: '' }, incl: [], badges: [], url: '', book: BOOK, hidden: true },
};

/** The 3D wallet: one stack per set (visit = trip essentials; life = long weekend away, tonight's Ask BKK question, 5 Dec). */
export const WALLET: Record<TreasureMode, { head: Lt; ids: string[] }> = {
  visit: { head: { en: 'Trip essentials', th: 'ของจำเป็นสำหรับทริป' }, ids: ['esim', 'pickup', 'pattaya', 'huahin'] },
  life: { head: { en: 'Long weekend away', th: 'วันหยุดยาวไปไหนดี' }, ids: ['khaoyai', 'ayutthaya', 'floating', 'pattaya'] },
};
/** Bangkok life: "with someone special" (subtle, never "date"). Flowers stays hidden until Potico replies. */
export const SPECIAL = { head: { en: 'With someone special', th: 'ไปกับคนพิเศษ' }, ids: ['cruise', 'skywalk', 'spa', 'flowers'] };

/**
 * Locals' picks: real Ask BKK answers that name a place, each paired with a bookable product. Picked 5 Dec from kr8_ask_answers
 * (public, not hidden, author face-checked + promo-ok, not team/test/ghost/minor). The app asks the server (m310 kr8_treasure_picks)
 * which are still public and for the answerer's card photo; an answer that was hidden or deleted drops out by itself. Until m310
 * is applied every pick shows with the answerer's initial. Quotes are the members' own words (Thai) with an English translation.
 */
export interface LocalPick { answerId: string; postId: string; name: Lt; quote: Lt; translated: boolean; product: string; photo?: string }
export const LOCAL_PICKS: LocalPick[] = [
  { answerId: '13ecd1dc-fecf-4bd3-b027-f356b091807b', postId: '354e06f3-f865-495e-a26c-d820bc68d9c7', name: { en: 'Reaper', th: 'Reaper' }, translated: true,
    quote: { en: 'Memorial Bridge. I love the view of the Chao Phraya.', th: 'สะพานพุทธครับ ผมชอบดูวิวแม่น้ำเจ้าพระยา' }, product: 'cruise' },
  { answerId: 'd6f3da59-4b8b-4b0e-a55b-8b0d696cb5aa', postId: '91b289d5-5be3-4ca8-be86-c479438a68a7', name: { en: 'Jasmines', th: 'Jasmines' }, translated: true,
    quote: { en: 'Morning to night: I started at the City Pillar Shrine and walked until I’d visited all 9 temples.', th: 'เคยทำมาแล้วค่ะ อยู่ได้ตั้งแต่เช้ายันค่ำ ไปไหว้พระค่ะ เริ่มต้นศาลหลักเมืองกรุงเทพ แล้วเดินไปเรื่อยๆ จนครบ 9 วัด' }, product: 'ayutthaya' },
  { answerId: '9a19b890-bc28-4eaf-a01f-7881e357fd4b', postId: '91b289d5-5be3-4ca8-be86-c479438a68a7', name: { en: 'Otop', th: 'โอท็อป' }, translated: true,
    quote: { en: 'Pak Khlong Talat → Memorial Bridge → orange-flag boat → Sathorn pier → sunset on Taksin Bridge.', th: 'ปากคลองตลาด → สะพานพุทธ → นั่งเรือด่วนธงส้ม 16 บาท → ท่าสาทร (สะพานตากสิน) → ของกินย่านบางรัก → ปิดท้ายเดินชมวิวพระอาทิตย์ตกบนสะพานตากสินครับ' }, product: 'river' },
  { answerId: '0da4dd99-084f-4047-a6f1-2f81b69a7d76', postId: '9423d303-291b-408a-a64c-e5ac87fa1af9', name: { en: 'M.n', th: 'M.n' }, translated: true,
    quote: { en: 'The Artist’s House on Khlong Bang Luang: sit by the water, watch the long-tail boats, see the art.', th: 'บ้านศิลปินคลองบางหลวง ได้นั่งริมน้ำดูเรือหางยาว ชมงานศิลปะ' }, product: 'floating' },
  { answerId: '05743844-e688-4102-ab5d-87e8b4ee9be7', postId: '91b289d5-5be3-4ca8-be86-c479438a68a7', name: { en: 'Nut', th: 'Nut' }, translated: true,
    quote: { en: 'Phra Nakhon, Tha Tien, Wat Arun: a whole day of eating, exploring and taking photos.', th: 'เที่ยวย่านพระนคร – ท่าเตียน – วัดอรุณ ครับเพราะเป็นโซนที่เที่ยวได้ทั้งวัน ใช้เงินไม่เยอะ ได้ทั้งกิน เที่ยว ถ่ายรูป' }, product: 'pass' },
];

/** This week / weekend in Bangkok: each event paired with a different bookable item near it (never the same pass on every event).
 *  '12 Pubs of Christmas' is left out of Treasure: Kring never promotes alcohol. */
export const EV_PAIR: Record<string, { lead: Lt; product: string }> = {
  'danish-bazaar': { lead: { en: 'Make a day of it', th: 'เที่ยวต่อทั้งวัน' }, product: 'pass' },
  'onebkk-market': { lead: { en: 'Up the road', th: 'ใกล้ ๆ กัน' }, product: 'skywalk' },
  'xmas-festival': { lead: { en: 'Near Bang Na', th: 'ใกล้บางนา' }, product: 'ancient' },
  'river-countdown': { lead: { en: 'Before the countdown', th: 'ก่อนเคานต์ดาวน์' }, product: 'river' },
};
export const EV_SKIP = ['12-pubs'];

/** "≈ ฿1,772" (converted) · "฿971" (partner's own baht) · "See price" (not confirmed) */
export function priceTxt(p: Price, th: boolean): string {
  if (p.thb == null) return th ? 'ดูราคา' : 'See price';
  return `${p.approx ? '≈ ' : ''}฿${p.thb.toLocaleString('en-US')}`;
}
/** which set opens first: traveller-tagged → visit; any other signed-in member → life; signed out → by language */
export function defaultMode(o: { isTraveller: boolean; signedIn: boolean; th: boolean }): TreasureMode {
  if (o.isTraveller) return 'visit';
  if (o.signedIn) return 'life';
  return o.th ? 'life' : 'visit';
}
