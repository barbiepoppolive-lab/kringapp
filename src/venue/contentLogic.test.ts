// m420 admin Content review gate: card logic (status shown, buttons, media, captions, chips, times, Approve all count).
import { describe, expect, it } from 'vitest';
import {
  actionsFor, approvable, approveLabel, bkkDay, captionPairs, contentErr, dayChipLabel, dayOptions, mediaPlan, noteProblem, pathsToSign, pickDay,
  platformLine, shownStatus, slotLine, toggleChip, tomorrowDay, waitingCount, type ContentRow,
} from './contentLogic';

const NOW = Date.parse('2026-12-16T03:00:00Z');   // 10:00 Bangkok, 08:30 India
const row = (o: Partial<ContentRow> = {}): ContentRow => ({
  id: 'r1', day: '2026-12-16', slot: 1, slot_time: '2026-12-16T04:00:00Z', format: 'reel', title_en: 'Soi 38 at night', caption_th: '', caption_en: '',
  stage: null, why_en: null, media: [{ kind: 'video', path: '2026-12-16/s1/final.mp4' }], cover_path: '2026-12-16/s1/cover.jpg', platforms: ['instagram', 'tiktok'],
  status: 'review', status_reason: null, founder_note: null, decided_at: null, posted: {}, created_at: '2026-12-16T00:00:00Z', ...o,
});

describe('days and times', () => {
  it('Bangkok day turns at 17:00 UTC', () => {
    expect(bkkDay(Date.parse('2026-12-15T16:59:00Z'))).toBe('2026-12-15');
    expect(bkkDay(Date.parse('2026-12-15T17:00:00Z'))).toBe('2026-12-16');
  });
  it('date switch: tomorrow first, then today + 7 days back, newest first', () => {
    const d = dayOptions(NOW);
    expect(d).toHaveLength(9);
    expect(d[0]).toEqual({ day: '2026-12-17', label: 'Tomorrow' });
    expect(d[1]).toEqual({ day: '2026-12-16', label: 'Today' });
    expect(d[2].label).toBe('Yesterday');
    expect(d[8].day).toBe('2026-12-09');
    expect(tomorrowDay(NOW)).toBe('2026-12-17');
  });
  it('tomorrow chip shows the waiting count only when there is one', () => {
    expect(dayChipLabel('Tomorrow', 3)).toBe('Tomorrow · 3');
    expect(dayChipLabel('Tomorrow', 0)).toBe('Tomorrow');
    expect(dayChipLabel('Tomorrow', null)).toBe('Tomorrow');
  });
  it('a day from the link is used only inside the 9 days', () => {
    expect(pickDay('2026-12-10', NOW)).toBe('2026-12-10');
    expect(pickDay('2026-12-17', NOW)).toBe('2026-12-17');   // tomorrow can be opened
    expect(pickDay('2026-12-18', NOW)).toBe('2026-12-16');   // the day after is not offered
    expect(pickDay('2026-12-01', NOW)).toBe('2026-12-16');
    expect(pickDay('junk', NOW)).toBe('2026-12-16');
    expect(pickDay(undefined, NOW)).toBe('2026-12-16');
  });
  it('slot time in Bangkok and India', () => {
    expect(slotLine('2026-12-16T04:00:00Z')).toBe('11:00 Bangkok · 09:30 India');
    expect(slotLine('2026-12-16T13:30:00Z')).toBe('20:30 Bangkok · 19:00 India');
    expect(slotLine('')).toBe('No slot time');
  });
});

describe('status shown and buttons', () => {
  it('review before the slot stays review; after the slot it shows held with the reason', () => {
    expect(shownStatus(row(), NOW)).toEqual({ status: 'review', reason: null });
    expect(shownStatus(row({ slot_time: '2026-12-16T02:59:00Z' }), NOW)).toEqual({ status: 'held', reason: 'Not approved by slot time' });
    expect(shownStatus(row({ status: 'change', slot_time: '2026-12-16T02:00:00Z' }), NOW).reason).toMatch(/Change asked/);
  });
  it('approved is never shown as held, even after the slot', () => {
    expect(shownStatus(row({ status: 'approved', slot_time: '2026-12-16T02:00:00Z' }), NOW).status).toBe('approved');
  });
  it('held and failed keep the server reason', () => {
    expect(shownStatus(row({ status: 'failed', status_reason: 'x: rate limited' }), NOW)).toEqual({ status: 'failed', reason: 'x: rate limited' });
    expect(shownStatus(row({ status: 'held', status_reason: null }), NOW).reason).toBe('Not approved by slot time');
  });
  it('buttons per status; posted has none', () => {
    expect(actionsFor('review')).toEqual(['approve', 'change', 'drop']);
    expect(actionsFor('approved')).toEqual(['change', 'drop']);
    expect(actionsFor('dropped')).toEqual(['approve']);
    expect(actionsFor('posted')).toEqual([]);
    expect(actionsFor('held')).toContain('approve');
    expect(approveLabel('held')).toBe('Approve · post now');
    expect(approveLabel('review')).toBe('Approve');
  });
  it('Approve all counts only review pieces whose slot has not passed (same rule as the DB)', () => {
    const rows = [row({ id: 'a' }), row({ id: 'b', slot_time: '2026-12-16T02:00:00Z' }), row({ id: 'c', status: 'approved' }), row({ id: 'd', status: 'change' })];
    expect(approvable(rows, NOW).map((r) => r.id)).toEqual(['a']);
    expect(waitingCount(rows, NOW)).toBe(1);
  });
});

