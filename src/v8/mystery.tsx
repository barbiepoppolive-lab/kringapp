/**
 * 25 Dec 2026 (founder: "I wanted the revamp along with that mystery of face reveal workflow"): the mystery behind This or That.
 * Same rules as before (2/4 Dec): a face and a name show only after 5 messages each, real people first, Kaew and Mango last.
 * What is new is how it feels: hidden portraits instead of grey dots, one clue uncovered per message each, the portrait clears a
 * little every time, and the reveal itself un-pixelates. The phone still only ever holds the server's own 12x16 px picture before 5+5.
 */
import { useEffect, useRef, useState } from 'react';
import { dateLoc, tx as tx8 } from './tx';
import { totReduced } from './tot2';
import { INTEREST, LANG_NAME } from './V5Me';
import { parrotOf } from './parrotTwins/engine';
import type { ParrotWho } from './parrotTwins/lines';
import type { TwinThread } from './v5Live';
import './mystery.css';

const T = {
  en: { guess: 'Guess who picked {0} too', how: 'Every message opens a clue. Faces show at 5 each.', next: 'Next clue: {0}', nextFace: 'Last one: the face', turn: 'Your turn', wait: 'Waiting for your twin',
    area: 'their area', into: 'what they like', speaks: 'what they speak', pick: 'another pick of theirs', once: 'Once picked {0}', since: 'when they joined', here: 'Here since {0}', letter: 'first letter of the name', starts: 'Name starts with {0}', secret: 'Kept secret' },
  th: { guess: 'ทายสิ ใครเลือก “{0}” เหมือนคุณ', how: 'ทุกข้อความเปิดคำใบ้ ครบคนละ 5 เห็นหน้ากัน', next: 'คำใบ้ต่อไป: {0}', nextFace: 'ข้อสุดท้าย: เห็นหน้า', turn: 'ตาคุณแล้ว', wait: 'รอแฝดตอบ',
    area: 'อยู่ย่านไหน', into: 'ชอบอะไร', speaks: 'พูดภาษาอะไร', pick: 'เคยเลือกอะไรไว้', once: 'เคยเลือก “{0}”', since: 'เข้ามาเมื่อไหร่', here: 'อยู่ที่นี่ตั้งแต่ {0}', letter: 'ตัวแรกของชื่อ', starts: 'ชื่อขึ้นต้นด้วย {0}', secret: 'ยังไม่บอก' },
};
export type MysTx = typeof T.en;
export const mysTx = (lang: string): MysTx => (lang === 'th' ? T.th : tx8(T.en));
const fmt = (s: string, a: string) => s.split('{0}').join(a);

/** Kaew and Mango give clues too: true ones, and never a claim to be a real member */
const PARROT_CLUES: Record<'en' | 'th', Record<ParrotWho, [string, string, string, string]>> = {
  en: { kaew: ['Lives high up, great view', 'Likes sunflower seeds', 'Fluent in sarcasm', 'Name starts with K'],
    mango: ['Lives above a noodle shop', 'Likes being loud at 6 am', 'Speaks over everyone', 'Name starts with M'] },
  th: { kaew: ['อยู่ที่สูง วิวดีมาก', 'ชอบเมล็ดทานตะวัน', 'ถนัดประชด', 'ชื่อขึ้นต้นด้วย ก'],
    mango: ['อยู่เหนือร้านก๋วยเตี๋ยว', 'ชอบเสียงดังตอนหกโมงเช้า', 'พูดแทรกเก่งมาก', 'ชื่อขึ้นต้นด้วย ม'] },
};

/** both sides must have sent n messages for step n (the rule never changed: 5 each) */
export const mysLevel = (tw: { mine?: number; theirs?: number }) => Math.min(5, Math.max(0, Math.min(tw.mine || 0, tw.theirs || 0)));

/** m483: four clues. The kind of each is always known ("Next clue: their area"); the value comes only once its step is reached,
 *  so nothing extra ever sits on the phone. Before the migration: the area (always sent) and "Kept secret". */
