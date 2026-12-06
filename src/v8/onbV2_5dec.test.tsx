/** Onboarding v2 (5 Dec, Ploy user test): every part behind its own switch, default OFF; the switch ON behaviour of each part. */
import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { flagsFromRules, onbFlags, ONB_PARTS, parseOnbList, setOnbFlagsForTest } from './onbFlags';
import { escapeOnStart, escapePlan } from './escape';
import { inAppJoinPlan } from './onbJoin';
import { bankTot, TOT_BANK } from './totBank';
import { TOT_DEMO, TOT_V2, TwinJoinSheet, takeHiInviter } from './tot2';
import { FirstHelloSheet, HELLO_V2 } from './onbV2';
import { CARD_V2 } from './onbCardV2';
import { FACE_V2, FaceIntroSheet } from './V5Unverified';
import { GENDER_V2 } from './V5GenderAsk';
import { MSG_FROM_TX } from './msgFrom';
import { FACE_AWS_CONSENT_V2 } from './V5VerifyAws';

afterEach(() => { cleanup(); setOnbFlagsForTest(null); try { localStorage.clear(); sessionStorage.clear(); } catch { /* */ } });

const UA = {
  lineAndroid: 'Mozilla/5.0 (Linux; Android 13; SM-A546E Build/TP1A.220624.014; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/124.0.0.0 Mobile Safari/537.36 Line/14.6.1/IAB',
  lineIos: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Safari Line/14.6.0',
  igAndroid: 'Mozilla/5.0 (Linux; Android 13; SM-A546E Build/TP1A.220624.014; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/124.0.0.0 Mobile Safari/537.36 Instagram 330.0.0.40.92 Android',
  igIos: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 330.0.0.30.89',
  chrome: 'Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36',
};
const HREF = 'https://kringapp.com/app/?ref=k00412';
const NEVER_TH = ['เดท', 'หาคู่', 'ค่ะ', 'แฟน', 'ทะเลาะ'];
const NEVER_EN = /\b(date|dating|match|couple|fight|boyfriend|girlfriend|hook ?up)\b/i;

describe('switches', () => {
  it('all OFF by default, from the live rules only exactly 1 turns a part on', () => {
    setOnbFlagsForTest(null);
    expect(Object.values(onbFlags()).every((v) => v === false)).toBe(true);
    expect(flagsFromRules({ onb_v2_line: 1, onb_v2_reveal: '1', onb_v2_face: 2, onb_v2_signup: 0 })).toMatchObject({ line: true, reveal: true, face: false, signup: false, inapp: false });
    expect(flagsFromRules(null)).toEqual(Object.fromEntries(ONB_PARTS.map((p) => [p, false])));
  });
  it('?onb2= / VITE_ONB_V2 words', () => {
    expect(parseOnbList('')).toBeNull();
    expect(parseOnbList('all')).toEqual(Object.fromEntries(ONB_PARTS.map((p) => [p, true])));
    expect(parseOnbList('off')).toEqual(Object.fromEntries(ONB_PARTS.map((p) => [p, false])));
    expect(parseOnbList('line, reveal+qbank,bogus')).toMatchObject({ line: true, reveal: true, qbank: true, inapp: false, signup: false });
  });
});

describe('A · LINE: no automatic jump', () => {
  const fl = { autoTried: false, firstShown: false, back: false };
  it('switch OFF: the old silent openExternalBrowser jump (unchanged)', () => {
    const p = escapePlan(HREF, UA.lineAndroid);
    expect(escapeOnStart(p, fl).kind).toBe('auto');
    expect(escapeOnStart(p, fl, { lineStay: false }).kind).toBe('auto');
  });
  it('switch ON: nothing jumps inside LINE (Android and iPhone); other apps are unchanged', () => {
    for (const ua of [UA.lineAndroid, UA.lineIos]) expect(escapeOnStart(escapePlan(HREF, ua), fl, { lineStay: true }).kind).toBe('none');
    expect(escapeOnStart(escapePlan(HREF, UA.lineAndroid), { ...fl, back: true }, { lineStay: true }).kind).toBe('none');
  });
});

