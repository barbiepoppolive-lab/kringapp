import { describe, expect, it } from 'vitest';
import { selfieGoneWords } from './adminV2';
describe('admin face card: who removed the selfie (29 Nov)', () => {
  it('early removal = the member deleted their face data, with the IST time', () => {
    expect(selfieGoneWords('2026-11-20T10:00:00Z', '2026-11-21T12:30:00Z')).toBe('Member deleted their face data (21 Nov, 18:00 IST)');
  });
  it('after about 30 days = the clean-up', () => {
    expect(selfieGoneWords('2026-10-20T10:00:00Z', '2026-11-20T10:05:00Z')).toBe('Deleted after 30 days');
  });
});
