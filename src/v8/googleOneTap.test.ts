// Google One Tap (signin-1tap-5dec): where it may show, the hashed nonce, the Supabase ID-token sign-in, cooldown / tab rules.
// GIS (accounts.google.com/gsi/client) is mocked: window.google.accounts.id is a fake with initialize / prompt / cancel.
import { createHash } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const signInWithIdToken = vi.hoisted(() => vi.fn(async () => ({ data: {}, error: null as null | { message: string } })));
const logs = vi.hoisted(() => [] as string[][]);
vi.mock('./v5Live', () => ({
  v5Client: async () => ({ auth: { signInWithIdToken } }),
  v5LogClient: (...a: string[]) => { logs.push(a); },
}));
import { GIS_SRC, GOOGLE_WEB_CLIENT_ID, _resetOneTap, askOneTap, makeNonce, oneTapPlace } from './googleOneTap';

const UA = {
  chromeAndroid: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
  iphoneSafari: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1',
  instagram: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 357.0.0.25.101 (iPhone15,2; iOS 18_1; en_US; en; scale=3.00; 1179x2556; 657393620)',
  line: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Safari Line/14.19.1',
};
const setUa = (ua: string) => Object.defineProperty(navigator, 'userAgent', { configurable: true, value: ua });
type Moment = Record<string, () => unknown>;
function fakeGis() {
  const id = {
    initialize: vi.fn(),
    prompt: vi.fn(),
    cancel: vi.fn(),
  };
  (window as unknown as { google?: unknown }).google = { accounts: { id } };
  const cfg = () => id.initialize.mock.calls[id.initialize.mock.calls.length - 1]?.[0] as Record<string, unknown> & { callback: (r: { credential?: string }) => void; nonce: string };
  const moment = (m: Moment) => (id.prompt.mock.calls[id.prompt.mock.calls.length - 1]?.[0] as (m: Moment) => void)(m);
  return { id, cfg, moment };
}
const flush = async () => { for (let i = 0; i < 6; i++) await new Promise((ok) => setTimeout(ok, 0)); };

describe('oneTapPlace: where One Tap may show', () => {
  const at = (ua: string, search = '', googleOn = true, off = false) => oneTapPlace({ ua, search, googleOn, off });
  it('Chrome Android and iPhone Safari: yes', () => {
    expect(at(UA.chromeAndroid)).toBe(true);
    expect(at(UA.iphoneSafari)).toBe(true);
  });
  it('LINE in-app browser, a LIFF open, Instagram in-app: never', () => {
    expect(at(UA.line)).toBe(false);
    expect(at(UA.chromeAndroid, '?liff.state=%3Fref%3Dpich')).toBe(false);
    expect(at(UA.chromeAndroid + ' LIFF')).toBe(false);
    expect(at(UA.instagram)).toBe(false);
  });
  it('build without Google (VITE_GOOGLE_ON) or with the VITE_ONETAP=0 kill switch: never', () => {
    expect(at(UA.chromeAndroid, '', false)).toBe(false);
    expect(at(UA.chromeAndroid, '', true, true)).toBe(false);
  });
});

describe('makeNonce: Supabase pattern (Google gets SHA-256 hex of the raw nonce)', () => {
  it('hashed = sha256(raw) in hex, fresh each time', async () => {
    const a = await makeNonce();
    const b = await makeNonce();
    expect(a.hashed).toBe(createHash('sha256').update(a.raw).digest('hex'));
    expect(a.hashed).toMatch(/^[0-9a-f]{64}$/);
    expect(a.raw).not.toBe(b.raw);
  });
});

