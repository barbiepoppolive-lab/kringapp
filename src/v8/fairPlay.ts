import { tx } from './tx';
/**
 * Fair play rules page (8 Dec 2026, founder-approved anti Ring-farming). English and Thai, one language at a time (Thai mode shows Thai only).
 * The same text is on the public site (terms.html, section "Fair play") and is what the help bot answers (helpFaq.ts, id fairplay).
 */
export const FAIRPLAY_PATH = '/app/?page=fairplay';
export const FAIRPLAY_URL = `https://kringapp.com${FAIRPLAY_PATH}`;
export interface FairPlayText { title: string; sub: string; rules: { h: string; p: string }[]; ask: { h: string; p: string; btn: string }; back: string; short: string; read: string }

export const FP_EN: FairPlayText = {
  title: 'Fair play rules', sub: 'Short and simple. Rings are your points. Kring is for real people.',
  rules: [
    { h: 'One person, one account', p: 'Every account is a real person. Please do not make a second account.' },
    { h: 'One phone, one prize spot a week', p: 'A prize spot is a seat in the prizes: top 8 weekly, top 3 daily. If more than one account is used on the same phone, only the account with the most Rings keeps the prize spot. The other accounts stay on Kring but sit out the prizes, and the next member moves up.' },
    { h: 'No Rings between accounts on one phone', p: 'Accounts on the same phone do not earn Rings from each other. Invites, friend Rings, hello replies, backed answers and face reveals pay 0 between them, and they do not count as each other’s friends for the weekly prize. Invite Rings count in the daily race only under the same one-phone and face-check rules as the weekly board.' },
    { h: 'Your own face', p: 'The face check must be your own real face, live on camera. A photo of a photo, someone else’s face or a second check for another account is not accepted.' },
    { h: 'If we find more accounts', p: 'The extra accounts are paused from prizes and we write to you in your Kring Team chat. The account you use on its own phone stays as it is.' },
  ],
  ask: { h: 'Think we got it wrong?', p: 'Family or flatmates sharing a phone? Open Me > Help or message LINE @194hsqbc and tell the team. A person checks it, and your prizes go back on if it was a mistake.', btn: 'Ask the team' },
  back: 'Back', short: 'One person, one account. One phone gets one prize spot a week (a seat in the top 8 weekly or top 3 daily prizes). Accounts on the same phone do not earn Rings from each other.', read: 'Read all rules ›',
};
export const FP_TH: FairPlayText = {
  title: 'กติกาแฟร์เพลย์', sub: 'สั้น ๆ อ่านง่าย · ริง (Rings) คือคะแนนของคุณ กริ๊ง! สำหรับคนจริง ๆ',
  rules: [
    { h: 'หนึ่งคน หนึ่งบัญชี', p: 'ทุกบัญชีคือคนจริง ๆ อย่าสร้างบัญชีที่สองนะ' },
    { h: 'หนึ่งมือถือ รับรางวัลได้หนึ่งบัญชีต่อสัปดาห์', p: 'รางวัลในที่นี้คืออันดับท็อป 8 รายสัปดาห์ และท็อป 3 รายวัน ถ้ามีหลายบัญชีใช้มือถือเครื่องเดียวกัน เฉพาะบัญชีที่มีริงมากที่สุดที่รับรางวัลได้ บัญชีอื่นยังใช้แอปกริ๊ง!ได้ตามปกติ แต่จะไม่ได้รางวัล แล้วคนอันดับถัดไปจะขยับขึ้นมาแทน' },
    { h: 'บัญชีบนมือถือเครื่องเดียวกันไม่ได้ริงจากกัน', p: 'บัญชีที่ใช้มือถือเครื่องเดียวกันจะได้ 0 ริงจากกัน ทั้งการชวนเพื่อน ริงจากเพื่อน การตอบคำทักทาย คำตอบที่มีคนโหวต และการเปิดหน้ากับแฝดโหวต และไม่นับเป็นเพื่อนของกันสำหรับรางวัลรายสัปดาห์ ริงจากการชวนเพื่อนบนบอร์ดรายวันก็ใช้กติกาเดียวกัน คือต้องคนละมือถือ และสแกนหน้าตัวเอง' },
    { h: 'ใช้หน้าตัวเองเท่านั้น', p: 'การสแกนหน้าต้องเป็นหน้าจริงของคุณเอง สแกนสดต่อหน้ากล้อง ใช้รูปถ่ายหรือหน้าของคนอื่นไม่ได้ และสแกนครั้งที่สองให้บัญชีอื่นก็ไม่ได้' },
    { h: 'ถ้าเราพบว่ามีหลายบัญชี', p: 'บัญชีที่เกินมาจะถูกพักจากรางวัล และทีมงานจะส่งข้อความหาคุณในแชททีมกริ๊ง ส่วนบัญชีที่คุณใช้บนมือถือของตัวเองยังเหมือนเดิม' },
  ],
  ask: { h: 'คิดว่าเราเข้าใจผิดไหม', p: 'ใช้มือถือร่วมกับคนในบ้านหรือเพื่อนร่วมห้องอยู่หรือเปล่า ไปที่ ฉัน > ช่วยเหลือ หรือทัก LINE @194hsqbc แล้วบอกทีมงานได้เลย จะมีคนตรวจให้ และถ้าเป็นความเข้าใจผิด เราจะเปิดรางวัลคืนให้', btn: 'ถามทีมงาน' },
  back: 'กลับ', short: 'หนึ่งคน หนึ่งบัญชี หนึ่งมือถือรับรางวัลได้หนึ่งบัญชีต่อสัปดาห์ (ท็อป 8 รายสัปดาห์ หรือท็อป 3 รายวัน) บัญชีที่ใช้มือถือเครื่องเดียวกันไม่ได้ริงจากกัน', read: 'อ่านกติกาทั้งหมด ›',
};
export const fairPlayText = (lang: string): FairPlayText => (lang === 'th' ? FP_TH : tx(FP_EN));

/** the minimal open/close store behind the page and the ?page=fairplay deep link */
type L = () => void;
let open = false; const subs = new Set<L>();
export const fairPlayOpen = () => open;
export const subscribeFairPlay = (l: L) => { subs.add(l); return () => { subs.delete(l); }; };
function set(v: boolean) { if (open === v) return; open = v; subs.forEach((l) => l()); }
export const openFairPlay = () => set(true);
export const closeFairPlay = () => set(false);
/** true when the address asks for the page: /app/?page=fairplay */
export const wantsFairPlay = (search: string): boolean => { try { return new URLSearchParams(search).get('page') === 'fairplay'; } catch { return false; } };
