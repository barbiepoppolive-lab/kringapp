import { describe, expect, it } from 'vitest';
import { latestMain, latestRelease, updateAction, versionAction } from './appVersion';

describe('J1 · stale app refresh', () => {
  it('same or unknown version: nothing', () => {
    expect(versionAction('a', 'a', true, false)).toBe('none');
    expect(versionAction('a', null, true, false)).toBe('none');
    expect(versionAction('dev', 'b', true, false)).toBe('none');
  });
  it('new version: reload when coming back with nothing in progress, otherwise the chip', () => {
    expect(versionAction('a', 'b', true, false)).toBe('reload');
    expect(versionAction('a', 'b', true, true)).toBe('chip');      // mid-upload / typing / claim
    expect(versionAction('a', 'b', false, false)).toBe('chip');    // in use (30-min check)
  });
  it('reads version.json without the cache', async () => {
    let opts: RequestInit | undefined;
    const f = (async (_u: string, o?: RequestInit) => { opts = o; return new Response('{"v":"kring-web@x"}'); }) as unknown as typeof fetch;
    expect(await latestRelease('/app/', f)).toBe('kring-web@x');
    expect(opts?.cache).toBe('no-store');
    expect(await latestRelease('/app/', (async () => { throw new Error('offline'); }) as unknown as typeof fetch)).toBeNull();
  });
});

describe('round 21b · auto-update by bundle name, never loops', () => {
  const cur = { rel: 'r1', main: 'main-OLD.js' };
  it('a new main-*.js reloads on a list screen, the chip while busy, nothing when the same', () => {
    expect(updateAction(cur, { rel: 'r1', main: 'main-OLD.js' }, false, null).a).toBe('none');
    expect(updateAction(cur, { rel: 'r1', main: 'main-NEW.js' }, false, null)).toEqual({ a: 'reload', to: 'main-NEW.js' });
    expect(updateAction(cur, { rel: 'r1', main: 'main-NEW.js' }, true, null).a).toBe('chip');
    expect(updateAction(cur, { rel: 'r2', main: null }, false, null)).toEqual({ a: 'reload', to: 'r2' });
  });
  it('a build we already reloaded into once only gets the chip (no loop when the CDN is stale)', () => {
    expect(updateAction(cur, { rel: 'r1', main: 'main-NEW.js' }, false, 'main-NEW.js').a).toBe('chip');
  });
  it('reads /app/ without the cache and finds main-*.js', async () => {
    let u = ''; let o: RequestInit | undefined;
    const f = (async (url: string, opts?: RequestInit) => { u = url; o = opts; return new Response('<script type="module" src="/app/assets/main-Ab_9-x.js"></script>'); }) as unknown as typeof fetch;
    expect(await latestMain('/app/', f)).toBe('main-Ab_9-x.js');
    expect(u).toMatch(/^\/app\/\?v=\d+$/); expect(o?.cache).toBe('no-store');
  });
});
