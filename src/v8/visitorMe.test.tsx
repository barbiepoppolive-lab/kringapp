/** Visitor Me (founder 5 Dec 01:12 IST): prize orb + live countdown, board peek (top 3, locked seats, no counts), live card, one sign-up. */
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const peekMock = vi.fn();
vi.mock('./v5Live', async (orig) => ({ ...(await orig<typeof import('./v5Live')>()), v5BoardPeek: () => peekMock() }));
import { BoardPeekSheet, VisitorMe, dailyPeek, leftParts, peekName, vmTx, weekEndAt, VM_NAME } from './VisitorMe';
import { setD2ForTest } from './d2Switch';
import { TOT_DEMO } from './tot2';

const L = (s: string) => s;
// test-only stand-ins (never on the site)
const PEEK = { ends_at: '2026-12-06T17:00:00+00:00', faces: true, top: [
  { rank: 1, rings: 207, prize: 1200, name: '$Testa$🌟', photo: 'data:image/jpeg;base64,AA==' },
  { rank: 2, rings: 165, prize: 550, name: null, photo: null },
  { rank: 3, rings: 132, prize: 400, name: 'Wtest', photo: 'data:image/jpeg;base64,BB==' }] };
const mount = (lang = 'en', on: Partial<{ onJoin: () => void; onTotPick: (k: 'a' | 'b') => void }> = {}) => render(
  <div className="v8-app-root"><VisitorMe lang={lang} L={L} settingsLabel="Settings" tot={TOT_DEMO} onSettings={() => {}} onJoin={on.onJoin || (() => {})} onTotPick={on.onTotPick || (() => {})} /></div>);

