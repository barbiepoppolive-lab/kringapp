import { tx } from './tx';
/**
 * Bottom tab bar (Feed · People · Treasure · Me). Treasure keeps the id 'deals' in code, routes and storage.
 * Inactive: grey rounded line icons. Active: the icon fills with the Kring pink→violet gradient,
 * white inner glyph, soft glow pill, white label.
 * Each active icon carries its own gradient <defs> and uses it through SVG attributes (not CSS url()),
 * so the gradient renders the same in Chrome, Safari/WebKit and Firefox, also from a bundled stylesheet.
 */
import React from 'react';

export type DockTab = 'feed' | 'people' | 'deals' | 'me';
export const DOCK_TABS: DockTab[] = ['feed', 'people', 'deals', 'me'];

const PINK = '#FF4FA3';
const VIOLET = '#7A5CFF';
const RING_BLUE = '#7B8BFF';   // the Kring app icon's rings (public/kring-icon.svg)
const RING_PINK = '#FF4FA3';
const GOLD = '#F2C66D';

export const DockIcon: React.FC<{ id: DockTab; on: boolean }> = ({ id, on }) => {
  const gid = `kdg-${id}`;
  const body = on ? `url(#${gid})` : 'none';
  const line = on ? `url(#${gid})` : 'currentColor';
  const ink = on ? '#fff' : 'currentColor';
  return (
    <svg viewBox="0 0 24 24" className="dk-ic" aria-hidden="true" focusable="false">
      {on && (
        <defs>
          <linearGradient id={gid} gradientUnits="userSpaceOnUse" x1="3" y1="3" x2="21" y2="21">
            <stop offset="0" stopColor={PINK} />
            <stop offset="1" stopColor={VIOLET} />
          </linearGradient>
        </defs>
      )}
      {id === 'feed' && (
        <>
          <rect x="3.75" y="3.25" width="16.5" height="17.5" rx="5.25" fill={body} stroke={line} />
          <path d="M10.1 8.75v6.5c0 .62.68.99 1.2.66l4.9-3.25a.8.8 0 0 0 0-1.32l-4.9-3.25c-.52-.33-1.2.04-1.2.66Z" fill={on ? ink : 'none'} stroke={on ? 'none' : ink} />
        </>
      )}
      {id === 'people' && (
        <>
          <path d="M15.4 4.6a3.4 3.4 0 0 1 0 6.6M17.9 14.2c1.9.6 3.1 2.2 3.4 4.4.1.6-.3 1.1-.9 1.1h-1.2" fill="none" stroke={line} />
          <circle cx="9.25" cy="8.1" r="3.6" fill={body} stroke={line} />
          <path d="M2.85 18.9c.6-3.2 3.2-5.3 6.4-5.3s5.8 2.1 6.4 5.3c.1.5-.3.95-.85.95H3.7c-.55 0-.95-.45-.85-.95Z" fill={body} stroke={line} />
        </>
      )}
      {id === 'deals' && (
        <>
          {/* 4 Dec: Treasure = the Kring rings (blue + pink, interlocked) with a small gold sparkle on the pink ring's shoulder.
              Not the plain rings of Rings (points) and never a 💍. Inactive: grey line rings like the other icons.
              Active: the real Kring colours. The pink arc at the bottom crossing passes over the blue ring (a thin cut in the
              tab-bar colour behind it), so the two rings read as linked. */}
          <circle className="tr-pink" cx="15.1" cy="13.6" r="6" fill="none" stroke={on ? RING_PINK : 'currentColor'} />
          <circle className="tr-blue" cx="8.9" cy="13.6" r="6" fill="none" stroke={on ? RING_BLUE : 'currentColor'} />
          <path className="tr-cut" d="M9.85 7.68A6 6 0 0 1 13.7 10" fill="none" stroke={on ? '#2B2342' : '#0E0F19'} strokeWidth="3.4" strokeLinecap="butt" />
          <path className="tr-blue" d="M9.85 7.68A6 6 0 0 1 13.7 10" fill="none" stroke={on ? RING_BLUE : 'currentColor'} />
          <path className="tr-cut" d="M14.15 19.52A6 6 0 0 1 10.3 17.2" fill="none" stroke={on ? '#2B2342' : '#0E0F19'} strokeWidth="3.4" strokeLinecap="butt" />
          <path className="tr-pink" d="M14.15 19.52A6 6 0 0 1 10.3 17.2" fill="none" stroke={on ? RING_PINK : 'currentColor'} />
          <path className="tr-spark" d="M19.9 1.8c.24 1.76.84 2.36 2.6 2.6-1.76.24-2.36.84-2.6 2.6-.24-1.76-.84-2.36-2.6-2.6 1.76-.24 2.36-.84 2.6-2.6Z"
            fill={on ? GOLD : 'currentColor'} stroke={on ? GOLD : 'currentColor'} strokeWidth="0.8" strokeLinejoin="round" />
        </>
      )}
      {id === 'me' && (
        <>
          <circle cx="12" cy="12" r="9.25" fill={body} stroke={line} />
          <circle cx="12" cy="9.9" r="3.15" fill="none" stroke={ink} />
          <path d="M6.6 18.25c1.25-2.05 3.15-3.2 5.4-3.2s4.15 1.15 5.4 3.2" fill="none" stroke={ink} />
        </>
      )}
    </svg>
  );
};

/** 8 Dec waves: badges = a number (Feed: unread chats) or true (a plain dot) per tab */
export const KDock: React.FC<{ tab: string; labels: Record<DockTab, string>; onTap: (t: DockTab) => void; badges?: Partial<Record<DockTab, number | boolean>> }> = ({ tab, labels, onTap, badges }) => (
  <nav className="dock" aria-label={tx("Primary navigation")}>
    {DOCK_TABS.map((id) => {
      const on = tab === id;
      return (
        <button key={id} type="button" className={on ? 'active' : ''} data-tab={id} aria-current={on ? 'page' : undefined} onClick={() => onTap(id)}>
          <span className="dk-pill"><DockIcon id={id} on={on} />{badges && badges[id] ? <i className={`wv-dk-n${typeof badges[id] === 'number' ? '' : ' dot'}`} aria-hidden="true">{typeof badges[id] === 'number' ? ((badges[id] as number) > 9 ? '9+' : String(badges[id])) : ''}</i> : null}</span>
          <span className="dk-lb">{labels[id]}</span>
        </button>
      );
    })}
  </nav>
);
