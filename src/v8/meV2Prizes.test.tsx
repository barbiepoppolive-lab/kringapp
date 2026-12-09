// 4 Dec hotfix (member #74 report: "My prizes" / รางวัลของฉัน does not show). Me v2 (live with release2 on 4 Dec) dropped the Rings chip sheet,
// which was the only door from the app into the Rewards page, so members could no longer see their claimed codes. Me v2 now has a
// "My prizes" row and "Rings this week" opens the same Rewards page; the signed-out ?open=rewards survives the Google sign-in round trip.
import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { MeV2, type MeV2Props } from './MeV2';
import { HELP_FAQS } from './helpFaq';
import type { V5Profile } from './v5Live';

const p = { user_id: 'm74', first_name: 'Jas', photo: null, langs: ['TH'], bio: '', area: 'Bangkok', who: 'local', verified: true, ig_handle: null, interests: [],
  member_no: '00074', online: true, here: false, mine: true, level: null, followers: 3, following: 2, likes: 0, gifts: 0, i_follow: false, follows_me: false, reels: [] } as unknown as V5Profile;
const props = (o: Partial<MeV2Props> = {}): MeV2Props => ({
  lang: 'en', L: (s) => s, p, kx: null, week: null, tasks: null, reelsSlot: null,
  onPost: vi.fn(), onRanking: vi.fn(), onTasks: vi.fn(), onEdit: vi.fn(), onShare: vi.fn(), onCode: vi.fn(), onSettings: vi.fn(),
  onActivity: vi.fn(), onHelp: vi.fn(), onTraveller: vi.fn(), onFriends: vi.fn(), onSaved: vi.fn(), ...o,
});
afterEach(cleanup);

describe('Me v2 · a way into My prizes', () => {
  it('shows a small My prizes 🎁 pill (EN and TH) that opens Rewards', () => {
    for (const [lang, label] of [['en', 'My prizes'], ['th', 'รางวัลของฉัน']] as const) {
      const pr = props({ lang, onPrizes: vi.fn() });
      const { container, unmount } = render(<MeV2 {...pr} />);
      const row = container.querySelector<HTMLButtonElement>('#mePrizes')!;
      expect(row.textContent).toContain(label);
      expect(row.textContent).toContain('🎁');
      fireEvent.click(row);
      expect(pr.onPrizes).toHaveBeenCalledTimes(1);
      unmount();
    }
  });
  it('"Rings this week" opens Rewards (falls back to the leaderboard without onPrizes)', () => {
    const pr = props({ onPrizes: vi.fn() });
    const { container } = render(<MeV2 {...pr} />);
    fireEvent.click(container.querySelector('#meRings')!);
    expect(pr.onPrizes).toHaveBeenCalledTimes(1);
    expect(pr.onRanking).not.toHaveBeenCalled();
    cleanup();
    const pr2 = props();
    const r2 = render(<MeV2 {...pr2} />);
    expect(r2.container.querySelector('#mePrizes')).toBeNull();
    fireEvent.click(r2.container.querySelector('#meRings')!);
    expect(pr2.onRanking).toHaveBeenCalledTimes(1);
  });
  it('a dot on the pill while a won prize waits to be claimed', () => {
    const { container } = render(<MeV2 {...props({ onPrizes: vi.fn(), kx: { prizes: 1 } as never })} />);
    expect(container.querySelector('#mePrizes .dot')).not.toBeNull();
  });
  it('the app wires Me v2 to the Rewards page and keeps ?open=rewards through sign-in', () => {
    const src = readFileSync('src/v8/KringAppV8.tsx', 'utf8');
    expect(src).toContain('onPrizes={adminView ? undefined : openMyPrizes}');
    expect(src).toContain("sessionStorage.setItem('kr8_open_after', 'rewards')");
    expect(src).toContain("sessionStorage.getItem('kr8_open_after')");
  });
  it('the help answer names the real path', () => {
    const f = HELP_FAQS.find((x) => x.id === 'claim_how')!;
    expect(f.aEn).toContain('Me → My prizes');
    expect(f.aEn).not.toContain('This week → Rewards');
    expect(f.aTh).toContain('ฉัน → “รางวัลของฉัน”');
  });
});

