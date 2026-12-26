/**
 * Ask BKK (founder-approved "Screen 2", 16 Nov): the plain Twitter-style timeline under Feed › Ask BKK,
 * the full thread (best answer first) and the Ask sheet. Look copied from ask2/final.html screens 02–04.
 * No explainer text anywhere. Every visible word goes through L().
 */
import { tx, txLang } from './tx';
import { openSafe } from './safeAct';
import { deleteMyWords, delWordsTx } from './delPost';
import { useBackLayerOver } from './backStack';
import { askDraftClear, askDraftRead } from './waves/askDraft';
import { funnel } from './waves/funnel';
import './waves/waves.css';
import { v5LogClient } from './v5Live';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import './askThai.css';
import './rv3ask.css';
import './askChat.css';
import { BestPostLine } from './bestLine';
import {
  ASK_MAX_Q, ASK_MAX_TEXT, chatOrder, checkAskFile, fmtCount, nextVote,
  type AskAnswer, type AskApi, type AskPerson, type AskQuestion, type AskReportReason, type AskThreadData,
} from './askThai';
import { initialAvatar } from './v8Data';
import { AskText } from './askTr';
import { lineOut, withRef } from './invite';
// 0185: share-an-answer card, rich replies (big emoji, photo check), quick reactions
import { AnswerShareSheet, EmojiGrid, MediaNote, ReactBar, applyReact, askCheckPhoto, askReact, askShareShort, bigEmoji, nextReact, useLongPress, type React4 } from './askRich';
import { postAgo } from './postTime';
import { tasksToday } from './v5Tasks';

/** 22 Nov (founder): the daily "answer a question" task (+3) counts a top-level answer of at least kr8_rcfg('task_ask_min_chars', 15)
 *  characters that is not a word-for-word copy of another answer. The composer says so while typing; the number follows the server
 *  (min_chars from kr8_tasks_today, remembered once read). One language at a time: Thai mode Thai, every other mode English. */
let askMinChars = 15;
/** 5 Dec (iPhone QA #14): the last Ask BKK list, shown at once on the next open */
const ASK_LAST_KEY = 'kr8_ask_last_v1';
export const askChars = (s: string) => [...s.trim()].length;
const askNorm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ');
export function askTaskHint(th: boolean, n: number, min: number): string {
  // 8 Dec one-build (server list): an answer of 15+ characters pays +3 (the daily Ask task); a member back pays +2 on a 30+ character answer
  if (rv7On()) {
    const back = 30;
    if (n >= back) return th ? '✓ นับภารกิจ +3 ริง · สมาชิกโหวตคำตอบนี้ได้ โหวตละ +2 ริง' : tx('✓ Counts for +3 Rings · members can back it: +2 Rings each');
    if (n >= min) return th ? `✓ นับภารกิจ +3 ริง · เขียนถึง ${back} ตัวอักษร ให้สมาชิกโหวตได้ (โหวตละ +2 ริง)` : tx("✓ Counts for +3 Rings · write {0}+ so members can back it (+2 Rings each)", back);
    return th ? `+3 ริง เมื่อตอบอย่างน้อย ${min} ตัวอักษร (${n}/${min})` : tx("+3 Rings for an answer of {0}+ characters ({1}/{2})", min, n, min);
  }
  // m227: 15+ counts for the task; 40+ is in the running for today's Ask BKK award
  if (n >= AWARD_MIN) return th ? `✓ นับภารกิจ +3 ริง · ${r10Tx('th').awOk}` : tx("✓ Counts for +3 Rings · {0}", r10Tx('en').awOk);
  if (n >= min) return th ? `✓ นับภารกิจ +3 ริง · ${r10Tx('th').awNudge}` : tx("✓ Counts for +3 Rings · {0}", r10Tx('en').awNudge);
  return th ? `ตอบอย่างน้อย ${min} ตัวอักษร + บอกว่าทำไม เพื่อรับ +3 ริง (${n}/${min})` : tx("Write at least {0} characters + say why to get +3 Rings ({1}/{2})", min, n, min);
}

import { askRude, awardStore, AWARD_MIN, r10Tx } from './ret10';
import { AskAwardLine } from './V5Ret10';
import { rv7On } from './revamp7';
type LFn = (en: string) => string;
/** A server refusal the member can act on (ghost mode, too many posts, banned words, no card) gets its own message;
 *  anything else keeps the plain fallback. */
const ASK_ERR: Record<string, string> = {
  GHOST: 'This account is paused. Please use your main Kring account.',
  SLOW_DOWN: 'Slow down a little and try again soon.',
  BAD_TEXT: 'Keep it short, with no phone numbers, links or LINE IDs.',
  NO_CARD: 'Make your Kring card first.',
  VERIFY_FIRST: 'Verify your face in 10 seconds to post and chat. One person, one account.',
};
export function askErrText(L: LFn, e: unknown, fallback: string): string {
  const m = /KR8_([A-Z_]+)/.exec(String((e as { message?: string } | null)?.message ?? e ?? ''));
  return L((m && ASK_ERR[m[1]]) || fallback);
}

const Ic: React.FC<{ d: string; s?: number; className?: string }> = ({ d, s = 22, className }) => (
  <svg className={`at-ic ${className || ''}`} viewBox="0 0 24 24" width={s} height={s} aria-hidden="true"><path d={d} /></svg>
);
const IC = {
  ask: 'M4 5h16v11H9l-5 4zM10.2 8.6a1.9 1.9 0 113 1.5c-.7.4-1.2.8-1.2 1.6M12 13.6v.1',
  back: 'M15 5l-7 7 7 7',
  share: 'M12 3v13M7 8l5-5 5 5M5 14v6h14v-6',
  x: 'M6 6l12 12M18 6L6 18',
  pin: 'M12 21s-6-5.6-6-10.5A6 6 0 0118 10.5C18 15.4 12 21 12 21zM12 8.3a2.2 2.2 0 100 4.4 2.2 2.2 0 000-4.4z',
  send: 'M5 12h13M13 6l6 6-6 6',
  more: 'M5 12h.01M12 12h.01M19 12h.01',
  up: 'M6 14l6-6 6 6',
  chat: 'M5 6h14v9H10l-4 3.5V15H5z',
  photo: 'M4 6h16v12H4zM8.5 10.5a1.5 1.5 0 100-.01M20 15l-5-5-8 8',
  smile: 'M12 3a9 9 0 100 18 9 9 0 000-18zM8.5 14.5s1.2 1.8 3.5 1.8 3.5-1.8 3.5-1.8M9 9.5h.01M15 9.5h.01',
  pen: 'M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4',
};

