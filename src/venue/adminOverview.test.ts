import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { dayWord, bkkDay, funnelSteps, inviteAlerts, sourceAlerts, faceAlert, prizeAlert, inboxAlert, worthKnowing, sourceConversion, invitedBy, thankYouDraft, type Overview, type RecentMember } from './adminOverview';
import type { VisitorRow } from './visitorSource';

const J = (n: string) => JSON.parse(readFileSync(`${process.cwd()}/src/venue/fixtures/admin3/${n}.json`, 'utf8'));
const ov = J('overview') as Overview;
const home7 = J('home7');
const NOW = Date.parse('2026-12-08T09:40:00Z');
const m = (no: number, at: string, over: Partial<RecentMember> = {}): RecentMember => ({ user_id: `u${no}`, no, name: `N${no}`, joined_at: at, code: 'k00019', verified: true, face: 'approved', posted: false, inviter: { user_id: 'u19', no: 19, name: 'Nut' }, ...over });
const base = (members: RecentMember[]): Overview => ({ ...ov, recent_members: members });
const row = (at: string, ref: string | null, referrer: string | null = null): VisitorRow => ({ sid: 's', at, country: 'TH', pages: 1, ref, path: null, referrer });

describe('Bangkok days', () => {
  it('uses UTC+7 and names the day', () => {
    expect(bkkDay('2026-12-07T17:30:00Z')).toBe('2026-12-08');
    expect(dayWord('2026-12-08', '2026-12-08')).toBe('today');
    expect(dayWord('2026-12-07', '2026-12-08')).toBe('yesterday');
    expect(dayWord('2026-12-06', '2026-12-08')).toBe('on Sunday');
  });
});
describe('funnel', () => {
  it('says the drop in plain words', () => {
    const s = funnelSteps({ today: { visitors: 14, joined: 1, face_passed: 1, first_post: 0 }, yesterday: { visitors: 10, joined: 0, face_passed: 0, first_post: 0 } });
    expect(s.map((x) => x.today)).toEqual([14, 1, 1, 0]);
    expect(s[1].caption).toBe('13 of 14 visitors left without joining');
    expect(s[2].caption).toBe('all 1 new member through');
    expect(s[3].caption).toBe('1 of 1 new members have not posted');
  });
});
describe('rule: one member invited 3+ in a day', () => {
  it('fires with the real data (#19 on Sunday)', () => {
    const a = inviteAlerts(ov);
    expect(a[0].text).toBe('#19 Nut brought 13 people on Sunday, 10 passed the face check');
    expect(a[0].action.label).toBe('Send thank-you');
    expect(a[0].action.draft?.member.no).toBe(19);
  });
  it('needs 3, ignores older days', () => {
    expect(inviteAlerts(base([m(1, '2026-12-08T03:00:00Z'), m(2, '2026-12-08T04:00:00Z')]))).toHaveLength(0);
    expect(inviteAlerts(base([1, 2, 3].map((n) => m(n, '2026-12-08T03:00:00Z'))))).toHaveLength(1);
    expect(inviteAlerts(base([1, 2, 3].map((n) => m(n, '2026-12-01T03:00:00Z'))))).toHaveLength(0);
  });
  it('the thank-you is only a draft with Thai and English', () => {
    const d = thankYouDraft({ user_id: 'u', no: 19, name: 'Nut' }, 6);
    expect(d.th).toMatch(/[฀-๿]/); expect(d.en).toMatch(/6 people/);
  });
});
describe('rule: a source spiked or died', () => {
  const week = (n: number) => `2026-12-0${n}T05:00:00Z`;
  it('spike: 3x the normal day', () => {
    const rows = [...Array(6).fill(0).map((_, i) => row(week(2 + (i % 6)), 'line')), ...Array(9).fill(0).map(() => row('2026-12-08T03:00:00Z', 'line'))];
    const a = sourceAlerts(rows, ov, NOW);
    expect(a[0].text).toMatch(/^LINE brought 9 visitors today, 9× its normal day/);
    expect(a[0].action.href).toBe('#visitors');
  });
  it('new source with 5+ visits and none before', () => {
    const a = sourceAlerts(Array(5).fill(0).map(() => row('2026-12-08T03:00:00Z', 'pich')), ov, NOW);
    expect(a[0].text).toMatch(/new today/);
  });
  it('died only late in the Bangkok day', () => {
    const rows = Array(60).fill(0).map((_, i) => row(`2026-12-0${2 + (i % 6)}T05:00:00Z`, 'line'));
    expect(sourceAlerts(rows, ov, NOW).filter((x) => x.id.startsWith('died'))).toHaveLength(0);   // 16:40 Bangkok
    expect(sourceAlerts(rows, ov, Date.parse('2026-12-08T12:00:00Z')).filter((x) => x.id.startsWith('died'))).toHaveLength(1);   // 19:00 Bangkok
  });
  it('real week: nothing is a spike today', () => { expect(sourceAlerts(home7.visitors.rows.map((r: VisitorRow) => r), ov, NOW)).toHaveLength(0); });
});
describe('rule: joined but not through the face check', () => {
  const mk = (n: number, ok: boolean) => m(n, '2026-12-08T03:00:00Z', { face: ok ? 'approved' : null, verified: ok, inviter: null });
  it('fires under half passed with 5+ joined', () => {
    expect(faceAlert(base([mk(1, true), mk(2, true), mk(3, false), mk(4, false), mk(5, false), mk(6, false), mk(7, false), mk(8, false)]))?.text).toBe('8 joined in 3 days, only 2 passed the face check');
  });
  it('quiet when most passed or few joined', () => {
    expect(faceAlert(base([mk(1, true), mk(2, true), mk(3, true), mk(4, false), mk(5, false)]))).toBeNull();
    expect(faceAlert(base([mk(1, false), mk(2, false)]))).toBeNull();
  });
});
describe('rule: prize with under 4 active friends', () => {
  it('fires for the real board', () => {
    const a = prizeAlert(ov, NOW)!;
    expect(a.text).toMatch(/3 of the top 3 have fewer than 4 active friends/);
    expect(a.text).toMatch(/6 days left/);
  });
  it('quiet when the top 3 have enough friends', () => {
    const rows = ov.prize_watch.rows.map((r) => ({ ...r, friends: 4 }));
    expect(prizeAlert({ ...ov, prize_watch: { ...ov.prize_watch, rows } }, NOW)).toBeNull();
  });
});
describe('rule: cases waiting', () => {
  it('shows only when something waits', () => { expect(inboxAlert(0)).toBeNull(); expect(inboxAlert(null)).toBeNull(); expect(inboxAlert(1)?.text).toBe('1 case is waiting in the Inbox'); expect(inboxAlert(5)?.action.href).toBe('#inbox'); });
});
describe('worth knowing', () => {
  it('2 to 4 lines, strongest first, with the real data', () => {
    const w = worthKnowing({ ov, visitorRows: home7.visitors.rows, inboxOpen: 15, now: NOW });
    expect(w.length).toBeGreaterThanOrEqual(2); expect(w.length).toBeLessThanOrEqual(4);
    expect(w[0].id.startsWith('invite:19')).toBe(true);
    expect(w.map((x) => x.weight)).toEqual([...w.map((x) => x.weight)].sort((a, b) => b - a));
  });
});
describe('visitors and members', () => {
  it('conversion counts members under their link code', () => {
    const rows = [row('2026-12-08T03:00:00Z', 'k00019'), row('2026-12-08T03:00:00Z', 'k00019'), row('2026-12-08T03:00:00Z', null)];
    const c = sourceConversion(rows, [m(1, '2026-12-08T04:00:00Z')], '2026-12-08');
    expect(c[0]).toEqual({ label: 'Invite from member #19', visitors: 2, joined: 1 });
  });
  it('who invited them', () => {
    expect(invitedBy(m(1, '2026-12-08T04:00:00Z'))).toBe('invited by #19 Nut');
    expect(invitedBy({ code: null, inviter: null })).toBe('came on their own');
    expect(invitedBy({ code: 'pwa', inviter: null })).toBe('from Installed app');
  });
});
