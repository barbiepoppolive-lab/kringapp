// m461 Plan chip + Today near you: times in Bangkok, labels in one language, spots bounds, links, errors.
import { describe, expect, it } from 'vitest';
import { atBkk, clampSpots, draftFromPick, fromLocalInput, mapsDir, photoSrc, pickPlanText, planErr, planLineText, planTimeOk, planWhenLabel, spotsLeft,
  toLocalInput, weekendDay, whenAt, type PlanCard, type TodayPick } from './planTodayLogic';

const NOW = Date.parse('2026-12-18T05:00:00Z');   // Fri 18 Dec, 12:00 Bangkok
const card = (o: Partial<PlanCard> = {}): PlanCard => ({ slug: 'p-abc', post_id: 'x', pick_id: null, at: atBkk('2026-12-19', 6), spots: 3, women_only: false,
  place_en: 'Lumpini Park', place_th: 'สวนลุมพินี', mine: false, joined: false, going: 1, host: { user_id: 'h', first_name: 'June', photo: null }, faces: [], ...o });
const pick = (o: Partial<TodayPick> = {}): TodayPick => ({ id: 'k1', area: 'siam', title_th: 'ท', title_en: 'T', venue_th: 'เซ็นทรัลเวิลด์', venue_en: 'centralwOrld LIVE', lat: null, lng: null,
  maps_url: null, start_time: '18:30:00', end_time: null, time_th: null, time_en: null, price_th: null, price_en: null, tip_by: 'kaew', tip_th: '', tip_en: '', photo_path: null, plan: null, ...o });

describe('plan times (Bangkok)', () => {
  it('Tonight = 7 pm today, Tomorrow = 7 pm tomorrow, the day chip = coming Saturday 10 am', () => {
    expect(whenAt('tonight', NOW)).toBe('2026-12-18T12:00:00.000Z');
    expect(whenAt('tomorrow', NOW)).toBe('2026-12-19T12:00:00.000Z');
    expect(weekendDay(NOW)).toBe('2026-12-19');
    expect(weekendDay(Date.parse('2026-12-19T05:00:00Z'))).toBe('2026-12-20');   // Saturday -> Sunday
    expect(whenAt('day', NOW)).toBe('2026-12-19T03:00:00.000Z');
  });
  it('late evening: Tonight moves to the next half hour, never into tomorrow', () => {
    const late = Date.parse('2026-12-18T13:10:00Z');   // 20:10 Bangkok
    expect(whenAt('tonight', late)).toBe('2026-12-18T14:00:00.000Z');
    expect(whenAt('tonight', Date.parse('2026-12-18T16:50:00Z'))).toBe(atBkk('2026-12-18', 23, 30));
  });
  it('labels: one language at a time', () => {
    expect(planWhenLabel(false, whenAt('tonight', NOW), NOW)).toBe('Tonight 7 pm');
    expect(planWhenLabel(true, whenAt('tonight', NOW), NOW)).toBe('คืนนี้ 19:00');
    expect(planWhenLabel(false, atBkk('2026-12-19', 6), NOW)).toBe('Tomorrow 6 am');
    expect(planWhenLabel(false, atBkk('2026-12-20', 6, 30), NOW)).toBe('Sun 6:30 am');
    expect(planWhenLabel(true, atBkk('2026-12-20', 6, 30), NOW)).toBe('อา. 06:30');
  });
  it('datetime-local round trip is Bangkok wall clock; server window 30 min back .. 7 days ahead', () => {
    expect(toLocalInput(atBkk('2026-12-19', 6))).toBe('2026-12-19T06:00');
    expect(fromLocalInput('2026-12-19T06:00')).toBe(atBkk('2026-12-19', 6));
    expect(fromLocalInput('junk')).toBe('');
    expect(planTimeOk(atBkk('2026-12-19', 6), NOW)).toBe(true);
    expect(planTimeOk(atBkk('2026-12-26', 13), NOW)).toBe(false);
    expect(planTimeOk(new Date(NOW - 3600_000).toISOString(), NOW)).toBe(false);
  });
});

describe('spots and lines', () => {
  it('spots stay 2..10', () => { expect(clampSpots(1)).toBe(2); expect(clampSpots(11)).toBe(10); expect(clampSpots(NaN)).toBe(3); });
  it('plan line and Today "is going" text', () => {
    expect(planLineText(false, card(), NOW)).toBe('Lumpini Park · Tomorrow 6 am');
    expect(planLineText(true, card(), NOW)).toBe('สวนลุมพินี · พรุ่งนี้ 06:00');
    expect(spotsLeft(card({ going: 3 }))).toBe(0);
    expect(pickPlanText(false, card())).toBe('June is going · 2 spots');
    expect(pickPlanText(true, card())).toBe('June จะไป · ว่างอีก 2 ที่');
    expect(pickPlanText(false, card({ mine: true, going: 2 }))).toBe('Your plan · 1 spot left');
  });
  it('Make it a plan from a pick: pick place, its start time today, Plan on', () => {
    const d = draftFromPick(pick(), NOW);
    expect(d).toMatchObject({ on: true, when: 'pick', spots: 3, women: false, pick: { id: 'k1', venue_en: 'centralwOrld LIVE' } });
    expect(d.at).toBe(atBkk('2026-12-18', 18, 30));
    const started = draftFromPick(pick({ start_time: '11:00:00' }), NOW);   // already on: meet in the next half hour
    expect(Date.parse(started.at)).toBeGreaterThan(NOW);
  });
  it('Go opens Google Maps directions; photos from storage or the site', () => {
    expect(mapsDir(pick())).toBe('https://www.google.com/maps/dir/?api=1&destination=centralwOrld%20LIVE%2C%20Bangkok');
    expect(mapsDir(pick({ maps_url: 'https://www.google.com/maps/dir/?api=1&destination=x' }))).toContain('destination=x');
    expect(mapsDir(pick({ maps_url: 'javascript:alert(1)' }))).toContain('google.com/maps/dir');
    expect(photoSrc('today/tay_ss29.jpg')).toMatch(/\/storage\/v1\/object\/public\/kr8-venue-photos\/today\/tay_ss29\.jpg$/);
    expect(photoSrc('/assets/hoods/siam.webp')).toBe('/assets/hoods/siam.webp');
    expect(photoSrc(null)).toBe('/assets/hoods/bangkok.webp');
  });
  it('errors in plain words, one language', () => {
    expect(planErr(false, new Error('KR8_PLAN_FULL'))).toBe('This plan is full.');
    expect(planErr(true, { message: 'P0001: KR8_WOMEN_ONLY_NA' })).toBe('แผนนี้สำหรับผู้หญิงเท่านั้น');
    expect(planErr(false, 'weird')).toBe('That didn’t work. Try again.');
  });
});
