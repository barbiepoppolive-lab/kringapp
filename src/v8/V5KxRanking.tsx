/**
 * Weekly ranking (LOCKED rules 15 Nov; look A "Gold-ring podium" approved 17 Nov — no scope tabs).
 * Rings = likes ×1, saves ×3, share-link opens ×5, visitors' likes/saves ×2, your best Reel of the week (best_reels = 1 since 15 Nov) (Mon 00:00 – Sun 23:59 Bangkok).
 * Board V2 "Compact" (18 Nov): podium with gold ฿ text, rows 4–8 slim with the ฿, PRIZE LINE, #9+ with "12 to #8".
 * Empty paid ranks show "Your spot? · ฿250". Pinned own row = progress to the prize floor + the next step. Tap any score → the math.
 * Every number comes from the server (kr8_weekly_ranking / kr8_score_breakdown); nothing is computed here.
 */
import { useBackLayer } from './backStack';
import { tx, dateLoc } from './tx';
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import './kx.css';
import { countdown, fmtN, mathLines, weekEnd } from './kxLogic';
import { kxBoardPeek, kxBoardSave, kxBreakdown, kxCardExtras, kxMemberReels, kxRankingLite, kxRules, kxSeatsLeft, type KxBreakdown, type KxGap, type KxRanking, type KxRankRow } from './v5Kx';
import { RingGlyph } from './V5KxCard';
import { pushRankSeen } from './push';
import { pushOptInAsk } from './V5PushOptIn';
import { InviteHint } from './V5Invite';
import { signReelPaths } from './v5Reel';
import { RingToast, rulesVariant, WinSheet, winRules } from './V5KxRules';
import { BackIcon, Crown, InfoIcon, Medal, PlusIcon, ShareIcon, type Tone } from './BoardArt';
import { rankDelta, seenRankAtStart } from './prizeRace';
import { FairPlaySheet, NewcomersLeague } from './V5Ret10';
import { dailyStore, openHowItWorks, r10Tx } from './ret10';
import { boardPhoto, ensureBoardPhotos, useBoardPhotosVer } from './boardPhotos';
import { lineOut, refCode } from './invite';
import { RISING50_ON } from './risingName';
import { ConnBoard, ConnHowSheet, connTx, riseOld, risingName, Rising50Board, useConn, useRising50 } from './V5Conn';
import { connLine, partsText, riseLine, weeklyLine, type RankLine, type RankPart } from './rankLine';
import './rankB.css';
import { useRv7 } from './revamp7';
import { BoardGate } from './V8DailyRace';
import { boardMoment, displayCode, cardBlob, cardCaption, cardLink, linkCopiedToast, shareCard, storyButtonLabel, storyFileName, type ShareCard } from './rankStory';

type Tx = (en: string) => string;
type Txf = (en: string, a: string, b?: string) => string;

const Av = ({ photo, name, size }: { photo: string | null; name: string; size: number }) => (
  <i className="kx-av" style={{ width: size, height: size, ...(photo ? { backgroundImage: `url('${photo}')` } : {}) }} aria-hidden="true">{photo ? '' : (name || '?').charAt(0).toUpperCase()}</i>
);
/** "Your rank" card B (3 Dec): line parts, prize amounts always gold */
const RankParts = ({ p }: { p: RankPart[] }) => <>{p.map((x, i) => (typeof x === 'string' ? <React.Fragment key={i}>{x}</React.Fragment> : <b key={i} className="rb-pz">{x.pz}</b>))}</>;
/** the rank coin on my own photo, in the podium colours (#1 gold · #2 blue · #3 rose · others purple) */
const RankCoin = ({ line, low }: { line: RankLine | null; low?: boolean }) => (line && line.coin ? <i className={`rb-coin ${line.tone}${low ? ' vf' : ''}`} aria-hidden="true" data-coin={line.coin}>{line.coin}</i> : null);
/** line 1 + the gap line + the thin bar; ids per board (kxMe… / cnMe… / rsMe…) */
function RankText(props: { line: RankLine | null; id: string; chip?: React.ReactNode }) {
  const { line, id } = props;
  if (!line) return <span className="t"><span className="l1" id={`${id}Next`} /></span>;
  return (
    <span className="t rb-t" data-rank-state={line.state} data-key={line.key}>
      <span className="l1" id={`${id}Next`}><span className="rb-l1"><RankParts p={line.l1} /></span>{props.chip || null}</span>
      {line.l2.length ? <small className="rb-l2" id={`${id}Gap`}><RankParts p={line.l2} /></small> : null}
      {line.pct !== null ? <span className={`bx-bar rb-bar${line.gold ? ' full' : ''}`} id={`${id}Bar`} data-pct={line.pct} role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={line.pct}
        aria-label={partsText(line.l2)}><i style={{ width: `${line.pct}%` }} /></span> : null}
    </span>
  );
}
/** a story frame with a small star: "make a story picture" */
const StoryIcon = () => (
  <svg viewBox="0 0 24 24" focusable="false"><rect x="6" y="2.8" width="12" height="18.4" rx="3.2" fill="none" stroke="currentColor" strokeWidth="2" />
    <path d="M12 8.2l1.15 2.35 2.6.38-1.88 1.83.44 2.58L12 14.12l-2.31 1.22.44-2.58-1.88-1.83 2.6-.38z" fill="currentColor" /></svg>
);
/** copy a link (clipboard API, else the old textarea way); true when it worked */
export async function copyLink(s: string): Promise<boolean> {
  try { if (navigator.clipboard?.writeText) { await navigator.clipboard.writeText(s); return true; } } catch { /* fall back */ }
  try {
    const t = document.createElement('textarea'); t.value = s; t.setAttribute('readonly', ''); t.style.position = 'fixed'; t.style.opacity = '0';
    document.body.appendChild(t); t.select(); const ok = document.execCommand('copy'); t.remove(); return ok;
  } catch { return false; }
}
export const baht = (n: number) => `฿${fmtN(n)}`;
export const ringsText = (L: Tx, Lf: Txf, n: number) => (n === 1 ? L('1 Ring') : Lf('{0} Rings', fmtN(n)));

/** The exact founder copy (EN) with a natural Thai version in KX_L. */
export const HOW_RINGS = 'Rings are your weekly score. Vote +1 · watch 3 Reels +1 · answer Ask BKK +3 (15+ characters) · post a photo +2 · post a Reel +5 (2 paying posts a day) · luck card up to +10 · Daily set +3 · come back 3 days +3, 7 days +10 · a heart from a member +1 · your answer backed +2 · face reveal with a vote twin +3 each · someone replies to your hello +2 (up to 3 a day) · a friend joins +25. Tap any score to see how it adds up.';

/**
 * 5 Dec (iPhone QA #7): on short screens the #2 / #3 prizes (฿550, ฿400) sat half under the pinned "You're #1" card. The podium now
 * fits above the pinned card on first look, for any rank, at any width: the space above the podium shrinks first, and if that is
 * not enough (iPhone SE in Safari) the podium goes compact (data-fit-tight: smaller photos). Measured, so the pinned card's real height
 * (one or two lines, EN or TH) always counts.
 */
