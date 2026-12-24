/**
 * Soi → Thread (24 Dec, founder-approved picture thread-v1): one open feed. Today's cards on top, Mango's question of the day, then posts and
 * questions together; a parrot answers every one of them. Visitors may ask, reading needs no sign-in. No Rings lines here (only the best post wins).
 */
import { gin } from './gettingIn';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import * as A from './soiApi';
import { AskText } from './askTr';
import { createAskApi, type AskAnswer, type AskThreadData } from './askThai';
import { RI, RingsMark } from './IconRail';
import { rv7Tx, type Rv7T } from './rv7Strings';
import { ago, bkkDay, visitorTextOk } from './revamp7';
import { useJoinGo } from './JoinPrompt';
import { alertsMoment } from './V7Alerts';
import { openSafe, safeTx } from './safeAct';
import { deleteMyWords, delWordsTx } from './delPost';
import { useBackLayer } from './backStack';
import { v5CompressImage, v5DailyPhotoCheck, v5SpotCheck } from './v5Live';
import { r10Tx } from './ret10';
import type { Deck } from './luckPick';
import { loadDeck } from './LuckShop';
import { keepDraft, splitCards, takeDraft, thTx, type Parrot, type TItem, type Tag, type ThreadFeed } from './threadLogic';
import lane from './art/rv7/thread-lane.webp';
import './thread.css';

export type Mode = 'post' | 'ask' | 'spotted' | 'plan';
export interface ThreadProps {
  lang: string; uid: string | null; who: 'member' | 'visitor' | 'out'; verified: boolean; myName: string; myPhoto: string | null; active: boolean; deck: Deck | null;
  toast: (m: string) => void; onJoin: () => void; onVerify: () => void; onVisitorGo: () => void;
  onComments: (postId: string) => void; onShare: (text: string, q?: string) => void;
  /** member: back to the street (visitors have no street, so no arrow) */ onBack?: () => void;
  /** "Post my card" from the Luck shop: opens the composer with the card's words */ words?: { n: number; text: string } | null; onWords?: () => void;
  onPosted?: (luckPaid: number) => void;
}

const base = () => import.meta.env.BASE_URL || '/app/';
const bird = (s: 'kaew' | 'mango') => `${base()}media/parrots/twins/${s}.webp`;
const trL = (t: Rv7T) => (en: string) => (en === 'Translated' ? t('trDone') : en === 'See original' ? t('trOrig') : en === 'See translation' ? t('trSee') : en);
const Up = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6" /></svg>;
const Back = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>;
const Face: React.FC<{ name: string; photo: string | null; s: number }> = ({ name, photo, s }) => (photo
  ? <i className="th-av" style={{ width: s, height: s, backgroundImage: `url('${photo}')` }} aria-hidden="true" />
  : <i className="th-av ph" style={{ width: s, height: s, fontSize: Math.round(s * 0.42) }} aria-hidden="true">{(Array.from(name || '')[0] || '·').toUpperCase()}</i>);
/** a post's photo: asked for only when it is nearly on screen, then kept for this visit */
const PICS = new Map<string, string>();
const Pic: React.FC<{ id: string; src: string | null }> = ({ id, src }) => {
  const [u, setU] = useState<string | null>(src || PICS.get(id) || null); const [no, setNo] = useState(false); const el = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (u || no || !el.current) return undefined; let on = true;
    const get = () => { void A.threadPhoto(id).then((x) => { if (!on) return; if (x) { PICS.set(id, x); setU(x); } else setNo(true); }); };
    if (typeof IntersectionObserver === 'undefined') { get(); return () => { on = false; }; }
    const io = new IntersectionObserver((e) => { if (e.some((x) => x.isIntersecting)) { io.disconnect(); get(); } }, { rootMargin: '400px' }); io.observe(el.current);
    return () => { on = false; io.disconnect(); };
  }, [id, u, no]);
  return no ? null : u ? <img className="th-im" src={u} alt="" /> : <div className="th-im wait" ref={el} />;
};
const SEEN = new Map<string, number>();   // when a post first showed on this phone (a visitor heart sends its time on screen)

