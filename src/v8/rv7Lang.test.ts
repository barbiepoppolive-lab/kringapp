/** Round 6 (founder: the whole revamp in all 6 app languages, one language at a time): every revamp key exists in every language,
 *  keeps the same {n} placeholders and "+N" numbers, and the four new languages show no stray English words. */
import { describe, expect, it } from 'vitest';
import { RV7_EN, RV7_TH, RV7_ZH, RV7_HI, RV7_JA, RV7_KO, rv7Tx, type Rv7Key } from './rv7Strings';
import { dayLong, dayShort, ago } from './revamp7';

const LANGS = { en: RV7_EN, th: RV7_TH, zh: RV7_ZH, hi: RV7_HI, ja: RV7_JA, ko: RV7_KO } as Record<string, Record<Rv7Key, string>>;
const KEYS = Object.keys(RV7_EN) as Rv7Key[];
const ph = (s: string) => (s.match(/\{\d\}/g) || []).sort().join(',');
const plus = (s: string) => (s.match(/\+\d+/g) || []).sort().join(',');
// names that stay as they are in every language (brand, product and place names, units the app keeps in English)
const KEEP = /\b(Kring|Rings?|RINGS?|Reels?|Ask BKK|BKK|LINE|Google|TrueMoney|Grab|This or That|GO|pt|Mango|Kaew)\b|https?:\/\/\S+/g;   // round 21: the parrots' names

describe('revamp strings: all six app languages', () => {
  for (const [lang, d] of Object.entries(LANGS)) {
    it(`${lang}: every key is there and not empty`, () => {
      const missing = KEYS.filter((k) => !d[k] || !String(d[k]).trim());
      expect(missing, `${lang} missing: ${missing.join(' ')}`).toEqual([]);
      expect(Object.keys(d).sort()).toEqual([...KEYS].sort());
    });
    it(`${lang}: same placeholders and +N numbers as English`, () => {
      const bad = KEYS.filter((k) => ph(d[k]) !== ph(RV7_EN[k]) || plus(d[k]) !== plus(RV7_EN[k]));
      expect(bad.map((k) => `${k}: ${d[k]}`)).toEqual([]);
    });
  }
  for (const lang of ['zh', 'hi', 'ja', 'ko']) {
    it(`${lang}: no English words left on screen (one language at a time)`, () => {
      const d = LANGS[lang];
      const bad = KEYS.filter((k) => /[A-Za-z]{2,}/.test(d[k].replace(KEEP, '')));
      expect(bad.map((k) => `${k}: ${d[k]}`)).toEqual([]);
    });
    it(`${lang}: rv7Tx reads this language, never English`, () => {
      const t = rv7Tx(lang);
      expect(t('rankingH')).toBe(LANGS[lang].rankingH);
      expect(t('rankingH')).not.toBe(RV7_EN.rankingH);
      expect(t('hwTop3', '฿60 / ฿30 / ฿20')).toContain('฿60 / ฿30 / ฿20');
    });
    it(`${lang}: day names and "ago" are in this language`, () => {
      expect(dayShort('2026-12-07', lang)).not.toMatch(/[A-Za-z]/);
      expect(dayLong('2026-12-07', lang)).not.toMatch(/[A-Za-z]/);
      expect(ago(new Date(Date.now() - 3 * 3600e3).toISOString(), Date.now(), lang)).not.toMatch(/[A-Za-z]/);
    });
  }
});
