/**
 * 20 Nov (founder): "This or that" at the top of Ask BKK as a full-bleed hero. Before the vote: ~50% of the screen, the two
 * photos edge to edge split down the middle (no card, no border, no side margins), the question in bold over a soft top fade,
 * a glowing "or / หรือ" on the seam, each half one big tap target, no numbers (the server still hides them).
 * On vote: the existing reveal (glow + ✓ on the pick, the other dims, bars rise from the bottom, "Vote counted ✓", haptic);
 * ~2 s later it folds into a slim glass strip ("You picked Rooftop bar · with most of Bangkok": words, never %, founder 4 Dec) and the questions rise.
 * Already voted on a later visit → the strip; a new day's question → the full hero again.
 *
 * 24 Nov (founder): three upgrades. (1) No digits under 10 votes — the count is said in words instead ("7 voted so far ·
 * result at 10"), and the folded strip drops the percentage too; the bars still rise. (2) Under the pair, the first names
 * (and photos) of up to 3 other voters plus a count. (3) Guess first: before the vote each side carries a big "?" and the
 * question line asks which side everyone else picked.
 */
import { tx } from './tx';
import React, { useEffect, useState } from 'react';
import './totHero.css';

type K = 'a' | 'b';
export interface TotHeroProps {
  th: boolean; q: string; imgs: Record<K, string>; lab: (k: K) => string; pct: (k: K) => number;
  pick: K | null; busy: K | null; shown: boolean; grow: boolean; fresh: boolean;
  onPick: (k: K) => void; summary: string; counted: string; locked: string; ringChip: React.ReactNode; cap: React.ReactNode;
  /** 24 Nov: digits only from 10 votes (below that `countLine` says how many voted, in words) */
  nums: boolean; countLine: string; who: React.ReactNode;
  /** 24 Nov: before the vote both sides are covered with a "?" and `guessQ` sits under the question as the game */
  guessQ: string; picked: string;
  /** 24 Nov: one-tap reasons (m204) + the guess streak (m205). Rendered under the pair and OUTSIDE `.toth-hero`, so they
   *  survive the fold into the slim strip — the reason chips stay tappable after the hero has closed. */
  after?: React.ReactNode;
  /** m282: "Your team ✓" badge on the side I picked */
  team?: string;
  /** This or That v2: under the photos before the vote (blurred twins + "Vote and meet your secret twin") */
  tease?: React.ReactNode;
  /** 15 Dec v2 (founder): the reasons wall for MY side. When given, after the reveal the hero does not fold away: my side's photo
   *  grows, the other side folds into a slim strip, and the wall (notes + Why? prompt) sits ON my photo. */
  wall?: React.ReactNode;
}
export const TOT_FOLD_MS = 2000;
/** with a wall the reveal is shorter: the member is about to be asked why */
export const TOT_WALL_MS = 1200;

/** 4 Dec (founder): members never see percentages or vote counts. Words from the real split instead:
 *  "with most of Bangkok" (my side clearly ahead), "a rare pick" (my side clearly behind), "Kring is split" (close). */
const cap1 = (w: string) => w.charAt(0).toUpperCase() + w.slice(1);
export function totPickWord<T extends string>(th: boolean, mine: T, pct: (k: T) => number, keys: T[]): string {
  const m = pct(mine), others = keys.filter((k) => k !== mine).map(pct);
  const top = Math.max(0, ...others), low = Math.min(100, ...others);
  const w = m >= top + 10 ? 'major' : m <= low - 10 || (others.length === 1 && m <= 40) ? 'minor' : 'split';
  if (th) return w === 'major' ? 'เหมือนคนไทยส่วนใหญ่' : w === 'minor' ? 'เลือกไม่ซ้ำใคร' : 'คนไทยเสียงแตก';
  return tx(w === 'major' ? 'with most of Bangkok' : w === 'minor' ? 'a rare pick' : 'Kring is split');
}