describe('B · Instagram / Facebook in-app browsers', () => {
  it('switch OFF: nothing changes', () => {
    expect(inAppJoinPlan(false, UA.igAndroid, HREF)).toMatchObject({ hideLine: false, out: null });
  });
  it('switch ON: Android → Chrome (same page, ?ref kept), iPhone → email first + Safari link; never the LINE button', () => {
    const a = inAppJoinPlan(true, UA.igAndroid, HREF, 'k00412');
    expect(a.hideLine).toBe(true);
    expect(a.out).toMatch(/^intent:\/\/kringapp\.com\/app\/\?ref=k00412&kr_via=inapp#Intent;scheme=https;package=com\.android\.chrome;/);
    const i = inAppJoinPlan(true, UA.igIos, HREF, 'k00412');
    expect(i).toMatchObject({ hideLine: true, out: null });
    expect(i.safari).toBe('x-safari-https://kringapp.com/app/?ref=k00412');
  });
  it('LINE itself and real browsers are never touched by B', () => {
    expect(inAppJoinPlan(true, UA.lineAndroid, HREF).hideLine).toBe(false);
    expect(inAppJoinPlan(true, UA.chrome, HREF).hideLine).toBe(false);
  });
});

describe('C · the reveal never shows a stranger', () => {
  const d = { ...TOT_DEMO, day: '2026-12-05', reveal: true, a_line: 'major' as const,
    a_tw: [{ face: true, i: 'R', area: 'Ari', blur: 'data:,', name: 'Reaper', photo: 'https://x/r.jpg', k: '0'.repeat(32) }, { face: false, i: 'A', area: null, blur: 'data:,' }, { face: false, i: 'B', area: null, blur: 'data:,' }] };
  const base = { lang: 'th', d, k: 'a' as const, lineOn: true, googleOn: false, prize: 'รับสูงสุด ฿1,200 ต่อสัปดาห์ + ฿60 ต่อวัน · ฟรี', trust: 't', line: 'เข้าด้วย LINE', google: 'g', email: 'อีเมล', onJoin: vi.fn(), onClose: vi.fn() };
  it('switch OFF: the old reveal (a stranger’s face + "Say hi to <stranger>") — what the test flagged', () => {
    const r = render(<TwinJoinSheet {...base} />);
    expect(r.container.querySelector('#t2Reveal')).toBeTruthy();
  });
  it('switch ON, invite link: the sentence + the INVITER, main button "Say hi to <inviter>", no stranger anywhere', () => {
    const onJoin = vi.fn();
    const r = render(<TwinJoinSheet {...base} onJoin={onJoin} v2={{ invite: { name: 'Jaaaa', photo: 'https://x/j.jpg' } }} />);
    const t = r.container.textContent || '';
    expect(t).toContain(TOT_V2.th.major);
    expect(t).toContain('Jaaaa ชวนคุณมา');
    expect(t).not.toContain('Reaper');
    expect(r.container.querySelector('#t2Reveal')).toBeNull();
    expect(r.container.querySelector('#t2Line')!.textContent).toContain('ทักทาย Jaaaa');
    fireEvent.click(r.container.querySelector('#t2Line')!);
    expect(onJoin).toHaveBeenCalledWith('line');
    expect(takeHiInviter()).toBe(true);
  });
  it('switch ON, no invite: a sentence only — no face, no name, the main button is just "join"', () => {
    const r = render(<TwinJoinSheet {...base} v2={{ invite: null }} />);
    expect(r.container.querySelectorAll('img').length).toBe(0);
    expect(r.container.textContent).not.toContain('Reaper');
    expect(r.container.querySelector('#t2Line')!.textContent).toBe(base.line);
    expect(r.container.textContent).toContain('คนไทยส่วนใหญ่เลือกเหมือนคุณ 🙌');
  });
  it('the hello to the inviter: "ฮัลโหล {inviter}! {name}มาแล้วน้า 👋", Send / Later, no face words, no tick', () => {
    expect(HELLO_V2.th.body('Jaaaa', 'พลอย')).toBe('ฮัลโหล Jaaaa! พลอยมาแล้วน้า 👋');
    const r = render(<FirstHelloSheet lang="th" L={(s) => s} name="Jaaaa" photo={null} body={HELLO_V2.th.body('Jaaaa', 'พลอย')} onBody={() => undefined} verified={false} onGo={vi.fn()} onLater={vi.fn()} v2 />);
    expect(r.container.querySelector('input[type=checkbox]')).toBeNull();
    expect(r.container.textContent).not.toMatch(/เซลฟี่|ใบหน้า|สแกน/);
    expect(r.container.querySelector('#fhGo')!.textContent).toBe('ส่งเลย');
    expect(r.container.textContent).toContain('ทักทาย Jaaaa คนที่ชวนคุณมา');
  });
});

describe('D · sign-up: nickname → one photo + ONE tick', () => {
  it('the founder’s words, the steps are Name · Photo only (no Face)', () => {
    expect(CARD_V2.th.tick.join('') + 'ของกริ๊ง!').toBe('ฉันอายุ 18 ปีขึ้นไป และยอมรับกติกาและนโยบายของกริ๊ง!');
    expect(CARD_V2.th.steps).toEqual(['ชื่อ', 'รูป']);
    expect(CARD_V2.th.nameS).toContain('ชื่อเล่นก็ได้');
    expect(CARD_V2.th.useLine).toBe('ใช้รูปจาก LINE');
    expect(GENDER_V2.th.none).toBe('ไม่ระบุ');
    expect(GENDER_V2.th.why).toBe('ใช้สำหรับตัวเลือก ‘เฉพาะผู้หญิงทักได้’');
  });
});

describe('E · face check at payoff moments', () => {
  it('3 true lines + one PDPA consent sentence; the consent is recorded as its own version', () => {
    for (const l of [FACE_V2.th, FACE_V2.en]) { expect(l.aws.length).toBe(3); expect(l.phone.length).toBe(3); expect(l.consent).toMatch(/PDPA/); expect(l.consent).toContain('ops@kringapp.com'); }
    expect(FACE_V2.th.aws.join(' ')).toContain('30 วัน');
    expect(FACE_V2.en.aws.join(' ')).not.toMatch(/isn.t stored|never stored/i);   // copy rule since 20 Nov
    expect(FACE_AWS_CONSENT_V2 >= 'face-2026-11-19a').toBe(true);              // the server accepts it
    expect(/^face-\d{4}-\d{2}-\d{2}[a-z]?$/.test(FACE_AWS_CONSENT_V2)).toBe(true);
  });
  it('the sheet names the moment (prize / weekly board) and saves the v2 consent on Start', () => {
    const onStart = vi.fn();
    const r = render(<FaceIntroSheet lang="th" why="board" onStart={onStart} onClose={vi.fn()} v2={{ aws: true }} />);
    expect(r.container.textContent).toContain('รับ ✓ ตัวจริง');
    expect(r.container.textContent).toContain('ขึ้นบอร์ดประจำสัปดาห์');
    expect(r.container.querySelectorAll('#unvFacts li').length).toBe(3);
    fireEvent.click(r.container.querySelector('#unvStart')!);
    expect(onStart).toHaveBeenCalled();
    expect(localStorage.getItem('kr8_face_aws_consent')).toBe(FACE_AWS_CONSENT_V2);
  });
  it('switch OFF: the old "Quick face check" sheet', () => {
    const r = render(<FaceIntroSheet lang="en" why="hi" onStart={vi.fn()} onClose={vi.fn()} />);
    expect(r.container.querySelector('[data-v2]')).toBeNull();
  });
});

describe('F · first-visit question bank', () => {
  it('light Bangkok questions only, both photos exist, never cast as a vote', async () => {
    const fs = await import('node:fs');
    for (const q of TOT_BANK) {
      for (const s of [q.q_th, q.a_th, q.b_th]) for (const w of NEVER_TH) expect(s.includes(w), s).toBe(false);
      for (const s of [q.q_en, q.a_en, q.b_en]) expect(NEVER_EN.test(s), s).toBe(false);
      for (const f of [q.a_img, q.b_img]) expect(fs.existsSync(`public/media/places/${f}`), f).toBe(true);
    }
    const t = bankTot(Date.UTC(2026, 11, 5, 3));
    expect(t.live).toBe(false); expect(t.reveal).toBe(false); expect(t.n).toBe(0); expect(t.day.startsWith('bank-')).toBe(true);
    expect(TOT_BANK.some((q) => q.q_th === 'ไปทำงาน: BTS หรือ วินมอไซค์?')).toBe(true);
    expect(TOT_BANK.some((q) => q.q_th.includes('อารีย์ หรือ ทองหล่อ'))).toBe(true);
  });
});

describe('one language at a time · never-words', () => {
  it('Thai lines carry no English sentence, no never-words', () => {
    const th = [...Object.values(HELLO_V2.th).map((v) => (typeof v === 'function' ? (v as (a: string, b: string) => string)('Jaaaa', 'พลอย') : v)),
      ...Object.values(CARD_V2.th).flat().filter((v) => typeof v === 'string') as string[], ...FACE_V2.th.aws, FACE_V2.th.h, ...Object.values(MSG_FROM_TX.th.opts), MSG_FROM_TX.th.row];
    for (const s of th) { for (const w of NEVER_TH) expect(s.includes(w), s).toBe(false); expect(/[A-Za-z]{5,}\s+[A-Za-z]{4,}/.test(s.replace(/Amazon Web Services|ops@kringapp\.com|LINE|PDPA/g, '')), s).toBe(false); }
  });
  it('no member counts anywhere in the new lines; the prize line is "win up to ฿1,200 every week"', () => {
    expect(HELLO_V2.th.inH).toContain('รับสูงสุด ฿1,200 ต่อสัปดาห์ + ฿60 ต่อวัน');
    expect(HELLO_V2.en.inH).toContain('Win up to ฿1,200 a week + ฿60 a day');
    for (const s of [...FACE_V2.th.aws, ...Object.values(TOT_V2.th).map((v) => (typeof v === 'function' ? (v as (a: string) => string)('x') : v))]) expect(/\d+\s*(คน|members?)/.test(s), s).toBe(false);
  });
});
