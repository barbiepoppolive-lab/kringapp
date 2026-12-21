/**
 * 15 Dec v2 (founder: "comments should show in front of their chosen option, along with the same background"): the wall is no
 * longer a dark card under the pair. It is a layer pasted ON the chosen option's own photo (TotHero grows that side and folds
 * the other into a slim strip): small notes straight over the picture, each with the member's blurred photo, first name, words
 * and agree count; my own note keeps my clear photo. The side's parrot note uses the real app art (Kaew: fully green, no neck
 * ring; Mango: red neck ring), cropped from public/media/parrots/big — never an emoji. The Why? prompt sits at the foot of the
 * same picture until I have given a reason (then a line-icon pencil on my note opens it again).
 *
 * This or That wall (founder 13 Dec rule, enforced 15 Dec): tapping a choice asks the reason for THAT side (the Why? chips under it);
 * after the vote the member sees a wall of reasons for THEIR OWN side only (never the other side's remarks), members' photos blurred
 * (only my own photo stays clear), plus that side's one parrot line: Kaew (eager, Thai ends ค่ะ/คะ) backs one side and Mango (sarcastic,
 * ends ครับ) backs the other, so each side gets exactly one funny line. The server may send its own parrot lines for the day (`parrots`
 * on kr8_task_reasons_today); until it does, the lines below are used, picked by the day so every member sees the same pair.
 * Nothing before the vote, nothing for a 'c'/no pick. One language at a time. Same data as the reason chips under it (no new call).
 */
import { tx } from './tx';
import { useEffect, useState, type ReactNode } from 'react';
import type { VoteReason } from './v5Tasks';
import './totSides.css';

type K = 'a' | 'b';
export type ParrotLine = { pick: K; th: string; en: string };
export type ParrotLines = { kaew?: ParrotLine | null; mango?: ParrotLine | null };

const KAEW: [string, string][] = [
  ['ทีม{x}ค่ะ! แค่นึกภาพก็ใจฟูแล้วค่ะ', 'Team {x}! Just picturing it makes me happy!'],
  ['{x}เลยค่ะ! ใครไปด้วยกันบ้างคะ', '{x}, for sure! Who’s coming with me?'],
  ['ต้อง{x}สิคะ! เลือกปุ๊บตื่นเต้นปั๊บเลยค่ะ', 'It has to be {x}! I got excited the second I picked it!'],
];
const MANGO: [string, string][] = [
  ['{x}ครับ อีกฝั่งเอาไว้ให้คนชอบต่อคิวยาวๆ ครับ', '{x}. The other side is for people who love long queues.'],
  ['เลือก{x}ครับ เพราะผมมีรสนิยม ไม่ได้อวดนะครับ', 'I picked {x} because I have taste. Not bragging.'],
  ['{x}สิครับ คิดนานกว่านี้ก็เสียเวลาชีวิตครับ', '{x}, obviously. Thinking any longer is a waste of life.'],
];
const hash = (s: string) => { let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h; };

/** the day's two parrot lines: server lines win; otherwise Kaew backs one side and Mango the other (chosen by the day) */
export function parrotLines(day: string, lab: (k: K) => string, server?: ParrotLines | null): { kaew: ParrotLine; mango: ParrotLine } {
  const h = hash(day || 'today');
  const kSide: K = h % 2 ? 'a' : 'b';
  const mSide: K = kSide === 'a' ? 'b' : 'a';
  const fill = (t: string, k: K) => t.replace('{x}', lab(k));
  const kt = KAEW[h % KAEW.length], mt = MANGO[(h >>> 3) % MANGO.length];
  const ok = (p?: ParrotLine | null) => !!p && (p.pick === 'a' || p.pick === 'b') && !!p.th && !!p.en;
  return {
    kaew: ok(server?.kaew) ? server!.kaew! : { pick: kSide, th: fill(kt[0], kSide), en: fill(kt[1], kSide) },
    mango: ok(server?.mango) ? server!.mango! : { pick: mSide, th: fill(mt[0], mSide), en: fill(mt[1], mSide) },
  };
}

/** up to `n` member reasons for one side, most agreed first (ties: newest server order kept) */
export function sideReasons(all: VoteReason[] | null | undefined, k: K, n = 5): VoteReason[] {
  return (all || []).filter((r) => r.pick === k && !!(r.th || r.en)).map((r, i) => ({ r, i }))
    .sort((x, y) => (y.r.ups || 0) - (x.r.ups || 0) || x.i - y.i).slice(0, n).map((x) => x.r);
}

