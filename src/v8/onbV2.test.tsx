/** Onboarding v2 + This or That v2 (3 Dec): copy rules, consent parity with the face checks, first-hello queue, pre-sign-in vote. */
import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FACE_AWS_CONSENT, FACE_PHONE_CONSENT, FirstHelloSheet, ONB_V2, dropHello, endFirstRun, firstRunOn, markFirstRun, peekHello, queueHello } from './onbV2';
import { FACE_AWS_CONSENT_VERSION } from './V5VerifyAws';
import { FACE_CONSENT_VERSION } from './v5Face';
import { TOT_DEMO, TotTeaser, TwinPromise, peekTotPick, stashTotPick, takeTotPick, totTx } from './tot2';
import { V5_L, KX_L } from './v5Strings';

afterEach(cleanup);
const NEVER_EN = /\b(date|dating|match|meet locals|companion|girls|traveller meetup|Bangkok Locals)\b/i;
const NEVER_TH = ['เดท', 'หาคู่', 'หาเพื่อนเที่ยว', 'ค่ะ'];

describe('onboarding v2 copy', () => {
  it('every line in all six languages; the prize on the pre-account lines; no never-words', () => {
    const keys = Object.keys(ONB_V2.en);
    for (const l of ['th', 'zh', 'hi', 'ja', 'ko']) for (const k of keys) expect((ONB_V2[l] as Record<string, string>)[k], `${l}.${k}`).toBeTruthy();
    for (const k of ['prize', 'joinBar', 'signinS', 'cardPrize']) for (const l of Object.keys(ONB_V2)) expect((ONB_V2[l] as Record<string, string>)[k]).toContain('฿1,200');
    for (const v of Object.values(ONB_V2.en)) expect(NEVER_EN.test(v), v).toBe(false);
    for (const v of Object.values(ONB_V2.th)) for (const w of NEVER_TH) expect(v.includes(w), v).toBe(false);
    for (const t of [totTx('en'), totTx('th')]) for (const v of Object.values(t)) { const s = typeof v === 'function' ? v('X' as never) : v; expect(NEVER_EN.test(String(s)), String(s)).toBe(false); for (const w of NEVER_TH) expect(String(s).includes(w)).toBe(false); }
  });
  it('the consent saved on the first-hello sheet is the face checks’ own version, and its words exist in Thai', () => {
    expect(FACE_AWS_CONSENT).toBe(FACE_AWS_CONSENT_VERSION);
    expect(FACE_PHONE_CONSENT).toBe(FACE_CONSENT_VERSION);
    for (const k of ['Your face data', 'Questions or deletion: ops@kringapp.com']) expect(V5_L.th[k] || KX_L.th[k], k).toBeTruthy();
  });
});

describe('first hello', () => {
  it('unverified: the hello is shown, the button waits for the consent tick and saves the right consent', () => {
    localStorage.clear();
    const go = vi.fn();
    const { container } = render(<FirstHelloSheet lang="en" L={(s) => s} name="Jaaaa" photo={null} body="Hi Jaaaa! 👋 Hi from Kring." verified={false} aws={false} onGo={go} onLater={() => {}} />);
    expect(container.querySelector('#fhHello')!.textContent).toContain('Hi Jaaaa!');
    expect((container.querySelector('#fhGo') as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(container.querySelector('#fhAgree')!);
    fireEvent.click(container.querySelector('#fhGo')!);
    expect(go).toHaveBeenCalled();
    expect(localStorage.getItem('kr8_face_consent')).toBe(FACE_CONSENT_VERSION);
    expect(localStorage.getItem('kr8_face_aws_consent')).toBeNull();
  });
  it('verified: one tap, no consent box; the queue and the first-run window', () => {
    const { container } = render(<FirstHelloSheet lang="th" L={(s) => s} name="Jaaaa" photo={null} body="สวัสดี" verified onGo={() => {}} onLater={() => {}} />);
    expect(container.querySelector('#fhAgree')).toBeNull();
    expect(container.querySelector('#fhGo')!.textContent).toBe('ส่งคำทักทาย');
    queueHello({ id: 'u1', name: 'Jaaaa', photo: null, body: 'hi' });
    expect(peekHello()!.id).toBe('u1'); dropHello(); expect(peekHello()).toBeNull();
    markFirstRun(); expect(firstRunOn()).toBe(true); expect(firstRunOn(Date.now() + 4 * 864e5)).toBe(false); endFirstRun(); expect(firstRunOn()).toBe(false);
  });
});

describe('This or That v2', () => {
  it('before the vote: the twin hook and a words-only vote line (no counts, no per-side numbers); a tap is the vote', () => {
    const pick = vi.fn();
    const { container } = render(<TotTeaser lang="en" d={{ ...TOT_DEMO, a_blur: ['data:image/jpeg;base64,AA=='], b_blur: [] }} onPick={pick} />);
    expect(container.querySelector('#t2Tease')!.textContent).toContain('Vote +1 Ring and meet your Kring twin');
    expect(container.textContent).toContain('Kring is voting');   // 4 Dec: never a member count
    expect(container.textContent).not.toMatch(/\d+ votes?/);
    expect(container.textContent).not.toMatch(/\d+%/);
    fireEvent.click(container.querySelector('[data-side="b"]')!);
    expect(pick).toHaveBeenCalledWith('b');
  });
  it('a signed-out pick waits on the phone and is taken once', () => {
    stashTotPick('2026-12-03', 'a');
    expect(peekTotPick()!.k).toBe('a');
    expect(takeTotPick()!.k).toBe('a');
    expect(takeTotPick()).toBeNull();
  });
  it('after the vote: the promise never shows a face before 5 messages each', () => {
    const hi = vi.fn();
    const { container } = render(<TwinPromise lang="th" choice="รูฟท็อปบาร์" onHi={hi} />);
    expect(container.textContent).toContain('คนละ 5 ข้อความเห็นหน้ากัน');
    fireEvent.click(container.querySelector('#twinHiBig')!);
    expect(hi).toHaveBeenCalled();
  });
});
