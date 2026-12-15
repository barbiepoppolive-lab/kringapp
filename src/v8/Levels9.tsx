import React, { useEffect, useRef, useState, type ReactNode } from 'react';
import { v8sfx } from './v8sfx';
import { createPortal } from 'react-dom';
import './levels9.css';
import { LEVEL_FROM, TIER_FIRST_LEVEL, levelProgress, levelUpDue, lvRememberMax, lvSeenMax, tierName, tierOf, type LvGender, type Tier } from './levels9';

const S = {
  en: { lv: 'Lv', yourLevel: 'Your level', to: (n: number, lv: number) => `${n.toLocaleString('en-US')} ${n === 1 ? 'Ring' : 'Rings'} to Lv ${lv}`, max: 'Top level',
    close: 'Close', up: (lv: number, name: string) => ({ a: `Lv ${lv}`, b: name }), upSub: 'You just reached a new level', share: 'Share', later: 'Close',
    card: (lv: number, name: string) => `I’m Lv ${lv} · ${name} on Kring`, file: 'kring-level.png' },
  th: { lv: 'Lv', yourLevel: 'เลเวลของคุณ', to: (n: number, lv: number) => `อีก ${n.toLocaleString('en-US')} ริงถึง Lv ${lv}`, max: 'เลเวลสูงสุด',
    close: 'ปิด', up: (lv: number, name: string) => ({ a: `Lv ${lv}`, b: name }), upSub: 'คุณขึ้นเลเวลใหม่แล้ว', share: 'แชร์', later: 'ปิด',
    card: (lv: number, name: string) => `ฉันเลเวล ${lv} · ${name} บนกริ๊ง`, file: 'kring-level.png' },
};
const base = () => (import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL || '/';
const rangeOf = (t: Tier) => (t === 1 ? 'Lv 0–10' : `Lv ${TIER_FIRST_LEVEL[t - 1]}–${TIER_FIRST_LEVEL[t - 1] + 9}`);

const loadImg = (src: string) => new Promise<HTMLImageElement | null>((res) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); setTimeout(() => res(null), 4000); i.src = src; });

/** 9:16 card: "I'm Lv 21 · Aura on Kring", both parrots. Share sheet with the file if the phone can, else a download. */
export async function shareLevelCard(lang: string, lv: number, name: string): Promise<boolean> {
  try {
    const t = lang === 'th' ? S.th : S.en;
    const W = 1080, H = 1920, c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d'); if (!g) return false;
    g.fillStyle = '#0b0c18'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#4f5dff'; g.fillRect(0, 0, W, 14); g.fillStyle = '#ff4fb4'; g.fillRect(W / 2, 0, W / 2, 14);
    const [k, m] = await Promise.all([loadImg(base() + 'media/parrots/big/k_joy.webp'), loadImg(base() + 'media/parrots/big/m_talk.webp')]);
    const dh = 520;
    if (k) g.drawImage(k, 120, 360, (k.width / k.height) * dh, dh);
    if (m) g.drawImage(m, W - 120 - (m.width / m.height) * dh, 360, (m.width / m.height) * dh, dh);
    g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    g.fillStyle = '#fff'; g.font = '800 120px system-ui, "Noto Sans Thai", sans-serif';
    g.fillText(`Lv ${lv}`, W / 2, 1110);
    g.fillStyle = '#ff4fb4'; g.font = '800 96px system-ui, "Noto Sans Thai", sans-serif';
    g.fillText(name, W / 2, 1240, W - 120);
    g.fillStyle = '#fff'; g.font = '700 54px system-ui, "Noto Sans Thai", sans-serif';
    g.fillText(t.card(lv, name), W / 2, 1400, W - 120);
    g.fillStyle = 'rgba(255,255,255,.6)'; g.font = '600 42px system-ui, sans-serif';
    g.fillText('kringapp.com', W / 2, H - 120);
    const blob = await new Promise<Blob | null>((res) => c.toBlob(res, 'image/png'));
    if (!blob) return false;
    const file = new File([blob], t.file, { type: 'image/png' });
    const nav = navigator as Navigator & { canShare?: (d: { files: File[] }) => boolean };
    if (nav.share && nav.canShare && nav.canShare({ files: [file] })) { try { await nav.share({ files: [file] }); return true; } catch { return false; } }
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = file.name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    return true;
  } catch { return false; }
}

/** the sheets live on <body>: the Me header is its own stacking context and would trap them under the tab bar */
const Top = ({ children }: { children: ReactNode }) => (typeof document === 'undefined' ? null : createPortal(children, document.body));

const Spark = ({ c }: { c: string }) => (<svg className={`lv9-sp ${c}`} viewBox="0 0 24 24" aria-hidden="true"><path d="M12 0c1 7 5 11 12 12-7 1-11 5-12 12-1-7-5-11-12-12 7-1 11-5 12-12z" /></svg>);

/**
 * 15 Dec level-progress variants (founder: "a small blue line" of progress on Me). Preview only: no variant = today's pill, unchanged.
 *   A ring: the avatar ring is the progress (blue, pink tip)   B line: 3px line under the pill   C bar: the pill fills as a bar
 *   D steps: 5 short segments under the pill, one per fifth of the level (200 Rings today), the one being filled in pink
 * Every variant is absolutely placed, so the Me header keeps its height.
 */
export type LvVariant = 'A' | 'B' | 'C' | 'D';
let lvVariantTest: LvVariant | null = null;
export const setLvVariantForTest = (v: LvVariant | null) => { lvVariantTest = v; };