export function usePodiumFit(tab: number, ready: boolean): void {
  useLayoutEffect(() => {
    if (tab !== 0 || typeof ResizeObserver === 'undefined') return undefined;
    let raf = 0;
    let base = -1;
    let podSeen: HTMLElement | null = null;
    const els = () => ({ page: document.getElementById('kxRanking'), pod: document.getElementById('kxPodium'), pin: document.getElementById('kxPin') });
    const over = (page: HTMLElement, pod: HTMLElement, pin: HTMLElement) => {
      const ptop = page.getBoundingClientRect().top;
      const pz = [...pod.querySelectorAll('.bx-pz:not(.none), .bx-r, .bx-nm')].reduce((m, e) => Math.max(m, e.getBoundingClientRect().bottom - ptop + page.scrollTop), 0);
      const card = [...pin.children].find((c) => c.getBoundingClientRect().height > 0 && getComputedStyle(c).visibility !== 'hidden');
      const pinTop = (card || pin).getBoundingClientRect().top - ptop;
      return pz + 8 - pinTop;
    };
    const baseOf = (pod: HTMLElement) => { const keep = pod.style.paddingTop; pod.style.paddingTop = ''; const b = parseFloat(getComputedStyle(pod).paddingTop) || 0; pod.style.paddingTop = keep; return b; };
    const fit = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const { page, pod, pin } = els();
        if (!page || !pod || !pin) return;
        if (pod !== podSeen) { podSeen = pod; base = -1; pod.querySelectorAll('.bx-pc').forEach((e) => ro.observe(e)); ro.observe(pin); }
        if (base < 0) base = baseOf(pod);
        const cur = pod.style.paddingTop ? parseFloat(pod.style.paddingTop) : base;
        const o = over(page, pod, pin);
        if (o > 0) {
          const next = Math.max(8, cur - o);
          pod.style.paddingTop = `${next}px`;
          if (next <= 8 && over(page, pod, pin) > 0 && !page.dataset.fitTight) { page.dataset.fitTight = '1'; base = baseOf(pod); fit(); }
        } else if (o < -16 && cur < base) {
          pod.style.paddingTop = `${Math.min(base, cur + (-o - 8))}px`;   // more room again (e.g. the pinned card got shorter)
        }
      });
    };
    const ro = new ResizeObserver(fit);
    // the podium can appear after this runs (cached → live data, skeleton → rows): any change inside the board re-checks
    const mo = new MutationObserver(fit);
    const root = document.getElementById('kxRanking') || document.body;
    mo.observe(root, { childList: true, subtree: true });
    window.addEventListener('resize', fit);
    fit();
    const ts = [300, 900, 2000, 4000, 8000].map((ms) => window.setTimeout(fit, ms));
    return () => {
      cancelAnimationFrame(raf); ro.disconnect(); mo.disconnect(); ts.forEach((t) => window.clearTimeout(t)); window.removeEventListener('resize', fit);
      const { page, pod } = els(); if (pod) pod.style.paddingTop = ''; if (page) delete page.dataset.fitTight;
    };
  }, [tab, ready]);
}

export function HowSheet(props: { L: Tx; onClose: () => void }) {
  const { L } = props;
  return (
    <div className="kx-shbg" onClick={props.onClose}>
      <div className="kx-sh" id="kxHow" role="dialog" aria-label={L('How Rings work')} onClick={(e) => e.stopPropagation()}>
        <span className="grab" />
        <h2>{L('How Rings work')}</h2>
        <p className="kx-how" id="kxHowText">{L(HOW_RINGS)}</p>
        <button type="button" className="kx-btn ghost" id="kxHowOk" onClick={props.onClose}>{L('Got it')}</button>
      </div>
    </div>
  );
}

/** Tap any score → the Reel(s) that count, with every line of the sum (mock m3). One Reel since 15 Nov. */
export function MathSheet(props: { L: Tx; Lf: Txf; lang: string; user: string; onClose: () => void; onShare?: (reel: string | null) => void; onHow: () => void;
  onProfile?: (id: string) => void }) {
  // Retention 10 (feature 9): every score tap opens the fair-play breakdown (kr8_fair_play, adds up to the board number exactly)
  if (FAIR_PLAY) return <FairPlaySheet lang={props.lang} user={props.user} onClose={props.onClose} onProfile={props.onProfile}
    onShare={props.onShare ? () => props.onShare?.(null) : undefined} />;
  return <MathSheetOld {...props} />;
}
const FAIR_PLAY = true;
function MathSheetOld(props: { L: Tx; Lf: Txf; lang: string; user: string; onClose: () => void; onShare?: (reel: string | null) => void; onHow: () => void }) {
  const { L, Lf } = props;
  const [d, setD] = useState<KxBreakdown | null | undefined>(undefined);
  const [posters, setPosters] = useState<Record<string, string>>({});
  useEffect(() => {
    let dead = false;
    setD(undefined);
    kxBreakdown(props.user).then((r) => {
      if (dead) return;
      setD(r);
      const paths = (r?.reels || []).map((x) => x.poster_path || '').filter(Boolean);
      if (paths.length) signReelPaths(paths).then((m) => { if (!dead) setPosters(m); }).catch(() => undefined);
    }).catch(() => { if (!dead) setD(null); });
    return () => { dead = true; };
  }, [props.user]);
  const label: Record<string, string> = { lLocal: 'Local likes', lTrav: 'Visitor likes', sLocal: 'Local saves', sTrav: 'Visitor saves', opens: 'Link opens from Instagram / TikTok' };
  const R = d ? { like: d.weights.like, save: d.weights.save, open: d.weights.open, traveller_mult: d.weights.mult } : null;
  return (
    <div className="kx-shbg" onClick={props.onClose}>
      <div className="kx-sh kx-math" id="kxMath" role="dialog" onClick={(e) => e.stopPropagation()}>
        <span className="grab" />
        {d === undefined ? <p className="kx-empty">…</p> : d === null || !R ? <p className="kx-empty">{L('Couldn’t reach Kring. Check your connection and try again.')}</p> : (
          <>
            <div className="kx-math-h">
              <h2 id="kxMathTitle">{d.is_me ? Lf('Your {0}', ringsText(L, Lf, d.rings)) : Lf('{0} · {1}', d.first_name, ringsText(L, Lf, d.rings))}</h2>
              <span>{d.weights.best <= 1 ? L('your best Reel this week') : Lf('best {0} Reels this week', String(d.weights.best))}</span>
            </div>
            {d.reels.length === 0 ? <p className="kx-empty" id="kxMathEmpty">{d.is_me ? L('No Rings yet this week. Post a Reel at a place, then share it.') : L('No Rings yet this week.')}</p> : null}
            {d.reels.map((r, i) => {
              const place = props.lang === 'th' && r.place_th ? r.place_th : r.place;
              const lines = mathLines({ lLocal: r.l_local, lTrav: r.l_trav, sLocal: r.s_local, sTrav: r.s_trav, opens: r.opens }, R);
              return (
                <div className="kx-mr" key={r.post_id} data-math-reel={r.post_id}>
                  <div className="kx-mr-h">
                    <i className="th" style={r.poster_path && posters[r.poster_path] ? { backgroundImage: `url('${posters[r.poster_path]}')` } : undefined} />
                    <span className="t">{place ? Lf('Reel at {0}', place) : Lf('Reel {0}', String(i + 1))}
                      <small>{new Intl.DateTimeFormat(dateLoc(props.lang), { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'Asia/Bangkok' }).format(Date.parse(r.posted_at))}</small></span>
                    <b data-reel-score={r.score}>{fmtN(r.score)}</b>
                  </div>
                  {lines.map((x) => (
                    <div className={`kx-ml${x.n ? '' : ' z'}`} key={x.key} data-line={x.key}>
                      <span>{L(label[x.key])}</span><em>{fmtN(x.n)} × {x.each}</em><b>{fmtN(x.total)}</b>
                    </div>
                  ))}
                  {r.opens > 0 && r.opens % d.weights.cap === 0 ? <p className="kx-mnote">{Lf('Link opens: at most {0} count per day', String(d.weights.cap))}</p> : null}
                </div>
              );
            })}
            {d.reels.length ? (
              <div className="kx-mtot" id="kxMathTotal"><span>{[...d.reels.map((r) => fmtN(r.score)), ...(d.invites ? [`${fmtN(d.invites)} (${props.lang === 'th' ? 'เพื่อน' : tx('friends')})`] : [])].join(' + ')}</span><b>{fmtN(d.rings)} <RingGlyph /></b></div>
            ) : null}
            {d.more > 0 ? <p className="kx-mnote">{d.more === 1 ? L('1 more Reel this week, not counted (only your best Reel counts)') : Lf('{0} more Reels this week, not counted (only your best Reel counts)', String(d.more))}</p> : null}
            <p className="kx-mfoot">{L('Same math for everyone. Tap any score on the board to see it.')}<br />{L('Same score? The Reel posted first is ahead.')}</p>
            {d.is_me && props.onShare ? (
              <button type="button" className="kx-btn" id="kxMathShare" onClick={() => props.onShare?.(d.reels[0]?.post_id || null)}>
                {d.reels.length ? Lf('Share a Reel · each open +{0}', String(d.weights.open)) : L('Post a Reel')} {d.reels.length ? <RingGlyph white /> : null}
              </button>
            ) : null}
            <button type="button" className="kx-linkbtn" id="kxMathHow" onClick={props.onHow}>{L('How Rings work')}</button>
          </>
        )}
      </div>
    </div>
  );
}

