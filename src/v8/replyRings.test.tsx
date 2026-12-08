/** m286 (founder 3 Dec, pick B): Rings for replies, not sends. The "Bonus: chats & comments" section, "See the math" line, rules text, server guards. */
import { describe, expect, it, vi, beforeEach } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { fireEvent, render, waitFor } from '@testing-library/react';

const bonus = vi.fn();
vi.mock('./v5Tasks', async (orig) => ({ ...(await orig<typeof import('./v5Tasks')>()), bonusToday: () => bonus() }));
import { BonusSection } from './V5Tasks';
import { bonusIsNew, TX, BONUS_NEW_DAYS, type BonusToday } from './v5Tasks';
import { fpParts, fpSum, r10Tx, type FairPlay } from './ret10';
import { HOW_RINGS } from './V5KxRanking';

const THAI = /[ก-ฺเ-๛]/;
const B = (o: Partial<BonusToday> = {}): BonusToday => ({ chats: 1, cap: 3, each: 2, reveal: 3, comment_each: 2, comments_today: 2, comment_rings_today: 4, twin: 'none', reel: 'earned', ...o });
const mount = (lang: 'en' | 'th', on: Partial<Record<'onTwins' | 'onReels' | 'onPost', () => void>> = {}) =>
  render(<div className="v8-app-root" lang={lang}><BonusSection lang={lang} tx={TX[lang]} tasks={5} max={14}
    onTwins={on.onTwins || (() => undefined)} onReels={on.onReels || (() => undefined)} onPost={on.onPost || (() => undefined)} /></div>);

describe('Today sheet: Bonus: chats & comments (variant B)', () => {
  beforeEach(() => { bonus.mockReset(); try { localStorage.clear(); } catch { /* none */ } });
  it('English: header, x/3 counter, 3 rows, note; the 5 tasks and /14 stay outside', async () => {
    bonus.mockResolvedValue(B());
    const r = mount('en');
    await waitFor(() => expect(r.container.querySelector('#dtBonus')).toBeTruthy());
    const t = r.container.textContent || '';
    expect(t).toContain('Bonus: chats & comments');
    expect(r.container.querySelector('#dtBonusCount')?.textContent).toBe('1/3 today');
    expect(t).toContain('Comments on your Reels'); expect(t).toContain('+4 today');
    expect(t).toContain('Say hi to a vote twin'); expect(t).toContain('+2 each when they reply · +3 each at face reveal');
    expect(t).toContain('Reply to a Reel'); expect(t).toContain('Earned');
    expect(t).toContain('Max 3 rewarded chats a day · Bonus Rings · outside the 5 tasks and the /14 cap');
    expect(THAI.test(t)).toBe(false);
  });
  it('Thai mode is Thai only (numbers and +/ signs aside)', async () => {
    bonus.mockResolvedValue(B({ twin: 'waiting', reel: 'none' }));
    const r = mount('th');
    await waitFor(() => expect(r.container.querySelector('#dtBonus')).toBeTruthy());
    const t = r.container.textContent || '';
    expect(r.container.querySelector('#dtBonusCount')?.textContent).toBe('วันนี้ 1/3');
    expect(t).toContain('โบนัส: แชต & คอมเมนต์'); expect(t).toContain('รอเขาตอบ'); expect(t).toContain('ใหม่');
    expect(t.replace(/NEW/g, '')).not.toMatch(/[A-Za-z]/);
  });
  it('Go buttons: twin → today’s vote twins, Reel → Feed, comments → post a Reel', async () => {
    bonus.mockResolvedValue(B({ comment_rings_today: 0, twin: 'none', reel: 'none' }));
    const onTwins = vi.fn(); const onReels = vi.fn(); const onPost = vi.fn();
    const r = mount('en', { onTwins, onReels, onPost });
    await waitFor(() => expect(r.container.querySelector('#dtBonusTwin')).toBeTruthy());
    fireEvent.click(r.container.querySelector('#dtBonusTwin')!); fireEvent.click(r.container.querySelector('#dtBonusReel')!); fireEvent.click(r.container.querySelector('#dtBonusPost')!);
    expect([onTwins.mock.calls.length, onReels.mock.calls.length, onPost.mock.calls.length]).toEqual([1, 1, 1]);
  });
  it('3 of 3 today: no more Go, "Back tomorrow"', async () => {
    bonus.mockResolvedValue(B({ chats: 3, twin: 'none', reel: 'none' }));
    const r = mount('en');
    await waitFor(() => expect(r.container.querySelector('#dtBonus')).toBeTruthy());
    expect(r.container.querySelector('#dtBonusTwin')).toBeNull();
    expect((r.container.textContent || '').match(/Back tomorrow/g)?.length).toBe(2);
  });
  it('hidden when the server has no kr8_bonus_today yet (before the DB go)', async () => {
    bonus.mockRejectedValue(new Error('PGRST202'));
    const r = mount('en');
    await new Promise((x) => setTimeout(x, 20));
    expect(r.container.querySelector('#dtBonus')).toBeNull();
  });
  it('NEW badge for the first week on this phone only', () => {
    const t0 = Date.parse('2026-12-04T03:00:00Z');
    expect(bonusIsNew(t0)).toBe(true);
    expect(bonusIsNew(t0 + (BONUS_NEW_DAYS - 1) * 86400000)).toBe(true);
    expect(bonusIsNew(t0 + BONUS_NEW_DAYS * 86400000)).toBe(false);
  });
});

