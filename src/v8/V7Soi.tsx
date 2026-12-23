/**
 * Revamp 7 Dec: Feed → Soi (3rd top tab, Thai ซอย). Exactly the founder-approved prototype (soi_proto, Version 5):
 * Luck (flip card, day colour, fortune, +N seal, Post to collect, "Your week of luck" dots) · Thread (X/Threads-style feed with
 * heart / comment / share) · Questions (open to visitors). Members see 3 sections, visitors and signed-out people 2.
 * Every read is null when its RPC is missing (before m314) → a quiet empty line, never an error.
 */
import { tx } from './tx';
import { luckStory, luckyNumber, luckySpot, mapsUrl, toNextCard, todaysFaces } from './luckCard';
import { shareCard } from './rankStory';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { IconRail, RailStage, RI, ringsNode, useRail } from './IconRail';
import { RV7_EN, rv7Tx, type Rv7Key, type Rv7T } from './rv7Strings';
import { ago, bkkDay, capWord, dayColour, dayLong, dayShort, streakRun, visitorTextOk } from './revamp7';
import * as A from './soiApi';
import { useJoinGo } from './JoinPrompt';
import { pushDailyAsk } from './V5PushOptIn';
import { v5CompressImage, v5DailyPhotoCheck } from './v5Live';
import { r10Tx } from './ret10';
import { AskText } from './askTr';
import { LuckWardrobe, lwTx } from './LuckWardrobe';
import { useBackLayer } from './backStack';
import { BestPostLine } from './bestLine';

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
  /** false while another bottom tab is open (the Back layer below only counts while Soi is on screen) */
  active?: boolean;
}

const BG: Record<string, string> = { luck: bgLuck, thread: bgThread, qs: bgQs };

