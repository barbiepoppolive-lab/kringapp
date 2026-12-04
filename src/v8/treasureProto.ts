/**
 * Treasure 3D prototype (4 Dec 2026, branch treasure-3d-proto, NOT LIVE). Money-first: every card leads to a booking Kring earns on.
 * Links are the exact affiliate links already in tripKit.ts / dealsHome.ts. Prices are the existing deal data only (tripKit.ts, dealsHome.ts):
 *  - eSIM: the code only has US$ prices (Saily from US$2.99, Airalo 7 days unlimited US$20); no baht price exists, so none is invented.
 *  - Airport pickup: the code has no fare, only "touts charge ฿200 to ฿600 more"; that is what the card shows.
 *  - Pattaya: local fixed-fare sedans post ฿1,000 to ฿1,100 with tolls (tripKit.ts, comparison line). Hua Hin: no product in the code.
 */
import type { Lt } from './tripKit';

export interface WalletCard {
  id: string; photo: string; pos?: string;
  title: Lt; price: Lt; priceNote: Lt; line: Lt;
  book: { label: Lt; url: string };
  alt?: { label: Lt; url: string };
}
const T = 'media/trip/';
export const WALLET: WalletCard[] = [
  { id: 'esim', photo: T + 'airalo.webp', pos: '50% 30%',
    title: { en: 'Thailand eSIM', th: 'eSIM สำหรับไทย' },
    price: { en: 'from US$2.99', th: 'เริ่ม US$2.99' }, priceNote: { en: 'Saily · 1 GB, 7 days', th: 'Saily · 1 GB 7 วัน' },
    line: { en: 'Online the moment you land. Data only.', th: 'ลงเครื่องปุ๊บ ออนไลน์ได้เลย เฉพาะอินเทอร์เน็ต' },
    book: { label: { en: 'Book eSIM', th: 'จอง eSIM' }, url: 'https://saily.tpk.mx/G1or8izA' },
    alt: { label: { en: 'Airalo unlimited 7 days US$20', th: 'Airalo เน็ตไม่อั้น 7 วัน US$20' }, url: 'https://airalo.tpk.mx/nlhtRbJg' } },
  { id: 'pickup', photo: T + 'welcomepickups.webp', pos: '50% 35%',
    title: { en: 'Airport pickup', th: 'รถรับที่สนามบิน' },
    price: { en: 'Fixed price', th: 'ราคาคงที่' }, priceNote: { en: 'Touts charge ฿200–฿600 more', th: 'พ่อค้าในสนามบินแพงกว่า ฿200–฿600' },
    line: { en: 'Your driver waits at arrivals with your name.', th: 'คนขับรอที่ขาเข้าพร้อมป้ายชื่อคุณ' },
    book: { label: { en: 'Book pickup', th: 'จองรถรับ' }, url: 'https://kiwitaxi.tpk.mx/qu5KO4vP' } },
  { id: 'pattaya', photo: T + 'deal-pattaya.webp', pos: '50% 55%',
    title: { en: 'Bangkok → Pattaya', th: 'กรุงเทพฯ → พัทยา' },
    price: { en: '฿1,000–฿1,100', th: '฿1,000–฿1,100' }, priceNote: { en: 'Fixed fare, tolls included', th: 'ราคาเหมา รวมทางด่วน' },
    line: { en: 'Private car to the beach. Price shown before you book.', th: 'รถส่วนตัวถึงทะเล เห็นราคาก่อนจอง' },
    book: { label: { en: 'Book transfer', th: 'จองรถ' }, url: 'https://kiwitaxi.tpk.mx/qu5KO4vP' } },
];

/** Locals' picks: real, public, non-hidden Ask BKK answers (kr8_ask_answers), each with a matching affiliate product already in the code.
 *  The first name and photo show only for face-checked members who said promo_ok; the photo is never stored in the repo (it comes from the app). */
export interface LocalPick { answerId: string; name: string; quote: Lt; translated: boolean; photo: string; title: Lt; price: Lt; book: Lt; url: string }
export const LOCAL_PICKS: LocalPick[] = [
  { answerId: '13ecd1dc-fecf-4bd3-b027-f356b091807b', name: 'Reaper', translated: true,
    quote: { en: 'Memorial Bridge. I love the view of the Chao Phraya.', th: 'สะพานพุทธครับ ผมชอบดูวิวแม่น้ำเจ้าพระยา' },
    photo: T + 'deal-todo.webp', title: { en: 'Chao Phraya by boat', th: 'ล่องเจ้าพระยา' }, price: { en: 'Boat ฿18', th: 'เรือ ฿18' },
    book: { en: 'Book', th: 'จอง' }, url: 'https://klook.tpk.mx/w8u5zsYQ' },
  { answerId: '6964b975-cdd5-405a-a495-f2fbf31094b7', name: 'Nut', translated: true,
    quote: { en: 'Siam. So much to see, and so easy to get around.', th: 'สยาม เพราะเป็นจุดที่มีสถานที่เที่ยวและเดินชมได้หลายอย่างและเดินทางสะดวกมากครับ' },
    photo: T + 'tagthai-hero.webp', title: { en: 'Bangkok Pass · 5 spots', th: 'บัตรเที่ยวกรุงเทพฯ · 5 ที่' }, price: { en: 'from ฿2,590', th: 'เริ่ม ฿2,590' },
    book: { en: 'Book', th: 'จอง' }, url: 'https://www.tagthai.com/pass/bangkok-day-pass?affid=kringbkk&utm_campaign=kringbkk&utm_medium=affiliate&utm_source=kringbkk&utmid=54&utm_content=Kring-deals' },
];

/** Bangkok this week: each event paired with one bookable product from the code (the river countdown → the Klook river link; the rest → TAGTHAi). */
export const EV_PAIR: Record<string, { title: Lt; price: Lt; url: string }> = (() => {
  const pass = { title: { en: 'Bangkok Pass', th: 'บัตรเที่ยวกรุงเทพฯ' }, price: { en: 'from ฿2,590', th: 'เริ่ม ฿2,590' }, url: LOCAL_PICKS[1].url };
  const boat = { title: { en: 'River by boat', th: 'ล่องเรือเจ้าพระยา' }, price: { en: 'Boat ฿18', th: 'เรือ ฿18' }, url: LOCAL_PICKS[0].url };
  return { 'river-countdown': boat, 'onebkk-market': pass, 'danish-bazaar': pass, 'xmas-festival': pass, '12-pubs': pass };
})();
