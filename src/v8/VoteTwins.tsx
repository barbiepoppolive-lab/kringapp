/**
 * m282 (2 Dec 2026, founder GO 18:38 IST; design = v3 mock-ups): Vote twins, Secret chat, Aura.
 *  - VoteTwinsRow: under today's This or That once the member voted. Cards show gender (the member's own answer), area, who,
 *    two interest icons and "online now" over a server-made 12x16 px blur. No name, photo or member id ever reaches the phone.
 *  - Secret chat pieces (head, progress box, system line, reveal card) are rendered by the normal chat sheet for a thread
 *    that kr8_twin_threads marks as secret.
 *  - AuraCard: Me tab, under the Opening question line. 0-5, server-side (kr8_my_aura). Never shown on other people's cards.
 * One language at a time: Thai mode = Thai only, English mode = English only.
 */
import { useBackLayer } from './backStack';
import { tx as tx8 } from './tx';
import { rv7On } from './revamp7';
import { useCallback, useEffect, useState } from 'react';
import { v8sfx } from './v8sfx';
import { createPortal } from 'react-dom';
import { INTEREST } from './V5Me';
import { kxSetGender } from './v5Kx';
import { GENDERS, genderLabel, type Gender } from './V5Gender';
import { v5MyAura, v5VoteTwins, type MyAura, type TwinThread, type VoteTwin, type VoteTwins } from './v5Live';
import './twins.css';
import { TwinPromise } from './tot2';
import { bfTx } from './boardFix';
import { dailySet, type DailySet } from './soiApi';
import { PARROT_CARD, PARROT_CARD_LINE, type ParrotWho } from './parrotTwins/lines';
import { parrotOf } from './parrotTwins/engine';
import { parrotsToShow } from './parrotTwins/engine';
import { parrotAsset } from './parrotTwins/ParrotReveal';

type Tx = (en: string) => string;
const fmt = (s: string, ...a: (string | number)[]) => a.reduce<string>((o, v, i) => o.split(`{${i}}`).join(String(v)), s);

