/**
 * 15 Dec Me "less clutter" proposal (founder: "one tap collapsible button so the me tab is less cluttered and looks premium").
 * PREVIEW ONLY: nothing changes for members until he picks. The switch is set by the dev harness (setMeLayoutForTest); default = today's Me.
 *   v1 "Three drawers": Wallet / Today / More as one-tap rows with a one-line summary; open/closed remembered per member on this phone.
 *   v2 "One quiet row of icons": Wallet · Today · Year · Saved · More; one panel opens under the row (200 ms, reduced motion respected).
 * Black, blue, pink only. No boxes, no borders, no glow.
 */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import './meLayout15.css';

export type MeLayout = 'v1' | 'v2';
let layTest: MeLayout | null = null;
export const setMeLayoutForTest = (v: MeLayout | null) => { layTest = v; };
export const meLayoutPreview = (): MeLayout | null => layTest;

export type SecKey = 'wallet' | 'today' | 'year' | 'saved' | 'more';
export interface MeSection { key: SecKey; label: string; summary?: ReactNode; icon: ReactNode; body?: ReactNode; onTap?: () => void; dot?: boolean }

const TX: Record<string, { wallet: string; today: string; year: string; moreS: string }> = {
  en: { wallet: 'Wallet', today: 'Today', year: 'Year', moreS: 'Profile, code, activity' },
  th: { wallet: 'กระเป๋า', today: 'วันนี้', year: 'ปีนี้', moreS: 'โปรไฟล์ โค้ด กิจกรรม' },
  zh: { wallet: '钱包', today: '今天', year: '年度', moreS: '资料、我的码、动态' },
  hi: { wallet: 'वॉलेट', today: 'आज', year: 'साल', moreS: 'प्रोफ़ाइल, कोड, गतिविधि' },
  ja: { wallet: 'ウォレット', today: '今日', year: '今年', moreS: 'プロフィール・コード・アクティビティ' },
  ko: { wallet: '지갑', today: '오늘', year: '올해', moreS: '프로필, 코드, 활동' },
};
export const meLayTx = (lang: string) => TX[lang] || TX.en;

/** the height animator: 0fr → 1fr rows, closed content is inert (no focus, no taps) */
function Pan({ open, id, children }: { open: boolean; id: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { const el = ref.current as (HTMLDivElement & { inert?: boolean }) | null; if (el) el.inert = !open; }, [open]);
  return (
    <div className={`m15-pan${open ? ' open' : ''}`} id={id} ref={ref} aria-hidden={!open}>
      <div className="m15-pan-in">{children}</div>
    </div>
  );
}

const Chev = () => (<svg className="m15-chev" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>);

const K_OPEN = 'kr8_me15_open';
const rdOpen = (uid: string): Partial<Record<SecKey, boolean>> | null => { try { const s = localStorage.getItem(`${K_OPEN}:${uid}`); return s ? JSON.parse(s) : null; } catch { return null; } };
const wrOpen = (uid: string, v: Partial<Record<SecKey, boolean>>) => { try { localStorage.setItem(`${K_OPEN}:${uid}`, JSON.stringify(v)); } catch { /* private window */ } };

/** V1: three drawers. Closed by default, except Today while the Daily set is unfinished. The member's own choice wins after the first tap. */
export function MeDrawers({ uid, sections, todayOpen }: { uid: string; sections: MeSection[]; todayOpen: boolean }) {
  // null until the member taps: then Today follows the Daily set (it arrives after the first paint)
  const [mine, setMine] = useState<Partial<Record<SecKey, boolean>> | null>(() => rdOpen(uid));
  const open = mine || { today: todayOpen };
  const flip = (k: SecKey) => { const n = { ...open, [k]: !open[k] }; wrOpen(uid, n); setMine(n); };
  return (
    <div className="m15-drw" id="meDrawers">
      {sections.map((s) => (
        <div key={s.key} className={`m15-d${open[s.key] ? ' open' : ''}`}>
          <button type="button" className="m15-dh" id={`meDr_${s.key}`} aria-expanded={!!open[s.key]} aria-controls={`meDrP_${s.key}`} onClick={() => flip(s.key)}>
            <svg className="m15-ic" viewBox="0 0 24 24" aria-hidden="true">{s.icon}</svg>
            <b>{s.label}</b>
            {s.summary ? <span className="m15-sum">{s.summary}</span> : null}
            <Chev />
          </button>
          <Pan open={!!open[s.key]} id={`meDrP_${s.key}`}>{s.body}</Pan>
        </div>
      ))}
    </div>
  );
}

/** V2: one quiet row of labelled icons; one panel open at a time, directly under the row. A section with onTap (Saved) opens its page. */
export function MeIconRow({ sections }: { sections: MeSection[] }) {
  const [on, setOn] = useState<SecKey | null>(null);
  const cur = sections.find((s) => s.key === on && s.body);
  const [shown, setShown] = useState<MeSection | null>(null);
  useEffect(() => { if (cur) setShown(cur); }, [cur]);   // keep the last body while the panel closes
  return (
    <div className="m15-row" id="meIconRow">
      <div className="m15-icons" role="group">
        {sections.map((s) => (
          <button type="button" key={s.key} id={`meIc_${s.key}`} className={on === s.key ? 'on' : ''}
            aria-expanded={s.onTap ? undefined : on === s.key} aria-controls={s.onTap ? undefined : 'meIcPanel'}
            onClick={() => { if (s.onTap) { s.onTap(); return; } setOn((x) => (x === s.key ? null : s.key)); }}>
            <span className="m15-icw"><svg className="m15-ic" viewBox="0 0 24 24" aria-hidden="true">{s.icon}</svg>{s.dot ? <i className="m15-dot" aria-hidden="true" /> : null}</span>
            <span className="m15-lb">{s.label}</span>
          </button>
        ))}
      </div>
      <Pan open={!!cur} id="meIcPanel">{(cur || shown)?.body}</Pan>
    </div>
  );
}
