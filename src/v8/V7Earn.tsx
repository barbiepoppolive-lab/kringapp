/**
 * Round 10 (founder): the full earning list in three short sections, shared by Today's quests and How to win.
 *   1 · Bring people in = your score  (view 1 · visitor heart 2 · friend joins 25, today's people, Share)
 *   2 · Rings unlock prizes (50 a week) (every Ring task with its +N, the 50-Ring bar)
 *   3 · Bonuses (collapsed by default): daily top 3 baht + top 10 bonus Rings, weekly top 8 ladder, 3 friends in, Rising 50
 * Icons and +N chips, no paragraphs. Numbers come from the rules feed (kr8_rv_rules).
 */
import React, { useState } from 'react';
import { RingsN, ringsNode } from './IconRail';
import type { V3Rules } from './revamp7';
import { rv7Tx } from './rv7Strings';

const baht = (n: number) => `฿${Math.round(n).toLocaleString('en-US')}`;
const S = (d: React.ReactNode) => <svg viewBox="0 0 24 24" aria-hidden="true">{d}</svg>;
const IcView = S(<><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" /><circle cx="12" cy="12" r="3" /></>);
const IcHeart = S(<path d="M12 20s-7-4.4-7-10a4 4 0 017-2.6A4 4 0 0119 10c0 5.6-7 10-7 10z" />);
const IcFriend = S(<><circle cx="9" cy="8" r="3.5" /><path d="M3 20c0-3.5 2.7-6 6-6s6 2.5 6 6M18 8v6M15 11h6" /></>);
const IcShare = S(<path d="M7 17L17 7M9 7h8v8" />);

export function EarnPeople(props: { lang: string; rules: V3Rules; today?: number | null; onShare: () => void; children?: React.ReactNode }) {
  const t = rv7Tx(props.lang); const r = props.rules.rv5;
  return (
    <section className="er7" id="earnPeople">
      <h4>{t('ernS1')}</h4>
      <div className="er7-tiles">
        {[[r.view, t('ernView'), IcView], [r.vheart, t('ernVheart'), IcHeart], [r.friend, t('ernFriend'), IcFriend]].map(([n, l, ic], i) => (
          <div key={i} className="er7-tile"><i>{ic as React.ReactNode}</i><b>{n as number}</b><small>{l as string}</small></div>
        ))}
      </div>
      <div className="er7-sharerow">
        {typeof props.today === 'number' ? <span>{t('ernToday', props.today)}</span> : <span />}
        <button type="button" className="er7-share" onClick={props.onShare}>{IcShare}{t('share')}</button>
      </div>
      {props.children}
    </section>
  );
}

export function EarnRingsHead(props: { lang: string; rules: V3Rules; rings?: number | null }) {
  const t = rv7Tx(props.lang); const need = props.rules.seat_min_rings || 50;
  const have = Math.max(0, props.rings ?? 0);
  return (
    <div className="er7-rh" id="earnRings">
      <h4>{t('ernS2', need)}</h4>
      {typeof props.rings === 'number' ? <>
        <div className="er7-gate"><i style={{ width: `${Math.min(100, Math.round((have * 100) / need))}%` }} /></div>
        <small className="er7-gl">{t('ernGate', Math.min(have, need), need)}</small>
      </> : null}
    </div>
  );
}

/** How to win: every Ring task with its +N (Today's quests shows the same tasks as rows with progress) */
export function EarnRingChips(props: { lang: string; rules: V3Rules }) {
  const t = rv7Tx(props.lang); const r = props.rules;
  const chips: [string, string][] = [
    [t('hwDaily'), `+${r.daily_set}`], [t('hwPostReel'), `+${r.post.reel}`], [t('hwPostPhoto'), `+${r.post.photo}`],
    [t('hwBack'), `+${r.answer_back.rings}`], [t('hwHeart'), `+${r.heart.member}`], [t('hwLuck'), '+1 · +3 · +10'],
    [t('hwStreak'), `+${r.streak.d3} · +${r.streak.d7}`], [t('hwInvite'), `+${r.invite.inviter}`], [t('ernFirstPost'), `+${r.invite.first_post}`],
  ];
  return <div className="er7-chips">{chips.map(([a, b]) => <span key={a} className="er7-chip">{a}<b>{ringsNode(b)}</b></span>)}</div>;
}

export function EarnBonuses(props: { lang: string; rules: V3Rules; open?: boolean }) {
  const t = rv7Tx(props.lang); const r = props.rules;
  const [open, setOpen] = useState(!!props.open);
  return (
    <section className={`er7 er7-bon${open ? ' open' : ''}`} id="earnBonuses">
      <button type="button" className="er7-fold" aria-expanded={open} onClick={() => setOpen(!open)}>
        <h4>{t('ernS3')}</h4><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
      </button>
      {open ? (
        <div className="er7-bb">
          <div className="er7-br"><span>{t('ernDaily')}</span><b>{r.race.top_thb.map(baht).join(' · ')}</b></div>
          <div className="er7-br"><span>{t('ernDaily10')}</span><b>{ringsNode(r.race.top_rings.slice(0, 3).map((x) => `+${x}`).join(' · ') + ' …')}</b></div>
          <div className="er7-br"><span>{t('ernWeekly', r.weekly_prizes.length)}</span></div>
          <ol className="er7-pz">{r.weekly_prizes.map((v, i) => <li key={i}><small>#{i + 1}</small><b>{baht(v)}</b></li>)}</ol>
          {r.reach.on ? <div className="er7-br"><span>{t('ernFriends3', r.reach.friends3_n)}</span><b><RingsN n={r.reach.friends3} /></b></div> : null}
          <div className="er7-br"><span>{t('ernRising', r.rising.slots, r.rising.rings)}</span><b>{baht(r.rising.thb)}</b></div>
        </div>
      ) : null}
    </section>
  );
}
