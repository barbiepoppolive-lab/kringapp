/**
 * 26 Dec 2026 (first open). A brand-new signed-out visitor with no invite opens on This or That instead of the Reels feed:
 * one tap to vote (nothing asked, no sign-up, no permission prompt), the result at once, "Your Kring twins" (real members who
 * picked the same, blurred as the live card does; Kaew and Mango last), a twin opens Ask BKK with "Answer too", and joining is
 * asked only at "Answer too", "Say hi" and "See more twins". "Skip" goes straight to the Feed.
 * Shown once per phone. A returning visitor, a member, and a visit with an invite (?ref=) never see it.
 * Team check: ?fo=1 opens it again on a signed-out phone.
 *
 * Data: the question is the one the visitor card already uses (kr8_tot_reveal / kr8_tot_public). Real numbers, the "active in the
 * last 2 days" rule and a twin's own Ask BKK answer come from kr8_first_open / kr8_first_open_twin (m491). Until m491 is applied
 * this screen shows the server's word (most / few / split) instead of numbers, and a twin opens the question with its newest answers.
 * Nothing here is invented: no counts, names or faces that the server did not send.
 *
 * Counting (existing kr8_log_client 'feature_open', the codes a signed-out phone may already send; featureLog.ts):
 *   first_open_vote_shown = sheet_foshown · first_open_voted = sheet_fovoted · first_open_skipped = sheet_foskipped
 *   first_open_twin_opened = sheet_fotwin · first_open_join_shown = sheet_fojoin · first_open_join_later = sheet_folater
 */
import { useEffect, useRef, useState } from 'react';
import { tx } from './tx';
import { peekTotPick, TotTeaser, totLab, totTx, type TotLine, type TotPublic, type TotTwin } from './tot2';
import { PARROT_CARD, PARROT_CARD_LINE, type ParrotWho } from './parrotTwins/lines';
import { featureOnce } from './featureLog';
import { openedWithoutInvite } from './guestEntry';
import { FIRST_VISIT } from './totBank';
import { AskText } from './askTr';
import { createAskApi, type AskAnswer, type AskQuestion } from './askThai';
import { useBackLayerOver } from './backStack';
import { KX_AREA_TH } from './v5Strings';
import { v5FirstOpen, v5FirstOpenTwin } from './v5Live';
import './firstOpen.css';

type K = 'a' | 'b';
export type FoTwin = TotTwin & { /** m491: she answered today's Ask BKK question */ ask?: boolean };
export type FoData = TotPublic & { fo?: boolean; a_n?: number; b_n?: number; a_tw?: FoTwin[]; b_tw?: FoTwin[]; ask_post?: string | null };
export type FoWhy = 'answer' | 'hi' | 'more';

const DONE = 'kr8_fo';
const LATER = 'kr8_fo_later';
const WEL = 'kr8_fo_wel';
export const FO_CODE = { shown: 'sheet_foshown', voted: 'sheet_fovoted', skipped: 'sheet_foskipped', twin: 'sheet_fotwin', join: 'sheet_fojoin', later: 'sheet_folater' } as const;
export const foLog = (k: keyof typeof FO_CODE): void => featureOnce(FO_CODE[k]);

/** what the address must NOT carry: a visit that came for one thing goes to that thing */
const DEEP = ['reel', 'u', 'place', 'v', 'so', 'person', 'feed', 'go', 'open', 'via', 'test', 'n', 'post', 'ask', 'admin', 'code', 'state', 'liff.state'];
export function foDue(search: string, firstVisit: boolean, done: boolean, path = '/app/'): boolean {
  try {
    if (!openedWithoutInvite(search)) return false;
    const q = new URLSearchParams(search);
    if (DEEP.some((k) => q.get(k))) return false;
    if (!/\/app\/?$/.test(path) && path !== '/') return false;
    if (q.get('fo') === '1') return true;
    return firstVisit && !done;
  } catch { return false; }
}
/** read once at boot, before the app tidies the address */
export const FO_DUE: boolean = (() => {
  try {
    if (typeof location === 'undefined') return false;
    return foDue(location.search, FIRST_VISIT, localStorage.getItem(DONE) === '1', location.pathname);
  } catch { return false; }
})();
export function foMarkDone(): void { try { localStorage.setItem(DONE, '1'); } catch { /* private mode */ } }
export function foLaterCount(): number { try { return Math.max(0, Number(sessionStorage.getItem(LATER) || 0) || 0); } catch { return 0; } }
export function foLaterAdd(): number { const n = foLaterCount() + 1; try { sessionStorage.setItem(LATER, String(n)); } catch { /* private mode */ } return n; }
/** the join panel opened from this screen: a NEW member gets the parrots' welcome in their first session */
export function foWelcomeArm(): void { try { localStorage.setItem(WEL, String(Date.now())); } catch { /* private mode */ } }
export function foWelcomeDue(now = Date.now()): boolean { try { const t = Number(localStorage.getItem(WEL) || 0); return t > 0 && now - t < 6 * 3600_000; } catch { return false; } }
export function foWelcomeDone(): void { try { localStorage.removeItem(WEL); } catch { /* private mode */ } }

