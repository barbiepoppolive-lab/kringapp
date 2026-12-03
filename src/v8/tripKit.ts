/**
 * Trip Kit (Deals tab, 3 Dec 2026): a four-stage timeline for a Bangkok trip. Every number below comes from
 * bus/drop/deals_3dec/data/RESEARCH.md or coupons.json (3 Dec 2026). Nothing is invented; where a price is not verified the card says nothing about it.
 * Cashback chips: only where CASHBACK_RULES.md allows it (Kiwitaxi). Kring has no Kiwitaxi link yet, so no card carries `cashback` today.
 */
export type Stage = 'before' | 'landing' | 'city' | 'last';
export type Lt = { en: string; th: string };
export interface KitCard {
  id: string; stage: Stage; icon: string; photo?: string;
  title: Lt; what: Lt; price?: Lt; note?: Lt;
  cta?: { label: Lt; url: string; affiliate: boolean } | null;   // null + soon = "coming soon"; undefined = a tip only ("Got it")
  soon?: boolean; cashback?: boolean;
  codes?: { service_key: string; provider: string; code?: string }[];            // coupon rows to show as "Copy code" chips
  ask?: Lt;                                                       // the prefilled hello to a Thai local
}
export const STAGES: { id: Stage; title: Lt }[] = [
  { id: 'before', title: { en: 'Before you fly', th: 'ก่อนบิน' } },
  { id: 'landing', title: { en: 'Landing day', th: 'วันที่ลงเครื่อง' } },
  { id: 'city', title: { en: 'In the city', th: 'ในเมือง' } },
  { id: 'last', title: { en: 'Last day', th: 'วันสุดท้าย' } },
];
const T = 'https://tdac.immigration.go.th';
export const KIT: KitCard[] = [
  { id: 'esim', stage: 'before', icon: 'esim', photo: 'airalo',
    title: { en: 'Thailand eSIM', th: 'eSIM สำหรับไทย' },
    what: { en: 'Data the moment you land. Data only, no Thai phone number.', th: 'มีเน็ตใช้ทันทีที่ลงเครื่อง ใช้ได้เฉพาะอินเทอร์เน็ต ไม่มีเบอร์โทรไทย' },
    price: { en: 'Airalo unlimited 7 days US$20 · Saily from US$2.99 (1 GB, 7 days)', th: 'Airalo เน็ตไม่อั้น 7 วัน US$20 · Saily เริ่มต้น US$2.99 (1 GB, 7 วัน)' },
    cta: { label: { en: 'See Airalo plans', th: 'ดูแพ็กเกจ Airalo' }, url: 'https://airalo.tpk.mx/nlhtRbJg', affiliate: true },
    ask: { en: 'Hi! Is US$20 for a 7 day unlimited eSIM a fair price?', th: 'สวัสดี eSIM เน็ตไม่อั้น 7 วัน ราคา US$20 โอเคไหม' } },
  { id: 'tdac', stage: 'before', icon: 'form',
    title: { en: 'TDAC arrival card', th: 'บัตรขาเข้า TDAC' },
    what: { en: 'The free official form. Send it 3 days before you land.', th: 'แบบฟอร์มทางการที่ฟรี ส่งก่อนถึงไทย 3 วัน' },
    price: { en: 'Free. Copycat sites charge US$20 to $90.', th: 'ฟรี เว็บปลอมคิด US$20 ถึง $90' },
    cta: { label: { en: 'Open the official site', th: 'เปิดเว็บทางการ' }, url: T, affiliate: false } },
  { id: 'pickup', stage: 'before', icon: 'car', photo: 'welcomepickups',
    title: { en: 'Airport pickup, fixed price', th: 'รถรับที่สนามบิน ราคาคงที่' },
    what: { en: 'A driver waits at arrivals. Book on the website, not the app.', th: 'คนขับรออยู่ที่ผู้โดยสารขาเข้า จองผ่านเว็บ ไม่ใช่แอป' },
    price: { en: 'Price fixed before you book. Touts in arrivals overcharge 200 to 600 baht.', th: 'ราคาคงที่ก่อนจอง พ่อค้าในโถงขาเข้าเก็บเกินไป 200 ถึง 600 บาท' },
    cta: { label: { en: 'Book a pickup', th: 'จองรถรับ' }, url: 'https://tpk.mx/BnsZgC2u', affiliate: true } },
  { id: 'touts', stage: 'landing', icon: 'shield',
    title: { en: 'Skip the airport touts', th: 'เลี่ยงพ่อค้าในสนามบิน' },
    what: { en: 'Use the official taxi queue on level 1, or the Grab / Bolt pickup on level 1 near Gates 3 and 4.', th: 'ใช้คิวแท็กซี่ทางการชั้น 1 หรือจุดรับ Grab / Bolt ชั้น 1 ใกล้ประตู 3 และ 4' },
    price: { en: 'Meter taxi adds 50 baht airport surcharge plus tolls. Flat rates in arrivals cost 200 to 600 baht more.', th: 'แท็กซี่มิเตอร์บวกค่าสนามบิน 50 บาทและค่าทางด่วน ราคาเหมาในโถงขาเข้าแพงกว่า 200 ถึง 600 บาท' },
    note: { en: 'Bolt: new account gets 60% off the first ride, up to 75 baht (see Promotions in the app).', th: 'Bolt: บัญชีใหม่ลด 60% เที่ยวแรก สูงสุด 75 บาท (ดูที่ Promotions ในแอป)' },
    codes: [{ service_key: 'ride_hailing', provider: 'Grab Thailand', code: 'HELLO' }],
    ask: { en: 'Hi! Is a 50 baht airport surcharge normal for a taxi from the airport?', th: 'สวัสดี แท็กซี่จากสนามบินบวกค่าสนามบิน 50 บาท ปกติใช่ไหม' } },
  { id: 'sim', stage: 'landing', icon: 'sim',
    title: { en: 'Tourist SIM at the airport', th: 'ซิมนักท่องเที่ยวที่สนามบิน' },
    what: { en: 'Gives you a Thai number. Bring your passport.', th: 'ได้เบอร์โทรไทย พกพาสปอร์ตไปด้วย' },
    price: { en: 'AIS 499 baht for 8 days · True 449 baht for 8 days', th: 'AIS 499 บาท 8 วัน · True 449 บาท 8 วัน' },
    ask: { en: 'Hi! Is ฿499 a fair price for an AIS tourist SIM?', th: 'สวัสดี ซิมนักท่องเที่ยว AIS ราคา ฿499 โอเคไหม' } },
  { id: 'money', stage: 'landing', icon: 'baht',
    title: { en: 'Money tips', th: 'เคล็ดลับเรื่องเงิน' },
    what: { en: 'Exchange at SuperRich or Vasu in town, not at airport counters. Withdraw once and decline the ATM’s own conversion.', th: 'แลกเงินที่ SuperRich หรือ Vasu ในเมือง ไม่ใช่เคาน์เตอร์สนามบิน ถอนครั้งเดียว และปฏิเสธการแปลงสกุลเงินของตู้ ATM' },
    price: { en: 'Foreign-card ATM fee: 250 baht Visa, 350 baht Mastercard per withdrawal.', th: 'ค่าธรรมเนียมตู้ ATM บัตรต่างประเทศ: Visa 250 บาท, Mastercard 350 บาท ต่อครั้ง' },
    ask: { en: 'Hi! Is a 250 baht ATM fee normal for a foreign card?', th: 'สวัสดี ค่าธรรมเนียมตู้ ATM 250 บาทสำหรับบัตรต่างประเทศ ปกติใช่ไหม' } },
  { id: 'pass', stage: 'city', icon: 'ticket', photo: 'tagthai-hero',
    title: { en: 'TAGTHAi Bangkok Pass', th: 'TAGTHAi Bangkok Pass' },
    what: { en: '5 top spots in 3 days.', th: '5 สถานที่เด็ดใน 3 วัน' },
    price: { en: 'from ฿2,590', th: 'เริ่มต้น ฿2,590' },
    cta: { label: { en: 'See the pass', th: 'ดูพาส' }, url: 'https://www.tagthai.com/pass/bangkok-day-pass?affid=kringbkk&utm_campaign=kringbkk&utm_medium=affiliate&utm_source=kringbkk&utmid=54&utm_content=Kring-deals', affiliate: true },
    ask: { en: 'Hi! Is ฿2,590 a good price for the TAGTHAi Bangkok Pass?', th: 'สวัสดี TAGTHAi Bangkok Pass ราคา ฿2,590 โอเคไหม' } },
  { id: 'todo', stage: 'city', icon: 'ticket', photo: 'klook',
    title: { en: 'Things to do', th: 'สิ่งที่ควรทำ' },
    what: { en: 'Tickets, passes and boats. New to Trip.com? 5% off tours and attraction tickets.', th: 'ตั๋ว พาส และเรือ ผู้ใช้ Trip.com ใหม่ลด 5% ทัวร์และตั๋วสถานที่ท่องเที่ยว' },
    price: { en: 'Chao Phraya orange-flag boat: flat 18 baht', th: 'เรือด่วนเจ้าพระยาธงส้ม: เหมา 18 บาท' },
    cta: { label: { en: 'See ideas', th: 'ดูไอเดีย' }, url: 'https://klook.tpk.mx/w8u5zsYQ', affiliate: true },
    ask: { en: 'Hi! Is 18 baht the right fare for the Chao Phraya orange-flag boat?', th: 'สวัสดี เรือด่วนเจ้าพระยาธงส้ม 18 บาท ราคานี้ถูกต้องไหม' } },
  { id: 'buffet', stage: 'city', icon: 'fork',
    title: { en: 'Hotel buffets, 2 for 1', th: 'บุฟเฟ่ต์โรงแรม 2 จ่าย 1' },
    what: { en: 'Hungry Hub and Eatigo hotel buffet deals in Bangkok.', th: 'ดีลบุฟเฟ่ต์โรงแรมในกรุงเทพฯ จาก Hungry Hub และ Eatigo' },
    price: { en: 'Landmark Bangkok breakfast buffet: about 850 baht each when two book, not 1,700 baht. Eatigo: 10% to 50% off by time slot.', th: 'บุฟเฟ่ต์เช้า The Landmark Bangkok: ประมาณ 850 บาทต่อคนเมื่อจอง 2 ท่าน แทน 1,700 บาท Eatigo: ลด 10% ถึง 50% ตามช่วงเวลา' },
    cta: { label: { en: 'See the deals', th: 'ดูดีล' }, url: 'https://web.hungryhub.com/en/bangkok/web', affiliate: false },
    ask: { en: 'Hi! Is a hotel breakfast buffet at 850 baht each a fair price?', th: 'สวัสดี บุฟเฟ่ต์เช้าโรงแรมคนละ 850 บาท โอเคไหม' } },
  { id: 'pattaya', stage: 'city', icon: 'car',
    title: { en: 'Pattaya and the islands', th: 'พัทยาและเกาะ' },
    what: { en: 'A fixed-fare car to Pattaya, and trains, buses and ferries for the islands.', th: 'รถเหมาราคาคงที่ไปพัทยา และรถไฟ รถบัส เรือข้ามฟากสำหรับไปเกาะ' },
    price: { en: 'Pattaya sedans post 1,000 to 1,100 baht, tolls included. Quotes by app run 1,200 to 1,500 baht plus tolls.', th: 'รถเก๋งไปพัทยาประกาศ 1,000 ถึง 1,100 บาท รวมค่าทางด่วน ราคาจากแอปอยู่ที่ 1,200 ถึง 1,500 บาท ยังไม่รวมค่าทางด่วน' },
    cta: null, soon: true,
    ask: { en: 'Hi! Is 1,000 baht a fair price for a car from Bangkok to Pattaya?', th: 'สวัสดี รถจากกรุงเทพฯ ไปพัทยา 1,000 บาท โอเคไหม' } },
  { id: 'bags', stage: 'last', icon: 'bag', photo: 'radicalstorage',
    title: { en: 'Leave your bags', th: 'ฝากกระเป๋า' },
    what: { en: 'Short-term bag storage between checkout and your flight.', th: 'ฝากกระเป๋าระยะสั้นระหว่างเช็กเอาต์กับเวลาขึ้นเครื่อง' },
    cta: { label: { en: 'Find a spot', th: 'หาที่ฝาก' }, url: 'https://radicalstorage.tpk.mx/RsPrWtrl', affiliate: true } },
  { id: 'ride', stage: 'last', icon: 'car', photo: 'welcomepickups',
    title: { en: 'Ride back to the airport', th: 'รถกลับสนามบิน' },
    what: { en: 'Book it the night before so you are not hunting for a cab.', th: 'จองไว้คืนก่อน จะได้ไม่ต้องไล่หาแท็กซี่' },
    price: { en: 'Price fixed before you book.', th: 'ราคาคงที่ก่อนจอง' },
    cta: { label: { en: 'Book a ride', th: 'จองรถ' }, url: 'https://tpk.mx/BnsZgC2u', affiliate: true } },
];

