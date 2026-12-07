/**
 * Revamp 7 Dec: Feed → Soi (3rd top tab, Thai ซอย). Exactly the founder-approved prototype (soi_proto, Version 5):
 * Luck (flip card, day colour, fortune, +N seal, Post to collect, "Your week of luck" dots) · Thread (X/Threads-style feed with
 * heart / comment / share) · Questions (open to visitors). Members see 3 sections, visitors and signed-out people 2.
 * Every read is null when its RPC is missing (before m314) → a quiet empty line, never an error.
 */
import { luckStory, luckyNumber, luckySpot, mapsUrl, toNextCard, todaysFaces } from './luckCard';
import { shareCard } from './rankStory';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { IconRail, RailStage, RI, ringsNode, RingsN, useRail } from './IconRail';
import { RV7_EN, rv7Tx, type Rv7Key, type Rv7T } from './rv7Strings';
import { ago, bkkDay, capWord, dayColour, dayLong, dayShort, streakRun, visitorTextOk } from './revamp7';
import * as A from './soiApi';
import { useJoinGo } from './JoinPrompt';
import { v5CompressImage, v5DailyPhotoCheck } from './v5Live';
import { r10Tx } from './ret10';
import { AskText } from './askTr';

/** round 22 (m323): member-written Soi texts show in the reader's language with a small "See original" switch */
const trL = (t: Rv7T) => (en: string) => (en === 'Translated' ? t('trDone') : en === 'See original' ? t('trOrig') : en === 'See translation' ? t('trSee') : en);
import bgLuck from './art/rv7/soi-luck.webp';
import bgThread from './art/rv7/soi-thread.webp';
import bgQs from './art/rv7/soi-qs.webp';

export type SoiWho = 'member' | 'visitor' | 'out';
export interface SoiProps {
  lang: string; uid: string | null; who: SoiWho; verified: boolean;
  myName: string; myPhoto: string | null;
  toast: (m: string) => void;
  onJoin: () => void;                 // signed-out "Join free" (the existing join sheet)
  onVerify: () => void;               // face check
  onComments: (postId: string) => void;
  onQuestion: (qid: string) => void;  // opens the question in Ask BKK (answers)
  onShare: (text: string, q?: string) => void;
  onVisitorGo: () => void;            // before a LINE / Google tap from the visitor sheet
  open?: 'luck' | 'thread' | 'qs' | null;
  /** round 7: the member's own share link for the lucky card story (kringapp.com + their ref) */
  luckLink?: () => string;
}

const BG: Record<string, string> = { luck: bgLuck, thread: bgThread, qs: bgQs };

const Av: React.FC<{ a: { name: string; photo: string | null }; s?: number }> = ({ a, s }) => (
  <span className="soi-av" style={{ ...(a.photo ? { backgroundImage: `url('${a.photo}')` } : {}), ...(s ? { width: s, height: s } : {}) }}>{a.photo ? '' : (a.name || '?').charAt(0).toUpperCase()}</span>
);

/** ⋯ on every post / question that is not mine: Report (spam · unsafe) and Block (Google Play UGC rule) */
const More: React.FC<{ t: Rv7T; onClick: () => void }> = ({ t, onClick }) => (
  <button type="button" className="soi-more" aria-label={t('more')} onClick={onClick}>{RI.more}</button>
);

