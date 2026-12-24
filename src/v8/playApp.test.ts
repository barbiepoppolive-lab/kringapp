import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  EXIT_WINDOW_MS, PLAY_INTENT, RATE_GAP_MS, RATE_MAX_ASKS, _resetExitGuard, initExitGuard, launchedFromTwa,
  rateAsked, rateDone, rateDue, rateSeenDay, type RateMemo,
} from './playApp';

describe('launchedFromTwa', () => {
  it('knows the Android app by its referrer or the start URL', () => {
    expect(launchedFromTwa('android-app://com.kringapp.app/', '')).toBe(true);
    expect(launchedFromTwa('', '?utm_source=twa')).toBe(true);
    expect(launchedFromTwa('https://www.google.com/', '?ref=k00184')).toBe(false);
    expect(launchedFromTwa('android-app://com.other.app/', '')).toBe(false);
  });
});

describe('Play link', () => {
  it('opens the Play Store app for com.kringapp.app with a web fallback', () => {
    expect(PLAY_INTENT).toContain('details?id=com.kringapp.app');
    expect(PLAY_INTENT).toContain('package=com.android.vending');
    expect(PLAY_INTENT).toContain(encodeURIComponent('https://play.google.com/store/apps/details?id=com.kringapp.app'));
  });
});

describe('rate moment rules', () => {
  const day = 24 * 3600_000;
  const t0 = Date.parse('2026-12-01T05:00:00Z');
  const used = (n: number): RateMemo => {
    let m: RateMemo = { days: [], asks: 0, last: 0, done: false };
    for (let i = 0; i < n; i += 1) m = rateSeenDay(m, t0 + i * day);
    return m;
  };
  it('waits for 3 different days of use', () => {
    expect(rateDue(used(1), t0 + 1 * day)).toBe(false);
    expect(rateDue(used(2), t0 + 2 * day)).toBe(false);
    expect(rateDue(used(3), t0 + 3 * day)).toBe(true);
    expect(rateSeenDay(used(3), t0 + 2 * day + 3600_000).days.length).toBe(3);   // same day twice counts once
  });
  it('asks at most once a month, 3 times ever, and never again after Rate', () => {
    let m = rateAsked(used(3), t0 + 3 * day);
    expect(rateDue(m, t0 + 4 * day)).toBe(false);
    expect(rateDue(m, t0 + 3 * day + RATE_GAP_MS)).toBe(true);
    for (let i = 1; i < RATE_MAX_ASKS; i += 1) m = rateAsked(m, t0 + 3 * day + i * RATE_GAP_MS);
    expect(rateDue(m, t0 + 400 * day)).toBe(false);
    expect(rateDue(rateDone(used(3)), t0 + 3 * day)).toBe(false);
  });
});

describe('exit guard (Back on the Feed)', () => {
  let stop = () => undefined as unknown;
  let now = 1_000_000;
  beforeEach(() => { _resetExitGuard(); history.replaceState(null, ''); now = 1_000_000; });
  afterEach(() => { stop(); });
  const backToBase = () => { history.replaceState(null, ''); window.dispatchEvent(new PopStateEvent('popstate', { state: null })); };

  it('adds one guard step and shows the hint on the first Back at the root', () => {
    const hint = vi.fn();
    const push = vi.spyOn(history, 'pushState');
    stop = initExitGuard({ atRoot: () => true, hint, now: () => now }, true);
    expect(push).toHaveBeenCalledTimes(1);
    expect(history.state).toEqual({ kr8: 'exitguard' });
    backToBase();
    expect(hint).toHaveBeenCalledTimes(1);
    expect(push).toHaveBeenCalledTimes(2);          // guard back in place
    push.mockRestore();
  });
  it('a second Back within 2 s leaves (no hint, no new guard)', () => {
    const hint = vi.fn();
    stop = initExitGuard({ atRoot: () => true, hint, now: () => now }, true);
    backToBase();
    const push = vi.spyOn(history, 'pushState');
    now += EXIT_WINDOW_MS - 100;
    backToBase();
    expect(hint).toHaveBeenCalledTimes(1);
    expect(push).not.toHaveBeenCalled();
    push.mockRestore();
  });
  it('after 2 s the hint comes again', () => {
    const hint = vi.fn();
    stop = initExitGuard({ atRoot: () => true, hint, now: () => now }, true);
    backToBase();
    now += EXIT_WINDOW_MS + 500;
    backToBase();
    expect(hint).toHaveBeenCalledTimes(2);
  });
  it('not at the root (another tab or a sheet): no hint, guard kept', () => {
    const hint = vi.fn();
    stop = initExitGuard({ atRoot: () => false, hint, now: () => now }, true);
    const push = vi.spyOn(history, 'pushState');
    backToBase();
    expect(hint).not.toHaveBeenCalled();
    expect(push).toHaveBeenCalledTimes(1);
    push.mockRestore();
  });
  it("ignores Back that lands on the app's own steps, and does nothing outside the Android app", () => {
    const hint = vi.fn();
    stop = initExitGuard({ atRoot: () => true, hint, now: () => now }, true);
    history.replaceState({ kr8: 'tab' }, '');
    window.dispatchEvent(new PopStateEvent('popstate', { state: { kr8: 'tab' } }));
    expect(hint).not.toHaveBeenCalled();
    stop(); _resetExitGuard();
    const push = vi.spyOn(history, 'pushState');
    stop = initExitGuard({ atRoot: () => true, hint, now: () => now }, false);
    expect(push).not.toHaveBeenCalled();
    push.mockRestore();
  });
});

describe('24 Dec: rate after a daily claim + vc14 star sheet', () => {
  it('a claim may ask from the first day; the 30-day gap and done still hold', async () => {
    const { RATE_CLAIM_MIN_DAYS } = await import('./playApp');
    const one: RateMemo = { days: ['2026-12-24'], asks: 0, last: 0, done: false };
    expect(rateDue(one, Date.now())).toBe(false);
    expect(rateDue(one, Date.now(), RATE_CLAIM_MIN_DAYS)).toBe(true);
    expect(rateDue(rateDone(one), Date.now(), RATE_CLAIM_MIN_DAYS)).toBe(false);
    expect(rateDue(rateAsked(one, Date.now()), Date.now() + 1000, RATE_CLAIM_MIN_DAYS)).toBe(false);
  });
  it('reads kv from the start URL; the star link names the Kring shell and falls back to Play web', async () => {
    const { kvFromSearch, RATE_INTENT } = await import('./playApp');
    expect(kvFromSearch('?utm_source=twa&kv=14')).toBe(14);
    expect(kvFromSearch('?utm_source=twa')).toBe(0);
    expect(kvFromSearch('?kv=abc')).toBe(0);
    expect(RATE_INTENT).toContain('scheme=kringrate;package=com.kringapp.app');
    expect(RATE_INTENT).toContain(encodeURIComponent('https://play.google.com/store/apps/details?id=com.kringapp.app'));
  });
});