const TX = {
  en: {
    team: 'Your team', title: 'Today’s vote twins', seeAll: 'See all {0} ›', sub: 'Say hi! Send 5 messages each and you’ll see each other’s faces.',
    female: 'Woman', male: 'Man', kathoey: 'LGBTQ+', online: 'Online now', local: 'Bangkok local', traveller: 'Traveller', hi: 'Say hi',
    hi2: '{0} hi left today', hi1: '1 hi left', hi0: 'Come back tomorrow',
    openT: 'Start with one tap', openers: ['Hi! We picked the same. What made you pick it?', 'Hey twin! Where is your favourite spot in Bangkok for this?', 'Hi 👋 how is your day going?'],
    share: 'Share',
    none: 'No twin yet. Your twins appear here as more people vote the same as you.', noneT: 'We will show them here',
    head: 'Vote twin · {0}', twin: 'Vote twin', box: 'Secret chat · faces show at 5', boxR: '+3 Rings each', you: 'You', them: 'Twin',
    tease1: 'Just 1 more message from your twin and faces show 👀', teaseN: 'Just {0} more messages from your twin and faces show 👀',
    sys: 'You both picked {0} ☕', today: 'Today',
    revT: 'Faces revealed! 🎉', revS: 'You and {0} each sent 5 messages. Now you can see each other’s face and name.', revCard: 'See {0}’s card', revKeep: 'Keep chatting',
    aura: 'Your aura ✨', level: 'Level {0}/5', auraSub: 'More aura, higher up in People. Away for 3 days and it starts to drop.',
    face: 'Face check', photo: 'Card photo', bio: 'Add a short bio', vote: 'Vote on today’s question', reel: 'Post a Reel this week',
    bioD: 'Short bio', voteD: 'Voted today', reelD: 'Reel this week', close: 'Close', ph: 'Message…', send: 'Send',
  },
  th: {
    team: 'ทีมเรา', title: 'แฝดโหวตวันนี้', seeAll: 'ดูทั้ง {0} คน ›', sub: 'ทักไปเลย! คุยครบคนละ 5 ข้อความ ได้เปิดหน้าเห็นกัน',
    female: 'ผู้หญิง', male: 'ผู้ชาย', kathoey: 'LGBTQ+', online: 'ออนไลน์อยู่', local: 'คนไทย', traveller: 'นักท่องเที่ยว', hi: 'ทักทาย',
    hi2: 'ทักได้อีก {0} ครั้งวันนี้', hi1: 'ทักได้อีก 1 ครั้ง', hi0: 'พรุ่งนี้มาใหม่นะ',
    openT: 'เริ่มคุยด้วยการแตะเดียว', openers: ['สวัสดี! เราเลือกเหมือนกันเลย ทำไมถึงเลือกอันนี้เหรอ', 'ว่าไงแฝด! ที่ไหนในกรุงเทพฯ ที่คุณชอบที่สุดสำหรับเรื่องนี้', 'สวัสดี 👋 วันนี้เป็นไงบ้าง'],
    share: 'แชร์',
    none: 'ยังไม่มีแฝด แฝดของคุณจะขึ้นที่นี่เมื่อมีคนโหวตเหมือนคุณมากขึ้น', noneT: 'เราจะแสดงให้ที่นี่',
    head: 'แฝดโหวต · {0}', twin: 'แฝดโหวต', box: 'แชทลับ · ครบ 5 เปิดหน้า', boxR: 'คนละ +3 ริง', you: 'เรา', them: 'แฝด',
    tease1: 'อีกแค่ 1 ข้อความจากแฝด ก็เปิดหน้าแล้ว 👀', teaseN: 'อีกแค่ {0} ข้อความจากแฝด ก็เปิดหน้าแล้ว 👀',
    sys: 'เลือก{0}เหมือนกัน ☕', today: 'วันนี้',
    revT: 'เปิดหน้าแล้ว! 🎉', revS: 'คุณกับ {0} คุยครบคนละ 5 ข้อความ ตอนนี้เห็นหน้าและชื่อกันแล้ว', revCard: 'ดูการ์ดของ {0}', revKeep: 'คุยต่อ',
    aura: 'ออร่าของคุณ ✨', level: 'เลเวล {0}/5', auraSub: 'ออร่ายิ่งพุ่ง ยิ่งได้ขึ้นบนๆ ในหน้า People หายไป 3 วัน ออร่าจะค่อยๆ ดรอป',
    face: 'สแกนหน้า', photo: 'รูปการ์ด', bio: 'เพิ่มแนะนำตัวสั้นๆ', vote: 'โหวตคำถามวันนี้', reel: 'ลงรีลสัปดาห์นี้',
    bioD: 'แนะนำตัว', voteD: 'โหวตวันนี้', reelD: 'รีลสัปดาห์นี้', close: 'ปิด', ph: 'พิมพ์ข้อความ…', send: 'ส่ง',
  },
};
export type TwinTx = typeof TX.en;
export const twinTx = (lang: string): TwinTx => (lang === 'th' ? TX.th : tx8(TX.en));
export const twinChoice = (lang: string, t: { choice_en?: string | null; choice_th?: string | null }) => (lang === 'th' ? t.choice_th || t.choice_en : tx8(t.choice_en || t.choice_th || '')) || '';

const GSYM: Record<string, string> = { female: '♀', male: '♂' };
/** "♀ Woman" / "♂ Man" / "Kathoey" — always the member's own answer */
export function TwinGenderText(props: { lang: string; g: string | null | undefined; pill?: boolean }) {
  const tx = twinTx(props.lang);
  if (!props.g || !(props.g in GSYM || props.g === 'kathoey')) return null;
  const label = props.g === 'female' ? tx.female : props.g === 'male' ? tx.male : tx.kathoey;
  return (
    <span className={`${props.pill ? 'tw-g' : 'tw-gt'} g-${props.g}`} data-twin-gender={props.g}>
      {GSYM[props.g] ? <i aria-hidden="true">{GSYM[props.g]}</i> : null}{label}
    </span>
  );
}

/** round 7 (founder): under the revamp the big "♀ Woman" chip is a tiny badge, like the People tab badges (symbol only, the word is for screen readers) */
function TwinGenderBadge(props: { lang: string; g: string | null | undefined }) {
  const tx = twinTx(props.lang);
  if (!props.g || !(props.g in GSYM || props.g === 'kathoey')) return null;
  const label = props.g === 'female' ? tx.female : props.g === 'male' ? tx.male : tx.kathoey;
  return <span className={`tw-gb g-${props.g}`} data-twin-gender={props.g} role="img" aria-label={label}>{GSYM[props.g] || '🏳️‍🌈'}</span>;
}

