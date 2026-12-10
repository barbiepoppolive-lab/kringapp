/**
 * Kring Test (10 Dec, founder): his private test world. kringapp.com/app/?test=1 (the "Kring Test" home-screen app) runs the
 * normal member app signed in as his test card. index.html turns it on before anything runs: this tab's localStorage is
 * namespaced ("kt:" keys), so the test sign-in, language and "seen" flags never mix with his real or admin sign-in, and
 * window.__kr8Test is set. The server keeps everything inside the test world (m341): real members never see the test card,
 * its posts, likes, chats or Rings, and test accounts are left out of every count.
 *
 * Here: the small TEST badge that always shows in the corner, and its menu (reset the test world / start as a new member).
 */
export const TEST_AUTH_KEY = 'kr8-test-auth';

export function testWorldActive(): boolean {
  try { return typeof window !== 'undefined' && !!(window as unknown as { __kr8Test?: unknown }).__kr8Test; } catch { return false; }
}

type ResetResult = { ok?: boolean; gen?: number; new_member?: boolean; signin?: { email: string; password: string } };
export type TestWorldDeps = {
  reset: (newMember: boolean) => Promise<ResetResult>;
  signIn: (email: string, password: string) => Promise<void>;
  reload: () => void;
};

const CSS = `
#kr8TestBadge{position:fixed;z-index:2147483000;top:calc(env(safe-area-inset-top,0px) + 6px);left:50%;transform:translateX(-50%);
  font:800 10px/1 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;letter-spacing:.12em;color:#fff;background:#FF3D8B;
  padding:4px 9px;border-radius:999px;border:0;box-shadow:0 2px 10px rgba(255,61,139,.45);cursor:pointer;opacity:.95}
#kr8TestSheet{position:fixed;inset:0;z-index:2147483001;background:rgba(5,6,13,.6);display:flex;align-items:flex-end;justify-content:center}
#kr8TestSheet .kt-card{width:min(440px,100%);background:#12123A;color:#fff;border-radius:22px 22px 0 0;padding:20px 18px calc(env(safe-area-inset-bottom,0px) + 18px);
  font:15px/1.4 system-ui,-apple-system,Segoe UI,Roboto,sans-serif}
#kr8TestSheet h2{margin:0 0 4px;font-size:18px}
#kr8TestSheet p{margin:0 0 14px;color:#C9C8E8;font-size:14px}
#kr8TestSheet button{display:block;width:100%;margin:8px 0 0;padding:13px 14px;border-radius:14px;border:0;font:700 15px system-ui,sans-serif;cursor:pointer}
#kr8TestSheet .kt-a{background:#3B5BFF;color:#fff}
#kr8TestSheet .kt-b{background:#FF3D8B;color:#fff}
#kr8TestSheet .kt-c{background:transparent;color:#C9C8E8}
#kr8TestSheet .kt-s{min-height:18px;margin-top:10px;font-size:13px;color:#FFD3E5}`;

function sheet(deps: TestWorldDeps) {
  document.getElementById('kr8TestSheet')?.remove();
  const wrap = document.createElement('div');
  wrap.id = 'kr8TestSheet';
  wrap.setAttribute('role', 'dialog');
  wrap.setAttribute('aria-label', 'Kring Test');
  wrap.innerHTML = `<div class="kt-card"><h2>Kring Test</h2>
    <p>Your private test world. Only your test friends (Test Mint, Test Ploy, Test Nat) see you. Real members never do.</p>
    <button type="button" class="kt-a" id="ktReset">Reset test world</button>
    <button type="button" class="kt-b" id="ktNew">Start again as a new member</button>
    <button type="button" class="kt-c" id="ktClose">Close</button>
    <div class="kt-s" id="ktStatus" role="status"></div></div>`;
  const status = wrap.querySelector('#ktStatus') as HTMLElement;
  const run = (newMember: boolean) => async () => {
    wrap.querySelectorAll('button').forEach((b) => b.setAttribute('disabled', ''));
    status.textContent = newMember ? 'Starting fresh as a new member…' : 'Resetting your test world…';
    try {
      const r = await deps.reset(newMember);
      if (r?.signin?.email && r.signin.password) await deps.signIn(r.signin.email, r.signin.password);
      status.textContent = 'Done. Opening…';
      deps.reload();
    } catch (e) {
      status.textContent = `Did not work: ${(e as Error)?.message || e}`;
      wrap.querySelectorAll('button').forEach((b) => b.removeAttribute('disabled'));
    }
  };
  (wrap.querySelector('#ktReset') as HTMLButtonElement).onclick = run(false);
  (wrap.querySelector('#ktNew') as HTMLButtonElement).onclick = run(true);
  (wrap.querySelector('#ktClose') as HTMLButtonElement).onclick = () => wrap.remove();
  wrap.addEventListener('click', (e) => { if (e.target === wrap) wrap.remove(); });
  document.body.append(wrap);
}

/** The TEST badge (always on top, in the corner of every screen) + its menu. Safe to call more than once. */
export function mountTestBadge(deps: TestWorldDeps): void {
  if (!testWorldActive() || typeof document === 'undefined' || document.getElementById('kr8TestBadge')) return;
  const st = document.createElement('style');
  st.id = 'kr8TestCss';
  st.textContent = CSS;
  document.head.append(st);
  const b = document.createElement('button');
  b.type = 'button';
  b.id = 'kr8TestBadge';
  b.textContent = 'TEST';
  b.setAttribute('aria-label', 'Kring Test: open the test menu');
  b.onclick = () => sheet(deps);
  const put = () => { if (document.body && !document.getElementById('kr8TestBadge')) document.body.append(b); };
  if (document.body) put(); else document.addEventListener('DOMContentLoaded', put);
  // the app may replace body content; keep the badge there
  try { new MutationObserver(put).observe(document.documentElement, { childList: true, subtree: false }); } catch { /* old browser */ }
  setInterval(put, 3000);
}
