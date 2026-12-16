/** Wave 1 (8 Dec 2026): inside LINE / Instagram / Facebook / TikTok app browsers Google and LINE sign-in can fail. A small
 *  "Trouble signing in?" row with Open in browser + Copy link, shown under the sign-in buttons (or after a failed try). */
import { useState } from 'react';
import { escapePlan } from '../escape';
import { copyText } from '../camGuard';
import { v5LogClient, v5StoredRef } from '../v5Live';
import { wl, wt } from './strings';
import './waves.css';

export function inAppPlanNow() {
  try { return escapePlan(location.href, navigator.userAgent, { ref: v5StoredRef() }); } catch { return null; }
}
export function InAppTrouble(props: { lang: string; forceOpen?: boolean; why?: string }) {
  const plan = inAppPlanNow();
  const [copied, setCopied] = useState(false);
  if (!plan) return null;
  const L = wl(props.lang);
  const link = (() => { try { const u = new URL(location.href); u.searchParams.delete('kr_esc'); return u.toString(); } catch { return location.href; } })();
  return (
    <div className="wv-iat" id="inAppTrouble" lang={L} data-app={plan.app}>
      <p className="wv-iat-t"><b>{wt(L, 'inTrouble')}</b> {wt(L, 'inWhy')}</p>
      <div className="wv-iat-row">
        <a className="wv-iat-go" id="inAppOpen" href={plan.button.url} onClick={() => v5LogClient('funnel', 'inapp_open', plan.app)}>{wt(L, 'inOpen')}</a>
        <button type="button" className="wv-iat-cp" id="inAppCopy" onClick={() => { void copyText(link).then((ok) => { setCopied(!!ok); v5LogClient('funnel', 'inapp_copy', plan.app); }); }}>
          {copied ? wt(L, 'inCopied') : wt(L, 'inCopy')}
        </button>
      </div>
    </div>
  );
}