/** ⋯ → Report → reason (same reasons and words as the Reel report). 'block' also blocks the person. */
const REPORT_REASONS: [AskReportReason, string][] = [
  ['spam', 'Spam or scam'],
  ['unsafe', 'Unsafe, adult or harassment'],
  ['block', 'Block this person'],
];
export const AskReportSheet: React.FC<{ L: LFn; onPick: (r: AskReportReason) => void; onClose: () => void }> = ({ L, onPick, onClose }) => {
  useBackLayerOver(true, onClose);
  const [step, setStep] = useState<'menu' | 'why'>('menu');
  return (
    <div className="at-sheet-bg" role="presentation" onClick={onClose}>
      <div className="at-sheet" role="dialog" aria-label={step === 'menu' ? L('More') : L('Report')} onClick={(e) => e.stopPropagation()}>
        {step === 'menu' ? (
          <button type="button" className="at-sheet-row danger" data-ask-report="open" onClick={() => setStep('why')}>⚑ {L('Report')}</button>
        ) : (
          <>
            <p className="at-sheet-q">{L('Why are you reporting it?')}</p>
            {REPORT_REASONS.map(([r, label]) => (
              <button type="button" key={r} className={`at-sheet-row${r === 'block' ? ' danger' : ''}`} data-reason={r} onClick={() => (r === 'block' ? openSafe({ name: '', block: () => onPick(r) }) : onPick(r))}>{L(label)}</button>
            ))}
          </>
        )}
        <button type="button" className="at-sheet-row at-sheet-x" onClick={onClose}>{L('Close')}</button>
      </div>
    </div>
  );
};
/** 24 Dec: my own answer / reply: one item, then a small confirm in the same sheet */
const DelSheet: React.FC<{ onYes: () => void; onClose: () => void }> = ({ onYes, onClose }) => {
  useBackLayerOver(true, onClose);
  const [sure, setSure] = useState(false); const w = delWordsTx(txLang());
  return (
    <div className="at-sheet-bg" role="presentation" onClick={onClose}>
      <div className="at-sheet" role="dialog" aria-label={w.del} onClick={(e) => e.stopPropagation()}>
        {sure ? <p className="at-sheet-q">{w.q}</p> : null}
        <button type="button" className="at-sheet-row danger" data-ask-del={sure ? 'yes' : 'open'} onClick={() => (sure ? onYes() : setSure(true))}>{w.del}</button>
        <button type="button" className="at-sheet-row at-sheet-x" onClick={onClose}>{w.cancel}</button>
      </div>
    </div>
  );
};
const MoreBtn: React.FC<{ L: LFn; onClick: () => void; id: string }> = ({ L, onClick, id }) => (
  <button type="button" className="at-more" aria-label={L('More')} data-ask-more={id} onClick={onClick}><Ic d={IC.more} s={20} /></button>
);

/** 21 Nov: one short post time everywhere (postTime.ts): now · 5m · 3h · 2d · 21 Nov / เมื่อกี้ · 5 นาที · 3 ชม. · 2 วัน · 21 พ.ย. */
export function askTime(_L: LFn, iso: string): string {
  return postAgo(iso);
}

/** T301-015: an image URL that is checked first; null while loading or when it fails (no blank dark boxes or circles). */
function useImgOk(url: string | null | undefined): string | null {
  const [ok, setOk] = useState<string | null>(url && url.startsWith('data:') ? url : null);
  useEffect(() => {
    if (!url) { setOk(null); return; }
    if (url.startsWith('data:')) { setOk(url); return; }
    let gone = false;
    const im = new Image();
    im.onload = () => { if (!gone) setOk(url); };
    im.onerror = () => { if (!gone) setOk(null); };
    im.src = url;
    return () => { gone = true; };
  }, [url]);
  return ok;
}
const Av: React.FC<{ p: AskPerson; s: number }> = ({ p, s }) => {
  const ok = useImgOk(p.photo);
  return <span className="at-av" style={{ width: s, height: s, backgroundImage: `url("${ok || initialAvatar(p.name || '?')}")` }} aria-hidden="true" />;
};
/** question / answer photo: shown only once it really loaded */
const Media: React.FC<{ m: { url: string; gif?: boolean }; cls: string }> = ({ m, cls }) => {
  const ok = useImgOk(m.url);
  return ok ? <div className={`${cls}${m.gif ? ' gif' : ''}`} style={{ backgroundImage: `url("${ok}")` }} /> : null;
};
const Badge: React.FC<{ L: LFn }> = ({ L }) => <span className="at-badge">{L('Kring Local')}</span>;
/** 0073: the Kring Team account: "Kring Team · Official" instead of the BKK Local badge */
const Official: React.FC<{ L: LFn }> = ({ L }) => <span className="at-badge at-official" data-official="1">{L('Official')}</span>;
const who = (p: AskPerson, L: LFn) => (p.official ? <Official L={L} /> : p.local ? <Badge L={L} /> : null);
/** 20 Nov (founder): a member's name / photo opens their profile (the Kring Team opens its official card); 44 px tap area */
const PersonCtx = React.createContext<((p: AskPerson) => void) | null>(null);
const PersonBtn: React.FC<{ p: AskPerson; className?: string; children: React.ReactNode }> = ({ p, className, children }) => {
  const open = React.useContext(PersonCtx);
  if (!open || !p.id) return <span className={className}>{children}</span>;
  return (
    <button type="button" className={`at-pbtn${className ? ` ${className}` : ''}`} data-person={p.id} aria-label={p.name}
      onClick={(e) => { e.stopPropagation(); open(p); }}>{children}</button>
  );
};

/** Photo / GIF / emoji pickers shared by the answer bar and the Ask sheet */
function useMedia(onErr: (m: string) => void, L: LFn) {
  const [file, setFile] = useState<File | null>(null);
  const [url, setUrl] = useState('');
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);
  const pick = (f: File | null | undefined) => {
    if (!f) return;
    const bad = checkAskFile(f);
    if (bad) { onErr(bad === 'size' ? L('Photo is too big · up to 5 MB') : L('Use a photo or GIF')); return; }
    setFile(f);
    setUrl(URL.createObjectURL(f));
  };
  const clear = () => { setFile(null); setUrl(''); };
  return { file, url, pick, clear };
}

// ───────────────────────── timeline ─────────────────────────
/** rv4 (founder pick Ask A, "but make page more vibrant"): every question sits over a real Bangkok street photo (Kring's own
 *  place photos, picked from the question id so it never jumps) with a colour tint that changes card to card. No boxes. */
const RV4_SCENES = ['charoen-krung', 'khao-san-road', 'siam-square', 'thonglor', 'sampeng-lane', 'lhong-1919', 'asiatique-the-riverfront', 'talat-phlu',
  'phra-athit-road', 'silom-road', 'ekkamai', 'giant-swing', 'chatuchak-weekend-market', 'pak-khlong-talat'];