describe('See the math: Replies to your hellos', () => {
  const d = (o: Partial<FairPlay> = {}): FairPlay => ({
    user_id: 'u', first_name: 'Ploy', is_me: true, as_of: '', on_board: true, rings: 46, rank: 2, reels_total: 31, reel_count: 2, more_reels: 0,
    likes_verified: { n: 20, visitors: 1, rings: 21, who: [] }, likes_newer: { n: 2, rings: 2, day_cap: 2, who: [] }, saves: { n: 2, rings: 6 },
    opens: { n: 1, rings: 5, by_app: {}, over_cap: 0, not_counted: {}, day_cap: 10 }, rules_adjust: -3, tasks: 15, ask_opens: 0, invites: 0,
    invites_shown: true, lag: 0, weights: { like: 1, save: 3, open: 5, mult: 2 }, days: [], ...o,
  });
  it('its own part, and the parts still add up to the board number', () => {
    expect(fpSum(d({ rings: 52, replies: { n: 3, rings: 6, each: 2 } }))).toBe(52);
    expect(fpParts(d({ replies: { n: 3, rings: 6, each: 2 } })).find((p) => p.key === 'replies')?.rings).toBe(6);
    expect(fpParts(d()).some((p) => p.key === 'replies')).toBe(false);
  });
  it('labels: English and Thai', () => {
    expect(r10Tx('en').fpRpl).toBe('Replies to your hellos');
    expect(r10Tx('th').fpRpl).toBe('ตอบทักทายของคุณ');
  });
});

describe('rules text', () => {
  const src = (f: string) => fs.readFileSync(path.join(__dirname, f), 'utf8');
  it('How Rings work (EN + its Thai) and How to win list comments +2, replies +2 each, +3 at reveal, max 3 a day', () => {
    expect(HOW_RINGS).toContain('face reveal with a vote twin +3 each');
    expect(HOW_RINGS).toContain('someone replies to your hello +2 (up to 3 a day)');
    expect(src('v5Strings.ts')).toContain('ทักแฝดโหวตหรือตอบรีล พอเขาตอบกลับ ได้ +2 ทั้งคู่ (วันละไม่เกิน 3 แชต)');
    const r = src('V5KxRules.tsx');
    expect(r).toContain('Vote twin replies +2 each'); expect(r).toContain('Max 3 chats a day'); expect(r).toContain('💬 Comment +2');
    expect(r).not.toContain('comments and reactions give no Rings');
    const h = src('V5Ret10.tsx');
    expect(h).toContain("chatT: 'Chats and comments'"); expect(h).toContain("chatT: 'แชตและคอมเมนต์'");
    expect(h).toContain("{ k: 'chats', ic: '💬', tt: rx.chatT");
  });
});

describe('server guards (m286 migration text)', () => {
  const m = fs.readFileSync(path.join(__dirname, '../../supabase/migrations/m286_hello_reply.sql'), 'utf8');
  const u = fs.readFileSync(path.join(__dirname, '../../supabase/migrations/m286_hello_reply_UNDO.sql'), 'utf8');
  it('reward check is server-only; the Today numbers need a sign-in', () => {
    expect(m).toContain('revoke execute on function public.kr8_hello_reply_check(bigint) from public, anon, authenticated');
    expect(m).toContain('revoke execute on function public.kr8_bonus_today() from public, anon');
    expect(m).toMatch(/if uid is null then raise exception 'KR8_SIGN_IN'/);
  });
  it('replies only, first reply, 10 s, not linked, real members, once per pair, 3 a day, config-driven', () => {
    for (const s of ['m.sender = t.opened_by', 'y.sender = m.sender and y.id < m.id', "make_interval(secs => secs)", 'kr8_linked(t.user_a, t.user_b)',
      'kr8_is_test_member(x)', 'kr8_minor_held(x)', "kr8_fake_level(x) = 'red'", 'coalesce(mm.ghost, false)', "kr8_prize_bans",
      "least(t.user_a, t.user_b)::text || '+' || greatest(t.user_a, t.user_b)::text", "kr8_rcfg('hello_reply_day_cap', 3)", "kr8_rcfg('hello_reply', 2)"]) expect(m, s).toContain(s);
  });
  it('counts on both weekly boards and in the math; UNDO removes everything', () => {
    expect((m.match(/'twin_reveal', 'hello_reply'/g) || []).length).toBeGreaterThanOrEqual(3);
    expect(m).toContain("'replies', jsonb_build_object('n', rpl_n, 'rings', rpl,");
    for (const s of ['drop trigger if exists kr8_hello_reply_messages', 'drop function if exists public.kr8_bonus_today()', "delete from public.kr8_rings_ledger where reason = 'hello_reply'"]) expect(u).toContain(s);
    expect(u).not.toContain("'hello_reply'])");
  });
});
