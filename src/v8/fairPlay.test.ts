import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { FP_EN, FP_TH, fairPlayText, FAIRPLAY_URL, wantsFairPlay, openFairPlay, closeFairPlay, fairPlayOpen, subscribeFairPlay } from './fairPlay';
import { HELP_BANNED, HELP_FAQS, faqById, matchHelp } from './helpFaq';

const all = (t: typeof FP_EN) => [t.title, t.sub, t.ask.h, t.ask.p, t.ask.btn, t.back, t.short, t.read, ...t.rules.flatMap((r) => [r.h, r.p])];
describe('Fair play rules page strings', () => {
  it('Thai mode is Thai only, English mode is English only (one language at a time)', () => {
    for (const s of all(FP_TH)) expect(s.replace(/Rings|LINE|@194hsqbc/g, '')).not.toMatch(/[A-Za-z]{3,}/);   // "Rings" glossed once and the LINE name are allowed
    for (const s of all(FP_EN)) expect(s).not.toMatch(/[ก-๙]/);
  });
  it('Thai is natural: no ลุ้น, and the same six topics as English', () => {
    for (const s of all(FP_TH)) expect(s).not.toContain('ลุ้น');
    expect(FP_TH.rules).toHaveLength(FP_EN.rules.length); expect(FP_EN.rules).toHaveLength(5);
  });
  it('no banned member-facing words', () => {
    for (const s of [...all(FP_EN), ...all(FP_TH)]) for (const w of HELP_BANNED) expect(s.toLowerCase()).not.toContain(w);
  });
  it('covers the approved rules', () => {
    const en = FP_EN.rules.map((r) => r.h).join('|');
    expect(en).toMatch(/One person, one account/); expect(en).toMatch(/One phone, one prize spot a week/); expect(en).toMatch(/No Rings between accounts/);
    expect(en).toMatch(/Your own face/); expect(en).toMatch(/If we find more accounts/); expect(FP_EN.ask.p).toMatch(/Help/);
  });
  it('picks the language: Thai for th, English for everything else', () => {
    expect(fairPlayText('th')).toBe(FP_TH); expect(fairPlayText('en')).toBe(FP_EN); expect(fairPlayText('ja')).toBe(FP_EN);
  });
  it('deep link /app/?page=fairplay opens the page', () => {
    expect(FAIRPLAY_URL).toBe('https://kringapp.com/app/?page=fairplay');
    expect(wantsFairPlay('?page=fairplay')).toBe(true); expect(wantsFairPlay('?lang=th&page=fairplay')).toBe(true);
    expect(wantsFairPlay('?page=other')).toBe(false); expect(wantsFairPlay('')).toBe(false);
  });
  it('open / close store notifies', () => {
    let n = 0; const un = subscribeFairPlay(() => { n += 1; });
    openFairPlay(); expect(fairPlayOpen()).toBe(true); openFairPlay(); closeFairPlay(); expect(fairPlayOpen()).toBe(false); un();
    expect(n).toBe(2);
  });
  it('the help bot answers about accounts, phones and prizes and links the page', () => {
    const f = faqById('fair_phone')!; expect(f).toBeTruthy();
    expect(f.aEn).toContain(FAIRPLAY_URL); expect(f.aTh).toContain(FAIRPLAY_URL); expect(f.aTh).not.toMatch(/ครับ|ค่ะ/);
    for (const q of ['can I use two accounts on the same phone', 'why am I paused from prizes', 'ใช้มือถือเครื่องเดียวกันหลายบัญชี']) expect(matchHelp(q).faq?.id).toBe('fair_phone');
    for (const s of [f.aEn, f.aTh, f.qEn, f.qTh]) for (const w of HELP_BANNED) expect(s.toLowerCase()).not.toContain(w);
    expect(HELP_FAQS.filter((x) => x.id === 'fair_phone')).toHaveLength(1);
  });
  it('the public terms page carries the same rules in both languages', () => {
    const html = readFileSync('public/terms.html', 'utf8');
    for (const r of FP_EN.rules) expect(html).toContain(r.h);
    for (const r of FP_TH.rules) expect(html).toContain(r.h);
    expect(html).toContain('id="fairplay"'); expect(html).toContain('id="fairplay-th"');
  });
});
