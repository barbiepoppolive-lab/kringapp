/**
 * Admin → More → "Kring Test" (10 Dec, founder, m341): his private test world.
 *   · Open Kring Test: kr8_admin_test_signin (admins only) gives a fresh one-time password for the test card; this page signs in
 *     with a throwaway client and keeps the session ONLY in the test app's own storage (the "kt:" keys that /app/?test=1 uses),
 *     then opens /app/?test=1. Nothing secret is ever in a link; the admin's own sign-in is never touched.
 *   · Reset test world / Start as a new member: kr8_test_reset (wipes the test world back to fresh, nothing real is touched).
 */
import { el, rpc } from './shared';
import { v5MirrorSession } from '../v8/v5Live';
import { TEST_AUTH_KEY } from '../v8/testWorld';

type Kid = Node | string | null | undefined | false;
const appBase = () => location.pathname.replace(/[^/]*$/, '');   // /app/ (admin.html lives next to the app)
export const TEST_STORE_KEY = 'kt:' + TEST_AUTH_KEY;               // what the test app reads through its "kt:" storage

function header(): HTMLElement {
  const back = el('a', { class: 'v2back', href: '#more', 'aria-label': 'Back' });
  back.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';
  return el('header', { class: 'v2hd' }, back, el('div', { class: 'grow' }, el('h1', {}, 'Kring Test'), el('div', { class: 'v2sub' }, 'Your private test world')));
}

/** Sign the test card in for the test app only, then open it. */
export async function openKringTest(go: (url: string) => void = (u) => { location.href = u; }): Promise<void> {
  const r = await rpc<{ email: string; password: string }>('kr8_admin_test_signin');
  const session = await v5MirrorSession(r.email, r.password);
  localStorage.setItem(TEST_STORE_KEY, session);
  go(appBase() + '?test=1');
}

export function testWorldView(screen: (...kids: Kid[]) => HTMLElement) {
  const status = el('p', { class: 'faint', id: 'ktStatus', role: 'status', style: 'margin:10px 2px;min-height:20px' });
  const btn = (id: string, cls: string, text: string) => el('button', { type: 'button', class: 'v2btn ' + cls, id, style: 'display:block;width:100%;margin:10px 0 0;padding:14px' }, text) as HTMLButtonElement;
  const open = btn('ktOpen', 'ok', 'Open Kring Test');
  const reset = btn('ktResetAdm', '', 'Reset test world');
  const fresh = btn('ktNewAdm', '', 'Reset as a new member (sign-up again)');
  const all = [open, reset, fresh];
  const busy = (on: boolean) => all.forEach((b) => (on ? b.setAttribute('disabled', '') : b.removeAttribute('disabled')));
  open.onclick = async () => {
    busy(true); status.textContent = 'Signing in your test card…';
    try { await openKringTest(); } catch (e) { status.textContent = `Could not open: ${(e as Error).message}`; busy(false); }
  };
  const doReset = (newMember: boolean) => async () => {
    busy(true); status.textContent = newMember ? 'Starting fresh as a new member…' : 'Resetting the test world…';
    try {
      await rpc('kr8_test_reset', { p_new_member: newMember });
      localStorage.removeItem(TEST_STORE_KEY);
      status.textContent = newMember ? 'Done. Tap Open Kring Test to sign up again as a new member.' : 'Done. Tap Open Kring Test.';
    } catch (e) { status.textContent = `Did not work: ${(e as Error).message}`; }
    busy(false);
  };
  reset.onclick = doReset(false);
  fresh.onclick = doReset(true);
  screen(header(), el('div', { class: 'v2card', style: 'margin:12px;padding:16px' },
    el('p', {}, 'Use Kring like a normal member. Your posts, likes, chats and Rings are seen only by your 3 test friends (Test Mint, Test Ploy, Test Nat). Real members never see you, and you are left out of every number.'),
    el('p', { class: 'faint' }, 'Home screen: open it once, then in Chrome tap ⋮ → Add to Home screen → "Kring Test".'),
    open, reset, fresh, status));
}