const Lock = ({ s = 16 }: { s?: number }) => (
  <svg width={s} height={s} viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2.5" fill="#fff" /><path d="M8 11V8a4 4 0 018 0v3" stroke="#fff" strokeWidth="2.2" fill="none" /></svg>
);
const RingsIc = () => (
  <svg width="22" height="14" viewBox="0 0 34 20" aria-hidden="true"><circle cx="11" cy="10" r="8" stroke="#c9bcff" strokeWidth="2.6" fill="none" /><circle cx="23" cy="10" r="8" stroke="#ffd6f3" strokeWidth="2.6" fill="none" /></svg>
);

/** blurred, locked avatar for a twin (chat head + chat list) */
export function TwinAvatar(props: { thumb: string | null | undefined; size?: 'sm' | 'md' }) {
  return (
    <span className={`tw-av ${props.size || 'md'}`} aria-hidden="true">
      {props.thumb ? <i style={{ backgroundImage: `url('${props.thumb}')` }} /> : <i className="none" />}
      <Lock s={props.size === 'sm' ? 14 : 16} />
    </span>
  );
}

/** 9 Dec: "2 hi left today" / "1 hi left" / "Come back tomorrow" (real twins only; parrot chats never count) */
export function hiText(tx: TwinTx, left: number): string { return left <= 0 ? tx.hi0 : left === 1 ? tx.hi1 : fmt(tx.hi2, left); }

function TwinCard(props: { lang: string; t: VoteTwin; choice?: string; area: (a: string) => string; onHi: (t: VoteTwin) => void; hiLeft?: number }) {
  const tx = twinTx(props.lang);
  const { t } = props;
  const icons = (t.interests || []).map((k) => INTEREST[k]?.[0]).filter(Boolean).slice(0, 2);
  const who = t.who === 'traveller' ? tx.traveller : tx.local;
  const pw = parrotOf(t.k);   // patch13: a parrot card never looks like a real member who is online
  const pl = props.lang === 'th' ? 'th' : 'en';
  return (
    <div className="tw-card" data-twin={t.k}>
      {t.thumb ? <div className="tw-ph" style={{ backgroundImage: `url('${t.thumb}')` }} /> : <div className="tw-ph none"><svg className="tw-sil" viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="18" r="8" /><path d="M8 44c1.5-9 8-14 16-14s14.500 5 16 14z" /></svg></div>}
      <div className="tw-tint" /><div className="tw-tint2" />
      {pw ? null : rv7On() ? <TwinGenderBadge lang={props.lang} g={t.gender} /> : <TwinGenderText lang={props.lang} g={t.gender} pill />}
      {pw ? (
        <div className="tw-info" data-parrot-line="1">
          {props.choice ? <em className="tw-pick">{props.choice}</em> : null}
          {/* no name (the reveal is the joke), no "online", no area, no gender sign: just the line in its own voice */}
          <b className="tw-pl">{pl === 'th' ? PARROT_CARD_LINE.th[pw] : tx8(PARROT_CARD_LINE.en[pw])}</b>
        </div>
      ) : (
      <div className="tw-info">
        {t.online ? <span className="tw-on"><i />{tx.online}</span> : null}
        {props.choice ? <em className="tw-pick">{props.choice}</em> : null}
        {/* patch13 (founder 15 Dec): before the face reveal (5 messages each, in the chat) the card's big label is blurred like the photo;
            the card never carries the real name (the reveal and the name live in the chat). The side she picked stays clear. */}
        <b className="tw-hid" data-hid="1" aria-hidden="true">{t.area ? props.area(t.area) : who}</b>
        <span className="tw-meta">{t.area ? who : ''}{t.area && icons.length ? ' · ' : ''}{icons.join(' ')}</span>
      </div>
      )}
      {props.hiLeft !== undefined && !t.chat ? (
        <button type="button" className={`tw-hi cnt${props.hiLeft <= 0 ? ' off' : ''}`} data-hi-left={props.hiLeft} disabled={props.hiLeft <= 0} onClick={() => props.onHi(t)}><RingsIc />{hiText(tx, props.hiLeft)}</button>
      ) : (
        <button type="button" className="tw-hi" onClick={() => props.onHi(t)}><RingsIc />{tx.hi}</button>
      )}
    </div>
  );
}