const base = (import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL || '/app/';
const NAME = { kaew: { th: 'แก้ว', en: 'Kaew' }, mango: { th: 'มะม่วง', en: 'Mango' } };
/** the real app parrots (head crops of the tour art in public/media/parrots/big: k_talk / m_neutral) */
export const PARROT_ART = { kaew: 'media/parrots/wall/kaew.webp', mango: 'media/parrots/wall/mango.webp' } as const;

/** the app's line-icon pencil (no emoji) */
export function PenIcon() {
  return <svg className="tos-pen" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16z" /><path d="M13.5 6.5l4 4" /></svg>;
}

export function TotSides(p: { th: boolean; day: string; lab: (k: K) => string; imgs: Record<K, string>; reasons: VoteReason[] | null | undefined;
  mine: K | null; parrots?: ParrotLines | null; you: string;
  /** the same Agree (▲) as the reason rows: one tap, the server refuses a second or my own */
  onUp?: (id: string) => void; upBusy?: boolean; agree?: string;
  /** the Why? prompt (chips + own words) for MY side, shown at the foot of the picture until I have a reason (or tap the pencil) */
  prompt?: ReactNode; editLabel?: string;
  /** outside the pair hero (the sheet card): draw the chosen photo behind the notes here */
  bg?: boolean }) {
  const [edit, setEdit] = useState(false);
  // a new or changed reason of mine closes the prompt again
  const ownNow = (p.reasons || []).find((r) => r.mine);
  const ownSig = ownNow ? `${ownNow.id}|${ownNow.en}|${ownNow.th}` : '';
  useEffect(() => { setEdit(false); }, [ownSig]);
  // my own side only: no vote (or a 'c' pick) -> no wall at all
  if (p.mine !== 'a' && p.mine !== 'b') return null;
  const k: K = p.mine;
  const par = parrotLines(p.day, p.lab, p.parrots);
  let rs = sideReasons(p.reasons, k);
  // my own note always stays on the wall, even when five others are ahead of it
  const own = (p.reasons || []).find((r) => r.mine && r.pick === k && !!(r.th || r.en));
  if (own && !rs.some((r) => r.id === own.id)) rs = [...rs.slice(0, 4), own];
  const bird = (['kaew', 'mango'] as const).find((w) => par[w].pick === k)!;
  const birdNote = (
    <div className={`tos-n tos-bird ${bird}`} data-parrot={bird} key="bird">
      <img className="tos-av" src={`${base}${PARROT_ART[bird]}`} alt="" draggable={false} />
      <span className="tos-tx"><span className="tos-nm"><small>{p.th ? NAME[bird].th : tx(NAME[bird].en)}</small></span><q>{p.th ? par[bird].th : tx(par[bird].en)}</q></span>
    </div>
  );
  const notes = rs.map((r) => (
    <div className={`tos-n${r.mine ? ' me' : ''}`} key={r.id} data-reason={r.id}>
      <span className={`tos-av${r.photo ? '' : ' ph'}${r.mine ? '' : ' blur'}`} data-blur={r.mine ? '0' : '1'}
        style={r.photo ? { backgroundImage: `url('${r.photo}')` } : undefined} aria-hidden="true">
        {r.photo ? null : <svg viewBox="0 0 24 24"><circle cx="12" cy="9" r="4" /><path d="M4.5 21c.6-4.2 3.6-6.5 7.5-6.5s6.9 2.3 7.5 6.5z" /></svg>}
      </span>
      <span className="tos-tx">
        <span className="tos-nm"><small>{r.mine ? p.you : (r.name || '')}</small>
          {r.mine && p.prompt ? (
            <button type="button" className="tos-ed" aria-label={p.editLabel || tx("Edit")} aria-expanded={edit} onClick={() => setEdit((e) => !e)}><PenIcon /></button>
          ) : null}
          {r.mine || !p.onUp ? (r.ups > 0 ? <em className="tos-ups">▲ {r.ups}</em> : null) : (
            <button type="button" className={`tos-up${r.upvoted ? ' on' : ''}`} aria-label={`${p.agree || tx("Agree")} · ${r.ups}`} aria-pressed={r.upvoted}
              disabled={r.upvoted || p.upBusy} onClick={() => p.onUp?.(r.id)}>▲ {r.ups}</button>
          )}
        </span>
        <q>{p.th ? r.th : tx(r.en)}</q>
      </span>
    </div>
  ));
  // the parrot is one of the notes: second on the wall (first when the wall is empty), so it is seen without scrolling
  const all = [...notes.slice(0, 1), birdNote, ...notes.slice(1)];
  const ask = p.prompt && (!own || edit) ? p.prompt : null;
  return (
    <div className={`tos${p.bg ? ' pic' : ''}`} id="totSides" lang={p.th ? 'th' : 'en'} data-side={k}
      style={p.bg ? { backgroundImage: `url('${p.imgs[k]}')` } : undefined}>
      <div className="tos-wall">{all}</div>
      {ask ? <div className="tos-ask">{ask}</div> : null}
    </div>
  );
}
