/**
 * 20 Nov (founder: "one language at a time"): Ask BKK texts written by members show in the reader's app language.
 * The Edge Function kr8-ask-translate translates each text ONCE (cheap Gemini flash-lite, kept in kr8_ask_tr); this file asks for
 * the texts on screen in one batch and keeps the answers for the session. The original shows until a translation is ready, so
 * nothing ever waits on it. Under a translated text: "Translated · See original" (TH: "แปลแล้ว · ดูต้นฉบับ").
 */
import { useEffect, useState } from 'react';
import { hasThai, mostlyEnglish } from './askThai';

/** q / qd / a = Ask BKK texts; b (0183) = a member's bio, o (m240) = a member's own profile question (id = the member's user_id) */
export type TrKind = 'q' | 'qd' | 'a' | 'b' | 'o' | 'r' | 'c' | 's';   // m323: s = a Soi Thread post   // 29 Nov: r = Reel / photo caption (post id), c = Reel comment
type Entry = { text: string | null; done: boolean };
const cache = new Map<string, Entry>();
const subs = new Set<() => void>();
const retries = new Map<string, number>();
let queue: { kind: TrKind; id: string; target: AskTarget; src?: string }[] = [];
/** 5 Dec (iPhone QA #8 / #14): translations are kept on this phone (keyed by the text itself, so an edited text asks again), so the
 *  next open shows them at once instead of grey bars while the translation is asked for again. At most 600, newest kept. */
const PKEY = 'kr8_ask_tr_v1';
let persisted: Record<string, string> | null = null;
const hash = (t: string) => { let h = 5381; for (let i = 0; i < t.length; i++) h = ((h * 33) ^ t.charCodeAt(i)) >>> 0; return h.toString(36); };
const pk = (k: string, text: string) => `${k}:${hash(text)}`;
function store(): Record<string, string> {
  if (persisted) return persisted;
  try { const j = JSON.parse(localStorage.getItem(PKEY) || '{}'); persisted = j && typeof j === 'object' ? j : {}; } catch { persisted = {}; }
  return persisted as Record<string, string>;
}
let saveT: ReturnType<typeof setTimeout> | null = null;
function remember(key: string, text: string) {
  const m = store(); delete m[key]; m[key] = text;
  const ks = Object.keys(m); if (ks.length > 600) for (const x of ks.slice(0, ks.length - 600)) delete m[x];
  if (!saveT) saveT = setTimeout(() => { saveT = null; try { localStorage.setItem(PKEY, JSON.stringify(store())); } catch { /* full / private mode */ } }, 400);
}
let timer: ReturnType<typeof setTimeout> | null = null;

/** the app language for Ask BKK: Thai mode reads Thai; every other language reads English */
let appLang: string | null = null;
/** 5 Dec (iPhone QA #8): the app tells this file its language while it draws, so a language switch is never read late from storage */
export function setAskLang(l: string): void { appLang = l; }
/** 22 Dec (6 languages): members' texts can also come in zh / hi / ja / ko once the server side is live (kr8-ask-translate
 *  accepting those targets + _m/m469_ask_tr_more_langs.sql). Until then ASK_TR_MORE stays false and those readers get English,
 *  as before. localStorage 'kr8_asktr_more' = '1' turns it on for one phone (testing after the server side is live). */