/** 8 Dec (audit: the vote promised a twin and ended in a dead end): no twin yet = one plain line + the member's next useful step (flip the luck card, or answer an Ask BKK question) */
function TwinNone(props: { lang: string; title: string }) {
  const bf = bfTx(props.lang);
  const [ds, setDs] = useState<DailySet | null>(null);
  useEffect(() => { let off = false; void dailySet().then((r) => { if (!off) setDs(r); }).catch(() => undefined); return () => { off = true; }; }, []);
  const flip = !ds?.flip;
  const go = () => { try { window.dispatchEvent(new CustomEvent('kr8:soi', { detail: flip ? 'luck' : 'qs' })); } catch { /* old browser */ } };
  return (
    <section className="tw-sec tw-none" id="voteTwins" lang={props.lang}>
      <div className="tw-head"><h3>{props.title}</h3></div>
      <p className="tw-nonep" id="voteTwinsNone">{bf('twinWait')}</p>
      <button type="button" className="tw-nextb" id="voteTwinsNext" onClick={go}>{flip ? bf('twinNextFlip') : bf('twinNextAsk')}</button>
    </section>
  );
}

/** under today's This or That (after the vote) */
export function VoteTwinsRow(props: { lang: string; L: Tx; area: (a: string) => string; onHi: (t: VoteTwin, d: VoteTwins) => void; toast: (m: string) => void;
  /** 9 Dec: real hellos left today (undefined = no limit shown) */ hiLeft?: number;
  /** 9 Dec: Kaew and Mango as mystery twins (the card is a blurred twin, no "parrot" tag) */ parrots?: { uid: string; tick?: number; onParrot: (w: ParrotWho, d: VoteTwins) => void } }) {
  const tx = twinTx(props.lang);
  const [d, setD] = useState<VoteTwins | null>(null);
  const [all, setAll] = useState<VoteTwins | null>(null);
  const [open, setOpen] = useState(false);
  useBackLayer(open, () => setOpen(false));
  const [busy, setBusy] = useState(false);
  const load = useCallback(() => { void v5VoteTwins(3).then(setD).catch(() => setD(null)); }, []);
  // 8 Dec: a fold is only remembered for the same vote day (a new vote day always opens); a fresh vote always opens it
  const today = () => new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);
  const [rowOpen, setRowOpenS] = useState(() => { try { return localStorage.getItem('kr8_twins_open') !== `0:${today()}`; } catch { return true; } });
  const setRowOpen = (v: boolean) => { setRowOpenS(v); try { localStorage.setItem('kr8_twins_open', v ? '1' : `0:${today()}`); } catch { /* private mode */ } };
  useEffect(() => {
    const on = () => { setRowOpenS(true); try { localStorage.setItem('kr8_twins_open', '1'); } catch { /* private */ } load(); };
    window.addEventListener('kr8:voted', on);
    return () => window.removeEventListener('kr8:voted', on);
  }, [load]);
  useEffect(() => {
    load();
    const poke = () => load();
    window.addEventListener('kr8-onb-poke', poke);
    window.addEventListener('kr8-twins-poke', poke);
    return () => { window.removeEventListener('kr8-onb-poke', poke); window.removeEventListener('kr8-twins-poke', poke); };
  }, [load]);
  useEffect(() => {
    if (!open) return;
    let off = false;
    void v5VoteTwins(60).then((r) => { if (!off) setAll(r); }).catch(() => undefined);
    return () => { off = true; };
  }, [open]);
  if (!d || !d.ok || !d.voted) return null;
  const pickGender = async (g: Gender) => {
    if (busy) return;
    setBusy(true);
    try { await kxSetGender(g, false); load(); } catch { props.toast(props.L('Couldn’t save. Try again.')); } finally { setBusy(false); }
  };
  if (d.need_gender) {
    return (
      <section className="tw-sec" id="voteTwins" lang={props.lang}>
        <div className="tw-head"><h3>{tx.title}</h3></div>
        <div className="tw-sub">{props.L('One quick thing for your card')}</div>
        <div className="tw-gpick" role="group" aria-label={props.L('I am')}>
          <span>{props.L('I am')}</span>
          {GENDERS.map((g) => <button key={g} type="button" data-gender={g} disabled={busy} onClick={() => void pickGender(g)}>{genderLabel(props.L, g)}</button>)}
        </div>
      </section>
    );
  }
  const twins = d.twins || [];
  const n = d.total || twins.length;
  const pw: ParrotWho[] = props.parrots ? parrotsToShow(props.parrots.uid, n, today()) : [];
  if (!twins.length && !pw.length) return <TwinNone lang={props.lang} title={tx.title} />;
  const hi = (t: VoteTwin) => { setOpen(false); props.onHi(t, d); };
  const hiP = (w: ParrotWho) => { setOpen(false); props.parrots?.onParrot(w, d); };
  const pcard = (w: ParrotWho): VoteTwin => { const c = PARROT_CARD[w]; return { k: c.k, gender: c.gender, area: c.area, who: c.who, interests: c.interests, online: false, chat: false, thumb: parrotAsset(c.blur) }; };
  const pCards = () => pw.map((w) => <TwinCard key={`p-${w}`} lang={props.lang} t={pcard(w)} choice={twinChoice(props.lang, d)} area={props.area} onHi={() => hiP(w)} />);
  const shown = n;   // patch13: the count is real members who picked the same (the two parrot cards are not counted as people)
  const realTarget = twins.find((x) => !x.chat) || twins[0];
  const limited = props.hiLeft !== undefined && props.hiLeft <= 0;
  const bigReal = !!realTarget && (!limited || !!realTarget.chat);
  const bigOff = !!realTarget && !bigReal;
  const rv = rv7On();
  const body = (
    <>
      <TwinPromise lang={props.lang} choice={twinChoice(props.lang, d)} onHi={() => (realTarget ? (bigReal ? hi(realTarget) : undefined) : pw.length ? hiP(pw[0]) : undefined)}
        label={realTarget && props.hiLeft !== undefined && !realTarget.chat ? hiText(tx, props.hiLeft) : undefined} off={bigOff} />
      <div className="tw-row">
        {twins.map((t) => <TwinCard key={t.k} lang={props.lang} t={t} choice={twinChoice(props.lang, d)} area={props.area} onHi={hi} hiLeft={props.hiLeft} />)}
        {pCards()}
      </div>
    </>
  );
  return (
    <section className={`tw-sec${rv ? ' tw-col' : ''}${rv && !rowOpen ? ' shut' : ''}`} id="voteTwins" lang={props.lang}>
      {rv ? (
        /* round 7 (founder): the twins row folds under a header (title · count · chevron); open on the first visit, then remembered */
        <div className="tw-head">
          <button type="button" className="tw-fold" id="voteTwinsFold" aria-expanded={rowOpen} aria-controls="voteTwinsBody" onClick={() => setRowOpen(!rowOpen)}>
            <h3>{tx.title}</h3>{shown > 0 ? <span className="tw-n">{shown}</span> : null}
            <svg className="tw-chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
          </button>
          {rowOpen && n > twins.length ? <button type="button" className="tw-all" onClick={() => setOpen(true)}>{fmt(tx.seeAll, n)}</button> : null}
        </div>
      ) : (
        <div className="tw-head">
          <h3>{tx.title}</h3>
          {n > twins.length ? <button type="button" className="tw-all" onClick={() => setOpen(true)}>{fmt(tx.seeAll, n)}</button> : null}
        </div>
      )}
      {rv ? <div className="tw-body" id="voteTwinsBody" hidden={!rowOpen}>{body}</div> : body}
      {open ? createPortal(
        <div className="tw-scrim" role="dialog" aria-modal="true" aria-label={tx.title} onClick={() => setOpen(false)}>
          <div className="tw-sheet" lang={props.lang} onClick={(e) => e.stopPropagation()}>
            <span className="tw-grab" aria-hidden="true" />
            <div className="tw-head"><h3>{tx.title}</h3><button type="button" className="tw-x" aria-label={tx.close} onClick={() => setOpen(false)}>✕</button></div>
            <div className="tw-sub">{tx.sub}</div>
            <div className="tw-grid">
              {(all?.twins || twins).map((t) => <TwinCard key={t.k} lang={props.lang} t={t} choice={twinChoice(props.lang, d)} area={props.area} onHi={hi} hiLeft={props.hiLeft} />)}
              {pCards()}
            </div>
          </div>
        </div>, document.body) : null}
    </section>
  );
}

