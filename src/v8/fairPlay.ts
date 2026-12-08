/**
 * Fair play rules page (8 Dec 2026, founder-approved anti Ring-farming). English and Thai, one language at a time (Thai mode shows Thai only).
 * The same text is on the public site (terms.html, section "Fair play") and is what the help bot answers (helpFaq.ts, id fairplay).
 */
export const FAIRPLAY_PATH = '/app/?page=fairplay';
export const FAIRPLAY_URL = `https://kringapp.com${FAIRPLAY_PATH}`;
export interface FairPlayText { title: string; sub: string; rules: { h: string; p: string }[]; ask: { h: string; p: string; btn: string }; back: string; short: string; read: string }

export const FP_EN: FairPlayText = {
  title: 'Fair play rules', sub: 'Short and simple. Kring is for real people.',
  rules: [
    { h: 'One person, one account', p: 'Every account is a real person. Please do not make a second account.' },
    { h: 'One phone, one prize spot a week', p: 'If more than one account is used on the same phone, only the account with the most Rings keeps a prize spot, weekly and daily. The other accounts stay on Kring but sit out the prizes, and the next member moves up.' },
    { h: 'No Rings between accounts on one phone', p: 'Accounts on the same phone do not earn Rings from each other. Invites, friend Rings, hello replies, backed answers and face reveals pay 0 between them, and they do not count as each other’s friends for the weekly prize.' },
    { h: 'Your own face', p: 'The face check must be your own real face, live on camera. A photo of a photo, someone else’s face or a second check for another account is refused.' },
    { h: 'If we find more accounts', p: 'The extra accounts are paused from prizes and we write to you in your Kring Team chat. The account you use on its own phone stays as it is.' },
  ],
  ask: { h: 'Think we got it wrong?', p: 'Family or flatmates sharing a phone? Open Help and tell the team. A person checks it, and your prizes go back on if it was a mistake.', btn: 'Ask the team' },
  back: 'Back', short: 'One person, one account. One phone gets one prize spot a week. Accounts on the same phone do not earn Rings from each other.', read: 'Read all rules ›',
};
export const FP_TH: FairPlayText = {
  title: 'กติกาแฟร์เพลย์', sub: 'สั้น ๆ เข้าใจง่าย กริ๊ง! สำหรับคนจริง',
  rules: [
    { h: 'หนึ่งคน หนึ่งบัญชี', p: 'ทุกบัญชีคือคนจริง ๆ ขอให้ไม่สร้างบัญชีที่สอง' },
    { h: 'หนึ่งมือถือ ได้ที่รางวัลหนึ่งที่ต่อสัปดาห์', p: 'ถ้ามีหลายบัญชีใช้บนมือถือเครื่องเดียวกัน บัญชีที่ได้ริงมากที่สุดเท่านั้นที่ได้ที่รางวัล ทั้งรายสัปดาห์และรายวัน บัญชีอื่นยังอยู่ในกริ๊งต่อได้ แต่ไม่ได้รางวัล และคนถัดไปจะขยับขึ้นมาแทน' },
    { h: 'บัญชีบนมือถือเครื่องเดียวกันไม่ได้ริงจากกัน', p: 'การชวนเพื่อน ริงจากเพื่อน การตอบคำทักทาย คำตอบที่ได้รับโหวต และการเปิดหน้ากัน ได้ 0 ริงระหว่างบัญชีเหล่านี้ และไม่นับเป็นเพื่อนของกันสำหรับรางวัลรายสัปดาห์' },
    { h: 'ใช้หน้าตัวเองเท่านั้น', p: 'การสแกนหน้าต้องเป็นหน้าจริงของคุณ สแกนสดผ่านกล้อง รูปถ่ายซ้อนรูป หน้าของคนอื่น หรือการสแกนครั้งที่สองให้บัญชีอื่น จะไม่ผ่าน' },
    { h: 'ถ้าเราพบว่ามีหลายบัญชี', p: 'บัญชีที่เกินมาจะถูกพักจากรางวัล และเราจะเขียนหาคุณในแชททีมกริ๊ง บัญชีที่คุณใช้บนมือถือของตัวเองยังเหมือนเดิม' },
  ],
  ask: { h: 'คิดว่าเราเข้าใจผิดไหม', p: 'ใช้มือถือร่วมกับคนในบ้านหรือเพื่อนร่วมห้องอยู่หรือเปล่า เปิดช่วยเหลือแล้วบอกทีมงานได้เลย มีคนตรวจให้ และถ้าเป็นความเข้าใจผิด เราจะเปิดรางวัลคืนให้', btn: 'ถามทีมงาน' },
  back: 'กลับ', short: 'หนึ่งคน หนึ่งบัญชี หนึ่งมือถือได้ที่รางวัลหนึ่งที่ต่อสัปดาห์ บัญชีบนมือถือเครื่องเดียวกันไม่ได้ริงจากกัน', read: 'อ่านกติกาทั้งหมด ›',
};
export const fairPlayText = (lang: string): FairPlayText => (lang === 'th' ? FP_TH : FP_EN);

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
