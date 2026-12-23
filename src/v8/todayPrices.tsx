import { tx } from './tx';
/**
 * Price check: the usual Bangkok price of everyday things, and a verdict on the price you were just quoted.
 * Every figure below comes from a published 2026 source (named per group); none is from memory. Tourist streets run higher.
 * Re-check the list a few times a year: `PRICES_AS_OF` is shown on the page.
 */
import { useState } from 'react';
import { PageSay } from './todayBoard';

export const PRICES_AS_OF = 'Dec 2026';
export type PriceGroup = 'eat' | 'drink' | 'ride' | 'more';
export interface Price { g: PriceGroup; name: string; lo: number; hi: number; note?: string; kind?: 'fixed' | 'cap' | 'add' }
export const PRICES: Price[] = [
  // Chiang Rai Times, Bangkok street food prices (Feb and Sep 2026); Travel Guides Tip Bangkok budget guide 2026; Discover Thailand budget guide 2026; Visit Thailand Today
  { g: 'eat', name: 'Pad thai, street stall', lo: 50, hi: 80 },
  { g: 'eat', name: 'Som tam (papaya salad)', lo: 40, hi: 60 },
  { g: 'eat', name: 'Fried rice', lo: 50, hi: 70 },
  { g: 'eat', name: 'Noodle soup', lo: 40, hi: 80 },
  { g: 'eat', name: 'Rice with curry', lo: 40, hi: 70 },
  { g: 'eat', name: 'Chicken rice (khao man gai)', lo: 40, hi: 50 },
  { g: 'eat', name: 'Boat noodles, one small bowl', lo: 15, hi: 20 },
  { g: 'eat', name: 'Grilled pork skewer, each', lo: 10, hi: 25 },
  { g: 'eat', name: 'Mango sticky rice', lo: 60, hi: 120 },
  { g: 'eat', name: 'Sit-down restaurant meal', lo: 200, hi: 400 },
  { g: 'drink', name: 'Fresh coconut', lo: 20, hi: 40 },
  { g: 'drink', name: 'Thai iced tea', lo: 20, hi: 40 },
  { g: 'drink', name: 'Fruit smoothie', lo: 35, hi: 50 },
  { g: 'drink', name: 'Coffee in a café', lo: 50, hi: 120 },
  // Chiang Rai Times 7-Eleven guide and beer prices 2026; Travel Value Finder (Apr 2026)
  { g: 'drink', name: 'Water, 7-Eleven', lo: 7, hi: 15 },
  { g: 'drink', name: 'Beer, 7-Eleven', lo: 40, hi: 70, note: 'Sold 11:00 to midnight only.' },
  { g: 'drink', name: 'Beer, local bar', lo: 70, hi: 120, note: 'Tourist strips charge 150 to 180 for a small one.' },
  // THAIest taxi fares 2026; Thailand Starter Kit (verified Nov 2026); Thaizer; gkomunika transport guide 2026; Hostelworld (checked Nov 2026)
  { g: 'ride', name: 'Taxi, meter start', lo: 35, hi: 35, kind: 'fixed', note: 'Then 6.50 a km, and 3 a minute when stuck in traffic.' },
  { g: 'ride', name: 'Taxi, 5 km in clear traffic', lo: 61, hi: 61, note: 'On the meter. Traffic adds 3 a minute.' },
  { g: 'ride', name: 'Taxi, 10 km in clear traffic', lo: 95, hi: 95, note: 'On the meter. Tolls are extra.' },
  { g: 'ride', name: 'Airport taxi stand fee', lo: 50, hi: 50, kind: 'add', note: 'Added on top of the meter.' },
  { g: 'ride', name: 'Tuk-tuk, 1 to 2 km', lo: 40, hi: 150, note: 'No meter. Agree the price before you get in.' },
  { g: 'ride', name: 'Tuk-tuk, 3 to 5 km', lo: 100, hi: 200, note: 'No meter. Agree the price before you get in.' },
  { g: 'ride', name: 'Motorbike taxi, first 2 km', lo: 0, hi: 25, kind: 'cap', note: 'The legal maximum at a stand. Then 5 a km up to 5 km.' },
  { g: 'ride', name: 'BTS Skytrain, one ride', lo: 17, hi: 65, kind: 'fixed' },
  { g: 'ride', name: 'MRT Blue Line, one ride', lo: 17, hi: 44, kind: 'fixed' },
  { g: 'ride', name: 'River boat, orange flag', lo: 18, hi: 18, kind: 'fixed', note: 'One flat fare.' },
  // Travel Happy Bangkok costs 2026; Visit Thailand Today; TripCanvas and Asia Highlights massage guides; Mile Asia budget 2026; Thai Night Guide (Mar 2026); Hostelworld; Orange Travel
  { g: 'more', name: 'Thai massage, 1 hour, local shop', lo: 200, hi: 400 },
  { g: 'more', name: 'Foot massage, 1 hour', lo: 150, hi: 300 },
  { g: 'more', name: 'Massage, 1 hour, hotel spa', lo: 600, hi: 1500 },
  { g: 'more', name: 'Tip after a massage', lo: 50, hi: 100 },
  { g: 'more', name: 'Hostel dorm bed, a night', lo: 250, hi: 450 },
  { g: 'more', name: 'Wat Pho entry', lo: 300, hi: 300, kind: 'fixed' },
  { g: 'more', name: 'ATM fee, foreign card', lo: 220, hi: 220, kind: 'fixed', note: 'Per withdrawal, so take out more, less often.' },
];
const GROUPS: [PriceGroup, string][] = [['eat', 'Eat'], ['drink', 'Drink'], ['ride', 'Ride'], ['more', 'More']];
const n = (v: number) => v.toLocaleString('en-US');
export const priceText = (p: Price) => (p.kind === 'cap' ? `up to ฿${n(p.hi)}` : p.kind === 'add' ? `+฿${n(p.hi)}` : p.lo === p.hi ? `฿${n(p.hi)}` : `฿${n(p.lo)}–${n(p.hi)}`);
export type Verdict = 'fair' | 'high' | 'walk';
/** Up to the top of the usual range is fair; up to half as much again is a tourist price worth pushing back on; past that, walk. A fixed fare has no middle. */
export function judge(p: Price, asked: number): Verdict {
  if (asked <= p.hi) return 'fair';
  return p.kind && p.kind !== 'add' ? 'walk' : asked <= p.hi * 1.5 ? 'high' : 'walk';
}
function line(p: Price, v: Verdict): string {
  if (v === 'fair') return 'Fair. Pay it and say thank you.';
  if (p.kind === 'fixed' || p.kind === 'cap') return `That is not the fare. It is ${priceText(p)}, printed on the board.`;
  if (v === 'high') return `On the high side. Smile and offer ฿${n(p.hi)}.`;
  return `Walk away. Around here it is ${priceText(p)}.`;
}