export function TotHero(p: TotHeroProps) {
  const wallOn = !!p.wall && !!p.pick && p.shown;
  const [folded, setFolded] = useState(p.shown && !p.fresh && !wallOn);
  // the reveal has played (or was never due): with a wall, this is when my side grows and the notes appear
  const [done, setDone] = useState(p.shown && !p.fresh);
  // voted in this view (set on tap, before the store update re-renders us) → play the reveal, fold 2 s later
  const [here, setHere] = useState(false);
  // the member folded it herself (⌃): the wall arriving later must not open it again
  const [userFold, setUserFold] = useState(false);
  const fresh = p.fresh || here;
  useEffect(() => {
    if (!p.shown) { setFolded(false); setDone(false); return undefined; }
    const end = () => { setDone(true); if (wallOn) { if (!userFold) setFolded(false); } else setFolded(true); };
    if (!fresh) { end(); return undefined; }
    const t = setTimeout(end, wallOn ? TOT_WALL_MS : TOT_FOLD_MS);
    return () => clearTimeout(t);
  }, [p.shown, fresh, wallOn]);   // eslint-disable-line react-hooks/exhaustive-deps
  const walled = wallOn && done && !folded;
  const mine = p.pick || p.busy;
  const chosen = (p.pick || p.busy || 'a') as K;
  const extra = p.shown && (!p.nums || !!p.who);
  return (
    <div className={`toth${p.shown ? ' shown' : ''}${folded ? ' folded' : ''}${mine ? ' voted' : ''}${extra ? ' extra' : ''}${walled ? ' walled' : ''}`} id="totCard" lang={p.th ? 'th' : 'en'}
      data-mine={mine || undefined}>
      <button type="button" className="toth-strip" aria-expanded={!folded} tabIndex={folded ? 0 : -1} aria-hidden={!folded}
        onClick={() => { setUserFold(false); setFolded(false); }} data-tot-strip="1">
        <span className="toth-thumb" style={{ backgroundImage: `url('${p.imgs[chosen]}')` }} aria-hidden="true" />
        <span className="toth-st">
          <b>{p.picked}</b>
          {/* 24 Nov audit: folded, the count vanished and a quiet day looked finished. Under 10 votes the strip says
              how it stands; from 10 the percentage is on the line above, so the question comes back. */}
          {/* 4 Dec (founder): the split in words first (never %), so it is never the part cut off by the "…" */}
          <small>{p.nums ? `${cap1(totPickWord<K>(p.th, chosen, p.pct, ['a', 'b']))} · ${p.q}` : p.countLine || p.q}</small>
        </span>
        <span className="toth-chev" aria-hidden="true">⌄</span>
      </button>
      <div className="toth-hero" aria-hidden={folded}>
        <div className="toth-pair">
          {(['a', 'b'] as K[]).map((k) => {
            const me = mine === k;
            return (
              <button type="button" key={k} data-side={k} className={`toth-side${me ? ' mine' : mine ? ' other' : ''}`} disabled={!!mine} aria-pressed={me}
                tabIndex={folded ? -1 : 0} onClick={() => { setHere(true); p.onPick(k); }}>
                <img src={p.imgs[k]} alt="" draggable={false} />
                <span className="toth-bfade" aria-hidden="true" />
                {me ? <span className="toth-check" aria-hidden="true">✓</span> : null}
                {me && p.pick && p.team ? <span className="toth-team" data-team="1"><svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11" fill="#19c463" /><path d="M7 12.5l3.2 3.2L17 9" stroke="#fff" strokeWidth="2.6" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>{p.team}</span> : null}
                <span className="toth-nm">{p.lab(k)}</span>
                {p.shown ? <span className="toth-bar" aria-hidden="true"><i style={{ height: p.grow ? `${Math.max(6, p.pct(k))}%` : '0%' }} /></span> : null}
              </button>
            );
          })}
          <span className="toth-tfade" aria-hidden="true" />
          <div className="toth-top">
            {/* 25 Dec (founder: "sub standard, subtle revamp"): the tab above already says This or That, and the "?" moved from the faces in the
                photos to the hidden people under them (MysteryFan) */}
            {/* 24 Nov audit: the question used to be REPLACED by the guess line, so a member voted without being told
                what they were voting on — fatal on a price check ("฿80 or ฿150" over two photos). The question always
                shows; the guess is the line under it. */}
            <h3 className={`toth-q${p.q.length > 58 ? ' long' : ''}`}>{p.q}</h3>
            {mine ? null : <p className="toth-sub">{p.guessQ}</p>}
          </div>
 <span className="toth-seam" aria-hidden="true"><i /></span>
          <span className="toth-or" aria-hidden="true">{p.th ? 'หรือ' : tx('or')}</span>
          {extra ? (
            <div className="toth-under">
              {p.nums ? null : <span className="toth-cnt">{p.countLine}</span>}
              {p.who}
            </div>
          ) : null}
          {p.shown ? (
            <div className="toth-foot" role="status">
              <span className="toth-sum">{p.summary}</span>
              <span className="toth-chip ok">{fresh ? p.counted : p.locked}</span>{p.ringChip}
            </div>
          ) : null}
          {walled ? (
            <div className="toth-wall" data-side={chosen}>
              <div className="toth-wh"><span className="toth-cap">{p.cap}</span><h3 className="toth-wq">{p.q}</h3>
                <span className="toth-wpick"><i aria-hidden="true">✓</i>{p.lab(chosen)}</span></div>
              {p.wall}
            </div>
          ) : null}
          {p.shown && !folded ? <button type="button" className="toth-fold" aria-label="⌃" onClick={() => { setUserFold(true); setFolded(true); }}>⌃</button> : null}
        </div>
      </div>
      {mine ? null : p.tease}
      {p.after}
    </div>
  );
}
