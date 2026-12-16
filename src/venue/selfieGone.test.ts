import { describe, expect, it } from 'vitest';
import { selfieGoneWords } from './adminV2';
describe('admin face card: who removed the selfie (2 Dec)', () => {
  it('member used Delete my face data = member deleted, with the IST time', () => {
    expect(selfieGoneWords('2026-11-21T12:30:00Z', true, false)).toBe('Member deleted their face data (21 Nov, 18:00 IST)');
  });
  it('member deleted wins even while the face code is still waiting for the sweep', () => {
    expect(selfieGoneWords('2026-11-29T16:51:34Z', true, true)).toBe('Member deleted their face data (29 Nov, 22:21 IST)');
  });
  it('clean-up removed it early (old 30-hour rule) and the face code is kept = auto-deleted, not the member', () => {
    expect(selfieGoneWords('2026-12-01T20:17:00Z', false, true)).toBe('Selfie auto-deleted (privacy) · face code kept');
  });
  it('clean-up removed it after 30 days, face code kept', () => {
    expect(selfieGoneWords('2026-11-20T10:05:00Z', false, true)).toBe('Selfie auto-deleted (privacy) · face code kept');
  });
  it('clean-up removed it and there is no face code (e.g. refused check) = auto-deleted only', () => {
    expect(selfieGoneWords('2026-11-23T20:17:00Z', false, false)).toBe('Selfie auto-deleted (privacy)');
  });
  it('older data without the new fields never claims the member deleted it', () => {
    expect(selfieGoneWords('2026-11-23T20:17:00Z', undefined, undefined)).toBe('Selfie auto-deleted (privacy)');
  });
});
