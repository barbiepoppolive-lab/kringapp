/** 29 Nov push-ask fix: member-value copy, two new moments (board pass, first like), 3-day re-ask, iPhone 3-step guide. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { OPTIN_GAP_MS, PUSH_SNOOZE_MS, likeArrived, optInDue, optInRank, optInVariant, pushAskAfter, pushAskLater, pushAskShow,
  pushLikesSeen, pushRankSeen, rankPassed } from './push';
import { optInTx } from './V5PushOptIn';
import { PUSH_ASK_LINE, PUSH_IOS_STEPS } from './V5Push';
import { V5_L } from './v5Strings';

const W = '2026-11-30';
describe('board pass moment', () => {
  it('fires only when someone else went past (same week, worse place, own Rings not down)', () => {
    expect(rankPassed({ w: W, r: 3, g: 40 }, { w: W, r: 4, g: 40 })).toBe(true);
    expect(rankPassed({ w: W, r: 3, g: 40 }, { w: W, r: 5, g: 44 })).toBe(true);
    expect(rankPassed({ w: W, r: 3, g: 40 }, { w: W, r: 3, g: 40 })).toBe(false);   // same place
    expect(rankPassed({ w: W, r: 4, g: 40 }, { w: W, r: 3, g: 41 })).toBe(false);   // moved up
    expect(rankPassed({ w: W, r: 3, g: 40 }, { w: W, r: 4, g: 35 })).toBe(false);   // own Rings fell (deleted post), not a pass
    expect(rankPassed({ w: '2026-11-23', r: 3, g: 40 }, { w: W, r: 9, g: 2 })).toBe(false);   // new week
    expect(rankPassed({ w: W, r: 3, g: 0 }, { w: W, r: 9, g: 0 })).toBe(false);      // no Rings yet: not on the board for real
    expect(rankPassed(null, { w: W, r: 9, g: 5 })).toBe(false);                      // first look on this phone
  });
  it('remembers the last place per member on this phone', () => {
    localStorage.clear();
    expect(pushRankSeen('u1', W, 2, 30)).toBe(false);
    expect(pushRankSeen('u1', W, 2, 30)).toBe(false);
    expect(pushRankSeen('u1', W, 3, 30)).toBe(true);
    expect(pushRankSeen('u1', W, 3, 30)).toBe(false);
    expect(pushRankSeen('u2', W, 9, 30)).toBe(false);   // another member on the same phone starts fresh
    expect(pushRankSeen(null, W, 3, 30)).toBe(false);
    expect(pushRankSeen('u1', W, null, 30)).toBe(false);
  });
});
describe('first like moment', () => {
  it('fires once, when likes rise from what this phone saw before', () => {
    expect(likeArrived(null, 3, false)).toBe(false);
    expect(likeArrived(0, 1, false)).toBe(true);
    expect(likeArrived(1, 1, false)).toBe(false);
    expect(likeArrived(0, 2, true)).toBe(false);
    localStorage.clear();
    expect(pushLikesSeen('u1', 0)).toBe(false);
    expect(pushLikesSeen('u1', 1)).toBe(true);
    expect(pushLikesSeen('u1', 2)).toBe(false);   // only the first
    expect(pushLikesSeen('u1', 5)).toBe(false);
  });
});
describe('cadence', () => {
  it('"Not now" asks again after 3 days, not longer; sheet gap is 3 days', () => {
    expect(PUSH_SNOOZE_MS).toBe(3 * 864e5);
    expect(OPTIN_GAP_MS).toBe(3 * 864e5);
    const now = 1_800_000_000_000;
    let s = pushAskLater(pushAskAfter({}, 'minted', now), now);
    s = pushAskAfter(s, 'daily_task', now + 1);
    expect(pushAskShow(s, now + 2 * 864e5, 'ok', 'default', { configured: true })).toBe(false);
    expect(pushAskShow(s, now + 3 * 864e5 + 1, 'ok', 'default', { configured: true })).toBe(true);
    expect(optInDue(now, now + 3 * 864e5 - 1)).toBe(false);
    expect(optInDue(now, now + 3 * 864e5)).toBe(true);
  });
  it('denied and on are never asked; stronger moments win', () => {
    expect(optInVariant('denied')).toBeNull();
    expect(optInVariant('on')).toBeNull();
    expect(pushAskShow({ due: 1 }, 2, 'ok', 'denied', { configured: true })).toBe(false);
    expect(optInRank('passed')).toBeGreaterThan(optInRank('reel'));
    expect(optInRank('like')).toBeGreaterThan(optInRank('photo'));
    expect(optInRank('reel')).toBeGreaterThan(optInRank('me'));
  });
});
describe('copy, one language at a time', () => {
  it('member-value line and the iPhone steps', () => {
    expect(optInTx('en').body).toBe(PUSH_ASK_LINE);
    expect(optInTx('th').body).toBe('รู้ทันทีเมื่อมีคนแซงคุณบนบอร์ด กดใจรีลคุณ หรือเพื่อนสมัครผ่านลิงก์คุณ');
    expect(optInTx('th').body).toBe(V5_L.th[PUSH_ASK_LINE]);
    for (const k of ['ios1', 'ios2', 'ios3', 'titlePassed', 'titleLike'] as const) {
      expect(optInTx('th')[k]).toMatch(/[฀-๿]/);
      expect(optInTx('en')[k]).not.toMatch(/[฀-๿]/);
    }
    for (const k of PUSH_IOS_STEPS) expect(V5_L.th[k], k).toMatch(/[฀-๿]/);
  });
});
describe('the sheet', () => {
  beforeEach(() => { localStorage.clear(); localStorage.setItem('kr8_pushopt_open', '1'); vi.resetModules(); vi.useFakeTimers({ shouldAdvanceTime: true }); });
  afterEach(() => { vi.useRealTimers(); vi.doUnmock('./push'); vi.doUnmock('./v5Live'); });
  const mount = async (state: string, by: string, lang = 'en') => {
    vi.doMock('./v5Live', () => ({ v5LogClient: vi.fn(), v5PushSubscribe: vi.fn(), v5PushUnsubscribe: vi.fn() }));
    vi.doMock('./push', async (orig) => ({ ...(await orig<typeof import('./push')>()), pushState: async () => state }));
    const React = await import('react');
    const { render, act } = await import('@testing-library/react');
    const m = await import('./V5PushOptIn');
    render(React.createElement(m.PushOptInHost, { lang, blocked: false, toast: () => undefined }));
    await act(async () => { m.pushOptInAsk(by as never); await vi.advanceTimersByTimeAsync(2500); });
    return document.getElementById('pushOptIn');
  };
  it('board pass: own title + member-value body (Thai only in Thai mode)', async () => {
    const el = await mount('off', 'passed', 'th');
    expect(el).not.toBeNull();
    expect(el!.getAttribute('data-by')).toBe('passed');
    expect(el!.textContent).toContain('มีคนแซงคุณบนบอร์ดแล้ว');
    expect(el!.textContent).toContain('รู้ทันทีเมื่อมีคนแซงคุณบนบอร์ด');
    expect(el!.textContent).not.toMatch(/[A-Za-z]{4,}/);
  });
  it('iPhone Safari tab: 3 steps inside the sheet', async () => {
    const el = await mount('ios-install', 'like');
    expect(el!.querySelectorAll('.kpo-step').length).toBe(3);
    expect(el!.textContent).toContain('Tap Share ⬆️ in Safari');
    expect(el!.textContent).toContain('Add to Home Screen');
    expect(el!.textContent).toContain('Turn on notifications');
  });
  it('denied: nothing shows', async () => {
    expect(await mount('denied', 'passed')).toBeNull();
  });
});
