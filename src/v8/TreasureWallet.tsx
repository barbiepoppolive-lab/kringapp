/**
 * Treasure 3D wallet (5 Dec 2026). The one focal moment of the tab: four bookable cards as a stack of slightly tilted 3D cards
 * (CSS 3D transforms only, no WebGL, so it stays light on cheap Androids). Opening (once per app load, ~1 s): the blue + pink Kring
 * rings swing open like vault doors with one soft gold sparkle, and the cards rise from behind. prefers-reduced-motion: no opening.
 * Tap a card: it lifts out of the stack and shows the exact price, what it buys, true badges, what's included, "checked 5 Dec" and a
 * Book button (the exact partner link with the member's sub_id). The price on every card is the real one from treasureData.ts.
 */
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import './treasure3d.css';
import type { Lt } from './tripKit';
import { CHECKED, PRODUCTS, priceTxt, type Product } from './treasureData';
import { withSubId } from './affiliateSubId';

let played = false;   // one-time per app load
const reduced = () => { try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; } };
const STEP = 46;      // px between stacked cards
const CARD_H = 196;
const INFO_TOP = 212; // the lifted card's details start here; the other cards restack under them

export function TreasureWallet({ th, sub, img, ids, head, lifted: liftedInit = '' }: { th: boolean; sub: string; img: (p: string) => string; ids: string[]; head: Lt; lifted?: string }) {
  const tx = (x: Lt) => (th ? x.th : x.en);
  const L = th ? 'th' : undefined;
  const cards: Product[] = ids.map((id) => PRODUCTS[id]).filter((p): p is Product => !!p && !p.hidden);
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
  useEffect(() => { setSel(''); }, [ids.join(',')]);   // switching sets restacks
  const infoRef = useRef<HTMLDivElement | null>(null);
  const [infoH, setInfoH] = useState(190);
  useLayoutEffect(() => { const h = infoRef.current?.offsetHeight; if (h && Math.abs(h - infoH) > 2) setInfoH(h); }, [sel, th, infoH]);
  const INFO_END = INFO_TOP + infoH + 22;

  const li = cards.findIndex((c) => c.id === sel);
  const others = cards.filter((c) => c.id !== sel);
  const n = cards.length;
  const place = (i: number, id: string): CSSProperties => {
    if (li < 0) return { transform: `translate3d(0, ${6 + i * STEP}px, 0) rotateX(8deg) scale(${(0.97 - (n - 1 - i) * 0.03).toFixed(3)})`, zIndex: 10 + i };
    if (id === sel) return { transform: 'translate3d(0, 4px, 0) rotateX(0deg) scale(1)', zIndex: 30 };
    const k = others.findIndex((c) => c.id === id);
    return { transform: `translate3d(0, ${INFO_END + k * 38}px, 0) rotateX(22deg) scale(${(0.9 + k * 0.03).toFixed(2)})`, zIndex: 10 + k };
  };
  const cur = li >= 0 ? cards[li] : null;
  const restH = 6 + (n - 1) * STEP + CARD_H + 8;
  const upH = INFO_END + (n - 2) * 38 + 70;

  return (
    <section className={`tvx${li >= 0 ? ' up' : ''}${introOn ? (go ? ' intro' : ' armed') : ''}`} aria-label={tx(head)}>
      <h3 className="tvx-head" lang={L}>{tx(head)}</h3>
      <div className="tvx-stage" style={{ height: li >= 0 ? upH : restH }}>
        {cards.map((c, i) => (
          <div key={c.id} className={`tvx-card${c.id === sel ? ' on' : ''}`} style={place(i, c.id)}>
            <div className="tvx-ci" style={{ animationDelay: `${560 + i * 90}ms` }}>
              <span className="tvx-ph" style={{ backgroundImage: `url('${img(c.photo)}')`, backgroundPosition: c.pos || 'center' }} aria-hidden="true" />
              <button type="button" className="tvx-hit" aria-expanded={c.id === sel} aria-label={`${tx(c.title)} · ${priceTxt(c.price, th)}`}
                onClick={() => setSel(c.id === sel ? '' : c.id)} />
              <span className="tvx-top" lang={L}>
                <b>{tx(c.title)}</b>
                <em>{priceTxt(c.price, th)}</em>
              </span>
            </div>
          </div>
        ))}
        {cur ? (
          <div className="tvx-info" key={cur.id} lang={L} ref={infoRef}>
            <p className="tvx-price"><b>{priceTxt(cur.price, th)}</b><span>{tx(cur.unit)}{cur.per ? <> · <i>{tx(cur.per)}</i></> : null}</span></p>
            <a className="tvx-book" href={withSubId(cur.url, sub)} target="_blank" rel={cur.noCommission ? 'noopener noreferrer' : 'noopener noreferrer sponsored'}>{tx(cur.book)}</a>
            {cur.badges.length ? <p className="tvx-badges">{cur.badges.map((b, k) => <span key={k}>{tx(b)}</span>)}</p> : null}
            {cur.incl.length ? <ul className="tvx-incl">{cur.incl.map((x, k) => <li key={k}>{tx(x)}</li>)}</ul> : null}
            {cur.alt ? (
              <a className="tvx-alt" href={withSubId(cur.alt.url, sub)} target="_blank" rel="noopener noreferrer sponsored">
                {tx(cur.alt.label)} · <b>{priceTxt(cur.alt.price, th)}</b>
              </a>
            ) : null}
            <p className="tvx-chk">{cur.partner} · {cur.price.approx ? `${cur.price.orig.split(' · ')[0]} · ` : ''}{tx(CHECKED)}</p>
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