describe('media', () => {
  it('Reel: video with the cover as poster', () => {
    expect(mediaPlan(row())).toEqual({ kind: 'video', video: '2026-12-16/s1/final.mp4', poster: '2026-12-16/s1/cover.jpg' });
  });
  it('carousel: slides to swipe, slideshow kept aside', () => {
    const p = mediaPlan(row({ format: 'carousel', media: [{ kind: 'image', path: 'a/01.jpg' }, { kind: 'image', path: 'a/02.jpg' }, { kind: 'video', path: 'a/slideshow.mp4', role: 'slideshow' }] }));
    expect(p).toEqual({ kind: 'slides', slides: ['a/01.jpg', 'a/02.jpg'], video: 'a/slideshow.mp4' });
  });
  it('broken media lists do not crash', () => {
    expect(mediaPlan(row({ media: [] }))).toEqual({ kind: 'none' });
    expect(mediaPlan(row({ media: null as unknown as [] }))).toEqual({ kind: 'none' });
    expect(mediaPlan(row({ media: [{ kind: 'video', path: '' }] }))).toEqual({ kind: 'none' });
  });
  it('one signing list for the day, no repeats', () => {
    expect(pathsToSign([row(), row({ id: 'x', cover_path: '2026-12-16/s1/cover.jpg', media: [] })])).toEqual(['2026-12-16/s1/cover.jpg', '2026-12-16/s1/final.mp4']);
  });
});

describe('captions and platforms', () => {
  it('Thai line with its English line directly under it', () => {
    expect(captionPairs('สวัสดี\nไปกันเลย', 'Hello\nLet’s go')).toEqual([{ th: 'สวัสดี', en: 'Hello' }, { th: 'ไปกันเลย', en: 'Let’s go' }]);
  });
  it('different line counts: Thai block then English block; missing English is flagged', () => {
    expect(captionPairs('a\nb', 'A')).toEqual([{ th: 'a\nb', en: 'A' }]);
    expect(captionPairs('ก', '')).toEqual([{ th: 'ก', en: '(English meaning missing)' }]);
    expect(captionPairs('', '')).toEqual([]);
  });
  it('platform names with results once tried', () => {
    expect(platformLine(row())).toBe('Instagram · TikTok');
    expect(platformLine(row({ posted: { instagram: { ok: true, link: 'https://i' }, tiktok: { ok: false } } }))).toBe('Instagram ✓ · TikTok ✗');
    expect(platformLine(row({ platforms: [] }))).toBe('No platforms set');
  });
});

describe('change note', () => {
  it('quick chips toggle in and out of the note', () => {
    let n = toggleChip('', 'Hook weak');
    expect(n).toBe('Hook weak');
    n = toggleChip(n, 'Not Bangkok');
    expect(n).toBe('Hook weak · Not Bangkok');
    expect(toggleChip(n, 'Hook weak')).toBe('Not Bangkok');
    expect(toggleChip('make it faster', 'Fix text')).toBe('make it faster · Fix text');
  });
  it('note must exist and fit 500', () => {
    expect(noteProblem('  ')).toMatch(/short note/);
    expect(noteProblem('x'.repeat(501))).toMatch(/500/);
    expect(noteProblem('Hook weak')).toBeNull();
    expect(toggleChip('x'.repeat(499), 'Fix text').length).toBeLessThanOrEqual(500);
  });
  it('errors read plainly', () => {
    expect(contentErr(new Error('KR8_CONTENT_ALREADY_POSTED'))).toMatch(/Already posted/);
    expect(contentErr(new Error('Could not find the function public.kr8_admin_content_list'))).toMatch(/m420/);
    expect(contentErr(new Error('unauthenticated'))).toMatch(/sign in/);
  });
});
