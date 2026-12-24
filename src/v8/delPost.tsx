/**
 * 29 Nov 2026 (member Otop, founder "Fix it chop chop"): a member can delete their own Reel or daily photo.
 * Two ways in: the ⋯ / long-press on an own tile (Me grid, own profile) and the ⋯ in the full-screen viewer (own posts only).
 * The confirm is inside the page (never window.confirm). One language at a time: Thai mode Thai only, every other mode English.
 * Server: kr8_delete_my_post (m258) = soft delete. Hidden everywhere, the row and the file stay, earned Rings stay.
 */
import { useBackLayer } from './backStack';
import { tx as tx8 } from './tx';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { v5Client } from './v5Live';
import './delPost.css';

export const DEL_OPEN = 'kr8:del-post';
/** fired after a successful delete, detail = { id, kind } */
export const DEL_DONE = 'kr8:post-deleted';
export type DelKind = 'reel' | 'photo';
export interface DelReq { id: string; kind: DelKind; step: 'menu' | 'confirm' }

const TX = {
  th: { more: 'ตัวเลือกเพิ่มเติม', del: 'ลบโพสต์', cancel: 'ยกเลิก', q: 'ลบโพสต์นี้ไหม?', sub: 'ลบแล้วกู้คืนไม่ได้', yes: 'ลบโพสต์', keep: 'เก็บไว้', done: 'ลบโพสต์แล้ว', fail: 'ลบไม่สำเร็จ ลองอีกครั้งนะ' },
  en: { more: 'More', del: 'Delete post', cancel: 'Cancel', q: 'Delete this post?', sub: 'This can’t be undone.', yes: 'Delete post', keep: 'Keep it', done: 'Post deleted', fail: 'Couldn’t delete. Try again.' },
};
export const delTx = (lang: string) => (lang === 'th' ? TX.th : tx8(TX.en));

/** 24 Dec (m478): delete my own Thread post / question ('post') or Ask BKK answer or reply ('answer'). Soft delete. */
export const delWordsTx = (lang: string) => (lang === 'th'
  ? { del: 'ลบ', q: 'ลบเลยไหม กู้คืนไม่ได้นะ', cancel: 'ยกเลิก', done: 'ลบโพสต์แล้ว', fail: 'ตอนนี้ยังลบไม่ได้ ลองใหม่อีกครั้งนะ' }
  : { del: tx8('Delete'), q: tx8('Delete this? You can’t undo it.'), cancel: tx8('Cancel'), done: tx8('Post deleted'), fail: tx8('Couldn’t delete. Try again.') });
export async function deleteMyWords(kind: 'post' | 'answer', id: string): Promise<void> {
  const c = await v5Client();
  const res = await c.rpc('kr8_delete_my_words', { p_kind: kind, p_id: id });
  if (res.error) throw res.error;
}

export function openDelPost(r: DelReq) { try { window.dispatchEvent(new CustomEvent<DelReq>(DEL_OPEN, { detail: r })); } catch { /* old browser */ } }

export async function deleteMyPost(id: string): Promise<{ id: string; kind: DelKind; deleted: boolean }> {
  const c = await v5Client();
  const res = await c.rpc('kr8_delete_my_post', { p_post: id });
  if (res.error) throw res.error;
  return res.data as { id: string; kind: DelKind; deleted: boolean };
}

/** Long-press (about half a second) on a tile = its ⋯ menu. Returns pointer handlers + "was that a long-press" for the click. */
export function useLongPress(cb: (() => void) | undefined, ms = 520) {
  const t = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fired = useRef(0);
  const start = useRef<{ x: number; y: number } | null>(null);
  const stop = () => { if (t.current) { clearTimeout(t.current); t.current = null; } start.current = null; };
  useEffect(() => stop, []);
  const fire = () => { if (Date.now() - fired.current < 900) return; fired.current = Date.now(); cb?.(); };
  if (!cb) return { handlers: {}, swallow: () => false };
  return {
    handlers: {
      onPointerDown: (e: React.PointerEvent) => { stop(); start.current = { x: e.clientX, y: e.clientY }; t.current = setTimeout(() => { t.current = null; fire(); }, ms); },
      onPointerMove: (e: React.PointerEvent) => { const s = start.current; if (s && Math.hypot(e.clientX - s.x, e.clientY - s.y) > 10) stop(); },
      onPointerUp: stop, onPointerLeave: stop, onPointerCancel: stop,
      onContextMenu: (e: React.MouseEvent) => { e.preventDefault(); stop(); fire(); },
    },
    /** true right after a long-press: the click that follows must not open the post */
    swallow: () => Date.now() - fired.current < 900,
  };
}

