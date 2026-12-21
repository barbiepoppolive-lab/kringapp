/**
 * 21 Dec 2026 (founder lock, decisions #309 + beautified look). "Today" opens on ONE screen that shows all four daily items at once:
 *   On today (first real pick) · Mask today? (live PM2.5) · Slang of the day · Wish of the day (Love / Money / Work).
 * No stories, no swiping. Tapping On today / Slang / Wish opens the usual Today list at that card; the Mask tile is the answer itself.
 * One language at a time. Slang and wish content lives here (no database) until the wording is checked by a Thai speaker.
 */
import { useEffect, useState, type KeyboardEvent } from 'react';
import { airBand, fetchAir, type Air } from './dealsLocals';
import { photoSrc, type TodayPick } from './planTodayLogic';
import './todayBoard.css';

const base = () => (import.meta.env.BASE_URL || '/app/');
const big = (f: string) => `${base()}media/parrots/big/${f}.webp`;
const twin = (k: 'kaew' | 'mango') => `${base()}media/parrots/twins/${k}.webp`;
const G = (a: number, b: number, s: number) => `linear-gradient(180deg, rgba(8,7,14,${a}) ${s}%, rgba(8,7,14,${b}) 100%)`;
export const TB_BG = () => `${base()}media/trip/bkk-night.webp`;
const MASK_PHOTO = () => `${base()}media/board/skyline.webp`;
const SLANG_PHOTO = '/assets/hoods/thonglor.webp';
const WISH_PHOTO = '/assets/hoods/siam.webp';

// ───────────── content ─────────────
/** English mode: Thai street slang for visitors (word, how to say it, meaning, Mango's line). */
export interface SlangEn { w: string; say: string; mean: string; tip: string }
export const SLANG_EN: SlangEn[] = [
  { w: 'จัดไป', say: 'jat pai', mean: '“Let’s do it.”', tip: 'Say it when she suggests one more drink.' },
  { w: 'ชิล ๆ', say: 'chill chill', mean: '“No stress.”', tip: 'The honest answer to “what’s the plan?” in this city.' },
  { w: 'ปัง', say: 'pang', mean: '“A total hit.”', tip: 'Say it about her outfit. Not about yours.' },
  { w: 'ฟิน', say: 'fin', mean: '“Pure bliss.”', tip: 'A foot massage after 20,000 steps. That feeling.' },
  { w: 'สู้ ๆ', say: 'su su', mean: '“You’ve got this.”', tip: 'Shout it at anyone facing Bangkok traffic.' },
  { w: 'แซ่บ', say: 'saep', mean: '“Spicy. Or hot.”', tip: 'Works for som tam. Works for people.' },
  { w: 'เริ่ด', say: 'roet', mean: '“Fabulous.”', tip: 'Saved for rooftops and good hair days.' },
];
/** Thai mode: English slang for Thais (word, Thai meaning). DRAFT wording: a Thai speaker checks it before this goes live. */
export interface SlangTh { w: string; mean: string }
export const SLANG_TH: SlangTh[] = [
  { w: 'no cap', mean: 'พูดจริง ไม่ได้โม้' },
  { w: 'low-key', mean: 'แบบเงียบ ๆ' },
  { w: 'ghosted', mean: 'หายเงียบไปเลย' },
  { w: 'slay', mean: 'ปังมาก' },
  { w: 'bet', mean: 'ได้เลย ตกลง' },
  { w: 'vibe check', mean: 'เช็กฟีลกันหน่อย' },
  { w: 'my bad', mean: 'ขอโทษ ฉันผิดเอง' },
];
/** Same word for everyone on the same Bangkok day; 21 Dec 2026 is the first entry. */
export function slangIndex(day: string, n: number): number {
  const d = Math.round((Date.parse(`${day}T00:00:00Z`) - Date.parse('2026-12-21T00:00:00Z')) / 86_400_000);
  return Number.isFinite(d) && n > 0 ? ((d % n) + n) % n : 0;
}