export interface OwnRow { n: string; l1: React.ReactNode; l2: string; btn: 'math' | 'share' | 'post' | null; key: string }
/** The pinned row: what I have, then the next step and what it pays (six states, mock m2). */
export function ownRow(L: Tx, Lf: Txf, gap: KxGap | null | undefined, mine: KxRanking['mine'] | undefined | null): OwnRow {
  const rt = (n: number) => ringsText(L, Lf, n);
  const you = (g: KxGap) => `${L('You')} · ${rt(g.rings)}`;
  const toRank = (t: NonNullable<KxGap['target']>) => `${Lf('{0} to pass #{1}', rt(t.need), String(t.rank))}${t.prize > 0 ? ` · ${baht(t.prize)}` : ''}`;
  if (!gap) return { n: '–', l1: L('Not on the board yet'), l2: L('Post 1 Reel'), btn: 'post', key: 'none' };
  const g = gap, t = g.target;
  if (g.state === 'top') return { n: '1', l1: you(g), l2: `${Lf('{0} now', baht(g.prize_now))}${g.behind ? ` · ${Lf('#{0} is {1} behind you', String(g.behind.rank), fmtN(g.behind.diff))}` : ''}`, btn: 'math', key: 'top' };
  if (g.state === 'paid' && t) {
    const guard = (g.rank || 0) >= 6 && g.behind;
    return { n: String(g.rank), l1: you(g), l2: `${Lf('{0} now', baht(g.prize_now))} · ${guard && g.behind ? Lf('#{0} is {1} behind you', String(g.behind.rank), fmtN(g.behind.diff)) : toRank(t)}`, btn: 'math', key: 'paid' };
  }
  if (g.state === 'floor' && t) return { n: String(g.rank), l1: you(g), l2: Lf('{0} to take {1}', rt(t.need), baht(t.prize)), btn: 'math', key: 'floor' };
  if (g.state === 'board' && t) return { n: String(g.rank), l1: you(g), l2: toRank(t), btn: 'math', key: 'board' };
  if (g.state === 'far' && t) {
    return { n: String(g.rank), l1: you(g), l2: `${g.above ? `${Lf('{0} to pass {1}', rt(g.above.need), g.above.name)} · ` : ''}${Lf('{0} to top 10', fmtN(g.top10_need ?? t.need))}`, btn: 'share', key: 'far' };
  }
  // no Rings yet this week
  if (mine && mine.live > 0 && t) return { n: '–', l1: you(g), l2: t.open ? `${Lf('Seat #{0} is open', String(t.rank))} · ${baht(t.prize)} · ${Lf('reach {0}', rt(g.floor))}` : toRank(t), btn: 'share', key: 'zero' };
  // 20 Nov: short enough for one line at 320–360 px ("You · in review · Usually under 2 hours" was cut off)
  if (mine && mine.pending > 0) return { n: '–', l1: <>{L('In review')}</>, l2: L('usually < 2 h'), btn: null, key: 'review' };
  if (t && t.open && t.prize > 0) return { n: '–', l1: <>{Lf('Seat #{0} is open', String(t.rank))} · {baht(t.prize)}</>, l2: `${L('Post a Reel')} · ${Lf('reach {0}', rt(Math.max(1, g.floor)))}`, btn: 'post', key: 'open' };
  return { n: '–', l1: L('Not on the board yet'), l2: L('Post 1 Reel'), btn: 'post', key: 'none' };
}

/** Last 6 h of the week (Sun 18:00 → 24:00 Bangkok): the closing line turns pink. */
export const isLastHours = (now = Date.now(), end = weekEnd(now)) => end - now > 0 && end - now <= 6 * 3600_000;

/** "37 of 50 paid seats left" (Founding Local seats, from kr8_seats_left). Hidden when unknown, off or full. Never a voucher count. One language. */
export const PAID_SEATS = 50;
const seatsOk = (left: number | null | undefined): left is number => typeof left === 'number' && Number.isFinite(left) && left > 0;
export function SeatsLine(props: { L: Tx; Lf: Txf; lang: string; left: number | null | undefined }) {
  const { left } = props;
  if (!seatsOk(left)) return null;
  const n = String(Math.min(left, PAID_SEATS));
  return <p className="rka-seats" id="kxSeatsLeft" data-left={n}><span lang={props.lang}>{props.Lf('{0} of {1} paid seats left', n, String(PAID_SEATS))}</span></p>;
}

/** When the week closes, in the member's language: "Sun 23:59" · "อา. 23:59" (Bangkok time; the week ends Mon 00:00, shown as the minute before). */
const TH_DAY = ['อา.', 'จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.'];
const EN_DAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const LOCALE: Record<string, string> = { zh: 'zh-CN', hi: 'hi-IN', ja: 'ja-JP', ko: 'ko-KR' };
export function closesAt(end: number, lang: string): string {
  const b = new Date(end - 60_000 + 7 * 3600_000);
  const hm = `${String(b.getUTCHours()).padStart(2, '0')}:${String(b.getUTCMinutes()).padStart(2, '0')}`;
  if (lang === 'th') return `${TH_DAY[b.getUTCDay()]} ${hm}`;
  if (!LOCALE[lang]) return `${EN_DAY[b.getUTCDay()]} ${hm}`;
  try { return new Intl.DateTimeFormat(LOCALE[lang], { weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'Asia/Bangkok' }).format(end - 60_000); }
  catch { return `${EN_DAY[b.getUTCDay()]} ${hm}`; }
}
/** The one line under the title: "Closes Sun 23:59" (the last 24 h: a live countdown "Closes in 05:12"). */
export function closeLine(Lf: Txf, lang: string, now: number, end: number): { text: string; soon: boolean } {
  const left = end - now;
  if (left > 0 && left <= 24 * 3600_000) return { text: Lf('Closes in {0}', countdown(now, end).replace(/^0d /, '')), soon: true };
  return { text: Lf('Closes {0}', closesAt(end, lang)), soon: false };
}

