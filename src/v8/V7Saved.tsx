/**
 * Revamp 7 Dec: the saved prize balance where Rewards lives (SPEC §3). Daily race wins (top 3: ฿60/30/20) add up here.
 * Round 13 (m319): paid automatically at the Sunday close in ฿50 steps once the balance is ฿100+ (฿130 pays ฿100, ฿30 stays);
 * the payout is a 'saved' prize in My prizes (TrueMoney), at the same time as the weekly board prizes. No Cash out button. Hidden when kr8_saved_balance is missing (before m314) or off.
 */
import { useEffect, useState } from 'react';
import { b9 } from './bal9Strings';
import { Tip } from './V9Info';
import { rv7Tx } from './rv7Strings';
import { payoutSplit } from './revamp7';
import * as A from './soiApi';
import { cashMinDefault } from './d2Switch';

const baht = (n: number) => `฿${Math.round(n).toLocaleString('en-US')}`;

export function V7Saved(props: { lang: string; onCashed: () => void; toast?: (m: string) => void }) {
  const t = rv7Tx(props.lang);
  const [b, setB] = useState<A.SavedBalance | null | undefined>(undefined);
  useEffect(() => { void A.savedBalance().then(setB); }, []);
  if (!b) return null;
  // round 13 (founder + m319): no Cash out button. The balance is paid automatically at the Sunday close, in ฿50 steps once it is ฿100+.
  const min = b.cashout_min_thb || cashMinDefault();   // the server's minimum, ฿100 while it has not answered
  const step = b.step_thb || 50;
  const pct = Math.min(100, Math.round((Math.max(0, b.balance_thb) * 100) / min));
  const next = payoutSplit(b.balance_thb, min, step);
  const hist = (b.history || []).slice(0, 3);
  return (
    <div className="sv7" id="kxSaved" data-balance={b.balance_thb} data-next={next.pay}>
      <small>{t('savedTitle')}</small>
      <div className="amt">{baht(b.balance_thb)}</div>
      <p id="kxSavedAuto">{b9(props.lang)('paid')}<Tip lang={props.lang} text={[t('svAuto', baht(b.balance_thb), baht(min), baht(step)), ...hist.filter((h) => h.kind === 'race' && h.thb > 0).map((h) => b9(props.lang)('raceRow', h.rank ?? '', Math.round(h.thb)))].join(' · ')} /></p>
      {next.pay ? null : <div className="sv7-bar" aria-hidden="true"><b style={{ width: `${pct}%` }} /></div>}
    </div>
  );
}