/** round 7: when each Soi post first showed on this phone (a visitor heart sends its time on screen) */
const SEEN_AT = new Map<string, number>();
function Post(p: { it: A.SoiItem; t: Rv7T; lang: string; onHeart: () => void; onRep: () => void; onShare: () => void; onMore: () => void }) {
  if (!SEEN_AT.has(p.it.id)) SEEN_AT.set(p.it.id, Date.now());
  const { it, t } = p;
  return (
    <article className="soi-tw" data-post={it.id}>
      <Av a={it.author} />
      <div className="soi-body">
        <div className="soi-hd"><b>{it.author.me ? t('you') : it.author.name}</b>{it.top ? <span className="soi-top" aria-label="#1">#1</span> : null}
          {it.author.visitor ? <span className="soi-tag v">{t('visitor')}</span> : it.author.me ? <span className="soi-tag">{t('you')}</span> : null}<span>· {ago(it.created_at, Date.now(), p.lang)}</span>
          {it.author.me ? null : <More t={t} onClick={p.onMore} />}</div>
        <AskText L={trL(t)} kind="s" id={it.id} text={it.body} as="p" toggle />
        {it.photo ? <div className="soi-media" style={{ backgroundImage: `url('${it.photo}')` }} /> : null}
        <div className="soi-acts">
          <button type="button" className={`lk${it.liked ? ' on' : ''}`} aria-pressed={it.liked} aria-label="♥" onClick={p.onHeart}>{RI.heart}{it.hearts}</button>
          <button type="button" aria-label={t('replyOpen')} onClick={p.onRep}>{RI.rep}{it.replies || 0}</button>
          <button type="button" aria-label={t('share')} onClick={p.onShare}>{RI.share}</button>
        </div>
      </div>
    </article>
  );
}

function Question(p: { q: A.SoiQ; t: Rv7T; lang: string; member: boolean; onOpen: () => void; onBack: () => void; onShare: () => void; onMore: () => void }) {
  const { q, t } = p; const a = q.top_answer;
  return (
    <article className="soi-tw q" data-q={q.id}>
      <Av a={q.author} />
      <div className="soi-body">
        <div className="soi-hd"><b>{q.author.me ? t('you') : q.author.name}</b>{q.author.visitor ? <span className="soi-tag v">{t('visitor')}</span> : null}
          <span>· {q.status === 'pending' ? t('pending') : ago(q.created_at, Date.now(), p.lang)}</span>
          {q.author.me ? null : <More t={t} onClick={p.onMore} />}</div>
        <AskText L={trL(t)} kind="q" id={q.id} text={q.body} as="p" toggle />
        <div className="soi-acts">
          <button type="button" aria-label={t('replyOpen')} onClick={p.onOpen}>{RI.rep}{q.answers}</button>
          {a && a.can_back !== false && !a.author.me ? <button type="button" className={a.backed ? 'on' : ''} aria-pressed={a.backed} aria-label="▲" onClick={p.onBack}>{RI.up}{a.backs}</button> : null}
          <button type="button" aria-label={t('share')} onClick={p.onShare}>{RI.share}</button>
        </div>
        {a ? <button type="button" className="soi-reply" onClick={p.onOpen}><Av a={a.author} s={26} /><span><b>{a.author.name}</b> <AskText L={trL(t)} kind="a" id={a.id} text={a.body} className="soi-rt" /></span></button> : null}
      </div>
    </article>
  );
}

export function V7Soi(p: SoiProps) {
  const t = rv7Tx(p.lang); const th = p.lang === 'th';
  const member = p.who === 'member';
  const ids = member ? ['luck', 'thread', 'qs'] : ['thread', 'qs'];
  const [sec, setSec] = useRail('soi', p.uid, ids, member ? 'luck' : p.who === 'out' ? 'qs' : 'thread');   // signed out: Questions first (it has public content)
  useEffect(() => { if (p.open && ids.includes(p.open)) setSec(p.open); }, [p.open]);   // eslint-disable-line react-hooks/exhaustive-deps
  const [luck, setLuck] = useState<A.LuckToday | null | undefined>(undefined);
  const [feed, setFeed] = useState<A.SoiItem[] | null | undefined>(undefined);
  const [qs, setQs] = useState<A.SoiQ[] | null | undefined>(undefined);
  const [flipping, setFlipping] = useState(false);
  const [sheet, setSheet] = useState<null | 'post' | 'ask' | 'signin' | 'more'>(null);
  const [why, setWhy] = useState<'ask' | 'heart' | 'report' | 'read'>('ask');
  const [menu, setMenu] = useState<null | { kind: 'post' | 'q'; id: string; author: A.SoiAuthor; step: 'menu' | 'why' }>(null);
  const [text, setText] = useState(''); const [photo, setPhoto] = useState<string | null>(null); const [busy, setBusy] = useState(false);
  const after = useRef<null | (() => void)>(null);
  const go = useJoinGo('soi_visitor', 'ask', () => { setSheet(null); p.onJoin(); });

  const loadLuck = useCallback(() => { if (p.who !== 'out') void A.luckToday().then(setLuck); else setLuck(null); }, [p.who]);   // visitors get the day colour + prompt (no card fields)
  const loadFeed = useCallback(() => { void A.soiFeed().then((d) => setFeed(d ? d.items || [] : null)); }, []);
  const loadQs = useCallback(() => { if (p.who === 'out') void A.publicQuestions().then(setQs); else void A.soiQuestions().then((d) => setQs(d ? d.items || [] : null)); }, [p.who]);
  useEffect(() => { loadLuck(); loadFeed(); loadQs(); }, [p.who, p.uid]);   // eslint-disable-line react-hooks/exhaustive-deps

  const day = luck?.day || bkkDay();
  const dc = dayColour(day);
  // round 6: the server sends colour / prompt / fortune in English and Thai; zh · hi · ja · ko read the app's own colour word and prompt
  // (no English fallback on screen), and the fortune line only shows where the server has it in the reader's language
  const other = !th && p.lang !== 'en';
  const ck = `c${capWord(String(luck?.colour || dc.en).toLowerCase())}` as Rv7Key;
  const colourWord = th ? (luck?.colour_th || dc.th) : other ? (RV7_EN[ck] ? t(ck) : t(`c${dc.en}` as Rv7Key)) : (luck?.colour || dc.en).toLowerCase();
  const colourHex = luck?.colour_hex || dc.hex;
  const boost = luck?.boost ?? null;
  const flipped = !!luck?.flipped;
  const posted = !!luck?.posted;
  // round 7: lucky-card extras (pure helpers in luckCard.ts)
  const [moreOpen, setMoreOpen] = useState(() => { try { return localStorage.getItem('kr8_luck_more') === '1'; } catch { return false; } });
  useEffect(() => { try { localStorage.setItem('kr8_luck_more', moreOpen ? '1' : '0'); } catch { /* private */ } }, [moreOpen]);
  const [cd, setCd] = useState(() => toNextCard());
  useEffect(() => { const id = window.setInterval(() => setCd(toNextCard()), 30000); return () => window.clearInterval(id); }, []);
  const spot = luckySpot(day); const spotName = th ? spot.th : spot.en;
  const faces = todaysFaces(feed || [], day);
  const shareLuck = async (e: React.MouseEvent) => {
    e.stopPropagation();
    const link = p.luckLink ? p.luckLink() : `${location.origin}${import.meta.env.BASE_URL || '/app/'}?feed=soi`;
    const blob = await luckStory({ day: dayLong(day, p.lang), colour: th ? colourWord : capWord(colourWord), hex: colourHex, fortune: other ? t('showColour', colourWord) : String((th ? luck?.fortune_th : luck?.fortune_en) || ''),
      label: t('luckyColour'), boost: `+${boost ?? 1}`, brand: 'Kring', link });
    await shareCard(blob, { name: `kring-luck-${day}.png`, caption: t('shLuckT'), link, copy: async (x) => { try { await navigator.clipboard.writeText(x); return true; } catch { return false; } }, toast: p.toast, copied: t('linkCopied') });
  };
  // a soft reveal the first time the card is opened each day (still under reduced motion)
  const tapFlipped = useRef(false);   // a tap flip has its own turn; the reveal is only for a card already flipped earlier today
  const [reveal] = useState(() => { try { const k = 'kr8_luck_seen'; const was = localStorage.getItem(k); localStorage.setItem(k, bkkDay()); return was !== bkkDay(); } catch { return false; } });
  const pinPrompt = th ? (luck?.prompt_th || t('showColour', colourWord)) : other ? t('showColour', colourWord) : (luck?.prompt_en || t('showColour', colourWord));

  const flip = () => {
    if (!member || flipped || flipping) return;
    if (!p.verified) { p.toast(t('verifyFirst')); p.onVerify(); return; }
    setFlipping(true); tapFlipped.current = true;
    A.luckFlip().then((r) => setLuck((l) => (l ? { ...l, flipped: true, boost: r.boost, golden: r.golden, colour: r.colour || l.colour, colour_hex: r.colour_hex || l.colour_hex,
      fortune_en: r.fortune_en || l.fortune_en, fortune_th: r.fortune_th || l.fortune_th, paid: r.paid, posted: r.posted,
      week: (l.week || []).map((w) => (w.day === r.day ? { ...w, flipped: true, boost: r.boost, golden: r.golden, paid: r.paid } : w)) } : l)))
      .catch((e: A.SoiError) => { if (e.code === 'VERIFY_FIRST') p.onVerify(); else p.toast(t('tryAgain')); })
      .finally(() => setFlipping(false));
  };

  const needSignIn = (then: () => void, w: 'ask' | 'heart' | 'report' | 'read' = 'heart') => { if (p.who === 'out') { after.current = then; setWhy(w); setSheet('signin'); return true; } return false; };
  const heart = (it: A.SoiItem) => {
    if (needSignIn(() => undefined)) return;
    const on = !it.liked;
    setFeed((f) => (f || []).map((x) => (x.id === it.id ? { ...x, liked: on, hearts: Math.max(0, x.hearts + (on ? 1 : -1)) } : x)));
    if (on) p.toast(t('liked'));
    const fn = member ? A.memberHeart(it.id).then((r) => ({ liked: r.liked, n: r.likes })) : A.visitorHeart(it.id, Date.now() - (SEEN_AT.get(it.id) || Date.now())).then((r) => ({ liked: r.liked, n: r.hearts }));
    fn.then((r) => setFeed((f) => (f || []).map((x) => (x.id === it.id ? { ...x, liked: r.liked, hearts: typeof r.n === 'number' ? r.n : x.hearts } : x))))
      .catch((e: A.SoiError) => {
        setFeed((f) => (f || []).map((x) => (x.id === it.id ? { ...x, liked: it.liked, hearts: it.hearts } : x)));
        p.toast(e.code === 'VERIFY_FIRST' ? t('verifyFirst') : t('tryAgain'));
      });
  };
  const back = (q: A.SoiQ) => {
    const a = q.top_answer; if (!a) return;
    if (!member) { p.toast(t('backOnly')); return; }
    const on = !a.backed;
    const set = (b: boolean, n: number) => setQs((l) => (l || []).map((x) => (x.id === q.id && x.top_answer ? { ...x, top_answer: { ...x.top_answer, backed: b, backs: n } } : x)));
    set(on, Math.max(0, a.backs + (on ? 1 : -1)));
    A.backAnswer(a.id, on).then((n) => { if (typeof n === 'number') set(on, n); }).catch(() => { set(a.backed, a.backs); p.toast(t('tryAgain')); });
  };
  const openMore = (kind: 'post' | 'q', id: string, author: A.SoiAuthor) => { setMenu({ kind, id, author, step: 'menu' }); setSheet('more'); };
  const dropAuthor = (uid: string) => { setFeed((f) => (f ? f.filter((x) => x.author.id !== uid) : f)); setQs((l) => (l ? l.filter((x) => x.author.id !== uid) : l)); };
  const doReport = (reason: A.SoiReportReason) => {
    const m = menu; setSheet(null); setMenu(null); if (!m) return;
    if (needSignIn(() => undefined, 'report')) return;
    (m.kind === 'post' ? A.reportPost(m.id, reason) : A.reportQuestion(m.id, reason)).then(() => {
      if (m.kind === 'post') setFeed((f) => (f ? f.filter((x) => x.id !== m.id) : f)); else setQs((l) => (l ? l.filter((x) => x.id !== m.id) : l));
      p.toast(t('reported'));
    }).catch(() => p.toast(t('tryAgain')));
  };
  const doBlock = () => {
    const m = menu; setSheet(null); setMenu(null); if (!m) return;
    if (needSignIn(() => undefined, 'report')) return;
    A.blockUser(m.author.id).then(() => { dropAuthor(m.author.id); p.toast(t('blocked')); }).catch(() => p.toast(t('tryAgain')));
  };
  const openComposer = (k: 'post' | 'ask') => {
    if (k === 'ask' && p.who === 'out') { after.current = () => openComposer('ask'); setWhy('ask'); setSheet('signin'); return; }
    if (k === 'post' && !member) { p.toast(t('membersOnly')); return; }
    if (k === 'post' && !p.verified) { p.toast(t('verifyFirst')); p.onVerify(); return; }
    setText(''); setPhoto(null); setSheet(k);
  };
  const send = () => {
    const v = text.trim();
    if (sheet === 'ask') {
      const ok = visitorTextOk(v);
      if (!ok.ok) { p.toast(ok.why === 'short' ? t('writeMore') : ok.why === 'long' ? t('writeMore') : t('noLinks')); return; }
    } else if (v.length < 3 && !photo) { p.toast(t('writeMore')); return; }
    setBusy(true);
    const k = sheet;
    const rt = r10Tx(p.lang);
    // API v3: a Soi photo needs the same automatic photo check as every post photo (m242 daily-photo check), sent as exactly that data URL
    const checked: Promise<boolean> = k === 'post' && photo ? v5DailyPhotoCheck(photo).then((v) => {
      if (v === 'ok') return true;
      p.toast(v === 'noperson' ? rt.phNoPerson : v === 'notyou' || v === 'other' ? rt.phNotYou : v === 'text' ? rt.phText : v === 'child' ? rt.phChild : rt.phCheckErr);
      return false;
    }, () => { p.toast(rt.phCheckErr); return false; }) : Promise.resolve(true);
    void checked.then((ok) => { if (!ok) { setBusy(false); return; } return (k === 'ask' ? A.soiAsk(v).then((r) => {
      setSheet(null); loadQs();
      p.toast(r.status === 'pending' ? t('qHeld') : member ? t('qPosted') : t('qPostedV'));
    }) : A.soiPost(v, photo).then((r) => {
      setSheet(null); loadFeed(); loadLuck();
      if (r.luck_paid > 0) p.toast(t('ringsCollected', r.luck_paid));
    })).catch((e: A.SoiError) => {
      p.toast(e.code === 'DAY_LIMIT' ? t('dayLimit') : e.code === 'LINK' || e.code === 'BAD_TEXT' ? t('noLinks') : e.code === 'VERIFY_FIRST' ? t('verifyFirst') : e.code === 'NO_CARD' || e.code === 'MEMBERS_ONLY' ? t('membersOnly')
        : e.code === 'PHOTO_CHECK' || e.code === 'BAD_PHOTO' ? rt.phCheckErr : t('tryAgain'));
    }).finally(() => setBusy(false)); });
  };
  const pickPhoto = (e: React.ChangeEvent<HTMLInputElement>) => { const f = e.target.files?.[0]; if (f) void v5CompressImage(f, 1080, 520000).then(setPhoto).catch(() => p.toast(t('tryAgain'))); e.target.value = ''; };

  const week = luck?.week || [];
  const run = streakRun(week.map((w) => ({ on: w.flipped })));
  const items = [
    ...(member ? [{ id: 'luck', label: t('luck'), icon: RI.luck, done: flipped }] : []),
    { id: 'thread', label: t('thread'), icon: RI.thread, dot: member && flipped && !posted, done: member && posted },
    { id: 'qs', label: t('questions'), icon: RI.qs },
  ];
  const empty = (soon: boolean) => (p.who === 'out' && soon
    // signed out: the Soi feeds need a session (never anon) → a one-tap sign-in invite, not "opens Monday"
    ? <div className="soi-empty soi-read"><b>{t('readH')}</b><span>{t('readP')}</span>
        <button type="button" className="soi-pill" id="soiReadGo" onClick={() => { setWhy('read'); setSheet('signin'); }}>{t('readGo')}</button></div>
    : <div className="soi-empty"><b>{t('quiet')}</b><span>{soon ? t('soon') : t('quietP')}</span></div>);

  const render = (s: string) => {
    if (s === 'luck') return (
      <div className="soi-pad">
        <div className={`soi-flip${flipped ? ' done' : ''}${reveal && flipped && !flipping && !tapFlipped.current ? ' reveal' : ''}`} id="soiFlip" role="button" tabIndex={0} aria-label={t('todaysCard')} onClick={flip}
          onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') flip(); }}>
          <div className="soi-card">
            <div className="soi-face soi-front"><div><div className="soi-rings"><svg width="40" height="26" viewBox="0 0 40 26" aria-hidden="true"><circle cx="14" cy="13" r="10" fill="none" stroke="#6d6cff" strokeWidth="4" /><circle cx="26" cy="13" r="10" fill="none" stroke="#e25aa8" strokeWidth="4" /></svg></div>
              <b>{t('todaysCard')}</b><span className="soi-hint">{luck === null ? t('soon') : t('tapFlip')}</span></div></div>
            <div className="soi-face soi-back">
              <div className="soi-lktop"><span>{dayLong(day, p.lang)}</span><span>{t('luckyColour')}</span></div>
              <div><div className="soi-sw" style={{ background: colourHex }} /><div className="soi-big">{th ? colourWord : capWord(colourWord)}</div>
                {other ? null : <p className="soi-fort">{th ? luck?.fortune_th : luck?.fortune_en}</p>}</div>
              <div className="soi-lkbot">
                <span className={`soi-seal${luck?.golden ? ' gold' : ''}`}><b><RingsN n={boost ?? 1} /></b></span>
                {posted || luck?.paid ? <span className="soi-go done">{t('collected')}</span>
                  : <button type="button" className="soi-go" id="soiGo" onClick={(e) => { e.stopPropagation(); setSec('thread'); }}>{t('postCollect')}</button>}
              </div>
            </div>
          </div>
        </div>
        {/* round 7 (founder): share as a 9:16 story, the next-card countdown, and a small "more luck" area under the card */}
        {flipped ? (
          <div className="soi-lkx" id="soiLuckMore">
            <div className="soi-lkrow">
              <button type="button" className="soi-lkshare" id="soiLuckShare" onClick={shareLuck}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V4M7.5 8.5L12 4l4.5 4.5M5 13v5.5A1.5 1.5 0 006.5 20h11a1.5 1.5 0 001.5-1.5V13" /></svg>{t('share')}</button>
              <span className="soi-lkcd">{t('newCard', cd[0], cd[1])}</span>
              <button type="button" className="soi-lkmore" aria-expanded={moreOpen} aria-controls="soiLuckBody" onClick={() => setMoreOpen(!moreOpen)}>{moreOpen ? t('luckLess') : t('luckMore')}
                <svg className={moreOpen ? 'up' : ''} viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg></button>
            </div>
            {moreOpen ? (
              <div className="soi-lkbody" id="soiLuckBody">
                <div className="soi-lknum"><small>{t('luckNum')}</small><b>{luckyNumber(day, p.uid)}</b></div>
                <a className="soi-lkspot" href={mapsUrl(spot.maps)} target="_blank" rel="noopener noreferrer" aria-label={`${t('luckSpot')} · ${spotName} · ${t('openMaps')}`}>
                  <span className="soi-lkph" style={{ backgroundImage: `url('${(import.meta.env.BASE_URL || '/')}${spot.photo}')` }} />
                  <span><small>{t('luckSpot')}</small><b>{spotName}</b></span>
                </a>
                <div className="soi-lkfaces">
                  {faces.length ? <span className="soi-fc">{faces.map((f) => <i key={f.id} style={{ backgroundImage: `url('${f.photo}')` }} />)}</span> : null}
                  <span>{faces.length ? t('luckFaces', colourWord) : t('luckFacesNone', colourWord)}</span>
                </div>
              </div>
            ) : null}
          </div>
        ) : null}
        <div className="soi-week">
          <div className="soi-wkh"><b>{t('weekLuck')}</b>{run > 0 ? <span>{run === 1 ? t('inRow1') : t('inRow', run)}</span> : null}</div>
          <div className="soi-dots">
            {(week.length ? week : Array.from({ length: 7 }, (_, i) => ({ day: bkkDay(Date.now() - (6 - i) * 864e5), flipped: false } as A.LuckDay))).map((w) => (
              <span key={w.day} className={`d${w.flipped ? ' done' : ''}${w.day === day && !w.flipped ? ' now' : ''}`}><i />{dayShort(w.day, p.lang)}</span>
            ))}
          </div>
          {/* round 5 (Thai user test): two small sections, one rule per line */}
          <div className="soi-rules" id="soiLuckRules">
            <div><h5>{t('lkStreakH')}</h5><p>{ringsNode(t('lkStreak3', 3))}</p><p>{ringsNode(t('lkStreak7', 10))}</p></div>
            <div><h5>{t('lkCardsH')}</h5><p>{ringsNode(t('lkMost'))}</p><p>{ringsNode(t('lkSome'))}</p><p>{ringsNode(t('lkGold'))}</p></div>
          </div>
        </div>
      </div>
    );
    if (s === 'thread') return (
      <div className="soi-pad">
        {(luck && (member || luck.prompt_en || luck.colour)) || p.who === 'out' ? (
          <div className="soi-pin"><span className="soi-psw" style={{ background: colourHex }} /><span><small>{dayLong(day, p.lang)} · {th ? colourWord : capWord(colourWord)}</small><b>{pinPrompt}</b></span>
            {member && flipped ? <em>{ringsNode(posted || luck?.paid ? t('collectedN', boost ?? 1) : t('waiting', boost ?? 1))}</em> : null}</div>
        ) : null}
        {member ? (
          <div className="soi-comp"><Av a={{ name: p.myName, photo: p.myPhoto }} /><button type="button" className="soi-ph" onClick={() => openComposer('post')}>{t('whatColour', colourWord)}</button>
            <button type="button" className="soi-pill" id="soiPostBtn" onClick={() => openComposer('post')}>{t('post')}</button></div>
        ) : null}
        {feed === undefined ? <><div className="soi-skel" /><div className="soi-skel" /><div className="soi-skel" /></> : feed === null || !feed.length ? empty(feed === null) : feed.map((it) => (
          <Post key={it.id} it={it} t={t} lang={p.lang} onHeart={() => heart(it)} onRep={() => (p.who === 'out' ? needSignIn(() => undefined) : p.onComments(it.id))}
            onShare={() => { if (!needSignIn(() => undefined)) p.onShare(it.body); }} onMore={() => openMore('post', it.id, it.author)} />
        ))}
        {feed && feed.length ? <div className="soi-end">{t('caughtUp')}</div> : null}
      </div>
    );
    return (
      <div className="soi-pad">
        <div className="soi-comp"><Av a={{ name: member ? p.myName : p.who === 'visitor' ? 'V' : '?', photo: member ? p.myPhoto : null }} />
          <button type="button" className="soi-ph" onClick={() => openComposer('ask')}>{t('askAnything')}</button>
          <button type="button" className="soi-pill" id="soiAskBtn" onClick={() => openComposer('ask')}>{t('ask')}</button></div>
        {/* round 13 (founder): no "doesn't earn Rings" lines on member screens; that rule lives in How to win > Fair play */}
        {member ? null : <p className="soi-fine top">{p.who === 'visitor' ? t('youVisitor') : t('askNoJoin')}</p>}
        {qs === undefined ? <><div className="soi-skel" /><div className="soi-skel" /><div className="soi-skel" /></> : qs === null || !qs.length ? empty(qs === null) : qs.map((q) => (
          <Question key={q.id} q={q} t={t} lang={p.lang} member={member} onOpen={() => p.onQuestion(q.id)} onBack={() => back(q)} onShare={() => p.onShare(q.body, q.id)} onMore={() => openMore('q', q.id, q.author)} />
        ))}
        {qs && qs.length ? <div className="soi-end">{t('caughtUp2')}</div> : null}
      </div>
    );
  };

  return (
    <div className="soi" id="soiView" lang={p.lang}>
      {ids.map((s) => <div key={s} className={`soi-bgl${s === sec ? ' on' : ''}`} style={{ backgroundImage: `url(${BG[s]})` }} aria-hidden="true" />)}
      <IconRail items={items} cur={sec} onPick={setSec} cls="soi" id="soiRail" />
      <RailStage cur={sec} render={render} railId="soiRail" cls="soi-stage" />
      {sheet ? createPortal(<div className="soi-layer" lang={p.lang}><div className="soi-shade" onClick={() => setSheet(null)} />
      {sheet === 'signin' ? (
        <div className="soi-sheet" id="soiSignin" role="dialog" aria-label={why === 'ask' ? t('askNoJoinH') : why === 'report' ? t('repH') : why === 'read' ? t('readH') : t('heartNoJoinH')}>
          <h3>{why === 'ask' ? t('askNoJoinH') : why === 'report' ? t('repH') : why === 'read' ? t('readH') : t('heartNoJoinH')}</h3>
          <p>{why === 'ask' ? t('askNoJoinP') : why === 'report' ? t('repP') : why === 'read' ? t('readP') : t('heartNoJoinP')}</p>
          {go.lineOn ? <button type="button" className="soi-btn line" id="soiLine" disabled={go.busy} onClick={() => { p.onVisitorGo(); void go.go('line'); }}>{t('line')}</button> : null}
          {go.goog || !go.lineOn ? <button type="button" className="soi-btn goog" id="soiGoogle" disabled={go.busy} onClick={() => { p.onVisitorGo(); void go.go('google'); }}>{t('google')}</button> : null}
        </div>
      ) : sheet === 'more' && menu ? (
        <div className="soi-sheet soi-menu" id="soiMore" role="dialog" aria-label={menu.step === 'menu' ? t('more') : t('report')}>
          {menu.step === 'menu' ? (<>
            <button type="button" className="soi-row danger" id="soiReport" onClick={() => setMenu({ ...menu, step: 'why' })}>{t('report')}</button>
            <button type="button" className="soi-row danger" id="soiBlock" onClick={doBlock}>{t('blockX', menu.author.name || '')}</button>
          </>) : (<>
            <h3>{t('reportWhy')}</h3>
            <button type="button" className="soi-row" data-reason="spam" onClick={() => doReport('spam')}>{t('rSpam')}</button>
            <button type="button" className="soi-row" data-reason="unsafe" onClick={() => doReport('unsafe')}>{t('rUnsafe')}</button>
          </>)}
          <button type="button" className="soi-row x" onClick={() => { setSheet(null); setMenu(null); }}>{t('close')}</button>
        </div>
      ) : sheet ? (
        <div className="soi-sheet" id="soiCompose" role="dialog" aria-label={sheet === 'ask' ? t('askQ') : t('postThread')}>
          <h3>{sheet === 'ask' ? t('askQ') : t('postThread')}</h3>
          <p>{sheet === 'ask' ? (member ? t('qPublic') : t('qVisitor')) : flipped && !posted ? t('luckArrive', boost ?? 1) : t('qPublic')}</p>
          <textarea id="soiText" value={text} maxLength={sheet === 'ask' ? 200 : 280} placeholder={sheet === 'ask' ? t('askAnything') : t('whatColour', colourWord)} onChange={(e) => setText(e.target.value)} />
          {sheet === 'post' ? (
            <label className="soi-photo">{photo ? <span className="soi-thumb" style={{ backgroundImage: `url('${photo}')` }} /> : RI.cam}<span>{t('addPhoto')}</span>
              <input type="file" accept="image/*" onChange={pickPhoto} hidden /></label>
          ) : null}
          <button type="button" className="soi-btn send" id="soiSend" disabled={busy} onClick={send}>{sheet === 'ask' ? t('ask') : t('post')}</button>
        </div>
      ) : null}</div>, document.body) : null}
    </div>
  );
}
