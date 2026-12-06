/**
 * Revamp 7 Dec: the round 50 px icon rail (SPEC §1). Active = gradient circle with a white icon, new = pink dot, done = blue ✓.
 * One section open at a time. On tap only: the old section shrinks into its icon, the new one grows from its icon (~300 ms,
 * transform/opacity only, Web Animations); none under prefers-reduced-motion. Remembers the last open section per member.
 */
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { railGet, railSet } from './revamp7';

export interface RailItem { id: string; label: string; icon: React.ReactNode; dot?: boolean; done?: boolean }

const calm = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return true; } };

export function useRail(key: string, uid: string | null | undefined, ids: string[], d: string): [string, (s: string) => void] {
  const [cur, setCur] = useState(() => railGet(key, uid, ids, d));
  useEffect(() => { if (!ids.includes(cur)) setCur(ids.includes(d) ? d : ids[0]); }, [ids.join(','), cur, d]);   // eslint-disable-line react-hooks/exhaustive-deps
  return [ids.includes(cur) ? cur : (ids.includes(d) ? d : ids[0]), (s: string) => { setCur(s); railSet(key, uid, s); }];
}

export const IconRail: React.FC<{ items: RailItem[]; cur: string; onPick: (id: string) => void; cls?: string; id?: string }> = ({ items, cur, onPick, cls = '', id }) => (
  <div className={`rv7-rail${cls ? ` ${cls}-rail` : ""}`} role="tablist" id={id}>
    {items.map((it) => (
      <button key={it.id} type="button" role="tab" aria-selected={it.id === cur} className={`rv7-ic${it.id === cur ? ' on' : ''} ${cls ? cls + '-ic' : ''}`} data-s={it.id} onClick={() => onPick(it.id)}>
        <i>{it.icon}{it.dot && it.id !== cur ? <span className="rv7-dot" /> : null}{it.done ? <span className="rv7-ok">✓</span> : null}</i>
        <span className="rv7-lb">{it.label}</span>
      </button>
    ))}
  </div>
);

/** The stage: renders the open section; on a change (after a tap) animates old → icon, icon → new. */
export const RailStage: React.FC<{ cur: string; render: (id: string) => React.ReactNode; railId?: string; cls?: string; scrollKey?: string }> = ({ cur, render, railId, cls = '' }) => {
  const [prev, setPrev] = useState<string | null>(null);
  const last = useRef(cur);
  const stage = useRef<HTMLDivElement>(null);
  const tapped = useRef(false);
  useEffect(() => {
    const f = () => { tapped.current = true; };
    const r = railId ? document.getElementById(railId) : null;
    r?.addEventListener('pointerdown', f); r?.addEventListener('click', f);
    return () => { r?.removeEventListener('pointerdown', f); r?.removeEventListener('click', f); };
  }, [railId]);
  useLayoutEffect(() => {
    if (last.current === cur) return;
    const from = last.current; last.current = cur;
    if (!tapped.current || calm() || !stage.current || typeof stage.current.animate !== 'function') { tapped.current = false; return; }
    tapped.current = false;
    setPrev(from);
  }, [cur]);
  useLayoutEffect(() => {
    const st = stage.current; if (!st) return;
    const origin = (sid: string) => {
      const ic = railId ? document.querySelector(`#${railId} [data-s="${sid}"]`) : null;
      if (!ic) return '50% -40px';
      const a = ic.getBoundingClientRect(), b = st.getBoundingClientRect();
      return `${a.left + a.width / 2 - b.left}px -40px`;
    };
    const nx = st.querySelector<HTMLElement>(`[data-sec="${cur}"]`);
    if (nx && prev) {
      nx.style.transformOrigin = origin(cur);
      nx.animate([{ opacity: 0, transform: 'scale(.35)' }, { opacity: 1, transform: 'scale(1)' }], { duration: 320, easing: 'cubic-bezier(.2,.8,.2,1)' });
      const od = st.querySelector<HTMLElement>(`[data-sec="${prev}"]`);
      if (od) {
        od.style.transformOrigin = origin(prev);
        const a = od.animate([{ opacity: 1, transform: 'scale(1)' }, { opacity: 0, transform: 'scale(.35)' }], { duration: 240, easing: 'ease-in', fill: 'forwards' });
        a.onfinish = () => setPrev(null);
      } else setPrev(null);
    }
  }, [prev, cur, railId]);
  return (
    <div className={`rv7-stage ${cls}`} ref={stage}>
      {prev && prev !== cur ? <section className="rv7-sec leaving" data-sec={prev} aria-hidden="true">{render(prev)}</section> : null}
      <section key={cur} className="rv7-sec" data-sec={cur}>{render(cur)}</section>
    </div>
  );
};

