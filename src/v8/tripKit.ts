/**
 * Trip Kit (Deals tab, 3 Dec 2026): a four-stage timeline for a Bangkok trip. Every number below comes from
 * bus/drop/deals_3dec/data/RESEARCH.md or coupons.json (3 Dec 2026). Nothing is invented; where a price is not verified the card says nothing about it.
 * No cashback and no member payouts (founder decision 148): Kring keeps the commission; the inviter gets Rings per confirmed booking (m294).
 */
export type Stage = 'before' | 'landing' | 'city' | 'last';
export type Lt = { en: string; th: string };
export interface KitCard {
  id: string; stage: Stage; icon: string; photo?: string;
  title: Lt; chip: Lt; what: Lt; price?: Lt; note?: Lt;
  cta?: { label: Lt; url: string; affiliate: boolean } | null;   // null + soon = "coming soon"; undefined = a tip only ("Got it")
  soon?: boolean;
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
    title: { en: 'Thailand eSIM', th: 'eSIM สำหรับไทย' }, chip: { en: 'from US$2.99', th: 'เริ่มต้น US$2.99' },
    what: { en: 'Data only, no Thai phone number.', th: 'เฉพาะอินเทอร์เน็ต ไม่มีเบอร์โทรไทย' },
    price: { en: 'Airalo unlimited 7 days US$20. Saily 1 GB, 7 days US$2.99.', th: 'Airalo เน็ตไม่อั้น 7 วัน US$20 Saily 1 GB 7 วัน US$2.99' },
    cta: { label: { en: 'See Airalo plans', th: 'ดูแพ็กเกจ Airalo' }, url: 'https://airalo.tpk.mx/nlhtRbJg', affiliate: true },
    ask: { en: 'Hi! Is US$20 for a 7 day unlimited eSIM a fair price?', th: 'สวัสดี eSIM เน็ตไม่อั้น 7 วัน ราคา US$20 โอเคไหม' } },
  { id: 'tdac', stage: 'before', icon: 'form',
    title: { en: 'TDAC arrival card', th: 'บัตรขาเข้า TDAC' }, chip: { en: 'Free', th: 'ฟรี' },
    what: { en: 'Send it 3 days before you land.', th: 'ส่งก่อนถึงไทย 3 วัน' },
    price: { en: 'Copycat sites charge US$20 to $90.', th: 'เว็บปลอมคิด US$20 ถึง $90' },
    cta: { label: { en: 'Open the official site', th: 'เปิดเว็บทางการ' }, url: T, affiliate: false } },
  { id: 'pickup', stage: 'before', icon: 'car', photo: 'welcomepickups',
    title: { en: 'Airport pickup', th: 'รถรับที่สนามบิน' }, chip: { en: 'Fixed price', th: 'ราคาคงที่' },
    what: { en: 'A Kiwitaxi driver waits at arrivals. Book on the website.', th: 'คนขับ Kiwitaxi รอที่ขาเข้า จองผ่านเว็บ' },
    price: { en: 'Touts in arrivals charge 200 to 600 baht more.', th: 'พ่อค้าในโถงขาเข้าแพงกว่า 200 ถึง 600 บาท' },
    cta: { label: { en: 'Book a pickup', th: 'จองรถรับ' }, url: 'https://kiwitaxi.tpk.mx/qu5KO4vP', affiliate: true } },
  { id: 'touts', stage: 'landing', icon: 'shield',
    title: { en: 'Skip the airport touts', th: 'เลี่ยงพ่อค้าในสนามบิน' }, chip: { en: '฿50 surcharge', th: 'ค่าสนามบิน ฿50' },
    what: { en: 'Official taxi queue, level 1. Grab / Bolt pickup, level 1, near Gates 3 and 4.', th: 'คิวแท็กซี่ทางการ ชั้น 1 จุดรับ Grab / Bolt ชั้น 1 ใกล้ประตู 3 และ 4' },
    price: { en: 'Meter taxi: 50 baht surcharge plus tolls. Flat rates cost 200 to 600 baht more.', th: 'แท็กซี่มิเตอร์: ค่าสนามบิน 50 บาทและค่าทางด่วน ราคาเหมาแพงกว่า 200 ถึง 600 บาท' },
    note: { en: 'Bolt: a new account gets up to 75 baht off the first ride (see Promotions in the app).', th: 'Bolt: บัญชีใหม่ลดสูงสุด 75 บาทในเที่ยวแรก (ดู Promotions ในแอป)' },
    codes: [{ service_key: 'ride_hailing', provider: 'Grab Thailand', code: 'HELLO' }],
    ask: { en: 'Hi! Is a 50 baht airport surcharge normal for a taxi from the airport?', th: 'สวัสดี แท็กซี่จากสนามบินบวกค่าสนามบิน 50 บาท ปกติใช่ไหม' } },
  { id: 'sim', stage: 'landing', icon: 'sim',
    title: { en: 'Tourist SIM', th: 'ซิมนักท่องเที่ยว' }, chip: { en: 'from ฿449', th: 'เริ่มต้น ฿449' },
    what: { en: 'Gives you a Thai number. Bring your passport.', th: 'ได้เบอร์โทรไทย พกพาสปอร์ต' },
    price: { en: 'AIS ฿499 for 8 days. True ฿449 for 8 days.', th: 'AIS ฿499 8 วัน True ฿449 8 วัน' },
    ask: { en: 'Hi! Is ฿499 a fair price for an AIS tourist SIM?', th: 'สวัสดี ซิมนักท่องเที่ยว AIS ราคา ฿499 โอเคไหม' } },
  { id: 'money', stage: 'landing', icon: 'baht',
    title: { en: 'Money tips', th: 'เคล็ดลับเรื่องเงิน' }, chip: { en: 'ATM fee ฿250', th: 'ค่า ATM ฿250' },
    what: { en: 'Exchange in town (SuperRich, Vasu), not at the airport. Decline the ATM’s own conversion.', th: 'แลกเงินในเมือง (SuperRich, Vasu) ไม่ใช่ที่สนามบิน ปฏิเสธการแปลงสกุลเงินของ ATM' },
    price: { en: 'Foreign-card ATM fee: 250 baht Visa, 350 baht Mastercard.', th: 'ค่า ATM บัตรต่างประเทศ: Visa 250 บาท Mastercard 350 บาท' },
    ask: { en: 'Hi! Is a 250 baht ATM fee normal for a foreign card?', th: 'สวัสดี ค่าธรรมเนียมตู้ ATM 250 บาทสำหรับบัตรต่างประเทศ ปกติใช่ไหม' } },
  { id: 'pass', stage: 'city', icon: 'ticket', photo: 'tagthai-hero',
    title: { en: 'TAGTHAi Bangkok Pass', th: 'TAGTHAi Bangkok Pass' }, chip: { en: 'from ฿2,590', th: 'เริ่มต้น ฿2,590' },
    what: { en: '5 top spots in 3 days.', th: '5 สถานที่เด็ดใน 3 วัน' },
    cta: { label: { en: 'See the pass', th: 'ดูพาส' }, url: 'https://www.tagthai.com/pass/bangkok-day-pass?affid=kringbkk&utm_campaign=kringbkk&utm_medium=affiliate&utm_source=kringbkk&utmid=54&utm_content=Kring-deals', affiliate: true },
    ask: { en: 'Hi! Is ฿2,590 a good price for the TAGTHAi Bangkok Pass?', th: 'สวัสดี TAGTHAi Bangkok Pass ราคา ฿2,590 โอเคไหม' } },
  { id: 'todo', stage: 'city', icon: 'ticket', photo: 'klook',
    title: { en: 'Things to do', th: 'สิ่งที่ควรทำ' }, chip: { en: 'Boat ฿18', th: 'เรือ ฿18' },
    what: { en: 'Tickets, passes and boats.', th: 'ตั๋ว พาส และเรือ' },
    price: { en: 'Chao Phraya orange-flag boat: flat 18 baht. New to Trip.com: a first-booking discount on tours.', th: 'เรือด่วนเจ้าพระยาธงส้ม: เหมา 18 บาท ผู้ใช้ Trip.com ใหม่ได้ส่วนลดทัวร์ครั้งแรก' },
    cta: { label: { en: 'See ideas', th: 'ดูไอเดีย' }, url: 'https://klook.tpk.mx/w8u5zsYQ', affiliate: true },
    ask: { en: 'Hi! Is 18 baht the right fare for the Chao Phraya orange-flag boat?', th: 'สวัสดี เรือด่วนเจ้าพระยาธงส้ม 18 บาท ราคานี้ถูกต้องไหม' } },
  { id: 'buffet', stage: 'city', icon: 'fork',
    title: { en: 'Hotel buffets', th: 'บุฟเฟ่ต์โรงแรม' }, chip: { en: '฿850 each', th: 'คนละ ฿850' },
    what: { en: 'Hungry Hub and Eatigo deals in Bangkok.', th: 'ดีล Hungry Hub และ Eatigo ในกรุงเทพฯ' },
    price: { en: 'Landmark breakfast buffet: about ฿850 each for two, not ฿1,700. Eatigo: cheaper off-peak time slots.', th: 'บุฟเฟ่ต์เช้า Landmark: ประมาณ ฿850 ต่อคนเมื่อจอง 2 ท่าน แทน ฿1,700 Eatigo: ช่วงเวลานอกพีคราคาถูกลง' },
    cta: { label: { en: 'See the deals', th: 'ดูดีล' }, url: 'https://web.hungryhub.com/en/bangkok/web', affiliate: false },
    ask: { en: 'Hi! Is a hotel breakfast buffet at 850 baht each a fair price?', th: 'สวัสดี บุฟเฟ่ต์เช้าโรงแรมคนละ 850 บาท โอเคไหม' } },
  { id: 'spa', stage: 'city', icon: 'spa',
    title: { en: 'Let’s Relax Spa', th: 'Let’s Relax Spa' }, chip: { en: '฿2,250', th: '฿2,250' },
    what: { en: 'Radiance Escape: facial plus 60-minute foot massage, all branches.', th: 'Radiance Escape: ทรีตเมนต์หน้าและนวดเท้า 60 นาที ทุกสาขา' },
    price: { en: '฿2,250 (was ฿2,475) plus a free ฿440 ampoule. Until 31 Jan 2027.', th: '฿2,250 (ปกติ ฿2,475) แถมแอมพูลฟรีมูลค่า ฿440 ถึง 31 ม.ค. 2027' },
    note: { en: 'Selected services, while stocks last. Book ahead on LINE.', th: 'เฉพาะบริการที่ร่วมรายการ ขณะของมีจำนวนจำกัด จองล่วงหน้าทาง LINE' },
    cta: { label: { en: 'Book on LINE', th: 'จองทาง LINE' }, url: 'https://line.me/R/ti/p/@letsrelaxspa', affiliate: false },
    ask: { en: 'Hi! Is ฿2,250 a fair price for a facial and a 60 minute foot massage?', th: 'สวัสดี ทรีตเมนต์หน้าและนวดเท้า 60 นาที ราคา ฿2,250 โอเคไหม' } },
  { id: 'pattaya', stage: 'city', icon: 'car',
    title: { en: 'Pattaya and the islands', th: 'พัทยาและเกาะ' }, chip: { en: 'from ฿1,000', th: 'เริ่มต้น ฿1,000' },
    what: { en: 'A fixed-fare car to Pattaya. Trains, buses, ferries for the islands.', th: 'รถเหมาราคาคงที่ไปพัทยา รถไฟ รถบัส เรือไปเกาะ' },
    price: { en: 'Sedans post ฿1,000 to ฿1,100, tolls included. By app: ฿1,200 to ฿1,500 plus tolls.', th: 'รถเก๋งประกาศ ฿1,000 ถึง ฿1,100 รวมทางด่วน ราคาจากแอป ฿1,200 ถึง ฿1,500 ไม่รวมทางด่วน' },
    cta: null, soon: true,
    ask: { en: 'Hi! Is 1,000 baht a fair price for a car from Bangkok to Pattaya?', th: 'สวัสดี รถจากกรุงเทพฯ ไปพัทยา 1,000 บาท โอเคไหม' } },
  { id: 'bags', stage: 'last', icon: 'bag', photo: 'radicalstorage',
    title: { en: 'Leave your bags', th: 'ฝากกระเป๋า' }, chip: { en: 'Short stay', th: 'ฝากสั้น' },
    what: { en: 'Storage between checkout and your flight.', th: 'ฝากระหว่างเช็กเอาต์กับเวลาขึ้นเครื่อง' },
    cta: { label: { en: 'Find a spot', th: 'หาที่ฝาก' }, url: 'https://radicalstorage.tpk.mx/RsPrWtrl', affiliate: true } },
  { id: 'ride', stage: 'last', icon: 'car', photo: 'welcomepickups',
    title: { en: 'Ride to the airport', th: 'รถไปสนามบิน' }, chip: { en: 'Fixed price', th: 'ราคาคงที่' },
    what: { en: 'Book it the night before.', th: 'จองไว้คืนก่อน' },
    cta: { label: { en: 'Book a ride', th: 'จองรถ' }, url: 'https://tpk.mx/BnsZgC2u', affiliate: true } },
];

