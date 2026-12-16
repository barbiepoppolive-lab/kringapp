// 2 Dec: ?ref=oc (neutral OpenChat link) behaves exactly like ?ref=otop_oc: stored as otop_oc, no inviter card, same LIFF ref.
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@supabase/supabase-js', () => ({ createClient: () => ({ rpc: async (_f: string, a: Record<string, unknown>) => ({ data: a.p_code, error: null }), auth: {} }) }));

import { refAlias } from './refAlias';
import { v5CaptureAttribution } from './v5Live';
import { cameFromInvite } from './V5InviteWelcome';
import { liffRefFromUrl } from './v5Liff';

describe('?ref=oc = alias of otop_oc', () => {
  beforeEach(() => { localStorage.clear(); });
  it('maps oc (any case) and nothing else', () => {
    expect(refAlias('oc')).toBe('otop_oc');
    expect(refAlias(' OC ')).toBe('otop_oc');
    for (const c of ['otop_oc', 'pich', 'k00114', 'stk_ari', 'ocx', 'o']) expect(refAlias(c)).toBe(c);
  });
  it('stores otop_oc on this phone, same as the otop_oc link', () => {
    v5CaptureAttribution('?ref=oc');
    expect(localStorage.getItem('kr8_ref')).toBe('otop_oc');
    localStorage.clear();
    v5CaptureAttribution('?ref=otop_oc');
    expect(localStorage.getItem('kr8_ref')).toBe('otop_oc');
  });
  it('no inviter card lookup for oc (same as otop_oc)', () => {
    expect(cameFromInvite('?ref=oc')).toBe('');
    expect(cameFromInvite('?ref=otop_oc')).toBe('');
    expect(cameFromInvite('?ref=pich')).toBe('pich');
    expect(cameFromInvite('?ref=k00114')).toBe('k00114');
  });
  it('LINE sign-in carries otop_oc', () => {
    expect(liffRefFromUrl('?ref=oc')).toBe('otop_oc');
    expect(liffRefFromUrl('?ref=otop_oc')).toBe('otop_oc');
  });
});