// line icons (24 px, stroke) used by the rails
const S = (d: React.ReactNode) => <svg viewBox="0 0 24 24" aria-hidden="true">{d}</svg>;
export const RI = {
  luck: S(<><rect x="6" y="3" width="12" height="18" rx="2.5" /><path d="M12 9.5l1.2 2.3 2.5.4-1.8 1.7.4 2.5-2.3-1.2-2.3 1.2.4-2.5-1.8-1.7 2.5-.4z" /></>),
  thread: S(<path d="M4 5h16v11H9l-5 4z" />),
  qs: S(<><circle cx="12" cy="12" r="9" /><path d="M9.6 9.3a2.5 2.5 0 1 1 3.4 2.3c-.7.3-1 .8-1 1.5v.6M12 17h.01" /></>),
  today: S(<><circle cx="12" cy="12" r="8.5" /><path d="M12 7v5l3 2" /></>),
  week: S(<><path d="M7 4h10v4a5 5 0 0 1-10 0z" /><path d="M7 6H4.5a2.5 2.5 0 0 0 2.6 3M17 6h2.5a2.5 2.5 0 0 1-2.6 3M12 13v4M8.5 20h7" /></>),
  how: S(<><path d="M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.5 6.7 19.4l1.2-6L3.4 9.3l6-.7z" /></>),
  fair: S(<><path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6z" /><path d="M9 12l2 2 4-4" /></>),
  heart: S(<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" />),
  share: S(<path d="M12 4v11M7 9l5-5 5 5M5 14v5h14v-5" />),
  rep: S(<path d="M4 5h16v11H9l-5 4z" />),
  up: S(<path d="M6 14l6-6 6 6" />),
  more: <svg viewBox="0 0 24 24" aria-hidden="true" style={{ strokeWidth: 2.6, strokeLinecap: 'round' }}><path d="M5 12h.01M12 12h.01M19 12h.01" /></svg>,
  cam: S(<><path d="M4 8h3l2-2.5h6L17 8h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></>),
};

/** round 4 (founder): Rings rewards show as the small Kring rings mark + the number, never the word */
export const RingsMark = () => (
  <svg className="rg7-ic" viewBox="0 0 40 26" aria-hidden="true"><circle cx="14" cy="13" r="9" fill="none" stroke="#8f8eff" strokeWidth="4" /><circle cx="26" cy="13" r="9" fill="none" stroke="#ff7ac0" strokeWidth="4" /></svg>
);
export const RingsN = ({ n, plus = true }: { n: number | string; plus?: boolean }) => <span className="rg7"><RingsMark />{plus && typeof n === 'number' ? `+${n}` : n}</span>;
/** "+3 · +10" → [mark]+3 · [mark]+10 (every +N in the text gets the mark) */
export function ringsNode(text: string): React.ReactNode {
  const parts = String(text).split(/(\+\d+)/);
  return parts.length === 1 ? text : parts.map((x, i) => (/^\+\d+$/.test(x) ? <span key={i} className="rg7"><RingsMark />{x}</span> : x));
}
