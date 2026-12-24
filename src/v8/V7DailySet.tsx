/**
 * Revamp round 4 (founder): the daily tasks sheet is "Today's quests": EVERY way to earn today as a row (icon, name, progress,
 * rings-mark +N, Go). The Daily set bundle first (flip · vote · heart 3, one progress ring, +5), then post a Reel, post a photo,
 * answer Ask BKK, invite a friend, the streak. Done rows collapse with a ✓. Top: "Today: [rings] 18 earned · 22 more possible".
 * Opens from the same places as before. Missing RPCs (before m314) → a quiet line.
 */
import { useBackLayerOver } from './backStack';
import { PrizesFold, ringsOf } from './V7Earn';
import { ringsNode } from './IconRail';
import React, { useEffect, useState } from 'react';
import { RI, RingsMark, RingsN } from './IconRail';
import { rv7Tx } from './rv7Strings';
import { dayShort, mergeRules, type V3Rules } from './revamp7';
import * as A from './soiApi';
import { useTasks, tasksRefresh } from './V5Tasks';

/** the app opens Feed → Soi on this event (detail = 'luck' | 'thread' | 'qs' | 'post') */
export const openSoi = (s: 'luck' | 'thread' | 'qs' | 'post') => { try { window.dispatchEvent(new CustomEvent('kr8:soi', { detail: s })); } catch { /* old browser */ } };
/** round 4: the other quest actions (the app listens: reel / photo / ask / invite) */
/** round 9: share my own Kring link (the app opens its share sheet with my ref) */
export const shareMyLink = () => { try { window.dispatchEvent(new Event('kr8:sharelink')); } catch { /* old browser */ } };
export const openQuest = (k: 'reel' | 'photo' | 'ask' | 'invite') => { try { window.dispatchEvent(new CustomEvent('kr8:quest', { detail: k })); } catch { /* old browser */ } };

const fmt = (s: string, ...a: (string | number)[]) => a.reduce<string>((x, v, i) => x.split(`{${i}}`).join(String(v)), s);