/** Every line here is copied from the Kaew and Mango line bank (explore/content/parrot_bank; Thai from thai/thai.json), by id.
 *  Never rewritten here. [Kaew, Mango]. Other languages read the English. */
export const FO_LINES = {
  en: {
    before: ['Vote and see who picked the same!', 'It might be me. Sorry about that.'],                    // 04-0173
    voted: ['You voted!', 'I’m still choosing what to watch tonight.'],                                    // 04-0180
    major: ['Most people agree with you!', 'I wonder how that feels.'],                                    // 04-0184
    minor: ['You’re in the small group. It’s nice here!', 'I’m always here. There’s plenty of space.'],    // 04-0185
    split: ['It’s exactly half and half.', 'Like when we split the bill. Down to the last coin.'],         // 04-0186
    later: ['No problem. Look around first.', 'I walk around the whole buffet before I take a plate.'],    // 18-0857
    welcome: ['You’re in! We’re neighbours now.', 'She’ll bring you food. I’ll help you finish it.'],      // 18-0886
    ask: ['Imagine I just moved here. What should I know?', 'She already has a notebook ready.'],          // 12-0597
  },
  th: {
    before: ['โหวตเสร็จ มาดูกันว่าใครเลือกเหมือนคุณ', 'อาจเป็นผม ขอโทษไว้ก่อนครับ'],
    voted: ['โหวตแล้ว', 'เก่งครับ ผมเลือกหนังทีไร ข้าวหมดก่อนทุกที'],
    major: ['คนส่วนใหญ่คิดเหมือนคุณเลย', 'อยากรู้เหมือนกันว่ามันรู้สึกยังไง'],
    minor: ['คุณอยู่กลุ่มเล็กค่ะ ตรงนี้อบอุ่นดีนะ', 'ผมอยู่ประจำ ที่นั่งเหลือเยอะ'],
    split: ['ครึ่งต่อครึ่งเป๊ะเลย', 'เหมือนตอนหารค่าข้าว เป๊ะถึงเหรียญสุดท้าย'],
    // the three below were added to the bank's Thai file on 26 Dec with this build: NOT yet checked by a Thai reader
    later: ['ไม่เป็นไรค่ะ เดินดูก่อนได้เลย', 'ผมก็เดินดูบุฟเฟต์ให้ครบรอบก่อน แล้วค่อยหยิบจานครับ'],
    welcome: ['เข้ามาแล้ว! ต่อไปนี้เราเป็นเพื่อนบ้านกันนะคะ', 'เดี๋ยวแก้วเอาของกินไปให้ ผมจะช่วยกินให้หมดเองครับ'],
    ask: ['สมมติว่าแก้วเพิ่งย้ายมาอยู่ที่นี่ มีอะไรที่ควรรู้บ้างคะ', 'เขาเตรียมสมุดจดไว้แล้วครับ'],
  },
} as const;
type LineKey = keyof typeof FO_LINES.en;
export const foLine = (lang: string, k: LineKey): readonly [string, string] => (lang === 'th' ? FO_LINES.th[k] : FO_LINES.en[k]) as readonly [string, string];

