/** Small pure helpers for the v3 admin (tested in adminV3.test.ts). English only. */
export const hasThai = (s: string | null | undefined): boolean => /[฀-๿]/.test(s || '');

const GLOSS: Record<string, string> = {
  'กรุงเทพ': 'Bangkok', 'กรุงเทพฯ': 'Bangkok', 'เที่ยวกรุงเทพ': 'travel Bangkok', 'เที่ยว': 'travel', 'ไทย': 'Thailand', 'ประเทศไทย': 'Thailand',
  'อาหาร': 'food', 'กิน': 'eat', 'ร้านกาแฟ': 'coffee shop', 'คาเฟ่': 'cafe', 'สยาม': 'Siam', 'สวย': 'beautiful', 'น่ารัก': 'cute', 'ขอบคุณ': 'thank you',
  'สวัสดี': 'hello', 'วัด': 'temple', 'ตลาด': 'market', 'ถนน': 'street', 'ทะเล': 'sea', 'วันนี้': 'today', 'สนุก': 'fun', 'เพื่อน': 'friends', 'ชีวิต': 'life',
  'ฝน': 'rain', 'พระอาทิตย์ตก': 'sunset', 'ถ่ายรูป': 'photos', 'ดนตรี': 'music', 'เมืองไทย': 'Thailand', 'ท่องเที่ยว': 'travel', 'บางกอก': 'Bangkok',
};
/** Hashtag-only captions: a word-for-word English line. null when any word is unknown (the card then says "English not ready yet"). */
export function glossThai(body: string | null | undefined): string | null {
  const toks = (body || '').split(/\s+/).map((t) => t.replace(/^#+/, '').replace(/[.,!?🙏❤️♥]+$/gu, '')).filter(Boolean);
  if (!toks.length || !(body || '').trim().startsWith('#') && toks.length > 6) return null;
  const out: string[] = [];
  for (const t of toks) {
    if (!hasThai(t)) { if (/^[\p{L}\p{N}_-]+$/u.test(t) || /^\p{Extended_Pictographic}+$/u.test(t)) { out.push(t); continue; } return null; }
    const g = GLOSS[t]; if (!g) return null; out.push(g);
  }
  return `Hashtags: ${out.join(', ')}`;
}

export function ago(iso: string | null | undefined, now = Date.now()): string {
  if (!iso) return 'never';
  const s = Math.max(0, Math.round((now - new Date(iso).getTime()) / 1000));
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  if (s < 86400 * 14) return `${Math.floor(s / 86400)} d ago`;
  return whenBkk(iso);
}
export function whenBkk(iso: string | null | undefined): string {
  if (!iso) return '–';
  return new Date(iso).toLocaleString('en-GB', { timeZone: 'Asia/Bangkok', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}
export const kindLabel = (k: string): string => ({ reel: 'Reel', photo: 'Photo', ask_answer: 'Ask BKK', ask: 'Ask BKK', soi: 'Soi', admin: 'Admin', real: 'Member', ghost: 'Hidden', team: 'Kring Team', test: 'Test', nocard: 'No card' } as Record<string, string>)[k] || k;
export function pctDelta(n: number, prev: number): { text: string; dir: 'up' | 'down' | 'flat' } {
  const d = n - prev;
  return d === 0 ? { text: 'same', dir: 'flat' } : d > 0 ? { text: `+${d}`, dir: 'up' } : { text: `${d}`, dir: 'down' };
}
const ERR: Record<string, string> = {
  KR8_ADMIN_ONLY: 'This account is not an admin', KR8_NO_TARGET: 'That item is gone', KR8_PROTECTED: 'Admin and Kring Team accounts cannot be hidden',
  KR8_BAD_KIND: 'Unknown item type', unauthenticated: 'Signed out. Reload and sign in again', BAD_REPLY: 'The server sent something unexpected', NOT_FOUND: 'Not found',
};
export function errText(e: unknown): string {
  const m = String((e as Error)?.message || e || '');
  for (const k of Object.keys(ERR)) if (m.includes(k)) return ERR[k];
  return /fetch|network|load failed/i.test(m) ? 'No connection. Try again' : m.slice(0, 120) || 'Something went wrong';
}

/**
 * 8 Dec (founder): /app/admin opens the EARLIER admin (Growth · Today · Needs you · People · More, with the pink "New admin" button).
 * The 5-tab admin opens only when asked for: the "New admin" button (this visit only, nothing is stored), the address ?v=3, or a
 * ding link that only the new screens handle (#m/<member>, #hide/<reel>). Returns true when the 5-tab admin was asked for.
 */
export function newAdminAsked(search: string, chosenThisVisit: boolean, hashHead: string): boolean {
  if (chosenThisVisit) return true;
  if (/(^|[?&])v=3(&|$)/.test(search)) return true;
  return hashHead === 'm' || hashHead === 'hide';
}