export type WishKind = 'love' | 'money' | 'work';
export const WISH_KINDS: WishKind[] = ['love', 'money', 'work'];
type Lt = { en: string; th: string };
export interface Wish { place: Lt; meta: Lt; tip: Lt; by: 'kaew' | 'mango'; dest: string }
/** Sources (checked 21 Dec 2026): Time Out Bangkok shrine pages, The Nation, Airports of Thailand "10 Great Bangkok Shrines", TAGTHAi Ratchaprasong guide. */
export const WISH: Record<WishKind, Wish> = {
  love: { place: { en: 'Trimurti shrine, centralwOrld', th: 'ศาลพระตรีมูรติ เซ็นทรัลเวิลด์' }, meta: { en: 'Thu 9:30 pm · nine red roses', th: 'พฤหัสฯ 3 ทุ่มครึ่ง · กุหลาบแดง 9 ดอก' },
    tip: { en: 'Wear red. Have one person in mind, not a shortlist.', th: 'ใส่สีแดงไป แล้วนึกถึงคนเดียวพอนะคะ ไม่ใช่ทั้งลิสต์' }, by: 'kaew', dest: 'Trimurti Shrine, CentralWorld, Bangkok' },
  money: { place: { en: 'Lakshmi shrine, Gaysorn 4th floor', th: 'ศาลพระแม่ลักษมี เกษร ชั้น 4' }, meta: { en: 'Daytime · pink lotus flowers', th: 'ช่วงกลางวัน · ดอกบัวสีชมพู' },
    tip: { en: 'Wear pink. No meat or eggs in the offering.', th: 'ใส่สีชมพูไปครับ ของไหว้ห้ามมีเนื้อสัตว์กับไข่' }, by: 'mango', dest: 'Lakshmi Shrine, Gaysorn Village, Bangkok' },
  work: { place: { en: 'Ganesha shrine, centralwOrld', th: 'ศาลพระพิฆเนศ เซ็นทรัลเวิลด์' }, meta: { en: 'Any day · marigolds and fruit', th: 'ไปได้ทุกวัน · ดาวเรืองกับผลไม้' },
    tip: { en: 'He stands right beside the love shrine. Two wishes, one stop.', th: 'อยู่ติดกับศาลขอความรักเลยค่ะ ขอสองเรื่องได้ในที่เดียว' }, by: 'kaew', dest: 'Ganesha Shrine, CentralWorld, Bangkok' },
};
const KIND_LABEL: Record<WishKind, Lt> = { love: { en: 'Love', th: 'ความรัก' }, money: { en: 'Money', th: 'การเงิน' }, work: { en: 'Work', th: 'การงาน' } };
export const wishMaps = (k: WishKind) => `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(WISH[k].dest)}`;

/** "No mask needed" / "Mask if you are sensitive" / "Wear a mask today" from the Thai PM2.5 bands. */
export function maskLine(th: boolean, pm: number): string {
  const b = airBand(pm);
  if (b === 'good') return th ? 'ไม่ต้องใส่แมสก์' : 'No mask needed';
  if (b === 'moderate') return th ? 'แพ้ฝุ่นง่าย พกแมสก์ไว้' : 'Sensitive? Mask up';
  return th ? 'วันนี้ใส่แมสก์ด้วยนะ' : 'Wear a mask today';
}

/** The live PM2.5 reading the Treasure tab already uses (Open-Meteo, cached on the phone). null until it arrives or if it is refused. */
export function useAir(): Air | null {
  const [air, setAir] = useState<Air | null>(null);
  useEffect(() => { const ac = new AbortController(); void fetchAir(ac.signal).then((a) => { if (!ac.signal.aborted) setAir(a); }); return () => ac.abort(); }, []);
  return air;
}

const tap = (fn: () => void) => ({ role: 'button' as const, tabIndex: 0, onClick: fn, onKeyDown: (e: KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fn(); } } });
const wordSize = (w: string) => (w.length <= 5 ? 'min(62px, 15.6vw, 9vh)' : w.length <= 8 ? 'min(40px, 10.4vw, 6vh)' : 'min(31px, 8vw, 4.8vh)');