/** The ⋯ dot on an own tile. A span (the tile itself is a button). */
export function TileMore(props: { lang: string; id: string; onMore: () => void }) {
  const tx = delTx(props.lang);
  return (
    <span role="button" tabIndex={0} className="kdel-dot" data-del-more={props.id} aria-label={tx.more}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => { e.stopPropagation(); e.preventDefault(); props.onMore(); }}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); props.onMore(); } }}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="1.9" /><circle cx="12" cy="12" r="1.9" /><circle cx="19" cy="12" r="1.9" /></svg>
    </span>
  );
}

const IcTrash = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4.8h6V7M6.5 7l1 12.2h9L17.5 7M10 10.5v5.5M14 10.5v5.5" /></svg>;

/** Mounted once in the app. Shows the small menu (Delete post · Cancel) or straight the confirm, then deletes. */
export function DeletePostHost(props: { lang: string; toast: (m: string) => void; onDeleted?: (id: string, kind: DelKind) => void }) {
  const [r, setR] = useState<DelReq | null>(null);
  const [busy, setBusy] = useState(false);
  useBackLayer(!!r, () => { if (!busy) setR(null); });
  useEffect(() => {
    const on = (e: Event) => { const d = (e as CustomEvent<DelReq>).detail; if (d && d.id) setR(d); };
    window.addEventListener(DEL_OPEN, on);
    return () => window.removeEventListener(DEL_OPEN, on);
  }, []);
  useEffect(() => {
    if (!r) return undefined;
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape' && !busy) setR(null); };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [r, busy]);
  if (!r) return null;
  const tx = delTx(props.lang);
  const close = () => { if (!busy) setR(null); };
  const go = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await deleteMyPost(r.id);
      const done = r;
      setR(null);
      props.onDeleted?.(done.id, done.kind);
      try { window.dispatchEvent(new CustomEvent(DEL_DONE, { detail: { id: done.id, kind: done.kind } })); } catch { /* old browser */ }
      props.toast(tx.done);
    } catch { props.toast(tx.fail); } finally { setBusy(false); }
  };
  const host = (typeof document !== 'undefined' && document.querySelector('.v8-app-root')) || null;
  const el = (
    <div className={`kdel-wrap${r.step === 'confirm' ? ' mid' : ''}`} role="dialog" aria-modal="true" aria-label={r.step === 'menu' ? tx.more : tx.q} onClick={(e) => e.stopPropagation()}>
      <div className="kdel-dim" onClick={close} />
      {r.step === 'menu' ? (
        <div className="kdel-sheet" id="kdelMenu">
          <button type="button" className="kdel-row bad" id="kdelMenuDelete" onClick={() => setR({ ...r, step: 'confirm' })}><IcTrash />{tx.del}</button>
          <button type="button" className="kdel-row" id="kdelMenuCancel" onClick={close}>{tx.cancel}</button>
        </div>
      ) : (
        <div className="kdel-card" id="kdelConfirm">
          <span className="kdel-ic" aria-hidden="true"><IcTrash /></span>
          <b className="kdel-q">{tx.q}</b>
          <span className="kdel-sub">{tx.sub}</span>
          <button type="button" className="kdel-yes" id="kdelYes" disabled={busy} onClick={() => void go()}>{tx.yes}</button>
          <button type="button" className="kdel-keep" id="kdelKeep" disabled={busy} onClick={close}>{tx.keep}</button>
        </div>
      )}
    </div>
  );
  return host ? createPortal(el, host) : el;
}
