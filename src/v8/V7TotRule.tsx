import { rv7Tx } from './rv7Strings';
/** Revamp round 3: one quiet rule line under the This or That card in Ask BKK, with (i) → a small sheet (voting, twins, face reveal, Rings). */
import { useBackLayer } from './backStack';
import { useState } from 'react';
import { createPortal } from 'react-dom';


export function V7TotRule(props: { lang: string }) {
  const r = rv7Tx(props.lang);   // round 6: six languages
  const t = { line: r('totLine'), h: r('totH'), rows: [r('totR1'), r('totR2'), r('totR3'), r('totR4')], close: r('close'), info: r('totInfo') };
  const [open, setOpen] = useState(false);
  useBackLayer(open, () => setOpen(false));
  return (
    <>
      <p className="tot7-rule" lang={props.lang}>
        <span>{t.line.split(' · ')[0]}</span>
        <button type="button" className="tot7-i" id="tot7Info" aria-label={t.info} onClick={() => setOpen(true)}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 8v.01" /></svg>
        </button>
      </p>
      {open ? createPortal(
        <div className="pv7-layer" lang={props.lang}>
          <div className="pv7-shade" onClick={() => setOpen(false)} />
          <div className="pv7-sheet rv7-grow" role="dialog" aria-label={t.h}>
            <h3>{t.h}</h3>
            {t.rows.map((r) => <p key={r} className="tot7-row">{r}</p>)}
            <button type="button" className="tot7-close" onClick={() => setOpen(false)}>{t.close}</button>
          </div>
        </div>, document.body) : null}
    </>
  );
}
