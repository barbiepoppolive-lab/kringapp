/**
 * Me → the Rewards card (#meRankCard) shows the Kring wallet (founder 13 Dec): the saved prize balance from kr8_saved_balance (the same
 * read V7Saved and the Rewards chips use) and "Pays out at ฿100+, every Sunday" (same words as the wallet page, Fix 2) (the minimum comes from the server, ฿300 under daily
 * rules v2 while it has not answered). Tap → the Rewards page (My prizes). Hidden while the read is missing or off (before m314).
 */
import { tx as tx8 } from './tx';
import { useEffect, useState } from 'react';
import * as A from './soiApi';
import { cashMinDefault } from './d2Switch';

const baht = (n: number) => `฿${Math.round(n).toLocaleString('en-US')}`;
const TX = {
  en: { title: 'Kring wallet', line: 'Pays out at {0}+, every Sunday' },
  th: { title: 'กระเป๋า Kring', line: 'จ่ายออกเมื่อยอดถึง {0} ขึ้นไป ทุกวันอาทิตย์' },
};
export const walletLine = (lang: string, min: number) => (lang === 'th' ? TX.th : tx8(TX.en)).line.replace('{0}', baht(min));

export function MeWallet(props: { lang: string; onOpen?: () => void; saved?: A.SavedBalance | null }) {
  const [b, setB] = useState<A.SavedBalance | null | undefined>(props.saved);
  useEffect(() => {
    if (props.saved !== undefined) { setB(props.saved); return undefined; }
    let off = false;
    void A.savedBalance().then((r) => { if (!off) setB(r || null); }).catch(() => { if (!off) setB(null); });
    return () => { off = true; };
  }, [props.saved]);
  if (!b || typeof b.balance_thb !== 'number') return null;
  const tx = props.lang === 'th' ? TX.th : tx8(TX.en);
  const min = b.cashout_min_thb || cashMinDefault();
  const pct = Math.max(0, Math.min(100, Math.round((Math.max(0, b.balance_thb) * 100) / Math.max(1, min))));
  return (
    <button type="button" className="m7-wal" id="meWallet" data-balance={b.balance_thb} lang={props.lang === 'th' ? 'th' : 'en'} onClick={props.onOpen}>
      <i className="m7-wal-ic" aria-hidden="true"><svg viewBox="0 0 24 24"><rect x="3" y="6" width="18" height="13" rx="3" /><path d="M3 10h18M16 14.5h2" /></svg></i>
      <span className="m7-wal-t"><small>{tx.title}</small><b>{baht(b.balance_thb)}</b></span>
      <span className="m7-wal-r"><small>{walletLine(props.lang, min)}</small><i className="m7-wal-bar" aria-hidden="true"><b style={{ width: `${pct}%` }} /></i></span>
    </button>
  );
}
