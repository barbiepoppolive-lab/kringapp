/**
 * Round 8 (founder): ONE tap to "Get prize & friend alerts", for members who can be reached neither by phone push nor by LINE.
 * Reuses what exists: web push = push.ts pushEnable (kr8_push_subscribe, the service worker); LINE = v5SignInLine(true) (adds LINE to
 * the signed-in account; LINE offers "add Kring as a friend" on the same consent screen), or the OA add-friend link when LINE is
 * already linked but the member is not a friend. No new LINE account, no new keys.
 *   route: inside LINE's browser → LINE; phone can do web push (Android Chrome, installed iPhone app) → push; else (iPhone Safari tab,
 *   IG / FB / TikTok browsers, push blocked) → LINE; men never get the LINE route (LINE messages are not sent to men) → push or nothing.
 * Shown as a slim card (Me, Ranking) and as a small sheet after a post or a prize moment (at most once a day); gone once either is on.
 * Logged with kr8_log_client 'alerts_btn' tap / on / denied / error / line_go (detail '<where> <route>'). Reach: kr8_reach_me (m316);
 * before m316 the button trusts this phone's own push state.
 */
import { useBackLayer } from './backStack';
import { b9 } from './bal9Strings';
import { useEffect, useState } from 'react';
import { inAppOf } from './escape';
import { pushConfigured, pushEnable, pushEnvNow, pushState, pushSupport } from './push';
import { rv7Tx } from './rv7Strings';
import { v5LineOn, v5LogClient, v5SignInLine } from './v5Live';
import { reachMe, type ReachMe } from './soiApi';
import { thTx } from './threadLogic';

export type AlertRoute = 'push' | 'line' | 'line_friend';
export const LINE_OA_ADD = 'https://line.me/R/ti/p/@194hsqbc';
const ON_KEY = 'kr8_alerts_on';          // this phone turned alerts on (hides the button at once, before the server knows)
const SHEET_KEY = 'kr8_alerts_sheet';    // last day the sheet showed (Bangkok day)
const REPLY_KEY = 'kr8_alerts_reply';    // 24 Dec: the Thread question ("Want to know when someone replies?") is asked once per phone
const FIRST_KEY = 'kr8_alerts_first';   // 26 Dec (audit release 2): the first-vote / first-like question is asked once per phone
const DENIED_KEY = 'kr8_alerts_denied'; // 26 Dec: this phone refused the browser's own prompt, so push is not offered here again (LINE instead, or nothing)
const PENDING_KEY = 'kr8_alerts_line';   // a LINE hand-off is under way (the success is logged on return)
export const ALERTS_EVENT = 'kr8:alerts';
export const TOAST_EVENT = 'kr8:toast';
/** screens without a toast prop (Me, Ranking) use the app's toast through this event */
export const appToast = (m: string) => { try { window.dispatchEvent(new CustomEvent(TOAST_EVENT, { detail: m })); } catch { /* old browser */ } };
/** after a post ('post') or a prize / saved-balance moment ('prize'): the small sheet, at most once a day.
 *  26 Dec (audit release 2, founder: "make sure members are reachable"): 'first' = right after a member's vote or like, the moment
 *  they have just done something they would want an answer to. Once per phone, and only while the member cannot be reached. */
export function alertsMoment(by: 'post' | 'prize' | 'reply' | 'first') { try { window.dispatchEvent(new CustomEvent(ALERTS_EVENT, { detail: by })); } catch { /* old browser */ } }

const lsGet = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const lsSet = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } };
const bkkDay = () => new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);

/** Pure: which route one tap takes here, or null (nothing can work → no button). */
export function alertRoute(o: { ua: string; support: 'ok' | 'ios-install' | 'inapp' | 'unsupported'; perm: string; configured: boolean; lineOn: boolean;
  male: boolean; lineLinked: boolean }): AlertRoute | null {
  const line: AlertRoute | null = o.male || !o.lineOn ? null : o.lineLinked ? 'line_friend' : 'line';
  if (inAppOf(o.ua) === 'line') return line;
  if (o.support === 'ok' && o.configured && o.perm !== 'denied') return 'push';
  return line;
}