// ───────── secret chat pieces ─────────
export function TwinChatHead(props: { lang: string; tw: TwinThread; area: (a: string) => string }) {
  const tx = twinTx(props.lang);
  const { tw } = props;
  return (
    <>
      <TwinAvatar thumb={tw.thumb} />
      <div className="who tw-who">
        <div className="nm">{fmt(tx.head, twinChoice(props.lang, tw))}</div>
        {parrotOf(tw.thread_id) ? <div className="sub" data-parrot-line="1">{props.lang === 'th' ? PARROT_CARD_LINE.th[parrotOf(tw.thread_id) as ParrotWho] : tx8(PARROT_CARD_LINE.en[parrotOf(tw.thread_id) as ParrotWho])}</div>
          : <div className="sub"><TwinGenderText lang={props.lang} g={tw.gender} />{` · ${tw.who === 'traveller' ? tx.traveller : tx.local}`}{tw.area ? ` · ${props.area(tw.area)}` : ''}</div>}
      </div>
    </>
  );
}
export function TwinProgress(props: { lang: string; tw: TwinThread; /** 9 Dec: a parrot chat gives no Rings */ noRings?: boolean }) {
  const tx = twinTx(props.lang);
  const mine = Math.min(5, props.tw.mine || 0), theirs = Math.min(5, props.tw.theirs || 0);
  const dots = (n: number) => [0, 1, 2, 3, 4].map((i) => <i key={i} className={i < n ? 'on' : ''} />);
  const left = 5 - theirs;
  return (
    <div className="tw-unl" id="twinProgress" lang={props.lang}>
      <div className="tw-top">{tx.box}{props.noRings ? null : <span>{tx.boxR}</span>}</div>
      <div className="tw-prow"><span className="tw-whoi">{tx.you}</span><div className="tw-dots">{dots(mine)}</div><span className="tw-n">{mine}/5</span></div>
      <div className="tw-prow"><span className="tw-whoi">{tx.them}</span><div className="tw-dots">{dots(theirs)}</div><span className="tw-n">{theirs}/5</span></div>
      {mine >= 5 && left > 0 ? <div className="tw-hint">{left === 1 ? tx.tease1 : fmt(tx.teaseN, left)}</div> : null}
    </div>
  );
}
export function TwinSysLine(props: { lang: string; tw: TwinThread; when: string }) {
  const tx = twinTx(props.lang);
  return <div className="tw-sys" data-twin-sys="1">{props.when ? `${props.when} · ` : ''}{fmt(tx.sys, twinChoice(props.lang, props.tw))}</div>;
}
export function TwinReveal(props: { lang: string; tw: TwinThread; myPhoto: string | null; onCard: () => void; onKeep: () => void }) {
  const tx = twinTx(props.lang);
  const name = props.tw.name || '';
  const mine = props.tw.my_photo || props.myPhoto;
  useEffect(() => { v8sfx('chirp'); }, []);   // 9 Dec: playful chirp when the twin is revealed
  return (
    <div className="tw-ov" role="dialog" aria-modal="true" aria-labelledby="twRevT" id="twinReveal">
      <div className="tw-rcard" lang={props.lang}>
        <div className="tw-pair">
          {mine ? <div style={{ backgroundImage: `url('${mine}')` }} /> : <div className="none" />}
          {props.tw.photo ? <div style={{ backgroundImage: `url('${props.tw.photo}')` }} /> : <div className="none" />}
        </div>
        <h2 id="twRevT">{tx.revT}</h2>
        <p>{fmt(tx.revS, name)}</p>
        <span className="tw-rw"><RingsIc />{tx.boxR}</span>
        <div className="tw-btns">
          <button type="button" className="tw-b1" onClick={props.onCard}>{fmt(tx.revCard, name)}</button>
          <button type="button" className="tw-b2" onClick={props.onKeep}>{tx.revKeep}</button>
          <button type="button" className="tw-b2 tw-share" id="twRevShare" onClick={() => { props.onKeep(); try { window.dispatchEvent(new Event('kr8:sharelink')); } catch { /* old browser */ } }}>{tx.share}</button>
        </div>
      </div>
    </div>
  );
}

