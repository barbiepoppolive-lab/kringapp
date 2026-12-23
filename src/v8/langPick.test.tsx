/** The guest language button (22–23 Dec): tour step 1, the join card / sign-in sheet line, and the pill on a signed-out visitor's Feed. */
import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { APP_LANGS, LangPick, bindLangSetter, dropLangParam, guestAt, guestPillOn } from './LangPick';

afterEach(() => { cleanup(); localStorage.clear(); window.history.replaceState(null, '', '/app/'); });

describe('LangPick', () => {
  for (const kind of ['tour', 'feed', 'inline'] as const) {
    it(`${kind}: shows the language's own name, opens the six choices, a choice goes through the app's own setLang and is saved`, () => {
      const set = vi.fn(); const off = bindLangSetter(set);
      const { container } = render(<LangPick lang="en" kind={kind} id="lp" />);
      const btn = container.querySelector('#lpBtn') as HTMLButtonElement;
      expect(btn.textContent).toBe('English');
      expect(container.querySelector('#lpList')).toBeNull();
      fireEvent.click(btn);
      const opts = [...container.querySelectorAll('#lpList [data-pick-lang]')];
      expect(opts.map((o) => o.textContent)).toEqual(APP_LANGS.map(([, n]) => n));
      expect(container.querySelector('#lpList .on')!.textContent).toBe('English');
      expect(!!container.querySelector('.lgp-veil')).toBe(kind !== 'inline');   // the pills swallow a tap beside the open list; the in-sheet line does not need to
      fireEvent.click(container.querySelector('[data-pick-lang="ja"]')!);
      expect(set).toHaveBeenCalledWith('ja');
      expect(localStorage.getItem('kr8_lang')).toBe('ja');
      expect(container.querySelector('#lpList')).toBeNull();
      off();
    });
  }
  it('a ?lang= left by a website link is dropped once another language is chosen, and kept when it is the same', () => {
    window.history.replaceState(null, '', '/app/?join=1&lang=zh&ref=home-en');
    dropLangParam('zh'); expect(window.location.search).toBe('?join=1&lang=zh&ref=home-en');
    dropLangParam('ko'); expect(window.location.search).toBe('?join=1&ref=home-en');
  });
  it('23 Dec: one pill on every guest screen; never for a member, never over the tour, a sheet or the join card', () => {
    expect([['feed', 'reels'], ['feed', 'ask'], ['feed', 'soi'], ['people', 'reels'], ['deals', 'reels'], ['me', 'reels']].map(([t, m]) => guestAt(t, m))).toEqual(['reels', 'ask', 'soi', 'people', 'treasure', 'me']);
    expect(guestAt('chat', 'reels')).toBeNull();
    const g = { live: true, signedIn: false, hasSession: false, sheet: false, tour: false, joinCard: false, admin: false };
    expect(guestPillOn(g)).toBe(true);
    for (const k of ['signedIn', 'hasSession', 'sheet', 'tour', 'joinCard', 'admin'] as const) expect(guestPillOn({ ...g, [k]: true })).toBe(false);
    expect(guestPillOn({ ...g, live: false })).toBe(false);
  });
  it('the pill says which screen it is on, and on Ask BKK it stays away until its line on the This or That card is found', () => {
    const a = render(<LangPick lang="en" kind="feed" at="people" id="g1" />);
    expect(a.container.querySelector('#g1')!.getAttribute('data-at')).toBe('people');
    expect(a.container.querySelector('#g1')!.className).not.toContain('away');
    const b = render(<LangPick lang="en" kind="feed" at="ask" id="g2" />);
    expect(b.container.querySelector('#g2')!.className).toContain('away');   // no card in this test page
  });
});