const RV4_TINTS = ['pk', 'bl', 'gd', 'tl'];
function rv4Pick(id: string): { scene: string; tint: string } {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return { scene: RV4_SCENES[h % RV4_SCENES.length], tint: RV4_TINTS[(h >>> 4) % RV4_TINTS.length] };
}
/** 21 Nov: join the parts that exist with " · " (never a leading, trailing or double dot) */
function dots(parts: React.ReactNode[], tag?: boolean): React.ReactNode {
  const xs = parts.filter((x) => x !== null && x !== undefined && x !== false && x !== '');
  return xs.map((x, i) => <React.Fragment key={i}>{i > 0 ? (tag ? <i aria-hidden="true">·</i> : ' · ') : null}{x}</React.Fragment>);
}
const RV4_BASE = ((import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL || '/app/');
const Post: React.FC<{ q: AskQuestion; L: LFn; onOpen: () => void; onAnswer: () => void; onVote: (v: 1) => void; onShare: () => void; areaLabel: (a: string) => string }> = ({ q, L, onOpen, onAnswer, onVote, onShare, areaLabel }) => {
  const pick = rv4Pick(q.id);
  return (
  <article className={`at-tw rva-card rv4-q t-${pick.tint}`} data-ask-id={q.id}>
    <span className="rv4-scene" aria-hidden="true" style={{ backgroundImage: `url('${RV4_BASE}media/places/${pick.scene}.jpg')` }} />
    <div className="rva-who rv4-qwho">
      <PersonBtn p={q.by} className="at-pq"><Av p={q.by} s={22} /><b className="at-pnm">{q.by.name}</b></PersonBtn>
      <span className="rva-meta">{dots([q.by.official ? <Official L={L} /> : q.by.local ? <em>{L('Kring Local')}</em> : null, areaLabel(q.area), askTime(L, q.at)])}</span>
    </div>
    <button type="button" className="at-tw-open" onClick={onOpen}>
      <AskText L={L} kind="q" id={q.id} text={q.body} className="at-tw-q" />
      {q.media && <Media m={q.media} cls="at-tw-img" />}
    </button>
    {q.top && (
        <div className="at-tw-ans rv4-ans">
          {/* 20 Nov: the answerer's photo opens their profile; the bubble opens the thread */}
          <PersonBtn p={q.top.by} className="at-pav"><Av p={q.top.by} s={40} /></PersonBtn>
          <button type="button" className="rv4-bub at-bubbtn" onClick={onOpen}>
            {q.top.body && <AskText L={L} kind="a" id={q.top.id} text={q.top.body} className="t" wrap={(t) => `“${t}”`} />}
            {/* 21 Nov (founder): name · ▲ votes only; the BKK Local badge already shows at the card top */}
            <div className="h">{dots([<b>{q.top.by.name}</b>, q.top.by.official ? <Official L={L} /> : null,
              q.top.score > 0 ? <span className="rv4-up"><Ic d={IC.up} s={12} />{fmtCount(q.top.score)}</span> : null], true)}</div>
          </button>
        </div>
    )}
    <div className="at-tw-f">
      <button type="button" className={`rva-vote${q.myVote === 1 ? ' on' : ''}`} aria-label={`${fmtCount(q.score)} ${L('Upvote')}`} aria-pressed={q.myVote === 1} onClick={() => onVote(1)}><Ic d={IC.up} s={18} />{q.score > 0 ? fmtCount(q.score) : null /* Android QA #27: no "0" */}</button>
      <button type="button" className="rva-cnt" aria-label={`${fmtCount(q.answers)} ${L('Answers')}`} onClick={onOpen}>{q.answers === 1 ? L('1 answer') : L('{0} answers').replace('{0}', fmtCount(q.answers))}</button>
      <button type="button" className="rva-share" aria-label={L('Share')} onClick={onShare}><Ic d={IC.share} s={17} /></button>
      <button type="button" className="rva-ans" data-ask-answer={q.id} onClick={onAnswer}>{L('Answer')}</button>
    </div>
  </article>
  );
};

// ───────────────────────── thread (screen 03) ─────────────────────────
const VoteRow: React.FC<{ L: LFn; score: number; my: -1 | 0 | 1; onVote: (v: -1 | 1) => void; hot?: boolean }> = ({ L, score, my, onVote, hot }) => (
  <span className={`at-votes${my ? ' voted' : ''}${hot ? ' hot' : ''}`}>
    <button type="button" className={my === 1 ? 'on' : ''} aria-label={L('Upvote')} aria-pressed={my === 1} onClick={() => onVote(1)}>▲</button>
    <b>{score !== 0 ? fmtCount(score) : ''}</b>
    <button type="button" className={my === -1 ? 'on' : ''} aria-label={L('Downvote')} aria-pressed={my === -1} onClick={() => onVote(-1)}>▼</button>
  </span>
);

const Thread: React.FC<{
  L: LFn; api: AskApi; id: string; me: AskPerson | null; areaLabel: (a: string) => string;
  onClose: () => void; onShare: (q: AskQuestion) => void; need: (after: () => void) => void; toast: (m: string) => void; onChanged: (q: AskQuestion) => void;
  onReportedQ: (id: string) => void;
  /** rv3: opened from a card's "Answer" button → the answer box gets focus once the thread is on screen */
  focusAnswer?: boolean;
  /** 0185: the sharer's invite code on the answer's /q/ link */
  refCode?: string;
  /** m214: "Also answered this" */
  alikeSlot?: (questionId: string) => React.ReactNode;
}> = ({ L, api, id, me, areaLabel, onClose, onShare, need, toast, onChanged, onReportedQ, focusAnswer, refCode, alikeSlot }) => {
  const [rep, setRep] = useState<{ kind: 'q' | 'a'; id: string } | null>(null);
  const report = (r: AskReportReason) => {
    const target = rep;
    setRep(null);
    if (!target) return;
    need(() => {
      api.report(target.kind, target.id, r).then(() => {
        toast(L('Thanks · we’ll check it. You won’t see it again.'));
        if (target.kind === 'q') { onReportedQ(target.id); return; }
        setData((d) => (d ? { ...d, answers: d.answers.filter((x) => x.id !== target.id && x.parentId !== target.id) } : d));
      }).catch((e) => toast(askErrText(L, e, 'Something went wrong')));
    });
  };
  const mine = (p: AskPerson) => !!me && p.id === me.id;
  const [delId, setDelId] = useState<string | null>(null);
  const delMine = () => {
    const id2 = delId; setDelId(null); if (!id2) return; const w = delWordsTx(txLang());
    deleteMyWords('answer', id2).then(() => {
      setData((d) => (d ? { ...d, answers: d.answers.filter((x) => x.id !== id2 && x.parentId !== id2) } : d));
      setReplyTo(null); toast(w.done); load();
    }).catch(() => toast(w.fail));
  };
  const [data, setData] = useState<AskThreadData | null>(null);
  const [err, setErr] = useState(false);
  const [text, setText] = useState('');
  const [replyTo, setReplyTo] = useState<AskAnswer | null>(null);
  const [emoji, setEmoji] = useState(false);
  const [busy, setBusy] = useState(false);
  const media = useMedia(toast, L);
  const photoIn = useRef<HTMLInputElement>(null);
  const gifIn = useRef<HTMLInputElement>(null);
  const inp = useRef<HTMLInputElement>(null);
  const rechecked = useRef(false);
  useEffect(() => { if (me && api.mode() === 'live') void tasksToday().then((d) => { const m = d?.tasks?.find((x) => x.id === 'ask')?.min_chars; if (m && m > 0) askMinChars = m; }).catch(() => undefined); }, [me?.id]);   // eslint-disable-line react-hooks/exhaustive-deps
  const load = useCallback(() => {
    setErr(false);
    api.thread(id).then((d) => {
      setData(d); onChanged(d.q);
      // 0185: my photo still waiting for its check (app closed early, AWS busy) → ask the checker again, once per open
      const wait = d.answers.filter((x) => x.mediaCheck === 'pending');
      if (wait.length && !rechecked.current && api.mode() === 'live') {
        rechecked.current = true;
        void Promise.all(wait.map((x) => askCheckPhoto(x.id))).then((r) => { if (r.some((v) => v !== 'pending')) load(); });
      }
    }).catch(() => setErr(true));
  }, [api, id, onChanged]);
  useEffect(load, [load]);
  const [reactOpen, setReactOpen] = useState<string | null>(null);
  const [shareA, setShareA] = useState<AskAnswer | null>(null);
  const react = (a: AskAnswer, e: React4) => need(() => {
    if (!data) return;
    const cur = (a.myReact || null) as React4 | null;
    const nx = nextReact(cur, e);
    setData((d) => (d ? { ...d, answers: d.answers.map((x) => (x.id === a.id ? { ...x, myReact: nx, reacts: applyReact(x.reacts || {}, cur, nx) } : x)) } : d));
    if (api.mode() !== 'live') return;
    askReact(a.id, nx)
      .then((r) => setData((d) => (d ? { ...d, answers: d.answers.map((x) => (x.id === a.id ? { ...x, myReact: r.mine, reacts: r.reacts || {} } : x)) } : d)))
      .catch((err) => toast(askErrText(L, err, 'Something went wrong')));
  });
  const shareLinkFor = useCallback(async (aid: string) => {
    const origin = typeof location !== 'undefined' ? location.origin : 'https://kringapp.com';
    const short = api.mode() === 'live' ? await askShareShort(aid) : 'demo7q2';
    return `${origin}/q/${short}${refCode ? `?ref=${encodeURIComponent(refCode)}` : ''}`;
  }, [api, refCode]);
  const shareGet = useCallback(() => (shareA ? shareLinkFor(shareA.id) : Promise.reject(new Error('none'))), [shareA, shareLinkFor]);
  // 8 Dec waves: an answer typed on the public Ask BKK web page waits in localStorage (kr_ask_draft): fill it in once, one tap posts it
  const [fromWeb, setFromWeb] = useState(false);
  const draftTried = useRef(false);
  useEffect(() => {
    if (draftTried.current || !data || !me) return;
    draftTried.current = true;
    const d = askDraftRead();
    if (!d || d.qid !== id) return;
    if (data.answers.some((x) => mine(x.by))) { askDraftClear(); return; }   // already answered it: never post twice
    setText(d.text.slice(0, ASK_MAX_TEXT)); setFromWeb(true);
    funnel(v5LogClient, 'draft_filled', undefined, false);
  }, [data, me]);   // eslint-disable-line react-hooks/exhaustive-deps
  const focused = useRef(false);
  useEffect(() => {
    if (focusAnswer && data && me && !focused.current) { focused.current = true; setTimeout(() => inp.current?.focus(), 60); }
  }, [focusAnswer, data, me]);

  const voteQ = (tap: -1 | 1) => need(() => {
    if (!data) return;
    const v = nextVote(data.q.myVote, tap);
    const q = { ...data.q, myVote: v, score: data.q.score + v - data.q.myVote };
    setData({ ...data, q });
    onChanged(q);
    api.vote('q', q.id, v).catch((e) => toast(askErrText(L, e, 'Something went wrong')));
  });
  const voteA = (a: AskAnswer, tap: -1 | 1) => need(() => {
    if (!data) return;
    const v = nextVote(a.myVote, tap);
    setData({ ...data, answers: data.answers.map((x) => (x.id === a.id ? { ...x, myVote: v, score: x.score + v - x.myVote } : x)) });
    api.vote('a', a.id, v).catch((e) => toast(askErrText(L, e, 'Something went wrong')));
  });
  const [kindAsk, setKindAsk] = useState(false);
  const awards = awardStore.use(api.mode() === 'live');
  const awardOf = (id: string) => (awards || []).find((x) => x.answer_id === id)?.kind;
  const send = (force = false) => need(async () => {
    if (!data || busy || (!text.trim() && !media.file)) return;
    // m227: a light kindness check (insults only); the member can still post
    if (!force && askRude(text)) { setKindAsk(true); return; }
    setKindAsk(false);
    setBusy(true);
    try {
      const hadFile = !!media.file;
      const sentText = text.trim(); const topLevel = !replyTo;
      const dup = topLevel && !!sentText && data.answers.some((a) => !mine(a.by) && askNorm(a.body || '') === askNorm(sentText));
      const aid = await api.answer(data.q.id, replyTo ? replyTo.parentId || replyTo.id : null, text.slice(0, ASK_MAX_TEXT), media.file);

      if (fromWeb) { askDraftClear(); setFromWeb(false); funnel(v5LogClient, 'draft_posted', undefined, false); v5LogClient('funnel', 'join_complete', 'ask_web'); window.setTimeout(onClose, 900); }
      setText(''); media.clear(); setReplyTo(null); setEmoji(false);
      load();
      if (topLevel && api.mode() === 'live' && (askChars(sentText) < askMinChars || dup)) {
        void tasksToday().then((d) => {
          const t = d?.tasks?.find((x) => x.id === 'ask');
          if (t?.min_chars) askMinChars = t.min_chars;
          if (t && !t.done && !t.claimed) toast(askTh ? 'คำตอบสั้นไปนิด ยังไม่นับภารกิจ เขียนเพิ่มอีกนิดนะ' : tx('A bit short, so it doesn’t count for the task yet. Add a little more!'));
        }).catch(() => undefined);
      }
      // 0185: the photo / GIF stays hidden from others until the automatic check passes (the author sees "Checking photo…")
      if (hadFile && aid && api.mode() === 'live') void askCheckPhoto(aid).then((v) => { if (v !== 'pending') load(); });
    } catch (e) {
      toast(askErrText(L, e, 'Couldn’t post · try again'));
    } finally {
      setBusy(false);
    }
  });
  const q = data?.q;
  const answers = data ? data.answers : [];   // order is fixed when the thread loads, so a vote never makes rows jump
  // 13 Dec group chat: open at the newest message (bottom), and go back there after my own answer arrives
  const scroller = useRef<HTMLDivElement>(null);
  const seenN = useRef(-1);
  useEffect(() => {
    if (!data) return;
    const n = data.answers.length;
    const first = seenN.current < 0;
    const grew = n > seenN.current && seenN.current >= 0 && data.answers.some((a) => mine(a.by) && Date.now() - Date.parse(a.at) < 120000);
    seenN.current = n;
    if (!n || !(first || grew)) return;
    const el = scroller.current; if (!el) return;
    requestAnimationFrame(() => { el.scrollTop = el.scrollHeight; });
  }, [data]);   // eslint-disable-line react-hooks/exhaustive-deps
  const canSend = !!(text.trim() || media.file);
  const askTh = /[\u0E00-\u0E7F]/.test(L('Add an answer'));
  const nChars = askChars(text);

  return (
    <div className="at-page at-thread" role="dialog" aria-label={L('Ask BKK')}>
      <div className="at-top">
        <button type="button" className="at-iconbtn" aria-label={L('Back')} onClick={onClose}><Ic d={IC.back} /></button>
        {q && <button type="button" className="at-iconbtn at-r" aria-label={L('Share')} onClick={() => onShare(q)}><Ic d={IC.share} /></button>}
        {q && !mine(q.by) && <button type="button" className="at-iconbtn" aria-label={L('More')} data-ask-more={q.id} onClick={() => setRep({ kind: 'q', id: q.id })}><Ic d={IC.more} /></button>}
      </div>
      <div className="at-scroll" ref={scroller}>
        {err && <button type="button" className="at-retry" onClick={load}>{L('Try again')}</button>}
        {/* 30 Nov (live audit): a quiet skeleton while the thread loads, never a blank page */}
        {!q && !err ? (
          <div className="at-q at-load" aria-busy="true" id="atThreadLoading">
            {[100, 92, 70].map((w, i) => <i key={i} style={{ display: 'block', height: i === 0 ? 22 : 14, width: `${w}%`, margin: i === 0 ? '18px 0 12px' : '0 0 10px', borderRadius: 8, background: 'rgba(255,255,255,.1)' }} />)}
            {[0, 1, 2].map((k) => <div key={k} style={{ display: 'flex', gap: 10, margin: '22px 0 0' }}><i style={{ flex: 'none', width: 28, height: 28, borderRadius: '50%', background: 'rgba(255,255,255,.1)' }} />
              <span style={{ flex: 1 }}><i style={{ display: 'block', height: 12, width: '40%', borderRadius: 6, background: 'rgba(255,255,255,.1)', marginBottom: 8 }} /><i style={{ display: 'block', height: 12, width: '88%', borderRadius: 6, background: 'rgba(255,255,255,.08)' }} /></span></div>)}
          </div>
        ) : null}
        {q && (
          <div className="at-q">
            <div className="rva-who">
              <PersonBtn p={q.by}><Av p={q.by} s={40} /></PersonBtn>
              <div className="rva-whot">
                <div className="rva-nm"><PersonBtn p={q.by}><b>{q.by.name}</b></PersonBtn>{who(q.by, L)}</div>
                <span className="rva-meta">{areaLabel(q.area)} · {askTime(L, q.at)}</span>
              </div>
            </div>
            <AskText L={L} kind="q" id={q.id} text={q.body} as="h1" toggle />
            {q.details && <AskText L={L} kind="qd" id={q.id} text={q.details} as="p" toggle />}
            {q.media && <Media m={q.media} cls="img" />}
            <div className="qa">
              <VoteRow L={L} score={q.score} my={q.myVote} onVote={voteQ} hot />
              <span className="rva-cnt"><Ic d={IC.chat} s={17} />{answers.length === 1 ? L('1 answer') : L('{0} answers').replace('{0}', fmtCount(answers.length))}</span>
            </div>
          </div>
        )}
        {q && alikeSlot && answers.some((a) => !a.parentId && mine(a.by)) ? alikeSlot(q.id) : null}
        {/* 13 Dec (founder): the answers are a group chat. Oldest first, newest at the bottom next to the reply box; my own on the right.
            A reply quotes who it answers. Same data, same actions (vote, reply, react, share, report) under each bubble. */}
        {answers.length ? <div className="at-chat" id="askChat">{chatOrder(answers).map((a) => {
          const own = mine(a.by);
          const parent = a.parentId ? answers.find((x) => x.id === a.parentId) : null;
          return (
          <AnswerRow key={a.id} className={`at-c at-cb${own ? ' me' : ''}${a.parentId ? ' reply' : ''}`} id={a.id} onLong={() => setReactOpen(a.id)}>
            {own ? null : <PersonBtn p={a.by} className="at-cb-av"><Av p={a.by} s={32} /></PersonBtn>}
            <div className="at-cb-col">
              <div className="h">
                {own ? <b className="at-cb-me">{L('You')}</b> : <PersonBtn p={a.by} className="at-pa">{a.by.name}</PersonBtn>}
                {own ? null : a.by.official || a.by.local ? who(a.by, L) : <small>· {L('traveller')}</small>}
                <small className="at-t" data-post-time="1">{postAgo(a.at)}</small>
                {a.best && <span className="star">{L('★ Best')}</span>}
                {awardOf(a.id) ? <span className="award" data-award={awardOf(a.id)}>{awardOf(a.id) === 'funny' ? r10Tx(askTh ? 'th' : 'en').awFunny : r10Tx(askTh ? 'th' : 'en').awHelpful}</span> : null}
                <MoreBtn L={L} id={a.id} onClick={() => (own ? setDelId(a.id) : setRep({ kind: 'a', id: a.id }))} />
              </div>
              <div className="at-cb-bub">
                {parent ? <span className="at-cb-q" data-reply-to={parent.id}><b>{mine(parent.by) ? L('You') : parent.by.name}</b><span className="at-cb-qt" data-q={(parent.body || '').slice(0, 160)} /></span> : null}
                {a.body && (bigEmoji(a.body) ? <p className="t ar-big" data-big-emoji="1">{a.body}</p> : <AskText L={L} kind="a" id={a.id} text={a.body} className="t" toggle />)}
                {a.media && <div className={a.mediaCheck && a.mediaCheck !== 'ok' ? 'ar-media-wait' : undefined}><Media m={a.media} cls="img" /></div>}
                <MediaNote L={L} check={a.mediaCheck || null} />
              </div>
              <div className="f">
                <VoteRow L={L} score={a.score} my={a.myVote} onVote={(v) => voteA(a, v)} />
                <button type="button" className="at-reply" onClick={() => need(() => { setReplyTo(a); inp.current?.focus(); })}>{L('Reply')}</button>
                <ReactBar L={L} reacts={a.reacts || {}} mine={(a.myReact || null) as React4 | null} onReact={(e) => react(a, e)}
                  open={reactOpen === a.id} setOpen={(o) => (o ? need(() => setReactOpen(a.id)) : setReactOpen(null))} />
                {!a.parentId && a.body && <button type="button" className="ar-sharebtn" aria-label={L('Share')} data-ask-share-answer={a.id} onClick={() => need(() => setShareA(a))}><Ic d={IC.share} s={17} /></button>}
              </div>
            </div>
          </AnswerRow>
          );
        })}</div> : null}
        {data && answers.length === 0 && (
          <div className="rva-noans">
            <span className="rva-rings" aria-hidden="true"><i /><i /></span>
            <b>{L('No answers yet')}</b>
            <span>{L('Know this one? Your answer helps.')}</span>
            <button type="button" className="rva-ans big" onClick={() => need(() => inp.current?.focus())}><Ic d={IC.pen} s={16} />{L('Answer')}</button>
          </div>
        )}
        <div className="at-pad" />
      </div>
      <div className="at-bar">
        {(replyTo || media.url || emoji) && (
          <div className="at-bar-x">
            {replyTo && (
              <div className="at-replying">
                <span>{L('Replying to {0}').replace('{0}', replyTo.by.name)}</span>
                <button type="button" aria-label={L('Close')} onClick={() => setReplyTo(null)}><Ic d={IC.x} s={16} /></button>
              </div>
            )}
            {media.url && (
              <div className="at-prev">
                <span style={{ backgroundImage: `url("${media.url}")` }} />
                <button type="button" aria-label={L('Remove photo')} onClick={media.clear}><Ic d={IC.x} s={14} /></button>
              </div>
            )}
            {emoji && <EmojiGrid onPick={(e) => setText((t) => (t + e).slice(0, ASK_MAX_TEXT))} />}
          </div>
        )}
        {fromWeb && text.trim() && (
          <div className="wv-draft" id="askDraftBar">
            <span className="wv-draft-t">{askTh ? 'คำตอบที่คุณพิมพ์ไว้พร้อมแล้ว' : tx('Your answer is ready')}</span>
            <button type="button" className="wv-draft-go" id="askDraftPost" disabled={busy} onClick={() => send()}>{askTh ? 'โพสต์คำตอบ' : tx('Post my answer')}</button>
          </div>
        )}
        <div className="at-composer">
          {me && <Av p={me} s={30} />}
          <input
            ref={inp}
            value={text}
            maxLength={ASK_MAX_TEXT}
            placeholder={L('Add an answer')}
            aria-label={L('Add an answer')}
            onChange={(e) => setText(e.target.value)}
            onFocus={() => { if (!me) { inp.current?.blur(); need(() => inp.current?.focus()); } }}
            onKeyDown={(e) => { if (e.key === 'Enter' && canSend) send(); }}
          />
          <button type="button" className="at-tool" aria-label={L('Photo')} onClick={() => need(() => photoIn.current?.click())}><Ic d={IC.photo} s={20} /></button>
          <button type="button" className={`at-tool${emoji ? ' on' : ''}`} aria-label={L('Emoji')} onClick={() => setEmoji((x) => !x)}><Ic d={IC.smile} s={20} /></button>
          <button type="button" className="at-tool at-gif" aria-label={L('GIF')} onClick={() => need(() => gifIn.current?.click())}>{L('GIF')}</button>
          {canSend && <button type="button" className="at-go" aria-label={L('Post')} disabled={busy} onClick={() => send()}><Ic d={IC.send} s={18} /></button>}
        </div>
        {kindAsk ? (
          <div className="at-kind" id="askKind" role="alert" lang={askTh ? 'th' : 'en'}>
            <b>{r10Tx(askTh ? 'th' : 'en').kindT}</b><span>{r10Tx(askTh ? 'th' : 'en').kindS}</span>
            <button type="button" onClick={() => { setKindAsk(false); inp.current?.focus(); }}>{r10Tx(askTh ? 'th' : 'en').kindEdit}</button>
            <button type="button" id="askKindPost" onClick={() => send(true)}>{r10Tx(askTh ? 'th' : 'en').kindPost}</button>
          </div>
        ) : null}
        {me && !replyTo ? <p className={`at-min${nChars >= AWARD_MIN ? ' ok' : nChars >= askMinChars ? ' ok aw' : ''}`} id="askMinHint" role="status" lang={askTh ? 'th' : 'en'}>{askTaskHint(askTh, nChars, askMinChars)}</p> : null}
        <input ref={photoIn} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => { media.pick(e.target.files?.[0]); e.target.value = ''; }} />
        <input ref={gifIn} type="file" accept="image/gif" hidden onChange={(e) => { media.pick(e.target.files?.[0]); e.target.value = ''; }} />
      </div>
      {rep && <AskReportSheet L={L} onPick={report} onClose={() => setRep(null)} />}
      {delId && <DelSheet onYes={delMine} onClose={() => setDelId(null)} />}
      {shareA && q && (
        <AnswerShareSheet L={L} q={{ id: q.id, body: q.body }} a={{ id: shareA.id, body: shareA.body, by: shareA.by }} base={RV4_BASE}
          getLink={shareGet} toast={toast} onClose={() => setShareA(null)} />
      )}
    </div>
  );
};
/** 0185: an answer row; long-press opens its reactions */
const AnswerRow: React.FC<{ className: string; id: string; onLong: () => void; children: React.ReactNode }> = ({ className, id, onLong, children }) => {
  const lp = useLongPress(onLong);
  return <div className={className} data-answer-id={id} {...lp}>{children}</div>;
};