// ───────── Aura (Me tab) ─────────
// 2 Dec 22:53 IST (founder, variant B): pink Rings gradient, one continuous bar, solid dots; folded by default to the one
// best next step (vote today, then bio, then Reel); the header opens the explainer, the done line and every to-do.
// The open/closed choice is kept per member on this phone.
type AuraKey = 'face' | 'photo' | 'bio' | 'vote' | 'reel';
const DONE_ORDER: AuraKey[] = ['face', 'photo', 'bio', 'vote', 'reel'];
const TODO_ORDER: AuraKey[] = ['vote', 'bio', 'reel', 'face', 'photo'];
const auraKey = (uid: string) => `kr8_aura_open:${uid || 'me'}`;
const readOpen = (uid: string) => { try { return localStorage.getItem(auraKey(uid)) === '1'; } catch { return false; } };
const Chev = ({ up }: { up: boolean }) => (
  <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true"><path d={up ? 'M6 15l6-6 6 6' : 'M6 9l6 6 6-6'} stroke="#fff" strokeWidth="2.4" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>
);
export function AuraCard(props: { lang: string; uid?: string; onStep: (k: AuraKey) => void }) {
  const tx = twinTx(props.lang);
  const uid = props.uid || '';
  const [a, setA] = useState<MyAura | null>(null);
  const [open, setOpen] = useState(() => readOpen(uid));
  useEffect(() => { setOpen(readOpen(uid)); }, [uid]);
  useEffect(() => {
    let off = false;
    const load = () => { void v5MyAura().then((r) => { if (!off) setA(r); }).catch(() => undefined); };
    load();
    const vis = () => { if (document.visibilityState === 'visible') load(); };
    window.addEventListener('kr8-onb-poke', load);
    window.addEventListener('kr8-twins-poke', load);
    document.addEventListener('visibilitychange', vis);
    return () => { off = true; window.removeEventListener('kr8-onb-poke', load); window.removeEventListener('kr8-twins-poke', load); document.removeEventListener('visibilitychange', vis); };
  }, []);
  if (!a) return null;
  const lvl = Math.max(0, Math.min(5, a.level || 0));
  const doneLab: Record<AuraKey, string> = { face: tx.face, photo: tx.photo, bio: tx.bioD, vote: tx.voteD, reel: tx.reelD };
  const todoLab: Record<AuraKey, string> = { face: tx.face, photo: tx.photo, bio: tx.bio, vote: tx.vote, reel: tx.reel };
  const done = DONE_ORDER.filter((k) => a[k]);
  const todo = TODO_ORDER.filter((k) => !a[k]);
  const toggle = () => { const n = !open; setOpen(n); try { localStorage.setItem(auraKey(uid), n ? '1' : '0'); } catch { /* private mode: open for this visit only */ } };
  const row = (k: AuraKey) => (
    <button type="button" key={k} className="tw-st" data-aura={k} onClick={() => props.onStep(k)}>
      <span className="tw-dot" aria-hidden="true"><i /></span>{todoLab[k]}<span className="tw-pl">+1</span>
    </button>
  );
  const shown = open ? todo : todo.slice(0, 1);
  return (
    <div className={`tw-aura${open ? ' open' : ''}`} id="auraCard" lang={props.lang}>
      <div className="tw-au">
        <button type="button" className="tw-au-top" aria-expanded={open} aria-controls="auraMore" onClick={toggle}>
          <b>{tx.aura}</b>
          <span className="tw-au-r"><span className="tw-lv">{fmt(tx.level, lvl)}</span><span className="tw-chev"><Chev up={open} /></span></span>
        </button>
        <div className="tw-bar" role="img" aria-label={fmt(tx.level, lvl)}><b style={{ width: `${lvl * 20}%` }} /></div>
        {open ? (
          <div id="auraMore">
            <p>{tx.auraSub}</p>
            {done.length ? <div className="tw-donel">{done.map((k) => `✓ ${doneLab[k]}`).join(' · ')}</div> : null}
          </div>
        ) : null}
        {shown.length ? <div className="tw-steps">{shown.map(row)}</div> : null}
      </div>
    </div>
  );
}

/** 8 Dec: the empty secret chat is never a blank box: three one-tap first lines */
export function TwinOpeners(props: { lang: string; onSend: (t: string) => void }) {
  const tx = twinTx(props.lang);
  return (
    <div className="tw-open" id="twinOpeners" lang={props.lang}>
      <p>{tx.openT}</p>
      {tx.openers.map((o) => <button type="button" key={o} onClick={() => props.onSend(o)}>{o}</button>)}
    </div>
  );
}
