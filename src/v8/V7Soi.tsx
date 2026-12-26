/**
 * Feed → Soi (Thai ซอย). Everyone lands on the street (SoiStreet): its lit signs open Luck (one card a day), Thread, Today and Tools.
 * 25 Dec (founder: "I think soi tab isn't visible to visitors"): signed-out people get the street too. Thread, Today and Tools open as before;
 * Luck lets them pick a topic, Kaew thinks, and the card itself asks them to join. A shared Thread link (?feed=soi) still opens on the Thread.
 * Thread (24 Dec) is one open feed of posts and questions (ThreadView).
 */
import { lockedGoal, luckShopStory } from './luckCard';
import { LuckShop, calmMotion, loadDeck } from './LuckShop';
import { SoiStreet, type Sign } from './SoiStreet';
import { hourText, prevDay, readingOf, readRec, saveRec, topicOf, type Deck, type Rec, type Topic } from './luckPick';
import { shareCard } from './rankStory';
import { useCallback, useEffect, useRef, useState } from 'react';
import { rv7Tx } from './rv7Strings';
import { bkkDay, dayLong, railGet, railSet } from './revamp7';
import * as A from './soiApi';
import { v5LogClient } from './v5Live';
import { featureOnce } from './featureLog';
import { useBackLayer } from './backStack';
import { ThreadView } from './ThreadView';

export type SoiWho = 'member' | 'visitor' | 'out';
export interface SoiProps {
  lang: string; uid: string | null; who: SoiWho; verified: boolean;
  myName: string; myPhoto: string | null;
  toast: (m: string) => void;
  onJoin: (why?: 'luck') => void;     // signed-out "Join free" (the existing join sheet)
  onVerify: () => void;               // face check
  onComments: (postId: string) => void;
  onQuestion: (qid: string) => void;  // opens the question in Ask BKK (answers)
  onShare: (text: string, q?: string) => void;
  onVisitorGo: () => void;            // before a LINE / Google tap from the visitor sheet
  open?: 'luck' | 'thread' | 'qs' | null;
  /** the asked-for place has been opened, so coming back to the tab later does not open it again */
  onOpened?: () => void;
  /** round 7: the member's own share link for the lucky card story (kringapp.com + their ref) */
  luckLink?: () => string;
  /** false while another bottom tab is open (the Back layer below only counts while Soi is on screen) */
  active?: boolean;
  /** 23 Dec: where the Luck reading and the street's signs lead */
  onPeople?: () => void; onDeals?: () => void; onToday?: (tools: boolean) => void;
  /** 26 Dec (audit release 2): what this member has left to do today (kr8_my_next), and where the two new bubbles lead */
  steps?: readonly string[] | null; onInbox?: () => void; onVote?: () => void;
}

/** opened from a shared Thread link: that first visit starts on the Thread, every later tap on Soi starts on the street */
let linkToThread = typeof location !== 'undefined' && /[?&]feed=soi\b/.test(location.search);
const IDS = ['luck', 'thread'];   // 24 Dec: posts and questions are one feed (ThreadView); the lit signs of the street are the doors, no icon rail

