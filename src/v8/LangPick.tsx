/**
 * Language button for a guest's first screen (22 Dec 2026). A new visitor's app follows the phone's language, and until now the only
 * picker was in Settings (members only), so a traveller with an English phone could not find Hindi or Japanese. This is the same six
 * choices as Settings → App language, behind one quiet button: a globe and the current language's own name.
 *   'tour'   = a pill at the top left of the welcome tour's first step (the same dark pill as Skip on the right)
 *   'inline' = a small text button at the foot of the join card / the sign-in sheet; its six chips open in place, as in Settings
 *   'feed'   = 23 Dec (founder): the same pill at the top right of a signed-out visitor's Feed, under the chat icon, so a returning guest
 *              (tour already seen) keeps the language choice in reach; the six choices drop under it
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

export function LangPick(p: { lang: string; kind: 'tour' | 'inline' | 'feed'; id?: string }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement | null>(null);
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
    <div className={`lgp lgp-${p.kind}${open ? ' open' : ''}`} id={id} ref={root} lang={p.lang}
      onClick={(e) => e.stopPropagation()} onPointerDown={(e) => e.stopPropagation()}>
      {open && p.kind !== 'inline' ? <i className="lgp-veil" aria-hidden="true" onClick={() => setOpen(false)} /> : null}
      <button type="button" className="lgp-btn" id={`${id}Btn`} aria-haspopup="true" aria-expanded={open} aria-label={`${A11Y[p.lang] || A11Y.en}: ${langOwnName(p.lang)}`}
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
