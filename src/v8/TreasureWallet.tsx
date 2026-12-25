/**
 * Treasure 3D wallet (5 Dec 2026). The one focal moment of the tab: four bookable cards as a stack of slightly tilted 3D cards
 * (CSS 3D transforms only, no WebGL, so it stays light on cheap Androids). Opening (once per app load, ~1 s): the blue + pink Kring
 * rings swing open like vault doors with one soft gold sparkle, and the cards rise from behind. prefers-reduced-motion: no opening.
 * Tap a card: it lifts out of the stack and shows the exact price, what it buys, true badges, what's included, "checked 5 Dec" and a
 * Book button (the exact partner link with the member's sub_id). The price on every card is the real one from treasureData.ts.
 */
import { tx as tx8 } from './tx';
import { rv7Tx } from './rv7Strings';
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import './treasure3d.css';
import type { Lt } from './tripKit';
import { CHECKED, priceTxt, type WalletItem } from './treasureData';
import { withSubId } from './affiliateSubId';
import { treasureTap } from './treasureTap';
import { featureOnce } from './featureLog';
import { useBackLayer } from './backStack';
import { useRv7 } from './revamp7';

let played = false;   // one-time per app load
const reduced = () => { try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; } };
const STEP = 46;      // px between stacked cards
const CARD_H = 196;
const INFO_TOP = 212; // the lifted card's details start here; the other cards restack under them