export type ClueKind = 'area' | 'into' | 'pick' | 'speaks' | 'since' | 'letter';
export type TwinClues = TwinThread & { clues?: { k: ClueKind; v?: unknown }[] | null };
const KINDS: ClueKind[] = ['area', 'into', 'speaks', 'letter'];
export const clueKind = (tw: TwinClues, i: number): ClueKind => tw.clues?.[i]?.k || KINDS[i];
export function clueText(lang: string, tw: TwinClues, i: 0 | 1 | 2 | 3, area: (a: string) => string, L: (s: string) => string): string {
  const t = mysTx(lang);
  const pw = parrotOf(tw.thread_id);
  if (pw) { const s = PARROT_CLUES[lang === 'th' ? 'th' : 'en'][pw][i]; return lang === 'th' ? s : tx8(s); }
  const k = clueKind(tw, i), v = tw.clues?.[i]?.v;
  const list = Array.isArray(v) ? (v as string[]) : [];
  let out = '';
  if (k === 'area') { const a = typeof v === 'string' ? v : tw.area; out = a ? area(a) : ''; }
  else if (k === 'into') out = list.map((x) => (INTEREST[x] ? `${INTEREST[x][0]} ${L(INTEREST[x][1])}` : '')).filter(Boolean).slice(0, 2).join('  ');
  else if (k === 'speaks') out = list.slice(0, 3).map((c) => L(LANG_NAME[c.toUpperCase()] || c)).join(' · ');
  else if (k === 'pick') { const p = (v || null) as { en?: string; th?: string } | null; const c = p ? (lang === 'th' ? p.th || p.en : tx8(p.en || p.th || '')) : ''; out = c ? fmt(t.once, c) : ''; }
  else if (k === 'since') { const d = typeof v === 'string' ? new Date(`${v}-15T00:00:00Z`) : null; if (d && !Number.isNaN(d.getTime())) out = fmt(t.here, d.toLocaleDateString(dateLoc(lang), { month: 'long', year: 'numeric', timeZone: 'UTC' })); }
  else if (typeof v === 'string' && v) out = fmt(t.starts, v);
  return out || t.secret;
}

const LockIc = () => <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="9.5" rx="2.6" /><path d="M8 11V8a4 4 0 018 0v3" /></svg>;

/** a hidden portrait. step 0-4: the same tiny server picture, a little less fog every step (4 = plain mosaic) */
export function MysteryFace(p: { src: string | null | undefined; step?: number; cls?: string; sweep?: boolean }) {
  const s = Math.max(0, Math.min(4, p.step || 0));
  return (
    <span className={`mys-f m${s}${p.src ? '' : ' none'}${p.sweep ? ' sweep' : ''} ${p.cls || ''}`} aria-hidden="true">
      {p.src ? <i style={{ backgroundImage: `url('${p.src}')` }} /> : <svg className="mys-sil" viewBox="0 0 60 80"><circle cx="30" cy="30" r="14" /><path d="M4 82c2-20 12-30 26-30s24 10 26 30z" /></svg>}
    </span>
  );
}

/** before the vote: a fan of hidden faces peeking out from under the photos, the middle one a question mark */
export function MysteryFan(p: { faces: (string | null)[]; line: string; ring?: string; id?: string; lang: string }) {
  const f = [...p.faces.slice(0, 5)];
  while (f.length < 5) f.push(null);
  const order = [f[3], f[1], f[0], f[2], f[4]];
  return (
    <div className="mys-fan" id={p.id} lang={p.lang}>
      <div className="mys-fan-r">
        {order.map((x, i) => <span key={i} className={`c c${i}`}><MysteryFace src={x} sweep={i === 2} />{i === 2 ? <b aria-hidden="true">?</b> : null}</span>)}
      </div>
      <p><LockIc /><span>{p.line}</span>{p.ring ? <em>{p.ring}</em> : null}</p>
    </div>
  );
}