const VoteIc = <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h7M13 12h7M8 8l-4 4 4 4M16 8l4 4-4 4" /></svg>;
const S = (d: React.ReactNode) => <svg viewBox="0 0 24 24" aria-hidden="true">{d}</svg>;
const IcReel = S(<><rect x="4" y="4" width="16" height="16" rx="4" /><path d="M10 9l5 3-5 3z" /></>);
const IcPhoto = S(<><rect x="4" y="6" width="16" height="13" rx="2.5" /><circle cx="12" cy="12.5" r="3.2" /><path d="M9 6l1.2-2h3.6L15 6" /></>);
const IcInvite = S(<><circle cx="9" cy="8" r="3.5" /><path d="M3 20c0-3.5 2.7-6 6-6s6 2.5 6 6M18 8v6M15 11h6" /></>);
const IcEye = S(<><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" /><circle cx="12" cy="12" r="3" /></>);
const IcEye2 = S(<><circle cx="9" cy="8.5" r="3.2" /><circle cx="16.5" cy="9.5" r="2.6" /><path d="M3.5 19c0-3.2 2.5-5.5 5.5-5.5s5.5 2.3 5.5 5.5M14.5 14c3 0 5.5 1.8 5.5 5" /></>);
const IcShareUp = S(<path d="M7 17L17 7M9 7h8v8" />);
const IcFire = S(<path d="M12 21c-3.9 0-7-2.8-7-6.6 0-3.1 2-5.2 3.6-7 .4 1.7 1.4 2.7 2.4 3.1C11 7 12.5 4.6 15 3c-.3 2.7.8 4.6 2.2 6.2C18.4 10.6 19 12.2 19 14.4 19 18.2 15.9 21 12 21z" />);

function Ring({ done, of }: { done: number; of: number }) {
  const r = 20, c = 2 * Math.PI * r, f = Math.max(0, Math.min(1, done / of));
  return (
    <svg className="qs7-ring" viewBox="0 0 48 48" aria-hidden="true">
      <circle cx="24" cy="24" r={r} fill="none" stroke="rgba(255,255,255,.14)" strokeWidth="5" />
      <circle cx="24" cy="24" r={r} fill="none" stroke="#e25aa8" strokeWidth="5" strokeLinecap="round" strokeDasharray={`${c * f} ${c}`} transform="rotate(-90 24 24)" />
      <text x="24" y="28.5" textAnchor="middle" fontSize="13" fontWeight="800" fill="#fff">{done}/{of}</text>
    </svg>
  );
}

export function V7DailySet(props: { lang: string; onClose: () => void; vote: (close: () => void) => React.ReactNode }) {
  useBackLayerOver(true, props.onClose);
  const t = rv7Tx(props.lang);
  const q = { title: t('qxTitle'), set: t('qxSet'), setS: t('qxSetS'), reel: t('qxReel'), photo: t('qxPhoto'), perDay: t('qxPerDay'), ask: t('qxAsk'), askS: t('qxAskS'),
    invite: t('qxInvite'), inviteS: t('qxInviteS'), streak: t('qxStreak'), streakS: t('qxStreakS'), go: t('qxGo'), each: t('qxEach'), flip: t('qxFlip'), vote: t('qxVote'),
    hearts: t('qxHearts'), soon: t('qxSoon') };   // round 6: all six languages from rv7Strings / rv7I18n
  const [d, setD] = useState<A.DailySet | null | undefined>(undefined);
  const [rules, setRules] = useState<V3Rules>(() => mergeRules(null));
  const [voting, setVoting] = useState(false);
  const { data: tasks } = useTasks();
  const [reach, setReach] = useState<A.ReachToday | null>(null);
  const [rtLedger, setRtLedger] = useState<number>(0);   // 8 Dec: Rings earned today straight from the ledger (all reasons, Bangkok day)
  const [gateR, setGateR] = useState<number | null>(null);
  const [gateF, setGateF] = useState<number | null>(null);   // round 17: friends joined this week (m320 gate_me)
  const [gateP, setGateP] = useState<number>(0);   // round 20: friends on their way (m321)
  const [myRank, setMyRank] = useState<number | null>(null);   // round 11: "#12 today"
  const [setOpen, setSetOpen] = useState(false);   // round 12: the Flip / Vote / Hearts chips open only when the Daily set row is tapped
  const load = () => { void A.reachToday().then(setReach); void A.gateMe().then((g) => { setGateR(g ? g.rings_week : null); setGateF(g && typeof g.friends_week === 'number' ? g.friends_week : null); setGateP(g && typeof g.friends_pending === 'number' ? g.friends_pending : 0); });
    void A.raceToday().then((r) => { setRtLedger(r?.me?.rt ?? 0); }); void A.myRaceToday().then((p) => setMyRank(p.rank)).catch(() => undefined);  /* round 23: Rings today */ void A.dailySet().then(setD); void A.v3Rules().then((r) => { if (r) setRules(mergeRules(r)); }); };
  useEffect(() => { load(); void tasksRefresh(); }, []);
  const go = (fn: () => void) => { props.onClose(); fn(); };
  if (voting) return <>{props.vote(() => { setVoting(false); load(); void tasksRefresh(); })}</>;
  const today = d?.day || '';
  const hearts = Math.min(d?.hearts ?? 0, d?.hearts_goal ?? 3);
  const setDone = [!!d?.flip, !!d?.vote, !!d && hearts >= (d.hearts_goal || 3)].filter(Boolean).length;
  const posted = d?.posted_today ? 1 : 0;
  const streak = d?.streak;
  const earned = typeof tasks?.rings_today === 'number' ? tasks.rings_today : (d?.paid ? rules.daily_set : 0);
  const possible = (d?.paid ? 0 : rules.daily_set) + (posted ? 0 : rules.post.reel) + rules.post.photo + (streak && !streak.today_counts ? streak.next_rings : 0);
  const pct = Math.round((earned * 100) / Math.max(1, earned + possible));
  // round 6 (Thai user test): Go is a quiet ghost pill; only the first unfinished quest gets the filled Go; finished rows show ✓ only
  let primaryUsed = false;
  const takePri = () => { if (primaryUsed) return ''; primaryUsed = true; return ' pri'; };
  const row = (k: string, ic: React.ReactNode, name: string, sub: string, reward: React.ReactNode, done: boolean, onGo?: () => void) => {
    const primary = !done && !!onGo && !primaryUsed; if (primary) primaryUsed = true;
    return (
    <div className={`qs7-row${done ? ' done' : ''}`} data-q={k} key={k}>
      <i className="qs7-ic">{done ? <span className="qs7-ok">✓</span> : ic}</i>
      <span className="qs7-t"><b>{name}</b>{done ? null : <small>{sub}</small>}</span>
      <span className="qs7-rw">{reward}</span>
      {done ? null : onGo ? <button type="button" className={`qs7-go${primary ? ' pri' : ''}`} onClick={onGo}>{q.go}</button> : null}
    </div>
  ); };
  // round 12 (founder: decluttered): one top card (ticket + people + Share), then "Tasks" as single-line rows, then Prizes folded
  if (rules.rv5.on) {
    // 8 Dec (audit: "0 Rings today" right after a +1 vote): the "today" line used to show reach POINTS under the word Rings; it now shows the
    // Rings earned today (ledger, via the daily race and the task counter, whichever is higher) and the week can never read lower than today
    const todayRings = Math.max(rtLedger, typeof tasks?.rings_today === 'number' ? tasks.rings_today : 0);
    const tk = ringsOf(Math.max(gateR ?? 0, todayRings) || gateR, rules.seat_min_rings || 50);
    const one = (k: string, ic: React.ReactNode, name: string, prog: string | null, reward: React.ReactNode, done: boolean, onGo?: () => void, onRow?: () => void) => {
      const primary = !done && !!onGo && !primaryUsed; if (primary) primaryUsed = true;
      return (
        <div className={`qs7-row qs7-one${done ? ' done' : ''}${onRow ? ' tap' : ''}`} data-q={k} key={k} onClick={onRow} role={onRow ? 'button' : undefined} aria-expanded={onRow ? setOpen : undefined}>
          <i className="qs7-ic">{done ? <span className="qs7-ok">✓</span> : ic}</i>
          <span className="qs7-t"><b>{name}</b></span>
          {prog && !done ? <em className="qs7-pg">{prog}</em> : null}
          <span className="qs7-rw">{reward}</span>
          {done ? null : onGo ? <button type="button" className={`qs7-go${primary ? ' pri' : ''}`} onClick={(e) => { e.stopPropagation(); onGo(); }}>{q.go}</button> : null}
        </div>
      );
    };
    // the two people milestones as ONE row: the next one only (+3 at 1 person, +5 at 5)
    const bring = reach?.on ? (!reach.paid1 ? { n: 1, rw: reach.reach1, done: false } : { n: reach.reach5_n, rw: reach.reach5, done: !!reach.paid5 }) : null;
    return (
      <div className="ds7" id="tasksSheet" role="dialog" aria-label={q.title} lang={props.lang}>
        <div className="ds7-shade" onClick={props.onClose} />
        <div className="ds7-sh qs7 qs12">
          <h3>{q.title}</h3>
          {d === null ? <p className="qs7-soon">{q.soon}</p> : (
            <>
              <section className="tk7 tk7-card tk12" id="tkTop">
                <div className="tk12-l rg full"><RingsMark /><b>{t('tkFull', tk.have)}</b></div>
                <div className="tk12-l"><RingsMark /><b>{myRank ? t('tkPeopleL', todayRings, myRank) : t('tkPeopleL0', todayRings)}</b></div>
                <button type="button" className="tk7-share" id="tkShare" onClick={() => go(shareMyLink)}>{IcShareUp}{t('bdShare')}</button>
              </section>
              <h4 className="tk7-lh" id="tkList">{t('tkTasks')}</h4>
              {one('set', <Ring done={setDone} of={3} />, q.set, `${setDone}/3`, <RingsN n={rules.daily_set} />, !!d?.paid, () => setSetOpen(!setOpen), () => setSetOpen(!setOpen))}
              {setOpen && !d?.paid ? (
                <div className="qs7-sub">
                  <button type="button" className={d?.flip ? 'on' : ''} id="dsFlip" onClick={() => go(() => openSoi('luck'))}><i>{RI.luck}</i>{q.flip}</button>
                  <button type="button" className={d?.vote ? 'on' : ''} id="dsVote" onClick={() => setVoting(true)}><i>{VoteIc}</i>{q.vote}</button>
                  <button type="button" className={hearts >= (d?.hearts_goal ?? 3) ? 'on' : ''} id="dsHeart" onClick={() => go(() => openSoi('thread'))}><i>{RI.heart}</i>{fmt(q.hearts, hearts, d?.hearts_goal ?? 3)}</button>
                </div>
              ) : null}
              {bring ? one('bring', IcEye2, t('tkBring'), `${Math.min(reach!.views, bring.n)}/${bring.n}`, <RingsN n={bring.rw} />, bring.done, () => go(shareMyLink)) : null}
              {one('reel', IcReel, q.reel, `${posted}/${rules.post.per_day}`, <RingsN n={rules.post.reel} />, false, () => go(() => openQuest('reel')))}
              {one('photo', IcPhoto, q.photo, `${posted}/${rules.post.per_day}`, <RingsN n={rules.post.photo} />, false, () => go(() => openQuest('photo')))}
              {one('ask', RI.qs, q.ask, null, <RingsN n={rules.answer_back.rings} />, false, () => go(() => openQuest('ask')))}
              {one('invite', IcInvite, q.invite, null, <RingsN n={rules.rv5.friend || 25} />, false, () => go(() => openQuest('invite')))}
              {/* round 17: one row for friends this week: +30 Rings at 3, and the weekly prize gate at min_friends */}
              {one('friends4', IcInvite, t('tkFr4'), gateF !== null ? (gateF >= (rules.rv5.min_friends || 4) ? `${gateF}` : `${gateF}/${rules.rv5.min_friends || 4}`) : null, <RingsN n={rules.reach.friends3} />, false, () => go(shareMyLink))}
              <p className="qs7-frsub" id="qsFriendsSub">{t('tkFrSub', rules.rv5.active_days || 1)}{gateP > 0 ? ` · ${t('tkOnWay', gateP)}` : ''}</p>
              {streak ? one('streak', IcFire, q.streak, `${streak.days}/${streak.next_at}`, <RingsN n={streak.next_rings || rules.streak.d3} />, !!streak.today_counts, () => go(() => openSoi('thread'))) : null}
              {one('luck', RI.luck, t('hwLuck'), null, <><span className="qs7-ln long">{ringsNode('+1 · +3 · +10')}</span><span className="qs7-ln short">{t('tkUpTo', 10)}</span></>, !!d?.flip && !!d?.posted_today, () => go(() => openSoi('luck')))}
              {one('mheart', RI.heart, t('hwHeart'), null, <RingsN n={rules.heart.member} />, false, () => go(() => openQuest('reel')))}
              <PrizesFold lang={props.lang} rules={rules} />
            </>
          )}
        </div>
      </div>
    );
  }
  return (
    <div className="ds7" id="tasksSheet" role="dialog" aria-label={q.title} lang={props.lang}>
      <div className="ds7-shade" onClick={props.onClose} />
      <div className="ds7-sh qs7">
        <h3>{q.title}</h3>
        {d === null ? <p className="qs7-soon">{q.soon}</p> : (
          <>
            <p className="qs7-sum"><span><span className="rg7"><RingsMark />{t('qsEarned', earned)}</span> · {t('qsMore', possible)}</span></p>
            <div className="qs7-bar" aria-hidden="true"><b style={{ width: `${pct}%` }} /></div>
            {/* round 9 (founder: outside growth): reach quests first — real views of my link from outside Kring, live progress, one Share */}
            {reach?.on ? (
              <div className="qs7-reach" id="qsReach">
                <h4>{t('rcH')}</h4>
                {[{ k: 'r1', name: t('rc1'), n: 1, rw: reach.reach1, done: reach.paid1 }, { k: 'r5', name: t('rc5', reach.reach5_n), n: reach.reach5_n, rw: reach.reach5, done: reach.paid5 }].map((x) => (
                  <div className={`qs7-row${x.done ? ' done' : ''}`} data-q={x.k} key={x.k}>
                    <i className="qs7-ic">{x.done ? <span className="qs7-ok">✓</span> : IcEye}</i>
                    <span className="qs7-t"><b>{x.name}</b>{x.done ? null : <small>{t('rcSub', Math.min(reach.views, x.n), x.n)}</small>}</span>
                    <span className="qs7-rw"><RingsN n={x.rw} /></span>
                    {x.done ? null : <button type="button" className={`qs7-go${takePri()}`} onClick={() => go(shareMyLink)}>{t('share')}</button>}
                  </div>
                ))}
              </div>
            ) : null}
            {/* the Daily set bundle */}
            <div className={`qs7-set${d?.paid ? ' done' : ''}`} id="qsSet">
              <Ring done={setDone} of={3} />
              <span className="qs7-t"><b>{q.set}</b><small>{d?.paid ? t('dsDone', rules.daily_set) : q.setS}</small></span>
              <span className="qs7-rw"><RingsN n={rules.daily_set} /></span>
            </div>
            {d?.paid ? null : (
              <div className="qs7-sub">
                <button type="button" className={d?.flip ? 'on' : ''} id="dsFlip" onClick={() => go(() => openSoi('luck'))}><i>{RI.luck}</i>{q.flip}</button>
                <button type="button" className={d?.vote ? 'on' : ''} id="dsVote" onClick={() => setVoting(true)}><i>{VoteIc}</i>{q.vote}</button>
                <button type="button" className={hearts >= (d?.hearts_goal ?? 3) ? 'on' : ''} id="dsHeart" onClick={() => go(() => openSoi('thread'))}><i>{RI.heart}</i>{fmt(q.hearts, hearts, d?.hearts_goal ?? 3)}</button>
              </div>
            )}
            {row('reel', IcReel, q.reel, fmt(q.perDay, posted, rules.post.per_day), <RingsN n={rules.post.reel} />, false, () => go(() => openQuest('reel')))}
            {row('photo', IcPhoto, q.photo, fmt(q.perDay, posted, rules.post.per_day), <RingsN n={rules.post.photo} />, false, () => go(() => openQuest('photo')))}
            {row('ask', RI.qs, q.ask, q.askS, <><RingsN n={rules.answer_back.rings} /><small className="qs7-each"> {q.each}</small></>, false, () => go(() => openQuest('ask')))}
            {row('invite', IcInvite, q.invite, q.inviteS, <RingsN n={rules.rv5.friend || 25} />, false, () => go(() => openQuest('invite')))}
            {streak ? row('streak', IcFire, q.streak, fmt(q.streakS, streak.days, streak.next_at), <RingsN n={streak.next_rings || rules.streak.d3} />, !!streak.today_counts, () => go(() => openSoi('thread'))) : null}
            {streak?.dots?.length ? (
              <div className="ds7-sd qs7-dots">{streak.dots.map((x) => <span key={x.day} className={`${x.on ? 'on' : ''}${x.day === today && !x.on ? ' now' : ''}`}><i />{dayShort(x.day, props.lang)}</span>)}</div>
            ) : null}
          </>
        )}
      </div>
    </div>
  );
}
