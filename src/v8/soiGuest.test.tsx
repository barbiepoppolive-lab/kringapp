/** 25 Dec: visitors see the Soi street too (founder: "I think soi tab isn't visible to visitors"). */
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { act, fireEvent, render } from '@testing-library/react';
vi.mock('./ThreadView', () => ({ ThreadView: (q: { onBack?: () => void }) => <div id="thread"><button id="thBack" type="button" onClick={q.onBack} /></div> }));
vi.mock('./LuckShop', () => ({ calmMotion: () => true, loadDeck: () => Promise.resolve({ cards: [] }), LuckShop: (q: { hooks: { onPick: (k: string) => Promise<boolean> } }) => <button id="luckShop" type="button" onClick={() => { void q.hooks.onPick('love'); }} /> }));
vi.mock('./soiApi', () => ({ luckToday: vi.fn(() => Promise.resolve(null)), luckFlip: vi.fn(), luckGoal: vi.fn(), luckTrue: vi.fn() }));
import * as A from './soiApi';
import { V7Soi } from './V7Soi';
import { ACT_WHY, actTitle } from './gettingIn';

const el = (over: Record<string, unknown> = {}) => <V7Soi lang="en" uid={null} who="out" verified={false} myName="" myPhoto={null} toast={() => {}} onJoin={() => {}} onVerify={() => {}} onComments={() => {}} onQuestion={() => {}} onShare={() => {}} onVisitorGo={() => {}} {...over} />;
const wait = (ms: number) => act(async () => { await new Promise((r) => { setTimeout(r, ms); }); });

describe('the Soi street for a visitor', () => {
  beforeEach(() => { localStorage.clear(); sessionStorage.clear(); });
  it('lands on the street with all four signs; Thread opens and its arrow comes back; nothing is remembered', async () => {
    const onToday = vi.fn(); render(el({ onToday })); await wait(5);
    for (const s of ['luck', 'thread', 'today', 'tools']) expect(document.getElementById(`soiSign-${s}`)).toBeTruthy();
    expect(document.getElementById('thread')).toBeNull();
    fireEvent.click(document.getElementById('soiSign-thread')!); expect(document.getElementById('thread')).toBeTruthy();
    fireEvent.click(document.getElementById('thBack')!); expect(document.getElementById('thread')).toBeNull();
    fireEvent.click(document.getElementById('soiSign-today')!); fireEvent.click(document.getElementById('soiSign-tools')!); expect(onToday.mock.calls).toEqual([[false], [true]]);
    expect(Object.keys(localStorage).filter((k) => k.startsWith('kr8_rail_soi'))).toEqual([]);
  });
  it('Luck opens on a tap only; picking a topic asks to join and never draws a card', async () => {
    const onJoin = vi.fn(); render(el({ onJoin })); await wait(1700); expect(document.getElementById('luckShop')).toBeNull();
    fireEvent.click(document.getElementById('soiSign-luck')!); await wait(480); fireEvent.click(document.getElementById('luckShop')!); await wait(20);
    expect(onJoin).toHaveBeenCalledWith('luck'); expect(A.luckFlip).not.toHaveBeenCalled();
  });
  it('the join sheet names it in every language', () => {
    expect(ACT_WHY).toContain('luck'); expect(new Set(['en', 'th', 'zh', 'hi', 'ja', 'ko'].map((l) => actTitle(l, 'luck', ''))).size).toBe(6); expect(actTitle('en', 'luck', '')).toBe('Join free to see your card');
  });
});

describe('the Soi tab for a member (25 Dec, founder: it must not open the lucky card on its own)', () => {
  beforeEach(() => { localStorage.clear(); sessionStorage.clear(); (A.luckToday as unknown as { mockResolvedValue: (v: unknown) => void }).mockResolvedValue({ day: '2026-12-25', flipped: false, week: [] }); });
  const me = { uid: 'u1', who: 'member', verified: true };
  it('no card picked today: the street stays the street; the sign is the door', async () => {
    render(el(me)); await wait(5); await wait(2600); expect(document.getElementById('luckShop')).toBeNull(); expect(document.querySelector('.soi-street.walk')).toBeNull();
    fireEvent.click(document.getElementById('soiSign-luck')!); await wait(480); expect(document.getElementById('luckShop')).toBeTruthy();
  });
  it('a "pick your card" button elsewhere still opens Luck, once', async () => {
    const onOpened = vi.fn(); const r = render(el({ ...me, open: 'luck', onOpened })); await wait(5); await wait(520); expect(document.getElementById('luckShop')).toBeTruthy(); expect(onOpened).toHaveBeenCalledTimes(1);
    r.rerender(el({ ...me, open: null, onOpened, active: false })); await wait(5); expect(document.getElementById('luckShop')).toBeNull();
    r.rerender(el({ ...me, open: null, onOpened, active: true })); await wait(900); expect(document.getElementById('luckShop')).toBeNull();
  });
});