/** screen words (not parrot lines). Thai written 26 Dec: NOT yet checked by a Thai reader. */
const T = {
  en: { skip: 'Skip', twins: 'Your Kring twins', more: 'See more twins', feed: 'Explore Kring', parrot: 'Kring parrot', official: 'Kring’s official parrots', checked: 'Face-checked',
    askH: 'Ask BKK', askToday: 'Ask BKK · today’s question', twinSaid: 'Your Kring twin answered', latest: 'Latest answers', none: 'No answers yet. You can be first.',
    answer: 'Answer too', hi: 'Say hi', later: 'Later', close: 'Close', welBtn: 'Answer on Ask BKK', welLater: 'Later', and: '&' },
  th: { skip: 'ข้าม', twins: 'แฝดกริ๊งของคุณ', more: 'ดูแฝดเพิ่ม', feed: 'เข้าไปดูกริ๊ง', parrot: 'นกแก้วของกริ๊ง', official: 'นกแก้วประจำกริ๊ง', checked: 'สแกนใบหน้าแล้ว',
    askH: 'Ask BKK', askToday: 'Ask BKK · คำถามวันนี้', twinSaid: 'แฝดกริ๊งของคุณตอบว่า', latest: 'คำตอบล่าสุด', none: 'ยังไม่มีคำตอบ คุณตอบเป็นคนแรกได้เลย',
    answer: 'ตอบด้วย', hi: 'ทักทาย', later: 'ไว้ก่อน', close: 'ปิด', welBtn: 'ไปตอบที่ Ask BKK', welLater: 'ไว้ก่อน', and: 'และ' },
};
export const foTx = (lang: string) => (lang === 'th' ? T.th : tx(T.en));

const asset = (p: string) => `${((import.meta as unknown as { env?: Record<string, string> }).env?.BASE_URL) || '/'}${p}`;
const areaOf = (lang: string, a: string | null) => (!a ? '' : lang === 'th' ? KX_AREA_TH[a] || a : a);
const Tick = () => <svg className="fo-tick" viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><circle cx="10" cy="10" r="10" fill="#5B6CFF" /><path d="M5.6 10.4l2.9 2.9 5.9-6.2" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>;

/** Kaew and Mango, one bank line each: always shown as Kring's parrots, never as members */
export function FoBirds(p: { lang: string; line: readonly [string, string]; id?: string }) {
  return (
    <div className="fo-birds" id={p.id} lang={p.lang}>
      {(['kaew', 'mango'] as ParrotWho[]).map((w, i) => (p.line[i] ? (
        <p key={w} className={`fo-bird ${w}`}>
          <img src={asset(PARROT_CARD[w].photo)} alt="" width={36} height={36} draggable={false} />
          <span><b>{PARROT_CARD[w].name[p.lang === 'th' ? 'th' : 'en']}</b>{p.line[i]}</span>
        </p>
      ) : null))}
    </div>
  );
}

type AskView = { q: AskQuestion; answers: AskAnswer[]; today: boolean };
/** today's Ask BKK question with its newest real answers, as any signed-out visitor may already read them */
async function loadAsk(post: string | null | undefined): Promise<AskView | null> {
  try {
    const api = createAskApi({ live: true, demo: false, me: () => null });
    let id = post || null;
    if (!id) { const f = await api.feed(); id = f.find((x) => x.by.official)?.id || null; }
    if (!id) return null;
    const t = await api.thread(id);
    if (!t?.q) return null;
    const answers = t.answers.filter((a) => !a.parentId && !a.by.official && (a.body || '').trim()).sort((x, y) => (x.at < y.at ? 1 : -1)).slice(0, 3);
    return { q: t.q, answers, today: Date.now() - new Date(t.q.at).getTime() < 26 * 3600_000 };
  } catch { return null; }
}

/** A twin was tapped: her answer to today's question when the server can give it (m491), else the question with its newest answers. */
function FoAsk(p: { lang: string; L: (en: string) => string; ask: AskView; twin: FoTwin; onJoin: (w: FoWhy) => void; onClose: () => void }) {
  useBackLayerOver(true, p.onClose);
  const t = foTx(p.lang);
  const [mine, setMine] = useState<{ id: string; body: string } | null>(null);
  useEffect(() => {
    let dead = false;
    if (p.twin.ask && p.twin.k) void v5FirstOpenTwin(p.twin.k).then((r) => { if (!dead && r && r.body) setMine({ id: r.id, body: r.body }); });
    return () => { dead = true; };
  }, [p.twin.k, p.twin.ask]);
  return (
    <div className="fo-ask" id="foAsk" role="dialog" aria-modal="true" aria-labelledby="foAskH" lang={p.lang} onClick={p.onClose}>
      <div className="fo-ask-sh" onClick={(e) => e.stopPropagation()}>
        <i className="fo-grab" aria-hidden="true" />
        <p className="fo-cap" id="foAskH">{p.ask.today ? t.askToday : t.askH}</p>
        <AskText L={p.L} kind="q" id={p.ask.q.id} text={p.ask.q.body} as="h1" className="fo-ask-q" />
        {mine ? (
          <div className="fo-ans mine" id="foTwinAnswer">
            <span className="fo-ans-who"><i className="fo-ans-bl" style={{ backgroundImage: `url('${p.twin.blur}')` }} aria-hidden="true" /><b>{t.twinSaid}</b><Tick /></span>
            <AskText L={p.L} kind="a" id={mine.id} text={mine.body} className="fo-ans-b" />
          </div>
        ) : p.ask.answers.length ? (
          <>
            <p className="fo-sub">{t.latest}</p>
            {p.ask.answers.map((a) => (
              <div className="fo-ans" key={a.id}>
                <span className="fo-ans-who"><img src={a.by.photo} alt="" width={28} height={28} draggable={false} /><b>{a.by.name}</b></span>
                <AskText L={p.L} kind="a" id={a.id} text={a.body} className="fo-ans-b" />
              </div>
            ))}
          </>
        ) : <p className="fo-sub">{t.none}</p>}
        <button type="button" className="fo-btn" id="foAnswerToo" onClick={() => p.onJoin('answer')}>{t.answer}</button>
        <button type="button" className="fo-ghost" id="foSayHi" onClick={() => p.onJoin('hi')}>{t.hi}</button>
      </div>
    </div>
  );
}

