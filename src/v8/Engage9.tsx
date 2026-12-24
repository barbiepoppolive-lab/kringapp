/**
 * Engagement picks (9 Dec 2026): the screens and the hook for A2 / C1 / D1b / E1 / F1 / G1. Words and rules live in engage9.ts (tested).
 * Look: the calm pass (black, blue, pink; no glow; no borders). Picture first: the Bangkok photo stays visible behind every pop-up.
 * Read-only apart from A2 (kr8_daily_claim, engage9/claim.sql, off until approved). In demo builds ?e9=a2|c1|d1|e1|f1|g1 shows one with sample data.
 */
import { useBackLayerOver } from './backStack';
import { tx as tx8 } from './tx';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { v8sfx } from './v8sfx';
import './engage9.css';
import { v5Client } from './v5Live';
import { kxCheckin, type KxRanking } from './v5Kx';
import { boardPhoto, ensureBoardPhotos, useBoardPhotosVer } from './boardPhotos';
import {
  ETX, PANTIP_NEW, bkkDate, bkkDow, comebackDue, efmt, eLang, facebookShare, heartsDelta, key, kget, kset, lastDay, leftWord, markPopShown, markToday,
  mondayDue, mondayOf, pantipPost, passedBy, pickPopup, popShownThisOpen, recapOk, recapRowOn, shownToday, snapOf,
  type BoardSnap, type ETx, type LastDay, type PopId, type Recap,
} from './engage9';

async function rpc<T>(fn: string, args: Record<string, unknown> = {}): Promise<T> {
  const c = await v5Client();
  const res = await c.rpc(fn, args);
  if (res.error) throw res.error;
  return res.data as T;
}

// ───────── data shapes ─────────
export interface ClaimState { on: boolean; pos?: number; claimed?: boolean; each?: number; gift?: number; added?: number }
export interface HeartsState { n: number; photos: string[]; thanksTo: string | null; poster: string | null }
export interface PassedState { id: string; name: string; photo: string | null; gap: number }
interface FeedMini { id: string; likes?: number; poster?: string; at?: string; mine?: boolean; reelPending?: boolean; v5Kind?: string }

export interface E9In {
  lang: string; uid: string; name: string; live: boolean; signedIn: boolean; isDemo: boolean;
  /** nothing else is open (no sheet, no first-visit steps, no celebration) and the Feed is showing */
  idle: boolean;
  week: KxRanking | null; feed: FeedMini[]; rv7: boolean;
}
export interface E9Out {
  pop: PopId | null; closePop: () => void; claim: ClaimState | null; doClaim: () => Promise<number>;
  hearts: HeartsState | null; passed: PassedState | null; last: LastDay | null; hideBanner: () => void; banner: 'C1' | 'D1b' | null;
  recap: Recap | null; recapOpen: boolean; openRecap: () => void; closeRecap: () => void; rowOn: boolean; demoKey: string;
}

const demoParam = (): string => { try { return new URLSearchParams(location.search).get('e9') || ''; } catch { return ''; } };
const readSnap = (uid: string): BoardSnap | null => { try { const j = JSON.parse(kget(key('board', uid)) || 'null'); return j && typeof j.week === 'string' && j.rows ? j : null; } catch { return null; } };
const sessionPrevOpen = new Map<string, number>();

/** the recap numbers: server (kr8_week_recap) or, before it exists, last week's result + the like counts of my own Reels */
function recapFallback(res: { week: string; rank: number; rings: number } | null, feed: FeedMini[]): Recap | null {
  if (!res || !(res.rings > 0)) return null;
  const mine = feed.filter((x) => x.mine && x.v5Kind === 'reel' && !x.reelPending);
  const from = Date.parse(res.week + 'T00:00:00+07:00');
  const wk = mine.filter((x) => x.at && Date.parse(x.at) >= from);
  const pool = wk.length ? wk : mine;
  const top = [...pool].sort((a, b) => (b.likes || 0) - (a.likes || 0))[0];
  return { week: res.week, rings: res.rings, rank: res.rank, hearts: wk.reduce((n, x) => n + (x.likes || 0), 0),
    reel: top ? { id: top.id, poster: top.poster || null, hearts: top.likes || 0 } : null };
}

const DEMO_POSTER = `${(import.meta as unknown as { env?: Record<string, string> }).env?.BASE_URL || '/'}media/places/tot-sukhumvit-night.jpg`;   // demo builds only (?e9=)
const DEMO_RECAP: Recap = { week: '2026-12-01', rings: 47, rank: 9, hearts: 12, reel: { id: 'demo', poster: DEMO_POSTER, hearts: 12 } };

