/** This or That reveal (founder 4 Dec 20:15, m303): line from real votes, blurred members, ONE face, personal button; plain sheet otherwise. */
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TOT_DEMO, TwinJoinSheet, stashTotPick, takeTotHi, takeTotPick, totHiBody, totTx, type TotPublic } from './tot2';
import { FirstHelloSheet } from './onbV2';

afterEach(() => { cleanup(); vi.useRealTimers(); });
// test-only stand-ins (never on the site): the face card carries a name and a photo, blurred cards only an initial, area and a blur
const BL = 'data:image/jpeg;base64,AA==';
const D: TotPublic = { ...TOT_DEMO, reveal: true, live: true, a_line: 'minor', b_line: 'major',
  a_tw: [{ face: true, i: 'T', name: 'Testa 💗', area: 'Ari', photo: 'data:image/jpeg;base64,BB==', blur: BL, k: '0123456789abcdef0123456789abcdef' }, { face: false, i: 'Q', area: 'Siam', blur: BL }, { face: false, i: 'Z', area: null, blur: BL }],
  b_tw: [{ face: true, i: 'W', name: 'Wtest', area: 'Sathorn', photo: 'data:image/jpeg;base64,CC==', blur: BL }, { face: false, i: 'X', area: 'Bangkok', blur: BL }, { face: false, i: 'Y', area: 'Ari', blur: BL }, { face: false, i: 'V', area: 'Silom', blur: BL }] };
const sheet = (d: TotPublic, k: 'a' | 'b', lang = 'en', on: Partial<{ onJoin: () => void; onChange: (k: 'a' | 'b') => void }> = {}) =>
  render(<TwinJoinSheet lang={lang} d={d} k={k} lineOn googleOn prize="Win up to ฿1,600 every week · free" trust="We never post for you · 18+ · 1 minute" line="Continue with LINE" google="Google" email="Email"
    onJoin={on.onJoin || (() => {})} onClose={() => {}} onChange={on.onChange} />);

