/**
 * Fun onboarding (4 Dec 2026, founder: "Every onboarding step should be fun"). One small moment of play per sign-up step, no extra taps:
 *  · a gold 4-step progress line (Join · Card · Face · Say hi) with "N quick steps and you're in" and the ฿1,200 line
 *  · one playful line per step (sign-in, email code, card fields, face check, say hi)
 *  · "You're in" with two rings that lock together when the first hello goes out
 * One language at a time (en / th; other languages read English). Nothing here changes what a step does.
 */
import { tx } from './tx';
import './onbFun.css';
import { d2JoinOn, d2Map } from './d2Switch';

type Tx = (en: string) => string;
const W = {
  en: { steps: ['Join', 'Card', 'Face', 'Say hi'], left: (n: number) => (n <= 1 ? 'Last step, then you’re in' : `${n} quick steps and you’re in`), prize: 'Win up to ฿1,200 a week + ฿60 a day',
    signin: 'Quicker than one BTS stop 🚆', code: 'Your code is on its way, faster than a motorbike taxi 🛵',
    name0: 'What do your friends call you?', name1: (n: string) => `Nice to meet you, ${n} 👋 Now add your photo first`, name2: (n: string) => `Looking good, ${n}. Your card is ready to shine\u00a0✨`,
    face: 'Smile, you’re about to be verified 📸', hi: (n: string) => `${n} is one tap away 👋`, inH: 'You’re in! 🎉', photoFirst: 'Add your photo first' },
  th: { steps: ['สมัคร', 'การ์ด', 'ใบหน้า', 'ทักทาย'], left: (n: number) => (n <= 1 ? 'ขั้นสุดท้ายแล้ว เดี๋ยวก็เข้าได้' : `อีก ${n} ขั้นสั้นๆ ก็เข้าได้แล้ว`), prize: 'รับสูงสุด ฿1,200 ต่อสัปดาห์ + ฿60 ต่อวัน',
    signin: 'เร็วกว่านั่งบีทีเอสหนึ่งสถานี 🚆', code: 'โค้ดกำลังซิ่งไปหา เร็วกว่าวินมอไซค์ 🛵',
    name0: 'เพื่อน ๆ เรียกคุณว่าอะไร?', name1: (n: string) => `ยินดีที่ได้รู้จัก ${n} 👋 เพิ่มรูปของคุณก่อนเลย`, name2: (n: string) => `ปังมาก ${n} การ์ดพร้อมแล้ว\u00a0✨`,
    face: 'ยิ้มหน่อย กำลังจะได้ติ๊กถูกแล้ว 📸', hi: (n: string) => `อีกแตะเดียวก็ทัก ${n} ได้แล้ว 👋`, inH: 'เข้ามาแล้ว! 🎉', photoFirst: 'เพิ่มรูปของคุณก่อน' },
};
export type FunTx = typeof W.en;
export const funTx = (lang: string): FunTx => (lang === 'th' ? d2Map(W.th, d2JoinOn()) : tx(d2Map(W.en, d2JoinOn())));   // 22 Dec QA: daily wording first, then the language
/** Sheets that only get the app's L(): Thai when L() turns a known English line into Thai. */
export const funLangOf = (L: Tx): string => (L('Verify in 10 seconds') !== 'Verify in 10 seconds' && /[฀-๿]/.test(L('Verify in 10 seconds')) ? 'th' : 'en');

/** The first-hello face check runs in 'me' mode; the app marks that hop so the check shows the join steps too (this tab only). */
export const markJoinFlow = (on: boolean) => { try { if (on) sessionStorage.setItem('kr8_join_fun', '1'); else sessionStorage.removeItem('kr8_join_fun'); } catch { /* private */ } };
export const inJoinFlow = (): boolean => { try { return sessionStorage.getItem('kr8_join_fun') === '1'; } catch { return false; } };

/** The gold progress line: four short segments (done = gold, now = gold outline), "N quick steps and you're in", the prize. */
export function JoinSteps(p: { lang: string; at: 0 | 1 | 2 | 3; id?: string }) {
  const t = funTx(p.lang);
  return (
    <div className="jf-steps" id={p.id || 'joinSteps'} lang={p.lang} role="group" aria-label={t.left(4 - p.at)}>
      <ol className="jf-seg">{t.steps.map((s, i) => <li key={s} className={i < p.at ? 'done' : i === p.at ? 'now' : ''}><i aria-hidden="true" /><span>{s}</span></li>)}</ol>
      <p className="jf-left"><b>{t.left(4 - p.at)}</b><span>{t.prize}</span></p>
    </div>
  );
}