export function TreasureWallet({ th, lang, sub, img, cards, head, lifted: liftedInit = '' }: { th: boolean; lang?: string; sub: string; img: (p: string) => string; cards: WalletItem[]; head: Lt; lifted?: string }) {
  const tx = (x: Lt) => (th ? x.th : tx8(x.en));
  const book = rv7Tx(lang || (th ? 'th' : 'en'))('book');   // round 6: six languages
  const L = th ? 'th' : undefined;
  const [intro] = useState(() => !played && !reduced());
  const [introOn, setIntroOn] = useState(intro);
  const [sel, setSel] = useState(liftedInit);
  const [go, setGo] = useState(false);   // the opening waits until the app's boot splash (#kr-boot) has gone, so it is actually seen
  useEffect(() => {
    played = true; if (!intro) return;
    let t: ReturnType<typeof setTimeout> | undefined; let n = 0;
    // start once the boot splash is gone AND the main thread is idle, so the opening is not fighting the app's own start-up work
    const start = () => { setGo(true); t = setTimeout(() => setIntroOn(false), 1800); };
    const idle = (f: () => void) => { const w = window as unknown as { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }; if (w.requestIdleCallback) w.requestIdleCallback(f, { timeout: 700 }); else t = setTimeout(f, 120); };
    const tick = () => { if (!document.getElementById('kr-boot') || n++ > 50) idle(start); else t = setTimeout(tick, 80); };
    tick(); return () => { if (t) clearTimeout(t); };
  }, [intro]);
  // phone Back puts a lifted card back in the stack (stays on Treasure)
  useBackLayer(!!sel, () => setSel(''));
  const ids = cards.map((c) => c.id).join(',');
  useEffect(() => { setSel(''); }, [ids]);   // switching sets restacks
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
  const curId = cur?.id || '';
  useEffect(() => { if (curId) featureOnce('offer_view', curId); }, [curId]);   // 26 Dec: which offer was looked at
  const restH = 6 + (n - 1) * STEP + CARD_H + 8;
  const upH = INFO_END + (n - 2) * 38 + 70;

  // revamp 7 Dec (founder): one flat photo row instead of the 3D stack; a tap shows the details under the row
  const rv7 = useRv7();
  if (rv7) return (
    <section className="tvx tvx7" aria-label={tx(head)}>
      <h3 className="tvx-head" lang={L}>{tx(head)}</h3>
      {/* round 4: ONE hero (the first card), the rest as quiet rows with a small photo */}
      {cards.map((c, i) => (
        <button type="button" key={c.id} className={`${i === 0 ? 'tvx7-hero' : 'tvx7-li'}${c.id === sel ? ' on' : ''}`} aria-expanded={c.id === sel} lang={L}
          onClick={() => setSel(c.id === sel ? '' : c.id)} style={i === 0 ? { backgroundImage: `url('${img(c.photo)}')`, backgroundPosition: c.pos || 'center' } : undefined}>
          {i === 0 ? null : <span className="tvx7-th" style={{ backgroundImage: `url('${img(c.photo)}')`, backgroundPosition: c.pos || 'center' }} />}
          <span className="tvx7-t"><b>{tx(c.title)}</b><em>{priceTxt(c.price, th)}</em></span>
          {i === 0 ? null : <svg className="tvx7-chev" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 6 6 6-6 6" /></svg>}
        </button>
      ))}
      <div className="tvx7-info">
        {cur ? (
          <div className={`tvx-info${cur.items ? ' bundle' : ''}`} key={cur.id} lang={L} ref={infoRef}>
            <p className="tvx-price"><b>{priceTxt(cur.price, th)}</b><span>{cur.items ? (th ? `รวมทั้งหมด · ${tx(cur.unit)}` : tx8("all-in · {0}", tx8(cur.unit))) : tx(cur.unit)}{cur.per ? <> · <i>{tx(cur.per)}</i></> : null}</span></p>
            {cur.items ? null : <a className="tvx-book" href={withSubId(cur.url, sub)} target="_blank" rel={cur.noCommission ? 'noopener noreferrer' : 'noopener noreferrer sponsored'} onClick={() => treasureTap(cur.id, cur.partner, 'wallet')}>{tx(cur.book)}</a>}
            {cur.badges.length ? <p className="tvx-badges">{cur.badges.map((b, k) => <span key={k}>{tx(b)}</span>)}</p> : null}
            {cur.items ? (
              <ul className="tvx-items">{cur.items.map((it) => (
                <li key={it.id}>
                  <span><b>{tx(it.title)}</b><small>{it.partner}{tx(it.unit) ? ` · ${tx(it.unit)}` : ''}</small></span>
                  <em>{priceTxt(it.price, th)}</em>
                  <a href={withSubId(it.url, sub)} target="_blank" rel="noopener noreferrer sponsored" onClick={() => treasureTap(it.id, it.partner, 'wallet')} aria-label={`${tx(it.title)} · ${book}`}>{book}</a>
                </li>))}
              </ul>
            ) : null}
          </div>
        ) : null}
      </div>
    </section>
  );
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
              <span className="tvx-dim" aria-hidden="true" />
              {c.tag ? <span className="tvx-tag" aria-hidden="true">{c.tag}</span> : null}
              <span className="tvx-top" lang={L}>
                <b>{tx(c.title)}</b>
                <em>{priceTxt(c.price, th)}</em>
              </span>
            </div>
          </div>
        ))}
        {cur ? (
          <div className={`tvx-info${cur.items ? ' bundle' : ''}`} key={cur.id} lang={L} ref={infoRef}>
            <p className="tvx-price"><b>{priceTxt(cur.price, th)}</b><span>{cur.items ? (th ? `รวมทั้งหมด · ${tx(cur.unit)}` : tx8("all-in · {0}", tx8(cur.unit))) : tx(cur.unit)}{cur.per ? <> · <i>{tx(cur.per)}</i></> : null}</span></p>
            {cur.items ? null : <a className="tvx-book" href={withSubId(cur.url, sub)} target="_blank" rel={cur.noCommission ? 'noopener noreferrer' : 'noopener noreferrer sponsored'} onClick={() => treasureTap(cur.id, cur.partner, 'wallet')}>{tx(cur.book)}</a>}
            {cur.badges.length ? <p className="tvx-badges">{cur.badges.map((b, k) => <span key={k}>{tx(b)}</span>)}</p> : null}
            {cur.items ? (
              <ul className="tvx-items">{cur.items.map((it) => (
                <li key={it.id}>
                  <span><b>{tx(it.title)}</b><small>{it.partner}{tx(it.unit) ? ` · ${tx(it.unit)}` : ''}</small></span>
                  <em>{priceTxt(it.price, th)}</em>
                  <a href={withSubId(it.url, sub)} target="_blank" rel="noopener noreferrer sponsored" onClick={() => treasureTap(it.id, it.partner, 'wallet')} aria-label={`${tx(it.title)} · ${book}`}>{book}</a>
                </li>))}
              </ul>
            ) : null}
            {!cur.items && cur.incl.some((x) => tx(x)) ? <ul className="tvx-incl">{cur.incl.filter((x) => tx(x)).map((x, k) => <li key={k}>{tx(x)}</li>)}</ul> : null}
            {!cur.items && cur.compare && tx(cur.compare) ? <p className="tvx-cmp">{tx(cur.compare)}</p> : null}
            {cur.opts ? (
              <>
                <p className="tvx-oh">{tx(cur.opts.head)}</p>
                <ul className="tvx-items">{cur.opts.items.map(({ label, p: it }) => (
                  <li key={it.id}>
                    <span><b>{tx(label)}</b><small>{it.partner}{it.per ? ` · ${tx(it.per)}` : ''}</small></span>
                    <em>{priceTxt(it.price, th)}</em>
                    <a href={withSubId(it.url, sub)} target="_blank" rel="noopener noreferrer sponsored" onClick={() => treasureTap(it.id, it.partner, 'wallet')} aria-label={`${tx(label)} · ${book}`}>{book}</a>
                  </li>))}
                </ul>
              </>
            ) : null}
            <p className="tvx-chk">{cur.items ? (th ? `จอง ${cur.items.length} รายการ แยกกับแต่ละเจ้า` : tx8("{0} bookings, each with its partner", cur.items.length)) : <>{cur.partner}{cur.price.orig ? ` · ${cur.price.orig}` : ''}{cur.fine ? ` · ${tx(cur.fine)}` : ''}</>} · {tx(CHECKED)}</p>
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
