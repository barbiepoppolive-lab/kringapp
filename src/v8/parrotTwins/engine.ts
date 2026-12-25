/**
 * Scripted parrot chat (no AI, no server): 5 beats, each preceded by a reaction to what the member just wrote.
 * Nothing here is stored as a real message; "met" and the hi counter live in localStorage (try/catch), keyed by the member id.
 */
import { detectReply, hasThai, questionTopic } from './detect';
import { LINES, PARROT_CARD, REVEAL_HI, type ParrotLang, type ParrotWho, type ReplyKind } from './lines';
import { tx } from '../tx';

export const PARROT_WHO: ParrotWho[] = ['kaew', 'mango'];
export const isParrotId = (id: string | null | undefined): boolean => !!id && id.startsWith('parrot:');
export const parrotOf = (id: string | null | undefined): ParrotWho | null => (isParrotId(id) && (id as string).slice(7) === 'kaew' ? 'kaew' : isParrotId(id) && (id as string).slice(7) === 'mango' ? 'mango' : null);
export const parrotThreadId = (w: ParrotWho) => `parrot:${w}`;

export interface ParrotState { who: ParrotWho; sent: number; replies: number; done: boolean }
export const newParrot = (who: ParrotWho): ParrotState => ({ who, sent: 0, replies: 0, done: false });
export interface ParrotTurn { text: string; kind: ReplyKind; beat: 1 | 2 | 3 | 4 | 5; reveal: boolean; state: ParrotState }

const pick = <T,>(a: T[], rng: () => number): T => a[Math.min(a.length - 1, Math.floor(rng() * a.length))];
/** 22 Dec: English lines read in the app language (zh / hi / ja / ko) through tx(); Thai stays Thai */
const tl = (lang: ParrotLang, s: string) => (lang === 'en' ? tx(s) : s);
const fill = (s: string, c: string) => s.split('{c}').join(c || '');

/**
 * The parrot's answer to the member's next message. beat = how many messages the member has sent (1..5).
 * lang = the app language, switched to Thai when the member writes Thai. Rude jumps straight to the reveal.
 */
export function parrotTurn(st: ParrotState, userText: string, appLang: string, choice: string, rng: () => number = Math.random): ParrotTurn {
  const lang: ParrotLang = hasThai(userText) ? 'th' : appLang === 'th' ? 'th' : 'en';
  const P = LINES[lang][st.who];
  const kind = detectReply(userText);
  const beat = Math.min(5, st.sent + 1) as 1 | 2 | 3 | 4 | 5;
  const parts: string[] = [];
  if (kind === 'question') parts.push(tl(lang, pick(P.ans[questionTopic(userText)], rng)));
  else if (kind === 'normal') { if (rng() < 0.45) parts.push(tl(lang, pick(P.react.normal, rng))); }
  else if (kind !== 'rude') parts.push(tl(lang, pick(P.react[kind], rng)));
  let reveal = beat >= 5;
  if (kind === 'rude') { parts.push(tl(lang, pick(P.react.rude, rng)), tl(lang, pick(P.rudeTail, rng))); reveal = true; }
  else parts.push(fill(tl(lang, pick(P.beats[beat - 1], rng)), choice));
  const state: ParrotState = { who: st.who, sent: st.sent + 1, replies: st.replies + 1, done: reveal };
  return { text: parts.join(' ').replace(/\s+/g, ' ').trim(), kind, beat: reveal ? 5 : beat, reveal, state };
}

/** the reveal screen: joke + "Your real twin is waiting, you've got N hi left today" (the actual count) */
export function parrotReveal(who: ParrotWho, lang: string, hiLeft: number, rng: () => number = Math.random): { joke: string; hi: string; name: string; photo: string } {
  const l: ParrotLang = lang === 'th' ? 'th' : 'en';
  const h = REVEAL_HI[l][who];
  return { joke: tl(l, pick(LINES[l][who].reveal, rng)), hi: hiLeft <= 0 ? tl(l, h.none) : hiLeft === 1 ? tl(l, h.one) : tl(l, h.many).split('{n}').join(String(hiLeft)), name: tl(l, PARROT_CARD[who].name[l]), photo: PARROT_CARD[who].photo };
}

// ───────── met once per member (localStorage in try/catch) ─────────
const metKey = (uid: string, w: ParrotWho) => `kr8_parrot_met:${uid || 'me'}:${w}`;
export function parrotMet(uid: string, w: ParrotWho): boolean {
  return parrotMetOn(uid, w) !== null;
}
/** the Bangkok day this member last met that parrot ('1' = met before 25 Dec, day unknown), null = never */
export function parrotMetOn(uid: string, w: ParrotWho): string | null {
  try { return localStorage.getItem(metKey(uid, w)) || null; } catch { return null; }
}
export function markParrotMet(uid: string, w: ParrotWho): void {
  try { localStorage.setItem(metKey(uid, w), bkkDayKey()); } catch { /* private mode: they may meet again this visit */ }
}
/** a plain hash of member id + day, so the same member keeps the same parrot all day */
const hashStr = (s: string) => { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return Math.abs(h); };
/** Which parrot cards this member sees: both when fewer than 3 real faces exist, otherwise ONE (the one not met yet; alternates by member+day).
 *  25 Dec (founder: "one parrot each as fun, ready to match since we don't have much users"): about 1 vote in 3 has no real twin, and a member who had met
 *  both parrots got an empty box for good. Now one of them is back on a new day while real faces are fewer than 3 (never twice on the same day). */
export function parrotsToShow(uid: string, realFaces: number, day: string, met: (w: ParrotWho) => boolean = (w) => parrotMet(uid, w)): ParrotWho[] {
  const left = PARROT_WHO.filter((w) => !met(w));
  if (!left.length) return realFaces < 3 && !PARROT_WHO.some((w) => parrotMetOn(uid, w) === day) ? [PARROT_WHO[hashStr(`${uid}|${day}`) % 2]] : [];
  if (realFaces < 3) return left;
  if (left.length <= 1) return left;
  return [left[hashStr(`${uid}|${day}`) % left.length]];
}

// ───────── say-hi limit: 2 real hellos per Bangkok day (parrot chats never count) ─────────
export const HI_DAILY_MAX = 2;
export const bkkDayKey = (ms: number = Date.now()) => new Date(ms + 7 * 3600_000).toISOString().slice(0, 10);
const hiKey = (uid: string) => `kr8_twin_hi:${uid || 'me'}`;
/** twin tokens this phone has said hi to today (the server count is the truth; this fills the gap until the inbox reloads) */
export function hiToday(uid: string, day: string = bkkDayKey()): string[] {
  try { const j = JSON.parse(localStorage.getItem(hiKey(uid)) || 'null') as { day?: string; toks?: string[] } | null; return j && j.day === day && Array.isArray(j.toks) ? j.toks : []; } catch { return []; }
}
export function recordHi(uid: string, tok: string, day: string = bkkDayKey()): void {
  try { const t = hiToday(uid, day); if (!t.includes(tok)) t.push(tok); localStorage.setItem(hiKey(uid), JSON.stringify({ day, toks: t })); } catch { /* private mode */ }
}
/** hi left today = max − the larger of (my secret chats opened today, per the inbox) and (tokens recorded on this phone) */
export function hiLeft(serverOpenedToday: number, uid: string, day: string = bkkDayKey()): number {
  return Math.max(0, HI_DAILY_MAX - Math.max(serverOpenedToday, hiToday(uid, day).length));
}