export function V7Soi(p: SoiProps) {
  const t = rv7Tx(p.lang); const th = p.lang === 'th';
  const member = p.who === 'member';
  const [sec, setCur] = useState(() => (member ? railGet('soi', p.uid, IDS, 'luck') : linkToThread ? 'thread' : 'luck'));
  const setSec = (x: string) => { setCur(x); if (member) railSet('soi', p.uid, x); };
  useEffect(() => () => { linkToThread = false; }, []);
  useEffect(() => { const o = p.open === 'qs' ? 'thread' : p.open; if (o && IDS.includes(o)) setSec(o); }, [p.open]);   // eslint-disable-line react-hooks/exhaustive-deps
  const [luck, setLuck] = useState<A.LuckToday | null | undefined>(undefined);
  const [flipping, setFlipping] = useState(false);
  const [words, setWords] = useState<{ n: number; text: string } | null>(null);   // "Post my card": Thread opens its composer with the card's words
  // 8 Dec: Back from Thread / Questions goes to the first sub-tab (Luck) before Soi itself closes; one history step however many sub-tab taps
  const [armed, setArmed] = useState(false);
  useEffect(() => { setArmed(true); }, []);   // after the app's own Soi layer, so Back closes this one first
  useBackLayer(armed && p.active !== false && sec !== IDS[0], () => setSec(IDS[0]));

  const loadLuck = useCallback(() => { if (p.who !== 'out') void A.luckToday().then(setLuck); else setLuck(null); }, [p.who]);   // visitors get the day colour + prompt (no card fields)
  useEffect(() => { loadLuck(); }, [p.who, p.uid]);   // eslint-disable-line react-hooks/exhaustive-deps

  const day = luck?.day || bkkDay();
  const boost = luck?.boost ?? null;
  const flipped = !!luck?.flipped;
  const posted = !!luck?.posted;

  // ── Luck shop (23 Dec, founder-approved flow): one card a day, one tap. The server's draw (kr8_luck_flip) keeps the once-a-day rule and the bonus Rings.
  const [deck, setDeck] = useState<Deck | null>(null); const [shop, setShop] = useState(false); const [walk, setWalk] = useState(false); const walkT = useRef(0);
  const [rec, setRec] = useState<Rec>(readRec);
  const here = p.active !== false && sec === 'luck';
  useEffect(() => { if ((member || sec === 'luck') && !deck) void loadDeck().then(setDeck).catch(() => undefined); }, [member, sec]);   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {   // the server's record (topic, came true) fills in what this phone does not know
    const w = (luck?.week || []) as (A.LuckDay & { goal?: string | null; came_true?: boolean | null })[]; if (!w.length) return;
    setRec((r) => { const o: Rec = { ...r }; w.forEach((x) => { const g = topicOf(x.goal); const y = x.came_true; const c = o[x.day] || {}; if ((g && !c.g) || (typeof y === 'boolean' && c.y === undefined)) o[x.day] = { ...c, g: c.g || g || undefined, y: c.y ?? (typeof y === 'boolean' ? (y ? 1 : 0) : undefined) }; }); return o; });
  }, [luck]);
  const topic: Topic | null = flipped ? (rec[day]?.g || topicOf(lockedGoal(null, luck?.goal, true))) : null;
  const canShop = !!deck && (member ? !!luck && !!p.uid : true);
  const openShop = useCallback((ms = 420) => { setWalk(true); window.clearTimeout(walkT.current); walkT.current = window.setTimeout(() => setShop(true), ms); }, []);
  const closeShop = () => { window.clearTimeout(walkT.current); setShop(false); setWalk(false); };
  useEffect(() => () => window.clearTimeout(walkT.current), []);
  useEffect(() => { if (!here) closeShop(); }, [here]);   // eslint-disable-line react-hooks/exhaustive-deps
  // 25 Dec (founder: "whenever I am clicking the Soi tab, it is on its own opening the luck card, which should not be the case"): the tab always shows the
  // street and stays there. Only a button that says "pick your card" elsewhere in the app (kr8:soi 'luck') walks in, once per tap.
  const wantLuck = useRef(p.open === 'luck');
  useEffect(() => { if (p.open === 'luck') wantLuck.current = true; if (p.open) p.onOpened?.(); }, [p.open]);   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!wantLuck.current || !here || !canShop) return; wantLuck.current = false; openShop(); }, [here, canShop, p.open]);   // eslint-disable-line react-hooks/exhaustive-deps
  const pickTopic = async (g: Topic): Promise<boolean> => {
    if (!member) { await new Promise((done) => { window.setTimeout(done, calmMotion() ? 0 : 1700); }); p.onJoin('luck'); return false; }   // Kaew thinks, then the card asks them to join
    if (flipping) return false;
    if (!p.verified) { p.toast(t('verifyFirst')); p.onVerify(); return false; }
    setFlipping(true);
    try {
      const r = await A.luckFlip();
      setRec(saveRec(r.day || day, { g }));
      setLuck((l) => (l ? { ...l, day: r.day || l.day, flipped: true, goal: g, boost: r.boost, golden: r.golden, paid: r.paid, posted: r.posted,
        week: (l.week || []).map((w) => (w.day === r.day ? { ...w, flipped: true, boost: r.boost, golden: r.golden, paid: r.paid } : w)) } : l));
      void A.luckGoal(g); return true;
    } catch (e) { const code = (e as A.SoiError).code; if (code === 'VERIFY_FIRST') p.onVerify(); else p.toast(t('tryAgain')); return false; }
    finally { setFlipping(false); }
  };
  const yday = prevDay(day); const askTrue = !flipped && rec[yday]?.y === undefined && (!!rec[yday]?.g || !!(luck?.week || []).find((w) => w.day === yday && w.flipped));
  const cardWords = () => { const g = topic || rec[day]?.g; if (!deck || !p.uid || !g) return null; const { card, r } = readingOf(deck, p.uid, day, g); return { g, card, r, title: deck.cards[card].t[th ? 1 : 0], line: r.p[0][th ? 1 : 0] }; };
  const postCard = () => { const c = cardWords(); if (!c) return; closeShop(); setSec('thread'); setWords({ n: Date.now(), text: th ? `ไพ่ใบที่ ${c.card + 1} “${c.title}” ${c.line}` : `Card ${c.card + 1}, “${c.title}”. ${c.line}` }); };
  const saveCard = async () => {
    const c = cardWords(); if (!c) return; const i = th ? 1 : 0;
    const link = p.luckLink ? p.luckLink() : `${location.origin}${import.meta.env.BASE_URL || '/app/'}?feed=soi`;
    const blob = await luckShopStory({ th, no: c.card + 1, of: th ? 'จาก 28' : 'of 28', title: c.title, when: dayLong(day, th ? 'th' : 'en'), lines: c.r.p.map((x) => x[i]), dots: c.r.s, note: c.r.tm[i],
      foot: [`${th ? 'เลขนำโชค' : 'Number'} ${c.r.n}`, `${th ? 'เวลามงคล' : 'Hour'} ${hourText(c.r.h, th)}`], link });
    await shareCard(blob, { name: `kring-luck-${day}.png`, caption: t('shLuckT'), link, copy: async (x) => { try { await navigator.clipboard.writeText(x); return true; } catch { return false; } }, toast: p.toast, copied: t('linkCopied') });
  };
  const onSign = (k: Sign) => {
    featureOnce(`soi_${k}`);
    if (k === 'thread') { setSec('thread'); return; }
    if (k === 'today' || k === 'tools') { p.onToday?.(k === 'tools'); return; }
    if (canShop) openShop(); else p.toast(t('tryAgain'));
  };

  return (
    <div className="soi" id="soiView" lang={p.lang}>
      <div className={`soi-bgl soi-stl${sec === 'luck' ? ' on' : ''}`}><SoiStreet th={th} walk={walk} on={here && !shop} picked={member && flipped} steps={member || import.meta.env.VITE_RV_DEMO ? p.steps : null} onStep={(k) => { if (k === 'goal') onSign('luck'); else if (k === 'msg') p.onInbox?.(); else p.onVote?.(); }} onSign={onSign} /></div>
      {here && shop && canShop && deck ? (
        <LuckShop data={{ deck, uid: p.uid || 'guest', day, th, topic, verdict: member && askTrue, rec: member ? rec : {}, midnight: luck?.resets === 'midnight', posted, boost, rules: th ? ['โพสต์ติดกัน 3 วัน +3 ริง', '7 วัน +10 ริง'] : ['Post 3 days in a row: +3 Rings', '7 days: +10 Rings'] }}
          hooks={{ onPick: pickTopic, onClose: closeShop, onShare: () => { void saveCard(); }, onPost: () => { if (posted) { closeShop(); setSec('thread'); } else postCard(); },
            onEnd: (g) => { if (g === 'work') { void saveCard(); return; } closeShop(); if (g === 'love') p.onPeople?.(); else p.onDeals?.(); },
            onTrue: (y) => { const r = saveRec(yday, { ...rec[yday], y }); setRec((o) => ({ ...o, ...r })); void A.luckTrue(yday, y === 1); return { ...rec, ...r }; },
            onFlag: (code) => { v5LogClient('luck_wording', code, `${day} ${p.lang}`); } }} />
      ) : null}
      {sec === 'thread' ? <ThreadView lang={p.lang} uid={p.uid} who={p.who} verified={p.verified} myName={p.myName} myPhoto={p.myPhoto} active={p.active !== false} deck={deck} toast={p.toast} onJoin={() => p.onJoin()} onVerify={p.onVerify}
        onVisitorGo={p.onVisitorGo} onComments={p.onComments} onShare={p.onShare} onBack={() => setSec('luck')} words={words} onWords={() => setWords(null)} onPosted={loadLuck} /> : null}
    </div>
  );
}