/** The pinned row's progress: Rings toward the prize floor (25 by default, from the server). Full once you qualify. */
export function floorProgress(rings: number, floor: number): { pct: number; below: boolean; need: number } {
  const f = Math.max(0, floor | 0), r = Math.max(0, rings | 0);
  if (f <= 0 || r >= f) return { pct: 100, below: false, need: 0 };
  return { pct: Math.round((r * 100) / f), below: true, need: f - r };
}

/** The member's newest approved Reel (what "Share my Reel" shares); null = none yet → the button posts one. */
export function latestApproved(reels: { id: string; status: string; created_at: string }[] | null | undefined): string | null {
  const ok = (reels || []).filter((r) => r.status === 'approved').sort((a, b) => (Date.parse(b.created_at) || 0) - (Date.parse(a.created_at) || 0));
  return ok[0]?.id || null;
}

/** Cheap phones: no backdrop blur (the sheet gets a solid tint instead). */
const lowFx = () => {
  try {
    const n = navigator as Navigator & { deviceMemory?: number };
    return (typeof n.deviceMemory === 'number' && n.deviceMemory <= 4) || (typeof n.hardwareConcurrency === 'number' && n.hardwareConcurrency > 0 && n.hardwareConcurrency <= 4);
  } catch { return false; }
};
const RING_CLS = ['c0', 'c1', 'c2', 'c3'];

/**
 * board-1 v3 (founder 18 Nov): a live countdown in a small glass pill, to the real week end (Bangkok).
 *   more than a day: "3d 08:14:22" (Thai "3 วัน 08:14:22") · last 24 h: "08:14:22", pink, gentle pulse · last hour: big "14:22"
 */
