/**
 * Language button for a guest's first screen (22 Dec 2026). A new visitor's app follows the phone's language, and until now the only
 * picker was in Settings (members only), so a traveller with an English phone could not find Hindi or Japanese. This is the same six
 * choices as Settings → App language, behind one quiet button: a globe and the current language's own name.
 *   'tour'   = a pill at the top left of the welcome tour's first step (the same dark pill as Skip on the right)
 *   'inline' = a small text button at the foot of the join card / the sign-in sheet; its six chips open in place, as in Settings
 *   'feed'   = 23 Dec (founder): the same pill on a signed-out visitor's screens, so the ONE language choice is in reach everywhere:
 *              `at` says which screen. Reels: top right under the chat icon. People / Treasure / Me: in the screen's own top row, left of
 *              its icons. Soi: beside the Thread / Questions switch. Ask BKK: small, on the caption line of the This or That card (the only
 *              free line up there; measured, and not shown when that line is not there). On the pages that scroll it steps away once the
 *              page is scrolled, so it never floats over the content.
 * Choosing one switches the app at once and is remembered: it goes through the app's own setLang (which saves 'kr8_lang').
 */
import { useEffect, useRef, useState } from 'react';
import './langPick.css';
import type { V8Lang } from './v8I18n';

/** the six app languages, each under its own name (the order of Settings → App language) */
export const APP_LANGS: ReadonlyArray<readonly [V8Lang, string]> = [['en', 'English'], ['th', 'ไทย'], ['zh', '中文'], ['hi', 'हिन्दी'], ['ja', '日本語'], ['ko', '한국어']];
export const langOwnName = (l: string): string => (APP_LANGS.find(([c]) => c === l) || APP_LANGS[0])[1];
const A11Y: Record<string, string> = { en: 'Language', th: 'ภาษา', zh: '语言', hi: 'भाषा', ja: '言語', ko: '언어' };

let setter: ((l: V8Lang) => void) | null = null;
/** the app hands over its own setLang once (KringAppV8); the button never keeps a language of its own */
export function bindLangSetter(f: (l: V8Lang) => void): () => void { setter = f; return () => { if (setter === f) setter = null; }; }
/** a ?lang= left in the address (a link from the website) must not undo a choice made in the app on the next reload */
export function dropLangParam(chosen: string): void {
  try {
    const u = new URL(window.location.href);
    const q = u.searchParams.get('lang');
    if (q === null || q.toLowerCase() === chosen) return;
    u.searchParams.delete('lang');
    window.history.replaceState(window.history.state, '', u.pathname + u.search + u.hash);
  } catch { /* the address stays as it is */ }
}
export function chooseLang(l: V8Lang): void {
  try { localStorage.setItem('kr8_lang', l); } catch { /* private mode: this visit only */ }
  dropLangParam(l);
  if (setter) setter(l);
}

const Globe = () => (
  <svg className="lgp-g" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c2.6 2.5 3.9 5.5 3.9 9s-1.3 6.5-3.9 9c-2.6-2.5-3.9-5.5-3.9-9S9.4 5.5 12 3z" /></svg>
);

export type GuestAt = 'reels' | 'ask' | 'soi' | 'people' | 'treasure' | 'me';
/** which guest screen the pill is on (null = a screen without it) */
export function guestAt(tab: string, feedMode: string): GuestAt | null {
  if (tab === 'feed') return feedMode === 'reels' ? 'reels' : feedMode === 'ask' ? 'ask' : feedMode === 'soi' ? 'soi' : null;
  return tab === 'people' ? 'people' : tab === 'deals' ? 'treasure' : tab === 'me' ? 'me' : null;
}
/** signed-out visitors only, and never over the tour, a sheet or the join card (those carry their own language line) */
export function guestPillOn(g: { live: boolean; signedIn: boolean; hasSession: boolean; sheet: boolean; tour: boolean; joinCard: boolean; admin: boolean }): boolean {
  return g.live && !g.signedIn && !g.hasSession && !g.sheet && !g.tour && !g.joinCard && !g.admin;
}

