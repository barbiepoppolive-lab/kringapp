/**
 * Kring Helper (18 Nov 2026, founder approved Help design "B · Chat-first").
 * Me tab row → full-screen helper chat: greeting, 6 quick-reply chips, typed question → instant FAQ answer card
 * (👍 / Not quite), similar questions, "Talk to the team" (opens the member's thread with the Kring Team, 0097).
 * ONE language at a time (founder rule, 18 Nov): Thai mode shows Thai only; every other language shows English only.
 */
import { tx } from './tx';
import React, { useEffect, useRef, useState } from 'react';
import { FAQ_GO, FAQ_GO_LABEL, HELP_CHIPS, HELP_EMAIL, HELP_TEAM_PROMISE, faqAnswer, faqById, matchHelp, type FaqGo, type HelpFaq } from './helpFaq';
import './help.css';
import { luckToday } from './soiApi';

/** helper UI copy: [Thai, English] */
export const HELP_UI = {
  rowMain: ['มีคำถาม? ถามน้องแก้วกับมะม่วง', 'Questions? Ask Kaew & Mango'],
  instant: ['ตอบทันที', 'instant'],
  title: ['น้องแก้ว & มะม่วง', 'Kaew & Mango'],   // round 18: the help bots are two ringneck parrots
  sub: ['ตอบทันที', 'replies instantly'],
  today: ['วันนี้', 'Today'],
  greet: ['สวัสดีครับ {0} 👋 ผมคือผู้ช่วยกริ๊ง! เลือกคำถามด้านล่าง หรือพิมพ์ถามได้เลยครับ', 'Hi {0} 👋 I’m Kring Helper. Pick a question below or type your own.'],
  anyTime: ['ถ้าคำตอบยังไม่ใช่ กด “คุยกับทีมงาน” ได้ทุกเมื่อนะคะ', 'Not the answer? Tap “Talk to the team” any time.'],
  fromFaq: ['คำตอบจากคำถามที่พบบ่อย', 'From the FAQ'],
  answered: ['ได้คำตอบแล้ว', 'Answered'],
  notQuite: ['ยังไม่ใช่', 'Not quite'],
  thanks: ['ดีใจที่ช่วยได้ค่ะ 💗', 'Glad that helped.'],
  sorry: ['ขอโทษนะคะ ลองดูคำถามที่คล้ายกัน หรือคุยกับทีมงานได้เลยค่ะ', 'Sorry about that. Try a similar question, or talk to the team.'],
  notSure: ['ยังไม่แน่ใจคำตอบข้อนี้ค่ะ ลองพิมพ์อีกแบบ หรือคุยกับทีมงานได้เลยค่ะ', 'I’m not sure about that one. Try other words, or talk to the team.'],
  similar: ['คำถามที่คล้ายกัน', 'Similar questions'],
  team: ['คุยกับทีมงาน', 'Talk to the team'],
  opening: ['กำลังเปิดแชท…', 'Opening the chat…'],
  placeholder: ['พิมพ์คำถาม…', 'Type your question…'],
  send: ['ส่ง', 'Send'],
  back: ['กลับ', 'Back'],
  email: ['หรืออีเมลหาเรา', 'Or email us'],
  help: ['ความช่วยเหลือ', 'Help'],
} satisfies Record<string, [string, string]>;
type UiKey = keyof typeof HELP_UI;

const fill = (s: string, name: string) => s.replace('{0}', name).replace(/\s+👋/, name ? ' 👋' : '👋');
/** ONE language: Thai only in Thai mode, English only otherwise (never Thai with an English line under it) */
function Bi({ k, th, en, thai, name = '', cls }: { k?: UiKey; th?: string; en?: string; thai: boolean; name?: string; cls?: string }) {
  const t = k ? fill(HELP_UI[k][0], name) : th || '';
  const e = k ? fill(tx(HELP_UI[k][1]), name) : tx(en || '');   // 22 Dec: zh / hi / ja / ko through tx()
  return thai
    ? <span className={`hp-bi ${cls || ''}`}><span lang="th" className="th">{t}</span></span>
    : <span className={`hp-bi ${cls || ''}`}><span lang="en">{e}</span></span>;
}

