/**
 * "Best Reels this week" strip at the top of People (8 Dec 2026, founder). 6 to 8 posters from this week's real Reels (pickBestReels: last
 * 7 days, one per member, likes plus recency), each with the member's face and how long ago it was posted. Tap = the Reels viewer.
 * No counts or totals anywhere. One language at a time.
 */
import { tx } from './tx';
import './bestReels.css';
import { agoLine, realFace, type BestReelSrc } from './visitorFlow';

export function BestReelsStrip<T extends BestReelSrc>(p: { lang: string; items: T[]; onOpen: (i: number) => void }) {
  if (p.items.length < 4) return null;
  const th = p.lang === 'th';
  return (
    <section className="br" id="bestReels" aria-label={th ? 'รีลเด็ดสัปดาห์นี้' : tx('Best Reels this week')}>
      <h2 className="br-h">{th ? 'รีลเด็ดสัปดาห์นี้' : tx('Best Reels this week')}</h2>
      <div className="br-row">
        {p.items.map((f, i) => {
          const ago = agoLine(p.lang, f.at) || '';
          return (
            <button type="button" key={f.id} className="br-c" onClick={() => p.onOpen(i)} aria-label={`${f.name || ''} ${ago}`.trim()}>
              <img className="br-p" src={f.poster} alt="" loading="lazy" draggable={false} />
              <span className="br-by">{realFace(f) ? <img src={realFace(f)} alt="" width={20} height={20} loading="lazy" /> : null}<b>{(f.name || '').split(/\s+/)[0]}</b></span>
              {ago ? <span className="br-t">{ago}</span> : null}
            </button>
          );
        })}
      </div>
    </section>
  );
}