export function ThreadView(p: ThreadProps) {
  const t = rv7Tx(p.lang); const w = thTx(p.lang); const th = p.lang === 'th'; const member = p.who === 'member'; const L = trL(t);
  const [feed, setFeed] = useState<ThreadFeed | null | undefined>(undefined);
  const [page, setPage] = useState<TItem | null>(null);
  const [comp, setComp] = useState<Mode | null>(null); const [text, setText] = useState(''); const [photo, setPhoto] = useState<string | null>(null); const [busy, setBusy] = useState(false);
  const [gate, setGate] = useState<null | 'heart' | 'report'>(null);
  const [menu, setMenu] = useState<null | { kind: 'post' | 'q' | 'a'; id: string; author: { id: string; name: string }; step: 'menu' | 'why' | 'own' | 'del' }>(null);
  const dw = delWordsTx(p.lang); const [goneA, setGoneA] = useState<string[]>([]);
  const [more, setMore] = useState(false);
  const go = useJoinGo('soi_visitor', 'ask', () => { setComp(null); setGate(null); p.onJoin(); });
  const live = p.active;
  // the floating Rings and ? buttons sit exactly on the writing line: they step aside while Thread is on screen
  useEffect(() => { const c = document.documentElement.classList; c.toggle('th-on', live); return () => c.remove('th-on'); }, [live]);
  useBackLayer(live && !!page, () => setPage(null)); useBackLayer(live && !!comp, () => setComp(null)); useBackLayer(live && !!(menu || gate), () => { setMenu(null); setGate(null); });

  const load = useCallback(() => { void A.threadFeed(p.who).then(setFeed); }, [p.who, p.uid]);   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(load, [load]);
  // a parrot answers within seconds: look again a few times while one is reading
  const typing = !!feed && (feed.items.some((x) => x.typing) || !!feed.pin?.typing); const looks = useRef(0);
  useEffect(() => { if (!typing) { looks.current = 0; return undefined; } if (looks.current > 7) return undefined; const id = window.setTimeout(() => { looks.current += 1; load(); }, 3000 + looks.current * 1500); return () => window.clearTimeout(id); }, [feed, typing]);   // eslint-disable-line react-hooks/exhaustive-deps
  const loadMore = () => { if (!feed?.next || more) return; setMore(true); void A.threadFeed(p.who, feed.next).then((d) => { if (d) setFeed((f) => { const have = new Set((f?.items || []).map((x) => x.id)); return { pin: f?.pin || null, items: [...(f?.items || []), ...d.items.filter((x) => !have.has(x.id))], next: d.next }; }); }).finally(() => setMore(false)); };
  const patch = (id: string, fn: (x: TItem) => TItem) => { setFeed((f) => (f ? { ...f, pin: f.pin?.id === id ? fn(f.pin) : f.pin, items: f.items.map((x) => (x.id === id ? fn(x) : x)) } : f)); setPage((x) => (x && x.id === id ? fn(x) : x)); };
  const { cards, rest } = useMemo(() => splitCards(feed?.items || [], bkkDay()), [feed]);

  const [own, setOwn] = useState<Deck | null>(null); const deck = p.deck || own;
  useEffect(() => { if (!p.deck && !own && cards.length) void loadDeck().then(setOwn).catch(() => undefined); }, [cards.length, p.deck]);   // eslint-disable-line react-hooks/exhaustive-deps

  // ── composer ──
  const openComp = (m: Mode, words = '') => {
    const k: Mode = member ? m : 'ask';
    if (k !== 'ask' && !p.verified) { p.toast(t('verifyFirst')); p.onVerify(); return; }
    setText(words.slice(0, 280)); setPhoto(null); setComp(k);
  };
  useEffect(() => { if (p.words && p.words.text) { openComp('post', p.words.text); p.onWords?.(); } }, [p.words?.n]);   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (p.who === 'out') return; const d = takeDraft(); if (d) openComp('ask', d); }, [p.who]);   // eslint-disable-line react-hooks/exhaustive-deps
  const done = () => { setComp(null); setPage(null); load(); document.getElementById('thFeed')?.scrollTo({ top: 0 }); };   // your own post is the first thing you see
  const max = comp === 'ask' ? 200 : 280;
  const send = () => {
    const v = text.trim(); const rt = r10Tx(p.lang); const m = comp; if (!m || busy) return;
    if (m === 'ask') { const ok = visitorTextOk(v); if (!ok.ok) { p.toast(ok.why === 'short' || ok.why === 'long' ? t('writeMore') : t('noLinks')); return; } }
    else if (v.length < 3) { p.toast(t('writeMore')); return; }
    setBusy(true);
    // every post photo passes the automatic photo check first (m242); a Spotted photo may be a street with nobody in it
    const checked = m !== 'ask' && photo ? v5DailyPhotoCheck(photo).catch(() => 'error' as const).then(async (r) => {
      if (r === 'ok') return true;
      if (r === 'noperson' && m === 'spotted') { const s = await v5SpotCheck(photo); if (s === 'ok') return true; p.toast(s === 'text' ? rt.phText : s === 'child' ? rt.phChild : rt.phCheckErr); return false; }
      p.toast(r === 'noperson' ? rt.phNoPerson : r === 'notyou' || r === 'other' ? rt.phNotYou : r === 'text' ? rt.phText : r === 'child' ? rt.phChild : rt.phCheckErr); return false;
    }) : Promise.resolve(true);
    void checked.then(async (ok) => {
      if (!ok) return;
      if (m === 'ask') { const r = await A.soiAsk(v); done(); p.toast(r.status === 'pending' ? t('qHeld') : member ? t('qPosted') : t('qPostedV')); if (member) alertsMoment('reply'); return; }
      const r = await A.soiPost(v, photo);
      if (m === 'spotted' || m === 'plan') await A.threadTag(r.id, m);
      done(); p.toast(r.luck_paid > 0 ? t('ringsCollected', r.luck_paid) : w('posted')); p.onPosted?.(r.luck_paid); alertsMoment('reply');
    }).catch((e: A.SoiError) => {
      p.toast(e.code === 'DAY_LIMIT' ? t('dayLimit') : e.code === 'LINK' || e.code === 'BAD_TEXT' ? t('noLinks') : e.code === 'VERIFY_FIRST' ? t('verifyFirst') : e.code === 'NO_CARD' || e.code === 'MEMBERS_ONLY' ? (p.who === 'visitor' ? gin(p.lang).finishCard : t('membersOnly'))
        : e.code === 'PHOTO_CHECK' || e.code === 'BAD_PHOTO' ? rt.phCheckErr : t('tryAgain'));
    }).finally(() => setBusy(false));
  };
  const pick = (e: React.ChangeEvent<HTMLInputElement>) => { const f = e.target.files?.[0]; if (f) void v5CompressImage(f, 1080, 390000).then(setPhoto).catch(() => p.toast(t('tryAgain'))); e.target.value = ''; };

  // ── hearts, up-votes, reports ──
  const heart = (it: TItem) => {
    if (p.who === 'out') { setGate('heart'); return; }
    if (it.kind === 'ask' && !member) { p.toast(t('backOnly')); return; }
    const on = !it.liked; patch(it.id, (x) => ({ ...x, liked: on, hearts: Math.max(0, x.hearts + (on ? 1 : -1)) }));
    const fn: Promise<{ liked: boolean; n?: number }> = it.kind === 'ask' ? A.voteQuestion(it.id, on).then((n) => ({ liked: on, n }))
      : member ? A.memberHeart(it.id).then((r) => ({ liked: r.liked, n: r.likes })) : A.visitorHeart(it.id, Date.now() - (SEEN.get(it.id) || Date.now())).then((r) => ({ liked: r.liked, n: r.hearts }));
    fn.then((r) => patch(it.id, (x) => ({ ...x, liked: r.liked, hearts: typeof r.n === 'number' ? r.n : x.hearts })))
      .catch((e: A.SoiError) => { patch(it.id, (x) => ({ ...x, liked: it.liked, hearts: it.hearts })); p.toast(e.code === 'VERIFY_FIRST' ? t('verifyFirst') : t('tryAgain')); });
  };
  const gone = (keep: (x: TItem) => boolean) => { setFeed((f) => (f ? { ...f, items: f.items.filter(keep) } : f)); setPage(null); };
  const report = (reason: A.SoiReportReason) => {
    const m = menu; setMenu(null); if (!m) return; if (p.who === 'out') { setGate('report'); return; }
    (m.kind === 'post' ? A.reportPost(m.id, reason) : A.reportQuestion(m.id, reason, m.kind)).then(() => { if (m.kind !== 'a') gone((x) => x.id !== m.id); else setPage((x) => (x ? { ...x } : x)); p.toast(t('reported')); }).catch(() => p.toast(t('tryAgain')));
  };
  const block = () => { const m = menu; setMenu(null); if (!m) return; if (p.who === 'out') { setGate('report'); return; } openSafe({ name: m.author.name || '', block: () => A.blockUser(m.author.id).then(() => { gone((x) => x.author.id !== m.author.id); p.toast(safeTx(p.lang).done); }).catch(() => p.toast(t('tryAgain'))) }); };

  const del = () => {
    const m = menu; setMenu(null); if (!m) return;
    deleteMyWords(m.kind === 'a' ? 'answer' : 'post', m.id).then(() => { if (m.kind === 'a') { setGoneA((x) => [...x, m.id]); load(); } else gone((x) => x.id !== m.id); p.toast(dw.done); }).catch(() => p.toast(dw.fail));
  };

  const open = (it: TItem) => { if (it.kind === 'ask' || it.card !== null) setPage(it); else if (p.who === 'out') setGate('heart'); else p.onComments(it.id); };
  const tagEl = (tag: Tag) => (tag === 'spotted' || tag === 'plan' ? <em className={`th-tag${tag === 'plan' ? ' p' : ''}`}>{w(tag)}</em> : null);
  const say = (x: Parrot, cls = '') => <p className={`th-say${cls}`} key={x.side} lang={th ? 'th' : 'en'}><img src={bird(x.side)} alt="" width={24} height={24} /><span><b>{w(x.side)}</b> {th ? x.th : x.en}</span></p>;
  const name = (it: TItem) => (it.mango ? w('mango') : it.author.me ? t('you') : it.author.name || t('visitor'));
  const cardTitle = (it: TItem) => (it.card !== null && deck ? deck.cards[it.card].t[th ? 1 : 0] : '');

  const row = (it: TItem, big = false) => {
    if (!SEEN.has(it.id)) SEEN.set(it.id, Date.now());
    const q = it.kind === 'ask'; const n = it.replies;
    return (
      <article className={`th-po${it.mango ? ' m' : ''}`} key={it.id} data-post={it.id} data-kind={it.kind}>
        {it.mango ? <img className="th-av" src={bird('mango')} alt="" width={40} height={40} /> : <Face name={it.author.name} photo={it.author.photo} s={40} />}
        <div className="th-t">
          <div className="th-nm"><b>{name(it)}</b>{it.mango ? <em className="th-tag">{w('tq')}</em> : it.author.visitor ? <em className="th-tag p">{t('visitor')}</em> : tagEl(it.tag)}
            {it.mango ? null : <span>{it.pending ? t('pending') : ago(it.at, Date.now(), p.lang)}</span>}
            {it.mango && !it.author.me ? null : <button type="button" className="th-more" aria-label={t('more')} onClick={() => setMenu({ kind: q ? 'q' : 'post', id: it.id, author: it.author, step: it.author.me ? 'own' : 'menu' })}>{RI.more}</button>}</div>
          {q ? <div role="button" tabIndex={0} className="th-open" onClick={() => !big && open(it)}><AskText L={L} kind="q" id={it.id} text={it.body} as="p" className="th-q" toggle={big} iconToggle={big} /></div>
            : <AskText L={L} kind="s" id={it.id} text={it.body} as="p" className="th-tx" toggle iconToggle />}
          {it.photo || it.lazy ? <Pic id={it.id} src={it.photo} /> : null}
          {big ? null : <>
            {it.prev.slice(0, it.mango ? 2 : 1).map((x) => <button type="button" className="th-say b" key={x.id} onClick={() => open(it)}><Face name={x.name} photo={x.photo} s={24} /><span><b>{x.name}</b> <AskText L={L} kind={x.kind} id={x.id} text={x.body} className="th-in" /></span></button>)}
            {it.parrots[0] ? say(it.parrots[0]) : it.typing ? <p className="th-say"><img src={bird(it.kind === 'ask' ? 'kaew' : 'mango')} alt="" width={24} height={24} /><span className="th-dots" aria-label="…"><i /><i /><i /></span></p> : null}
          </>}
          <div className="th-acts">
            <button type="button" className={it.liked ? 'on' : ''} aria-pressed={it.liked} aria-label={q ? '▲' : '♥'} onClick={() => heart(it)}>{q ? <Up /> : RI.heart}{it.hearts || ''}</button>
            {big && q ? null : <button type="button" className="th-rep" onClick={() => open(it)}>{RI.rep}{n ? (n === 1 ? w('r1') : w('rn', n)) : q ? w('addAns') : w('reply')}</button>}
            <button type="button" aria-label={t('share')} onClick={() => p.onShare(it.body, q ? it.id : undefined)}>{RI.share}</button>
          </div>
        </div>
      </article>
    );
  };
  const tile = (it: TItem, big = false) => <><em lang={th ? 'th' : 'en'}>{cardTitle(it)}</em><span><Face name={it.author.name} photo={it.author.photo} s={big ? 28 : 20} />{name(it)}</span></>;
  const head = (title: string, back: (() => void) | undefined, right?: React.ReactNode) => <header className="th-hd">{back ? <button type="button" id="thBack" aria-label={w('back')} onClick={back}><Back /></button> : null}<h2>{title}</h2>{right}</header>;
  const gateBtns = (extra?: () => void) => <>
    {go.lineOn ? <button type="button" className="th-go l" id="soiLine" disabled={go.busy} onClick={() => { extra?.(); p.onVisitorGo(); void go.go('line'); }}>{t('line')}</button> : null}
    {go.goog || !go.lineOn ? <button type="button" className={`th-go${go.lineOn ? '' : ' l'}`} id="soiGoogle" disabled={go.busy} onClick={() => { extra?.(); p.onVisitorGo(); void go.go('google'); }}>{t('google')}</button> : null}
  </>;
  const PH: Record<Mode, string> = { post: w('postPh'), ask: w('askSoi'), spotted: w('spottedPh'), plan: w('planPh') };

  return (
    <div className="th" id="thread" lang={p.lang}>
      <div className="th-bg" style={{ backgroundImage: `url(${lane})` }} aria-hidden="true" />
      <div className="th-col" hidden={!!page}>
        {head(t('thread'), p.onBack)}
        <div className="th-scroll" id="thFeed">
          <p className="th-best"><RingsMark />{w('best')}</p>
          {cards.length ? <section className="th-cards" aria-label={w('cards')}><h3>{w('cards')}</h3><div>{cards.map((c) => <button type="button" className="th-card" key={c.id} onClick={() => setPage(c)}>{tile(c)}</button>)}</div></section> : null}
          {feed === undefined ? <><i className="th-skel" /><i className="th-skel" /><i className="th-skel" /></> : null}
          {feed?.pin ? row(feed.pin) : null}
          {rest.map((x) => row(x))}
          {feed === null || (feed && !feed.pin && !feed.items.length) ? <div className="th-empty"><b>{t('quiet')}</b><span>{t('quietP')}</span></div> : null}
          {feed?.next ? <button type="button" className="th-link" disabled={more} onClick={loadMore}>{w('more')}</button> : null}
        </div>
        <div className="th-bar">
          {member ? <div className="th-chips">{(['ask', 'spotted', 'plan'] as Mode[]).map((m) => <button type="button" key={m} data-mode={m} onClick={() => openComp(m)}>{w(m)}</button>)}</div> : null}
          <button type="button" className="th-in0" id="thSay" onClick={() => openComp(member ? 'post' : 'ask')}><span>{member ? w('say') : w('askSoi')}</span><i><Up /></i></button>
        </div>
      </div>

      {page ? <div className="th-col" id="thPage">
        {head(t('thread'), () => setPage(null))}
        {page.kind === 'ask' ? <QPage p={p} it={page} gone={goneA} top={row(page, true)} say={say} onGate={() => setGate('heart')} onMenu={(id, author) => setMenu({ kind: 'a', id, author, step: author.id === p.uid ? 'own' : 'menu' })} onCount={(n) => patch(page.id, (x) => (x.replies === n ? x : { ...x, replies: n }))} />
          : <div className="th-scroll"><div className="th-card big">{tile(page, true)}</div>{row(page)}</div>}
      </div> : null}

      {comp ? createPortal(<div className="th thc" id="soiCompose" role="dialog" aria-label={w(comp)} lang={p.lang}>
        {head(w(comp), undefined, <button type="button" className="th-x" onClick={() => setComp(null)}>{w('cancel')}</button>)}
        <div className="th-scroll">
          {member ? <div className="th-chips m">{(['post', 'ask', 'spotted', 'plan'] as Mode[]).map((m) => <button type="button" key={m} data-mode={m} aria-pressed={m === comp} onClick={() => setComp(m)}>{w(m)}</button>)}</div> : null}
          <div className="th-nm who"><Face name={member ? p.myName : 'V'} photo={member ? p.myPhoto : null} s={34} /><b>{member ? p.myName : t('visitor')}</b></div>
          <textarea id="soiText" autoFocus value={text} maxLength={max} rows={3} placeholder={PH[comp]} onChange={(e) => setText(e.target.value)} />
          {comp === 'ask' ? null : photo ? <div className="th-ph"><img src={photo} alt="" /><button type="button" onClick={() => setPhoto(null)}>{w('cancel')}</button></div>
            : <label className="th-add"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="3" /><circle cx="9" cy="10" r="1.8" /><path d="M4 17l5-4 4 3 3-2 4 3" /></svg>{w('photo')}<input type="file" accept="image/*" onChange={pick} hidden /></label>}
          <p className="th-first"><img src={bird('kaew')} alt="" width={26} height={26} /><img src={bird('mango')} alt="" width={26} height={26} />{w('first')}</p>
          {p.who === 'out' ? <>{gateBtns(() => keepDraft(text))}<small>{w('open')}</small></>
            : <button type="button" className="th-go l" id="soiSend" disabled={busy || text.trim().length < 3} onClick={send}>{comp === 'ask' ? w('ask') : w('post')}</button>}
          {p.who === 'out' ? null : <small>{w('pub')}</small>}
        </div>
      </div>, document.body) : null}

      {menu || gate ? createPortal(<div className="soi-layer" lang={p.lang}><div className="soi-shade" onClick={() => { setMenu(null); setGate(null); }} />
        {gate ? <div className="soi-sheet th thg" id="soiSignin" role="dialog" aria-label={gate === 'report' ? t('repH') : t('heartNoJoinH')}><h3>{gate === 'report' ? t('repH') : t('heartNoJoinH')}</h3><p>{gate === 'report' ? t('repP') : t('heartNoJoinP')}</p>{gateBtns()}</div>
          : menu ? <div className="soi-sheet soi-menu" id="soiMore" role="dialog" aria-label={t('more')}>
            {menu.step === 'own' ? <button type="button" className="soi-row danger" id="soiOwn" onClick={() => setMenu({ ...menu, step: 'del' })}>{dw.del}</button>
              : menu.step === 'del' ? <><h3>{dw.q}</h3><button type="button" className="soi-row danger" id="soiDel" onClick={del}>{dw.del}</button></>
              : menu.step === 'menu' ? <><button type="button" className="soi-row danger" id="soiReport" onClick={() => setMenu({ ...menu, step: 'why' })}>{t('report')}</button><button type="button" className="soi-row danger" id="soiBlock" onClick={block}>{t('blockX', menu.author.name || '')}</button></>
              : <><h3>{t('reportWhy')}</h3><button type="button" className="soi-row" data-reason="spam" onClick={() => report('spam')}>{t('rSpam')}</button><button type="button" className="soi-row" data-reason="unsafe" onClick={() => report('unsafe')}>{t('rUnsafe')}</button></>}
            <button type="button" className="soi-row x" onClick={() => setMenu(null)}>{menu.step === 'del' ? dw.cancel : t('close')}</button></div> : null}
      </div>, document.body) : null}
    </div>
  );
}