export type ClockMode = 'week' | 'day' | 'hour';
export function liveClock(now: number, end: number, lang: string): { text: string; mode: ClockMode } {
  const left = Math.max(0, end - now), p2 = (n: number) => String(n).padStart(2, '0');
  const d = Math.floor(left / 86_400_000), h = Math.floor(left / 3_600_000) % 24, m = Math.floor(left / 60_000) % 60, sec = Math.floor(left / 1000) % 60;
  if (left < 3_600_000) return { text: `${p2(m)}:${p2(sec)}`, mode: 'hour' };
  if (left < 86_400_000) return { text: `${p2(h)}:${p2(m)}:${p2(sec)}`, mode: 'day' };
  return { text: lang === 'th' ? `${d} วัน ${p2(h)}:${p2(m)}:${p2(sec)}` : tx("{0}d {1}:{2}:{3}", d, p2(h), p2(m), p2(sec)), mode: 'week' };
}
/** board-1 v3 copy, one language (Thai mode = Thai, every other mode = English). */
export function boardCopy(lang: string) {
  const th = lang === 'th';
  return {
    prizeLine: (n: number) => (th ? `เส้นรางวัล · ${n}` : tx("Prize line · {0}", n)),
    top: (d: number | null) => (th ? (d ? `คุณอันดับ 1 · นำ ${fmtN(d)} ริง` : 'คุณอันดับ 1') : (d ? `You’re #1 · ${fmtN(d)} ${d === 1 ? 'Ring' : 'Rings'} ahead` : 'You’re #1')),
    chase: (rank: number, need: number, to: number) => (th ? `อันดับ ${rank} · อีก ${fmtN(need)} ริงถึงอันดับ ${to}` : tx("#{0} · {1} {2} to #{3}", rank, fmtN(need), need === 1 ? 'Ring' : 'Rings', to)),
    rankOnly: (rank: number) => (th ? `อันดับ ${rank}` : `#${rank}`),
    // 30 Nov (sheet 02): "You’re #2 · 247 Rings · 134 to #1", one line at 360–412 px
    chase2: (rank: number, rings: number, need: number, to: number) => (th ? `คุณอยู่อันดับ ${rank} · ${fmtN(rings)} ริง · อีก ${fmtN(need)} ถึงอันดับ ${to}` : tx("You’re #{0} · {1} Rings · {2} to #{3}", rank, fmtN(rings), fmtN(need), to)),
    floor: (rank: number, rings: number, need: number) => (th ? `คุณอยู่อันดับ ${rank} · ${fmtN(rings)} ริง · ขาดอีก ${fmtN(need)} ริง` : tx("You’re #{0} · {1} Rings · {2} to qualify", rank, fmtN(rings), fmtN(need))),
    unranked: (seat: number | null, prize: number) => (seat ? (th ? `ที่ ${seat} ยังว่าง · ${baht(prize)} · โพสต์คลิปเลย` : tx("Seat #{0} is open · {1} · post a Reel", seat, baht(prize))) : (th ? 'ยังไม่ติดบอร์ด · โพสต์คลิปเลย' : tx('Not on the board yet · post a Reel'))),
    share: th ? 'แชร์' : tx('Share'),
    myReel: th ? 'คลิปของฉัน' : tx('My Reel'),
    myRank: th ? 'อันดับของฉัน' : tx('My rank'),
    shareTitle: th ? 'แชร์อะไรดี?' : tx('Share what?'),
    up: (n: number) => (n > 0 ? `↑${n}` : `↓${-n}`),
    cdLabel: th ? 'เวลาที่เหลือของสัปดาห์นี้' : tx('Time left this week'),
  };
}
/** 30 Nov: build 1 ships with two boards; build 2 turns on the third (Rising 50) once the founder says go. */
export const RISING_TAB = RISING50_ON;   // patch13 (founder 15 Dec): only daily rewards now, no Rising 50 board
const Stopwatch = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="12" cy="13.5" r="7.5" fill="none" stroke="currentColor" strokeWidth="2" />
    <path d="M12 9.5v4.2l2.6 1.6M9.5 3h5M12 3v2.4M18.4 6.6l1.3-1.3" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
);
/** Rings count up from 0 when the board opens (0.8 s, ease-out). Off with "reduce motion" and where there is no animation frame. */
function useCountUp(go: boolean): number {
  const [p, setP] = useState(1);
  useEffect(() => {
    if (!go) return;
    let reduce = true;
    try { reduce = typeof window.matchMedia !== 'function' || window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { reduce = true; }
    if (reduce || typeof requestAnimationFrame !== 'function') return;
    let raf = 0; const t0 = performance.now();
    const step = (t: number) => { const x = Math.min(1, (t - t0) / 800); setP(1 - Math.pow(1 - x, 3)); if (x < 1) raf = requestAnimationFrame(step); };
    setP(0); raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [go]);
  return p;
}

/** 28 Nov: while the very first board loads, the podium and rows keep their places (quiet shapes, no spinner, no jump). */
function BoardSkeleton() {
  return (
    <div className="bx-skel" id="kxBoardSkel" aria-busy="true" aria-hidden="true">
      <div className="bx-skp">{[2, 1, 3].map((k) => <span key={k} className={`p${k}`}><i /><b /><b /></span>)}</div>
      {[0, 1, 2, 3, 4].map((k) => <div key={k} className="bx-skr"><i /><b /><em /></div>)}
    </div>
  );
}

/**
 * Board V2 "Compact" (founder pick 18 Nov, BOARDX_V2.png). One background picture; the rest is CSS/SVG.
 * Top: back · title (+ small crown) · one line "Closes Sun 23:59 · 38/50 seats left" · ⓘ (How to win + prize rules in a light glass sheet).
 * Podium: #1 bigger with a thin gold ring, soft warm glow and the crown (no wreath); #2 blue, #3 rose; prizes as gold text on 3D discs.
 * #4–#8 slim rows with thin dividers, the prize line, #9+ plain with "X to #8". Pinned: my row (progress to the prize floor) + one button,
 * "Share my Reel" (newest approved Reel, the app's share flow) or "Post a Reel" when there is none. Empty spots say "Your spot?".
 * Every number comes from the server (kr8_weekly_ranking, kr8_seats_left, kr8_rings_rules); nothing is computed here but the display.
 */
type RankingProps = { L: Tx; Lf: Txf; lang: string; myArea: string | null; myPhoto: string | null; myName: string; myId: string | null;
  onBack: () => void; onPerson: (id: string) => void; onPost: () => void; onShare: (reel: string) => void;
  /** audit 18 Nov: finger down on "Share my Reel" → fetch the /r/ link early, so the tap opens the share sheet at once */
  onShareDown?: (reel: string) => void;
  /** 22 Nov: the small "Share & win Rings" line under my row → the Share & win Rings sheet */
  onShareWin?: () => void;
  /** 0066: not face-verified yet → a small nudge under my photo (everyone still shows on the board; 0111: it is only needed to claim a prize) */
  needsVerify?: boolean; onVerify?: () => void;
  /** r12: ⓘ opens the app's How to win sheet; the My prizes button on the header row */
  onHtw?: () => void; prizesSlot?: React.ReactNode;
  /** rules v3 (29 Nov): the Connectors tab's Invite a friend → the Bring your friends sheet */
  onInviteFriend?: () => void;
  /** 4 Dec (founder): ghost account (#117 via kringapp.com/ghost) is never on the board and cannot post: no "Not on the board yet · post a Reel"
   *  row and no Post button, just the board */
  ghost?: boolean;
  /** revamp round 3: the board's one Share button choices */
  onShareKind?: (k: 'luck' | 'answer' | 'reel' | 'rank', rank: number | null) => void };
/** Revamp 7 Dec: with the switch on, the board is V7Board (icon rail Today · This week · How to win · Fair play) */
export function RankingPage(props: RankingProps) {
  const on = useRv7();
  return on ? <BoardGate lang={props.lang} myId={props.myId} myName={props.myName} myPhoto={props.myPhoto} ghost={props.ghost} onBack={props.onBack} onPerson={props.onPerson} onPost={props.onPost} onShareWin={props.onShareWin} onShareKind={props.onShareKind} /> : <RankingPageV5 {...props} />;
}
function RankingPageV5(props: RankingProps) {
  const { L, Lf, lang } = props;
  // 28 Nov: the last board this phone saw shows at once (same member, same open week); the fresh one replaces it a moment later
  const [data, setData] = useState<KxRanking | null>(() => kxBoardPeek(props.myId));
  // rules v3: Weekly | Connectors switch (?board=conn opens Connectors)
  const [tab, setTab] = useState<0 | 1 | 2>(() => { try { const w = window as unknown as { __kr8Board?: string }; const once = w.__kr8Board; w.__kr8Board = undefined; const b = once || new URLSearchParams(location.search).get('board'); return b === 'conn' ? 1 : b === 'rising50' && RISING_TAB ? 2 : 0; } catch { return 0; } });
  const conn = useConn(props.myId, true);
  const rise = useRising50(props.myId, tab === 2);
  const CT = connTx(lang);
  const [connHow, setConnHow] = useState(false);
  const [err, setErr] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [math, setMath] = useState<string | null>(null);
  const [how, setHow] = useState(false);
  // m228: once daily bonuses are on, ⓘ opens "How it works" (daily bonuses + Ask BKK awards); it links on to How to win
  const daily = dailyStore.use(true);
  useEffect(() => {
    const f = () => (props.onHtw ? props.onHtw() : setWin(true));
    window.addEventListener('kr8:r10-win', f);
    return () => window.removeEventListener('kr8:r10-win', f);
  }, []);
  const [rv] = useState(rulesVariant);
  const [low] = useState(lowFx);
  const [cfg, setCfg] = useState<Record<string, number> | null>(null);
  const [win, setWin] = useState(() => { try { return new URLSearchParams(location.search).get('win') === '1'; } catch { return false; } });
  const [toast] = useState(() => { try { return !!rv && new URLSearchParams(location.search).get('toast') === '1'; } catch { return false; } });
  /** undefined = still loading; null = no approved Reel yet */
  const [latest, setLatest] = useState<string | null | undefined>(props.myId ? undefined : null);
  /** board-1: the poster of my best (else newest) approved Reel and my invite code, for the "Share my rank" story card */
  const [posterPath, setPosterPath] = useState<string | null>(null);
  const [myNo, setMyNo] = useState<number | null>(null);
  const [vanity, setVanity] = useState<string | null>(null);
  const [seatsLeft, setSeatsLeft] = useState<number | null>(null);
  useEffect(() => {
    let dead = false;
    Promise.resolve(kxRules()).then((c) => { if (!dead) setCfg(c || null); }).catch(() => undefined);
    Promise.resolve(kxSeatsLeft()).then((n) => { if (!dead) setSeatsLeft(typeof n === 'number' ? n : null); }).catch(() => undefined);
    const got = (d: KxRanking | null) => { if (dead || !d) return; setData(d); setErr(false); kxBoardSave(props.myId, d); void ensureBoardPhotos(d.rows);
      if (pushRankSeen(props.myId, d.week_start, d.me?.rank, d.me?.rings)) pushOptInAsk('passed'); };   // 29 Nov: someone passed you → offer notifications
    const cached = kxBoardPeek(props.myId);
    if (cached) void ensureBoardPhotos(cached.rows);
    // a failed read keeps the board already on screen; the error shows only when there is nothing to show
    kxRankingLite('all').then(got).catch(() => { if (!dead && !kxBoardPeek(props.myId)) setErr(true); });
    // 19 Nov founder: the board is live, so it refreshes every 5 min while it is on screen (founder 19 Nov: keep the server light) (no flicker, a failed refresh keeps the last board)
    const tick = window.setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      kxRankingLite('all').then(got).catch(() => undefined);
    }, 300000);
    return () => { dead = true; window.clearInterval(tick); };
  }, []);
  useEffect(() => {
    let dead = false;
    if (!props.myId) { setLatest(null); return; }
    setLatest(undefined);
    Promise.resolve(kxMemberReels(props.myId)).then((m) => {
      if (dead) return;
      const id = latestApproved(m?.reels);
      setLatest(id);
      const ok = (m?.reels || []).filter((r) => r.status === 'approved' && r.poster_path);
      setPosterPath((ok.find((r) => r.id === m?.best) || ok.find((r) => r.id === id) || ok[0])?.poster_path || null);
    }).catch(() => { if (!dead) setLatest(null); });
    Promise.resolve(kxCardExtras()).then((x) => { if (!dead) { setMyNo(x?.member_no ?? null); setVanity(x?.vanity_code ?? null); } }).catch(() => undefined);
    return () => { dead = true; };
  }, [props.myId]);
  const end = data?.ends_at ? Date.parse(data.ends_at) || weekEnd(now) : weekEnd(now);
  const hot = isLastHours(now, end);
  const clock = liveClock(now, end, lang);
  useEffect(() => { const id = window.setInterval(() => setNow(Date.now()), 1000); return () => window.clearInterval(id); }, []);
  const C = boardCopy(lang);
  const cu = useCountUp(!!data);
  const [shareOpen, setShareOpen] = useState(false);
  useBackLayer(shareOpen, () => setShareOpen(false));
  const phv = useBoardPhotosVer();
  // m252 lite board: rows carry a photo key (pv); the photo itself is the small copy kept on this phone (initials until it arrives)
  const rows = useMemo(() => (data?.rows || []).map((r) => (r.photo || !r.pv ? r : { ...r, photo: boardPhoto(r.user_id, r.pv) })), [data, phv]);   // eslint-disable-line react-hooks/exhaustive-deps
  const paid = data?.paid_ranks ?? 8;
  const prizes = data?.prizes || [];
  const at = (rank: number) => rows.find((r) => r.rank === rank);
  const own = ownRow(L, Lf, data?.gap, data?.mine);
  const wr = winRules(cfg, data);
  const floorNote = !!data && data.floor > 0 && (data.open_seats > 0 || rows.some((r) => r.needs));
  const postLabel = lang === 'th' ? 'โพสต์คลิป' : L('Post a Reel');   // founder copy for this button (the app says โพสต์รีล elsewhere)
  const share = latest !== null;
  // board-1 (Kring Light): "X more Rings to be eligible" only on MY row; other rows under the floor show a dimmed prize (the prize line says why)
  const elig = (r: KxRankRow, short = false) => (r.needs && r.is_me ? <em className="rka-elig">{short   // r13: the podium card is narrow → short line ("+17 to qualify"), clamped to 2 lines
    ? (lang === 'th' ? `อีก ${fmtN(Math.max(1, r.needs - r.rings))} ริงมีสิทธิ์` : tx("+{0} to qualify", fmtN(Math.max(1, r.needs - r.rings))))
    : Lf('{0} more Rings to be eligible', fmtN(Math.max(1, r.needs - r.rings)))}</em> : null);
  // 30 Nov (sheet 02): prize amounts stay clean; the prize line explains the 25-Ring minimum
  // 20 Nov: one thin blue→pink line per row = my Rings against the rank just above me
  const progLine = (r: KxRankRow) => { const up = rows.find((x) => x.rank === r.rank - 1); const pct = up && up.rings > 0 ? Math.max(4, Math.min(100, Math.round((r.rings * 100) / up.rings))) : 100; return <i className="rv5-prog" aria-hidden="true"><b style={{ width: `${pct}%` }} /></i>; };
  // plain render functions (not components): the countdown re-render must not remount rows
  const Score = ({ r, cls }: { r: KxRankRow; cls: string }) => (
    <button type="button" className={cls} data-score={r.rings} aria-label={L('See the math')} title={ringsText(L, Lf, r.rings)} onClick={(e) => { e.stopPropagation(); setMath(r.user_id); }}>
      <RingGlyph /><span className="num">{fmtN(Math.round(r.rings * cu))}</span>{elig(r, cls === 'bx-r')}
    </button>
  );
  const Row = ({ r }: { r: KxRankRow }) => (
    <div className={`kx-row bx-row${r.is_me ? ' mer' : ''}${r.needs ? ' low' : ''}${r.rank > paid ? ' plain' : ''}`} data-rank={r.rank}>
      <button type="button" className="who" onClick={() => setMath(r.user_id)} aria-label={r.is_me ? L('You') : r.first_name}>
        <span className="n">{r.rank}</span>
        <span className={`bx-ra ${RING_CLS[r.rank % 4]}`}><Av photo={r.photo} name={r.first_name} size={36} /></span>
      </button>
      <span className="bx-rt">
        <button type="button" className="t" onClick={() => setMath(r.user_id)}>{r.is_me ? L('You') : r.first_name}{r.is_new && !r.is_me ? <i className="nw">{L('NEW')}</i> : null}</button>
        {Score({ r, cls: 'kx-sc bx-sc' })}
        {progLine(r)}
      </span>
      {r.prize > 0 && r.all_rank <= paid
        ? <span className="kx-pz" data-prize={r.prize}>{baht(r.prize)}</span>
        : <span className="kx-tl" />}
    </div>
  );
  const Seat = ({ rank }: { rank: number }) => (
    <button type="button" className="kx-row bx-row seat" data-rank={rank} data-seat="open" onClick={props.onPost}>
      <span className="n">{rank}</span><i className="kx-plus" aria-hidden="true"><PlusIcon /></i>
      <span className="bx-rt"><span className="t">{L('Your spot?')}</span></span>
      <span className="kx-pz">{baht(prizes[rank - 1] || 0)}</span>
    </button>
  );
  // board-1: "Share my rank" → a 1080×1920 story picture of ME only (no other member's face or name). Made ahead of the tap,
  // so the phone's share sheet opens at once (iOS only allows it straight from a tap).
  const g = data?.gap;
  const canStory = !!props.myId && !!g?.rank && (g?.rings ?? 0) > 0;
  // board-1 v2 (founder brief): the card is about ME only. Top N (paid seats) = "challenge", otherwise "help". Look A until the founder picks.
  const paidN = (data?.prizes || prizes).slice(0, paid).filter((p) => p > 0).length;
  const pool = (data?.prizes || prizes).slice(0, paid).reduce((a, p) => a + (p > 0 ? p : 0), 0);   // from the live config, never hard-coded
  const moment = boardMoment(g?.rank, paidN || paid);
  const storyIn: ShareCard | null = canStory && g?.rank ? {
    lang: lang === 'th' ? 'th' : 'en', moment, look: 'B3', rank: g.rank, daysLeft: Math.max(0, Math.floor((end - now) / 86_400_000)), won: 0,
    paidN: paidN || paid, pool, code: displayCode(vanity, refCode(myNo)), hero: null,
  } : null;
  const storyLink = cardLink({ origin: location.origin, base: import.meta.env.BASE_URL || '/app/', reel: latest || null, code: refCode(myNo), moment });
  const storyKey = storyIn ? JSON.stringify([{ ...storyIn, daysLeft: 0 }, storyIn.daysLeft, posterPath, props.myPhoto]) : '';
  const story = useRef<{ key: string; blob: Promise<Blob | null> } | null>(null);
  const makeStory = (): Promise<Blob | null> | null => {
    if (!storyIn) return null;
    if (story.current?.key === storyKey) return story.current.blob;
    const s = storyIn;
    const blob = (posterPath ? signReelPaths([posterPath]).then((m) => m[posterPath] || null).catch(() => null) : Promise.resolve(null))
      .then((poster) => cardBlob({ ...s, hero: poster || props.myPhoto }));
    story.current = { key: storyKey, blob };
    return blob;
  };
  const [storyBusy, setStoryBusy] = useState(false);
  const [toastMsg, setToastMsg] = useState('');
  const toastT = useRef<number>();
  const flash = (m: string) => { setToastMsg(m); window.clearTimeout(toastT.current); toastT.current = window.setTimeout(() => setToastMsg(''), 4200); };
  useEffect(() => () => window.clearTimeout(toastT.current), []);
  useEffect(() => {
    if (!storyKey || latest === undefined) return;
    const t = window.setTimeout(() => { void makeStory(); }, 900);   // after the board has painted
    return () => window.clearTimeout(t);
  }, [storyKey, latest]);   // eslint-disable-line react-hooks/exhaustive-deps
  const shareStory = async () => {
    const p = makeStory();
    if (!p || !storyIn) return;
    setStoryBusy(true);
    try {
      await shareCard(await p, { name: storyFileName(storyIn.moment, storyIn.rank), caption: cardCaption(lang, storyIn.moment), link: lineOut(storyLink),
        copy: copyLink, toast: flash, copied: linkCopiedToast(lang) });
    } finally { setStoryBusy(false); }
  };
  // 3 Dec (founder, card B): "You’re #N · <score>" + the gap line + a thin bar + a rank coin on my photo, on all 3 boards
  const meLine = weeklyLine(lang, data?.gap, data?.mine, (data?.prizes || [])[0]);   // top prize from the live settings (kr8_prize_for)
  const connMeLine = connLine(lang, conn);
  const riseMeLine = riseLine(lang, rise);
  const delta = props.myId && data?.gap?.rank ? rankDelta(seenRankAtStart(props.myId), data.week_start, data.gap.rank) : null;
  const TONE: Record<number, Tone> = { 1: 'gold', 2: 'blue', 3: 'rose' };
  usePodiumFit(tab, !!data);
  return (
    <div className={`kx-page kx-rk bx rv5${low ? ' lowfx' : ''}${lang === 'th' ? ' lth' : ''}`} id="kxRanking" lang={lang}>
      <div className="bx-bg" aria-hidden="true" />
      <div className="bx-top">
        <button type="button" className="kx-bk bx-bk" aria-label={L('Back')} onClick={props.onBack}><BackIcon /></button>
        <div className="bx-tt">
          <h1>{L('Weekly Ranking')}<Crown tone="gold" w={24} cls="bx-tcr" /></h1>
          <p className="bx-sub" id="kxBoardSub">
            <span className={`bx-cd m-${clock.mode}${clock.mode !== 'week' ? ' day' : ''}${hot ? ' hot' : ''}`} id="kxCountdown" data-hot={hot ? '1' : '0'} data-mode={clock.mode}
              role="timer" aria-label={`${C.cdLabel} ${clock.text}`}><Stopwatch /><span className="t">{clock.text}</span></span>
            <span className="bx-live" id="kxLive"><i aria-hidden="true" />{L('Live')}</span>
          </p>
          {/* 22 Nov founder: after the close, anyone can replay last week's top 10 (opens the week-close celebration, everyone view) */}
<div className="bx-hrow">
          <button type="button" className="bx-lw" id="kxLastWeek" onClick={() => window.dispatchEvent(new Event('kr8:lastweek'))}>
            🏆 {lang === 'th' ? 'ผู้ชนะสัปดาห์ที่แล้ว' : tx('Last week’s winners')} <b aria-hidden="true">›</b>
          </button>
          {props.prizesSlot || null}</div>
          <div className={`cn-tabs${RISING_TAB ? ' three' : ''}`} id="kxBoardTabs" role="tablist">
            <button type="button" role="tab" id="kxTabWeekly" aria-selected={tab === 0} className={tab === 0 ? 'on' : ''} onClick={() => setTab(0)}>🏆 {CT.weekly}</button>
            <button type="button" role="tab" id="kxTabConn" aria-selected={tab === 1} className={tab === 1 ? 'on' : ''} onClick={() => setTab(1)}>🤝 {CT.conn}</button>
            {RISING_TAB ? <button type="button" role="tab" id="kxTabRise" aria-selected={tab === 2} className={tab === 2 ? 'on' : ''} onClick={() => setTab(2)}>⚡ {risingName(lang)}</button> : null}
          </div>
        </div>
        <button type="button" className="bx-i" id="kxWinOpen" aria-label={L('How to win')} onClick={() => (tab === 1 || tab === 2 ? setConnHow(true) : props.onHtw ? props.onHtw() : daily?.on ? openHowItWorks('board') : wr ? setWin(true) : setHow(true))}><InfoIcon /></button>
      </div>
      {/* 30 Nov (sheet 02): no daily top-3 bar on the board; the daily bonus rule stays in the ⓘ How it works sheet */}
      {tab === 2 ? <Rising50Board lang={lang} d={rise} onPerson={(id) => props.onPerson(id)} onPost={riseOld(rise) ? () => props.onInviteFriend?.() : props.onPost} /> : tab === 1 ? <ConnBoard lang={lang} d={conn} onPerson={(id) => props.onPerson(id)} onInvite={() => props.onInviteFriend?.()} /> : data === null && !err ? <BoardSkeleton /> : err ? <p className="kx-empty pad">{L('Couldn’t reach Kring. Check your connection and try again.')}</p> : (
        <>
          <div className="bx-pod" id="kxPodium">
            <i className="bx-aura" aria-hidden="true" />
            {[2, 1, 3].map((rank) => {
              const r = at(rank);
              const pz = prizes[rank - 1] || 0;
              const n = rank as 1 | 2 | 3;
              return (
                <div key={rank} className={`bx-pc p${rank}${r ? '' : ' open'}${r?.is_me ? ' me' : ''}${r?.needs ? ' low' : ''}`}>
                  <i className={`bx-beam b${rank}`} aria-hidden="true" />
                  <div className="bx-ph">
                    <Crown tone={TONE[rank]} w={rank === 1 ? 40 : 30} cls="bx-crown" />
                    {r ? (
                      <button type="button" className="bx-img" data-rank={rank} aria-label={r.is_me ? L('You') : r.first_name} onClick={() => setMath(r.user_id)}
                        style={r.photo ? { backgroundImage: `url('${r.photo}')` } : undefined}>{r.photo ? '' : (r.first_name || '?').charAt(0).toUpperCase()}</button>
                    ) : (
                      <button type="button" className="bx-img empty" data-seat="open" aria-label={L('Your spot?')} onClick={props.onPost}><PlusIcon /></button>
                    )}
                    <Medal n={n} />
                  </div>
                  <span className="bx-nm">{r ? (r.is_me ? L('You') : r.first_name) : L('Your spot?')}</span>
                  {r ? Score({ r, cls: 'bx-r' }) : <span className="bx-r none">{tx("&nbsp;")}</span>}
                  {pz > 0 ? <b className="bx-pz" data-prize={pz}>{baht(pz)}</b> : <b className="bx-pz none">{tx("&nbsp;")}</b>}
                  <i className={`bx-pool p${rank}`} aria-hidden="true" />
                </div>
              );
            })}
          </div>
          {data && !data.payout_on ? <p className="kx-rk-note bx-note" id="kxPayoutNote">{Lf('Prizes start when {0} Locals are on the board this week', String(data.min_posters))}</p> : null}
          <div className="kx-list bx-list" id="kxRankList">
            {Array.from({ length: Math.max(0, paid - 3) }, (_, i) => i + 4).map((rank) => { const r = at(rank); return <React.Fragment key={rank}>{r ? Row({ r }) : Seat({ rank })}</React.Fragment>; })}
            {rows.some((r) => r.rank > paid) || floorNote
              ? <div className="kx-div bx-line" id="kxPrizeLine" data-floor={data?.floor ?? 0} aria-label={floorNote ? Lf('PRIZE LINE · {0} RINGS TO TAKE A SEAT', String(data?.floor ?? 0)) : L('PRIZE LINE')}>
                <span>{floorNote ? <>{C.prizeLine(data?.floor ?? 0)} <RingGlyph /></> : C.prizeLine(paid).replace(/ · \d+$/, '')}</span></div> : null}
            {rows.filter((r) => r.rank > paid).map((r) => <React.Fragment key={r.user_id}>{Row({ r })}</React.Fragment>)}
          </div>
          {/* Retention 10 (feature 10): members who joined this week, same Rings as the board */}
          <NewcomersLeague lang={lang} onPerson={(id) => setMath(id)} />
        </>
      )}
      <div className="bx-endpad" />
      <div className="bx-pin" id="kxPin">
        {tab === 2 ? (
          <>
            {props.myId ? (
              <div className="bx-you" id="rsMeRow" data-rings={rise?.me.rings ?? ''} data-old={riseOld(rise) ? '1' : '0'}>
                <span className="rka-meph bx-ra me"><Av photo={props.myPhoto} name={props.myName} size={42} /><RankCoin line={riseMeLine} /></span>
                <RankText line={riseMeLine} id="rsMe" />
              </div>
            ) : null}
            {riseOld(rise) ? (
              <button type="button" className="bx-cta share" id="rsInviteCta" onClick={() => props.onInviteFriend?.()}>
                <span className="ic"><ShareIcon /></span><span className="tx">{CT.invite}</span>
              </button>
            ) : (
              <button type="button" className="bx-cta post" id="rsPostCta" onClick={props.onPost}>
                <span className="ic"><PlusIcon /></span><span className="tx">{postLabel}</span>
              </button>
            )}
          </>
        ) : tab === 1 ? (
          <>
            {props.myId ? (
              <div className="bx-you" id="cnMeRow" data-conn-rank={conn?.me.rank ?? ''}>
                <span className="rka-meph bx-ra me"><Av photo={props.myPhoto} name={props.myName} size={42} /><RankCoin line={conn ? connMeLine : null} /></span>
                <RankText line={conn ? connMeLine : null} id="cnMe" />
              </div>
            ) : null}
            <button type="button" className="bx-cta share" id="cnInviteCta" onClick={() => props.onInviteFriend?.()}>
              <span className="ic"><ShareIcon /></span><span className="tx">{CT.invite}</span>
            </button>
          </>
        ) : <>
        {toast && rv ? <RingToast v={rv} lang={lang} pts={wr?.save ?? 3} who="Mint" act="save" /> : null}
        {toastMsg ? <p className="bx-toast" id="kxStoryToast" role="status" lang={lang === 'th' ? 'th' : 'en'}>{toastMsg}</p> : null}
        {props.ghost ? null : props.myId && data ? (
          <div className="bx-you" id="kxMeRow" data-state={own.key} role="button" tabIndex={0}
            onClick={() => { if (own.btn !== 'post' && own.key !== 'review') setMath(props.myId); }}
            onKeyDown={(e) => { if ((e.key === 'Enter' || e.key === ' ') && own.btn !== 'post') setMath(props.myId); }}>
            <span className="rka-meph bx-ra me">
              <Av photo={props.myPhoto} name={props.myName} size={42} />
              <RankCoin line={meLine} low={!!(props.needsVerify && props.onVerify)} />
              {props.needsVerify && props.onVerify ? (
                <button type="button" className="rka-vfy" id="kxVerifyNudge" onClick={(e) => { e.stopPropagation(); props.onVerify?.(); }}
                  aria-label={lang === 'th' ? 'ยืนยันใบหน้าสั้น ๆ ให้พร้อมรับรางวัล' : tx('Quick face check, so you’re ready to claim prizes')}
                  title={lang === 'th' ? 'ยืนยันใบหน้าสั้น ๆ ให้พร้อมรับรางวัล' : tx('Quick face check, so you’re ready to claim prizes')}>
                  {lang === 'th' ? <span lang="th">ยืนยันหน้า</span> : <small lang="en">{tx("verify")}</small>}
                </button>
              ) : null}
            </span>
            <RankText line={meLine} id="kxMe" chip={delta ? <i className={`bx-up${delta > 0 ? '' : ' dn'}`} id="kxRankMove">{C.up(delta)}</i> : null} />
          </div>
        ) : props.myId && !err ? (
          // K-006 (18 Nov): keeps my row's place while the board loads, so the button does not jump up when it arrives (CLS)
          <div className="bx-you bx-you-wait" aria-hidden="true" />
        ) : null}
        {props.onShareWin && props.myId && data && !props.ghost ? (
          <button type="button" className="bx-swin" id="kxShareWinOpen" lang={lang === 'th' ? 'th' : 'en'} onClick={props.onShareWin}>
            <ShareIcon />{lang === 'th' ? 'แชร์รับริง' : tx('Share & win Rings')} ›
          </button>
        ) : null}
        {props.ghost ? null : <button type="button" className={`bx-cta${share ? ' share' : ' post'}`} id="kxBoardCta" data-act={share ? 'share' : 'post'} aria-busy={latest === undefined}
          aria-haspopup={share && canStory ? 'dialog' : undefined}
          onPointerDown={() => { if (latest) { props.onShareDown?.(latest); if (canStory) void makeStory(); } }}
          onClick={() => { if (latest) { if (canStory) setShareOpen(true); else props.onShare(latest); } else if (latest === null) props.onPost(); }}>
          <span className="ic">{share ? <ShareIcon /> : <PlusIcon />}</span>
          <span className="tx">{share ? C.share : postLabel}</span>
        </button>}
              </>}
</div>
      {math ? <MathSheet L={L} Lf={Lf} lang={lang} user={math} onClose={() => setMath(null)} onHow={() => { setMath(null); setHow(true); }}
        onProfile={(id) => { setMath(null); props.onPerson(id); }}
        onShare={(reel) => { setMath(null); if (reel) props.onShare(reel); else props.onPost(); }} /> : null}
      {how ? <HowSheet L={L} onClose={() => setHow(false)} /> : null}
      {connHow ? <ConnHowSheet lang={lang} d={conn} onClose={() => setConnHow(false)} onWeekly={() => (props.onHtw ? props.onHtw() : daily?.on ? openHowItWorks('board') : wr ? setWin(true) : setHow(true))} /> : null}
      {wr && win ? <WinSheet v={rv || 'C'} lang={lang} r={wr} glass onClose={() => setWin(false)} extra={<SeatsLine L={L} Lf={Lf} lang={lang} left={seatsLeft} />}
        more={daily?.on ? <button type="button" className="r10-link rw-hw" id="kxWinHow" onClick={() => { setWin(false); openHowItWorks('win'); }}>{r10Tx(lang).hwLink} ›</button> : null} /> : null}
      {shareOpen && latest ? (
        <div className="kx-shbg bx-shbg" onClick={() => setShareOpen(false)}>
          <div className="bx-sharesheet" id="kxShareSheet" role="dialog" aria-label={C.shareTitle} lang={lang === 'th' ? 'th' : 'en'} onClick={(e) => e.stopPropagation()}>
            <span className="grab" />
            <div className="bx-two">
              <button type="button" className="bx-pick" id="kxShareReel" onClick={() => { setShareOpen(false); props.onShare(latest); }}>
                <span className="ic"><ShareIcon /></span><span className="tx">{C.myReel}</span>
              </button>
              <button type="button" className="bx-pick" id="kxShareRank" aria-label={storyButtonLabel(lang)} aria-busy={storyBusy} onClick={() => { setShareOpen(false); void shareStory(); }}>
                <span className="ic"><StoryIcon /></span><span className="tx">{C.myRank}</span>
              </button>
            </div>
            <InviteHint lang={lang} />
          </div>
        </div>
      ) : null}
    </div>
  );
}