export function useEngage9(i: E9In): E9Out {
  const { uid, live, signedIn, isDemo } = i;
  const demoKey = isDemo ? demoParam().toLowerCase() : '';
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const t = window.setInterval(() => setNow(Date.now()), 30_000); return () => window.clearInterval(t); }, []);
  const on = (live && signedIn && !!uid) || !!demoKey;
  const U = uid || 'demo';
  const [claim, setClaim] = useState<ClaimState | null>(null);
  const [hearts, setHearts] = useState<HeartsState | null>(null);
  const [passed, setPassed] = useState<PassedState | null>(null);
  const [recap, setRecap] = useState<Recap | null>(null);
  const [pop, setPop] = useState<PopId | null>(null);
  const [recapOpen, setRecapOpen] = useState(false);
  const [bannerHidden, setBannerHidden] = useState(false);
  const feedRef = useRef(i.feed); feedRef.current = i.feed;

  // the last time this phone opened the app (read once per page load, then moved to now)
  const prevOpen = useMemo(() => {
    if (!on) return 0;
    if (!sessionPrevOpen.has(U)) { sessionPrevOpen.set(U, Number(kget(key('open', U))) || 0); kset(key('open', U), String(Date.now())); }
    return sessionPrevOpen.get(U) || 0;
  }, [on, U]);
  const base = useRef<BoardSnap | null | undefined>(undefined);
  if (base.current === undefined && on) base.current = readSnap(U);

  // A2: the claim state (the server says on:false, or has no such function yet, and the sheet never shows)
  useEffect(() => {
    if (demoKey === 'a2') { setClaim({ on: true, pos: 3, claimed: false, each: 1, gift: 5 }); return; }
    if (!on || demoKey) return;
    let dead = false;
    rpc<ClaimState>('kr8_daily_claim_state').then((s) => { if (!dead && s && s.on) setClaim(s); }).catch(() => undefined);
    return () => { dead = true; };
  }, [on, demoKey]);

  // G1: the recap (server first; fallback = last week's result)
  useEffect(() => {
    if (demoKey === 'g1') { setRecap(DEMO_RECAP); return; }
    if (!on || demoKey) return;
    let dead = false;
    rpc<{ week: string; rings: number; rank: number; hearts: number; reel: { id: string | null; poster_path?: string | null; hearts: number } | null } | null>('kr8_week_recap')
      .then((r) => { if (!dead && r) setRecap({ week: r.week, rings: r.rings, rank: r.rank, hearts: r.hearts, reel: r.reel ? { id: r.reel.id, poster: null, hearts: r.reel.hearts } : null }); })
      .catch(() => kxCheckin().then((c) => { if (!dead) setRecap(recapFallback(c.result ?? null, feedRef.current)); }).catch(() => undefined));
    return () => { dead = true; };
  }, [on, demoKey]);
  // the recap's Reel picture comes from the Feed (signed link), by id, or the most liked of mine
  const recapFull = useMemo<Recap | null>(() => {
    if (!recap) return null;
    if (recap.reel?.poster) return recap;
    const f = i.feed.find((x) => x.id === recap.reel?.id && x.poster) || i.feed.filter((x) => x.mine && x.poster && x.v5Kind === 'reel').sort((a, b) => (b.likes || 0) - (a.likes || 0))[0];
    return f ? { ...recap, reel: { id: f.id, poster: f.poster || null, hearts: recap.reel?.hearts ?? f.likes ?? 0 } } : recap;
  }, [recap, i.feed]);

  // E1: new hearts since the last visit
  const heartsDone = useRef(false);
  const mineLikes = useMemo(() => Object.fromEntries(i.feed.filter((x) => x.mine && x.v5Kind === 'reel' && !x.reelPending).map((x) => [x.id, x.likes || 0])), [i.feed]);
  const mineKey = JSON.stringify(mineLikes);
  useEffect(() => {
    if (demoKey === 'e1') { setHearts({ n: 12, photos: ['', '', '', '', ''], thanksTo: null, poster: DEMO_POSTER }); return; }
    if (!on || demoKey) return;
    // keep the like counts of my Reels on this phone, so the next open can see what changed
    if (Object.keys(mineLikes).length) {
      const prev = (() => { try { return JSON.parse(kget(key('likes', U)) || 'null') as Record<string, number> | null; } catch { return null; } })();
      if (!heartsDone.current) {
        heartsDone.current = true;
        if (prevOpen) {
          rpc<{ n: number; who: { user_id: string; photo: string | null }[]; reel: { id: string } | null }>('kr8_engage_hearts', { p_since: new Date(prevOpen).toISOString() })
            .then((r) => { if (r && r.n > 0) setHearts({ n: r.n, photos: (r.who || []).map((w) => w.photo || '').filter(Boolean).slice(0, 5), thanksTo: r.who?.[0]?.user_id || null, poster: null }); })
            .catch(() => { const n = heartsDelta(prev, mineLikes); if (n > 0) setHearts({ n, photos: [], thanksTo: null, poster: null }); });
        }
      }
      kset(key('likes', U), JSON.stringify(mineLikes));
    }
  }, [on, demoKey, mineKey]);   // eslint-disable-line react-hooks/exhaustive-deps
  const heartsFull = useMemo<HeartsState | null>(() => {
    if (!hearts) return null;
    const f = i.feed.filter((x) => x.mine && x.poster && x.v5Kind === 'reel').sort((a, b) => (b.likes || 0) - (a.likes || 0))[0];
    return { ...hearts, poster: hearts.poster || f?.poster || null };
  }, [hearts, i.feed]);

  // C1: someone passed me on the weekly board since my last open (once a Bangkok day); the board is saved for the next open every time it changes
  const passedDone = useRef(false);
  const photosVer = useBoardPhotosVer();
  useEffect(() => {
    if (demoKey === 'c1') { setPassed({ id: 'demo', name: 'Ploy', photo: null, gap: 2 }); return; }
    const w = i.week;
    if (!on || demoKey || !w || !Array.isArray(w.rows) || !w.me) return;
    const rows = w.rows.map((r) => ({ id: r.user_id, rank: r.all_rank ?? r.rank, rings: r.rings }));
    if (!passedDone.current) {
      passedDone.current = true;
      const hit = passedBy(base.current ?? null, w.week_start, { rank: w.me.all_rank, rings: w.me.rings }, rows, U);
      if (hit && !shownToday('c1', U, Date.now())) {
        const row = w.rows.find((r) => r.user_id === hit.id);
        if (row) {
          markToday('c1', U, Date.now());
          void ensureBoardPhotos([row]);
          setPassed({ id: hit.id, name: row.first_name || '', photo: boardPhoto(row.user_id, row.pv) || row.photo || null, gap: hit.gap });
        }
      }
    }
    kset(key('board', U), JSON.stringify(snapOf(w.week_start, rows, w.me.all_rank)));
  }, [on, demoKey, i.week, U]);   // eslint-disable-line react-hooks/exhaustive-deps
  const passedPhoto = useMemo(() => {
    if (!passed || demoKey === 'c1') return passed;
    const row = i.week?.rows.find((r) => r.user_id === passed.id);
    return row ? { ...passed, photo: boardPhoto(row.user_id, row.pv) || row.photo || passed.photo } : passed;
  }, [passed, i.week, photosVer, demoKey]);   // eslint-disable-line react-hooks/exhaustive-deps

  const last = useMemo(() => (demoKey === 'd1' ? { h: 6, m: 0, n: 3, seat: 'prize' as const, rank: 8 } : on ? lastDay(i.week, now) : null), [i.week, now, on, demoKey]);

  // one pop-up per open: F1 comeback > G1 Monday > A2 claim > E1 hearts (a short wait lets the week-close celebration go first)
  const ready = useMemo(() => {
    const forced = demoKey && ({ f1: 'F1', g1: 'G1', a2: 'A2', e1: 'E1' } as Record<string, PopId>)[demoKey];
    if (forced) return { [forced]: true } as Partial<Record<PopId, boolean>>;
    if (!on) return {};
    const nw = Date.now();
    return {
      F1: i.rv7 && comebackDue(prevOpen, nw, kget(key('f1', U))),
      G1: mondayDue(nw, kget(key('g1', U))) && recapOk(recapFull),
      A2: !!claim?.on && !claim.claimed && !shownToday('a2', U, nw),
      E1: !!hearts && hearts.n > 0 && !shownToday('e1', U, nw),
    };
  }, [on, demoKey, i.rv7, prevOpen, U, claim, hearts, recapFull, now]);
  const readyRef = useRef(ready); readyRef.current = ready;
  const readyKey = JSON.stringify(ready);
  useEffect(() => {
    if (!i.idle || pop || !on || popShownThisOpen()) return;
    const t = window.setTimeout(() => {
      const id = pickPopup(readyRef.current, popShownThisOpen());
      if (!id) return;
      markPopShown(id);
      const nw = Date.now();
      if (id === 'F1') kset(key('f1', U), bkkDate(nw));
      if (id === 'G1') kset(key('g1', U), mondayOf(nw));
      if (id === 'A2') markToday('a2', U, nw);
      if (id === 'E1') markToday('e1', U, nw);
      setPop(id);
    }, demoKey ? 600 : 2400);
    return () => window.clearTimeout(t);
  }, [i.idle, readyKey, pop, on, U, demoKey]);

  const doClaim = useCallback(async (): Promise<number> => {
    if (demoKey) return (claim?.pos === 7 ? (claim.each || 1) + (claim.gift || 5) : claim?.each || 1);
    const r = await rpc<ClaimState>('kr8_daily_claim');
    setClaim(r);
    try { window.dispatchEvent(new CustomEvent('kr8-onb-poke', { detail: 'daily_claim' })); } catch { /* old browser */ }
    return r.added || 0;
  }, [claim, demoKey]);

  const banner: E9Out['banner'] = bannerHidden || !on ? null : last ? 'D1b' : passedPhoto ? 'C1' : null;
  return {
    pop, closePop: () => setPop(null), claim, doClaim, hearts: heartsFull, passed: passedPhoto, last, banner, hideBanner: () => setBannerHidden(true),
    recap: recapFull, recapOpen: recapOpen || pop === 'G1', openRecap: () => setRecapOpen(true), closeRecap: () => { setRecapOpen(false); if (pop === 'G1') setPop(null); },
    rowOn: recapRowOn(recapFull, now) || demoKey === 'g1', demoKey,
  };
}

