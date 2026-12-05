// signin-1tap-5dec: One Tap on the join sheet (mocked GIS), the Thai LINE invite link (LIFF), the This or That stash.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from '@testing-library/react';
import { _resetOneTap } from './googleOneTap';
import { lineInviteUrl, oneTapShare } from './invite';
import { takeHiInviter, takeTotHi, twinJoinStash, type TotPublic } from './tot2';

const L = (s: string) => s;
const Lf = (s: string, a: string) => s.replace('{0}', a);
const UA = {
  chrome: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
  line: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Safari Line/14.19.1',
  ig: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 357.0.0.25.101',
};
const setUa = (ua: string) => Object.defineProperty(navigator, 'userAgent', { configurable: true, value: ua });
const LIFF = '2012552357-AbCd1234';

describe('join sheet asks for One Tap a moment after it opens (never at once, never in LINE / Instagram)', () => {
  let id: { initialize: ReturnType<typeof vi.fn>; prompt: ReturnType<typeof vi.fn>; cancel: ReturnType<typeof vi.fn> };
  beforeEach(() => {
    vi.stubEnv('VITE_GOOGLE_ON', '1');
    _resetOneTap();
    sessionStorage.clear();
    id = { initialize: vi.fn(), prompt: vi.fn(), cancel: vi.fn() };
    (window as unknown as { google?: unknown }).google = { accounts: { id } };
  });
  afterEach(() => { vi.unstubAllEnvs(); delete (window as unknown as { google?: unknown }).google; });
  const open = async (ua: string) => {
    setUa(ua);
    const { V5SignInSheet } = await import('./V5Sheets');
    return render(<V5SignInSheet L={L} Lf={Lf} onClose={() => undefined} lang="th" />);
  };
  it('Chrome: nothing at first, then One Tap after ~1.5 s; the Google button is still there; closing the sheet cancels it', async () => {
    const r = await open(UA.chrome);
    await new Promise((ok) => setTimeout(ok, 300));
    expect(id.prompt).not.toHaveBeenCalled();
    await new Promise((ok) => setTimeout(ok, 1500));
    expect(id.initialize).toHaveBeenCalledTimes(1);
    expect(id.prompt).toHaveBeenCalledTimes(1);
    expect(r.container.querySelector('#v5GoogleBtn')).not.toBeNull();
    r.unmount();
    expect(id.cancel).toHaveBeenCalledTimes(1);
  });
  it('LINE in-app browser and Instagram: never', async () => {
    for (const ua of [UA.line, UA.ig]) {
      const r = await open(ua);
      await new Promise((ok) => setTimeout(ok, 1700));
      r.unmount();
    }
    expect(id.prompt).not.toHaveBeenCalled();
  });
});

describe('Thai invite shared into LINE → liff.line.me (LIFF) link', () => {
  const app = 'https://kringapp.com/?ref=k00076';   // tests run with base "/" (the app is /app/ in the real build)
  const liff = (r: string) => `https://liff.line.me/${LIFF}?ref=${r}`;
  it('Thai + plain invite link → https://liff.line.me/<id>?ref=<code>', () => {
    expect(lineInviteUrl(app, 'th', liff)).toBe(`https://liff.line.me/${LIFF}?ref=k00076`);
  });
  it('no LIFF ID in the build → the kringapp.com link, unchanged', () => {
    expect(lineInviteUrl(app, 'th')).toBe(app);
    expect(lineInviteUrl(app, 'th', () => '')).toBe(app);
  });
  it('English, a Reel / profile link, another site, a hash: unchanged', () => {
    expect(lineInviteUrl(app, 'en', liff)).toBe(app);
    expect(lineInviteUrl('https://kringapp.com/?reel=abc&ref=k00076', 'th', liff)).toBe('https://kringapp.com/?reel=abc&ref=k00076');
    expect(lineInviteUrl('https://kringapp.com/r/xyz?ref=k00076', 'th', liff)).toBe('https://kringapp.com/r/xyz?ref=k00076');
    expect(lineInviteUrl('https://example.com/?ref=k00076', 'th', liff)).toBe('https://example.com/?ref=k00076');
    expect(lineInviteUrl(app + '#x', 'th', liff)).toBe(app + '#x');
  });
  it('one-tap share from inside LINE, Thai, LIFF build → LINE picker carries the LIFF link (no openExternalBrowser)', async () => {
    vi.stubEnv('VITE_LIFF_ID', LIFF);
    const opened: string[] = [];
    await oneTapShare({ title: 'กริ๊ง!', text: 'มาเล่นกริ๊งด้วยกัน!', url: app }, { ua: UA.line, lang: 'th', share: null, open: (u) => opened.push(u), copy: async () => true, toast: () => undefined });
    const shared = decodeURIComponent(opened[0].split('text=')[1]);
    expect(shared).toContain(`https://liff.line.me/${LIFF}?ref=k00076`);
    expect(shared).not.toContain('openExternalBrowser');
    vi.unstubAllEnvs();
  });
  it('same share without a LIFF ID → the old kringapp.com link (+openExternalBrowser from inside LINE)', async () => {
    vi.stubEnv('VITE_LIFF_ID', '');
    const opened: string[] = [];
    await oneTapShare({ title: 'กริ๊ง!', text: 'x', url: app }, { ua: UA.line, lang: 'th', share: null, open: (u) => opened.push(u), copy: async () => true, toast: () => undefined });
    expect(decodeURIComponent(opened[0])).toContain('https://kringapp.com/?ref=k00076&openExternalBrowser=1');
    vi.unstubAllEnvs();
  });
});

describe('This or That: One Tap carries the same follow-up as the sheet’s Join button', () => {
  const tw = (k: string) => [{ face: true, i: 'R', area: 'Ari', blur: 'x', name: 'Reaper 🔥', photo: 'p.jpg', k }, { face: false, i: 'N', area: null, blur: 'y' }, { face: false, i: 'M', area: null, blur: 'z' }];
  const d = { day: '2026-12-05', live: true, reveal: true, a_en: 'Now', a_th: 'เดี๋ยวนี้', b_en: 'Later', b_th: 'ทีหลัง', a_tw: tw('a'.repeat(32)), b_tw: tw('b'.repeat(32)) } as unknown as TotPublic;
  beforeEach(() => { localStorage.clear(); sessionStorage.clear(); });
  it('v2 with an inviter → "say hi to the inviter" after sign-up', () => {
    twinJoinStash('th', d, 'a', { invite: { name: 'Jaaaa', photo: null } });
    expect(takeHiInviter()).toBe(true);
  });
  it('v2 plain visit → nothing stashed', () => {
    twinJoinStash('th', d, 'a', { invite: null });
    expect(takeHiInviter()).toBe(false);
    expect(takeTotHi()).toBeNull();
  });
  it('reveal (v1) → the revealed member for the picked side', () => {
    twinJoinStash('th', d, 'b', null);
    expect(takeTotHi()).toEqual({ k: 'b'.repeat(32), name: 'Reaper', choice: 'ทีหลัง' });
  });
});
