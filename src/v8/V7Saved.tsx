/**
 * Revamp 7 Dec: the saved prize balance where Rewards lives (SPEC §3). Daily race wins (top 3: ฿60/30/20) add up here; at ฿100 or
 * more the member cashes the whole balance out (kr8_saved_cashout → a 'saved' prize, claimed in My prizes as a full-value TrueMoney
 * code). Hidden when kr8_saved_balance is missing (before m314) or off.
 */
import { alertsMoment } from './V7Alerts';
import { useEffect, useState } from 'react';
import { rv7Tx } from './rv7Strings';
import { canCashOut } from './revamp7';
import * as A from './soiApi';

const baht = (n: number) => `฿${Math.round(n).toLocaleString('en-US')}`;

export function V7Saved(props: { lang: string; onCashed: () => void; toast?: (m: string) => void }) {
  const t = rv7Tx(props.lang);
  const [b, setB] = useState<A.SavedBalance | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  useEffect(() => { void A.savedBalance().then(setB); }, []);
  if (!b) return null;
  const min = b.cashout_min_thb || 100;
  const can = canCashOut(b.balance_thb, min) && b.can_cash_out !== false;
  const pct = Math.min(100, Math.round((Math.max(0, b.balance_thb) * 100) / min));
  const go = () => {
    if (!can || busy) return;
    setBusy(true);
    A.savedCashout().then((r) => { setB({ ...b, balance_thb: r.balance_thb ?? 0, can_cash_out: false }); setMsg(t('cashDone')); props.onCashed(); alertsMoment('prize'); })
      .catch((e: A.SoiError) => setMsg(e.code === 'VERIFY_FIRST' ? t('verifyFirst') : t('tryAgain')))
      .finally(() => setBusy(false));
  };
  const hist = (b.history || []).slice(0, 3);
  return (
    <div className="sv7" id="kxSaved" data-balance={b.balance_thb}>
      <small>{t('savedTitle')}</small>
      <div className="amt">{t('won', Math.round(b.balance_thb).toLocaleString('en-US'))}</div>
      <p>{t('savedP', min)}</p>
      {!can ? <div className="sv7-bar" aria-hidden="true"><b style={{ width: `${pct}%` }} /></div> : null}
      <button type="button" className="sv7-go" id="kxCashOut" aria-disabled={!can} onClick={go}>
        {busy ? t('cashBusy') : can ? t('cashOut', b.balance_thb) : t('cashLeft', Math.max(0, min - b.balance_thb))}
      </button>
      {msg ? <p style={{ margin: '10px 0 0' }} role="status">{msg}</p> : null}
      {hist.length ? (
        <div className="sv7-hist">{hist.map((h, i) => <div key={i}><span>{h.kind === 'race' ? t('raceWin', h.rank ?? '') : h.kind === 'refund' ? t('refunded') : h.kind === 'adjust' ? t('adjusted') : t('cashed')}</span><b>{h.thb > 0 ? t('wonRow', Math.round(h.thb).toLocaleString('en-US')) : `−${baht(Math.abs(h.thb))}`}</b></div>)}</div>
      ) : null}
    </div>
  );
}
