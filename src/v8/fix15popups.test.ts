/**
 * 15 Dec 2026 fix 6: a returning member gets at most ONE tip or sheet per app open; the rest wait (nothing is deleted).
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { _resetOpenSlot, openSlotFree, openSlotHolder, takeOpenSlot } from './openGate';
import { markPopShown, pickPopup, popShownThisOpen } from './engage9';

describe('fix 6: one popup per app open', () => {
  beforeEach(() => _resetOpenSlot());
  it('the first popup takes the slot; the same popup may keep rendering; every other one waits', () => {
    expect(openSlotFree()).toBe(true);
    expect(takeOpenSlot('photoIntro')).toBe(true);
    expect(takeOpenSlot('photoIntro')).toBe(true);
    expect(takeOpenSlot('coach')).toBe(false);
    expect(takeOpenSlot('tasksBubble')).toBe(false);
    expect(takeOpenSlot('a2hs')).toBe(false);
    expect(openSlotHolder()).toBe('photoIntro');
  });
  it('a tip that showed keeps the daily check-in sheet (and every Engage9 pop) for the next open', () => {
    takeOpenSlot('coach');
    expect(popShownThisOpen()).toBe(true);
    expect(pickPopup({ A2: true, E1: true }, popShownThisOpen())).toBeNull();
  });
  it('the daily check-in sheet that showed keeps the tips for the next open', () => {
    expect(pickPopup({ A2: true }, popShownThisOpen())).toBe('A2');
    markPopShown('A2');
    expect(takeOpenSlot('photoIntro')).toBe(false);
    expect(takeOpenSlot('coach')).toBe(false);
  });
  it('a new app open (fresh module state) has a free slot again', () => {
    takeOpenSlot('coach'); _resetOpenSlot();
    expect(takeOpenSlot('photoIntro')).toBe(true);
  });
});