// ───────────────────────── Ask sheet (screen 04) ─────────────────────────
const Compose: React.FC<{
  L: LFn; api: AskApi; areas: readonly string[]; areaLabel: (a: string) => string; defaultArea: string;
  onClose: () => void; onDone: (id: string) => void; toast: (m: string) => void; initial?: string; me?: AskPerson | null;
}> = ({ L, api, areas, areaLabel, defaultArea, onClose, onDone, toast, initial, me }) => {
  const [body, setBody] = useState(initial || '');
  const [details, setDetails] = useState('');
  const [area, setArea] = useState(defaultArea);
  const [emoji, setEmoji] = useState(false);
  const [busy, setBusy] = useState(false);
  const [focus, setFocus] = useState<'q' | 'd'>('q');
  const media = useMedia(toast, L);
  const photoIn = useRef<HTMLInputElement>(null);
  const gifIn = useRef<HTMLInputElement>(null);
  const ta = useRef<HTMLTextAreaElement>(null);
  useEffect(() => { ta.current?.focus(); }, []);
  // the question box grows with its text (no inner scroll)
  useEffect(() => { const t = ta.current; if (t) { t.style.height = 'auto'; t.style.height = `${t.scrollHeight}px`; } }, [body]);
  const ok = body.trim().length >= 3 && !busy;
  const post = async () => {
    if (!ok) return;
    setBusy(true);
    try {
      const id = await api.ask({ body: body.slice(0, ASK_MAX_Q), details: details.slice(0, ASK_MAX_TEXT), area, file: media.file });
      onDone(id);
    } catch (e) {
      toast(askErrText(L, e, 'Couldn’t post · try again'));
      setBusy(false);
    }
  };
  const addEmoji = (e: string) => (focus === 'q' ? setBody((t) => (t + e).slice(0, ASK_MAX_Q)) : setDetails((t) => (t + e).slice(0, ASK_MAX_TEXT)));
  return (
    <div className="at-page at-compose" role="dialog" aria-label={L('Ask')}>
      <div className="at-top">
        <button type="button" className="at-iconbtn" aria-label={L('Close')} onClick={onClose}><Ic d={IC.x} /></button>
        <b className="rva-ttl">{L('Ask BKK')}</b>
        <button type="button" className="at-post" disabled={!ok} onClick={post}>{L('Post')}</button>
      </div>
      <div className="at-scroll at-cbody">
        {me && (
          <div className="rva-who rva-cwho">
            <Av p={me} s={36} />
            <div className="rva-whot"><div className="rva-nm"><b>{me.name}</b></div><span className="rva-meta">{areaLabel(area)}</span></div>
          </div>
        )}
        <textarea ref={ta} className="at-ti" rows={1} value={body} maxLength={ASK_MAX_Q} placeholder={L('Your question')} aria-label={L('Your question')}
          onFocus={() => setFocus('q')} onChange={(e) => setBody(e.target.value.replace(/\n/g, ' '))} />
        <textarea className="at-bdy" rows={3} value={details} maxLength={ASK_MAX_TEXT} placeholder={L('Add details (optional)')} aria-label={L('Add details (optional)')}
          onFocus={() => setFocus('d')} onChange={(e) => setDetails(e.target.value)} />
        {media.url && (
          <div className="at-cimg" style={{ backgroundImage: `url("${media.url}")` }}>
            <button type="button" aria-label={L('Remove photo')} onClick={media.clear}><Ic d={IC.x} s={16} /></button>
          </div>
        )}
      </div>
      <div className="at-tools-wrap">
        {emoji && <EmojiGrid onPick={addEmoji} />}
        <div className="at-tools">
          <label className="at-chip2 at-area">
            <Ic d={IC.pin} s={16} />{areaLabel(area)}
            <select value={area} aria-label={L('Area')} onChange={(e) => setArea(e.target.value)}>
              {areas.map((a) => <option key={a} value={a}>{areaLabel(a)}</option>)}
            </select>
          </label>
          <button type="button" className="at-chip2" onClick={() => photoIn.current?.click()}><Ic d={IC.photo} s={16} />{L('Photo')}</button>
          <button type="button" className={`at-chip2${emoji ? ' on' : ''}`} aria-label={L('Emoji')} onClick={() => setEmoji((x) => !x)}><Ic d={IC.smile} s={16} /></button>
          <button type="button" className="at-chip2 at-gifchip" onClick={() => gifIn.current?.click()}>{L('GIF')}</button>
        </div>
      </div>
      <input ref={photoIn} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => { media.pick(e.target.files?.[0]); e.target.value = ''; }} />
      <input ref={gifIn} type="file" accept="image/gif" hidden onChange={(e) => { media.pick(e.target.files?.[0]); e.target.value = ''; }} />
    </div>
  );
};

