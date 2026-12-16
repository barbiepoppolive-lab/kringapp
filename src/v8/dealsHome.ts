/**
 * Deals tab, "want" version (3 Dec 2026). Photo-first tiles over the same verified facts as the Trip Kit (tripKit.ts, coupons.json, RESEARCH.md).
 * Nothing here is invented: a struck-through price appears only where RESEARCH.md gives both prices (Let's Relax, Hungry Hub).
 */
import { KIT, type KitCard, type Lt } from './tripKit';

export type Cat = 'arrive' | 'see' | 'eat' | 'around' | 'leave';
export interface Tile { id: string; cat: Cat; photo: string; chip: Lt; title?: Lt; src?: Lt; /** CSS background-size / -position when the default centre crop hides the subject */ size?: string; pos?: string }
export interface Hero { id: string; photo: string; badge: Lt; title: Lt; old?: Lt; now: Lt; src: Lt }

/** Two cards that are not in the checklist: both from coupons.json (Grab HELLO, Bolt first ride). */
const EXTRA: KitCard[] = [
  { id: 'grab', stage: 'city', icon: 'car',
    title: { en: 'Grab, first ride', th: 'Grab เที่ยวแรก' }, chip: { en: 'Up to ฿45 off', th: 'ลดสูงสุด ฿45' },
    what: { en: 'New Grab users: up to ฿45 off a ride with the code.', th: 'ผู้ใช้ Grab ใหม่ ใช้โค้ดลดได้สูงสุด ฿45 ต่อเที่ยว' },
    price: { en: 'Minimum fare ฿110. Pickup and drop-off both inside Bangkok.', th: 'ค่าโดยสารขั้นต่ำ ฿110 รับและส่งในกรุงเทพฯ ทั้งคู่' },
    codes: [{ service_key: 'ride_hailing', provider: 'Grab Thailand', code: 'HELLO' }],
    cta: { label: { en: 'See the offer', th: 'ดูโปรโมชัน' }, url: 'https://www.grab.com/th/en/campaign/grab-promo-codes/', affiliate: false },
    ask: { en: 'Hi! Is a 110 baht minimum fare normal for a Grab ride in Bangkok?', th: 'สวัสดี Grab ในกรุงเทพฯ ค่าโดยสารขั้นต่ำ 110 บาท ปกติใช่ไหม' } },
  { id: 'bolt', stage: 'city', icon: 'car',
    title: { en: 'Bolt, first ride', th: 'Bolt เที่ยวแรก' }, chip: { en: 'Up to ฿75 off', th: 'ลดสูงสุด ฿75' },
    what: { en: 'New Bolt account: up to ฿75 off your first ride.', th: 'บัญชี Bolt ใหม่ ลดสูงสุด ฿75 ในเที่ยวแรก' },
    price: { en: 'Look for it under Promotions in the Bolt app.', th: 'ดูได้ที่ Promotions ในแอป Bolt' },
    cta: { label: { en: 'Get Bolt', th: 'เปิด Bolt' }, url: 'https://bolt.eu/en-th/rides/', affiliate: false },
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
    title: { en: 'KKday tours and tickets', th: 'ทัวร์และตั๋ว KKday' }, chip: { en: 'Day trips', th: 'ทริปวันเดียว' },
    what: { en: 'Day trips, tickets and activities in Bangkok and beyond.', th: 'ทริปเช้าไปเย็นกลับ ตั๋ว และกิจกรรมในกรุงเทพฯ และที่อื่น' },
    cta: { label: { en: 'See ideas', th: 'ดูไอเดีย' }, url: 'https://kkday.tpk.mx/kuFCf55p', affiliate: true } },
  // MRT bank-card fares, verified 3 Dec 2026: https://www.nationthailand.com/news/policy/40063062 (BTS NOT verified: never claim it)
  { id: 'mrt', stage: 'city', icon: 'ticket',
    title: { en: 'Your own bank card works on the MRT', th: 'แตะบัตรธนาคารขึ้น MRT ได้เลย' }, chip: { en: 'Tap and go', th: 'แตะแล้วไป' },
    what: { en: 'Tap a contactless Visa, Mastercard or UnionPay card at the MRT gate (Blue, Purple, Yellow, Pink lines). No ticket needed.', th: 'แตะบัตร Visa, Mastercard หรือ UnionPay แบบคอนแทกต์เลสที่ประตู MRT (สายสีน้ำเงิน ม่วง เหลือง ชมพู) ไม่ต้องซื้อตั๋ว' },
    price: { en: 'MRT only: on other lines, check the gate first. Your bank may add a foreign-card fee.', th: 'ใช้กับ MRT เท่านั้น สายอื่นให้ดูที่ประตูก่อน ธนาคารอาจคิดค่าธรรมเนียมบัตรต่างประเทศ' } },
  { id: 'nakhon', stage: 'city', icon: 'spa',
    title: { en: 'Nakhon Spa weekday code', th: 'โค้ดวันธรรมดา Nakhon Spa' }, chip: { en: 'Weekday code', th: 'โค้ดวันธรรมดา' },
    what: { en: 'A weekday discount on all treatments, Monday to Thursday, 10:00 to 14:00.', th: 'ส่วนลดวันธรรมดาทุกทรีตเมนต์ จันทร์ถึงพฤหัสบดี 10:00 ถึง 14:00' },
    price: { en: 'Code from the spa’s own ad. Confirm the dates with the spa. EmSphere, 8th floor.', th: 'โค้ดจากโฆษณาของสปาเอง ถามสปาเรื่องวันที่ใช้ได้ EmSphere ชั้น 8' },
    codes: [{ service_key: 'spa', provider: 'Nakhon Spa Bangkok', code: 'LOVESPAWEEKDAY1115' }] },
];
export const card = (id: string): KitCard | undefined => KIT.find((c) => c.id === id) || EXTRA.find((c) => c.id === id);