vi.mock('./V5Conn', async (orig) => ({ ...(await orig<typeof import('./V5Conn')>()), useConn: () => null }));
vi.mock('./v5Kx', async (orig) => ({ ...(await orig<typeof import('./v5Kx')>()), kxRecentClaims: () => new Promise(() => undefined) }));
import { RewardsPage } from './V5KxRewards';
// 9 Dec: V1 is the default Rewards page; this block covers the old body (?rwv=0)
try { sessionStorage.setItem('kr9_rwv', '0'); } catch { /* none */ }
const rw = (o: Record<string, unknown>) => ({ week: 207, rank: 1, lifetime: 900, level: 3, gap: null, ends_at: '2026-12-06T17:00:00Z', member_no: 74, floor: 25, rules: null,
  ladder: [1200, 550, 400, 300, 200, 150, 100, 100], streak: 2, prizes: [], claims: [], ...o }) as never;
describe('Rewards · My prizes for a member in a prize seat and with used codes', () => {
  const base = { L: (s: string) => s, Lf: (s: string, ...a: (string | undefined)[]) => a.reduce<string>((o, v, i) => o.replace(`{${i}}`, v ?? ''), s), myId: null,
    onBack: vi.fn(), onClaim: vi.fn(), onCode: vi.fn(), onHistory: vi.fn(), onRanking: vi.fn(), onMath: vi.fn() };
  it('#1 this week, no prize yet: one line, no amount, no "No prizes yet" (EN and TH, one language at a time)', () => {
    const en = render(<RewardsPage {...base} lang="en" data={rw({})} />);
    const line = en.container.querySelector('#kxSeatNow')!.textContent!;
    expect(line).toBe('You’re #1 this week 🏆 Your prize appears here after the week closes Sunday night');
    expect(en.container.querySelector('#kxNoPrizes')).toBeNull();
    cleanup();
    const th = render(<RewardsPage {...base} lang="th" data={rw({})} />);
    expect(th.container.querySelector('#kxSeatNow')!.textContent).toBe('ตอนนี้คุณอยู่อันดับ 1 🏆 รางวัลจะขึ้นที่นี่หลังปิดสัปดาห์คืนวันอาทิตย์');
  });
  it('not in a prize seat (rank 9, or under the Rings floor): no seat line', () => {
    const a = render(<RewardsPage {...base} lang="en" data={rw({ rank: 9 })} />);
    expect(a.container.querySelector('#kxSeatNow')).toBeNull();
    expect(a.container.querySelector('#kxNoPrizes')).not.toBeNull();
    cleanup();
    const b = render(<RewardsPage {...base} lang="en" data={rw({ rank: 2, week: 10 })} />);
    expect(b.container.querySelector('#kxSeatNow')).toBeNull();
  });
  it('a claimed code that was used shows "Used <date>" and keeps its Code button', () => {
    const d = rw({ prizes: [{ id: 'p1', kind: 'weekly', week: '2026-11-23', rank: 5, amount: 400, status: 'claimed', claim_id: 'c1', created_at: '2026-11-29T17:01:00Z' }],
      claims: [{ id: 'c1', brand: 'truemoney', amount: 400, value: 400, status: 'assigned', code: null, activation_url: null, used_at: '2026-11-29T19:44:16Z', created_at: '2026-11-29T17:01:48Z', assigned_at: '2026-11-29T17:01:48Z' }] });
    const { container } = render(<RewardsPage {...base} lang="en" data={d} />);
    const card = container.querySelector('[data-prize-id="p1"]')!;
    expect(card.className).toContain('used');
    expect(card.textContent).toContain('Used 30 Nov');
    expect(card.querySelector('[data-view-code="c1"]')).not.toBeNull();
  });
});

describe('Me v2 · the leaderboard orb and the Rings chip are back (founder 4 Dec)', () => {
  it('renders the orb slot inside the hero and the Rings chip next to My prizes under the board line', () => {
    const { container } = render(<MeV2 {...props({ orbSlot: <button id="meOrb" />, ringsSlot: <button id="meChip" /> })} />);
    expect(container.querySelector('.m3-hero #meOrb')).not.toBeNull();
    expect(container.querySelector('.m3-doors .m2-rings #meChip')).not.toBeNull();
    expect(container.querySelector('.m2-top #meChip')).toBeNull();
  });
  it('the app passes LeaderOrb (opens the weekly board) and MeRingsDoor (History → Rewards) to Me v2', () => {
    const src = readFileSync('src/v8/KringAppV8.tsx', 'utf8');
    const v2 = src.slice(src.indexOf('<MeV2 '), src.indexOf('<MeView'));
    expect(v2).toContain('<LeaderOrb');
    expect(v2).toContain("onOpen={() => setSheet('ranking')}");
    expect(v2).toContain('<MeRingsDoor');
    expect(v2).toContain("onRings={() => { setKxReady(false); setSheet('rewards'); void kxLoadRewards(); }}");
  });
});
