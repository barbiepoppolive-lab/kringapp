/**
 * Visitor Me (founder 5 Dec 2026 01:12 IST, signed-out Me on an iPhone: "I need that glowing orb for weekly leaderboard prize here. Show
 * something good on this tab for visitors. Something fun so they sign up."). Beautify, not a redesign: the signed-in Me v2 look
 * (Bangkok sky hero, Kring blue + gold, no boxes) with:
 *  · the same glowing LeaderOrb, top-right: the weekly prize inside ("up to ฿1,200") and the live week countdown under it;
 *    a tap opens a read-only peek of the real weekly board (top 3 podium from m306 kr8_board_peek: face-checked public members only,
 *    [22 Dec: under the daily race the peek shows today's three top seats and prizes instead, see dailyPeek]
 *    first name + card photo + Rings + the seat's prize) and a blurred "Your spot?" row with the sign-up button;
 *  · "Your Kring card": the sign-up card (NeonCard) that fills in live as the visitor types a first name; the name waits on this phone
 *    and pre-fills the card step after sign-up;
 *  · today's real This or That (the landing's card): a tap opens the same face-reveal sheet (TwinJoinSheet, mounted by the app);
 *  · ONE sign-up button (the existing LINE / Google / email sheet). No "Saved 0" row, no member counts, no percentages.
 * One language at a time (en / th; other languages read English). The orb is the one glow on the page. Reduced motion: no animation.
 */
import { useBackLayerOver } from './backStack';
import { tx } from './tx';
import { gin } from './gettingIn';
import { cardDraft } from './cardDraft';
import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import './visitorMe.css';
import { LeaderOrb } from './V5Ret10';
import { NeonCard } from './V5KxCard';
import { TotTeaser, type TotPublic } from './tot2';
import { v5BoardPeek, type BoardPeek, type BoardPeekRow } from './v5Live';
import { d2CloseAt, d2On, useD2 } from './d2Switch';
import { D2_PRIZES } from './daily2';
import { kxRules } from './v5Kx';

type Tx = (en: string) => string;
type K = 'a' | 'b';
const T = {
  en: { hi: 'Look around, it’s free ✨', hiN: (n: string) => `Hey ${n}, look around, it’s free ✨`,   // 15 Dec proposal 11(b): no "peeking" (read as spying)
  race: 'This week’s prize race is on', prize: 'Win up to ฿1,200 a week + ฿60 a day',
    upto: 'up to', amt: '฿1,200', orbLabel: 'This week’s prize board', left: (d: number, h: number, m: number) => (d > 0 ? `${d}d ${h}h left` : h > 0 ? `${h}h ${m}m left` : `${Math.max(1, m)}m left`),
    ends: (d: number, h: number, m: number) => (d > 0 ? `Ends in ${d}d ${h}h` : h > 0 ? `Ends in ${h}h ${m}m` : `Ends in ${Math.max(1, m)}m`),
    card: 'Your Kring card', name: 'Type your first name', nameLbl: 'First name', line0: 'What do your friends call you?', line1: (n: string) => `Looking good, ${n} ✨ Join to make it yours`,
    cardSub: 'Win up to ฿1,200 a week + ฿60 a day', join: 'Join free · get my card', joinN: (n: string) => `Join free · get ${n}’s card`, how: 'LINE · Google · Email · 1 minute',
    tot: 'Play today’s This or That', board: 'This week’s top 3', rings: (n: number) => `${n} Rings`, member: 'Kring member', you: 'Your spot?', youS: 'Post Reels, collect Rings, climb',
    youBtn: 'Join free', top8: 'The top 8 win prizes every week', close: 'Close', s1: '', s2: '', s3: '' },
  th: { hi: 'เข้ามาดูได้ฟรี ✨', hiN: (n: string) => `หวัดดี ${n} เข้ามาดูได้ฟรีนะ ✨`, race: 'ศึกชิงรางวัลประจำสัปดาห์เริ่มแล้ว', prize: 'รับสูงสุด ฿1,200 ต่อสัปดาห์ + ฿60 ต่อวัน',
    upto: 'สูงสุด', amt: '฿1,200', orbLabel: 'บอร์ดรางวัลสัปดาห์นี้', left: (d: number, h: number, m: number) => (d > 0 ? `เหลือ ${d} วัน ${h} ชม.` : h > 0 ? `เหลือ ${h} ชม. ${m} นาที` : `เหลือ ${Math.max(1, m)} นาที`),
    ends: (d: number, h: number, m: number) => (d > 0 ? `ปิดบอร์ดอีก ${d} วัน ${h} ชม.` : h > 0 ? `ปิดบอร์ดอีก ${h} ชม. ${m} นาที` : `ปิดบอร์ดอีก ${Math.max(1, m)} นาที`),
    card: 'การ์ดกริ๊งของคุณ', name: 'พิมพ์ชื่อเล่นของคุณ', nameLbl: 'ชื่อเล่น', line0: 'เพื่อน ๆ เรียกคุณว่าอะไร?', line1: (n: string) => `ดูดีมาก ${n} ✨ สมัครแล้วการ์ดนี้เป็นของคุณ`,
    cardSub: 'รับสูงสุด ฿1,200 ต่อสัปดาห์ + ฿60 ต่อวัน', join: 'สมัครฟรี · รับการ์ดของฉัน', joinN: (n: string) => `สมัครฟรี · รับการ์ดของ ${n}`, how: 'LINE · Google · อีเมล · 1 นาที',
    tot: 'เล่น อันนี้หรืออันนั้น ของวันนี้', board: 'ท็อป 3 สัปดาห์นี้', rings: (n: number) => `${n} ริง`, member: 'สมาชิกกริ๊ง', you: 'ที่ของคุณล่ะ?', youS: 'ลงรีล เก็บริง ไต่อันดับ',
    youBtn: 'สมัครฟรี', top8: 'ท็อป 8 ได้รางวัลทุกสัปดาห์', close: 'ปิด', s1: '', s2: '', s3: '' },
};
/** 13 Dec (daily rules v2, fix 12): the daily race wording, only while kr8_rings_config.daily_rules_v2 = 1.
 *  22 Dec: the peek sheet too ("This week’s top 3" with the weekly ฿1,200 / ฿550 / ฿400 was still showing): its title and the three seats. */