export const CATS: { id: Cat; title: Lt }[] = [
  { id: 'arrive', title: { en: 'Arrive smart', th: 'ถึงไทยแบบสบาย ๆ' } },
  { id: 'see', title: { en: 'Do, eat & relax', th: 'เที่ยว กิน และพักผ่อน' } },
  { id: 'eat', title: { en: 'Eat & relax', th: 'กินและพักผ่อน' } },
  { id: 'around', title: { en: 'Get around', th: 'เดินทางในเมือง' } },
  { id: 'leave', title: { en: 'Before you leave', th: 'ก่อนกลับ' } },
];
const T = 'media/trip/';
export const TILES: Tile[] = [
  { id: 'esim', cat: 'arrive', photo: T + 'airalo.webp', chip: { en: 'from US$2.99', th: 'เริ่ม US$2.99' } },
  { id: 'pickup', cat: 'arrive', photo: T + 'welcomepickups.webp', chip: { en: 'Fixed price', th: 'ราคาคงที่' } },
  { id: 'tdac', cat: 'arrive', photo: T + 'deal-tdac.webp', chip: { en: 'Free', th: 'ฟรี' } },
  { id: 'touts', cat: 'arrive', photo: T + 'deal-touts.webp', chip: { en: '฿50 surcharge', th: 'ค่าสนามบิน ฿50' } },
  { id: 'sim', cat: 'arrive', photo: T + 'deal-sim.webp', chip: { en: 'from ฿449', th: 'เริ่ม ฿449' }, size: 'auto 128%', pos: '50% 100%' },
  { id: 'money', cat: 'arrive', photo: T + 'deal-money.webp', chip: { en: 'ATM fee ฿250', th: 'ค่า ATM ฿250' } },
  { id: 'pass', cat: 'see', photo: T + 'tagthai-hero.webp', chip: { en: 'from ฿2,590', th: 'เริ่ม ฿2,590' } },
  { id: 'todo', cat: 'see', photo: T + 'deal-todo.webp', chip: { en: 'Boat ฿18', th: 'เรือ ฿18' } },
  { id: 'kkday', cat: 'see', photo: T + 'deal-kkday.webp', chip: { en: 'Day trips', th: 'ทริปวันเดียว' } },
  { id: 'buffet', cat: 'see', photo: T + 'bkk-rooftop.webp', chip: { en: '฿850 each', th: 'คนละ ฿850' }, pos: '50% 40%' },
  { id: 'spa', cat: 'see', photo: T + 'deal-spa.webp', chip: { en: '฿2,250', th: '฿2,250' } },
  { id: 'nakhon', cat: 'see', photo: T + 'deal-nakhon.webp', chip: { en: 'Weekday code', th: 'โค้ดวันธรรมดา' }, title: { en: 'Nakhon Spa, EmSphere', th: 'Nakhon Spa เอ็มสเฟียร์' } },
  { id: 'mrt', cat: 'around', photo: T + 'mrt.webp', chip: { en: 'Tap and go', th: 'แตะแล้วไป' }, title: { en: 'Bank card on the MRT', th: 'แตะบัตรขึ้น MRT' } },
  { id: 'grab', cat: 'around', photo: T + 'deal-grab.webp', chip: { en: 'Up to ฿45 off', th: 'ลดสูงสุด ฿45' } },
  { id: 'bolt', cat: 'around', photo: T + 'bkk-sukhumvit-night.webp', chip: { en: 'Up to ฿75 off', th: 'ลดสูงสุด ฿75' } },
  { id: 'pattaya', cat: 'around', photo: T + 'deal-pattaya.webp', chip: { en: 'Fixed fare', th: 'ราคาเหมา' } },
  { id: 'bags', cat: 'leave', photo: T + 'radicalstorage.webp', chip: { en: 'Short stay', th: 'ฝากสั้น' } },
  { id: 'ride', cat: 'leave', photo: T + 'deal-ride.webp', chip: { en: 'Fixed price', th: 'ราคาคงที่' } },
];
export const HEROES: Hero[] = [
  { id: 'spa', photo: T + 'deal-spa.webp', badge: { en: 'Free ฿440 ampoule', th: 'แถมแอมพูล ฿440' },
    title: { en: 'Facial and foot massage', th: 'ทรีตเมนต์หน้าและนวดเท้า' }, old: { en: '฿2,475', th: '฿2,475' }, now: { en: '฿2,250', th: '฿2,250' },
    src: { en: 'Let’s Relax Spa · until 31 Jan 2027', th: 'Let’s Relax Spa · ถึง 31 ม.ค. 2027' } },
  { id: 'buffet', photo: T + 'bkk-rooftop.webp', badge: { en: 'Book for two', th: 'จอง 2 ท่าน' },
    title: { en: 'Hotel breakfast buffet', th: 'บุฟเฟ่ต์เช้าโรงแรม' }, old: { en: '฿1,700', th: '฿1,700' }, now: { en: 'about ฿850 each', th: 'ประมาณ ฿850 ต่อคน' },
    src: { en: 'Hungry Hub · book for two', th: 'Hungry Hub · จอง 2 ท่าน' } },
  { id: 'pass', photo: T + 'tagthai-hero.webp', badge: { en: '5 spots in 3 days', th: '5 ที่ใน 3 วัน' },
    title: { en: 'Bangkok Pass', th: 'บัตรเที่ยวกรุงเทพฯ' }, now: { en: 'from ฿2,590', th: 'เริ่ม ฿2,590' },
    src: { en: 'TAGTHAi', th: 'TAGTHAi' } },
  { id: 'bolt', photo: T + 'bkk-sukhumvit-night.webp', badge: { en: 'Up to ฿75 off', th: 'ลดสูงสุด ฿75' },
    title: { en: 'Your first Bolt ride', th: 'เที่ยวแรกกับ Bolt' }, now: { en: 'up to ฿75 off', th: 'ลดสูงสุด ฿75' },
    src: { en: 'Bolt · new accounts', th: 'Bolt · บัญชีใหม่' } },
];