export function LangPick(p: { lang: string; kind: 'tour' | 'inline' | 'feed'; id?: string; at?: GuestAt; /** the globe alone (tour steps 2 to 4, where the app's own top bar shows dimmed behind the tour) */ mini?: boolean }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement | null>(null);
  const at: GuestAt | null = p.kind === 'feed' ? p.at || 'reels' : null;
  // pages that scroll: the pill belongs to the top of the page and steps away once the page is scrolled (Reels snap, so the pill stays)
  const [away, setAway] = useState(false);
  useEffect(() => {
    if (!at || at === 'reels') return undefined;
    const onScroll = (e: Event) => {
      const t = e.target as HTMLElement | null;
      if (!t || typeof t.scrollTop !== 'number' || t.scrollHeight <= t.clientHeight + 20) return;
      if (root.current && root.current.contains(t)) return;
      setAway(t.scrollTop > 6);
    };
    document.addEventListener('scroll', onScroll, true);
    return () => document.removeEventListener('scroll', onScroll, true);
  }, [at]);
  // Ask BKK: the caption line of the This or That card ("This or that" on the left, nothing on the right). Measured, because that card is
  // the page's own content: no card at the top, or a caption too long to share its line = no pill on this page.
  const [spot, setSpot] = useState<{ top: number; right: number } | null>(null);
  useEffect(() => {
    if (at !== 'ask') return undefined;
    const measure = () => {
      const host = root.current && (root.current.offsetParent as HTMLElement | null);
      const cap = document.querySelector('#s-feed .t2-cap, .v8-screen.active .t2-cap') as HTMLElement | null;
      if (!host || !cap) { setSpot(null); return; }
      const h = host.getBoundingClientRect(), c = cap.getBoundingClientRect();
      const rg = document.createRange(); rg.selectNodeContents(cap); const tx = rg.getBoundingClientRect();
      const me = root.current ? root.current.getBoundingClientRect().width || 92 : 92;
      // the question under the caption must stay clear too (Thai lines are taller): the pill ends above its first line
      const q = cap.nextElementSibling as HTMLElement | null; let qTop = Infinity;
      if (q) { const qr = document.createRange(); qr.selectNodeContents(q); const r0 = qr.getClientRects()[0]; if (r0) qTop = r0.top; }
      const card = (cap.closest('.t2') as HTMLElement | null)?.getBoundingClientRect().top ?? c.top - 14;
      const top = Math.min(c.top + c.height / 2 - 15, qTop - 31);
      const ok = c.width > 0 && c.top - h.top > 40 && c.top - h.top < 150 && tx.right + 10 <= c.right - me && top >= card + 1;
      const next = ok ? { top: Math.round(top - h.top), right: Math.round(h.right - c.right) } : null;
      setSpot((s) => (s && next && s.top === next.top && s.right === next.right ? s : !s && !next ? s : next));
    };
    measure();
    const iv = window.setInterval(measure, 400);
    return () => window.clearInterval(iv);
  }, [at, p.lang]);
  const hidden = away || (at === 'ask' && !spot);
  useEffect(() => { if (hidden) setOpen(false); }, [hidden]);
  useEffect(() => {
    if (!open) return undefined;
    const out = (e: Event) => { if (root.current && e.target instanceof Node && !root.current.contains(e.target)) setOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', out, true);
    document.addEventListener('keydown', key);
    return () => { document.removeEventListener('pointerdown', out, true); document.removeEventListener('keydown', key); };
  }, [open]);
  const id = p.id || 'langPick';
  return (
    <div className={`lgp lgp-${p.kind}${open ? ' open' : ''}${hidden ? ' away' : ''}${p.mini ? ' mini' : ''}`} id={id} ref={root} lang={p.lang} data-at={at || undefined}
      style={at === 'ask' && spot ? { top: spot.top, right: spot.right } : undefined} aria-hidden={hidden || undefined}
      onClick={(e) => e.stopPropagation()} onPointerDown={(e) => e.stopPropagation()}>
      {open && p.kind !== 'inline' ? <i className="lgp-veil" aria-hidden="true" onClick={() => setOpen(false)} /> : null}
      <button type="button" className="lgp-btn" id={`${id}Btn`} aria-haspopup="true" aria-expanded={open} tabIndex={hidden ? -1 : undefined} aria-label={`${A11Y[p.lang] || A11Y.en}: ${langOwnName(p.lang)}`}
        onClick={() => setOpen((v) => !v)}>
        <Globe /><span className="lgp-n">{langOwnName(p.lang)}</span>
      </button>
      {open ? (
        <div className="lgp-list" id={`${id}List`} role="group" aria-label={A11Y[p.lang] || A11Y.en}>
          {APP_LANGS.map(([code, label]) => (
            <button type="button" key={code} lang={code} data-pick-lang={code} className={`lgp-o${p.lang === code ? ' on' : ''}`} aria-pressed={p.lang === code}
              onClick={() => { chooseLang(code); setOpen(false); }}>{label}</button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
