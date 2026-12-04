/**
 * Treasure 3D wallet (prototype, 4 Dec 2026, NOT LIVE). The one focal moment of the tab: the trip essentials as a stack of slightly
 * tilted 3D cards (CSS 3D transforms only, no WebGL). Opening (once per app load, ~1 s): the blue + pink Kring rings swing open like
 * vault doors with one soft gold sparkle, and the cards rise from behind. prefers-reduced-motion: no opening, cards are simply there.
 * Tap a card: it lifts out of the stack and shows its price and a Book button (the exact affiliate link, with the member's sub_id).
 */
import { useEffect, useState, type CSSProperties } from 'react';
import './treasureProto.css';
import type { Lt } from './tripKit';
import { WALLET } from './treasureProto';
import { withSubId } from './affiliateSubId';

let played = false;   // one-time per app load
const reduced = () => { try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; } };

export function TreasureWallet({ th, sub, img, lifted: liftedInit = '' }: { th: boolean; sub: string; img: (p: string) => string; lifted?: string }) {
  const tx = (x: Lt) => (th ? x.th : x.en);
  const L = th ? 'th' : undefined;
  const [intro] = useState(() => !played && !reduced());
  const [introOn, setIntroOn] = useState(intro);
  const [sel, setSel] = useState(liftedInit);
  const [go, setGo] = useState(false);   // the opening waits until the app's boot splash (#kr-boot) has gone, so it is actually seen
  useEffect(() => {
    played = true; if (!intro) return;
    let t: ReturnType<typeof setTimeout> | undefined; let n = 0;
    const tick = () => { if (!document.getElementById('kr-boot') || n++ > 50) { setGo(true); t = setTimeout(() => setIntroOn(false), 1800); } else t = setTimeout(tick, 80); };
    tick(); return () => { if (t) clearTimeout(t); };
  }, [intro]);

  const li = WALLET.findIndex((c) => c.id === sel);
  const others = WALLET.filter((c) => c.id !== sel);
  const place = (i: number, id: string): CSSProperties => {
    if (li < 0) return { transform: `translate3d(0, ${6 + i * 54}px, 0) rotateX(8deg) scale(${(0.905 + i * 0.03).toFixed(3)})`, zIndex: 10 + i };
    if (id === sel) return { transform: 'translate3d(0, 4px, 0) rotateX(0deg) scale(1)', zIndex: 30 };
    const k = others.findIndex((c) => c.id === id);
    return { transform: `translate3d(0, ${334 + k * 42}px, 0) rotateX(22deg) scale(${(0.9 + k * 0.03).toFixed(2)})`, zIndex: 10 + k };
  };
  const cur = li >= 0 ? WALLET[li] : null;

  return (
    <section className={`tvx${li >= 0 ? ' up' : ''}${introOn ? (go ? ' intro' : ' armed') : ''}`} aria-label={th ? 'ของจำเป็นสำหรับทริป' : 'Trip essentials'}>
      <div className="tvx-stage">
        {WALLET.map((c, i) => (
          <div key={c.id} className={`tvx-card${c.id === sel ? ' on' : ''}`} style={place(i, c.id)}>
            <div className="tvx-ci" style={{ animationDelay: `${560 + i * 100}ms` }}>
              <span className="tvx-ph" style={{ backgroundImage: `url('${img(c.photo)}')`, backgroundPosition: c.pos || 'center' }} aria-hidden="true" />
              <button type="button" className="tvx-hit" aria-expanded={c.id === sel} aria-label={`${tx(c.title)} · ${tx(c.price)}`}
                onClick={() => setSel(c.id === sel ? '' : c.id)} />
              <span className="tvx-top" lang={L}>
                <b>{tx(c.title)}</b>
                <em>{tx(c.price)}</em>
              </span>
            </div>
          </div>
        ))}
        {cur ? (
          <div className="tvx-info" key={cur.id} lang={L}>
            <p className="tvx-price"><b>{tx(cur.price)}</b><span>{tx(cur.priceNote)}</span></p>
            <p className="tvx-line">{tx(cur.line)}</p>
            <a className="tvx-book" href={withSubId(cur.book.url, sub)} target="_blank" rel="noopener noreferrer sponsored">{tx(cur.book.label)}</a>
            {cur.alt ? <a className="tvx-alt" href={withSubId(cur.alt.url, sub)} target="_blank" rel="noopener noreferrer sponsored">{tx(cur.alt.label)}</a> : null}
          </div>
        ) : null}
        {introOn ? (
          <div className="tvx-lock" aria-hidden="true">
            <span className="tvx-glow" />
            <svg className="tvx-ring b" viewBox="0 0 120 120"><circle cx="60" cy="60" r="44" /></svg>
            <svg className="tvx-ring p" viewBox="0 0 120 120"><circle cx="60" cy="60" r="44" /></svg>
            <svg className="tvx-spark" viewBox="0 0 24 24"><path d="M12 1c.6 5.6 2.4 7.4 8 8-5.6.6-7.4 2.4-8 8-.6-5.6-2.4-7.4-8-8 5.6-.6 7.4-2.4 8-8Z" /></svg>
          </div>
        ) : null}
      </div>
    </section>
  );
}
