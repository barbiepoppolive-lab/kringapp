/** The guest language button (22–23 Dec): tour step 1, the join card / sign-in sheet line, and the pill on a signed-out visitor's Feed. */
import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { APP_LANGS, LangPick, bindLangSetter, dropLangParam } from './LangPick';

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
});
