/**
 * Round 7 (m315): on Me, "N people outside Kring hearted your Reels this week" + Share (more sharing → more outside hearts).
 * Counts every visitor heart (traffic), not only the ones that paid a Ring. Hidden when nobody yet, or before m315.
 */
import { useEffect, useState } from 'react';
import { rv7Tx } from './rv7Strings';
import { b9 } from './bal9Strings';
import { Tip } from './V9Info';
import { visitorHeartsMe } from './soiApi';

export const SHARE_REEL_EVENT = 'kr8:sharereel';
export function V7VisitorHearts(props: { lang: string; uid: string | null }) {
  const t = rv7Tx(props.lang);
  const [n, setN] = useState<number | null>(null);
  useEffect(() => { if (!props.uid) return; void visitorHeartsMe().then((r) => setN(r && r.on ? r.week || 0 : 0)).catch(() => setN(0)); }, [props.uid]);
  if (!n) return null;
  return (
    <div className="vh7" id="meVisitorHearts">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20s-7-4.4-7-10a4 4 0 017-2.6A4 4 0 0119 10c0 5.6-7 10-7 10z" /></svg>
      <span>{n === 1 ? b9(props.lang)('heart1') : b9(props.lang)('hearts', n)}<Tip lang={props.lang} text={n === 1 ? t('vhMe1') : t('vhMe', n)} /></span>
      <button type="button" className="vh7-go" onClick={() => { try { window.dispatchEvent(new Event(SHARE_REEL_EVENT)); } catch { /* old browser */ } }}>{t('vhShare')}</button>
    </div>
  );
}