describe('This or That reveal', () => {
  it('the line comes from the side word, never a number; the faces rule is not on this sheet', () => {
    const { container } = sheet(D, 'a');
    expect(container.querySelector('#t2jH')!.textContent).toBe('Rare pick: only a few chose this 👀');
    expect(container.textContent).not.toMatch(/\d+ ?%|\d+ votes/);
    expect(container.textContent).not.toContain('Faces show');
    expect(container.textContent).toContain('We never post for you · 18+ · 1 minute');
    expect(container.textContent).toContain('฿1,600');
  });
  it('only the face card has a photo and a name; blurred cards show initial · area only', () => {
    const { container } = sheet(D, 'b');
    const cards = [...container.querySelectorAll('.t2-rv-c')];
    expect(cards.length).toBe(4);
    expect(container.querySelectorAll('img.t2-rv-ph').length).toBe(1);
    const blurred = cards.filter((c) => !c.classList.contains('face'));
    expect(blurred.map((c) => c.textContent)).toEqual(['X · Bangkok', 'Y · Ari', 'V · Silom']);
    for (const c of blurred) expect(c.querySelector('img')).toBeNull();
  });
  it('the button turns personal after the reveal (emoji stripped); a tap still opens the normal sign-up', () => {
    vi.useFakeTimers();
    const join = vi.fn();
    const { container } = sheet(D, 'a', 'en', { onJoin: join });
    expect(container.querySelector('#t2Line')!.textContent).toBe('Continue with LINE');
    act(() => { vi.advanceTimersByTime(2100); });
    expect(container.querySelector('#t2Line')!.textContent).toBe('Say hi to Testa');
    expect(container.querySelector('.t2-sheet')!.className).toContain('st3');
    fireEvent.click(container.querySelector('#t2Line')!);
    expect(join).toHaveBeenCalledWith('line');
  });
  it('Thai: one language only, natural lines and ทักทาย <name>', () => {
    vi.useFakeTimers();
    const { container } = sheet(D, 'b', 'th');
    expect(container.querySelector('#t2jH')!.textContent).toBe('คุณเลือกเหมือนคนกรุงเทพฯ ส่วนใหญ่ 🙌');
    act(() => { vi.advanceTimersByTime(2100); });
    expect(container.querySelector('#t2Line')!.textContent).toBe('ทักทาย Wtest');
    expect(container.textContent).toContain('สาทร');
    expect(container.textContent).not.toMatch(/Picked|Change|Say hi/);
    expect(totTx('th').line.split).toBe('คนกรุงเทพฯ เสียงแตกกันเลยข้อนี้ 🤝');
  });
  it('after a change the new side replays from the start (no flash of the old face)', () => {
    vi.useFakeTimers();
    const mk = (k: 'a' | 'b') => <TwinJoinSheet lang="en" d={D} k={k} lineOn googleOn prize="p" trust="t" line="Continue with LINE" google="Google" email="Email" onJoin={() => {}} onClose={() => {}} onChange={() => {}} />;
    const { container, rerender } = render(mk('a'));
    act(() => { vi.advanceTimersByTime(2100); });
    expect(container.querySelector('.t2-sheet')!.className).toContain('st3');
    rerender(mk('b'));
    expect(container.querySelector('.t2-sheet')!.className).toContain('st0');
    expect(container.querySelector('#t2Line')!.textContent).toBe('Continue with LINE');
    act(() => { vi.advanceTimersByTime(2100); });
    expect(container.querySelector('#t2Line')!.textContent).toBe('Say hi to Wtest');
  });
  it('the visitor can change the pick', () => {
    const ch = vi.fn();
    const { container } = sheet(D, 'a', 'en', { onChange: ch });
    fireEvent.click(container.querySelector('#t2Change')!);
    expect(ch).toHaveBeenCalledWith('b');
  });
  it('no m303 rows (or fewer than 3): the plain sheet, no reveal, no fake people, no faces rule', () => {
    for (const d of [TOT_DEMO, { ...D, a_tw: D.a_tw!.slice(0, 2) }]) {
      const { container, unmount } = sheet(d, 'a');
      expect(container.querySelector('#t2Reveal')).toBeNull();
      expect(container.querySelector('#t2jH')!.textContent).toBe('Your twin is waiting 👀');
      expect(container.textContent).not.toContain('Faces show');
      expect(container.querySelector('#t2Line')!.textContent).toBe('Continue with LINE');
      unmount();
    }
  });
  it('a pick on an older question is stashed as not-live (not cast as today’s vote)', () => {
    stashTotPick('2026-12-02', 'b', false);
    expect(takeTotPick()).toMatchObject({ day: '2026-12-02', k: 'b', live: false });
    stashTotPick('2026-12-04', 'a');
    expect(takeTotPick()!.live).toBe(true);
  });
  it('"Say hi to <name>": every sign-up route carries the revealed member token (once); blurred cards never carry one', () => {
    for (const via of ['t2Line', 't2Google', 't2Email']) {
      const join = vi.fn();
      const { container, unmount } = sheet(D, 'a', 'en', { onJoin: join });
      fireEvent.click(container.querySelector('#' + via)!);
      expect(join).toHaveBeenCalled();
      expect(takeTotHi()).toEqual({ k: '0123456789abcdef0123456789abcdef', name: 'Testa', choice: 'Rooftop bar' });
      expect(takeTotHi()).toBeNull();
      unmount();
    }
    const { container } = sheet(D, 'b');
    fireEvent.click(container.querySelector('#t2Line')!);
    expect(takeTotHi()).toBeNull();   // side b's face card has no token in this fixture: nothing is carried
  });
  it('after sign-up: the hello to that member is pre-filled, editable, and only sent by the member', () => {
    const go = vi.fn(); const edit = vi.fn();
    const body = totHiBody('en', 'Testa', 'Rooftop bar');
    expect(body).toBe('Hi Testa! 👋 I picked "Rooftop bar" too 🙌');
    expect(totHiBody('th', 'Testa', 'รูฟท็อปบาร์')).toBe('สวัสดี Testa! 👋 เราก็เลือก "รูฟท็อปบาร์" เหมือนกันเลย 🙌');
    const { container } = render(<FirstHelloSheet lang="en" L={(s) => s} name="Testa" photo={null} body={body} onBody={edit} verified onGo={go} onLater={() => {}} />);
    const ta = container.querySelector('#fhHelloEdit') as HTMLTextAreaElement;
    expect(ta.value).toBe(body);
    fireEvent.change(ta, { target: { value: body + ' Coffee?' } });
    expect(edit).toHaveBeenCalledWith(body + ' Coffee?');
    expect(go).not.toHaveBeenCalled();
  });
});
