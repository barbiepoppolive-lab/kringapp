// /app/line-callback.html (T-205): LINE sends the member back here with ?code=&state=. Finish the sign-in, go back.
// m477: in another browser ask "Continue as <name>?" first; when it did not work, offer real ways on. Every outcome is counted
// (v5LogClient 'line_back'; never a token or a code in it).
import { v5ErrCode, v5FinishLine, v5GoogleEnabled, v5LineContinue, v5LogClient, v5RefFromLineState, v5Session, v5SignInGoogle, v5SignInLine, v5StoredRef,
  type LineConfirm, type LineError } from './v5Live';
import { V5_L, v5ErrText, loadV5Lang } from './v5Strings';
import { gin } from './gettingIn';
import { inAppOf } from './escape';

/** this browser may be a different one: then the phone's own language decides */
const lang = (() => {
  try { const s = localStorage.getItem('kr8_lang'); if (s) return s; } catch { /* private mode */ }
  const n = (navigator.language || '').slice(0, 2).toLowerCase();
  return ['th', 'zh', 'hi', 'ja', 'ko'].includes(n) ? n : 'en';
})();
const g = gin(lang);
const L = (en: string) => V5_L[lang]?.[en] || en;
const app = document.getElementById('app')!;
const base = (import.meta.env.BASE_URL || '/').replace(/\/?$/, '/');
const KEEP = 'kr8_line_confirm';   // sessionStorage: a reload on "Continue as …?" keeps the question
document.documentElement.lang = lang;

const appUrl = (extra: Record<string, string> = {}) => {
  const q = new URLSearchParams(extra);
  const ref = v5StoredRef();
  if (ref) q.set('ref', ref);
  const s = q.toString();
  return s ? `${base}?${s}` : base;
};
/** counted before the page is left, but never waited for long */
const count = (outcome: string, detail = '') => Promise.race([Promise.resolve(v5LogClient('line_back', outcome, detail)), new Promise((ok) => setTimeout(ok, 700))]);

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}) => Object.assign(document.createElement(tag), props);
function page(title: string, sub: string, ...rest: (HTMLElement | null)[]) {
  const nodes: (HTMLElement | null)[] = [el('b', { className: 'logo', textContent: 'กริ๊ง!' }), title ? el('h1', { textContent: title }) : null, sub ? el('p', { textContent: sub }) : null, ...rest];
  app.replaceChildren(...nodes.filter((x): x is HTMLElement => !!x));
}
const lock = (on: boolean) => app.querySelectorAll('button').forEach((b) => { b.disabled = on; });
function button(id: string, text: string, cls: string, onTap: () => Promise<void>) {
  const b = el('button', { id, type: 'button', className: cls, textContent: text });
  b.onclick = () => { if (b.disabled) return; lock(true); void onTap().catch(() => lock(false)); };
  return b;
}
window.addEventListener('pageshow', (e) => { if (e.persisted) lock(false); });   // back from LINE / Google: the buttons work again

function choices(title: string, back: string) {
  const note = el('p', { className: 'note' });
  note.setAttribute('role', 'alert');
  const why = (code: string) => { note.textContent = L(v5ErrText(code)[0]); lock(false); };
  const again = button('lbLine', g.lineAgain, 'btn', async () => {
    const r = await v5SignInLine(false, back);
    if (r !== 'redirect') why(r === 'NETWORK' ? 'NETWORK' : 'LINE_FAIL');
  });
  const google = button('lbGoogle', g.google, 'btn ghost', async () => {
    const r = await v5SignInGoogle(window.location.origin + base);
    if (r !== 'redirect') why(r === 'NETWORK' ? 'NETWORK' : 'GOOGLE_OFF');
  });
  google.hidden = true;   // shown only where Google sign-in can work (never inside LINE / Instagram / Facebook browsers)
  if (!inAppOf(navigator.userAgent)) void v5GoogleEnabled().then((on) => { google.hidden = !on; });
  const email = button('lbEmail', g.email, 'btn ghost', async () => { window.location.assign(appUrl({ join: '1', via: 'email' })); });
  const home = el('a', { id: 'lbBack', className: 'quiet', href: appUrl(), textContent: L('Back to Kring') });
  page(title, g.lineFailSub, again, google, email, note, home);
}

function confirm(c: LineConfirm) {
  try { sessionStorage.setItem(KEEP, JSON.stringify({ ...c, t: Date.now() })); } catch { /* private mode */ }
  const drop = () => { try { sessionStorage.removeItem(KEEP); } catch { /* ignore */ } };
  const yes = button('lbYes', g.lineContinue, 'btn', async () => {
    try {
      const next = await v5LineContinue(c);
      drop();
      await count('other_browser_ok');
      window.location.replace(next);
    } catch (e) { drop(); void count('server', v5ErrCode(e)); choices(g.lineFail, c.back); }
  });
  const no = button('lbNo', g.lineNotMe, 'btn ghost', async () => { drop(); void count('not_me'); choices(g.lineFail, c.back); });
  page(c.name ? g.lineAs.replace('{0}', c.name) : g.lineAsNoName, '', yes, no);
}

function failed(e: LineError) {
  const code = v5ErrCode(e);
  void count(code === 'LINE_CANCEL' ? 'cancel' : code === 'LINE_STATE' ? (e.old ? 'old' : 'state') : 'server', code);
  if (e.link) {   // adding LINE to an account already signed in: say why, and back
    page(L(v5ErrText(code)[0]), '', el('a', { id: 'lbBack', className: 'btn', href: appUrl(), textContent: L('Back to Kring') }));
    return;
  }
  choices(code === 'LINE_CANCEL' ? g.lineCancel : g.lineFail, appUrl());
}

// take LINE's code out of the address bar before the Supabase client starts (it would read ?code= as its own)
const search = window.location.search;
v5RefFromLineState(new URLSearchParams(search).get('state'));
window.history.replaceState(null, '', window.location.pathname);

const kept = ((): (LineConfirm & { t: number }) | null => {
  try { const k = JSON.parse(sessionStorage.getItem(KEEP) || 'null'); return !search && k?.tokenHash && Date.now() - k.t < 10 * 60_000 ? k : null; } catch { return null; }
})();

function start() {
  if (kept) { confirm(kept); return; }
  page('', g.lineWait);
  void (async () => {
    // a reload after it already worked (the code has left the address bar): just go in
    if (!search && (await v5Session().catch(() => null))) { window.location.replace(appUrl()); return; }
    const next = await v5FinishLine(search);
    if (typeof next !== 'string') { confirm(next); return; }
    await count('ok');
    window.location.replace(next);
  })().catch((e) => failed(e as LineError));
}
void loadV5Lang(lang).then(start, start);
