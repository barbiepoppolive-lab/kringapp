/**
 * This or That wall (founder 13 Dec rule, enforced 15 Dec): tapping a choice asks the reason for THAT side (the Why? chips under it);
 * after the vote the member sees a wall of reasons for THEIR OWN side only (never the other side's remarks), members' photos blurred
 * (only my own photo stays clear), plus that side's one parrot line: Kaew (eager, Thai ends ค่ะ/คะ) backs one side and Mango (sarcastic,
 * ends ครับ) backs the other, so each side gets exactly one funny line. The server may send its own parrot lines for the day (`parrots`
 * on kr8_task_reasons_today); until it does, the lines below are used, picked by the day so every member sees the same pair.
 * Nothing before the vote, nothing for a 'c'/no pick. One language at a time. Same data as the reason chips under it (no new call).
 */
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

export function TotSides(p: { th: boolean; day: string; lab: (k: K) => string; imgs: Record<K, string>; reasons: VoteReason[] | null | undefined;
  mine: K | null; parrots?: ParrotLines | null; you: string;
  /** the same Agree (▲) as the reason rows: one tap, the server refuses a second or my own */
  onUp?: (id: string) => void; upBusy?: boolean; agree?: string }) {
  // my own side only: no vote (or a 'c' pick) -> no wall at all
  if (p.mine !== 'a' && p.mine !== 'b') return null;
  const k: K = p.mine;
  const par = parrotLines(p.day, p.lab, p.parrots);
  const rs = sideReasons(p.reasons, k);
  const bird = (['kaew', 'mango'] as const).find((w) => par[w].pick === k)!;
  return (
    <div className="tos" id="totSides" lang={p.th ? 'th' : 'en'} data-side={k}>
      <div className="tos-col mine" data-side={k}>
        <div className="tos-h"><span className="tos-th" style={{ backgroundImage: `url('${p.imgs[k]}')` }} aria-hidden="true" /><b>{p.lab(k)}</b></div>
        {rs.map((r) => (
          <div className="tos-r" key={r.id} data-reason={r.id}>
            <span className={`tos-av${r.photo ? '' : ' ph'}${r.mine ? '' : ' blur'}`} data-blur={r.mine ? '0' : '1'}
              style={r.photo ? { backgroundImage: `url('${r.photo}')` } : undefined} aria-hidden="true">
              {r.photo ? null : <svg viewBox="0 0 24 24"><circle cx="12" cy="9" r="4" /><path d="M4.5 21c.6-4.2 3.6-6.5 7.5-6.5s6.9 2.3 7.5 6.5z" /></svg>}
            </span>
            <span className="tos-tx">
              <span className="tos-nm"><small>{r.mine ? p.you : (r.name || '')}</small>
                {r.mine || !p.onUp ? (r.ups > 0 ? <em className="tos-ups">▲ {r.ups}</em> : null) : (
                  <button type="button" className={`tos-up${r.upvoted ? ' on' : ''}`} aria-label={`${p.agree || 'Agree'} · ${r.ups}`} aria-pressed={r.upvoted}
                    disabled={r.upvoted || p.upBusy} onClick={() => p.onUp?.(r.id)}>▲ {r.ups}</button>
                )}
              </span>
              <q>{p.th ? r.th : r.en}</q>
            </span>
          </div>
        ))}
        <div className={`tos-r tos-bird ${bird}`} data-parrot={bird}>
          <img className="tos-av" src={`${base}media/parrots/twins/${bird}.webp`} alt="" draggable={false} />
          <span className="tos-tx"><small>{p.th ? NAME[bird].th : NAME[bird].en}</small><q>{p.th ? par[bird].th : par[bird].en}</q></span>
        </div>
      </div>
    </div>
  );
}