function LvRing({ pct }: { pct: number }) {
  const r = 40.5, c = 2 * Math.PI * r, f = Math.max(pct, 1.5) / 100;
  return (
    <svg className="lv9-arc" viewBox="0 0 84 84" aria-hidden="true">
      <circle cx="42" cy="42" r={r} className="tr" />
      <circle cx="42" cy="42" r={r} className="fl" strokeDasharray={`${c * f} ${c}`} transform="rotate(-90 42 42)" />
      <circle cx="42" cy="42" r={r} className="tip" strokeDasharray={`0.01 ${c}`} strokeDashoffset={-c * f + 0.01} transform="rotate(-90 42 42)" />
    </svg>
  );
}

/** The Me pill + the ladder sheet + the once-per-tier celebration. lifetime = null while Rings are still loading (nothing shows). */
export function Levels9(props: { lang: string; lifetime: number | null | undefined; gender?: LvGender; demoTierUp?: boolean; variant?: LvVariant | null }) {
  const v = props.variant ?? lvVariantTest;
  const t = props.lang === 'th' ? S.th : S.en;
  const [floor] = useState(() => lvSeenMax());
  const known = props.lifetime !== null && props.lifetime !== undefined;
  const p = levelProgress(props.lifetime ?? 0, floor);
  const [open, setOpen] = useState(false);
  const [spark, setSpark] = useState(false);
  const [tierUp, setTierUp] = useState<number | null>(null);
  const done = useRef(false);
  useEffect(() => {
    if (!known || done.current) return;
    done.current = true;
        const due = levelUpDue(p.lv);
    lvRememberMax(p.lv);
    if (due) { setSpark(true); window.setTimeout(() => setSpark(false), 3200); window.setTimeout(() => { setTierUp(p.lv); v8sfx('chime'); }, 700); }
  }, [known]);   // eslint-disable-line react-hooks/exhaustive-deps
  if (!known) return null;
  const name = (tr: Tier) => tierName(props.lang, tr, props.gender);
  return (
    <>
      {v === 'A' ? <LvRing pct={p.pct} /> : null}
      <div className={`lv9-pillw${v ? ' v' + v : ''}`}>
        <button type="button" className="lv9-pill" id="meLevel" aria-label={`${t.lv} ${p.lv} · ${name(p.tier)}`} onClick={() => setOpen(true)}
          style={v === 'C' ? ({ '--lvp': `${p.pct}%` } as React.CSSProperties) : undefined}>
          {v === 'C' ? <i className="lv9-fill" aria-hidden="true" /> : null}<span className="lv9-n">{t.lv} {p.lv}</span>{spark ? <><Spark c="a" /><Spark c="b" /></> : null}
        </button>
        {v === 'B' ? <span className="lv9-line" aria-hidden="true"><i style={{ width: `max(4px, ${p.pct}%)` }} /></span> : null}
        {v === 'D' ? <span className="lv9-ticks" aria-hidden="true">{Array.from({ length: 5 }, (_, i) => { const x = Math.max(0, Math.min(1, p.pct / 20 - i)); return <i key={i}><b style={{ width: `${x * 100}%` }} className={x > 0 && x < 1 ? 'part' : ''} /></i>; })}</span> : null}
      </div>
      {open ? (<Top>
        <div className="lv9-bg" id="lvSheetBg" onClick={() => setOpen(false)}>
          <div className="lv9-sheet" id="lvSheet" role="dialog" aria-modal="true" aria-label={t.yourLevel} onClick={(e) => e.stopPropagation()}>
            <span className="lv9-grab" /><button type="button" className="lv9-x" aria-label={t.close} onClick={() => setOpen(false)}>×</button>
            <div className="lv9-big"><b>{t.lv} {p.lv}</b><span>{name(p.tier)}</span></div>
            <div className="lv9-bar" role="progressbar" aria-valuenow={p.pct} aria-valuemin={0} aria-valuemax={100}><i style={{ width: p.pct + '%' }} /></div>
            <p className="lv9-to">{p.next === null ? t.max : t.to(p.toNext, p.lv + 1)}</p>
            <ul className="lv9-tiers">
              {([1, 2, 3, 4, 5] as Tier[]).map((tr) => (<li key={tr} className={tr === p.tier ? 'on' : ''}><span>{name(tr)}</span><small>{rangeOf(tr)}</small></li>))}
            </ul>
          </div>
        </div></Top>
      ) : null}
      {tierUp ? (<Top>
        <div className="lv9-bg" id="lvUpBg" onClick={() => setTierUp(null)}>
          <div className="lv9-sheet lv9-up" id="lvUp" role="dialog" aria-modal="true" aria-label={t.upSub} onClick={(e) => e.stopPropagation()}>
            <span className="lv9-grab" />
            <div className="lv9-birds"><img src={base() + 'media/parrots/big/k_joy.webp'} alt="" /><img src={base() + 'media/parrots/big/m_talk.webp'} alt="" /></div>
            <h2>{t.lv} {tierUp} · <em>{name(tierOf(tierUp))}</em></h2>
            <p>{t.upSub}</p>
            <div className="lv9-btns">
              <button type="button" className="no" onClick={() => setTierUp(null)}>{t.later}</button>
              <button type="button" className="go" id="lvShare" onClick={() => { void shareLevelCard(props.lang, tierUp, name(tierOf(tierUp))); }}>{t.share}</button>
            </div>
          </div>
        </div></Top>
      ) : null}
    </>
  );
}
export { LEVEL_FROM, tierOf };