/* ---------- round 18 (founder-approved): Kaew (girl, pink ring: app, people, places) & Mango (boy, blue ring, bow tie: Rings, points, prizes) ---------- */
export type Parrot = 'kaew' | 'mango';
const PB = ((import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL || '/app/') + 'media/bot/';
export const PARROT: Record<Parrot, { img: string; th: string; en: string }> = {
  kaew: { img: PB + 'kaew-192.webp', th: 'น้องแก้ว', en: 'Kaew' },
  mango: { img: PB + 'mango-192.webp', th: 'มะม่วง', en: 'Mango' },
};
/** topic routing: Rings / points / prizes / payouts / codes → Mango, everything else → Kaew */
export const parrotFor = (f: { id: string; cat?: string } | null | undefined): Parrot =>
  f && (f.cat === 'rings' || f.cat === 'codes' || /ring|point|prize|payout|cash|board|rank|race|win|code|reward/i.test(f.id)) ? 'mango' : 'kaew';
const pName = (p: Parrot, lang: string) => (lang === 'th' ? PARROT[p].th : tx(PARROT[p].en));
export function ParrotAv({ p, size = 26 }: { p: Parrot; size?: number }) {
  return <img className="hp-pav" src={PARROT[p].img} alt="" width={size} height={size} decoding="async" />;
}
/** daily greeting (rotates; v0 names today's lucky colour when the luck card answers). {0} = colour */
const GREET: Record<string, [string, string, string]> = {
  th: ['สวัสดีค่ะ แก้วเองค่ะ 💗 วันนี้สีมงคลคือสี{0}นะคะ มีอะไรให้ช่วยถามแก้วกับมะม่วงได้เลย', 'แก้วว~ 💗 แก้วกับมะม่วงอยู่ตรงนี้แล้วค่ะ อยากรู้อะไรถามมาได้เลยนะคะ', 'แควก! 🦜 มะม่วงเองครับ เรื่องริง แต้ม รางวัล ถามมะม่วงได้เลย เรื่องอื่นถามแก้วนะ'],
  en: ['Hi, it’s Kaew 💗 Today’s lucky colour is {0}. Ask Kaew and Mango anything!', 'Kaew here~ 💗 Mango and I are right here. Ask us anything!', 'Squawk! 🦜 Mango here. Rings, points, prizes: ask me. Everything else: ask Kaew!'],
  zh: ['你好，我是小绿鹦鹉 Kaew 💗 今天的幸运色是{0}哦，有问题尽管问 Kaew 和 Mango！', 'Kaew 来啦~ 💗 我和 Mango 都在，想问什么都可以哦！', '嘎！🦜 我是 Mango。Ring、积分、奖品问我，其他的问 Kaew！'],
  hi: ['नमस्ते, मैं Kaew हूँ 💗 आज का लकी रंग {0} है। Kaew और Mango से कुछ भी पूछिए!', 'Kaew यहाँ है~ 💗 मैं और Mango यहीं हैं। कुछ भी पूछिए!', 'क्वाक! 🦜 मैं Mango हूँ। Rings, पॉइंट, इनाम मुझसे पूछिए, बाकी सब Kaew से!'],
  ja: ['こんにちは、Kaewです 💗 今日のラッキーカラーは{0}だよ。KaewとMangoになんでも聞いてね！', 'Kaewだよ~ 💗 Mangoと一緒にここにいるよ。なんでも聞いてね！', 'クワッ！🦜 Mangoだよ。Ring・ポイント・賞品はぼくに、それ以外はKaewに聞いてね！'],
  ko: ['안녕하세요, Kaew예요 💗 오늘의 행운 색은 {0}이에요. Kaew랑 Mango에게 뭐든 물어보세요!', 'Kaew 왔어요~ 💗 Mango랑 같이 여기 있어요. 뭐든 물어보세요!', '꽉! 🦜 Mango예요. Ring, 점수, 상품은 저한테, 나머지는 Kaew한테 물어보세요!'],
};
const COLOUR: Record<string, Record<string, string>> = {
  en: { red: 'red', yellow: 'yellow', pink: 'pink', green: 'green', orange: 'orange', blue: 'blue', purple: 'purple' },
  zh: { red: '红色', yellow: '黄色', pink: '粉色', green: '绿色', orange: '橙色', blue: '蓝色', purple: '紫色' },
  hi: { red: 'लाल', yellow: 'पीला', pink: 'गुलाबी', green: 'हरा', orange: 'नारंगी', blue: 'नीला', purple: 'बैंगनी' },
  ja: { red: '赤', yellow: '黄色', pink: 'ピンク', green: '緑', orange: 'オレンジ', blue: '青', purple: '紫' },
  ko: { red: '빨강', yellow: '노랑', pink: '분홍', green: '초록', orange: '주황', blue: '파랑', purple: '보라' },
};
export function parrotGreeting(lang: string, day: string, colour?: { en?: string | null; th?: string | null } | null): { p: Parrot; text: string } {
  const L = GREET[lang] ? lang : 'en';
  const n = Number(day.replace(/\D/g, '').slice(-3)) || 0;
  const cName = colour ? (L === 'th' ? colour.th : COLOUR[L]?.[String(colour.en || '').toLowerCase()]) : null;
  let i = n % 3; if (i === 0 && !cName) i = 1;
  return { p: i === 2 ? 'mango' : 'kaew', text: GREET[L][i].replace('{0}', cName || '') };
}
/** the other parrot's short playful line after a KB answer (~30%, never on face-check / account / dispute answers) */
const QUIP: Record<string, Record<Parrot, string[]>> = {
  th: { kaew: ['แก้วว~ มะม่วงเป๊ะตัวเลขเสมอเลยค่ะ 💗', 'ถามแก้วเรื่องคาเฟ่ในซอยได้ด้วยนะคะ 💗', 'สู้ ๆ นะคะ แก้วเชียร์อยู่ 💗'], mango: ['แควก! 🦜 เก็บริงต่อเลยครับ', 'มะม่วงขอเสริม: แต้มขึ้นทันทีที่เพื่อนเปิดลิงก์ครับ 🦜', 'แควก! ตัวเลขชอบคนขยันครับ 🦜'] },
  en: { kaew: ['Kaew~ Mango never misses a number 💗', 'Ask me about cafés down the soi too 💗', 'You’ve got this, Kaew’s cheering 💗'], mango: ['Squawk! 🦜 Keep those Rings coming.', 'Mango adds: points land the moment a friend opens your link 🦜', 'Squawk! Numbers love busy people 🦜'] },
  zh: { kaew: ['Kaew~ Mango 算数从不出错 💗', '巷子里的咖啡馆也可以问我哦 💗'], mango: ['嘎！🦜 继续攒 Ring 吧！', '嘎！朋友一打开链接积分就到账 🦜'] },
  hi: { kaew: ['Kaew~ Mango कभी नंबर नहीं भूलता 💗', 'सोई के कैफ़े के बारे में भी पूछिए 💗'], mango: ['क्वाक! 🦜 Rings जुटाते रहिए!', 'क्वाक! दोस्त लिंक खोले, पॉइंट तुरंत 🦜'] },
  ja: { kaew: ['Kaew~ Mangoは数字に強いの 💗', 'ソイのカフェのことも聞いてね 💗'], mango: ['クワッ！🦜 Ringどんどん集めよう！', 'クワッ！友だちがリンクを開いたらすぐポイント 🦜'] },
  ko: { kaew: ['Kaew~ Mango는 숫자를 절대 안 틀려요 💗', '골목 카페도 물어보세요 💗'], mango: ['꽉! 🦜 Ring 계속 모아요!', '꽉! 친구가 링크 열면 바로 점수 🦜'] },
};
export function parrotQuip(lang: string, answeredBy: Parrot, seed: number, f: { id: string; cat?: string }): { p: Parrot; text: string } | null {
  if (f.cat === 'safe' || f.cat === 'acct' || /face|ban|dupe|dispute|cancel|held|refund|report|lost|stolen/i.test(f.id)) return null;
  if (((seed * 7919) % 10) >= 3) return null;
  const other: Parrot = answeredBy === 'mango' ? 'kaew' : 'mango';
  const list = (QUIP[lang] || tx(QUIP.en))[other];
  return { p: other, text: list[seed % list.length] };
}

export function RingsMark({ size = 30 }: { size?: number }) {
  return (
    <svg className="hp-rings" viewBox="0 0 40 24" width={size} aria-hidden="true">
      <circle cx="13" cy="12" r="8.5" fill="none" stroke="#9AA6FF" strokeWidth="3.2" />
      <circle cx="27" cy="12" r="8.5" fill="none" stroke="#FF7CC0" strokeWidth="3.2" />
    </svg>
  );
}

/** Me tab: one row under "This week" */
export function HelpMeRow({ lang, onOpen }: { lang: string; onOpen: () => void }) {
  const thai = lang === 'th';
  return (
    <button type="button" className="hp-row" id="meHelpRow" onClick={onOpen}
      aria-label={thai ? HELP_UI.rowMain[0] : tx(HELP_UI.rowMain[1])}>
      <span className="hp-av duo" aria-hidden="true"><ParrotAv p="mango" size={30} /><ParrotAv p="kaew" size={30} /></span>
      <Bi k="rowMain" thai={thai} cls="grow" />
      <span className="hp-live" aria-hidden="true"><i>●</i> {thai ? <span className="th">{HELP_UI.instant[0]}</span> : HELP_UI.instant[1]}</span>
      <svg className="hp-chev" viewBox="0 0 24 24" aria-hidden="true"><path d="m9.5 5.5 6.5 6.5-6.5 6.5" /></svg>
    </button>
  );
}

type Msg =
  | { id: number; kind: 'greet' }
  | { id: number; kind: 'me'; text: string }
  | { id: number; kind: 'answer'; faq: HelpFaq; similar: HelpFaq[]; vote?: 'up' | 'no'; query: string }
  | { id: number; kind: 'unsure'; similar: HelpFaq[]; query: string }
  | { id: number; kind: 'bot'; ui: UiKey };

export type HelpEventKind = 'shown' | 'up' | 'not_quite' | 'team' | 'no_match';
export interface HelpSheetProps {
  lang: string; name: string;
  onClose: () => void;
  /** opens the member's Kring Team thread with this first question; resolves when the chat is open */
  onTeam: (question: string) => Promise<void>;
  onEvent?: (kind: HelpEventKind, faq: string | null, query: string | null) => void;
  /** live rules (kr8_rings_rules) for answers that quote a number; without them the rewardsConfig defaults are used */
  rules?: Record<string, number> | null;
  /** fetches the live rules when `rules` isn't given (T-392) */
  loadRules?: () => Promise<Record<string, number> | null>;
  /** 30 Nov: a Rings-rule answer gets a button to the place to do it */
  onGo?: (a: FaqGo) => void;
}

export function HelpSheet({ lang, name, onClose, onTeam, onEvent, rules, loadRules, onGo }: HelpSheetProps) {
  const thai = lang === 'th';
  void name;   // round 18: the parrots greet without the name (the daily line names the lucky colour)
  const [fetched, setFetched] = useState<Record<string, number> | null>(null);
  useEffect(() => {
    if (rules || !loadRules) return undefined;
    let dead = false;
    loadRules().then((r) => { if (!dead && r && typeof r === 'object') setFetched(r); }).catch(() => { /* defaults stay */ });
    return () => { dead = true; };
  }, [rules, loadRules]);
  const liveRules = rules || fetched;
  const [msgs, setMsgs] = useState<Msg[]>([{ id: 0, kind: 'greet' }]);
  const [luck, setLuck] = useState<{ day: string; en: string; th: string } | null>(null);   // round 18: today's lucky colour for the greeting
  useEffect(() => { let dead = false; void luckToday().then((l) => { if (!dead && l && l.colour) setLuck({ day: l.day, en: l.colour, th: l.colour_th }); }).catch(() => undefined); return () => { dead = true; }; }, []);
  const today = luck?.day || new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
  const greet = parrotGreeting(lang, today, luck);
  const Said = ({ p }: { p: Parrot }) => <div className="hp-said" data-parrot={p}><ParrotAv p={p} size={22} /><b>{pName(p, lang)}</b></div>;
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const idRef = useRef(1);
  const lastQ = useRef('');
  const body = useRef<HTMLDivElement>(null);
  const nid = () => idRef.current++;

  // the newest question goes to the top, so the answer card reads from its first line
  useEffect(() => {
    const b = body.current; if (!b || msgs.length < 2) return;
    const mine = b.querySelectorAll<HTMLElement>('[data-me]');
    const last = mine[mine.length - 1];
    b.scrollTo({ top: last ? Math.max(0, last.offsetTop - b.offsetTop - 10) : b.scrollHeight, behavior: 'smooth' });
  }, [msgs]);

  const ask = (q: string, fromChip?: HelpFaq) => {
    const query = q.trim().slice(0, 300);
    if (!query) return;
    lastQ.current = query;
    const m = fromChip ? { faq: fromChip, similar: matchHelp(fromChip.qEn).similar } : matchHelp(query);
    const said = fromChip ? (thai ? fromChip.qTh : tx(fromChip.qEn)) : query;
    if (m.faq) {
      onEvent?.('shown', m.faq.id, query);
      setMsgs((p) => [...p, { id: nid(), kind: 'me', text: said }, { id: nid(), kind: 'answer', faq: m.faq!, similar: m.similar, query }]);
    } else {
      onEvent?.('no_match', null, query);
      setMsgs((p) => [...p, { id: nid(), kind: 'me', text: said }, { id: nid(), kind: 'unsure', similar: m.similar, query }]);
    }
  };
  const send = () => { const q = text; setText(''); ask(q); };
  const vote = (id: number, v: 'up' | 'no') => {
    let faqId = '';
    setMsgs((p) => {
      const out = p.map((x) => { if (x.id === id && x.kind === 'answer' && !x.vote) { faqId = x.faq.id; return { ...x, vote: v }; } return x; });
      return faqId ? [...out, { id: nid(), kind: 'bot', ui: v === 'up' ? 'thanks' : 'sorry' } as Msg] : out;
    });
    setTimeout(() => { if (faqId) onEvent?.(v === 'up' ? 'up' : 'not_quite', faqId, null); }, 0);
  };
  const team = async (faq?: HelpFaq) => {
    if (busy) return;
    setBusy(true);
    const q = lastQ.current || (faq ? faq.qEn : '');
    onEvent?.('team', faq?.id || null, q || null);
    try { await onTeam(q); } finally { setBusy(false); }
  };
  const lastBot = [...msgs].reverse().find((m) => m.kind === 'answer' || m.kind === 'unsure');

  const TeamBtn = ({ faq }: { faq?: HelpFaq }) => (
    <div className="hp-teamwrap">
      <button type="button" className="hp-team" id="helpTeam" disabled={busy} onClick={() => void team(faq)}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v11H9l-5 4z" /><path d="M8.5 10.5h.01M12 10.5h.01M15.5 10.5h.01" /></svg>
        <Bi k={busy ? 'opening' : 'team'} thai={thai} />
      </button>
      <p className="hp-note" id="helpPromise"><Bi th={HELP_TEAM_PROMISE.th} en={HELP_TEAM_PROMISE.en} thai={thai} /></p>
    </div>
  );
  const Chips = ({ list, id }: { list: HelpFaq[]; id?: string }) => (
    <div className="hp-chips" id={id}>
      {list.map((f) => (
        <button type="button" key={f.id} className="hp-chip" data-faq={f.id} onClick={() => ask(f.qEn, f)}>
          <Bi th={f.chipTh || f.qTh} en={f.chipEn || f.qEn} thai={thai} />
        </button>
      ))}
    </div>
  );

  return (
    <div className="v8-sheet full hp-sheet" id="sh-help" role="dialog" aria-label={thai ? HELP_UI.title[0] : tx(HELP_UI.title[1])}>
      <div className="hp-head">
        <button type="button" className="hp-back" id="helpBack" aria-label={thai ? HELP_UI.back[0] : tx(HELP_UI.back[1])} onClick={onClose}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 5.5 8 12l6.5 6.5" /></svg>
        </button>
        <span className="hp-who"><b><span className="hp-duo-in" aria-hidden="true"><ParrotAv p="mango" size={26} /><ParrotAv p="kaew" size={26} /></span>{thai ? HELP_UI.title[0] : tx(HELP_UI.title[1])}</b><small><i>●</i> {thai ? <span className="th">{HELP_UI.sub[0]}</span> : tx(HELP_UI.sub[1])}</small></span>
      </div>
      <div className="hp-body" ref={body} id="helpBody" aria-live="polite">
        <span className="hp-day">{thai ? HELP_UI.today[0] : tx(HELP_UI.today[1])}</span>
        {msgs.map((m) => {
          if (m.kind === 'greet') return (
            <React.Fragment key={m.id}>
              <Said p={greet.p} />
              <div className="hp-bub bot" id="helpGreet" data-parrot={greet.p}><span className="hp-bi"><span lang={lang}>{greet.text}</span></span></div>
              <Chips list={HELP_CHIPS.map((id) => faqById(id)!)} id="helpChips" />
              <div className="hp-bub bot sm"><Bi k="anyTime" thai={thai} /></div>
            </React.Fragment>
          );
          if (m.kind === 'me') return <div key={m.id} className="hp-bub me" data-me="1"><span>{m.text}</span></div>;
          if (m.kind === 'bot') return <div key={m.id} className="hp-bub bot sm"><Bi k={m.ui} thai={thai} /></div>;
          if (m.kind === 'unsure') return (
            <React.Fragment key={m.id}>
              <Said p="kaew" />
              <div className="hp-bub bot" data-unsure="1"><Bi k="notSure" thai={thai} /></div>
              {m === lastBot ? <>
                <p className="hp-also"><Bi k="similar" thai={thai} /></p>
                <Chips list={m.similar} />
                <TeamBtn />
              </> : null}
            </React.Fragment>
          );
          const f = m.faq;
          const by = parrotFor(f); const quip = parrotQuip(lang, by, m.id, f);
          return (
            <React.Fragment key={m.id}>
              <Said p={by} />
              <div className="hp-bub card" data-answer={f.id} data-parrot={by}>
                <span className="hp-tag">{thai ? HELP_UI.fromFaq[0] : tx(HELP_UI.fromFaq[1])}</span>
                <b className="hp-aq"><Bi th={f.qTh} en={f.qEn} thai={thai} /></b>
                <p className="hp-ans"><Bi th={faqAnswer(f, true, liveRules)} en={faqAnswer(f, false, liveRules)} thai={thai} /></p>
                {onGo && FAQ_GO[f.id] ? (
                  <button type="button" className="htw-cta hp-go" data-go={FAQ_GO[f.id]} onClick={() => onGo(FAQ_GO[f.id])}>
                    {FAQ_GO_LABEL[FAQ_GO[f.id]][thai ? 0 : 1]}<i aria-hidden="true">›</i></button>
                ) : null}
                <div className="hp-yn">
                  <button type="button" className={`up${m.vote === 'up' ? ' on' : ''}`} data-vote="up" disabled={!!m.vote} onClick={() => vote(m.id, 'up')}>
                    <span aria-hidden="true">👍</span><Bi k="answered" thai={thai} />
                  </button>
                  <button type="button" className={`no${m.vote === 'no' ? ' on' : ''}`} data-vote="no" disabled={!!m.vote} onClick={() => vote(m.id, 'no')}>
                    <Bi k="notQuite" thai={thai} />
                  </button>
                </div>
              </div>
              {quip ? <><Said p={quip.p} /><div className="hp-bub bot sm" data-quip="1" data-parrot={quip.p}><span className="hp-bi"><span lang={lang}>{quip.text}</span></span></div></> : null}
              {m === lastBot ? <>
                {m.similar.length ? <><p className="hp-also"><Bi k="similar" thai={thai} /></p><Chips list={m.similar} id="helpSimilar" /></> : null}
                <TeamBtn faq={f} />
              </> : null}
            </React.Fragment>
          );
        })}
        {!lastBot ? <TeamBtn /> : null}
        <p className="hp-mail" id="helpEmail">{thai ? HELP_UI.email[0] : tx(HELP_UI.email[1])} · <a href={`mailto:${HELP_EMAIL}?subject=Kring%20help`}>{HELP_EMAIL}</a></p>
      </div>
      <form className="hp-in" onSubmit={(e) => { e.preventDefault(); send(); }}>
        <input id="helpInput" value={text} maxLength={300} onChange={(e) => setText(e.target.value)} enterKeyHint="send"
          placeholder={thai ? HELP_UI.placeholder[0] : tx(HELP_UI.placeholder[1])} aria-label={thai ? HELP_UI.placeholder[0] : tx(HELP_UI.placeholder[1])} />
        <button type="submit" className="hp-send" id="helpSend" aria-label={thai ? HELP_UI.send[0] : tx(HELP_UI.send[1])} disabled={!text.trim()}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h12M12 6l6 6-6 6" /></svg>
        </button>
      </form>
    </div>
  );
}