export function FirstOpen(p: { lang: string; L: (en: string) => string; d: TotPublic; /** the join panel is up over this screen */ joinUp: boolean;
  onVote: (k: K) => void; onSkip: () => void; onDone: () => void; onJoin: (w: FoWhy, k: K) => void; onJoinDismiss: () => void }) {
  const t = foTx(p.lang);
  const [k, setK] = useState<K | null>(() => { const s = peekTotPick(); return s && s.day === p.d.day ? s.k : null; });   // a pick already kept on this phone (team re-open)
  const [x, setX] = useState<FoData | null>(null);
  const [ask, setAsk] = useState<AskView | null>(null);
  const [open, setOpen] = useState<FoTwin | null>(null);
  const [bird, setBird] = useState<ParrotWho | null>(null);
  const resRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => { foMarkDone(); foLog('shown'); }, []);
  // m491 (when applied): real numbers, twins active in the last 2 days, and who answered today's question
  useEffect(() => { let dead = false; void v5FirstOpen().then((r) => { if (!dead && r && r.fo && r.day === p.d.day) setX(r); }); return () => { dead = true; }; }, [p.d.day]);
  useEffect(() => { if (!k) return; let dead = false; void loadAsk(x?.ask_post).then((a) => { if (!dead) setAsk(a); }); return () => { dead = true; }; }, [k, x?.ask_post]);
  useEffect(() => { if (k) window.setTimeout(() => { try { resRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch { /* old browser */ } }, 320); }, [k]);
  const vote = (v: K) => { setK(v); setBird(null); foLog('voted'); p.onVote(v); };
  const d: FoData = x || p.d;
  // real members only, blurred as the live card does: the server's 12x16 blur and the area. A name or photo is never drawn here.
  const tw: FoTwin[] = k ? (((k === 'a' ? d.a_tw : d.b_tw) || []) as FoTwin[]).filter((m) => !!m.blur).slice(0, 4) : [];
  const an = Number(x?.a_n) || 0, bn = Number(x?.b_n) || 0;
  const pa = an + bn > 0 ? Math.round((an / (an + bn)) * 100) : null;
  const lineKey: TotLine | undefined = k ? (k === 'a' ? d.a_line : d.b_line) : undefined;
  const said = foLine(p.lang, !k ? 'before' : lineKey || 'voted');
  const tapTwin = (m: FoTwin) => { foLog('twin'); if (ask) setOpen(m); else if (k) p.onJoin('hi', k); };
  const lang2 = p.lang === 'th' ? 'th' : 'en';
  return (
    <section className={`fo${k ? ' fo-voted' : ''}`} id="firstOpen" lang={p.lang} onClick={p.joinUp ? p.onJoinDismiss : undefined}>
      <div className="fo-in">
        <p className="fo-top" id="foTop">{totTx(p.lang).cap}</p>
        <TotTeaser lang={p.lang} d={p.d} onPick={vote} keep id="foTot" />
        {k && (pa !== null || lineKey) ? (
          <div className="fo-res" id="foResult" ref={resRef}>
            {pa !== null ? (
              <>
                <div className="fo-bar" role="img" aria-label={`${totLab(p.lang, d, 'a')} ${pa}% · ${totLab(p.lang, d, 'b')} ${100 - pa}%`}>
                  <i className={`a${k === 'a' ? ' me' : ''}`} style={{ flexGrow: Math.max(pa, 8) }}><b>{pa}%</b></i>
                  <i className={`b${k === 'b' ? ' me' : ''}`} style={{ flexGrow: Math.max(100 - pa, 8) }}><b>{100 - pa}%</b></i>
                </div>
                <p className="fo-bar-l"><span>{totLab(p.lang, d, 'a')}</span><span>{totLab(p.lang, d, 'b')}</span></p>
              </>
            ) : lineKey ? <p className="fo-word" id="foWord">{totTx(p.lang).line[lineKey]}</p> : null}
          </div>
        ) : k ? <div ref={resRef} /> : null}
        <FoBirds lang={p.lang} line={said} id="foBirds" />
        {k ? (
          <div className="fo-tw" id="foTwins">
            <h3>{t.twins}</h3>
            <div className="fo-tw-row">
              {tw.map((m, i) => (
                <button type="button" key={i} className="fo-tw-c" data-real="1" aria-label={`${t.twins} · ${t.checked}`} onClick={() => tapTwin(m)}>
                  <span className="fo-tw-ph"><i style={{ backgroundImage: `url('${m.blur}')` }} aria-hidden="true" /><Tick /></span>
                  <small>{areaOf(p.lang, m.area) || t.checked}</small>
                </button>
              ))}
              {(['kaew', 'mango'] as ParrotWho[]).map((w) => (
                <button type="button" key={w} className={`fo-tw-c bird${bird === w ? ' on' : ''}`} data-parrot={w} onClick={() => setBird(bird === w ? null : w)}>
                  <span className="fo-tw-ph"><img src={asset(PARROT_CARD[w].photo)} alt="" draggable={false} /></span>
                  <small><b>{PARROT_CARD[w].name[lang2]}</b>{t.parrot}</small>
                </button>
              ))}
            </div>
            {bird ? <p className="fo-bird-say" id="foBirdSay"><b>{PARROT_CARD[bird].name[lang2]}</b>{PARROT_CARD_LINE[lang2][bird]}</p> : null}
            <button type="button" className="fo-btn" id="foMore" onClick={() => p.onJoin('more', k)}>{t.more}</button>
            <button type="button" className="fo-skip" id="foFeed" onClick={p.onDone}>{t.feed}</button>
          </div>
        ) : <button type="button" className="fo-skip" id="foSkip" onClick={() => { foLog('skipped'); p.onSkip(); }}>{t.skip}</button>}
      </div>
      {open && ask && k ? <FoAsk lang={p.lang} L={p.L} ask={ask} twin={open} onClose={() => setOpen(null)} onJoin={(w) => p.onJoin(w, k)} /> : null}
    </section>
  );
}

