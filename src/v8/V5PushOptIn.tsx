/** r14 (26 Nov, founder): "Want to know the moment your Reel is approved?" bottom sheet. Raises phone-notification opt-in so the
 *  app spends fewer LINE messages. Shown right after a Reel / photo upload, and once on Me for members who have posted; never on a
 *  first app open for the Me moment, at most once per 3 days per device, never when notifications are on or blocked.
 *  [Turn on] uses the existing web-push code (push.ts pushEnable). iPhone Safari tab: the 3-step Add to Home Screen guide instead.
 *  One language at a time. Logged as kr8_log_client 'push_prompt' shown / accepted / denied / later (detail = trigger + variant). */
import { tx as tx8 } from './tx';
import { alertsMoment } from './V7Alerts';
import { rv7On } from './revamp7';
import { useEffect, useRef, useState } from 'react';
import { OPTIN_TRIGGERS, optInDailyOk, optInDue, optInLast, optInMark, optInRank, optInVariant, pushAskDone, pushAskLater, pushAskRead, pushAskWrite, pushEnable, pushState,
  type OptInTrigger, type OptInVariant } from './push';
import { openEscape } from './escape';
import { v5LogClient } from './v5Live';
import './push.css';
import './pushOptIn.css';

const EVENT = 'kr8-push-optin';
/** Call after a successful upload ('reel' / 'photo'), when Me opens for a member who has posted ('me'), when someone passed the
 *  member on the board ('passed', 29 Nov) or their first like arrived ('like', 29 Nov). */
export function pushOptInAsk(by: OptInTrigger) {
  // round 8: under the revamp the one-tap alerts button (V7Alerts) replaces this sheet: a post opens its small sheet; Me / Ranking carry the card
  if (rv7On() && by !== 'reply' && by !== 'daily') { if (by === 'reel' || by === 'photo') alertsMoment('post'); return; }   // 8 Dec waves: 'reply' keeps this sheet (our own pre-screen, then the browser prompt)
  try { window.dispatchEvent(new CustomEvent<OptInTrigger>(EVENT, { detail: by })); } catch { /* old browser */ }
}

/** 23 Dec: a This or That vote or a luck-card flip; only the first one of a session may ask */
const DAILY = 'kr8_pushopt_daily';
let dailyMem = false;
export function pushDailyAsk(): void {
  if (dailyMem) return;
  dailyMem = true;
  try { if (sessionStorage.getItem(DAILY) === '1') return; sessionStorage.setItem(DAILY, '1'); } catch { /* private mode: once per page load */ }
  pushOptInAsk('daily');
}

/** true on the first app open on this device (the Me moment waits for a later open) */
const FIRST_OPEN = (() => {
  try { const had = localStorage.getItem('kr8_pushopt_open'); localStorage.setItem('kr8_pushopt_open', '1'); return !had; } catch { return true; }
})();

const TX = {
  th: { title: 'อยากรู้ทันทีไหมว่ารีลผ่านแล้ว?', body: 'รู้ทันทีเมื่อมีคนแซงคุณบนบอร์ด กดใจรีลคุณ หรือเพื่อนสมัครผ่านลิงก์คุณ', on: 'เปิดการแจ้งเตือน', later: 'ไว้ทีหลัง',
    titlePassed: 'มีคนแซงคุณบนบอร์ดแล้ว', titleLike: 'มีคนกดใจรีลของคุณแล้ว!', titleReply: 'อยากให้บอกเมื่อมีคนตอบไหม?', titleDaily: 'พรุ่งนี้เวลาเดิม เอาอีกไหม?', bodyReply: 'เราจะแจ้งเมื่อเพื่อนใหม่ตอบแชทคุณ ไม่ส่งถี่เกินไป',
    ios1: 'แตะปุ่มแชร์ ⬆️ ใน Safari', ios2: 'แตะ “เพิ่มไปยังหน้าจอโฮม”', ios3: 'เปิดกริ๊ง!จากหน้าจอโฮม แล้วแตะ “เปิดการแจ้งเตือน”', gotIt: 'เข้าใจแล้ว',
    okToast: 'เปิดการแจ้งเตือนแล้ว · กริ๊ง!', denied: 'การแจ้งเตือนถูกปิดอยู่ อนุญาตให้ kringapp.com ในการตั้งค่าเบราว์เซอร์', err: 'เปิดการแจ้งเตือนไม่สำเร็จ ลองอีกครั้งในการตั้งค่า' },
  en: { title: 'Want to know the moment your Reel is approved?', body: 'Get pinged when someone passes you on the board, likes your Reel, or a friend joins through your link', on: 'Turn on notifications', later: 'Later',
    titlePassed: 'Someone just passed you on the board', titleLike: 'Someone liked your Reel!', titleReply: 'Want us to tell you when someone replies?', titleDaily: 'Want tomorrow’s at the same time?', bodyReply: 'We’ll ping you when a new friend writes back. Never too often.',
    ios1: 'Tap Share ⬆️ in Safari', ios2: 'Tap “Add to Home Screen”', ios3: 'Open Kring from your Home Screen, tap “Turn on notifications”', gotIt: 'Got it',
    okToast: 'Notifications on · Kring!', denied: 'Notifications are blocked. Allow them for kringapp.com in your browser settings.', err: 'Couldn’t turn on notifications. Try again in Settings.' },
};
export const optInTx = (lang: string) => (lang === 'th' ? TX.th : tx8(TX.en));

