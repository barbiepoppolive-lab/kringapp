/**
 * Onboarding v2 F (switch onb_v2_qbank, 5 Dec). A first visit to the landing gets a light Bangkok This-or-That from this small bank
 * instead of the day's database question (Ploy test F13: the first question she saw was about couple fights, with a couple hugging).
 * Rules: no couples, no fights, no dating, nothing food-first; both photos are already in public/media/places and match the words.
 * A bank pick is never cast as a vote (live: false) and never claims what "most of Bangkok" picked (it has no votes behind it).
 * No database rows: the list lives here.
 */
import type { TotPublic } from './tot2';

export type BankQ = { q_th: string; q_en: string; a_th: string; a_en: string; b_th: string; b_en: string; a_img: string; b_img: string };
export const TOT_BANK: BankQ[] = [
  { q_th: 'ไปทำงาน: BTS หรือ วินมอไซค์?', q_en: 'Getting to work: BTS or motorbike taxi?', a_th: 'BTS', a_en: 'BTS', b_th: 'วินมอไซค์', b_en: 'Motorbike taxi', a_img: 'tot-bts.jpg', b_img: 'tot-motorbike-taxi.jpg' },
  { q_th: 'นั่งชิลวันหยุด: อารีย์ หรือ ทองหล่อ?', q_en: 'Weekend chill: Ari or Thonglor?', a_th: 'อารีย์', a_en: 'Ari', b_th: 'ทองหล่อ', b_en: 'Thonglor', a_img: 'tot-ari.jpg', b_img: 'thonglor.jpg' },
  { q_th: 'ตลาดกลางคืน: จ๊อดแฟร์ หรือ เอเชียทีค?', q_en: 'Night market: Jodd Fairs or Asiatique?', a_th: 'จ๊อดแฟร์', a_en: 'Jodd Fairs', b_th: 'เอเชียทีค', b_en: 'Asiatique', a_img: 'tot-jodd-fairs.jpg', b_img: 'asiatique-the-riverfront.jpg' },
  { q_th: 'เย็นนี้: เดินริมเจ้าพระยา หรือ วิ่งที่ลุมพินี?', q_en: 'This evening: river walk or a run in Lumpini?', a_th: 'เดินริมน้ำ', a_en: 'River walk', b_th: 'วิ่งลุมพินี', b_en: 'Lumpini run', a_img: 'tot-river-walk.jpg', b_img: 'tot-lumpini-night.jpg' },
  { q_th: 'คืนวันศุกร์: รูฟท็อปบาร์ หรือ อยู่บ้านสบาย ๆ?', q_en: 'Friday night: rooftop bar or a cosy night in?', a_th: 'รูฟท็อปบาร์', a_en: 'Rooftop bar', b_th: 'อยู่บ้าน', b_en: 'Night in', a_img: 'tot-rooftop-bar.jpg', b_img: 'tot-stay-home.jpg' },
  { q_th: 'เช้าวันอาทิตย์: สวนเบญจกิติ หรือ ตลาดนัดจตุจักร?', q_en: 'Sunday morning: Benjakitti Park or Chatuchak?', a_th: 'สวนเบญจกิติ', a_en: 'Benjakitti Park', b_th: 'จตุจักร', b_en: 'Chatuchak', a_img: 'benjakitti-forest-park.jpg', b_img: 'chatuchak-weekend-market.jpg' },
  { q_th: 'เดินห้าง: สยามพารากอน หรือ เอ็มควอเทียร์?', q_en: 'Mall day: Siam Paragon or EmQuartier?', a_th: 'สยามพารากอน', a_en: 'Siam Paragon', b_th: 'เอ็มควอเทียร์', b_en: 'EmQuartier', a_img: 'siam-paragon.jpg', b_img: 'emquartier.jpg' },
  { q_th: 'ถ่ายรูปสวย ๆ: เยาวราชตอนกลางคืน หรือ ล้ง 1919?', q_en: 'Best photos: Yaowarat at night or Lhong 1919?', a_th: 'เยาวราช', a_en: 'Yaowarat', b_th: 'ล้ง 1919', b_en: 'Lhong 1919', a_img: 'rv4-yaowarat.jpg', b_img: 'lhong-1919.jpg' },
];
const SEEN = 'kr8_onb2_seen';
/** read once at boot: true on this phone's first visit (also for the rest of that tab) */
export const FIRST_VISIT: boolean = (() => {
  try {
    if (sessionStorage.getItem(SEEN) === '1') return true;
    const before = localStorage.getItem(SEEN) === '1';
    localStorage.setItem(SEEN, '1');
    if (!before) sessionStorage.setItem(SEEN, '1');
    return !before;
  } catch { return false; }
})();
/** the bank question for today (Bangkok day), as the landing's question; n = 0 and no blurs: nothing about other voters is shown */
export function bankTot(now = Date.now()): TotPublic {
  const day = Math.floor((now + 7 * 3600_000) / 864e5);
  const i = ((day % TOT_BANK.length) + TOT_BANK.length) % TOT_BANK.length;
  const q = TOT_BANK[i];
  return { day: `bank-${i}`, ...q, n: 0, a_blur: [], b_blur: [], reveal: false, live: false };
}