const Av: React.FC<{ a: { name: string; photo: string | null }; s?: number }> = ({ a, s }) => (
  <span className={`soi-av${a.photo ? '' : ' ph'}`} style={{ ...(a.photo ? { backgroundImage: `url('${a.photo}')` } : {}), ...(s ? { width: s, height: s } : {}) }}>
    {a.photo ? null : <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="9" r="4" /><path d="M4.5 21c.6-4.2 3.6-6.5 7.5-6.5s6.9 2.3 7.5 6.5z" /></svg>}</span>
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
        <AskText L={trL(t)} kind="s" id={it.id} text={it.body} as="p" toggle iconToggle />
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
        <AskText L={trL(t)} kind="q" id={q.id} text={q.body} as="p" toggle iconToggle />
        <div className="soi-acts">
          <button type="button" aria-label={t('replyOpen')} onClick={p.onOpen}>{RI.rep}{q.answers}</button>
          {a && a.can_back !== false && !a.author.me ? <button type="button" className={a.backed ? 'on' : ''} aria-pressed={a.backed} aria-label="▲" onClick={p.onBack}>{RI.up}{a.backs}</button> : null}
          <button type="button" aria-label={t('share')} onClick={p.onShare}>{RI.share}</button>
        </div>
        {a ? <button type="button" className="soi-reply" onClick={p.onOpen}><Av a={a.author} s={22} /><span><b>{a.author.name}</b> <AskText L={trL(t)} kind="a" id={a.id} text={a.body} className="soi-rt" /></span></button> : null}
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
  const [lwCol, setLwCol] = useState<string | null>(null);   // the colour the member picked on the lucky card (composer prompt)
  const [sheet, setSheet] = useState<null | 'post' | 'ask' | 'signin' | 'more'>(null);
  // 8 Dec: Back from Thread / Questions goes to the first sub-tab (Luck) before Soi itself closes; one history step however many sub-tab taps
  const [armed, setArmed] = useState(false);
  useEffect(() => { setArmed(true); }, []);   // after the app's own Soi layer, so Back closes this one first
  useBackLayer(armed && p.active !== false && sec !== ids[0], () => setSec(ids[0]));
  useBackLayer(!!sheet, () => setSheet(null));   // 8 Dec QA: Android Back closes the composer / sheets, never the app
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
  const spot = luckySpot(day); const spotName = th ? spot.th : tx(spot.en);
  const faces = todaysFaces(feed || [], day);
  const shareLuck = async (e: React.MouseEvent) => {
    e.stopPropagation();
    const link = p.luckLink ? p.luckLink() : `${location.origin}${import.meta.env.BASE_URL || '/app/'}?feed=soi`;
    const blob = await luckStory({ day: dayLong(day, p.lang), colour: th ? colourWord : capWord(colourWord), hex: colourHex, fortune: other ? t('showColour', colourWord) : String((th ? luck?.fortune_th : tx(luck?.fortune_en)) || ''),
      label: t('luckyColour'), boost: `+${boost ?? 1}`, brand: 'Kring', link });
    await shareCard(blob, { name: `kring-luck-${day}.png`, caption: t('shLuckT'), link, copy: async (x) => { try { await navigator.clipboard.writeText(x); return true; } catch { return false; } }, toast: p.toast, copied: t('linkCopied') });
  };
  // a soft reveal the first time the card is opened each day (still under reduced motion)
  const tapFlipped = useRef(false);   // a tap flip has its own turn; the reveal is only for a card already flipped earlier today
  const pinPrompt = th ? (luck?.prompt_th || t('showColour', colourWord)) : other ? t('showColour', colourWord) : (tx(luck?.prompt_en || '') || t('showColour', colourWord));

  const flip = (quiet?: boolean) => {
    if (!member || flipped || flipping) return;
    if (!p.verified) { if (!quiet) { p.toast(t('verifyFirst')); p.onVerify(); } return; }
    setFlipping(true); tapFlipped.current = true;
    A.luckFlip().then((r) => { setLuck((l) => (l ? { ...l, flipped: true, boost: r.boost, golden: r.golden, colour: r.colour || l.colour, colour_hex: r.colour_hex || l.colour_hex,
      fortune_en: r.fortune_en || l.fortune_en, fortune_th: r.fortune_th || l.fortune_th, paid: r.paid, posted: r.posted,
      week: (l.week || []).map((w) => (w.day === r.day ? { ...w, flipped: true, boost: r.boost, golden: r.golden, paid: r.paid } : w)) } : l)); pushDailyAsk(); })
      .catch((e: A.SoiError) => { if (e.code === 'VERIFY_FIRST') { if (!quiet) p.onVerify(); } else if (!quiet) p.toast(t('tryAgain')); })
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
  const wk = week.length ? week : Array.from({ length: 7 }, (_, i) => ({ day: bkkDay(Date.now() - (6 - i) * 864e5), flipped: false } as A.LuckDay));
  const [weekOpen, setWeekOpen] = useState(() => { try { return localStorage.getItem('kr8_week_open') === '1'; } catch { return false; } });
  useEffect(() => { try { localStorage.setItem('kr8_week_open', weekOpen ? '1' : '0'); } catch { /* private */ } }, [weekOpen]);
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
        {/* 8 Dec lucky card: shirt + parrots + goal chips; renders nothing while the luck switch is off (luckToday → null) or for visitors */}
        {luck ? (
          <LuckWardrobe lang={p.lang} day={day} boost={boost} hold={!!sheet} golden={!!luck.golden} collected={posted || !!luck.paid} flipped={flipped} serverGoal={luck.goal}
            status={flipped && boost != null ? (posted || luck.paid ? t('collectedN', boost) : t('waiting', boost)) : null}
            onPick={(g) => { flip(true); void A.luckGoal(g); }}
            onPost={(en, thn) => { const w = th ? thn.replace(/^สี/, '') : en.toLowerCase(); setLwCol(w); openComposer('post'); }} />
        ) : null}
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
        <div className={`soi-week${weekOpen ? ' open' : ''}`}>
          {/* 8 Dec: the whole week block is ONE collapsible glass row (closed by default, remembered per phone) */}
          <button type="button" className="soi-wkrow" id="soiWeekToggle" aria-expanded={weekOpen} aria-controls="soiWeekBody" onClick={() => setWeekOpen(!weekOpen)}>
            <b>{t('weekShort')}</b>
            <span className="soi-mini" aria-hidden="true">{wk.map((w) => <i key={w.day} className={`${w.flipped ? 'done' : ''}${w.day === day && !w.flipped ? ' now' : ''}`} />)}</span>
            {run > 0 ? <span className="soi-wkrun">{run === 1 ? t('inRow1') : t('inRow', run)}</span> : null}
            <svg className={weekOpen ? 'up' : ''} viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
          </button>
          {weekOpen ? <div className="soi-wkbody" id="soiWeekBody">
          <div className="soi-dots">
            {wk.map((w) => (
              <span key={w.day} className={`d${w.flipped ? ' done' : ''}${w.day === day && !w.flipped ? ' now' : ''}`}><i />{dayShort(w.day, p.lang)}</span>
            ))}
          </div>
          {/* round 5 (Thai user test): two small sections, one rule per line */}
          <div className="soi-rules" id="soiLuckRules">
            <div><h5>{t('lkStreakH')}</h5><p>{ringsNode(t('lkStreak3', 3))}</p><p>{ringsNode(t('lkStreak7', 10))}</p></div>
            <div><h5>{t('lkCardsH')}</h5><p>{ringsNode(t('lkMost'))}</p><p>{ringsNode(t('lkSome'))}</p><p>{ringsNode(t('lkGold'))}</p></div>
          </div>
          </div> : null}
        </div>
      </div>
    );
    if (s === 'thread') return (
      <div className="soi-pad">
        {/* 8 Dec polish: ONE calm composer line (the old gradient prompt banner + composer row are merged): today's colour dot, the prompt, Post */}
        {member || (luck && (luck.prompt_en || luck.colour)) || p.who === 'out' ? (
          <div className="soi-comp" id="soiPin"><span className="soi-psw" style={{ background: colourHex }} aria-hidden="true" />
            {member ? <button type="button" className="soi-ph" onClick={() => openComposer('post')}>{t('whatColour', colourWord)}</button> : <span className="soi-ph static">{pinPrompt}</span>}
            {member && flipped ? <em className="soi-wait">{ringsNode(posted || luck?.paid ? t('collectedN', boost ?? 1) : t('waiting', boost ?? 1))}</em> : null}
            {member ? <button type="button" className="soi-pill" id="soiPostBtn" onClick={() => openComposer('post')}>{t('post')}</button> : null}</div>
        ) : null}
        <BestPostLine lang={p.lang} id="soiBestLine" />
        {member ? <p className="soi-rhint" id="soiRingsHint">{ringsNode(p.lang === 'th' ? 'รูปที่ผ่านการอนุมัติ +2 ริง (โพสต์ที่ได้ริงวันละ 2 โพสต์)' : tx('+2 Rings for an approved photo (2 paying posts a day)'))}</p> : null}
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
          <p>{sheet === 'ask' ? (member ? t('qPublic') : t('qVisitor')) : flipped && !posted ? t('luckArrive', boost ?? 1) : (p.lang === 'th' ? 'โพสต์ของคุณทุกคนเห็นได้' : p.lang === 'en' ? tx("Your post is public.") : t('qPublic'))}</p>
          {sheet === 'post' ? <BestPostLine lang={p.lang} id="soiPostBestLine" cls="in" /> : null}
          {sheet === 'post' ? <div className="soi-lwprompt"><small>{lwTx(p.lang).prompt}</small><b>{lwCol ? t('showColour', lwCol) : pinPrompt}</b></div> : null}
          <textarea id="soiText" value={text} maxLength={sheet === 'ask' ? 200 : 280} placeholder={sheet === 'ask' ? t('askAnything') : t('whatColour', lwCol || colourWord)} onChange={(e) => setText(e.target.value)} />
          {sheet === 'post' ? (
            <div className="soi-lwph">
              <label>{RI.cam}<span>{lwTx(p.lang).take}</span><input type="file" accept="image/*" capture="environment" onChange={pickPhoto} hidden /></label>
              <label><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="3" /><circle cx="9" cy="10" r="1.8" /><path d="M4 18l5-5 4 4 3-3 4 4" /></svg><span>{lwTx(p.lang).gallery}</span><input type="file" accept="image/*" onChange={pickPhoto} hidden /></label>
              {photo ? <span className="soi-thumb" style={{ backgroundImage: `url('${photo}')` }} /> : null}
            </div>
          ) : null}
          <button type="button" className="soi-btn send" id="soiSend" disabled={busy} onClick={send}>{sheet === 'ask' ? t('ask') : t('post')}</button>
        </div>
      ) : null}</div>, document.body) : null}
    </div>
  );
}