function Kinds(p: { th: boolean; kind: WishKind; onKind: (k: WishKind) => void; cls: string }) {
  return (
    <span className={p.cls} role="radiogroup" aria-label={p.th ? 'ขอพรเรื่อง' : 'Wish for'}>
      {WISH_KINDS.map((k) => (
        <button type="button" role="radio" aria-checked={p.kind === k} key={k} data-kind={k} className={p.kind === k ? 'on' : ''}
          onClick={(e) => { e.stopPropagation(); p.onKind(k); }}>{p.th ? KIND_LABEL[k].th : KIND_LABEL[k].en}</button>
      ))}
    </span>
  );
}

// ───────────── the one screen ─────────────
export function TodayBoard(p: { th: boolean; day: string; picks: TodayPick[]; air: Air | null; kind: WishKind; onKind: (k: WishKind) => void; onOpen: (sec: 'pick' | 'slang' | 'wish') => void }) {
  const { th, picks } = p;
  const k0 = picks[0];
  const meta0 = k0 ? [th ? k0.time_th : k0.time_en, th ? k0.venue_th : k0.venue_en, th ? k0.price_th : k0.price_en].filter(Boolean).join(' · ') : '';
  const sEn = SLANG_EN[slangIndex(p.day, SLANG_EN.length)], sTh = SLANG_TH[slangIndex(p.day, SLANG_TH.length)];
  const word = th ? sTh.w : sEn.w;
  const w = WISH[p.kind];
  const pct = p.air ? Math.max(4, Math.min(100, Math.round((p.air.pm / 37.5) * 100))) : 0;
  return (
    <div className="td-scroll tb" id="pplTodayBoard">
      <div className="td-ph tb-t tb-w" id="tbPick" {...tap(() => p.onOpen('pick'))} style={{ backgroundImage: `${G(0.02, 0.92, 36)}, url("${photoSrc(k0?.photo_path)}")`, backgroundPosition: 'center 30%' }}>
        <span className="tb-lb">{th ? 'วันนี้มีอะไร' : 'On today'}</span>
        {picks.length > 1 ? <span className="tb-dots" aria-hidden="true">{picks.map((x, i) => <i key={x.id} className={i === 0 ? 'on' : ''} />)}</span> : null}
        <h3>{k0 ? (th ? k0.title_th : k0.title_en) : ''}</h3>
        <p>{meta0}</p>
      </div>
      <div className="td-ph tb-t tb-mask" id="tbMask" style={{ backgroundImage: `${G(0.1, 0.92, 30)}, url("${MASK_PHOTO()}")`, backgroundPosition: '30% 40%' }}>
        <span className="tb-lb">{th ? 'ต้องใส่แมสก์ไหม' : 'Mask today?'}</span>
        {p.air ? <>
          <div className="tb-pm"><b>{p.air.pm}</b><span>PM2.5</span></div>
          <div className="tb-bar" aria-hidden="true"><i style={{ width: `${pct}%` }} /></div>
          <h3>{maskLine(th, p.air.pm)}</h3>
        </> : <h3>{th ? 'เช็กค่าฝุ่นก่อนออกไป' : 'Check the air before you go'}</h3>}
      </div>
      <div className="td-ph tb-t tb-slang" id="tbSlang" {...tap(() => p.onOpen('slang'))} style={{ backgroundImage: `linear-gradient(180deg, rgba(8,7,14,.18) 0%, rgba(8,7,14,.1) 45%, rgba(8,7,14,.8) 100%), url("${SLANG_PHOTO}")` }}>
        <span className="tb-lb">{th ? 'ศัพท์วันนี้' : 'Slang of the day'}</span>
        <img className="tb-bird" src={big('m_roll')} alt="" />
        <div className="tb-word" lang={th ? 'en' : 'th'} style={{ fontSize: wordSize(word) }}>{word}</div>
        {th ? <p className="big">{sTh.mean}</p> : <><h3>{sEn.say}</h3><p className="big">{sEn.mean}</p></>}
      </div>
      <div className="td-ph tb-t tb-w tb-wish" id="tbWish" {...tap(() => p.onOpen('wish'))} style={{ backgroundImage: `${G(0.02, 0.92, 34)}, url("${WISH_PHOTO}")`, backgroundPosition: 'center 80%' }}>
        <span className="tb-lb">{th ? 'ขอพรวันนี้' : 'Wish of the day'}</span>
        <Kinds th={th} kind={p.kind} onKind={p.onKind} cls="tb-lb tb-kinds" />
        <img className="tb-bird" src={big('k_hope')} alt="" />
        <h3>{th ? w.place.th : w.place.en}</h3>
        <p>{th ? w.meta.th : w.meta.en}</p>
      </div>
    </div>
  );
}