/** Locals' pick: which deal a real Reel's place belongs with. Only places that truly fit; any other Reel is not shown. */
export const PICK_FOR: { re: RegExp; tile: string }[] = [{ re: /arun|chao ?phraya|riverside/i, tile: 'todo' }];
/** Hazy-day indoor ideas (4 Dec, audit A1/A2): real indoor places with the app's own place photos, never a member's Reel poster.
 *  Shown only when the air is over Thailand's limit; each opens the place in Google Maps. */
export const INDOOR_PLACES: { id: string; photo: string; name: Lt; maps: string }[] = [
  { id: 'bacc', photo: 'media/places/bacc.jpg', name: { en: 'BACC art centre', th: 'หอศิลป์ BACC' }, maps: 'Bangkok Art and Culture Centre' },
  { id: 'river-city', photo: 'media/places/river-city-bangkok.jpg', name: { en: 'River City Bangkok', th: 'ริเวอร์ซิตี้ แบงค็อก' }, maps: 'River City Bangkok' },
  { id: 'emquartier', photo: 'media/places/emquartier.jpg', name: { en: 'EmQuartier', th: 'เอ็มควอเทียร์' }, maps: 'EmQuartier Bangkok' },
];
export interface Pick { post_id: string; first_name: string; caption: string; place_en: string; poster_path: string | null }
export const cleanName = (s: string): string => (s || '').replace(/[^\p{L}\p{N} ]/gu, '').trim().split(/\s+/)[0] || '';
export const cleanCaption = (s: string): string => (s || '').replace(/#\S+/g, '').replace(/\s+/g, ' ').trim();

/** The one "Thailand eSIM" tile opens a sheet with these three options, each with its own button. */
export const ESIM_OPTS: { name: string; sub: Lt; label: Lt; url: string }[] = [
  { name: 'Saily', sub: { en: 'from US$2.99 · 1 GB, 7 days', th: 'เริ่ม US$2.99 · 1 GB 7 วัน' }, label: { en: 'See Saily', th: 'ดู Saily' }, url: 'https://saily.tpk.mx/G1or8izA' },
  { name: 'Airalo', sub: { en: 'unlimited 7 days US$20', th: 'เน็ตไม่อั้น 7 วัน US$20' }, label: { en: 'See Airalo', th: 'ดู Airalo' }, url: 'https://airalo.tpk.mx/nlhtRbJg' },
  { name: 'Yesim', sub: { en: 'compare the plans', th: 'เทียบแพ็กเกจ' }, label: { en: 'See Yesim', th: 'ดู Yesim' }, url: 'https://yesim.tpk.mx/LH3SOLQR' },
];

/** Deal tile photos from Wikimedia Commons (3 Dec): author + licence shown under 'Photo credits' at the foot of the Deals tab. */
export const PHOTO_CREDITS: { id: string; who: string; lic: string; url: string }[] = [
  { id: 'tdac', who: "Jarcje", lic: "CC BY-SA 3.0", url: "https://commons.wikimedia.org/wiki/File:Passports_bangkok_airport.jpg" },
  { id: 'touts', who: "User:Mattes", lic: "Public domain", url: "https://commons.wikimedia.org/wiki/File:Main_Taxicab_stand_of_Suvarnabhumi_Airport.JPG" },
  { id: 'sim', who: "Sry85", lic: "CC BY-SA 4.0", url: "https://commons.wikimedia.org/wiki/File:AIS_shop_at_Icon_Siam.jpg" },
  { id: 'money', who: "Chainwit.", lic: "CC BY-SA 4.0", url: "https://commons.wikimedia.org/wiki/File:ATM_machines_in_Siam_Paragon.jpg" },
  { id: 'todo', who: "Fabio Achilli from Milano, Italy", lic: "CC BY 2.0", url: "https://commons.wikimedia.org/wiki/File:Bangkok,_Chao_Phraya_Express_Boat_(6223055781).jpg" },
  { id: 'kkday', who: "No(0)GoodNamesLeft", lic: "CC BY-SA 4.0", url: "https://commons.wikimedia.org/wiki/File:(02g)_Damnoen_Saduak_Floating_Market_(NgnL)-07549.jpg" },
  { id: 'spa', who: "Tara Angkor Hotel", lic: "CC BY 2.0", url: "https://commons.wikimedia.org/wiki/File:Classical_Thai_Massage_at_Tara_Angkor_Hotel_(5918685202).jpg" },
  { id: 'nakhon', who: "Dharmadana", lic: "CC BY 4.0", url: "https://commons.wikimedia.org/wiki/File:Emsphere_21-12-2023_(1).jpg" },
  { id: 'grab', who: "Chainwit.", lic: "CC BY-SA 4.0", url: "https://commons.wikimedia.org/wiki/File:Grab_Delivery_Driver_on_Bangkok_Road.jpg" },
  { id: 'bolt', who: "Adam Jones", lic: "CC BY-SA 2.0", url: "https://commons.wikimedia.org/wiki/File:Night_Scene_along_Sukhumvit_Road.jpg" },
  { id: 'pattaya', who: "Vyacheslav Argenberg", lic: "CC BY 4.0", url: "https://commons.wikimedia.org/wiki/File:Pattaya_Beach,_Trees,_Thailand.jpg" },
  { id: 'mrt', who: "Phornlert.gp", lic: "CC BY-SA 4.0", url: "https://commons.wikimedia.org/wiki/File:MRT_BLUE_LINE_EMU-BLE.jpg" },
  { id: 'ev-gaysorn', who: "Wpcpey", lic: "CC BY-SA 4.0", url: "https://commons.wikimedia.org/wiki/File:Gaysorn_Atrium_Gallery_201801.jpg" },
  { id: 'ev-onebkk', who: "Magnamonkun", lic: "CC0", url: "https://commons.wikimedia.org/wiki/File:Parade_at_One_Bangkok-2024-11-23.jpg" },
  { id: 'ev-tree', who: "Jianhui67", lic: "CC BY-SA 3.0", url: "https://commons.wikimedia.org/wiki/File:Christmas_Tree_outside_CentralWorld.jpg" },
  { id: 'ev-countdown', who: "Nik Cyclist from Bangkok, Thailand", lic: "CC BY 2.0", url: "https://commons.wikimedia.org/wiki/File:Bangkok_New_Year_2013_(8333497020).jpg" },
  { id: 'bkk-night', who: "Benh LIEU SONG", lic: "CC BY-SA 3.0", url: "https://commons.wikimedia.org/wiki/File:Bangkok_Night_Wikimedia_Commons.jpg" },
  { id: 'ride', who: "Khaosaming", lic: "CC BY-SA 3.0", url: "https://commons.wikimedia.org/wiki/File:Suvarnabhumi_Airport_Terminal_Building_Departures_Level.jpg" },
  { id: 'day-ayutthaya', who: "Stefan Fussan", lic: "CC BY-SA 3.0", url: "https://commons.wikimedia.org/wiki/File:Ayutthaya_-_Wat_Chai_Watthanaram_-_0075.jpg" },
  { id: 'day-huahin', who: "Jr8825", lic: "CC BY-SA 3.0", url: "https://commons.wikimedia.org/wiki/File:Hua_Hin_railway_station_2.jpg" },
  { id: 'day-khaoyai', who: "Jtri at Dutch Wikipedia", lic: "CC BY-SA 3.0", url: "https://commons.wikimedia.org/wiki/File:Khao_Yai_national_park_-_Heo_Suwat_waterfall.jpg" },
  { id: 'day-kanchanaburi', who: "Pulperm Phungprachit", lic: "CC BY-SA 4.0", url: "https://commons.wikimedia.org/wiki/File:Erawan_Waterfall_-_Kanchanaburi_01.jpg" },
];

/** v2 (3 Dec, founder: "full bleed, less text, attention where travellers click"): the four money cards that lead the tab.
 *  The gold pill goes straight to the partner (affiliate links keep sub_id); the eSIM pill opens the 3-option sheet; the spa pill opens its sheet. */
export const MONEY: { id: string; photo: string; title: Lt; chip: Lt; cta: Lt; direct: boolean }[] = [
  { id: 'esim', photo: T + 'airalo.webp', title: { en: 'Thailand eSIM', th: 'eSIM สำหรับไทย' }, chip: { en: 'from US$2.99', th: 'เริ่ม US$2.99' }, cta: { en: 'Get eSIM', th: 'รับ eSIM' }, direct: false },
  { id: 'pickup', photo: T + 'welcomepickups.webp', title: { en: 'Airport pickup', th: 'รถรับที่สนามบิน' }, chip: { en: 'Fixed price', th: 'ราคาคงที่' }, cta: { en: 'Book pickup', th: 'จองรถรับ' }, direct: true },
  { id: 'pass', photo: T + 'tagthai-hero.webp', title: { en: 'Bangkok Pass', th: 'บัตรเที่ยวกรุงเทพฯ' }, chip: { en: 'from ฿2,590', th: 'เริ่ม ฿2,590' }, cta: { en: 'See pass', th: 'ดูพาส' }, direct: true },
  { id: 'spa', photo: T + 'deal-spa.webp', title: { en: 'Facial + foot massage', th: 'ทรีตเมนต์หน้า + นวดเท้า' }, chip: { en: '฿2,250 + free ampoule', th: '฿2,250 แถมแอมพูล' }, cta: { en: 'See deal', th: 'ดูดีล' }, direct: false },
];