/** the shared state: does this member need the button, and which route */
export function useAlerts(uid: string | null): { show: boolean; route: AlertRoute | null; done: () => void } {
  const [st, setSt] = useState<{ need: boolean; route: AlertRoute | null }>({ need: false, route: null });
  useEffect(() => {
    if (import.meta.env.VITE_RV_DEMO) { try { const q = new URLSearchParams(location.search).get('alroute'); if (q === 'push' || q === 'line') { setSt({ need: true, route: q }); return; } } catch { /* ignore */ } }   // demo build only: pictures for the founder
    if (!uid || lsGet(ON_KEY)) { setSt({ need: false, route: null }); return; }
    let off = false;
    void (async () => {
      const r: ReachMe | null = await reachMe().catch(() => null);
      const ps = await pushState().catch(() => 'unsupported' as const);
      // a LINE hand-off came back: count it once LINE shows up as linked
      if (lsGet(PENDING_KEY) && r && (r.line || r.line_linked)) { v5LogClient('alerts_btn', 'on', `${lsGet(PENDING_KEY)} line`); try { localStorage.removeItem(PENDING_KEY); } catch { /* */ } }
      const need = r ? r.need : ps !== 'on';
      let perm = 'default'; try { perm = typeof Notification !== 'undefined' ? Notification.permission : 'denied'; } catch { perm = 'denied'; }
      if (lsGet(DENIED_KEY)) perm = 'denied';
      const env = pushEnvNow();
      const route = alertRoute({ ua: env.ua, support: pushSupport(env), perm, configured: pushConfigured(), lineOn: v5LineOn(), male: !!r?.male, lineLinked: !!r?.line_linked });
      if (!off) setSt({ need: need && ps !== 'on', route });
    })();
    return () => { off = true; };
  }, [uid]);
  return { show: st.need && !!st.route, route: st.route, done: () => setSt({ need: false, route: null }) };
}

async function turnOn(route: AlertRoute, where: string, toast: (m: string) => void, lang: string): Promise<boolean> {
  const t = rv7Tx(lang);
  v5LogClient('alerts_btn', 'tap', `${where} ${route}`);
  if (route === 'push') {
    const r = await pushEnable().catch(() => 'error' as const);
    v5LogClient('alerts_btn', r === 'on' ? 'on' : r === 'denied' ? 'denied' : 'error', `${where} push`);
    if (r === 'on') { lsSet(ON_KEY, 'push'); toast(t('alOn')); window.dispatchEvent(new Event('kr8:alerts-on')); return true; }
    if (r === 'denied') { lsSet(DENIED_KEY, bkkDay()); window.dispatchEvent(new Event('kr8:alerts-on')); }   // do not ask this phone for push again: the card goes, the LINE route shows on the next open
    toast(r === 'denied' ? t('alDenied') : t('alErr'));
    return false;
  }
  if (route === 'line_friend') {   // LINE already linked: only the friend step is missing
    v5LogClient('alerts_btn', 'line_go', `${where} line_friend`);
    lsSet(PENDING_KEY, where);
    window.location.assign(LINE_OA_ADD);
    return false;
  }
  v5LogClient('alerts_btn', 'line_go', `${where} line`);
  lsSet(PENDING_KEY, where);
  const r = await v5SignInLine(true).catch(() => 'NETWORK' as const);
  if (r !== 'redirect') { try { localStorage.removeItem(PENDING_KEY); } catch { /* */ } toast(t('alErr')); }
  return false;
}

/** the first-vote / first-like question, from the Kaew and Mango line bank (explore/content/parrot_bank, never rewritten here):
 *  18-0891 "ask for alerts" (Kaew asks, Mango answers dry) and 18-0893 "alerts declined" (Mango, shown as the toast after "Not now").
 *  Other languages read the English. */
export const FIRST_TX = {
  en: { alH: 'May we tell you when someone replies?', alP: 'I’ll stop Kaew from writing every hour.', alYes: 'Yes, tell me', alNo: 'Not now', who: 'Mango', no: 'No problem. I have nine group chats on mute.' },
  th: { alH: 'ถ้ามีคนตอบ ให้แก้วบอกได้ไหม', alP: 'ผมจะห้ามแก้วไม่ให้ส่งทุกชั่วโมงเองครับ', alYes: 'บอกหน่อยนะ', alNo: 'ไว้ก่อน', who: 'มะม่วง', no: 'ไม่เป็นไรครับ ผมปิดเสียงกลุ่มแชตไว้เก้ากลุ่ม' },
};
const Bell = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 16.5V11a6 6 0 0112 0v5.5l1.5 1.5h-15z" /><path d="M10 20a2 2 0 004 0" /></svg>
);
const LineMark = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4C6.8 4 3 7.3 3 11.3c0 3.6 3 6.5 7.2 7.1.3.1.7.2.8.5l-.1 1.6c0 .3.3.6.6.4 3.3-1.6 7.5-4.6 8.4-7.3.2-.7.3-1.4.3-2.3C21 7.3 17.2 4 12 4z" /></svg>
);