// ───────────── the two new cards inside the Today list ─────────────
export function SlangSection(p: { th: boolean; day: string; slide: number }) {
  const { th } = p;
  const sEn = SLANG_EN[slangIndex(p.day, SLANG_EN.length)], sTh = SLANG_TH[slangIndex(p.day, SLANG_TH.length)];
  const word = th ? sTh.w : sEn.w;
  return (
    <section className="td-pick tb-sec" data-slide={p.slide} data-sec="slang" id="pplTodaySlang">
      <div className="td-ph tall tb-slang" style={{ backgroundImage: `linear-gradient(180deg, rgba(8,7,14,.18) 0%, rgba(8,7,14,.1) 45%, rgba(8,7,14,.85) 100%), url("${SLANG_PHOTO}")` }}>
        <span className="tb-lb">{th ? 'ศัพท์วันนี้' : 'Slang of the day'}</span>
        <img className="tb-bird" src={big('m_roll')} alt="" />
        <div className="tb-word" lang={th ? 'en' : 'th'} style={{ fontSize: wordSize(word) }}>{word}</div>
        {th ? <p className="big">{sTh.mean}</p> : <><h3>{sEn.say}</h3><p className="big">{sEn.mean}</p></>}
      </div>
      {th ? null : <div className="td-tip"><span className="td-av mango" aria-hidden="true" style={{ backgroundImage: `url("${twin('mango')}")` }} /><p><b>Mango</b>{sEn.tip}</p></div>}
    </section>
  );
}

export function WishSection(p: { th: boolean; kind: WishKind; onKind: (k: WishKind) => void; slide: number; onMakePlan: () => void }) {
  const { th } = p; const w = WISH[p.kind];
  const nm = w.by === 'mango' ? (th ? 'มะม่วง' : 'Mango') : (th ? 'แก้ว' : 'Kaew');
  return (
    <section className="td-pick tb-sec" data-slide={p.slide} data-sec="wish" id="pplTodayWish">
      <div className="td-ph tall tb-wish" style={{ backgroundImage: `${G(0.02, 0.92, 34)}, url("${WISH_PHOTO}")`, backgroundPosition: 'center 80%' }}>
        <span className="tb-lb">{th ? 'ขอพรวันนี้' : 'Wish of the day'}</span>
        <Kinds th={th} kind={p.kind} onKind={p.onKind} cls="tb-lb tb-kinds" />
        <img className="tb-bird" src={big('k_hope')} alt="" />
        <h3>{th ? w.place.th : w.place.en}</h3>
        <p>{th ? w.meta.th : w.meta.en}</p>
      </div>
      <div className="td-tip"><span className={`td-av ${w.by}`} aria-hidden="true" style={{ backgroundImage: `url("${twin(w.by)}")` }} /><p><b>{nm}</b>{th ? w.tip.th : w.tip.en}</p></div>
      <div className="td-btns">
        <a className="td-go" href={wishMaps(p.kind)} target="_blank" rel="noopener noreferrer" data-act="go">{th ? 'ไป' : 'Go'}</a>
        <button type="button" className="td-plan" data-act="make" onClick={p.onMakePlan}>{th ? 'ชวนคนไปด้วย' : 'Make it a plan'}</button>
      </div>
    </section>
  );
}