/** 4 Dec 17:27 (founder): ONE consent line in sign-up instead of "I agree that Kring uses my face this way" / "Use my selfie to confirm
 *  I'm real". "rules" opens /rules/, "policies" opens /privacy.html (which says the face check uses a selfie to confirm one real person
 *  per account). Same place, still required where the old tick was. */
export const RULES_URL = '/rules/';
export const POLICIES_URL = '/privacy.html';
export function RulesPolicyText(p: { lang: string }) {
  const a = (href: string, text: string, id: string) => (
    <a href={href} id={id} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()}>{text}</a>);
  return p.lang === 'th'
    ? <span lang="th" className="jf-rp">ฉันยอมรับ{a(RULES_URL, 'กติกา', 'rpRules')}และ{a(POLICIES_URL, 'นโยบาย', 'rpPolicies')}ของกริ๊ง!</span>
    : <span lang="en" className="jf-rp">{tx("I agree to Kring’s")}{" "}{a(RULES_URL, 'rules', 'rpRules')} {tx("and")}{" "}{a(POLICIES_URL, 'policies', 'rpPolicies')}</span>;
}

/** One playful line (sign-in, code, card, face, say hi). */
export function FunLine(p: { text: string; id?: string; tone?: 'gold' | 'soft' }) {
  return <p className={`jf-line${p.tone === 'gold' ? ' gold' : ''}`} id={p.id} aria-live="polite">{p.text}</p>;
}

/** The card step's live line: changes as the name and the photo go in. */
export function cardLine(lang: string, name: string, hasPhoto: boolean): string {
  const t = funTx(lang); const n = name.trim().split(/\s+/)[0] || '';
  return !n ? t.name0 : hasPhoto ? t.name2(n) : t.name1(n);
}

/** "You're in": two Kring rings slide together and lock, the hello line, the gold prize line.
 *  4 Dec (visual audit bug 6): it is the last sign-up screen now, not a toast on an empty photo: a calm card over the dimmed city with one
 *  clear next step (today's This or That, where your Bangkok twin is) and a quiet second way into the Reels. */
const IN = {
  en: { go: 'Play today’s This or That', feed: 'Watch Reels', next: 'Next: find your Kring twin' },
  th: { go: 'เล่น อันนี้หรืออันนั้น ของวันนี้', feed: 'ดูรีล', next: 'ต่อไป: หาแฝดกริ๊งของคุณ' },
};
export function JoinedMoment(p: { lang: string; sent: string; prize: string; onTot?: () => void; onFeed?: () => void }) {
  const t = funTx(p.lang);
  const x = p.lang === 'th' ? IN.th : tx(IN.en);
  const actions = !!(p.onTot || p.onFeed);
  return (
    <div className={actions ? 'jf-in-wrap' : undefined} id={actions ? 'joinedIn' : undefined} lang={p.lang}>
      <div className={`ob-sent jf-in${actions ? ' jf-in-full' : ''}`} id="helloSent" role="status" lang={p.lang}>
        <svg className="jf-rings" viewBox="0 0 64 40" aria-hidden="true">
          <circle className="a" cx="22" cy="20" r="13" fill="none" stroke="#737BFF" strokeWidth="4" />
          <circle className="b" cx="42" cy="20" r="13" fill="none" stroke="#D8B477" strokeWidth="4" />
        </svg>
        <span className="jf-in-t"><b>{t.inH}</b><small>{p.sent}</small><em>{p.prize}</em></span>
        <i className="jf-spark s1" aria-hidden="true" /><i className="jf-spark s2" aria-hidden="true" /><i className="jf-spark s3" aria-hidden="true" />
        {actions ? (
          <div className="jf-in-acts">
            <p className="jf-in-next">{x.next}</p>
            {p.onTot ? <button type="button" className="jf-in-go" id="joinedTot" onClick={p.onTot}>{x.go}</button> : null}
            {p.onFeed ? <button type="button" className="jf-in-feed" id="joinedFeed" onClick={p.onFeed}>{x.feed}</button> : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}