export function PriceTool() {
  const [g, setG] = useState<PriceGroup>('eat');
  const [sel, setSel] = useState(0);
  const [ask, setAsk] = useState('');
  const list = PRICES.filter((p) => p.g === g);
  const p = list[Math.min(sel, list.length - 1)];
  const asked = Number(ask);
  const v = ask && Number.isFinite(asked) && asked > 0 ? judge(p, asked) : null;
  return (
    <>
      <div className="tl-body pr">
        <div className={`pr-big${v ? ` is-${v}` : ''}`} id="tlPriceBig" key={p.name}>
          <small>{tx(p.name)}</small>
          <b>{priceText(p)}</b>
          {p.note ? <p>{tx(p.note)}</p> : null}
        </div>
        <label className="pr-ask"><span>{tx("They asked")}</span><i>฿</i>
          <input id="tlPriceAsk" inputMode="numeric" pattern="[0-9]*" value={ask} onChange={(e) => setAsk(e.target.value.replace(/\D/g, '').slice(0, 6))} placeholder="0" aria-label={tx("The price you were quoted, in baht")} />
          {v ? <em className={`is-${v}`} id="tlPriceVerdict">{v === 'fair' ? tx("Fair") : v === 'high' ? tx("High") : tx("Too much")}</em> : null}
        </label>
        <div className="tl-chips" role="tablist">
          {GROUPS.map(([id, label]) => <button key={id} type="button" role="tab" aria-selected={id === g} onClick={() => { setG(id); setSel(0); }}>{tx(label)}</button>)}
        </div>
        <ul className="pr-list" id="tlPriceList">
          {list.map((x, k) => (
            <li key={x.name}><button type="button" aria-pressed={k === sel} onClick={() => setSel(k)}><span>{tx(x.name)}</span><b>{priceText(x)}</b></button></li>
          ))}
        </ul>
        <p className="pr-src">{tx("Usual Bangkok prices, checked")}{" "}{tx(PRICES_AS_OF)}{tx(". Tourist streets run higher.")}</p>
      </div>
      <div className="tl-foot">
        <PageSay by="mango" name={tx("Mango")} poses={['m_look', 'm_roll', v === 'fair' ? 'm_cam' : 'm_shrug']} nudge={v ? (v === 'fair' ? 1 : v === 'high' ? 2 : 3) : 0}
          line={v ? line(p, v) : tx("Type what they asked for. I will tell you if you are being a tourist.")} />
      </div>
    </>
  );
}
