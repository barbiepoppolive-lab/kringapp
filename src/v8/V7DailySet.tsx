/**
 * Revamp 7 Dec: the daily tasks sheet becomes the "Daily set" (SPEC §4): 3 dots (flip today's card · vote This or That · heart 3
 * posts) = +5 Rings once a day, then "Post today" (keeps the streak), with the streak dots under. Opens from the same places as
 * before. kr8_daily_set() pays the +5 by itself when the three are done (safe to call any time); missing before m314 → a quiet line.
 */
import React, { useEffect, useState } from 'react';
import { RI } from './IconRail';
import { rv7Tx } from './rv7Strings';
import { dayShort } from './revamp7';
import * as A from './soiApi';

/** the app opens Feed → Soi on this event (detail = 'luck' | 'thread' | 'qs' | 'post') */
export const openSoi = (s: 'luck' | 'thread' | 'qs' | 'post') => { try { window.dispatchEvent(new CustomEvent('kr8:soi', { detail: s })); } catch { /* old browser */ } };

const VoteIc = <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h7M13 12h7M8 8l-4 4 4 4M16 8l4 4-4 4" /></svg>;

export function V7DailySet(props: { lang: string; onClose: () => void; vote: (close: () => void) => React.ReactNode }) {
  const t = rv7Tx(props.lang);
  const [d, setD] = useState<A.DailySet | null | undefined>(undefined);
  const [voting, setVoting] = useState(false);
  const load = () => { void A.dailySet().then(setD); };
  useEffect(load, []);
  const go = (s: 'luck' | 'thread' | 'post') => { props.onClose(); openSoi(s); };
  if (voting) return <>{props.vote(() => { setVoting(false); load(); })}</>;
  const dots = d?.streak?.dots || [];
  const today = d?.day || '';
  const hearts = Math.min(d?.hearts ?? 0, d?.hearts_goal ?? 3);
  return (
    <div className="ds7" id="tasksSheet" role="dialog" aria-label={t('dsTitle')} lang={props.lang === 'th' ? 'th' : 'en'}>
      <div className="ds7-shade" onClick={props.onClose} />
      <div className="ds7-sh">
        <h3>{t('dsTitle')}</h3>
        <p>{d === null ? t('dsSoon') : t('dsSub', d?.rings ?? 5)}</p>
        {d && d.paid ? <p className="ds7-done">{t('dsDone', d.rings)}</p> : null}
        <div className="ds7-dots">
          <button type="button" className={`ds7-dot${d?.flip ? ' on' : ''}`} id="dsFlip" onClick={() => go('luck')}><i>{RI.luck}</i>{t('dsFlip')}</button>
          <button type="button" className={`ds7-dot${d?.vote ? ' on' : ''}`} id="dsVote" onClick={() => setVoting(true)}><i>{VoteIc}</i>{t('dsVote')}</button>
          <button type="button" className={`ds7-dot${d && hearts >= (d.hearts_goal || 3) ? ' on' : ''}`} id="dsHeart" onClick={() => go('thread')}><i>{RI.heart}</i>{t('dsHeart', hearts, d?.hearts_goal ?? 3)}</button>
        </div>
        <button type="button" className="ds7-post" id="dsPost" onClick={() => go('post')}>
          <span><b>{t('dsPost')}</b><small>{t('dsPostP')}</small></span><em>{d?.posted_today ? '✓' : t('dsGo')}</em>
        </button>
        {dots.length ? (
          <div className="ds7-st">
            <small><span>{t('dsStreak')}</span><span>{t('dsStreakN', d!.streak.days, Math.max(0, d!.streak.next_at - d!.streak.days), d!.streak.next_rings)}</span></small>
            <div className="ds7-sd">{dots.map((x) => <span key={x.day} className={`${x.on ? 'on' : ''}${x.day === today && !x.on ? ' now' : ''}`}><i />{dayShort(x.day, props.lang)}</span>)}</div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