export function PushOptInHost(props: { lang: string; blocked: boolean; toast: (m: string) => void; onOpenChange?: (open: boolean) => void }) {
  const [open, setOpen] = useState<{ by: OptInTrigger; v: OptInVariant } | null>(null);
  const [busy, setBusy] = useState(false);
  const pending = useRef<{ by: OptInTrigger; until: number } | null>(null);
  const checking = useRef(false);
  const blockedRef = useRef(props.blocked);
  blockedRef.current = props.blocked;
  const openRef = useRef(false);
  openRef.current = !!open;

  useEffect(() => { props.onOpenChange?.(!!open); }, [open]);   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const tryShow = async () => {
      const p = pending.current;
      if (!p || checking.current || openRef.current) return;
      if (Date.now() > p.until) { pending.current = null; return; }
      if (blockedRef.current || document.getElementById('a2hs') || document.getElementById('escape') || document.getElementById('goCoach') || document.getElementById('pushAsk')) return;
      checking.current = true;
      try {
        pending.current = null;
        if ((p.by === 'me' || p.by === 'passed' || p.by === 'like') && FIRST_OPEN) return;   // never on the first app open
        if (!optInDue(optInLast(), Date.now())) return;
        if (p.by === 'daily' && !optInDailyOk(pushAskRead(), Date.now())) return;
        const v = optInVariant(await pushState().catch(() => 'unsupported' as const));
        if (!v || blockedRef.current) return;
        optInMark();
        setOpen({ by: p.by, v });
        v5LogClient('push_prompt', 'shown', `${p.by} ${v}`);
        v5LogClient('funnel', 'push_shown', p.by);
      } finally { checking.current = false; }
    };
    const on = (e: Event) => {
      const by = (e as CustomEvent<OptInTrigger>).detail;
      if (!OPTIN_TRIGGERS.includes(by)) return;
      const had = pending.current;
      if (had && Date.now() <= had.until && optInRank(had.by) > optInRank(by)) return;   // a stronger moment is already waiting
      pending.current = { by, until: Date.now() + 30000 };   // waits (up to 30 s) for whatever else is on screen to close
      window.setTimeout(() => void tryShow(), by === 'me' ? 1500 : 1200);
    };
    window.addEventListener(EVENT, on);
    const t = window.setInterval(() => void tryShow(), 1000);
    return () => { window.removeEventListener(EVENT, on); window.clearInterval(t); };
  }, []);

  if (!open) return null;
  const tx = optInTx(props.lang);
  const det = `${open.by} ${open.v}`;
  const close = () => setOpen(null);
  const later = () => {
    if (busy) return;
    v5LogClient('push_prompt', 'later', det);
    pushAskWrite(pushAskLater(pushAskRead(), Date.now()));   // the older small card stays quiet too
    close();
  };
  const go = async () => {
    if (open.v === 'ios-install') { v5LogClient('push_prompt', 'accepted', det); pushAskWrite(pushAskLater(pushAskRead(), Date.now())); close(); return; }
    if (open.v === 'inapp') { v5LogClient('push_prompt', 'accepted', det); pushAskWrite(pushAskLater(pushAskRead(), Date.now())); close(); openEscape('dings'); return; }
    setBusy(true);
    const r = await pushEnable();
    setBusy(false);
    v5LogClient('push_prompt', r === 'on' ? 'accepted' : r === 'denied' ? 'denied' : 'error', `${det}${r === 'on' || r === 'denied' ? '' : ` ${r}`}`);
    if (r === 'on') v5LogClient('funnel', 'push_accepted', open.by); else if (r === 'denied') v5LogClient('funnel', 'push_denied', open.by);
    pushAskWrite(pushAskDone(pushAskRead()));
    close();
    props.toast(r === 'on' ? tx.okToast : r === 'denied' ? tx.denied : tx.err);
  };
  const L = props.lang === 'th' ? 'th' : 'en';
  const daily = open.by === 'daily';
  return (
    <div className="kpo-wrap" id="pushOptIn" role="dialog" aria-modal="true" aria-labelledby="kpoH" lang={L} data-variant={open.v} data-by={open.by}>
      <button type="button" className="kpo-scrim" aria-label={tx.later} onClick={later} />
      <div className="kpo">
        <span className="kpo-grab" aria-hidden="true" />
        <div className="kpo-head">
          {daily ? <span className="kpo-mango" role="img" aria-label={L === 'th' ? 'มะม่วง' : tx8('Mango')} style={{ backgroundImage: `url("${import.meta.env.BASE_URL || '/app/'}media/parrots/twins/mango.webp")` }} />
            : <span className="kpa-ic kpo-ic" aria-hidden="true"><i /><i /><b /></span>}
          <h2 id="kpoH">{open.by === 'passed' ? tx.titlePassed : open.by === 'like' ? tx.titleLike : open.by === 'reply' ? tx.titleReply : daily ? tx.titleDaily : tx.title}</h2>
        </div>
        {daily ? null : <p className="kpo-body">{open.by === 'reply' ? tx.bodyReply : tx.body}</p>}
        {open.v === 'ios-install' ? (
          <>
            <div className="kpo-steps" id="pushOptInIos">
              <div className="kpo-step"><b>1</b><span className="share" aria-hidden="true" /><small>{tx.ios1}</small></div>
              <div className="kpo-step"><b>2</b><span className="plus" aria-hidden="true">＋</span><small>{tx.ios2}</small></div>
              <div className="kpo-step"><b>3</b><span className="kpa-ic kpo-app" aria-hidden="true"><i /><i /><b /></span><small>{tx.ios3}</small></div>
            </div>
          </>
        ) : null}
        <button type="button" className="kpo-go" id="pushOptInOn" disabled={busy} onClick={() => void go()}>{open.v === 'ios-install' ? tx.gotIt : tx.on}</button>
        <button type="button" className="kpo-later" id="pushOptInLater" onClick={later}>{tx.later}</button>
      </div>
    </div>
  );
}
