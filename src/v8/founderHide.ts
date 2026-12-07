/**
 * Founder roam Hide (7 Dec 2026). The founder's ghost account (#117) can hide anything he sees while he scrolls the member app:
 * a ⋯ button on every Reel, post, photo, Ask answer and member card, or a long press (0.7 s) on a Reel, post or member card.
 * It exists ONLY when the server says so (kr8_am_founder() or kr8_is_admin() is true, checked once per tab session). Everyone else: no button, no code path.
 * Ghost writes stay refused by the server (KR8_GHOST); the hide goes through kr8_admin_hide, an admin-checked SECURITY DEFINER function (m329) that sets
 * status AND hidden together and hides copies of the same clip. Undo for 5 s = kr8_admin_restore. The read-only admin view and View-as-member never get it.
 */
import { v5Client } from './v5Live';
import { adminViewActive, mirrorActive } from './adminView';

type Kind = 'post' | 'ask_answer' | 'member';
interface Target { el: HTMLElement; kind: Kind; id: string; label: string }
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SEL = '[data-post-id],[data-reel-id],[data-answer-id],[data-post],[data-reel],.pcard[data-id]';
const CSS = `
.fh-btn{position:absolute;top:8px;right:8px;z-index:30;width:30px;height:30px;border-radius:50%;border:0;padding:0;background:rgba(255,79,163,.82);color:#fff;font:700 18px/30px system-ui,sans-serif;text-align:center;cursor:pointer}
.slide>.fh-btn,[data-reel-id]>.fh-btn{top:92px;left:14px;right:auto}
.fh-sheet{position:fixed;inset:0;z-index:2147483000;background:rgba(7,7,12,.6);display:flex;align-items:flex-end;justify-content:center;font-family:system-ui,-apple-system,sans-serif}
.fh-card{width:100%;max-width:480px;background:#12111a;color:#fff;border-radius:24px 24px 0 0;padding:18px 16px calc(18px + env(safe-area-inset-bottom,0px))}
.fh-card h3{margin:0 0 4px;font-size:17px}.fh-card p{margin:0 0 14px;font-size:13px;color:rgba(255,255,255,.62)}
.fh-card button{display:block;width:100%;min-height:54px;border:0;border-radius:16px;font:700 16px system-ui,sans-serif;color:#fff;margin-top:8px}
.fh-hide{background:#ff4fa3}.fh-no{background:#1f1d2b;color:rgba(255,255,255,.75)!important}
.fh-toast{position:fixed;left:12px;right:12px;bottom:calc(84px + env(safe-area-inset-bottom,0px));z-index:2147483001;max-width:480px;margin:0 auto;display:flex;align-items:center;gap:12px;padding:13px 16px;border-radius:16px;background:#23212e;color:#fff;font:600 14px system-ui,sans-serif}
.fh-toast span{flex:1}.fh-toast button{border:0;border-radius:12px;padding:8px 16px;background:#ff4fa3;color:#fff;font:700 14px system-ui,sans-serif}
`;
let installed = false;
let allowed = false;

function targetOf(n: HTMLElement): Target | null {
  const g = (a: string) => n.getAttribute(a) || '';
  if (n.matches('.pcard[data-id]')) { const id = g('data-id'); return UUID.test(id) ? { el: n, kind: 'member', id, label: 'this member' } : null; }
  const ans = g('data-answer-id');
  if (ans && UUID.test(ans) && !n.closest('.hp-bub')) return { el: n, kind: 'ask_answer', id: ans, label: 'this Ask answer' };
  const pid = g('data-post-id') || g('data-reel-id') || g('data-post') || g('data-reel');
  if (pid && UUID.test(pid)) return { el: n, kind: 'post', id: pid, label: n.matches('[data-reel-id],[data-reel],.has-reel') ? 'this Reel' : 'this post' };
  return null;
}

async function rpcCall<T>(fn: string, args: Record<string, unknown> = {}): Promise<T> {
  const c = await v5Client();
  const { data, error } = await c.rpc(fn, args);
  if (error) throw new Error(error.message || 'ERROR');
  return data as T;
}

function toast(text: string, undo?: () => void) {
  document.querySelector('.fh-toast')?.remove();
  const t = document.createElement('div'); t.className = 'fh-toast'; t.setAttribute('role', 'status');
  const s = document.createElement('span'); s.textContent = text; t.append(s);
  if (undo) { const b = document.createElement('button'); b.type = 'button'; b.textContent = 'Undo'; b.onclick = () => { t.remove(); undo(); }; t.append(b); }
  document.body.append(t); setTimeout(() => t.remove(), 5000);
}

