/** 9 Dec balanced v2: a small (i) tap. The longer explanation that used to sit on the card opens in a small dark note (tap anywhere to close). */
import { useBackLayer } from './backStack';
import { tx } from './tx';
import { useState } from 'react';
import { createPortal } from 'react-dom';

export function Tip(props: { text: string; lang: string; id?: string }) {
  const [open, setOpen] = useState(false);
  useBackLayer(open, () => setOpen(false));
  const th = props.lang === 'th';
  return (
    <>
      <button type="button" className="i9" id={props.id} aria-label={th ? 'ข้อมูลเพิ่มเติม' : tx('More info')} aria-expanded={open} onClick={(e) => { e.stopPropagation(); setOpen(!open); }}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 11v5.2M12 7.8v.1" /></svg>
      </button>
      {open ? createPortal(
        <div className="i9-shade" role="presentation" onClick={(e) => { e.stopPropagation(); setOpen(false); }}>
          <p className="i9-note" role="note" lang={th ? 'th' : 'en'}>{props.text}</p>
        </div>, document.body) : null}
    </>
  );
}