/** After joining, first session only: Kaew and Mango welcome the new member (as Kring's official parrots) with one bank question.
 *  In the app only: no push, LINE or message is sent to anyone. Waits until nothing else is on screen. */
export function FoWelcome(p: { lang: string; idle: boolean; onAnswer: () => void }) {
  const [up, setUp] = useState(false);
  const due = useRef<boolean>(foWelcomeDue());
  useEffect(() => {
    if (!due.current || up || !p.idle) return undefined;
    const tm = window.setTimeout(() => {
      if (!due.current || document.querySelector('[role="dialog"]')) return;
      due.current = false; foWelcomeDone(); setUp(true);
    }, 2600);
    return () => window.clearTimeout(tm);
  }, [p.idle, up]);
  useBackLayerOver(up, () => setUp(false));
  if (!up) return null;
  const t = foTx(p.lang);
  const lang2 = p.lang === 'th' ? 'th' : 'en';
  return (
    <div className="fo-wel" id="foWelcome" role="dialog" aria-modal="true" aria-labelledby="foWelH" lang={p.lang} onClick={() => setUp(false)}>
      <div className="fo-ask-sh" onClick={(e) => e.stopPropagation()}>
        <i className="fo-grab" aria-hidden="true" />
        <p className="fo-cap" id="foWelH">{PARROT_CARD.kaew.name[lang2]} {t.and} {PARROT_CARD.mango.name[lang2]} · {t.official}</p>
        <FoBirds lang={p.lang} line={foLine(p.lang, 'welcome')} />
        <FoBirds lang={p.lang} line={foLine(p.lang, 'ask')} />
        <button type="button" className="fo-btn" id="foWelAnswer" onClick={() => { setUp(false); p.onAnswer(); }}>{t.welBtn}</button>
        <button type="button" className="fo-ghost" id="foWelLater" onClick={() => setUp(false)}>{t.welLater}</button>
      </div>
    </div>
  );
}