function openSheet(t: Target) {
  document.querySelector('.fh-sheet')?.remove();
  const wrap = document.createElement('div'); wrap.className = 'fh-sheet'; wrap.setAttribute('role', 'dialog'); wrap.setAttribute('aria-label', 'Founder hide');
  const card = document.createElement('div'); card.className = 'fh-card';
  const h = document.createElement('h3'); h.textContent = `Hide ${t.label}?`;
  const p = document.createElement('p'); p.textContent = t.kind === 'member' ? 'Founder only. They disappear from every list, board and chat. You can bring them back.' : 'Founder only. It disappears for everyone, copies of the same clip too. You can undo for 5 seconds.';
  const go = document.createElement('button'); go.type = 'button'; go.className = 'fh-hide'; go.textContent = 'Hide';
  const no = document.createElement('button'); no.type = 'button'; no.className = 'fh-no'; no.textContent = 'Cancel';
  no.onclick = () => wrap.remove(); wrap.onclick = (e) => { if (e.target === wrap) wrap.remove(); };
  go.onclick = async () => {
    go.disabled = true;
    try {
      const r = await rpcCall<{ prior?: unknown; reports?: string[] }>('kr8_admin_hide', { p_kind: t.kind, p_id: t.id, p_reason: 'founder roam' });
      wrap.remove(); const prev = t.el.style.display; t.el.style.display = 'none';
      toast('Hidden', () => {
        void rpcCall('kr8_admin_restore', { p_kind: t.kind, p_id: t.id, p_prior: r.prior ?? null, p_reports: r.reports?.length ? r.reports : null })
          .then(() => { t.el.style.display = prev; }).catch(() => toast('Could not undo. Open Review in the admin.'));
      });
    } catch (e) {
      go.disabled = false; const m = String((e as Error).message || '');
      toast(/PROTECTED/.test(m) ? 'Admin and team accounts cannot be hidden' : /ADMIN_ONLY/.test(m) ? 'Not allowed' : 'Could not hide. Try again');
      wrap.remove();
    }
  };
  card.append(h, p, go, no); wrap.append(card); document.body.append(wrap);
}

function decorate(root: ParentNode = document) {
  if (!allowed) return;
  root.querySelectorAll<HTMLElement>(SEL).forEach((n) => {
    if (n.dataset.fh) return;
    const t = targetOf(n); if (!t) return;
    n.dataset.fh = '1';
    if (getComputedStyle(n).position === 'static') n.style.position = 'relative';
    const b = document.createElement('button'); b.type = 'button'; b.className = 'fh-btn'; b.textContent = '⋯'; b.setAttribute('aria-label', 'Founder: hide'); b.setAttribute('data-fh-btn', t.kind);
    const stop = (e: Event) => e.stopPropagation();
    b.addEventListener('pointerdown', stop); b.addEventListener('touchstart', stop, { passive: true });
    b.addEventListener('click', (e) => { e.stopPropagation(); e.preventDefault(); openSheet(t); });
    n.append(b);
  });
}

function installLongPress() {
  let timer = 0; let sx = 0; let sy = 0;
  const cancel = () => { clearTimeout(timer); timer = 0; };
  document.addEventListener('pointerdown', (e) => {
    if (!allowed) return;
    const n = (e.target as HTMLElement | null)?.closest?.(SEL) as HTMLElement | null;
    if (!n || n.matches('[data-answer-id]') || (e.target as HTMLElement).closest('.fh-btn,button,a,input,textarea')) return;   // answers have their own long press (reactions); the ⋯ covers them
    const t = targetOf(n); if (!t) return;
    sx = e.clientX; sy = e.clientY; cancel();
    timer = window.setTimeout(() => { timer = 0; openSheet(t); }, 700);
  }, { passive: true });
  document.addEventListener('pointermove', (e) => { if (timer && Math.hypot(e.clientX - sx, e.clientY - sy) > 10) cancel(); }, { passive: true });
  ['pointerup', 'pointercancel', 'scroll'].forEach((ev) => document.addEventListener(ev, cancel, { passive: true, capture: true }));
}

async function check(): Promise<boolean> {
  try {
    const c = await v5Client();
    const s = (await c.auth.getSession()).data.session;
    const uid = s?.user?.id; if (!uid) return false;
    const key = `kr8_fh:${uid}`;
    try { const k = sessionStorage.getItem(key); if (k) return k === '1'; } catch { /* private mode */ }
    let ok = false;
    const f = await c.rpc('kr8_am_founder'); ok = f.data === true;
    if (!ok) { const a = await c.rpc('kr8_is_admin'); ok = a.data === true; }
    try { sessionStorage.setItem(key, ok ? '1' : '0'); } catch { /* private mode */ }
    return ok;
  } catch { return false; }
}

/** Called once from the app entry. Does nothing for everyone but the founder / an admin. */
export async function installFounderHide(): Promise<void> {
  if (installed || typeof document === 'undefined') return;
  installed = true;
  if (mirrorActive() || adminViewActive()) return;   // read-only views never get it
  const turnOn = async () => {
    if (allowed) return;
    if (!(await check())) return;
    allowed = true;
    const st = document.createElement('style'); st.textContent = CSS; document.head.append(st);
    installLongPress();
    let raf = 0;
    new MutationObserver(() => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; decorate(); }); }).observe(document.body, { childList: true, subtree: true });
    decorate();
  };
  await turnOn();
  if (!allowed) { try { (await v5Client()).auth.onAuthStateChange((ev) => { if (ev === 'SIGNED_IN') void turnOn(); }); } catch { /* ignore */ } }
}