/** "Bangkok deals" for members who live here: only coupon rows from coupons.json that a local can use (Grab, Hungry Hub, Eatigo, Trip.com attractions). */
export const LOCAL_DEALS: { service_key: string; provider: string }[] = [
  { service_key: 'ride_hailing', provider: 'Grab Thailand' }, { service_key: 'food', provider: 'Grab Thailand' },
  { service_key: 'food', provider: 'Hungry Hub' }, { service_key: 'food', provider: 'Eatigo' }, { service_key: 'attractions', provider: 'Trip.com' }, { service_key: 'spa', provider: 'Let\'s Relax Spa' }, { service_key: 'spa', provider: 'Nakhon Spa Bangkok' },
];

/** Funnel revamp (4 Dec, founder: "never show percentages to travellers"): the Bangkok deals as photo tiles, one short line + a baht chip.
 *  Every line comes from the coupon row it names (coupons.json / kr8_coupons, 3 Dec research); a tile shows only when that row is live. */
export interface LocalTile { service_key: string; provider: string; code?: string; photo: string; line: Lt; chip: Lt; open?: string }
export const LOCAL_TILES: LocalTile[] = [
  { service_key: 'food', provider: 'Hungry Hub', photo: 'deal-buffet', open: 'buffet',
    line: { en: 'Landmark breakfast buffet', th: 'บุฟเฟ่ต์เช้า Landmark' }, chip: { en: '฿850 each', th: 'คนละ ฿850' } },
  { service_key: 'spa', provider: 'Let\'s Relax Spa', photo: 'deal-spa', open: 'spa',
    line: { en: 'Facial + foot massage', th: 'ทรีตเมนต์หน้า + นวดเท้า' }, chip: { en: '฿2,250', th: '฿2,250' } },
  { service_key: 'ride_hailing', provider: 'Grab Thailand', code: 'HELLO', photo: 'deal-grab', open: 'grab',
    line: { en: 'Your first Grab ride', th: 'Grab เที่ยวแรก' }, chip: { en: 'Up to ฿45 off', th: 'ลดสูงสุด ฿45' } },
  { service_key: 'ride_hailing', provider: 'Grab Thailand', code: 'HELLOBIKE', photo: 'deal-ride',
    line: { en: 'First GrabBike ride', th: 'GrabBike เที่ยวแรก' }, chip: { en: '฿30 a ride', th: 'เที่ยวละ ฿30' } },
  { service_key: 'food', provider: 'Grab Thailand', code: 'HELLO', photo: 'ev-pubs',
    line: { en: 'First GrabFood order', th: 'สั่ง GrabFood ครั้งแรก' }, chip: { en: 'Up to ฿50 off', th: 'ลดสูงสุด ฿50' } },
  { service_key: 'spa', provider: 'Nakhon Spa Bangkok', code: 'LOVESPAWEEKDAY1115', photo: 'deal-nakhon', open: 'nakhon',
    line: { en: 'Nakhon Spa weekday mornings', th: 'Nakhon Spa เช้าวันธรรมดา' }, chip: { en: 'Weekday code', th: 'โค้ดวันธรรมดา' } },
  { service_key: 'food', provider: 'Eatigo', photo: 'ev-onebkk',
    line: { en: 'Hotel buffets, quiet hours', th: 'บุฟเฟ่ต์โรงแรม ช่วงคนน้อย' }, chip: { en: 'Off-peak price', th: 'ราคาช่วงคนน้อย' } },
  { service_key: 'attractions', provider: 'Trip.com', photo: 'deal-kkday',
    line: { en: 'Trip.com tours and tickets', th: 'ทัวร์และตั๋ว Trip.com' }, chip: { en: 'New-user price', th: 'ราคาผู้ใช้ใหม่' } },
];
/** The line under a code chip, never a percentage: the curated tile line when there is one, else the coupon text without its % part. */
export function couponLine(r: { service_key: string; provider: string; code: string | null; deal_en: string; deal_th: string; saving_text_en: string }, th: boolean): string {
  const t = LOCAL_TILES.find((x) => x.provider === r.provider && x.service_key === r.service_key && (!x.code || x.code === r.code));
  if (t) return `${th ? t.chip.th : t.chip.en} · ${th ? t.line.th : t.line.en}`;
  const raw = th ? r.deal_th : r.saving_text_en || r.deal_en;
  return /%/.test(raw) ? (th ? 'โค้ดสมาชิก' : 'Member code') : raw;
}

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
  spa: { from: 'arrive', offset: 1 }, pass: { from: 'arrive', offset: 0 }, todo: { from: 'arrive', offset: 0 }, buffet: { from: 'arrive', offset: 1 }, pattaya: { from: 'arrive', offset: 1 },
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
export const testHost = (): boolean => { try { if (localStorage.getItem('kr8_qa_live') === '1') return false; return !/(^|\.)kringapp\.com$/.test(location.hostname); } catch { return false; } };   // kr8_qa_live: test-site screenshots exactly as production shows them
export const kitDemo = (): string => { try { return testHost() ? new URLSearchParams(location.search).get('kd') || '' : ''; } catch { return ''; } };
/** Test-site trip dates per switch: dates = 12–19 Dec (before the trip) · landed = arriving today (arrival-day local) · day24 = day 24 of 30 (extension nudge). */
export function demoDates(demo: string, now = new Date()): TripDates | null {
  const t = Math.floor((now.getTime() + 7 * 3600e3) / 864e5);   // Bangkok date
  const iso = (n: number) => new Date(n * 864e5).toISOString().slice(0, 10);
  if (demo === 'dates' || demo === 'open') return { arrive: '2026-12-12', depart: '2026-12-19' };
  if (demo === 'landed') return { arrive: iso(t), depart: iso(t + 9) };
  if (demo === 'day24') return { arrive: iso(t - 23), depart: iso(t + 5) };
  return null;
}
export const demoHasDates = (demo: string) => demo === 'dates' || demo === 'open' || demo === 'landed' || demo === 'day24';
