import { describe, expect, it } from 'vitest';
import { alertRoute } from './V7Alerts';

const CHROME = 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/131 Mobile Safari/537.36';
const LINE_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari Line/14.1.0';
const base = { ua: CHROME, support: 'ok' as const, perm: 'default', configured: true, lineOn: true, male: false, lineLinked: false };

describe('round 8: one tap alerts route', () => {
  it('Android Chrome (web push works) → push', () => expect(alertRoute(base)).toBe('push'));
  it('inside LINE → LINE straight away, even if push could work', () => expect(alertRoute({ ...base, ua: LINE_UA })).toBe('line'));
  it('iPhone Safari tab / IG browser (no web push) → LINE', () => {
    expect(alertRoute({ ...base, support: 'ios-install' })).toBe('line');
    expect(alertRoute({ ...base, support: 'inapp' })).toBe('line');
  });
  it('push blocked by the member → LINE', () => expect(alertRoute({ ...base, perm: 'denied' })).toBe('line'));
  it('LINE already linked (only the friend step missing) → the add-friend link', () => expect(alertRoute({ ...base, support: 'inapp', lineLinked: true })).toBe('line_friend'));
  it('men never get the LINE route: push when it works, else no button', () => {
    expect(alertRoute({ ...base, male: true })).toBe('push');
    expect(alertRoute({ ...base, male: true, support: 'ios-install' })).toBeNull();
    expect(alertRoute({ ...base, male: true, ua: LINE_UA })).toBeNull();
  });
  it('no LINE channel in this build and no push → no button', () => expect(alertRoute({ ...base, support: 'unsupported', lineOn: false })).toBeNull());
});