/** in the secret chat: the portrait, whose turn it is, the next clue, five steps, and the clues already won */
export function MysteryPanel(p: { lang: string; tw: TwinClues; area: (a: string) => string; L: (s: string) => string; you: string; them: string; reward: string | null; hint?: string | null }) {
  const t = mysTx(p.lang);
  const mine = Math.min(5, p.tw.mine || 0), theirs = Math.min(5, p.tw.theirs || 0);
  const lv = mysLevel(p.tw);
  const names: Record<ClueKind, string> = { area: t.area, into: t.into, pick: t.pick, speaks: t.speaks, since: t.since, letter: t.letter };
  const next = lv >= 4 ? t.nextFace : fmt(t.next, names[clueKind(p.tw, lv)]);
  const myTurn = mine <= lv && mine < 5;
  const was = useRef(lv);
  const [pop, setPop] = useState(-1);
  useEffect(() => { if (lv > was.current) setPop(lv - 1); was.current = lv; }, [lv]);
  return (
    <div className="mys-p" id="twinProgress" lang={p.lang} data-level={lv}>
      <div className="mys-pt">
        <MysteryFace key={lv} src={p.tw.thumb} step={lv} cls="lg" sweep />
        <div className="mys-pr">
          <b className="mys-next">{next}</b>
          <span className="mys-tr"><span className={`mys-turn${myTurn ? ' me' : ''}`}>{myTurn ? t.turn : t.wait}</span>{p.reward && myTurn ? <em>{p.reward}</em> : null}</span>
          <div className="mys-seg" aria-hidden="true">
            {[0, 1, 2, 3, 4].map((i) => <i key={i} className={i < lv ? 'on' : ''}><u className={i < mine ? 'a' : ''} /><u className={i < theirs ? 'b' : ''} /></i>)}
          </div>
          <small className="mys-n"><span>{p.you} <span className="tw-n">{`${mine}/5`}</span></span><span>{p.them} <span className="tw-n">{`${theirs}/5`}</span></span></small>
        </div>
      </div>
      {p.hint ? <div className="tw-hint">{p.hint}</div> : null}
      <div className="mys-clues">
        {([0, 1, 2, 3] as const).map((i) => (i < lv
          ? <span key={i} className={`mys-c on${pop === i ? ' pop' : ''}`} data-clue={i}>{clueText(p.lang, p.tw, i, p.area, p.L)}</span>
          : <span key={i} className={`mys-c${i === lv ? ' nx' : ''}`} data-clue-locked={i}><LockIc /></span>))}
      </div>
    </div>
  );
}

/** the reveal: the photo starts as big squares and sharpens in steps. Calm motion (or no canvas): the photo is simply there. */
const STEPS = [6, 8, 11, 15, 21, 30, 46, 80];
export function Depix(p: { src: string; ms?: number; onDone?: () => void }) {
  const cv = useRef<HTMLCanvasElement>(null);
  const [done, setDone] = useState(() => totReduced());
  const cb = useRef(p.onDone); cb.current = p.onDone;
  useEffect(() => {
    if (done) { cb.current?.(); return undefined; }
    let off = false, timer = 0;
    const end = () => { if (!off) { setDone(true); } };
    const img = new Image();
    img.onload = () => {
      const c = cv.current; let g: CanvasRenderingContext2D | null = null;
      try { g = c?.getContext('2d') || null; } catch { g = null; }
      if (!c || !g || !img.naturalWidth) { end(); return; }
      const W = c.width, H = c.height;
      const s = Math.max(W / img.naturalWidth, H / img.naturalHeight), sw = W / s, sh = H / s;
      const sx = (img.naturalWidth - sw) / 2, sy = Math.max(0, (img.naturalHeight - sh) * .25);
      const small = document.createElement('canvas');
      const draw = (n: number) => { const m = Math.round((n * H) / W); small.width = n; small.height = m; const q = small.getContext('2d'); if (!q || !g) return;
        q.imageSmoothingEnabled = true; q.drawImage(img, sx, sy, sw, sh, 0, 0, n, m); g.imageSmoothingEnabled = false; g.clearRect(0, 0, W, H); g.drawImage(small, 0, 0, W, H); };
      let i = 0; const each = (p.ms || 2200) / (STEPS.length + 2);
      const tick = () => { if (off) return; if (i >= STEPS.length) { end(); return; } draw(STEPS[i]); timer = window.setTimeout(tick, i === 0 ? each * 3 : each); i++; };
      tick();
    };
    img.onerror = end;
    img.src = p.src;
    return () => { off = true; clearTimeout(timer); };
  }, [p.src, done]);   // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <span className={`mys-dx${done ? ' done' : ''}`}>
      <i style={{ backgroundImage: `url('${p.src}')` }} />
      {done ? null : <canvas ref={cv} width={300} height={380} aria-hidden="true" />}
    </span>
  );
}