const D2 = {
  en: { race: 'Today’s prize race is on', prize: 'Win up to ฿150 every day', amt: '฿150', orbLabel: 'Today’s prize race', cardSub: 'Win up to ฿150 every day', top8: '14 prizes every day · up to ฿150',
    board: 'Today’s race: top 3', s1: '1st place', s2: '2nd place', s3: '3rd place' },
  th: { race: 'แข่งชิงรางวัลวันนี้เริ่มแล้ว', prize: 'รับสูงสุด ฿150 ทุกวัน', amt: '฿150', orbLabel: 'แข่งชิงรางวัลวันนี้', cardSub: 'รับสูงสุด ฿150 ทุกวัน', top8: '14 รางวัลทุกวัน สูงสุด ฿150',
    board: 'ท็อป 3 วันนี้', s1: 'ที่ 1', s2: 'ที่ 2', s3: 'ที่ 3' },
};
export const vmTx = (lang: string) => { const b = lang === 'th' ? T.th : tx(T.en); return d2On() ? { ...b, ...(lang === 'th' ? D2.th : tx(D2.en)) } : b; };


/** the weekly board closes Monday 00:00 Bangkok = Sunday 17:00 UTC (kr8_week_start) */
export function weekEndAt(now: number): number {
  const d = new Date(now);
  let end = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + ((7 - d.getUTCDay()) % 7), 17, 0, 0);
  if (end <= now) end += 7 * 864e5;
  return end;
}
/** days / hours / minutes left (never negative) */
export function leftParts(end: number, now: number): [number, number, number] {
  const ms = Math.max(0, end - now);
  return [Math.floor(ms / 864e5), Math.floor((ms % 864e5) / 36e5), Math.floor((ms % 36e5) / 6e4)];
}
/** "$Jasmines$🌟" → "Jasmines": first word, letters and digits only, at most 18 characters */
export function peekName(n: string | null | undefined): string {
  return [...(String(n || '').replace(/\p{Extended_Pictographic}|\u{FE0F}|\u{200D}/gu, '').replace(/[^\p{L}\p{N}\p{M} .'-]/gu, '').trim().split(/\s+/)[0] || '')].slice(0, 18).join('');
}
const thb = (n: number) => `฿${Math.round(n).toLocaleString('en-US')}`;
/** 22 Dec: what the peek shows under the daily race: today's three top seats and their prizes, read from kr8_rings_rules
 *  (daily2_thb_1..3, the same settings the race pays from; open to signed-out visitors). The weekly board's faces, Rings and prizes
 *  (kr8_board_peek) are another race and are not shown. Today's racers themselves are members-only (kr8_race_v2), so the seats carry no faces. */
export function dailyPeek(rules: Record<string, number> | null | undefined): BoardPeek {
  return { ends_at: null, faces: false, top: [1, 2, 3].map((r) => ({ rank: r, rings: null, prize: Number(rules?.[`daily2_thb_${r}`]) > 0 ? Number(rules?.[`daily2_thb_${r}`]) : D2_PRIZES[r - 1], name: null, photo: null })) };
}

/** the visitor's typed name waits on this phone for the card step after sign-up (V5KxCard reads it once) */
export const VM_NAME = 'kr8_vm_name';
const readName = () => { try { return (localStorage.getItem(VM_NAME) || '').slice(0, 30); } catch { return ''; } };
const saveName = (v: string) => { try { if (v.trim()) localStorage.setItem(VM_NAME, v.slice(0, 30)); else localStorage.removeItem(VM_NAME); } catch { /* private */ } };

/** the live countdown: one tick a minute while the page is visible */
function useNow(): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    let t = 0;
    const tick = () => { setNow(Date.now()); };
    const start = () => { window.clearInterval(t); if (document.visibilityState !== 'hidden') { tick(); t = window.setInterval(tick, 30_000); } };
    start();
    document.addEventListener('visibilitychange', start);
    return () => { window.clearInterval(t); document.removeEventListener('visibilitychange', start); };
  }, []);
  return now;
}

const Medal = ({ r }: { r: number }) => <i className={`vm-md g${r}`} aria-hidden="true">{r}</i>;
function Seat(p: { lang: string; row: BoardPeekRow | null; rank: number }) {
  const t = vmTx(p.lang);
  const name = p.row ? peekName(p.row.name) : '';
  const face = !!(p.row && p.row.photo && name);
  return (
    <li className={`vm-seat r${p.rank}${face ? '' : ' lock'}`} data-rank={p.rank}>
      <span className="vm-av">
        {face ? <img src={p.row!.photo!} alt="" draggable={false} /> : <i className="vm-avl" aria-hidden="true" />}
        <Medal r={p.rank} />
      </span>
      <b className="vm-sn">{face ? name : p.row ? ([t.s1, t.s2, t.s3][p.rank - 1] || t.member) : '…'}</b>
      {p.row && p.row.rings != null ? <small className="vm-sr">{t.rings(p.row.rings)}</small> : null}
      {p.row && p.row.prize > 0 ? <em className="vm-sp">{thb(p.row.prize)}</em> : null}
    </li>
  );
}

/** Read-only board peek: top 3 podium (2 · 1 · 3), the countdown, a blurred "Your spot?" row with the one sign-up button. */
export function BoardPeekSheet(p: { lang: string; d: BoardPeek | null; loading: boolean; now: number; onJoin: () => void; onClose: () => void; joinLabel?: string }) {
  useBackLayerOver(true, p.onClose);
  const t = vmTx(p.lang);
  const end = d2On() ? d2CloseAt(p.now) : p.d?.ends_at ? Date.parse(p.d.ends_at) || weekEndAt(p.now) : weekEndAt(p.now);
  const [d, h, m] = leftParts(end, p.now);
  const at = (r: number) => p.d?.top.find((x) => x.rank === r) || null;
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') p.onClose(); };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  });
  const host = (typeof document !== 'undefined' && document.querySelector('.v8-app-root')) || null;
  const el = (
    <div className="r10-wrap vm-wrap" role="dialog" aria-modal="true" aria-labelledby="vmPeekH" lang={p.lang} onClick={(e) => e.stopPropagation()}>
      <div className="r10-dim" onClick={p.onClose} />
      <div className="r10-sheet vm-peek" id="vmPeek">
        <div className="r10-grab" />
        <button type="button" className="vm-x" aria-label={t.close} onClick={p.onClose}>
          <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" /></svg>
        </button>
        <header className="vm-ph">
          <h2 id="vmPeekH">{t.board}</h2>
          <p><span className="vm-clock" aria-hidden="true" />{t.ends(d, h, m)}</p>
        </header>
        <ol className={`vm-pod${p.loading ? ' load' : ''}`} aria-busy={p.loading}>
          {[2, 1, 3].map((r) => <Seat key={r} lang={p.lang} rank={r} row={at(r)} />)}
        </ol>
        <div className="vm-you" id="vmYou">
          <span className="vm-yav" aria-hidden="true"><i>?</i></span>
          <span className="vm-yt"><b>{t.you}</b><small>{t.youS}</small></span>
          <button type="button" className="vm-ybtn" id="vmPeekJoin" onClick={p.onJoin}>{p.joinLabel || t.youBtn}</button>
        </div>
        <p className="vm-top8">{t.top8}</p>
      </div>
    </div>
  );
  return host ? createPortal(el, host) : el;
}

export interface VisitorMeProps {
  lang: string; L: Tx; installSlot?: React.ReactNode; tot: TotPublic | null; /** 23 Dec: show the pick kept on this phone */ totKeep?: boolean;
  onSettings: () => void; onJoin: () => void; onTotPick: (k: K) => void;
  settingsLabel: string;
  /** signed in, no card yet: finish the card, never "join" */
  finish?: boolean;
}

export function VisitorMe(p: VisitorMeProps) {
  const d2 = useD2();
  const t = vmTx(p.lang);
  const now = useNow();
  const [name, setName] = useState(() => (p.finish ? cardDraft()?.name : '') || readName());
  const g = gin(p.lang);
  const [peek, setPeek] = useState<BoardPeek | null>(null);
  const [peekLoading, setPeekLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const asked = useRef(false);
  const [rules, setRules] = useState<Record<string, number> | null>(null);
  const load = () => {
    if (asked.current) return;
    if (d2On()) { setPeekLoading(false); return; }   // 22 Dec: the daily race does not show the weekly board; its seats come from the rules below
    asked.current = true;
    void v5BoardPeek().then((d) => { setPeek(d); setPeekLoading(false); }).catch(() => setPeekLoading(false));
  };
  useEffect(() => { load(); }, [d2]);   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (d2) void kxRules().then((r) => setRules(r || null)).catch(() => undefined); }, [d2]);
  const end = d2 ? d2CloseAt(now) : peek?.ends_at ? Date.parse(peek.ends_at) || weekEndAt(now) : weekEndAt(now);
  const [d, h, m] = leftParts(end, now);
  const first = name.trim().split(/\s+/)[0] || '';
  const base = (import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL || '/app/';
  const join = () => { setOpen(false); p.onJoin(); };
  const draftPhoto = p.finish ? cardDraft()?.photo || null : null;
  return (
    <div className="m2 m3 vm" id="vmeRoot" lang={p.lang === 'th' ? 'th' : 'en'}>
      <header className="m3-hero vm-hero">
        <span className="m3-sky" aria-hidden="true" style={{ backgroundImage: `url('${base}media/places/rv4-me-sky.jpg')` }} />
        <LeaderOrb lang={p.lang} verified={false} rank={null} need={null} nextRank={null}
          visitor={{ upto: t.upto, amt: t.amt, left: t.left(d, h, m), label: t.orbLabel }}
          onOpen={() => { load(); setOpen(true); }} onFace={() => setOpen(true)} onWarm={load} />
        <div className="m2-top">
          <span className="m2-inst">{p.installSlot}</span>
          <button type="button" className="m2-ic" id="meSettings" aria-label={p.settingsLabel} onClick={p.onSettings}>
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><circle cx="12" cy="12" r="3" /><path d="M12 2.8v2.4M12 18.8v2.4M4.2 4.2l1.7 1.7M18.1 18.1l1.7 1.7M2.8 12h2.4M18.8 12h2.4M4.2 19.8l1.7-1.7M18.1 5.9l1.7-1.7" strokeLinecap="round" /></svg>
          </button>
        </div>
        <div className="m3-id vm-id">
          <h1 id="vmHi">{first ? t.hiN(first) : t.hi}</h1>
          <button type="button" className="m3-board vm-board" id="vmBoard" onClick={() => { load(); setOpen(true); }}>
            <b>{t.race}</b>
            <span className="m3-prize">{t.prize} ›</span>
          </button>
        </div>
      </header>

      <section className="vm-cardsec" aria-labelledby="vmCardH">
        <h2 className="vm-h" id="vmCardH">{t.card}</h2>
        <div className="vm-card">
          <NeonCard L={p.L} photo={draftPhoto} name={first} level={1} no={null} size="mint" sub={t.cardSub} />
        </div>
        {p.finish ? (
          <button type="button" className="m3-cta vm-cta" id="meFinishCard" onClick={join}>
            <b>{g.finishCard}</b>
          </button>
        ) : (<>
          <label className="vm-in">
            <span className="vm-sr-only">{t.nameLbl}</span>
            <input id="vmName" maxLength={30} autoComplete="given-name" enterKeyHint="done" value={name} placeholder={t.name}
              onChange={(e) => { setName(e.target.value); saveName(e.target.value); }}
              onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }} />
          </label>
          <p className="vm-line" aria-live="polite">{first ? t.line1(first) : t.line0}</p>
          <button type="button" className="m3-cta vm-cta" id="guestSignInBtn" onClick={join}>
            <b>{first ? t.joinN(first) : t.join}</b><small>{t.how}</small>
          </button>
        </>)}
      </section>

      {p.tot && !p.finish ? (
        <section className="vm-tot" id="vmTot" aria-label={t.tot}>
          <TotTeaser lang={p.lang} d={p.tot} compact id="vmTotCard" onPick={p.onTotPick} keep={p.totKeep} />
        </section>
      ) : null}

      {open ? <BoardPeekSheet lang={p.lang} d={d2 ? dailyPeek(rules) : peek} loading={d2 ? false : peekLoading} now={now} onJoin={join} joinLabel={p.finish ? g.finishBtn : undefined} onClose={() => setOpen(false)} /> : null}
    </div>
  );
}
