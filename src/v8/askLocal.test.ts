import { describe, expect, it, beforeEach } from 'vitest';
import { askPendingSet, askPendingTake, askSentLoad, askSentSave, askSentText, bkkDay } from './askLocal';

const mem: Record<string, string> = {};
beforeEach(() => {
  for (const k of Object.keys(mem)) delete mem[k];
  (globalThis as unknown as { localStorage: Storage }).localStorage = {
    getItem: (k: string) => (k in mem ? mem[k] : null), setItem: (k: string, v: string) => { mem[k] = String(v); },
    removeItem: (k: string) => { delete mem[k]; }, clear: () => undefined, key: () => null, length: 0,
  } as Storage;
});

describe('one-tap Ask a local', () => {
  it('uses the Bangkok day (UTC+7)', () => {
    expect(bkkDay(Date.UTC(2026, 11, 3, 17, 30))).toBe('2026-12-04');
    expect(bkkDay(Date.UTC(2026, 11, 3, 16, 30))).toBe('2026-12-03');
  });
  it('keeps the sent state for the rest of the Bangkok day only', () => {
    const t = Date.UTC(2026, 11, 4, 3, 0);
    askSentSave('esim', 3, t);
    expect(askSentLoad(t)).toEqual({ esim: { s: 'sent', n: 3 } });
    expect(askSentLoad(t + 20 * 3600e3)).toEqual({});
  });
  it('the signed-out question is sent once after sign-in, and only within 2 hours', () => {
    const t = 1_800_000_000_000;
    askPendingSet('taxi', 'Hi! Is 50 baht normal?', t);
    expect(askPendingTake(t + 60_000)).toEqual({ deal: 'taxi', text: 'Hi! Is 50 baht normal?' });
    expect(askPendingTake(t + 60_000)).toBeNull();
    askPendingSet('taxi', 'x', t);
    expect(askPendingTake(t + 3 * 3600e3)).toBeNull();
  });
  it('one language at a time', () => {
    expect(askSentText(3, false)).toBe('Sent to 3 locals. Replies come to your chats.');
    expect(askSentText(1, false)).toBe('Sent to 1 local. Replies come to your chats.');
    expect(askSentText(3, true)).not.toMatch(/[A-Za-z]/);
  });
});
