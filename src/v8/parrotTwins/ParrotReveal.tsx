/** The parrot's face reveal: same card as a real twin's reveal (twins.css), but the photo is the bird and nobody is fooled for long. */
import { useState } from 'react';
import { parrotReveal } from './engine';
import { PARROT_CARD, REVEAL_UI, type ParrotWho } from './lines';
import { Depix } from '../mystery';

export const parrotAsset = (p: string) => `${((import.meta as unknown as { env?: Record<string, string> }).env?.BASE_URL) || '/'}${p}`;

export function ParrotReveal(props: { lang: string; who: ParrotWho; hiLeft: number; /** real twins today (0 = nobody real is waiting, so it is not said) */ real?: number; myPhoto: string | null; joke?: string; onBack: () => void; onHi: () => void }) {
  const ui = REVEAL_UI[props.lang === 'th' ? 'th' : 'en'];
  const [r] = useState(() => parrotReveal(props.who, props.lang, props.hiLeft));   // one joke per reveal (the photo landing re-renders)
  const joke = props.joke || r.joke;
  const [done, setDone] = useState(false);
  const none = props.real === 0;
  const again = props.hiLeft > 0 && !none;
  return (
    <div className={`tw-ov mys-ov${done ? ' done' : ''}`} role="dialog" aria-modal="true" aria-labelledby="prRevT" id="parrotReveal" data-parrot={props.who}>
      <div className="tw-rcard" lang={props.lang === 'th' ? 'th' : 'en'}>
        <div className="mys-pair">
          <span className="me" style={props.myPhoto ? { backgroundImage: `url('${props.myPhoto}')` } : undefined} />
          <span className="her" data-parrot-photo="1"><Depix src={parrotAsset(PARROT_CARD[props.who].photo)} onDone={() => setDone(true)} /></span>
        </div>
        <div className="mys-late">
          <h2 id="prRevT">{ui.title}</h2>
          <p id="prJoke">{joke}</p>
          {none ? null : <p className="pr-hi" id="prHi">{r.hi}</p>}
          <div className="tw-btns">
            {again ? <button type="button" className="tw-b1" id="prHiBtn" onClick={props.onHi}>{ui.again}</button> : null}
            <button type="button" className={again ? 'tw-b2' : 'tw-b1'} id="prBack" onClick={props.onBack}>{ui.back}</button>
          </div>
        </div>
      </div>
    </div>
  );
}
