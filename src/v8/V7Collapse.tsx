/**
 * 8 Dec board v4: one-tap collapsible rows (one line, 48 px, rotating chevron, smooth height). Open/closed is remembered per row in
 * localStorage (every access wrapped: private windows and blocked storage fall back to the default). aria-expanded on a real button.
 */
import React, { useState } from 'react';

const KEY = (id: string) => `kr_rv7_col_${id}`;
/** the stored choice wins; no (readable) choice = the row's default */
export function readOpen(id: string, def: boolean): boolean {
  try { const v = window.localStorage.getItem(KEY(id)); return v === '1' ? true : v === '0' ? false : def; } catch { return def; }
}
function saveOpen(id: string, v: boolean) { try { window.localStorage.setItem(KEY(id), v ? '1' : '0'); } catch { /* */ } }

/** defaults, one place (tested): friends open until the member has the minimum; everyone else and How to get Rings start collapsed */
export const friendsOpenDefault = (activeFriends: number, minFriends: number) => activeFriends < minFriends;
export const restOpenDefault = false;
export const howOpenDefault = false;

const Chev = () => <svg className="cv7-chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg>;

export function Collapse(props: { id: string; label: React.ReactNode; meta?: React.ReactNode; defaultOpen: boolean; children: React.ReactNode; cls?: string }) {
  const [open, setOpen] = useState(() => readOpen(props.id, props.defaultOpen));
  const toggle = () => setOpen((o) => { saveOpen(props.id, !o); return !o; });
  const bid = `cv7-b-${props.id.replace(/[^a-z0-9]/gi, '')}`;
  return (
    <div className={`cv7${open ? ' open' : ''}${props.cls ? ` ${props.cls}` : ''}`} data-cv={props.id}>
      <button type="button" className="cv7-h" aria-expanded={open} aria-controls={bid} onClick={toggle}>
        <span className="cv7-l">{props.label}</span>
        {props.meta ? <span className="cv7-m">{props.meta}</span> : null}
        <Chev />
      </button>
      <div className="cv7-body" id={bid} role="region" aria-hidden={!open}><div className="cv7-in">{props.children}</div></div>
    </div>
  );
}
