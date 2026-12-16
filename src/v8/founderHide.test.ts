import { beforeEach, describe, expect, it, vi } from 'vitest';

const U = '11111111-2222-4333-8444-555555555555';
let founder = false; let admin = false;
vi.mock('./v5Live', () => ({
  v5Client: async () => ({
    auth: { getSession: async () => ({ data: { session: { user: { id: U } } } }), onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }) },
    rpc: async (fn: string) => ({ data: fn === 'kr8_am_founder' ? founder : fn === 'kr8_is_admin' ? admin : null, error: null }),
  }),
}));
vi.mock('./adminView', () => ({ mirrorActive: () => false, adminViewActive: () => false }));

const page = () => {
  document.body.innerHTML = `<div class="slide" data-post-id="${U}"></div><div class="pcard" data-id="${U}"></div><div data-answer-id="${U}"></div><div class="pcard" data-id="demo-1"></div>`;
};
beforeEach(() => { vi.resetModules(); sessionStorage.clear(); document.head.innerHTML = ''; });

describe('founder roam Hide', () => {
  it('is absent for every normal member (no button, no styles)', async () => {
    founder = false; admin = false; page();
    const m = await import('./founderHide'); await m.installFounderHide();
    expect(document.querySelectorAll('.fh-btn').length).toBe(0);
    expect(document.head.querySelector('style')).toBeNull();
  });
  it('shows a ⋯ on Reels/posts, answers and real member cards for the founder (not on demo cards)', async () => {
    founder = true; page();
    const m = await import('./founderHide'); await m.installFounderHide();
    expect(document.querySelectorAll('.fh-btn').length).toBe(3);
    expect(document.querySelector('.slide .fh-btn')?.getAttribute('data-fh-btn')).toBe('post');
    expect(document.querySelector('[data-answer-id] .fh-btn')?.getAttribute('data-fh-btn')).toBe('ask_answer');
    expect(document.querySelector('.pcard .fh-btn')?.getAttribute('data-fh-btn')).toBe('member');
  });
  it('an admin who is not the founder gets it too (server says admin)', async () => {
    founder = false; admin = true; page();
    const m = await import('./founderHide'); await m.installFounderHide();
    expect(document.querySelectorAll('.fh-btn').length).toBe(3);
  });
});
