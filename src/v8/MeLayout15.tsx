import { tx } from './tx';
/**
 * 15 Dec Me "less clutter" (founder: "one tap collapsible button so the me tab is less cluttered and looks premium"; he picked V2).
 * One quiet row of icons: Wallet · Today · Year · Saved · More; one panel opens under the row (200 ms, reduced motion respected).
 * Black, blue, pink only. No boxes, no borders, no glow.
 */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import './meLayout15.css';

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
export const meLayTx = (lang: string) => TX[lang] || tx(TX.en);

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

/** One quiet row of labelled icons; one panel open at a time, directly under the row. A section with onTap (Saved) opens its page. */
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