export const ASK_TR_MORE = false;
const MORE = ['zh', 'hi', 'ja', 'ko'];
let moreOff = false;   // the server said no to a new language this session: back to English, quietly
const moreOn = () => { if (moreOff) return false; if (ASK_TR_MORE) return true; try { return localStorage.getItem('kr8_asktr_more') === '1'; } catch { return false; } };
export type AskTarget = 'en' | 'th' | 'zh' | 'hi' | 'ja' | 'ko';
export function askTarget(): AskTarget {
  let l = appLang;
  if (!l) { try { l = localStorage.getItem('kr8_lang') || 'en'; } catch { l = 'en'; } }
  if (l === 'th') return 'th';
  return MORE.includes(l) && moreOn() ? (l as AskTarget) : 'en';
}
/** already in the reader's language? (an English answer may quote one Thai word, so count letters) */
const SCRIPT: Record<string, RegExp> = { zh: /[\u4e00-\u9fff]/g, ja: /[\u3040-\u30ff]/g, ko: /[\uac00-\ud7af]/g, hi: /[\u0900-\u097f]/g };
export function inTarget(text: string, target: AskTarget): boolean {
  if (!text.trim()) return true;
  if (target === 'en') return !hasThai(text) || mostlyEnglish(text);
  if (target === 'th') return hasThai(text) && !mostlyEnglish(text);
  // zh / hi / ja / ko: mostly in that script (Japanese often has kanji too, so kana is enough for ja)
  const n = (text.match(SCRIPT[target]) || []).length; const letters = (text.match(/[\p{L}]/gu) || []).length || 1;
  if (target === 'zh' && (text.match(SCRIPT.ja) || []).length) return false;
  return n / letters >= (target === 'ja' ? 0.15 : 0.5);
}
const key = (kind: TrKind, id: string, target: string) => `${kind}:${id}:${target}`;

async function flush() {
  timer = null;
  const batch = queue.splice(0, 40);
  if (!batch.length) return;
  const target = batch[0].target;
  const mine = batch.filter((b) => b.target === target);
  const items = mine.map(({ kind, id }) => ({ kind, id }));
  queue.unshift(...batch.filter((b) => b.target !== target));
  try {
    const { v5Client } = await import('./v5Live');
    const c = await v5Client();
    const { data, error } = await c.functions.invoke('kr8-ask-translate', { body: { items, target } });
    if (error && target !== 'en' && target !== 'th') {   // the server does not take this language yet: English this session
      moreOff = true;
      for (const it of items) cache.delete(key(it.kind, it.id, target));
      subs.forEach((f) => f());
      if (queue.length && !timer) timer = setTimeout(() => void flush(), 30);
      return;
    }
    const got = ((data as { items?: { kind: TrKind; id: string; status: string; text?: string }[] } | null)?.items) || [];
    for (const it of items) {
      const r = got.find((g) => g.kind === it.kind && g.id === it.id);
      // "later" (cap reached / provider busy) is asked again next time the text is shown; anything else is final for this session
      // (the provider can be busy for a moment: one quiet retry 4 s later while the text is on screen)
      if (r?.status === 'later') {
        const k = key(it.kind, it.id, target);
        const n = (retries.get(k) || 0) + 1; retries.set(k, n);
        const src = mine.find((b) => b.kind === it.kind && b.id === it.id)?.src;
        if (n <= 2) setTimeout(() => { queue.push({ ...it, target, src }); if (!timer) timer = setTimeout(() => void flush(), 30); }, 4000);
        else cache.delete(k);
        continue;
      }
      cache.set(key(it.kind, it.id, target), { text: r?.status === 'ok' && r.text ? r.text : null, done: true });
      const src = mine.find((b) => b.kind === it.kind && b.id === it.id)?.src;
      if (r?.status === 'ok' && r.text && src) remember(pk(key(it.kind, it.id, target), src), r.text);
    }
  } catch {
    for (const it of items) cache.delete(key(it.kind, it.id, target));   // offline / signed out: the original stays
  }
  subs.forEach((f) => f());
  if (queue.length) timer = setTimeout(() => void flush(), 30);
}

/** the translation of one text, or null (not needed / not ready / not possible) */
export function useAskTr(kind: TrKind, id: string, text: string, skip = false): string | null {
  return useAskTrState(kind, id, text, skip).tr;
}
/** 30 Nov (live audit): the original must not flash in the wrong language while the translation is on its way.
 *  pending = asked, not answered yet, for at most PENDING_MAX ms (then the original shows, as before). */
