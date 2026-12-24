/**
 * 15 Dec 2026 (women-growth audit): "My Kring 2026", a year-end card a member can save or share.
 * Her own numbers only: Reels posted, Rings earned, friends invited (kr8_my_year, m432). No ranking against others,
 * no totals of all members. A slim row on Me (15 Dec - 15 Jan) opens the card; Save image = PNG (same canvas way as the
 * member pass in V5ShareCard), Share = the app's usual one-tap share with her invite code (?ref=) added by shareNow.
 * Hidden when the database has no kr8_my_year yet (m432 not applied), outside the window, or when all three numbers are 0.
 * One language at a time: Thai mode = Thai only, every other language = English only.
 */
import { useBackLayer } from './backStack';
import { tx as tx8 } from './tx';
import { useEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { RingMark } from './V5ShareCard';
import './yearRecap.css';

export interface MyYear { year: number; reels: number; rings: number; friends: number }

const TX = {
  th: { row: 'กริ๊ง! ปี {0} ของฉัน', title: 'กริ๊ง! ปี {0} ของฉัน', reels: 'รีลที่โพสต์', rings: 'ริงที่ได้', friends: 'เพื่อนที่ชวนมา', save: 'บันทึกรูป', share: 'แชร์', close: 'ปิด', shareText: 'ปี {0} ของฉันบนกริ๊ง! มาเจอเพื่อนใหม่ในกรุงเทพฯ ด้วยกัน', saved: 'บันทึกรูปแล้ว', fail: 'บันทึกรูปไม่ได้', rowS: 'บันทึกหรือแชร์ปีของคุณ', emptyS: 'ลงรีลแรกเพื่อเริ่มการ์ดปีของคุณ' },
  en: { row: 'My Kring {0}', title: 'My Kring {0}', reels: 'Reels posted', rings: 'Rings earned', friends: 'Friends invited', save: 'Save image', share: 'Share', close: 'Close', shareText: 'My {0} on Kring. Come make friends in Bangkok with me', saved: 'Image saved', fail: 'Couldn’t save the image', rowS: 'Save or share your year', emptyS: 'Post your first Reel to start your year card' },
};
export const yearTx = (lang?: string) => (lang === 'th' ? TX.th : tx8(TX.en));
const f = (s: string, a: string | number) => s.replace('{0}', String(a));

/** The card shows from 15 Dec to 15 Jan (Bangkok dates), for the year that is ending. */
export function recapYear(now = new Date()): number | null {
  const bkk = new Date(now.getTime() + 7 * 3600_000);
  const m = bkk.getUTCMonth(), d = bkk.getUTCDate(), y = bkk.getUTCFullYear();
  if (m === 11 && d >= 15) return y;
  if (m === 0 && d <= 15) return y - 1;
  return null;
}
export const hasYearNumbers = (y: MyYear | null | undefined): y is MyYear => !!y && (y.reels > 0 || y.rings > 0 || y.friends > 0);

const lib = () => import('./v5Live');
export async function fetchMyYear(year: number): Promise<MyYear | null> {
  try {
    const c = await (await lib()).v5Client();
    const r = await c.rpc('kr8_my_year', { p_year: year });
    if (r.error || !r.data) return null;
    const d = r.data as Partial<MyYear>;
    return { year: Number(d.year) || year, reels: Math.max(0, Number(d.reels) || 0), rings: Math.max(0, Number(d.rings) || 0), friends: Math.max(0, Number(d.friends) || 0) };
  } catch { return null; }
}

export function YearCard(props: { lang?: string; y: MyYear; name: string }) {
  const tx = yearTx(props.lang);
  const n = (v: number) => v.toLocaleString('en-US');
  return (
    <div className="yr-card" id="yearCard" data-one={props.lang === 'th' ? 'th' : 'en'}>
      <div className="yr-top"><RingMark size={18} /><span>Kring · กริ๊ง!</span></div>
      <h3 className="yr-title">{f(tx.title, props.y.year)}</h3>
      {props.name ? <p className="yr-name">{props.name}</p> : null}
      <div className="yr-nums">
        <div className="yr-n bl"><b>{n(props.y.reels)}</b><small>{tx.reels}</small></div>
        <div className="yr-n pk"><b>{n(props.y.rings)}</b><small>{tx.rings}</small></div>
        <div className="yr-n bl"><b>{n(props.y.friends)}</b><small>{tx.friends}</small></div>
      </div>
      <p className="yr-site">{tx8("kringapp.com")}</p>
    </div>
  );
}

/** PNG of the card (1080 × 1350), shared as a file where the phone can, else downloaded. */
export async function saveYearImage(y: MyYear, name: string, lang?: string): Promise<boolean> {
  try {
    const tx = yearTx(lang);
    const W = 1080, H = 1350, c = document.createElement('canvas');
    c.width = W; c.height = H;
    const g = c.getContext('2d');
    if (!g) return false;
    const bg = g.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, '#13172E'); bg.addColorStop(1, '#0B0A12');
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    g.lineWidth = 12;
    g.strokeStyle = '#5B8CFF'; g.beginPath(); g.arc(120, 120, 34, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = '#FF4FD8'; g.beginPath(); g.arc(160, 120, 34, 0, Math.PI * 2); g.stroke();
    g.fillStyle = '#fff'; g.font = '700 40px system-ui, sans-serif'; g.textBaseline = 'middle'; g.textAlign = 'left';
    g.fillText('Kring · กริ๊ง!', 220, 122);
    g.textAlign = 'center';
    g.font = '800 96px system-ui, sans-serif'; g.fillText(f(tx.title, y.year), W / 2, 330, W - 120);
    if (name) { g.fillStyle = 'rgba(255,255,255,.7)'; g.font = '600 48px system-ui, sans-serif'; g.fillText(name.slice(0, 24), W / 2, 420); }
    const rows: [number, string, string][] = [[y.reels, tx.reels, '#5B8CFF'], [y.rings, tx.rings, '#FF4FD8'], [y.friends, tx.friends, '#5B8CFF']];
    rows.forEach(([v, label, col], i) => {
      const cy = 600 + i * 210;
      g.fillStyle = col; g.font = '800 120px system-ui, sans-serif'; g.fillText(v.toLocaleString('en-US'), W / 2, cy);
      g.fillStyle = 'rgba(255,255,255,.8)'; g.font = '600 44px system-ui, sans-serif'; g.fillText(label, W / 2, cy + 85);
    });
    g.fillStyle = 'rgba(255,255,255,.5)'; g.font = '600 34px system-ui, sans-serif'; g.fillText('kringapp.com', W / 2, H - 70);
    const blob = await new Promise<Blob | null>((res) => c.toBlob(res, 'image/png'));
    if (!blob) return false;
    const file = new File([blob], `kring-${y.year}.png`, { type: 'image/png' });
    const nav = navigator as Navigator & { canShare?: (d: { files: File[] }) => boolean };
    if (nav.share && nav.canShare && nav.canShare({ files: [file] })) {
      try { await nav.share({ files: [file] }); return true; } catch { return false; }
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = file.name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    return true;
  } catch { return false; }
}

/** The slim Me row + the sheet with the card. `load` is swappable for tests. */
export function YearRecapLine(props: { lang?: string; name: string; onShare: (text: string) => void; toast?: (s: string) => void;
  now?: Date; load?: (year: number) => Promise<MyYear | null>;
  /** patch13 (15 Dec): the Me layout members actually see (MeV2 / m7) draws it as a slim e9-style row beside the weekly recap row */
  row?: boolean }) {
  const year = recapYear(props.now);
  const [y, setY] = useState<MyYear | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [open, setOpen] = useState(false);
  useBackLayer(open, () => setOpen(false));
  const tx = yearTx(props.lang);
  useEffect(() => {
    if (!year) return undefined;
    let dead = false;
    void (props.load || fetchMyYear)(year).then((r) => { if (!dead) { setY(r); setLoaded(true); } }, () => { if (!dead) setLoaded(true); });
    return () => { dead = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [year]);
  if (!year) return null;
  // patch15 (15 Dec): inside Me's icon row the Year panel is never blank: a quiet loading row, then the card row or an empty-state line
  if (!loaded) return props.row ? <div className="e9-row yr-row7 yr-wait" id="meYearWait" aria-busy="true"><RingMark size={22} /><span className="t"><i className="yr-sk" /><i className="yr-sk s" /></span></div> : null;
  if (!hasYearNumbers(y)) return props.row ? <div className="e9-row yr-row7 yr-empty" id="meYearEmpty"><RingMark size={22} /><span className="t"><b>{f(tx.row, year)}</b><span>{tx.emptyS}</span></span></div> : null;
  return (
    <>
      {props.row ? (
        <button type="button" className="e9-row yr-row7" id="meYear" onClick={() => setOpen(true)} lang={props.lang === 'th' ? 'th' : 'en'}>
          <RingMark size={22} /><span className="t"><b>{f(tx.row, y.year)}</b><span>{tx.rowS}</span></span>
          <svg className="ch" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg>
        </button>
      ) : (
        <button type="button" className="me-st2 yr-row" id="meYear" onClick={() => setOpen(true)}>
          <RingMark size={12} />{f(tx.row, y.year)}<span aria-hidden="true"> ›</span>
        </button>
      )}
      {open ? (<OnAppRoot>
          <div className="sheet-backdrop yr-backdrop" onClick={() => setOpen(false)} />
          <div className="v8-sheet yr-sheet" id="sh-year" role="dialog" aria-label={f(tx.title, y.year)}>
            <div className="grab" />
            <button type="button" className="xbtn yr-x" aria-label={tx.close} onClick={() => setOpen(false)}>✕</button>
            <YearCard lang={props.lang} y={y} name={props.name} />
            <div className="yr-acts">
              <button type="button" className="sc-btn ghost" id="yearSave"
                onClick={() => { void saveYearImage(y, props.name, props.lang).then((ok) => props.toast?.(ok ? tx.saved : tx.fail)); }}>{tx.save}</button>
              <button type="button" className="sc-btn" id="yearShare" onClick={() => props.onShare(f(tx.shareText, y.year))}>{tx.share}</button>
            </div>
          </div>
        </OnAppRoot>) : null}
    </>
  );
}

/**
 * patch15 (15 Dec, live fault): the sheet is position:absolute. Inside Me's icon-row panel (position:relative, overflow:hidden, ~77 px)
 * it was laid out in that small box and clipped to a strip with an ✕. It now renders on the app root, where every other sheet lives.
 */
function OnAppRoot({ children }: { children: ReactNode }) {
  if (typeof document === 'undefined') return <>{children}</>;
  const root = document.querySelector('.v8-app-root') || document.body;
  return createPortal(<div className="yr-layer">{children}</div>, root);
}