/** "Bangkok deals" for members who live here: only coupon rows from coupons.json that a local can use (Grab, Hungry Hub, Eatigo, Trip.com attractions). */
export const LOCAL_DEALS: { service_key: string; provider: string }[] = [
  { service_key: 'ride_hailing', provider: 'Grab Thailand' }, { service_key: 'food', provider: 'Grab Thailand' },
  { service_key: 'food', provider: 'Hungry Hub' }, { service_key: 'food', provider: 'Eatigo' }, { service_key: 'attractions', provider: 'Trip.com' },
];

export interface TripDates { arrive: string; depart: string }   // YYYY-MM-DD
export const validDates = (d: Partial<TripDates> | null | undefined): d is TripDates =>
  !!d && /^\d{4}-\d{2}-\d{2}$/.test(d.arrive || '') && /^\d{4}-\d{2}-\d{2}$/.test(d.depart || '') && d.depart! >= d.arrive!;
const day = (s: string) => Math.floor(Date.parse(s + 'T00:00:00Z') / 864e5);
/** Which stage the traveller is in now (before arrival, in Bangkok, last day, or past). */
export function stageNow(d: TripDates, now = new Date()): Stage | 'past' {
  const t = Math.floor(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) / 864e5), a = day(d.arrive), z = day(d.depart);
  if (t < a) return 'before'; if (t === a) return 'landing'; if (t < z) return 'city'; if (t === z) return 'last'; return 'past';
}
/** Notification hook (design only, nothing is sent): the kit items due today for a trip, from the dates. Each item has a day offset to arrival (negative = before) or to departure. */
const DUE: Record<string, { from: 'arrive' | 'depart'; offset: number }> = {
  tdac: { from: 'arrive', offset: -3 }, esim: { from: 'arrive', offset: -7 }, pickup: { from: 'arrive', offset: -7 },
  touts: { from: 'arrive', offset: -1 }, sim: { from: 'arrive', offset: -1 }, money: { from: 'arrive', offset: -1 },
  pass: { from: 'arrive', offset: 0 }, todo: { from: 'arrive', offset: 0 }, buffet: { from: 'arrive', offset: 1 }, pattaya: { from: 'arrive', offset: 1 },
  bags: { from: 'depart', offset: -1 }, ride: { from: 'depart', offset: -2 },
};
export function kitDue(d: TripDates, done: string[], now = new Date()): string[] {
  const t = Math.floor(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) / 864e5);
  return KIT.filter((c) => {
    if (done.includes(c.id) || c.soon) return false;
    const r = DUE[c.id]; if (!r) return false;
    return t >= day(r.from === 'arrive' ? d.arrive : d.depart) + r.offset && t <= day(d.depart);
  }).map((c) => c.id);
}
/** Is the build on the test site (never on kringapp.com)? Test-only switches ?kd=dates | nodates | local. */
export const testHost = (): boolean => { try { return !/(^|\.)kringapp\.com$/.test(location.hostname); } catch { return false; } };
export const kitDemo = (): string => { try { return testHost() ? new URLSearchParams(location.search).get('kd') || '' : ''; } catch { return ''; } };