/** the slim card (Me, Ranking) */
export function AlertsCard(props: { lang: string; uid: string | null; where: 'me' | 'board'; toast?: (m: string) => void; /** 10 Dec Me tidy v2: a small bell button for the Me top bar (same one-tap turn-on) */ compact?: boolean; cls?: string }) {
  const a = useAlerts(props.uid);
  const [busy, setBusy] = useState(false);
  useEffect(() => { const f = () => a.done(); window.addEventListener('kr8:alerts-on', f); return () => window.removeEventListener('kr8:alerts-on', f); });
  if (!a.show || !a.route) return null;
  const t = rv7Tx(props.lang);
  const line = a.route !== 'push';
  if (props.compact) {
    return (
      <button type="button" className={props.cls || 'm7-tic al7-bell'} id="meAlerts" data-route={a.route} disabled={busy} aria-label={props.where === 'me' ? b9(props.lang)('alH') : t('alH')}
        onClick={async () => { setBusy(true); const ok = await turnOn(a.route as AlertRoute, props.where, props.toast || appToast, props.lang); setBusy(false); if (ok) a.done(); }}>
        <Bell /><i className="al7-bdot" aria-hidden="true" />
      </button>
    );
  }
  return (
    <div className="al7" id={props.where === 'me' ? 'meAlerts' : 'boardAlerts'} data-route={a.route}>
      <i className="al7-ic"><Bell /></i>
      <span className="al7-t"><b>{props.where === 'me' ? b9(props.lang)('alH') : t('alH')}</b>{props.where === 'me' ? null : <small>{t('alSub')}</small>}</span>
      <button type="button" className={`al7-go${line ? ' line' : ''}`} disabled={busy}
        onClick={async () => { setBusy(true); const ok = await turnOn(a.route as AlertRoute, props.where, props.toast || appToast, props.lang); setBusy(false); if (ok) a.done(); }}>
        {line ? <LineMark /> : null}{line && props.where !== 'me' ? t('alLine') : t('alBtn')}
      </button>
    </div>
  );
}

/** the small sheet after a post / prize moment; at most once a Bangkok day per phone */
export function AlertsSheetHost(props: { lang: string; uid: string | null; toast: (m: string) => void }) {
  const a = useAlerts(props.uid);
  const [by, setBy] = useState<'post' | 'prize' | 'reply' | 'first' | null>(null);
  const [busy, setBusy] = useState(false);
  useBackLayer(!!by, () => setBy(null));
  useEffect(() => {
    const f = (e: Event) => {
      const d = e.type === 'kr8:voted' ? 'first' : (e as CustomEvent).detail; const k = d === 'prize' || d === 'reply' || d === 'first' ? d : 'post';
      if (!a.show || lsGet(SHEET_KEY) === bkkDay() || (k === 'reply' && lsGet(REPLY_KEY)) || (k === 'first' && lsGet(FIRST_KEY))) return;
      window.setTimeout(() => { if (k === 'first' && (lsGet(FIRST_KEY) || document.getElementById('alertsSheet'))) return; lsSet(SHEET_KEY, bkkDay()); if (k === 'reply') lsSet(REPLY_KEY, bkkDay()); if (k === 'first') lsSet(FIRST_KEY, bkkDay()); setBy(k); v5LogClient('alerts_btn', 'shown', `sheet_${k} ${a.route}`); }, k === 'first' ? (e.type === 'kr8:voted' ? 5200 : 1600) : k === 'reply' ? 2200 : 900);   // after a Thread post: first see the post land
    };
    window.addEventListener(ALERTS_EVENT, f); window.addEventListener('kr8:voted', f);
    return () => { window.removeEventListener(ALERTS_EVENT, f); window.removeEventListener('kr8:voted', f); };
  }, [a.show, a.route]);
  if (!by || !a.route) return null;
  const t = rv7Tx(props.lang);
  const line = a.route !== 'push';
  const first = by === 'first'; const reply = by === 'reply' || first; const w0 = thTx(props.lang);
  const w = (k: 'alH' | 'alP' | 'alYes' | 'alNo') => (first ? (props.lang === 'th' ? FIRST_TX.th : FIRST_TX.en)[k] : w0(k));
  const close = () => setBy(null);
  return (
    <div className="al7-sh" id="alertsSheet" role="dialog" aria-modal="true" aria-labelledby="al7H" lang={props.lang}>
      <button type="button" className="al7-shade" aria-label={t('alLater')} onClick={() => { v5LogClient('alerts_btn', 'later', `sheet_${by} ${a.route}`); close(); }} />
      <div className="al7-box">
        {reply ? <span className="al7-bird" aria-hidden="true"><img src={`${import.meta.env.BASE_URL || '/app/'}media/parrots/twins/kaew.webp`} alt="" width={84} height={84} /><i><Bell /></i></span> : <span className="al7-big"><Bell /></span>}
        <h3 id="al7H">{reply ? w('alH') : by === 'prize' ? t('alSheetPrize') : t('alSheetPost')}</h3>
        <p>{first ? <b className="al7-who">{(props.lang === 'th' ? FIRST_TX.th : FIRST_TX.en).who} </b> : null}{reply ? w('alP') : t('alSheetP')}</p>
        <button type="button" className={`al7-cta${line ? ' line' : ''}`} id="alertsOn" disabled={busy}
          onClick={async () => { setBusy(true); const ok = await turnOn(a.route as AlertRoute, `sheet_${by}`, props.toast, props.lang); setBusy(false); if (ok) { a.done(); close(); } }}>
          {line ? <LineMark /> : null}{line ? t('alLine') : reply ? w('alYes') : t('alH')}
        </button>
        <button type="button" className="al7-later" onClick={() => { v5LogClient('alerts_btn', 'later', `sheet_${by} ${a.route}`); if (first) props.toast((props.lang === 'th' ? FIRST_TX.th : FIRST_TX.en).no); close(); }}>{reply ? w('alNo') : t('alLater')}</button>
      </div>
    </div>
  );
}
