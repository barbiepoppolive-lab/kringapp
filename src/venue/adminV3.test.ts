import { describe, expect, it } from 'vitest';
import { ago, errText, glossThai, hasThai, kindLabel, pctDelta } from './adminV3Logic';

describe('admin v3 helpers', () => {
  it('detects Thai', () => { expect(hasThai('สยาม')).toBe(true); expect(hasThai('Siam')).toBe(false); expect(hasThai(null)).toBe(false); });
  it('glosses hashtag-only captions word for word, never guesses', () => {
    expect(glossThai('#กรุงเทพ #bangkok #เที่ยวกรุงเทพ #kringlocal')).toBe('Hashtags: Bangkok, bangkok, travel Bangkok, kringlocal');
    expect(glossThai('พระเมรุมาศสวยงามมากค่ะ งดงามสมพระเกียรติ')).toBeNull();
    expect(glossThai('')).toBeNull();
  });
  it('relative time', () => {
    const now = Date.parse('2026-12-07T12:00:00Z');
    expect(ago('2026-12-07T11:59:30Z', now)).toBe('just now'); expect(ago('2026-12-07T11:30:00Z', now)).toBe('30 min ago');
    expect(ago('2026-12-07T09:00:00Z', now)).toBe('3 h ago'); expect(ago(null, now)).toBe('never');
  });
  it('deltas and labels', () => {
    expect(pctDelta(5, 3)).toEqual({ text: '+2', dir: 'up' }); expect(pctDelta(1, 3).dir).toBe('down'); expect(pctDelta(2, 2).text).toBe('same');
    expect(kindLabel('ask_answer')).toBe('Ask BKK');
  });
  it('turns server codes into plain English', () => {
    expect(errText(new Error('KR8_ADMIN_ONLY'))).toBe('This account is not an admin'); expect(errText(new Error('KR8_PROTECTED'))).toMatch(/cannot be hidden/);
    expect(errText(new Error('Failed to fetch'))).toMatch(/connection/i);
  });
});

import { newAdminAsked } from './adminV3Logic';
describe('which admin opens (8 Dec: the earlier admin is the default)', () => {
  it('plain /app/admin and old/new tab links open the earlier admin', () => {
    for (const h of ['', 'home', 'inbox', 'today', 'growth', 'people', 'more', 'tools', 'listings']) expect(newAdminAsked('', false, h)).toBe(false);
  });
  it('the 5-tab admin opens only after the New admin button this visit, with ?v=3, or from #m/ and #hide/ ding links', () => {
    expect(newAdminAsked('', true, '')).toBe(true);
    expect(newAdminAsked('?v=3', false, '')).toBe(true);
    expect(newAdminAsked('?x=1&v=3', false, 'inbox')).toBe(true);
    expect(newAdminAsked('', false, 'm')).toBe(true);
    expect(newAdminAsked('', false, 'hide')).toBe(true);
    expect(newAdminAsked('?v=30', false, '')).toBe(false);
  });
});