beforeEach(() => { try { localStorage.clear(); } catch { /* */ } peekMock.mockReset(); peekMock.mockResolvedValue(PEEK); });
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe('visitor Me', () => {
  it('the week ends Monday 00:00 Bangkok (Sunday 17:00 UTC); the countdown never goes negative', () => {
    const fri = Date.UTC(2026, 11, 4, 20, 0);   // Fri 4 Dec 20:00 UTC
    expect(new Date(weekEndAt(fri)).toISOString()).toBe('2026-12-06T17:00:00.000Z');
    expect(new Date(weekEndAt(Date.UTC(2026, 11, 6, 17, 0))).toISOString()).toBe('2026-12-13T17:00:00.000Z');
    expect(leftParts(weekEndAt(fri), fri)).toEqual([1, 21, 0]);
    expect(leftParts(0, 5)).toEqual([0, 0, 0]);
    expect(vmTx('en').left(1, 21, 0)).toBe('1d 21h left');
    expect(vmTx('th').left(0, 3, 5)).toBe('เหลือ 3 ชม. 5 นาที');
    expect(vmTx('en').left(0, 0, 0)).toBe('1m left');
  });
  it('names: first word, no emoji or symbols', () => {
    expect(peekName('$Jasmines$🌟')).toBe('Jasmines');
    expect(peekName('Pichy Review💗')).toBe('Pichy');
    expect(peekName(null)).toBe('');
  });
  it('the orb carries the prize inside and the countdown; a tap opens the board peek', async () => {
    const { container } = mount();
    const orb = container.querySelector('#meOrb')!;
    expect(orb.classList.contains('vis')).toBe(true);
    expect(orb.querySelector('.r10-orbv')!.textContent).toBe('up to฿1,200');
    expect(orb.querySelector('#meOrbLine')!.textContent).toMatch(/left$/);
    expect(orb.querySelector('.r10-orbd')).toBeNull();   // no empty progress rings for a visitor
    await act(async () => { fireEvent.click(orb); });
    const peek = container.querySelector('#vmPeek')!;
    expect(peek).not.toBeNull();
    const seats = [...peek.querySelectorAll('.vm-seat')];
    expect(seats.map((s) => s.getAttribute('data-rank'))).toEqual(['2', '1', '3']);   // podium order
    expect(peek.querySelector('.vm-seat.r1 .vm-sn')!.textContent).toBe('Testa');
    expect(peek.querySelector('.vm-seat.r2')!.classList.contains('lock')).toBe(true);   // not public: no name, no photo
    expect(peek.querySelector('.vm-seat.r2 img')).toBeNull();
    expect(peek.querySelectorAll('img').length).toBe(2);
    expect(peek.textContent).toContain('฿1,200');
    expect(peek.textContent).toContain('Your spot?');
  });
  it('never shows member counts or percentages', async () => {
    const { container } = mount();
    await act(async () => { fireEvent.click(container.querySelector('#meOrb')!); });
    const all = document.body.textContent || '';
    expect(all).not.toMatch(/\d+\s?%/);
    expect(all).not.toMatch(/\d+\s+(members|people|votes)/i);
  });
  it('before m306 (no faces): locked seats with the prizes only', () => {
    const { container } = render(<div className="v8-app-root"><BoardPeekSheet lang="en" now={Date.UTC(2026, 11, 4, 20)} loading={false} onJoin={() => {}} onClose={() => {}}
      d={{ ends_at: null, faces: false, top: [1, 2, 3].map((r) => ({ rank: r, rings: null, prize: [1200, 550, 400][r - 1], name: null, photo: null })) }} /></div>);
    expect(container.querySelectorAll('.vm-seat.lock').length).toBe(3);
    expect(container.querySelectorAll('img').length).toBe(0);
    expect(container.querySelector('.vm-ph p')!.textContent).toBe('Ends in 1d 21h');
  });
  it('the card fills in as the name is typed and the name waits for the card step', () => {
    const { container } = mount();
    const inp = container.querySelector('#vmName') as HTMLInputElement;
    fireEvent.change(inp, { target: { value: 'Mia Test' } });
    expect(container.querySelector('.kx-nm')!.textContent).toBe('Mia');
    expect(container.querySelector('#vmHi')!.textContent).toBe('Hey Mia, look around, it’s free ✨');   // 15 Dec proposal 11(b)
    expect(container.querySelector('#guestSignInBtn')!.textContent).toContain('Join free · get Mia’s card');
    expect(localStorage.getItem(VM_NAME)).toBe('Mia Test');
    fireEvent.change(inp, { target: { value: '' } });
    expect(localStorage.getItem(VM_NAME)).toBeNull();
  });
  it('one sign-up button; This or That pick goes to the app (same reveal as the landing); no Saved row', () => {
    const join = vi.fn(); const pick = vi.fn();
    const { container } = mount('en', { onJoin: join, onTotPick: pick });
    expect(container.querySelectorAll('#guestSignInBtn').length).toBe(1);
    fireEvent.click(container.querySelector('#guestSignInBtn')!);
    expect(join).toHaveBeenCalledTimes(1);
    fireEvent.click(container.querySelector('#vmTot [data-side="b"]')!);
    expect(pick).toHaveBeenCalledWith('b');
    expect(container.textContent).not.toMatch(/Saved/);
  });
  it('Thai mode is Thai only (no English words besides LINE / Google / LV)', () => {
    const { container } = mount('th');
    const txt = (container.querySelector('#vmeRoot') as HTMLElement).textContent || '';
    const en = txt.replace(/LINE|Google|LV|฿[\d,]+/g, '').match(/[A-Za-z]{3,}/g) || [];
    expect(en.filter((w) => !['NEWCOMER'].includes(w))).toEqual([]);
  });
  it('the orb is the only always-on glow; motion respects reduce', () => {
    const css = readFileSync(resolve(__dirname, 'visitorMe.css'), 'utf8');
    expect(css).toMatch(/\.vm-card \.kx-lv \{[^}]*box-shadow: none/);
    expect(css).toMatch(/\.vm-tot \.t2-live \{ box-shadow: none/);
    expect(css).toMatch(/prefers-reduced-motion: reduce/);
  });
  it('22 Dec: under the daily race the peek is today’s three top seats (฿150 / ฿80 / ฿50), never the weekly board', () => {
    expect(dailyPeek(null).top.map((x) => x.prize)).toEqual([150, 80, 50]);   // the app's own copy of the prize table when the rules have not answered
    expect(dailyPeek({ daily2_thb_1: 200, daily2_thb_2: 90, daily2_thb_3: 60 }).top.map((x) => x.prize)).toEqual([200, 90, 60]);   // the server's settings win
    setD2ForTest(true);
    try {
      const { container } = render(<div className="v8-app-root"><BoardPeekSheet lang="en" now={Date.UTC(2026, 11, 22, 6)} loading={false} onJoin={() => {}} onClose={() => {}}
        d={dailyPeek({ daily2_thb_1: 150, daily2_thb_2: 80, daily2_thb_3: 50 })} /></div>);
      const txt = container.querySelector('#vmPeek')!.textContent || '';
      expect(container.querySelector('#vmPeekH')!.textContent).toBe('Today’s race: top 3');
      expect(txt).toContain('1st place'); expect(txt).toContain('฿150'); expect(txt).toContain('฿80'); expect(txt).toContain('฿50');
      expect(txt).not.toMatch(/week|1,200|550|Kring member/i);
      expect(container.querySelector('.vm-ph p')!.textContent).toBe('Ends in 7h 0m');   // 20:00 Bangkok = 13:00 UTC
      expect(container.querySelectorAll('img').length).toBe(0);
    } finally { setD2ForTest(null); }
  });
});
