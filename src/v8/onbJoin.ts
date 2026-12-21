/**
 * Onboarding v2 B (switch onb_v2_inapp, 5 Dec). Inside Instagram / Facebook / Messenger / TikTok / other app browsers, LINE login
 * opens LINE's web page that asks for an email + password most Thai LINE users never set (Ploy test, F4/F5). So there:
 *  · Android: the main button is "Open in browser" (Chrome, same page + ?ref); email stays as the second way
 *  · iPhone: the main button is email (the Safari jump needs iOS 17 and still loses the page state); "Open in Safari" is a small link
 *  · the LINE button is never shown there
 * Inside LINE itself nothing here applies (that is part A). Pure; the screens decide the look.
 */
import { tx } from './tx';
import { escapePlan, inAppOf, osOf, safariUrl, targetUrl } from './escape';
import { onbOn } from './onbFlags';

export type InAppJoin = { hideLine: boolean; out: string | null; safari: string | null; os: 'android' | 'ios' | 'other' };
const NONE: InAppJoin = { hideLine: false, out: null, safari: null, os: 'other' };

/** pure: on = the switch, ua / href / ref as the page sees them */
export function inAppJoinPlan(on: boolean, ua: string, href: string, ref?: string | null): InAppJoin {
  const app = inAppOf(ua);
  if (!on || !app || app === 'line') return NONE;
  const os = osOf(ua);
  if (os === 'android') {
    // kr_via=inapp: the phone's browser then leads with Google (LINE's web login there still asks for a password)
    const u = new URL(href); u.searchParams.set('kr_via', 'inapp');
    const p = escapePlan(u.toString(), ua, { ref: ref || null });
    return { hideLine: true, out: p ? p.button.url : null, safari: null, os };
  }
  if (os === 'ios') return { hideLine: true, out: null, safari: safariUrl(targetUrl(href, { ref: ref || null })), os };
  return { hideLine: true, out: null, safari: null, os };
}
/** the page's own plan (reads the switch now) */
export function inAppJoin(ref?: string | null): InAppJoin {
  if (typeof navigator === 'undefined' || typeof location === 'undefined') return NONE;
  const plan = inAppJoinPlan(onbOn('inapp'), navigator.userAgent, location.href, ref);
  return lineBrokenHere(navigator.userAgent) ? { ...plan, hideLine: true } : plan;
}
/** 13 Dec (founder): LINE web login never came back on iOS 26+ Safari (0 of 3 this week; iOS 18 fine). Hide LINE there so Google leads,
 *  until a real-phone fix. Inside the LINE app itself LINE login stays. */
export function lineBrokenHere(ua: string): boolean {
  if (inAppOf(ua) === 'line') return false;
  const m = /iPhone OS (\d+)_|iPad; CPU OS (\d+)_|CPU OS (\d+)_\d+ like Mac OS X/.exec(ua);
  const major = m ? Number(m[1] || m[2] || m[3]) : 0;
  return major >= 26;
}
export const INAPP_TX = {
  en: { open: 'Open in browser', openTip: 'Opens Kring in Chrome: join with Google there', email: 'Join with email', safari: 'or open in Safari' },
  th: { open: 'เปิดในเบราว์เซอร์', openTip: 'เปิดกริ๊งใน Chrome แล้วสมัครด้วย Google ได้เลย', email: 'สมัครด้วยอีเมล', safari: 'หรือเปิดใน Safari' },
};
export const inAppTx = (lang: string) => (lang === 'th' ? INAPP_TX.th : tx(INAPP_TX.en));

/** B: this page was opened from the "Open in browser" button inside Instagram / Facebook (Android), so Google leads (switch on only) */
export function cameViaInApp(): boolean {
  try { return onbOn('inapp') && typeof location !== 'undefined' && new URLSearchParams(location.search).get('kr_via') === 'inapp' && !inAppOf(navigator.userAgent); } catch { return false; }
}