describe('askOneTap with a mocked GIS', () => {
  beforeEach(() => {
    vi.stubEnv('VITE_GOOGLE_ON', '1');
    _resetOneTap();
    sessionStorage.clear();
    localStorage.clear();
    logs.length = 0;
    signInWithIdToken.mockClear();
    signInWithIdToken.mockImplementation(async () => ({ data: {}, error: null }));
    setUa(UA.chromeAndroid);
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    delete (window as unknown as { google?: unknown }).google;
    document.querySelectorAll(`script[src="${GIS_SRC}"]`).forEach((s) => s.remove());
  });

  it('initialises GIS once with our client ID + hashed nonce + FedCM, then prompts', async () => {
    const g = fakeGis();
    askOneTap({ where: 'join' });
    await flush();
    expect(g.id.initialize).toHaveBeenCalledTimes(1);
    const c = g.cfg();
    expect(c.client_id).toBe(GOOGLE_WEB_CLIENT_ID);
    expect(c.nonce).toMatch(/^[0-9a-f]{64}$/);
    expect(c).toMatchObject({ auto_select: false, context: 'signup', itp_support: true, use_fedcm_for_prompt: true });
    expect(g.id.prompt).toHaveBeenCalledTimes(1);
  });

  it('credential → supabase.auth.signInWithIdToken({ provider: google, token, nonce: raw }) where sha256(raw) = the nonce Google got; ref kept', async () => {
    localStorage.setItem('kr8_ref', 'k00076');
    const g = fakeGis();
    const before = vi.fn();
    askOneTap({ where: 'tot', before });
    await flush();
    const hashed = g.cfg().nonce;
    g.cfg().callback({ credential: 'google-id-token' });
    await flush();
    expect(before).toHaveBeenCalledTimes(1);
    expect(signInWithIdToken).toHaveBeenCalledTimes(1);
    const arg = (signInWithIdToken.mock.calls[0] as unknown as [{ provider: string; token: string; nonce: string }])[0];
    expect(arg.provider).toBe('google');
    expect(arg.token).toBe('google-id-token');
    expect(createHash('sha256').update(arg.nonce).digest('hex')).toBe(hashed);
    expect(localStorage.getItem('kr8_ref')).toBe('k00076');
    expect(logs.map((l) => l[1])).toEqual(['ask', 'credential', 'signed_in']);
  });

  it('a second ask after a token gets a fresh nonce (one nonce per token)', async () => {
    const g = fakeGis();
    askOneTap({ where: 'join' });
    await flush();
    const n1 = g.cfg().nonce;
    g.cfg().callback({ credential: 't1' });
    await flush();
    askOneTap({ where: 'join' });
    await flush();
    expect(g.id.initialize).toHaveBeenCalledTimes(2);
    expect(g.cfg().nonce).not.toBe(n1);
  });

  it('Supabase refuses the token → onError("GOOGLE_1TAP"); the Google button stays as the fallback', async () => {
    signInWithIdToken.mockImplementation(async () => ({ data: {}, error: { message: 'Passed nonce and nonce in id_token should either both exist or not.' } }));
    const g = fakeGis();
    const onError = vi.fn();
    askOneTap({ where: 'join', onError });
    await flush();
    g.cfg().callback({ credential: 'bad' });
    await flush();
    expect(onError).toHaveBeenCalledWith('GOOGLE_1TAP');
  });

  it('visitor closes the card → no second ask in this tab (Google’s own cooldown is left to Google)', async () => {
    const g = fakeGis();
    askOneTap({ where: 'tot' });
    await flush();
    g.moment({ isDismissedMoment: () => true, getDismissedReason: () => 'cancel_called' });
    askOneTap({ where: 'join' });
    await flush();
    expect(g.id.prompt).toHaveBeenCalledTimes(1);
    expect(sessionStorage.getItem('kr8_1tap_off')).toBe('1');
  });

  it('Google skips / does not display (cooldown, no Google session) → no retry in this tab', async () => {
    const g = fakeGis();
    askOneTap({ where: 'join' });
    await flush();
    g.moment({ isSkippedMoment: () => true, getSkippedReason: () => 'user_cancel' });
    askOneTap({ where: 'join' });
    await flush();
    expect(g.id.prompt).toHaveBeenCalledTimes(1);
  });

  it('our own cancel (the sheet closed) does not count as the visitor closing it', async () => {
    const g = fakeGis();
    const stop = askOneTap({ where: 'tot' });
    await flush();
    stop();
    expect(g.id.cancel).toHaveBeenCalledTimes(1);
    g.moment({ isDismissedMoment: () => true, getDismissedReason: () => 'cancel_called' });
    askOneTap({ where: 'join' });
    await flush();
    expect(g.id.prompt).toHaveBeenCalledTimes(2);
  });

  it('cancelled before GIS answered → never prompts', async () => {
    const g = fakeGis();
    const stop = askOneTap({ where: 'join' });
    stop();
    await flush();
    expect(g.id.prompt).not.toHaveBeenCalled();
  });

  it('LINE in-app browser and Instagram: GIS is not even loaded', async () => {
    for (const ua of [UA.line, UA.instagram]) {
      setUa(ua);
      askOneTap({ where: 'join' });
      await flush();
      expect(document.querySelector(`script[src="${GIS_SRC}"]`)).toBeNull();
    }
  });

  it('no GIS on the page yet → the script is added once, lazily (not on page load)', async () => {
    expect(document.querySelector(`script[src="${GIS_SRC}"]`)).toBeNull();
    askOneTap({ where: 'join' });
    askOneTap({ where: 'join' });
    await flush();
    expect(document.querySelectorAll(`script[src="${GIS_SRC}"]`).length).toBe(1);
  });
});
