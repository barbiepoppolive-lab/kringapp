import { describe, expect, it, vi } from 'vitest';
import { render } from '@testing-library/react';
vi.mock('./boardPhotos', () => ({ boardPhoto: () => null, ensureBoardPhotos: () => Promise.resolve(), useBoardPhotosVer: () => 0 }));
import { HowToWinSheet } from './V5Ret10';
import { FAQ_GO, FAQ_GO_LABEL, HELP_FAQS } from './helpFaq';

// 30 Nov (founder): every rule line leads to its task
describe('every Rings rule has a button to its task', () => {
  const want: Record<string, string> = { reel: 'reel', photo: 'photo', askq: 'ask', vote: 'vote', tasks: 'tasks', likes: 'feed', chats: 'vote', conn: 'conn', top: 'weekly', friend: 'invite', w50: 'rising', ask: 'ask' };
  for (const lang of ['en', 'th']) {
    it(`How to win (${lang}): one CTA per rule, each opens the right place`, () => {
      const acts: string[] = [];
      const host = document.createElement('div'); host.className = 'v8-app-root'; document.body.appendChild(host);
      render(<HowToWinSheet lang={lang} uid={null} latestReel={null} onClose={() => undefined} onAct={(a) => { acts.push(a); }} />);
      const rows = [...document.querySelectorAll<HTMLElement>('[data-htw]')];
      expect(rows.length).toBe(11);   // patch13: the Rising 50 (w50) row is gone
      for (const r of rows) {
        const b = r.querySelector<HTMLButtonElement>('.htw-cta');
        expect(b, r.dataset.htw).toBeTruthy();
        expect(b!.dataset.go).toBe(want[r.dataset.htw!]);
        b!.click();
      }
      expect(acts).toEqual(rows.map((r) => want[r.dataset.htw!]));
      const txt = document.body.textContent || '';
      if (lang === 'th') expect(txt).not.toMatch(/Post a Reel|Invite a friend|Go to Feed/); else expect(txt).not.toMatch(/[\u0E01-\u0E3A\u0E40-\u0E5B]/);
      host.remove(); document.body.innerHTML = '';
    });
  }
  it('FAQ answers about Rings rules carry a task button with a label in both languages', () => {
    for (const id of Object.keys(FAQ_GO).filter((k) => k !== 'rising50')) {   // patch13: Rising 50 help entry removed
      expect(HELP_FAQS.some((f) => f.id === id), id).toBe(true);
      const [th, en] = FAQ_GO_LABEL[FAQ_GO[id]];
      expect(th).toMatch(/[\u0E01-\u0E3A\u0E40-\u0E5B]/); expect(en).not.toMatch(/[\u0E01-\u0E3A\u0E40-\u0E5B]/);
    }
  });
});