// ───────── small pieces ─────────
const IcX = () => (<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M3 3l6 6M9 3l-6 6" /></svg>);
function Rings({ size = 28 }: { size?: number }) {
  return (
    <svg className="e9-rings" width={size} height={size * 0.64} viewBox="0 0 56 36" aria-hidden="true" focusable="false">
      <circle cx="20" cy="18" r="13" stroke="#7B8BFF" /><circle cx="36" cy="18" r="13" stroke="#FF4FA3" />
    </svg>
  );
}
const IcHeart = () => (<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-7.5-4.6-9.6-9.3C.9 8.3 3 5 6.4 5c2 0 3.5 1 5.6 3.2C14.100 6 15.600 5 17.600 5 21 5 23.100 8.300 21.600 11.700 19.500 16.400 12 21 12 21z" /></svg>);
const IcCheck = () => (<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.500l4.500 4.500L19 7.500" /></svg>);
const IcGift = () => (<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 11h16v9H4zM3 7.500h18V11H3zM12 7.500V20M12 7.500C10 7.500 7.500 7 7.500 5.300 7.500 3.800 9.800 3.700 12 7.500zM12 7.500c2 0 4.500-.5 4.500-2.200 0-1.500-2.300-1.600-4.500 2.200z" /></svg>);

function Avatar({ src, name }: { src: string | null; name: string }) {
  return src ? <span className="e9-av" style={{ backgroundImage: `url("${src}")` }} /> : <span className="e9-av none">{(name || '').trim().slice(0, 1).toUpperCase()}</span>;
}

// ───────── A2 daily claim sheet ─────────
export function ClaimSheet(p: { lang: string; claim: ClaimState; onClaim: () => Promise<number>; onClose: () => void; toast: (m: string) => void }) {
  useBackLayerOver(true, p.onClose);
  const tx = ETX[eLang(p.lang)];
  const pos = Math.min(7, Math.max(1, p.claim.pos || 1));
  const each = p.claim.each || 1; const gift = p.claim.gift || 5;
  const total = pos === 7 ? each + gift : each;
  const [st, setSt] = useState<'idle' | 'busy' | 'done'>('idle');
  const [got, setGot] = useState(0);
  const go = async () => {
    if (st !== 'idle') return;
    setSt('busy');
    try { const n = await p.onClaim(); v8sfx('confirm'); setGot(n || total); setSt('done'); window.setTimeout(p.onClose, 1100); } catch { setSt('idle'); p.toast(tx.a2Err); }
  };
  return (
    <div className="e9-ov" role="dialog" aria-modal="true" aria-labelledby="e9a2t" data-e9="A2" onClick={(e) => { if (e.target === e.currentTarget) p.onClose(); }}>
      <div className="e9-sheet" lang={eLang(p.lang)}>
        <i className="e9-grab" aria-hidden="true" />
        <h2 id="e9a2t" className="e9-h">{efmt(tx.a2Day, pos)}</h2>
        <p className="e9-s">{tx.a2Sub}</p>
        <ol className="e9-strip" aria-label={tx8("7 days")}>
          {[1, 2, 3, 4, 5, 6, 7].map((d) => {
            const cls = d < pos ? 'done' : d === pos ? 'now' : 'next';
            return (
              <li key={d} className={`e9-d ${cls}${d === 7 ? ' gift' : ''}`} aria-current={d === pos ? 'step' : undefined}>
                <span className="e9-dc">{d < pos ? <IcCheck /> : d === 7 ? <IcGift /> : <b>+{each}</b>}</span>
                <span className="e9-dn">{d}</span>
              </li>
            );
          })}
        </ol>
        <p className="e9-g">{efmt(tx.a2Gift, gift)}</p>
        <button type="button" className="e9-cta" onClick={go} disabled={st === 'busy'} data-state={st}>{st === 'done' ? efmt(tx.a2Got, got) : efmt(tx.a2Claim, total)}</button>
        {/* 15 Dec (Thai tester): a clear way out; closing never claims (the claim is only the pink button) */}
        {st === 'done' ? null : <button type="button" className="e9-later" id="e9a2Later" onClick={p.onClose} disabled={st === 'busy'}>{tx.a2Later}</button>}
      </div>
    </div>
  );
}

// ───────── C1 passed / D1b last day (one in-line banner) ─────────
export function E9Banner(p: { lang: string; kind: 'C1' | 'D1b'; passed: PassedState | null; last: LastDay | null; me: string | null; onPost: () => void; onHide: () => void }) {
  const tx = ETX[eLang(p.lang)];
  if (p.kind === 'C1' && p.passed) {
    const g = p.passed.gap;
    return (
      <div className="e9-bn" data-e9="C1" role="status" lang={eLang(p.lang)}>
        <span className="e9-pair"><Avatar src={p.me} name="" /><Avatar src={p.passed.photo} name={p.passed.name} /></span>
        <span className="e9-bt"><b>{efmt(tx.c1T, p.passed.name || (eLang(p.lang) === 'th' ? 'มีคน' : tx8('Someone')))}</b><span><Rings size={20} />{g === 1 ? tx.c1S1 : efmt(tx.c1S, g)}</span></span>
        <button type="button" className="e9-btn" onClick={p.onPost}>{tx.c1Go}</button>
        <button type="button" className="e9-bx" aria-label={tx.g1Close} onClick={p.onHide}><IcX /></button>
      </div>
    );
  }
  if (p.kind === 'D1b' && p.last) {
    const l = p.last;
    const line = l.seat === 'rank' ? (l.n === 1 ? efmt(tx.d1R1, l.rank) : efmt(tx.d1R, l.n, l.rank)) : (l.n === 1 ? tx.d1S1 : efmt(tx.d1S, l.n));
    const frac = Math.min(1, Math.max(0.04, (l.h * 60 + l.m) / (24 * 60)));
    const C = 2 * Math.PI * 17;
    return (
      <div className="e9-bn last" data-e9="D1b" role="status" lang={eLang(p.lang)}>
        <span className="e9-clock" aria-hidden="true">
          <svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="17" className="t" /><circle cx="20" cy="20" r="17" className="p" transform="rotate(-90 20 20)" strokeDasharray={C.toFixed(1)} strokeDashoffset={(C * (1 - frac)).toFixed(1)} /></svg>
          <b>{leftWord(tx, l.h, l.m)}</b>
        </span>
        <span className="e9-bt"><b className="pk">{efmt(tx.d1T, leftWord(tx, l.h, l.m))}</b><span>{line}</span></span>
        <button type="button" className="e9-btn" onClick={p.onPost}>{tx.d1Go}</button>
        <button type="button" className="e9-bx" aria-label={tx.g1Close} onClick={p.onHide}><IcX /></button>
      </div>
    );
  }
  return null;
}

// ───────── E1 hearts recap ─────────
export function HeartsRecap(p: { lang: string; h: HeartsState; onThanks: () => void; onClose: () => void }) {
  useBackLayerOver(true, p.onClose);
  const tx = ETX[eLang(p.lang)];
  const more = Math.max(0, p.h.n - p.h.photos.length);
  return (
    <div className="e9-ov mid" role="dialog" aria-modal="true" aria-labelledby="e9e1t" data-e9="E1" onClick={(e) => { if (e.target === e.currentTarget) p.onClose(); }}>
      <div className="e9-card" lang={eLang(p.lang)}>
        <div className="e9-reel" style={p.h.poster ? { backgroundImage: `url("${p.h.poster}")` } : undefined}><span className="e9-hb"><IcHeart /></span></div>
        {p.h.photos.length ? (
          <div className="e9-faces" aria-hidden="true">
            {p.h.photos.map((s, k) => <Avatar key={k} src={s} name="" />)}
            {more > 0 ? <span className="e9-av more">+{more}</span> : null}
          </div>
        ) : null}
        <h2 id="e9e1t" className="e9-h c">{p.h.n === 1 ? tx.e1T1 : efmt(tx.e1T, p.h.n)}</h2>
        <button type="button" className="e9-cta" onClick={p.onThanks}>{tx.e1Thanks}</button>
        <button type="button" className="e9-later" onClick={p.onClose}>{tx.e1Later}</button>
      </div>
    </div>
  );
}

// ───────── F1 comeback gift ─────────
export function ComebackGift(p: { lang: string; name: string; base: string; onOpen: () => void; onClose: () => void }) {
  useBackLayerOver(true, p.onClose);
  const tx = ETX[eLang(p.lang)];
  return (
    <div className="e9-ov mid" role="dialog" aria-modal="true" aria-labelledby="e9f1t" data-e9="F1" onClick={(e) => { if (e.target === e.currentTarget) p.onClose(); }}>
      <div className="e9-card gift" lang={eLang(p.lang)}>
        <div className="e9-wrap">
          <img className="e9-mango" src={`${p.base}media/parrots/big/m_talk.webp`} alt="" draggable={false} />
          <div className="e9-box" aria-hidden="true"><i className="v" /><i className="h" /><span className="bow"><i /><i /></span><Rings size={64} /></div>
        </div>
        <h2 id="e9f1t" className="e9-h c">{tx.f1T}</h2>
        <p className="e9-s c">{p.name ? efmt(tx.f1S, p.name) : tx.f1S0}</p>
        <button type="button" className="e9-cta" onClick={p.onOpen}>{tx.f1Open}</button>
      </div>
    </div>
  );
}

// ───────── G1 Monday recap: the card is drawn on a canvas (a real PNG), the share row sits under it ─────────
const W = 1080, H = 1920;
function loadImg(src: string | null): Promise<HTMLImageElement | null> {
  return new Promise((ok) => {
    if (!src) { ok(null); return; }
    const im = new Image(); im.crossOrigin = 'anonymous'; im.decoding = 'async';
    im.onload = () => ok(im); im.onerror = () => ok(null); im.src = src;
  });
}
function rr(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
}
function cover(c: CanvasRenderingContext2D, im: HTMLImageElement, x: number, y: number, w: number, h: number) {
  const s = Math.max(w / im.width, h / im.height); const sw = w / s, sh = h / s;
  c.drawImage(im, (im.width - sw) / 2, (im.height - sh) / 2, sw, sh, x, y, w, h);
}
export async function renderRecap(r: Recap, name: string, lang: string, base: string): Promise<Blob | null> {
  const tx = ETX[eLang(lang)];
  try { await Promise.all([document.fonts?.load('800 100px "Bricolage Grotesque"'), document.fonts?.load('700 100px "Anuphan"')]); } catch { /* fonts are optional */ }
  const [bg, reel] = await Promise.all([loadImg(`${base}media/trip/bkk-night.webp`), loadImg(r.reel?.poster || null)]);
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const c = cv.getContext('2d'); if (!c) return null;
  const F = '"Bricolage Grotesque","Anuphan","Noto Sans Thai",system-ui,sans-serif';
  c.fillStyle = '#0B0A12'; c.fillRect(0, 0, W, H);
  if (bg) cover(c, bg, 0, 0, W, H);
  const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, 'rgba(11,10,18,.55)'); g.addColorStop(.45, 'rgba(11,10,18,.35)'); g.addColorStop(1, 'rgba(11,10,18,.88)');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  // top: rings mark + "Fah's week"
  c.lineWidth = 9; c.lineCap = 'round';
  c.strokeStyle = '#7B8BFF'; c.beginPath(); c.arc(112, 236, 34, 0, Math.PI * 2); c.stroke();
  c.strokeStyle = '#FF4FA3'; c.beginPath(); c.arc(152, 236, 34, 0, Math.PI * 2); c.stroke();
  c.fillStyle = 'rgba(255,255,255,.86)'; c.font = `700 52px ${F}`; c.textBaseline = 'middle'; c.textAlign = 'left';
  c.fillText(name ? efmt(tx.g1Week, name) : tx.g1Week0, 220, 238);
  // the number
  c.fillStyle = '#fff'; c.font = `800 360px ${F}`; c.textBaseline = 'alphabetic';
  const num = String(r.rings); c.fillText(num, 72, 700);
  const nw = c.measureText(num).width;
  c.lineWidth = 22; c.strokeStyle = '#7B8BFF'; c.beginPath(); c.arc(72 + nw + 92, 566, 66, 0, Math.PI * 2); c.stroke();
  c.strokeStyle = '#FF4FA3'; c.beginPath(); c.arc(72 + nw + 170, 566, 66, 0, Math.PI * 2); c.stroke();
  c.fillStyle = 'rgba(255,255,255,.82)'; c.font = `600 66px ${F}`; c.fillText(tx.g1Rings, 76, 800);
  // chips
  const chip = (x: number, label: string, heart: boolean): number => {
    c.font = `700 52px ${F}`; const tw = c.measureText(label).width; const w = tw + 88 + (heart ? 64 : 0);
    c.fillStyle = 'rgba(255,255,255,.16)'; rr(c, x, 880, w, 112, 56); c.fill();
    let tx0 = x + 44;
    if (heart) { c.fillStyle = '#FF4FA3'; c.beginPath(); const hx = x + 44, hy = 922; c.moveTo(hx + 20, hy + 36); c.bezierCurveTo(hx - 14, hy + 12, hx + 2, hy - 14, hx + 20, hy + 6); c.bezierCurveTo(hx + 38, hy - 14, hx + 54, hy + 12, hx + 20, hy + 36); c.fill(); tx0 += 64; }
    c.fillStyle = '#fff'; c.textBaseline = 'middle'; c.fillText(label, tx0, 937); c.textBaseline = 'alphabetic';
    return x + w + 24;
  };
  chip(chip(72, efmt(tx.g1Rank, r.rank), false), efmt(tx.g1Hearts, r.hearts), true);
  // top Reel
  if (reel) {
    const x = 72, y = 1060, w = 500, h = 720;
    c.save(); rr(c, x, y, w, h, 44); c.clip(); cover(c, reel, x, y, w, h); c.restore();
    c.fillStyle = 'rgba(11,10,18,.72)'; rr(c, x + 28, y + h - 112, 150, 84, 42); c.fill();
    c.fillStyle = '#FF4FA3'; c.beginPath(); const hx = x + 52, hy = y + h - 90; c.moveTo(hx + 14, hy + 28); c.bezierCurveTo(hx - 10, hy + 10, hx + 2, hy - 10, hx + 14, hy + 4); c.bezierCurveTo(hx + 26, hy - 10, hx + 38, hy + 10, hx + 14, hy + 28); c.fill();
    c.fillStyle = '#fff'; c.font = `700 44px ${F}`; c.textBaseline = 'middle'; c.fillText(String(r.reel?.hearts ?? 0), x + 100, y + h - 69); c.textBaseline = 'alphabetic';
    c.fillStyle = '#fff'; c.font = `700 56px ${F}`; c.fillText(tx.g1Top, 620, 1120);
  }
  c.fillStyle = 'rgba(255,255,255,.7)'; c.font = `600 40px ${F}`; c.textAlign = 'center'; c.fillText('kringapp.com', W / 2, 1860);
  return new Promise((ok) => { try { cv.toBlob((b) => ok(b), 'image/png'); } catch { ok(null); } });
}

const IcIG = () => (<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.500" y="3.500" width="17" height="17" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.200" cy="6.800" r="1" className="f" /></svg>);
const IcTT = () => (<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4v10.200a3.500 3.500 0 1 1-3.500-3.500M14 4c.4 2.600 2 4.200 4.500 4.400" /></svg>);
const IcPT = () => (<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 20V4.500h4.600a4.200 4.200 0 0 1 0 8.400H8" /></svg>);
const IcFB = () => (<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.500 21v-8h2.700l.5-3.200h-3.200V7.900c0-.9.400-1.600 1.700-1.600h1.600V3.500c-.3 0-1.300-.2-2.400-.2-2.500 0-4.100 1.500-4.100 4.200v2.300H8.600V13h2.700v8z" className="f" /></svg>);

const saveBlob = (b: Blob, name: string) => { const u = URL.createObjectURL(b); const a = document.createElement('a'); a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove(); window.setTimeout(() => URL.revokeObjectURL(u), 4000); };

export function WeekRecap(p: { lang: string; recap: Recap; name: string; link: string; base: string; toast: (m: string) => void; onClose: () => void }) {
  useBackLayerOver(true, p.onClose);
  const tx = ETX[eLang(p.lang)];
  const [blob, setBlob] = useState<Blob | null>(null);
  const [url, setUrl] = useState('');
  const [bad, setBad] = useState(false);
  useEffect(() => {
    let dead = false; let u = '';
    renderRecap(p.recap, p.name, p.lang, p.base).then((b) => { if (dead) return; if (!b) { setBad(true); return; } u = URL.createObjectURL(b); setBlob(b); setUrl(u); }).catch(() => setBad(true));
    return () => { dead = true; if (u) URL.revokeObjectURL(u); };
  }, [p.recap, p.name, p.lang, p.base]);
  const file = () => (blob ? new File([blob], 'kring-my-week.png', { type: 'image/png' }) : null);
  const story = async (label: 'Instagram' | 'TikTok') => {
    const f = file(); if (!f) return;
    try {
      if (navigator.canShare?.({ files: [f] })) { await navigator.share({ files: [f], text: p.link }); return; }
    } catch (e) { if ((e as { name?: string })?.name === 'AbortError') return; }
    saveBlob(f, 'kring-my-week.png'); p.toast(efmt(tx.g1Saved, label));
  };
  const pantip = () => {
    const f = file(); if (!f) return;
    try { void navigator.clipboard?.writeText(pantipPost(p.recap, p.link)); } catch { /* clipboard blocked */ }
    saveBlob(f, 'kring-my-week.png');
    window.open(PANTIP_NEW, '_blank', 'noopener');
    p.toast(tx.g1Pantip);
  };
  const facebook = () => { window.open(facebookShare(p.link), '_blank', 'noopener'); };
  return (
    <div className="e9-rc" role="dialog" aria-modal="true" aria-label={tx.g1Share} data-e9="G1" lang={eLang(p.lang)}>
      <button type="button" className="e9-rcx" aria-label={tx.g1Close} onClick={p.onClose}><IcX /></button>
      <div className="e9-rcp">{url ? <img src={url} alt="" draggable={false} /> : <p className="e9-s c">{bad ? tx.g1Fail : tx.g1Make}</p>}</div>
      <div className="e9-share" role="group" aria-label={tx.g1Share}>
        <button type="button" disabled={!blob} onClick={() => void story('Instagram')}><span className="ic"><IcIG /></span>{tx8("Instagram")}</button>
        <button type="button" disabled={!blob} onClick={() => void story('TikTok')}><span className="ic"><IcTT /></span>{tx8("TikTok")}</button>
        <button type="button" disabled={!blob} onClick={pantip}><span className="ic"><IcPT /></span>{tx8("Pantip")}</button>
        <button type="button" disabled={!blob} onClick={facebook}><span className="ic"><IcFB /></span>{tx8("Facebook")}</button>
      </div>
    </div>
  );
}

/** the slim row on Me (Monday to Sunday) that opens the recap again */
export function RecapRow(p: { lang: string; recap: Recap; onOpen: () => void }) {
  const tx = ETX[eLang(p.lang)];
  return (
    <button type="button" className="e9-row" data-e9="row" onClick={p.onOpen} lang={eLang(p.lang)}>
      <Rings size={24} /><span className="t"><b>{tx.g1Row}</b><span>{efmt(tx.g1RowS, p.recap.rings, p.recap.rank)}</span></span>
      <svg className="ch" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg>
    </button>
  );
}

// ───────── the one host the app mounts for the pop-ups ─────────
export function E9Popups(p: { e: E9Out; lang: string; name: string; base: string; link: string; toast: (m: string) => void; onThanks: (id: string | null) => void; onLuck: () => void }) {
  const { e } = p;
  if (e.recapOpen && e.recap) return <WeekRecap lang={p.lang} recap={e.recap} name={p.name} link={p.link} base={p.base} toast={p.toast} onClose={e.closeRecap} />;
  if (e.pop === 'A2' && e.claim) return <ClaimSheet lang={p.lang} claim={e.claim} onClaim={e.doClaim} onClose={e.closePop} toast={p.toast} />;
  if (e.pop === 'E1' && e.hearts) return <HeartsRecap lang={p.lang} h={e.hearts} onThanks={() => { e.closePop(); p.onThanks(e.hearts?.thanksTo ?? null); }} onClose={e.closePop} />;
  if (e.pop === 'F1') return <ComebackGift lang={p.lang} name={p.name} base={p.base} onOpen={() => { e.closePop(); p.onLuck(); }} onClose={e.closePop} />;
  return null;
}

export type { ETx };
export { bkkDow };
