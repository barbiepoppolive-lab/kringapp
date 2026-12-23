import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';

const log = vi.hoisted(() => vi.fn());
vi.mock('./v5Live', async (orig) => ({ ...(await orig<Record<string, unknown>>()), v5LogClient: log }));

import { guestToday, keepAskSeen, markKeepAskSeen, openedWithoutInvite, resetKeepAsk } from './guestEntry';
import { FeedStoryLead, PeopleStoriesRow } from './PeopleStories';
import { VisitorLanding } from './VisitorLanding';
import { optInDailyOk } from './push';
import { stashTotPick, TOT_DEMO, TotTeaser } from './tot2';
import type { TodayList } from './planTodayLogic';
import hi from './strings/x.hi'; import ja from './strings/x.ja'; import ko from './strings/x.ko'; import zh from './strings/x.zh';

const noop = () => undefined;
beforeEach(() => { log.mockClear(); localStorage.clear(); sessionStorage.clear(); resetKeepAsk(); });
afterEach(cleanup);

describe('guest entry', () => {
  it('an invite code, also inside LINE, keeps the old flow', () => {
    expect(openedWithoutInvite('')).toBe(true);
    expect(openedWithoutInvite('?reel=abc&utm_source=x')).toBe(true);
    expect(openedWithoutInvite('?ref=k00114')).toBe(false);
    expect(openedWithoutInvite('?liff.state=' + encodeURIComponent('?ref=pich'))).toBe(false);
  });
  it('the plain-HTML join page only opens for an invite code', () => {
    const html = readFileSync('index.html', 'utf8');
    expect(html.indexOf('if (!ref) return;')).toBeGreaterThan(0);
    expect(html.indexOf('if (!ref) return;')).toBeLessThan(html.indexOf('s.hidden = false'));
  });
  it('the calm ask is once per phone', () => {
    expect(keepAskSeen()).toBe(false); markKeepAskSeen(); expect(keepAskSeen()).toBe(true);
  });
  it('guest Today never carries member plans, and still opens with no list', () => {
    const plan = { slug: 'x', host: { user_id: 'u', first_name: 'Nok', photo: null } };
    const g = guestToday({ day: '2026-12-23', area: 'siam', picks: [{ id: 'p', plan }], plans: { n: 1, faces: [plan.host] } } as unknown as TodayList);
    expect(JSON.stringify(g)).not.toContain('Nok');
    expect(guestToday(null).picks).toEqual([]);
  });
  it('a guest opens Today and a tool from the ring, each counted', () => {
    const row = { L: (s: string) => s, lang: 'en', groups: [], onGroupChanged: noop, needFace: () => false, openVerify: noop, today: guestToday(null), onMakePlan: noop };
    const r = render(<div className="v8-app-root"><FeedStoryLead {...row} guest /></div>);
    fireEvent.click(r.container.querySelector('#feedTodayBubble') as Element);
    expect(document.getElementById('pplTodayBoard')).toBeTruthy();
    fireEvent.click(document.getElementById('pplTabTools') as Element);
    fireEvent.click(document.getElementById('tl_price') as Element);
    expect(document.getElementById('pplTool')?.dataset.tool).toBe('price');
    expect(log.mock.calls.map((c) => c.slice(0, 2))).toEqual([['feature_open', 'today_board'], ['feature_open', 'tool_price']]);
    cleanup();
    const p = render(<PeopleStoriesRow {...row} items={[]} onSayHi={noop} onReel={noop} guest />);
    expect(p.container.querySelector('#pplTodayBubble')).toBeTruthy();
    cleanup();
    expect(render(<PeopleStoriesRow {...row} items={[]} onSayHi={noop} onReel={noop} />).container.innerHTML).toBe('');   // members: unchanged
  });
  it('the calm panel leads with trust, keeps the prize small and closes', () => {
    vi.useFakeTimers();
    const onPeek = vi.fn();
    const c = render(<VisitorLanding lang="en" keep proof={null} onPeek={onPeek} onFallback={noop} onEmail={noop} />).container;
    expect(c.querySelector('#vlH')?.textContent).toBe('Keep this. Join free.');
    expect(c.querySelector('#vlTrust')?.textContent).toBe('No stranger can message you without a face check.');
    expect(c.querySelector('.vl-prize')).toBeNull();
    fireEvent.click(c.querySelector('#vlPeek') as Element); vi.runAllTimers();
    expect(onPeek).toHaveBeenCalledTimes(1); vi.useRealTimers();
  });
  it('a guest sees the pick kept on this phone', () => {
    stashTotPick(TOT_DEMO.day, 'b');
    const c = render(<TotTeaser lang="en" d={TOT_DEMO} onPick={noop} keep />).container;
    expect(c.querySelector('[data-side="b"]')?.className).toContain('mine');
    expect(c.querySelector('[data-side="a"]')?.className).not.toContain('mine');
    expect(c.querySelector('.t2-yours')?.textContent).toBe('Your pick');
    expect(c.querySelector('#t2Tease')).toBeNull(); expect(c.querySelector('.t2-meta')).toBeNull();
    cleanup();
    const m = render(<TotTeaser lang="en" d={TOT_DEMO} onPick={noop} />).container;   // not kept for guests: both lines as before
    expect(m.querySelector('#t2Tease')).toBeTruthy(); expect(m.querySelector('.t2-meta')).toBeTruthy();
  });
  it('the daily push moment respects "Later" and an answered prompt', () => {
    expect(optInDailyOk({}, 10)).toBe(true);
    expect(optInDailyOk({ snooze: 20 }, 10)).toBe(false);
    expect(optInDailyOk({ asked: true }, 10)).toBe(false);
  });
  it('every new line exists in zh, hi, ja and ko', () => {
    for (const d of [zh, hi, ja, ko] as Record<string, string>[])
      for (const k of ['Keep this. Join free.', 'No stranger can message you without a face check.', 'Want tomorrow’s at the same time?']) expect(d[k]).toBeTruthy();
  });
});

describe('guest Today list (m471)', () => {
  it('asks only the guest function, keeps nothing on the phone, and a missing function leaves the board without events', async () => {
    const rpc = vi.fn(async (fn: string) => (fn === 'kr8_today_list_guest' ? { data: { day: '2026-12-23', area: 'siam', picks: [{ id: 'p' }], plans: { n: 0, faces: [] } }, error: null } : { data: null, error: { message: 'no' } }));
    const live = await import('./v5Live');
    const spy = vi.spyOn(live, 'v5Client').mockResolvedValue({ rpc } as never);
    const { todayListGuest } = await import('./planTodayLogic');
    expect((await todayListGuest())?.picks).toHaveLength(1);
    expect(rpc.mock.calls.map((c) => c[0])).toEqual(['kr8_today_list_guest']);
    expect(localStorage.getItem('kr8.today.last')).toBeNull();
    spy.mockResolvedValue({ rpc: async () => ({ data: null, error: { code: 'PGRST202', message: 'Could not find the function' } }) } as never);
    expect(guestToday(await todayListGuest().catch(() => null)).picks).toEqual([]);
    spy.mockRestore();
  });
});