const PENDING_MAX = 4000;   // 5 Dec (Android QA #10): grey bars at most 4 s, then the original (a kept translation shows at once)
const since = new Map<string, number>();
export function useAskTrState(kind: TrKind, id: string, text: string, skip = false): { tr: string | null; pending: boolean } {
  const target = askTarget();
  const k = key(kind, id, target);
  const [, tick] = useState(0);
  const need = !skip && !!id && !!text && !inTarget(text, target);
  if (need && !cache.has(k)) { const hit = store()[pk(k, text)]; if (hit) cache.set(k, { text: hit, done: true }); }   // kept on this phone
  useEffect(() => {
    if (!need) return undefined;
    const f = () => tick((n) => n + 1);
    subs.add(f);
    if (!cache.has(k)) {
      cache.set(k, { text: null, done: false });
      queue.push({ kind, id, target, src: text });
      if (!timer) timer = setTimeout(() => void flush(), 30);
    }
    return () => { subs.delete(f); };
  }, [need, k, kind, id, target]);
  const e = need ? cache.get(k) : undefined;
  if (need && !since.has(k)) since.set(k, Date.now());
  const waited = Date.now() - (since.get(k) || Date.now());
  useEffect(() => {   // re-render once the wait is over, so the original shows if the translation never comes
    if (!need || (e && e.done)) return undefined;
    const t = window.setTimeout(() => tick((n) => n + 1), Math.max(50, PENDING_MAX - waited + 20));
    return () => window.clearTimeout(t);
  }, [need, k, e?.done]);   // eslint-disable-line react-hooks/exhaustive-deps
  return { tr: need ? e?.text ?? null : null, pending: need && !(e && e.done) && waited < PENDING_MAX };
}

/**
 * A member-written text in the reader's language. `toggle` adds the tiny "Translated · See original" switch (not inside the
 * feed cards, which are one big button: there no label at all, 21 Nov).
 */
export function AskText(props: { L: (en: string) => string; kind: TrKind; id: string; text: string; skip?: boolean; toggle?: boolean; iconToggle?: boolean;
  as?: 'div' | 'h1' | 'p'; className?: string; wrap?: (s: string) => string }) {
  const { L, text } = props;
  const { tr, pending } = useAskTrState(props.kind, props.id, text, props.skip);
  const [orig, setOrig] = useState(false);
  const Tag = props.as || 'div';
  if (pending) {   // a quiet skeleton in place of the other-language original (live audit, 30 Nov)
    const lines = Math.max(1, Math.min(3, Math.ceil(text.length / 42)));
    return <Tag className={`${props.className || ''} at-skel`} aria-busy="true" data-skel={lines}>{Array.from({ length: lines }, (_, i) => <i key={i} style={{ display: 'block', height: '0.85em', margin: '0.32em 0', borderRadius: 6, background: 'rgba(255,255,255,.12)', width: i === lines - 1 && lines > 1 ? '62%' : '100%' }} />)}</Tag>;
  }
  const shown = tr && !orig ? tr : text;
  return (
    <>
      <Tag className={props.className} lang={tr && !orig ? askTarget() : undefined}>{props.wrap ? props.wrap(shown) : shown}</Tag>
      {tr ? (
        props.toggle && props.iconToggle ? (
          // 8 Dec (Soi polish): a small translate icon instead of a text line; same switch, same state, label kept for screen readers
          <button type="button" className={`at-tr at-ic${orig ? ' on' : ''}`} data-tr={orig ? 'orig' : 'tr'} aria-pressed={orig} onClick={() => setOrig((o) => !o)}
            aria-label={orig ? L('See translation') : `${L('Translated')} · ${L('See original')}`} title={orig ? L('See translation') : `${L('Translated')} · ${L('See original')}`}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h9M8.5 4v2M6 6c.4 3 2.6 5.2 5.5 6.2M11 6c-.5 3-3 5.6-6.5 6.8M13.5 20l3.5-9 3.5 9M14.7 17h4.6" /></svg>
          </button>
        ) : props.toggle ? (
          <button type="button" className="at-tr" data-tr={orig ? 'orig' : 'tr'} onClick={() => setOrig((o) => !o)}>
            {orig ? L('See translation') : `${L('Translated')} · ${L('See original')}`}
          </button>
        ) : null   /* 21 Nov (founder): no "Translated" label in the feed cards; the opened thread keeps its subtle switch */
      ) : null}
    </>
  );
}
