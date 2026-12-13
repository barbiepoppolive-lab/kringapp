/**
 * Tour slide 2 scene (13 Dec, founder: "visual and animation of slide 2 isn't good"). One scene that follows the three lines:
 *  beat 0 (Kaew: "{name} invited you because {name} loves you"): the inviter's real card, a heart travelling along a dotted line to an empty "You" seat.
 *      Cold visitors: today's race lanes slide in.
 *  beat 1 (Mango: "the top 5 need one new friend, you're worth ฿150"): the race; the inviter's #1 lane shows "👥 needed", then flips to "👥 ✓ you" and ฿150 lights up.
 *  beat 2 (Kaew: "post and heart like on Instagram, top 12 paid, up to ฿1,050 a week"): your own lane slides in at #9 (฿10), and ฿150 x 7 = ฿1,050 counts up.
 * Racers other than the inviter are last week's real winners already approved for the tour (WINNERS, promo_ok). No made-up Rings numbers: bars only.
 * Motion: CSS only, one entrance per beat; prefers-reduced-motion shows the end state. Colours: black, blue, pink.
 */
import { useEffect, useState } from 'react';
import { WINNERS } from './tourScript';
import './slide2.css';

const W = [100, 74, 58, 47, 40];
/** the new-friend mark (13 Dec, founder): left person = the friend joined (face check passed), right person = they finished today's Daily set / earned the Rings. Full = a top-5 seat. */
export const FriendIc = ({ s }: { s: 0 | 1 | 2 }) => {
  const on = '#9fd9ff', off = 'rgba(255,255,255,.28)';
  const a = s >= 1 ? on : off, b = s >= 2 ? on : off;
  return <svg className={`s2-fi s${s}`} viewBox="0 0 26 18" aria-hidden="true"><circle cx="8" cy="5" r="3.6" fill={a} /><path d="M1.5 17c0-4 2.9-6.5 6.5-6.5s6.5 2.5 6.5 6.5z" fill={a} /><circle cx="18" cy="5" r="3.6" fill={b} /><path d="M11.5 17c0-4 2.9-6.5 6.5-6.5s6.5 2.5 6.5 6.5z" fill={b} /></svg>;
};
/** Kring Rings: two interlocked rings, blue and pink */
export const RingsIc = () => <svg className="s2-ri" viewBox="0 0 34 22" aria-hidden="true"><circle cx="11" cy="11" r="8" fill="none" stroke="#5B6CFF" strokeWidth="3" /><circle cx="23" cy="11" r="8" fill="none" stroke="#FF4FA3" strokeWidth="3" /></svg>;
const PZ = ['฿150', '฿80', '฿50', '฿30', '฿20'];
export interface Slide2Props { lang: string; bi: number; name: string; photo: string | null; asset: (p: string) => string; reduced: boolean; h: number; top: number; w: number }

function useCount(to: number, on: boolean, reduced: boolean): number {
  const [v, setV] = useState(reduced ? to : 0);
  useEffect(() => {
    if (!on) { setV(reduced ? to : 0); return undefined; }
    if (reduced) { setV(to); return undefined; }
    let raf = 0; const t0 = performance.now();
    const f = (t: number) => { const k = Math.min(1, (t - t0) / 1100); setV(Math.round(to * (1 - Math.pow(1 - k, 3)))); if (k < 1) raf = requestAnimationFrame(f); };
    raf = requestAnimationFrame(f);
    return () => cancelAnimationFrame(raf);
  }, [to, on, reduced]);
  return v;
}

export function Slide2Scene(p: Slide2Props) {
  const th = p.lang === 'th';
  const invited = !!p.name;
  const T = th
    ? { you: 'คุณ', race: 'การแข่งขันวันนี้', week: 'ต่อสัปดาห์', seat: 'ที่นั่งของคุณ', top5: 'ท็อป 5 · เพื่อนใหม่ 1 คนวันนี้', invited: 'ชวนคุณมา' }
    : { you: 'You', race: 'Today’s race', week: 'a week', seat: 'Your seat', top5: 'Top 5 · 1 new friend today', invited: 'invited you' };
  const total = useCount(1050, p.bi >= 2, p.reduced);
  const all = WINNERS.map((w) => ({ name: th ? w.th : w.en, photo: w.photo ? p.asset(w.photo) : null }));
  const others = invited ? all.filter((r) => r.name.toLowerCase() !== p.name.toLowerCase()) : all;
  const racers = (invited ? [{ name: p.name, photo: p.photo }] : []).concat(others).slice(0, 5);
  const showInvite = invited && p.bi === 0;
  return (
    <div className={`s2${p.reduced ? ' still' : ''}${p.h < 300 ? ' sm' : ''}`} id="tourS2" data-bi={p.bi} style={{ height: p.h, top: p.top, width: p.w }} lang={p.lang}>
      {showInvite ? (
        <div className="s2-inv" key="inv">
          <div className="s2-card">{p.photo ? <img src={p.photo} alt="" draggable={false} /> : <i>{p.name.slice(0, 1)}</i>}<b>{p.name}</b><small>{T.invited}</small></div>
          <div className="s2-path" aria-hidden="true"><i className="s2-dots" /><span className="s2-heart">♥</span></div>
          <div className="s2-card you"><i>?</i><b>{T.you}</b></div>
        </div>
      ) : (
        <div className="s2-race" key="race">
          <p className="s2-h"><RingsIc />{T.race}</p>
          {racers.slice(0, p.bi >= 2 ? 3 : 5).map((r, i) => (
            <div className={`s2-ln${i === 0 && invited ? ' inv' : ''}${i < 3 ? ' top' : ''}`} key={i} style={{ ['--d' as string]: `${i * 90}ms` }}>
              <b className="s2-n">{i + 1}</b>
              <div className="s2-tr"><i className="s2-bar" style={{ width: `${W[i]}%` }} />
                <span className="s2-lab">{r.photo ? <img src={r.photo} alt="" draggable={false} /> : <em>{r.name.slice(0, 1)}</em>}<span>{r.name}</span>
                  {/* the new-friend mark: lit = brought a new friend today, faded = not yet (the inviter's lights up when you join) */}
                  <FriendIc s={(i === 0 && invited ? (p.bi >= 2 ? 2 : p.bi >= 1 ? 1 : 0) : i === 1 ? 2 : i === 2 ? 1 : 0) as 0 | 1 | 2} />
                </span>
              </div>
              <b className={`s2-pz${i === 0 && p.bi >= 1 ? ' hot' : ''}`}>{PZ[i]}</b>
            </div>
          ))}
          {p.bi < 2 ? <p className="s2-cut">{T.top5}</p> : <p className="s2-gap" aria-hidden="true">⋮</p>}
          {p.bi >= 2 ? (
            <div className="s2-ln me" key="me">
              <b className="s2-n">9</b>
              <div className="s2-tr"><i className="s2-bar" style={{ width: '22%' }} /><span className="s2-lab"><em className="you">{T.you.slice(0, 1)}</em><span>{T.seat}</span></span></div>
              <b className="s2-pz">฿10</b>
            </div>
          ) : null}
          {p.bi >= 2 ? <p className="s2-tot" id="tourS2Total"><small>฿150 × 7 =</small> ฿{total.toLocaleString('en-US')} <small>{T.week}</small></p> : null}
        </div>
      )}
    </div>
  );
}