// ───────────────────────── the whole Ask BKK view ─────────────────────────
export interface AskThaiViewProps {
  /** 20 Nov: tap a name / photo → that member's profile (or the Kring Team card) */
  onPerson?: (p: AskPerson) => void;
  /** 20 Nov: Kring's daily "This or that" card, always the first card */
  topSlot?: React.ReactNode;
  /** m214: "Also answered this" under the question, once this member has answered it */
  alikeSlot?: (questionId: string) => React.ReactNode;
  L: LFn;
  /** invite-1: the member's invite code, added to shared links */
  refCode?: string;
  /** audit 18 Nov: the app's one-tap share (adds the code itself; LINE picker inside LINE, copy without a share sheet) */
  shareLink?: (url: string, text: string) => void;
  api: AskApi;
  me: AskPerson | null;
  areas: readonly string[];
  areaLabel: (a: string) => string;
  defaultArea?: string;
  /** run `after` now when signed in, or open sign-in first */
  need: (after: () => void) => void;
  toast: (m: string) => void;
  /** harness / deep link: open this thread or the Ask sheet straight away */
  openThread?: string;
  /** r13: the thread opens with the answer box focused (How to win → Ask BKK awards) */
  openAnswer?: boolean;
  openCompose?: boolean;
  composeText?: string;
  /** revamp round 4 (founder): Ask BKK = Kring asks, members answer. Only the Kring team's questions show here (Soi has the open Questions) */
  officialOnly?: boolean;
  /** 9 Dec Ask BKK page variants (flag ASK_LAYOUT in KringAppV8): 0 = today's page (This or That hero on top), 1 = slim strip on top,
   *  2 = Ask BKK first, This or That as a compact card after the first question, 3 = "Ask | This or That" sub-tabs, 4 = floating vote chip + sheet.
   *  `totSlot(mode)` returns the This or That node for that mode (null when there is none to show). */
  askLayout?: 0 | 1 | 2 | 3 | 4;
  /** 26 Dec: open on the This or That side (a tap on Kaew's "you haven't voted" bubble); told back once it has opened */
  openTot?: boolean; onTotOpened?: () => void;
  totSlot?: (mode: 'hero' | 'strip' | 'card' | 'chip') => React.ReactNode;
}
export const AskThaiView: React.FC<AskThaiViewProps> = (props) => {
  const { L, api, me, areas, areaLabel, defaultArea = 'Bangkok', need, toast, openThread, openCompose, composeText, refCode, shareLink, alikeSlot } = props;
  const lay = props.askLayout || 0;
  const [sub, setSub] = useState<'ask' | 'tot'>(props.openTot ? 'tot' : 'ask');
  useEffect(() => { if (props.openTot) { setSub('tot'); props.onTotOpened?.(); } }, [props.openTot]);   // eslint-disable-line react-hooks/exhaustive-deps
  const ts = props.totSlot;
  const topSlot = lay === 0 || !ts ? props.topSlot : lay === 1 ? ts('strip') : lay === 3 && sub === 'tot' ? ts('hero') : null;
  // 5 Dec (iPhone QA #14): the last list shows at once (kept on this phone), then the fresh one replaces it quietly
  const [items, setItems] = useState<AskQuestion[] | null>(() => { try { const j = JSON.parse(localStorage.getItem(ASK_LAST_KEY) || 'null'); return Array.isArray(j) && j.length ? (j as AskQuestion[]) : null; } catch { return null; } });
  const [err, setErr] = useState(false);
  const [more, setMore] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [thread, setThread] = useState<string | null>(openThread || null);
  const [answerNow, setAnswerNow] = useState(!!props.openAnswer && !!openThread);
  const [compose, setCompose] = useState(!!openCompose);
  const listRef = useRef<HTMLDivElement>(null);

  // Phone Back closes the thread / Ask page, then the list goes to Reels (backStack.ts)
  useBackLayerOver(lay === 3 && !!ts && sub === 'tot', () => setSub('ask'));   // This or That → Ask BKK
  useBackLayerOver(!!thread || compose, () => { setThread(null); setCompose(false); });

  const refresh = useCallback(() => {
    setErr(false);
    api.feed().then((r) => { setItems(r); setMore(r.length >= 20); try { localStorage.setItem(ASK_LAST_KEY, JSON.stringify(r.slice(0, 12))); } catch { /* full / private */ } })
      .catch(() => setErr(true));
  }, [api]);
  useEffect(refresh, [refresh]);

  const loadMore = () => {
    if (!items || !more || loadingMore || !items.length) return;
    setLoadingMore(true);
    api.feed(items[items.length - 1].at)
      .then((r) => { setItems((cur) => [...(cur || []), ...r.filter((x) => !(cur || []).some((c) => c.id === x.id))]); setMore(r.length >= 20); })
      .catch(() => undefined)
      .finally(() => setLoadingMore(false));
  };
  const onScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const el = e.currentTarget;
    if (el.scrollHeight - el.scrollTop - el.clientHeight < 600) loadMore();
  };
  const patch = useCallback((q: AskQuestion) => setItems((cur) => (cur ? cur.map((x) => (x.id === q.id ? { ...x, score: q.score, myVote: q.myVote, answers: q.answers, top: q.top } : x)) : cur)), []);
  const vote = (q: AskQuestion) => need(() => {
    const v = nextVote(q.myVote, 1);
    patch({ ...q, myVote: v, score: q.score + v - q.myVote });
    api.vote('q', q.id, v).catch((e) => toast(askErrText(L, e, 'Something went wrong')));
  });
  const share = async (q: AskQuestion) => {
    const url = lineOut(withRef(typeof location !== 'undefined' ? location.origin + location.pathname : '', refCode));   // invite-1: my invite code
    const text = `${q.body} · ${L('Ask BKK')}`;
    if (shareLink) { shareLink(url, text); return; }
    try {
      if (typeof navigator !== 'undefined' && navigator.share) { await navigator.share({ text, url }); return; }
      await navigator.clipboard.writeText(`${text}\n${url}`);
      toast(L('Link copied'));
    } catch { /* closed the share sheet */ }
  };

  // a profile / card opens above the Feed: close the open thread first so nothing is hidden under it (the Ask list stays)
  const openPerson = props.onPerson ? (p: AskPerson) => { setThread(null); props.onPerson?.(p); } : null;
  return (
    <PersonCtx.Provider value={openPerson}>
    <div className="at-root">
      <div className="at-list" ref={listRef} onScroll={onScroll} aria-busy={items === null}>
        {lay === 3 && ts ? (
          <div className="ask9-sub" role="tablist">
            <button type="button" role="tab" aria-selected={sub === 'ask'} className={sub === 'ask' ? 'on' : ''} onClick={() => setSub('ask')}>{L('Ask BKK')}</button>
            <button type="button" role="tab" aria-selected={sub === 'tot'} className={sub === 'tot' ? 'on' : ''} onClick={() => setSub('tot')}>{/[\u0E00-\u0E7F]/.test(L('Add an answer')) ? 'เลือกข้าง' : tx('This or That')}</button>
          </div>
        ) : null}
        {topSlot || null}
        {/* 13 Dec (daily rules v2): one best-post line under the This or That card, on both the Ask and the This or That sub-tab */}
        <BestPostLine lang={/[\u0E00-\u0E7F]/.test(L('Add an answer')) ? 'th' : 'en'} id="askBestLine" />
        {lay === 3 && sub === 'tot' ? null : <><AskAwardLine lang={/[\u0E00-\u0E7F]/.test(L('Add an answer')) ? 'th' : 'en'} />
        {/* 24 Nov (founder): the Ask box is gone. m199 locked question-writing to the Kring team on 23 Nov, so this row
            only ever produced KR8_ASK_TEAM_ONLY. Members still answer and vote on every question — that part is untouched. */}
        {err && <button type="button" className="at-retry" onClick={refresh}>{L('Try again')}</button>}
        {items === null && !err && [0, 1, 2].map((i) => <div key={i} className="at-tw at-skel"><span className="at-av" /><div className="at-tw-main"><i /><i /><i /></div></div>)}
        {items && items.length === 0 && (
          <div className="at-empty rva-empty">
            <span className="rva-rings" aria-hidden="true"><i /><i /></span>
            <b>{L('No questions yet')}</b>
            <span>{L('Be the first to ask Bangkok.')}</span>
          </div>
        )}
        {items && (props.officialOnly ? items.filter((q) => q.by.official) : items).map((q, i) => (
          <React.Fragment key={q.id}>
            <Post q={q} L={L} areaLabel={areaLabel} onOpen={() => { setAnswerNow(false); setThread(q.id); }}
              onAnswer={() => need(() => { setAnswerNow(true); setThread(q.id); })} onVote={() => vote(q)} onShare={() => void share(q)} />
            {lay === 2 && ts && i === 0 ? ts('card') : null}
          </React.Fragment>
        ))}
        </>}
        <div className="at-pad" />
      </div>
      {lay === 4 && ts && !thread && !compose ? <div className="ask9-chipw">{ts('chip')}</div> : null}
      {thread && (
        <Thread L={L} api={api} id={thread} me={me} areaLabel={areaLabel} need={need} toast={toast} onChanged={patch} focusAnswer={answerNow} refCode={refCode} alikeSlot={alikeSlot}
          onClose={() => { setThread(null); }} onShare={(q) => void share(q)}
          onReportedQ={(qid) => { setThread(null); setItems((cur) => (cur ? cur.filter((x) => x.id !== qid) : cur)); }} />
      )}
      {compose && (
        <Compose L={L} api={api} me={me} areas={areas} areaLabel={areaLabel} defaultArea={defaultArea} toast={toast} initial={composeText}
          onClose={() => setCompose(false)}
          onDone={(id) => { setCompose(false); refresh(); listRef.current?.scrollTo({ top: 0 }); setThread(id); }} />
      )}
    </div>
    </PersonCtx.Provider>
  );
};
export default AskThaiView;

