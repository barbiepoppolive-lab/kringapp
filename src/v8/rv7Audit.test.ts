/** Revamp 7 Dec, independent audit (6 Dec): Rings v3 copy behind the switch, one language at a time, banned words. */
import { afterEach, describe, expect, it } from 'vitest';
import { setRv7ForTest } from './revamp7';
import { HELP_BANNED, RV7_FAQ, faqAnswer, faqById } from './helpFaq';
import { askTaskHint } from './V5AskThai';
import { r10Tx } from './ret10';
import { RV7_EN, RV7_TH } from './rv7Strings';

afterEach(() => setRv7ForTest(false));

describe('revamp 7 Dec audit', () => {
  it('help answers switch to Rings v3 only while the switch is on', () => {
    const f = faqById('face_why')!;
    setRv7ForTest(false);
    expect(faqAnswer(f, true)).not.toContain('แอคปลอม');
    setRv7ForTest(true);
    expect(faqAnswer(f, true)).toContain('ทำไมต้องสแกนหน้า? เพื่อกันแอคปลอมและการสวมรอย · 1 คน 1 บัญชี');
    expect(faqAnswer(f, false)).toContain('Why scan your face? To stop fake accounts and impersonation · 1 person, 1 account');
    expect(faqAnswer(faqById('friend_rings')!, false)).toContain('+25');   // m324: a new friend = 25 Rings in total
    expect(faqAnswer(faqById('prize_win')!, false)).not.toMatch(/\{[a-z_]+\}/);
  });
  it('v3 help answers: no banned words, no old numbers', () => {
    for (const [id, a] of Object.entries(RV7_FAQ)) {
      for (const w of HELP_BANNED) { expect(a.aEn.toLowerCase().includes(w), `${id} en ${w}`).toBe(false); expect(a.aTh.includes(w), `${id} th ${w}`).toBe(false); }
      expect(/\+10 when a friend|ภารกิจโหวต|\+1 Ring in your tasks/.test(a.aEn + a.aTh), id).toBe(false);
    }
  });
  it('Ask BKK answer hint: +3 task before, +2 backs after the switch', () => {
    setRv7ForTest(false);
    expect(askTaskHint(false, 20, 15)).toContain('+3');
    setRv7ForTest(true);
    expect(askTaskHint(false, 20, 15)).toContain('(20/30)');
    expect(askTaskHint(true, 31, 15)).toContain('+2');
    expect(r10Tx('en').phPost).toBe('Post · +3 Rings');
  });
  it('Thai mode is Thai only (brand names aside) and every key has Thai', () => {
    const allow = /^(LINE|Google|TrueMoney|Grab|BKK|Rings?|This|That)$/;   // This or That keeps its name in Thai (as the card already shows it)
    for (const k of Object.keys(RV7_EN) as (keyof typeof RV7_EN)[]) {
      const th = RV7_TH[k];
      expect(th, k).toBeTruthy();
      const latin = (th.match(/[A-Za-z]{3,}/g) || []).filter((w) => !allow.test(w));
      expect(latin, `${k}: ${th}`).toEqual([]);
    }
  });
});