/** One question: the question, Kaew first, people's answers best first, Mango last, and a field to answer. */
function QPage(q: { p: ThreadProps; it: TItem; gone: string[]; top: React.ReactNode; say: (x: Parrot, cls?: string) => React.ReactNode; onGate: () => void; onMenu: (id: string, a: { id: string; name: string }) => void; onCount: (n: number) => void }) {
  const { p, it } = q; const t = rv7Tx(p.lang); const w = thTx(p.lang); const L = trL(t); const member = p.who === 'member';
  const api = useMemo(() => createAskApi({ live: true, demo: false, me: () => null }), []);
  const [d, setD] = useState<AskThreadData | null | undefined>(undefined); const [text, setText] = useState(''); const [busy, setBusy] = useState(false); const end = useRef<HTMLDivElement>(null);
  const load = useCallback(() => api.thread(it.id).then((x) => { setD(x); q.onCount(x.answers.filter((a) => !a.parentId).length); }).catch(() => setD(null)), [it.id]);   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { void load(); }, [load, it]);   // eslint-disable-line react-hooks/exhaustive-deps
  const vote = (a: AskAnswer) => {
    if (p.who === 'out') { q.onGate(); return; } if (!member) { p.toast(t('backOnly')); return; } if (a.by.id === p.uid) return;
    const on = a.myVote !== 1; const set = (v: 0 | 1 | -1, s: number) => setD((x) => (x ? { ...x, answers: x.answers.map((y) => (y.id === a.id ? { ...y, myVote: v, score: s } : y)) } : x));
    set(on ? 1 : 0, a.score + (on ? 1 : 0) - (a.myVote === 1 ? 1 : 0)); api.vote('a', a.id, on ? 1 : 0).then((s) => { if (typeof s === 'number') set(on ? 1 : 0, s); }).catch(() => { set(a.myVote, a.score); p.toast(t('tryAgain')); });
  };
  const send = () => {
    const v = text.trim(); if (v.length < 2 || busy) return; if (!p.verified) { p.toast(t('verifyFirst')); p.onVerify(); return; }
    setBusy(true); api.answer(it.id, null, v).then(async () => { setText(''); await load(); p.toast(w('answered')); end.current?.scrollIntoView({ block: 'end' }); alertsMoment('reply'); })
      .catch((e) => p.toast(/VERIFY/.test(String(e?.message)) ? t('verifyFirst') : /BAD_TEXT|LINK/.test(String(e?.message)) ? t('noLinks') : t('tryAgain'))).finally(() => setBusy(false));
  };
  const shown = (d?.answers || []).filter((a) => !q.gone.includes(a.id) && !q.gone.includes(a.parentId || ''));
  const n = shown.filter((a) => !a.parentId).length;
  useEffect(() => { if (q.gone.length && d) q.onCount(n); }, [q.gone]);   // eslint-disable-line react-hooks/exhaustive-deps
  const [kaew, mango] = [it.parrots.find((x) => x.side === 'kaew'), it.parrots.find((x) => x.side === 'mango')];
  return <>
    <div className="th-scroll" id="thQ">
      {q.top}
      {d === undefined ? null : <p className="th-n">{n === 0 ? w('a0') : n === 1 ? w('a1') : w('an', n)}</p>}
      {kaew ? <div className="th-ans bird">{q.say(kaew, ' big')}</div> : null}
      {d === undefined ? <i className="th-skel s" /> : shown.map((a) => (
        <div className={`th-ans${a.parentId ? ' sub' : ''}`} key={a.id}>
          <button type="button" className={`th-vote${a.myVote === 1 ? ' on' : ''}`} aria-pressed={a.myVote === 1} aria-label="▲" onClick={() => vote(a)}><Up />{a.score || ''}</button>
          <Face name={a.by.name} photo={a.by.photo} s={a.parentId ? 28 : 34} />
          <div className="th-t"><div className="th-nm"><b>{a.by.id === p.uid ? t('you') : a.by.name || '·'}</b><span>{a.by.local ? `${w('local')} · ` : ''}{ago(a.at, Date.now(), p.lang)}</span>
            <button type="button" className="th-more" aria-label={t('more')} onClick={() => q.onMenu(a.id, a.by)}>{RI.more}</button></div>
            {a.body ? <AskText L={L} kind="a" id={a.id} text={a.body} as="p" className="th-tx" toggle iconToggle /> : null}{a.media ? <img className="th-im" src={a.media.url} alt="" loading="lazy" /> : null}</div>
        </div>))}
      {mango ? <div className="th-ans bird">{q.say(mango, ' big')}</div> : null}
      <p className="th-note">{w('note')}</p><div ref={end} />
    </div>
    <div className="th-bar">
      {member ? <form className="th-in0" onSubmit={(e) => { e.preventDefault(); send(); }}><input id="thAnswer" value={text} maxLength={400} placeholder={w('addAns')} onChange={(e) => setText(e.target.value)} enterKeyHint="send" /><button type="submit" aria-label={w('send')} disabled={busy || text.trim().length < 2}><i><Up /></i></button></form>
        : <button type="button" className="th-in0" id="thAnswer" onClick={() => { p.onJoin(); }}><span>{w('addAns')}</span><i><Up /></i></button>}
    </div>
  </>;
}
