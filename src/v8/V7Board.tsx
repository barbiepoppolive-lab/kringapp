/**
 * Revamp 7 Dec: the weekly board on the night skyline, with the icon rail Today · This week · How to win · Fair play (SPEC §4).
 * Today = the daily race (kr8_race_today): every row shows its ฿ saved + Rings pills. This week = the weekly board (same data as
 * before, kr8_weekly_ranking_lite): every row shows its prize. Own row: "X Rings to #N" + the prize-gate bar "32 / 50 to unlock
 * prizes" + Share ("friends can heart without joining"). How to win = the Rings v3 table in 10 seconds. Fair play = every anti-farm
 * rule with a one-line why + my personal line. Each new read is null before m314 → that section shows a quiet line.
 */
import { useBackLayer } from './backStack';
import { tx } from './tx';
import { RISING50_ON } from './risingName';
import { ReachBoard, type ReachRow } from './V7ReachBoard';
import { bfTx } from './boardFix';
import { PrizeTicket, ticketBadge } from './V7PrizeTicket';
import { PrizeHero, unitsOf, fmtLeft } from './V7Hero';
import { ringsOf } from './V7Earn';
import { shareMyLink } from './V7DailySet';
import { AlertsCard } from './V7Alerts';
import React, { useEffect, useLayoutEffect, useMemo, useState } from 'react';
import { IconRail, RailStage, RI, ringsNode, RingsN, RingsMark, useRail } from './IconRail';
import { goalLine, rv7Tx } from './rv7Strings';
import { gateView, mergeRules, paidPrizes, racePills, type V3Rules } from './revamp7';
import * as A from './soiApi';
import { dailyTop } from './ret10';
import { raceFromDailyTop } from './raceFallback';
import { kxBoardPeek, kxBoardSave, kxLastWeekWinners, kxRankingLite, type KxRanking } from './v5Kx';
import { boardPhoto, ensureBoardPhotos, useBoardPhotosVer } from './boardPhotos';
import { weekEnd } from './kxLogic';
import { BackIcon } from './BoardArt';
import { fairPlayText, openFairPlay } from './fairPlay';

const baht = (n: number) => `฿${Math.round(n).toLocaleString('en-US')}`;
const Av: React.FC<{ photo: string | null; name: string }> = ({ photo, name }) => (
  <span className="bv7-av" style={photo ? { backgroundImage: `url('${photo}')` } : undefined}>{photo ? '' : (name || '?').charAt(0).toUpperCase()}</span>
);

/** founder round 3: the top 3 on a podium, #1 in the middle and raised */
function Podium(props: { items: { id: string; rank: number; name: string; photo: string | null; value: React.ReactNode; prize: React.ReactNode; me: boolean }[]; onPerson: (id: string) => void }) {
  const at = (r: number) => props.items.find((x) => x.rank === r);
  return (
    <div className="bv7-pod" id="bv7Podium">
      {[2, 1, 3].map((r) => { const x = at(r); return (
        <button type="button" key={r} className={`bv7-pc p${r}${x?.me ? ' me' : ''}`} disabled={!x} onClick={() => x && props.onPerson(x.id)}>
          <span className="bv7-pav" style={x?.photo ? { backgroundImage: `url('${x.photo}')` } : undefined}>{x && !x.photo ? (x.name || '?').charAt(0).toUpperCase() : ''}<i>{r}</i></span>
          <b>{x ? x.name : '—'}</b><small>{x ? x.value : ''}</small>{x && x.prize ? <em>{x.prize}</em> : null}
        </button>
      ); })}
    </div>
  );
}

export function V7Board(props: { lang: string; myId: string | null; myName: string; myPhoto: string | null; ghost?: boolean;
  onBack: () => void; onPerson: (id: string) => void; onPost: () => void; onShareWin?: () => void;
  /** round 3: one Share button → lucky card · my Ask BKK answer · my latest Reel · my rank card (the app's own share links) */
  onShareKind?: (k: 'luck' | 'answer' | 'reel' | 'rank', rank: number | null) => void }) {
  const { lang } = props; const th = lang === 'th'; const t = rv7Tx(lang); const bf = bfTx(lang);
  const ids = ['today', 'week', 'how', 'fair'];
  const [sec, setSec] = useRail('board', props.myId, ids, 'today');
  const [rules, setRules] = useState<V3Rules>(() => mergeRules(null));
  const [race, setRace] = useState<A.RaceToday | null | undefined>(undefined);
  const [week, setWeek] = useState<KxRanking | null | undefined>(() => kxBoardPeek(props.myId) || undefined);
  const [gate, setGate] = useState<A.GateMe | null>(null);
  const [gateFr, setGateFr] = useState<A.GateFriends | null>(null);   // m334: who joined this week + Daily-set days
  const [fair, setFair] = useState<A.FairMe | null | undefined>(undefined);
  const [now, setNow] = useState(Date.now());
  const [shareOpen, setShareOpen] = useState(false);
  useBackLayer(shareOpen, () => setShareOpen(false));
  const [moreOpen, setMoreOpen] = useState(false);
  const [reach, setReach] = useState<A.ReachToday | null>(null);   // round 9: Reach of the day
  const [friends, setFriends] = useState<Record<string, number>>({});   // round 17: friends joined this week per member
  const [fcMap, setFcMap] = useState<Record<string, A.FriendSum>>({});   // round 25: this week's new friends (👥 N + up to 3 photos)
  const [lastWin, setLastWin] = useState<{ id: string; name: string; pv: string | null; thb: number }[] | null>(null);   // hotfix A: real last-week winners
  const phv = useBoardPhotosVer();
  useEffect(() => {
    let dead = false;
    void A.v3Rules().then((r) => { if (!dead && r) setRules(mergeRules(r)); });
    // 10 Dec: kr8_race_today can time out (8 s); then fill the board from the kr8_daily_top cache and try the race once more
    void A.raceToday().then(async (r) => {
      if (dead) return;
      if (r) { setRace(r); return; }
      const fb = raceFromDailyTop(await dailyTop().catch(() => null));
      if (dead) return;
      setRace(fb);
      const again = await A.raceToday();
      if (!dead && again) setRace(again);
    });
    void A.gateMe().then((g) => { if (!dead) setGate(g); });
    void A.gateFriendsMe().then((g) => { if (!dead && g && Array.isArray(g.friends)) setGateFr(g); });
    void A.fairMe().then((f) => { if (!dead) setFair(f); });
    void A.reachToday().then((r) => { if (!dead) setReach(r); });
    kxLastWeekWinners().then((x) => { if (dead || !x || !x.weekly?.length) return; void ensureBoardPhotos(x.weekly);
      setLastWin(x.weekly.filter((w) => w.amount > 0).sort((a, b) => a.rank - b.rank).slice(0, 3).map((w) => ({ id: w.user_id, name: w.first_name, pv: w.pv, thb: w.amount }))); }).catch(() => undefined);
    void A.boardFriends().then((r) => { if (!dead && r && Array.isArray(r.rows)) setFcMap(Object.fromEntries(r.rows.map((x) => { const ph = x.friends || []; return [x.user_id, { photos: ph.slice(0, 3), n: typeof x.n === 'number' ? x.n : ph.length, stayed: typeof x.stayed === 'number' ? x.stayed : ph.filter((f) => f.stayed).length }]; }))); });
    void A.rv5People('week').then((r) => { if (!dead && r) { setFriends(Object.fromEntries(r.rows.map((x) => [x.user_id, x.friends || 0]))); } });
    kxRankingLite('all').then((d) => { if (dead) return; setWeek(d); kxBoardSave(props.myId, d); void ensureBoardPhotos(d.rows); }).catch(() => { if (!dead) setWeek((w) => w || null); });
    const tk = window.setInterval(() => setNow(Date.now()), 1000);
    return () => { dead = true; window.clearInterval(tk); };
  }, []);   // eslint-disable-line react-hooks/exhaustive-deps
  const rows = useMemo(() => (week?.rows || []).map((r) => (r.photo || !r.pv ? r : { ...r, photo: boardPhoto(r.user_id, r.pv) })), [week, phv]);   // eslint-disable-line react-hooks/exhaustive-deps
  const prizes = week?.prizes?.length ? week.prizes : rules.weekly_prizes;
  const paid = week?.paid_ranks ?? prizes.length;
  const wEnd = week?.ends_at ? Date.parse(week.ends_at) || weekEnd(now) : weekEnd(now);
  const dEnd = race?.closes_at ? Date.parse(race.closes_at) : (() => { const d = new Date(now + 7 * 3600e3); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 23, 59, 59) - 7 * 3600e3; })();

  // my week line: rings, near-miss to the rank above, gate
  const meW = rows.find((r) => r.is_me) || null;
  const aboveW = meW ? rows.find((r) => r.rank === meW.rank - 1) : null;
  const g = gateView(gate?.rings_week ?? meW?.rings ?? week?.me?.rings ?? 0, gate?.need ?? rules.seat_min_rings);
  const meR = race?.me || null;

  const items = [
    { id: 'today', label: t('today'), icon: RI.today },
    { id: 'week', label: t('thisWeek'), icon: RI.week },
    { id: 'how', label: t('howWin'), icon: RI.how },
    { id: 'fair', label: t('fair'), icon: RI.fair },
  ];
  const tbl: [string, string, string?][] = [
    [t('hwVote'), '+1'], [t('hwWatch'), '+1'], [t('hwAsk'), '+3', t('hwAskV')],
    [t('hwPostReel'), `+${rules.post.reel}`, t('hwPerDay', rules.post.per_day)],
    [t('hwPostPhoto'), `+${rules.post.photo}`],
    [t('hwHeart'), `+${rules.heart.member}`, t('hwHeartCap', rules.heart.pair_cap_day)],
    // round 7 (m315, switch rv_visitor_heart): a visitor heart pays +1 when the rule is on (the rules feed says so), else race points only
    rules.heart.visitor > 0 ? [t('hwVisitor'), `+${rules.heart.visitor}`, t('hwVisitorOn')] : [t('hwVisitor'), '0', t('hwVisitorV')],
    [t('hwDaily'), `+${rules.daily_set}`, t('hwDailyV')],
    [t('hwLuck'), '+1 · +3 · +10', t('hwLuckV')],
    [t('hwBack'), `+${rules.answer_back.rings}`, t('hwBackV', rules.answer_back.max_per_answer, 20)],
    [t('hwQ'), `+${rules.question_answers.rings}`],
    [t('hwStreak'), `+${rules.streak.d3} · +${rules.streak.d7}`, t('hwStreakV', rules.streak.d3, rules.streak.d7)],
    [t('hwInvite'), `+${rules.rv5.friend || 25}`, t('hwInviteV')],
    [t('hwHello'), `+${rules.hello_reply.rings}`, t('hwHelloV', rules.hello_reply.per_day)],
    [t('hwReveal'), '+3', t('hwRevealV')],
  ];
  const rv5 = rules.rv5.on;
  const share5 = () => shareMyLink();
  // round 11 (founder): two ideas only — "people" (the score) and the "prize ticket" (50 Rings a week); one line under the tabs
  const tkNeed = gate?.need ?? rules.seat_min_rings ?? 50;
  const myRings = ringsOf(gate?.rings_week ?? meW?.rings ?? week?.me?.rings ?? 0, tkNeed);
  const wrOf = useMemo(() => Object.fromEntries(rows.map((r) => [r.user_id, r.rings || 0])) as Record<string, number>, [rows]);   // round 12: this week's Rings per member
  const wp5 = paidPrizes(prizes.length ? prizes : rules.weekly_prizes);   // round 17: the range ends at the last NON-zero prize (฿100, not ฿0)
  const minF = gate?.min_friends ?? rules.rv5.min_friends ?? 4;
  const myF = typeof gate?.friends_week === 'number' ? gate.friends_week : (props.myId ? friends[props.myId] ?? 0 : 0);
  const myFr = { have: myF, need: minF };
  const paidN = Math.min(paid, wp5.length || paid);
  // round 17: a weekly prize needs 50+ Rings AND minF friends joined; show only what is missing
  // round 21: icons only — null once qualified
  // round 23 (founder): one number, Kring Rings; one-line headlines
  /** 4 circles: this week's new friends (bright = stayed 3 task days); before the server sends photos, the stayed count as plain circles */
  const fcOf = (id: string | null | undefined): A.FriendSum => (id && fcMap[id]) || { photos: [], n: id ? friends[id] ?? 0 : 0, stayed: id ? friends[id] ?? 0 : 0 };
  const myFc0: A.FriendSum = props.myId && fcMap[props.myId] ? fcMap[props.myId] : { photos: [], n: myF + (gate?.friends_pending ?? 0), stayed: myF };
  const myFc: A.FriendSum = typeof gate?.friends_week === 'number' ? { ...myFc0, stayed: gate.friends_week } : myFc0;   // the gate's own count wins
  const friendR = rules.rv5.friend || 25;
  const left = (end: number) => { const h = Math.max(1, Math.ceil((end - now) / 3600e3)); return h >= 48 ? t('tDays', Math.ceil(h / 24)) : t('tHrs', h); };
  /** the member's own bottom bar: "33 Rings · 1 friend = +25 → #3" (live), "Hold #1 · 2h left today" once on top */
  const nudge = (all: { rank: number; score: number; me: boolean }[], myRank: number | null, mine: number, week: boolean, qualified: boolean, stayed: number) => {
    // round 25 (founder): lead with the unlimited reward; never "4 friends"; a short unlock line when a prize waits on friends
    const lead = t('bdEvery', friendR);
    if (week && !qualified && myRank != null && myRank <= paidN && wp5[myRank - 1]) return <>{lead}<small className="rb7-ysub">{t('bdUnlock', Math.max(1, minF - stayed), baht(wp5[myRank - 1]))}</small></>;
    if (myRank === 1 && (!week || qualified)) return <>{lead}<small className="rb7-ysub">{t(week ? 'bdHoldW' : 'bdHold', left(week ? wEnd : dEnd))}</small></>;
    const to = 1 + all.filter((x) => !x.me && x.score > mine + friendR).length;
    return <>{lead}<small className="rb7-ysub">{t('bdNudge', mine, friendR, to)}</small></>;
  };
  /** pinned "You" bar: ONE most useful gap line */
  const gapOf = (all: { rank: number; score: number; me: boolean }[], myRank: number | null, mine: number, week: boolean): React.ReactNode => {
    if (myRank == null) return null;
    const prizeAt = (r: number) => (week ? wp5[r - 1] || 0 : rules.race.top_thb[r - 1] || 0);
    if (myRank === 1) return t(week ? 'bdHoldW' : 'bdHold', left(week ? wEnd : dEnd));
    const above = all.find((x) => x.rank === myRank - 1); if (!above) return null;
    const need = Math.max(1, above.score - mine + 1); const pz = prizeAt(myRank - 1);
    return <><RingsMark />{pz > 0 ? t('lbToPrize', need, baht(pz)) : t('lbToRank', need, myRank - 1)}</>;
  };
  // round 25: the headline always fits one line — shrink the font a little, never cut it
  useLayoutEffect(() => {
    const e = document.getElementById('bv7One'); if (!e) return;
    let f = 15; e.style.fontSize = `${f}px`;
    while (e.scrollWidth > e.clientWidth + 1 && f > 10) { f -= 0.5; e.style.fontSize = `${f}px`; }
  });
  const render5 = (s: string): React.ReactNode => {
    if (s === 'today') {
      const rr: ReachRow[] = (race?.rows || []).map((r) => { const pl = typeof r.rings === 'number' || typeof r.thb === 'number' ? { rings: r.rings || 0, thb: r.thb || 0 } : racePills(r.rank, rules);
        return { id: r.member.id, rank: r.rank, name: r.member.name, photo: r.member.photo, people: r.points, thb: pl.thb || (r.rank <= 3 ? rules.race.top_thb[r.rank - 1] || 0 : 0), rings: pl.rings, me: r.me,   // round 21b: ฿60/30/20 always on 1–3
          wr: r.me ? myRings.have : wrOf[r.member.id] ?? null, fc: fcOf(r.member.id) }; });   // round 23: people = Rings today
      const me = rr.find((x) => x.me) || (race?.me && race.me.rank ? { id: props.myId || 'me', rank: race.me.rank, name: props.myName, photo: props.myPhoto, people: race.me.points, thb: 0, rings: 0, me: true } : null);
      const dn = nudge(rr.map((x) => ({ rank: x.rank, score: x.people, me: x.me })), me?.rank ?? null, me?.people ?? race?.me?.points ?? 0, false, true, 0);
      return <div className="bv7-pad rb7-pad"><ReachBoard lang={lang} rows={rr} paid={3} visibleTo={10} scope="day" hero={<PrizeHero lang={lang} kind="day" prizes={rules.race.top_thb} end={dEnd} now={now} info={bf('ptsCap')} />} lineLabel={t('bdLineDay')} fillUnder={rr.length < 6} rules={rules} myFriends={myFr} onPerson={props.onPerson} me={props.ghost ? null : me} nudge={dn} myFc={myFc} gapLine={gapOf(rr.map((x) => ({ rank: x.rank, score: x.people, me: x.me })), me?.rank ?? null, me?.people ?? race?.me?.points ?? 0, false)}
        emptyText={t('bdEmpty')} onShare={share5} loading={race === undefined} myRings={myRings} need={tkNeed}
        seatThb={rules.race.top_thb} pts={rules.rv5} lastWin={lastWin ? lastWin.map((w) => ({ id: w.id, name: w.name, thb: w.thb, photo: w.pv ? boardPhoto(w.id, w.pv) : null })) : null} /></div>;
    }
    if (s === 'week') {
      const wr: ReachRow[] = rows.map((r) => ({ id: r.user_id, rank: r.rank, name: r.first_name, photo: r.photo, people: r.rings || 0,   // round 23: ranked by Rings
        thb: r.rank <= paidN ? (wp5[r.rank - 1] || 0) : 0, rings: 0, me: r.is_me, move: r.move, isNew: r.is_new, wr: r.rings || 0,
        fc: r.is_me ? myFc : fcOf(r.user_id) }));
      for (const x of wr) x.needs = (x.fc?.stayed ?? 0) < minF;
      const me = wr.find((x) => x.me) || null;
      const myStayed = myFc.stayed;
      const wn = nudge(wr.map((x) => ({ rank: x.rank, score: x.people, me: x.me })), me?.rank ?? null, me?.people ?? myRings.have, true, myStayed >= minF, myStayed);
      return <div className="bv7-pad rb7-pad"><ReachBoard lang={lang} rows={wr} paid={paidN} visibleTo={paidN} scope="week" hero={<PrizeHero lang={lang} kind="week" prizes={wp5} end={wEnd} now={now} />} lineLabel={t('bdLineWeek', paidN)} fillUnder={wr.length < paidN} rules={rules} myFriends={myFr} onPerson={props.onPerson} me={props.ghost ? null : me} week nudge={wn} myFc={myFc} gapLine={gapOf(wr.map((x) => ({ rank: x.rank, score: x.people, me: x.me })), me?.rank ?? null, me?.people ?? myRings.have, true)}
        emptyText={t('bdEmpty')} onShare={share5} loading={week === undefined} myRings={myRings} need={tkNeed}
        seatThb={wp5} pts={rules.rv5} frChip={frChip} lastWin={lastWin ? lastWin.map((w) => ({ id: w.id, name: w.name, thb: w.thb, photo: w.pv ? boardPhoto(w.id, w.pv) : null })) : null} /></div>;
    }
    const fp5: string[] = [t('fs1', rules.heart.member), t('fs2', rules.heart.pair_cap_day), t('fs3'), t('fs4', rules.heart.burst_n), t('fs7', rules.answer_back.min_chars), t('fs8')];
    return (
      <div className="bv7-pad">
        {/* 8 Dec one-build: the earn list and the prizes in words (the three tiny icon cards led nowhere readable) */}
        <p className="bv7-sub">{t('hwSub')}</p>
        <div className="bv7-tbl">{tbl.map(([a, b, c]) => <React.Fragment key={a}><span>{a}{c ? <small>{c}</small> : null}</span><b>{ringsNode(b)}</b></React.Fragment>)}</div>
        <div className="bv7-sum" id="bv7Prizes">
          <div className="bv7-sb"><h4>{t('hwH1')}</h4><p>{t('hwH1V', rules.rv5.min_friends || 4, rules.rv5.friend || 25, rules.seat_min_rings || 50)}</p></div>
          <div className="bv7-sb"><h4>{t('hwH2')}</h4><p>{t('hwTop10')}</p><p>{t('hwTop3', rules.race.top_thb.map(baht).join(' / '))}</p></div>
          <div className="bv7-sb"><h4>{t('hwH3')}</h4>
            <ol className="bv7-pz">{rules.weekly_prizes.filter((v) => v > 0).map((v, i) => <li key={i}><span>#{i + 1}</span><b>{baht(v)}</b></li>)}</ol></div>
          {RISING50_ON ? <div className="bv7-sb"><h4>{t('hwH4', rules.rising.rings)}</h4><p>{t('hwH4V', baht(rules.rising.thb), rules.rising.slots, rules.rising.rings)}</p></div> : null /* patch13: Rising 50 is over */}
          <div className="bv7-sb"><h4>{t('hwH5')}</h4><p>{t('hwH5V')}</p></div>
        </div>
        <h4 className="er7-fph">{t('fair')}</h4>
        <p className="bv7-fpl" id="bv7FairBlock">{fairPlayText(lang).short}</p>
        <ul className="bv7-fs" id="bv7FairRules">{fp5.map((a) => <li key={a}>{ringsNode(a)}</li>)}</ul>
        <button type="button" className="bv7-fpread" id="bv7FairRead" onClick={openFairPlay}>{fairPlayText(lang).read}</button>
      </div>
    );
  };
  const render = (s: string) => {
    if (rv5) return render5(s);
    if (s === 'today') return (
      <div className="bv7-pad">
        <AlertsCard lang={lang} uid={props.myId} where="board" />
        <p className="bv7-sub">{t('todayRaceP')}</p>
        {/* round 9: Reach of the day — top 3 by real views from outside Kring today, and my own count */}
        {reach?.on ? (
          <div className="bv7-reach" id="bv7Reach">
            <div className="bv7-rh"><b>{t('rtH')}</b><span>{t('rtMe', reach.views)}</span></div>
            {reach.top.length ? (
              <div className="bv7-rt">{reach.top.map((x) => (
                <span key={x.rk} className={x.me ? 'me' : ''}><i className="n">{x.rk}</i><Av photo={x.photo} name={x.name} /><b>{x.me ? t('you') : x.name}</b>
                  <small>{t('rtViews', x.views)}</small><em><RingsN n={x.rings} /></em></span>
              ))}</div>
            ) : <p className="bv7-rempty">{t('rtEmpty')}</p>}
          </div>
        ) : null}
        {race === undefined ? <><div className="soi-skel" /><div className="soi-skel" /><div className="soi-skel" /></> : !race || !race.rows.length ? <p className="bv7-empty">{race ? t('raceEmpty') : t('soon')}</p> : (() => {
          const pill = (r: A.RaceRow) => (typeof r.rings === 'number' || typeof r.thb === 'number' ? { rings: r.rings || 0, thb: r.thb || 0 } : racePills(r.rank, rules));
          const hearts = (r: A.RaceRow) => t('hearts', (r.member_hearts || 0) + (r.visitor_hearts || 0));
          return (<>
            <Podium onPerson={props.onPerson} items={race.rows.filter((r) => r.rank <= 3).map((r) => ({ id: r.member.id, rank: r.rank, name: r.me ? t('you') : r.member.name, photo: r.member.photo, value: hearts(r),
              prize: <>{pill(r).thb ? t('wonRow', pill(r).thb) : null}{pill(r).thb && pill(r).rings ? ' · ' : null}{pill(r).rings ? <RingsN n={pill(r).rings} /> : null}</>, me: r.me }))} />
            {race.rows.filter((r) => r.rank > 3).map((r) => { const pl = pill(r); return (
              <div key={r.member.id} className={`bv7-row${r.me ? ' me' : ''}`} data-rank={r.rank}>
                <span className="n">{r.rank}</span>
                <button type="button" className="who" onClick={() => props.onPerson(r.member.id)}><Av photo={r.member.photo} name={r.member.name} />
                  <span className="bv7-nm"><b>{r.me ? t('you') : r.member.name}</b><small>{hearts(r)}</small></span></button>
                <span className="bv7-pills">{pl.thb ? <i className="bv7-pill thb">{t('wonRow', pl.thb)}</i> : null}{pl.rings ? <i className="bv7-pill"><RingsN n={pl.rings} /></i> : null}</span>
              </div>
            ); })}
          </>);
        })()}
        {race?.climber ? (
          <div className="bv7-row"><span className="n">↑</span><button type="button" className="who" onClick={() => props.onPerson(race.climber!.member.id)}><Av photo={race.climber.member.photo} name={race.climber.member.name} />
            <span className="bv7-nm"><b>{race.climber.member.name}</b><small>{t('climber')}</small></span></button><span className="bv7-pills"><i className="bv7-pill"><RingsN n={race.climber.rings} /></i></span></div>
        ) : null}
      </div>
    );
    if (s === 'week') return (
      <div className="bv7-pad">
        <AlertsCard lang={lang} uid={props.myId} where="board" />
        {week === undefined ? <><div className="soi-skel" /><div className="soi-skel" /><div className="soi-skel" /></> : !week || !rows.length ? <p className="bv7-empty">{t('weekEmpty')}</p> : (
          <>
            <Podium onPerson={props.onPerson} items={rows.filter((r) => r.rank <= 3).map((r) => ({ id: r.user_id, rank: r.rank, name: r.is_me ? t('you') : r.first_name, photo: r.photo,
              value: <RingsN n={r.rings} plus={false} />, prize: prizes[r.rank - 1] ? baht(prizes[r.rank - 1]) : '', me: r.is_me }))} />
            {rows.map((r, i) => r.rank <= 3 ? null : (
              <React.Fragment key={r.user_id}>
                {i > 0 && rows[i - 1].rank <= paid && r.rank > paid ? <div className="bv7-line">{t('prizeLine')}</div> : null}
                <div className={`bv7-row${r.is_me ? ' me' : ''}`} data-rank={r.rank}>
                  <span className="n">{r.rank}</span>
                  <button type="button" className="who" onClick={() => props.onPerson(r.user_id)}><Av photo={r.photo} name={r.first_name} />
                    <span className="bv7-nm"><b>{r.is_me ? t('you') : r.first_name}</b><small><RingsN n={r.rings} plus={false} /></small></span></button>
                  {r.rank <= paid && prizes[r.rank - 1] ? <span className="bv7-pills"><i className={`bv7-pill thb${r.rings < rules.seat_min_rings ? ' dim' : ''}`}>{baht(prizes[r.rank - 1])}</i></span> : null}
                </div>
              </React.Fragment>
            ))}
          </>
        )}
      </div>
    );
    if (s === 'how') return (
      <div className="bv7-pad">
        <p className="bv7-sub">{t('hwSub')}</p>
        <div className="bv7-tbl">{tbl.map(([a, b, c]) => <React.Fragment key={a}><span>{a}{c ? <small>{c}</small> : null}</span><b>{ringsNode(b)}</b></React.Fragment>)}</div>
        {/* round 5 (Thai user test): one topic per block with a short heading; weekly prizes as a 2-column list */}
        <div className="bv7-sum" id="bv7Prizes">
          <div className="bv7-sb"><h4>{t('hwH1')}</h4><p>{t('hwH1V', rules.rv5.min_friends || 4, rules.rv5.friend || 25, rules.seat_min_rings || 50)}</p></div>
          <div className="bv7-sb"><h4>{t('hwH2')}</h4><p>{t('hwTop10')}</p><p>{t('hwTop3', rules.race.top_thb.map(baht).join(' / '))}</p></div>
          <div className="bv7-sb"><h4>{t('hwH3')}</h4>
            <ol className="bv7-pz">{rules.weekly_prizes.map((v, i) => <li key={i}><span>#{i + 1}</span><b>{baht(v)}</b></li>)}</ol></div>
          {RISING50_ON ? <div className="bv7-sb"><h4>{t('hwH4', rules.rising.rings)}</h4><p>{t('hwH4V', baht(rules.rising.thb), rules.rising.slots, rules.rising.rings)}</p></div> : null /* patch13: Rising 50 is over */}
          <div className="bv7-sb"><h4>{t('hwH5')}</h4><p>{t('hwH5V')}</p></div>
          <div className="bv7-sb" id="bv7FairBlock"><h4>{fairPlayText(lang).title}</h4><p>{fairPlayText(lang).short}</p>
            <button type="button" className="bv7-fpread" id="bv7FairRead" onClick={openFairPlay}>{fairPlayText(lang).read}</button></div>
          <p className="bv7-sb dim">{t('hwZero')}</p>
        </div>
      </div>
    );
    // founder audit 6 Dec: rows of action left, the value right (tabular), no bullets
    // round 5 (Thai user test): every Fair play rule is one full plain sentence (no label + number)
    const fp: string[] = [
      t('fs1', rules.heart.member), t('fs2', rules.heart.pair_cap_day), t('fs3'), t('fs4', rules.heart.burst_n),
      rules.heart.visitor > 0 ? t('fs5on', rules.heart.visitor, 10) : t('fs5'), t('fs6', rules.race.visitor_cap_per_post_day), t('fs7', rules.answer_back.min_chars), t('fs8'),
    ];
    return (
      <div className="bv7-pad">
        <p className="bv7-sub">{t('fpSub')}</p>
        {fair ? <p className="bv7-mine7" id="bv7FairMe">{(th ? fair.line_th : lang === 'en' ? fair.line_en : t('fairMe', fair.counted, fair.held)).split(/(\d+)/).map((x, i) => (/^\d+$/.test(x) ? <b key={i}>{x}</b> : x))}</p> : null}
        <ul className="bv7-fs" id="bv7FairRules">{fp.map((a) => <li key={a}>{ringsNode(a)}</li>)}</ul>
      </div>
    );
  };
  const sec5 = sec === 'fair' ? 'how' : sec;
  const tkOn = !props.ghost && !!props.myId && sec5 === 'week';   // prize entry is a weekly thing: only on This week
  const tkN = gateFr ? gateFr.friends.filter((f) => f.active).length : myF;
  // 11 Dec: members kept asking admin if their friends finished the tasks — show the count on the board itself,
  // tapping the chip opens More on the prize ticket (More itself stays collapsed by default: it overlays the board)
  const frKnown = !props.ghost && !!props.myId && (!!gate || !!gateFr);
  const openTicket = () => {
    setMoreOpen(true);
    window.setTimeout(() => { try { document.getElementById('bv7Ticket')?.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch { /* */ } }, 60);
  };
  const frChip = frKnown ? (
    <button type="button" className={`lb8-fr${tkN >= minF ? ' ok' : ''}`} id="bv7FrChip" onClick={openTicket}
      aria-label={th ? `เพื่อน ${Math.min(tkN, minF)}/${minF}` : tx("Friends {0}/{1}", Math.min(tkN, minF), minF)}>
      {th ? 'เพื่อน' : tx('Friends')} {Math.min(tkN, minF)}/{minF}{tkN >= minF ? ' ✓' : ''}
    </button>
  ) : null;
  const myLine = sec === 'today'
    ? (meR ? (meR.to_next && meR.next_rank ? t('heartsTo', Math.max(1, Math.ceil(meR.to_next / 2)), meR.next_rank) : t('hearts', Math.ceil(meR.points / 2))) : race ? t('notYet') : '')
    : (meW ? goalLine(lang, meW.rings, g.need, aboveW ? { rings: aboveW.rings, rank: aboveW.rank } : null) || t('ringsU', meW.rings) : '');
  return (
    <div className="bv7" id="kxRanking" lang={lang} data-rv7="1">
      <div className="bv7-top">
        <button type="button" className="bv7-bk" aria-label={t('back')} onClick={props.onBack}><BackIcon /></button>
        <h1>{t('rankingH')}</h1>
        {sec === 'today' || sec === 'week' ? null /* 8 Dec: the prize hero carries the countdown; no second timer in the header */ : <span className="bv7-cd" id="kxCountdown" role="timer"><i className="bv7-live" aria-hidden="true" />{t('liveCd')} <b>{fmtLeft((sec === 'today' ? dEnd : wEnd) - now, unitsOf(lang))}</b></span>}
      </div>
      {rv5 ? (
        /* round 10 (founder-approved top): Today · This week · How to win */
        <>
          <div className="rb7-tabs" role="tablist" id="bv7Rail">
            {([['today', t('bdToday')], ['week', t('bdWeek')]] as const).map(([k, l]) => (
              <button type="button" key={k} role="tab" data-s={k} aria-selected={sec5 === k} className={sec5 === k ? 'on' : ''} onClick={() => { setSec(k); setMoreOpen(false); }}>{l}</button>
            ))}
          </div>
          {/* 9 Dec balanced v3: How to win and Fair play live behind ONE small "More" row (one tap opens it) */}
          <div className={`bm9${moreOpen ? ' open' : ''}`} id="bv7More">
            <button type="button" className="bm9-h" id="bv7MoreBtn" aria-expanded={moreOpen} onClick={() => setMoreOpen(!moreOpen)}>
              <span>{th ? 'เพิ่มเติม' : tx('More')}</span>{tkOn ? <em className={`bm9-n${tkN >= minF ? ' ok' : ''}`} id="bv7MoreBadge">{ticketBadge(tkN, minF)}</em> : null}<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
            </button>
            <div className="bm9-b" hidden={!moreOpen}>
              {/* 10 Dec (founder-approved): the prize entry lives here, inside More — never a "you need 4 friends" strip on the board */}
              {tkOn ? <PrizeTicket lang={lang} minF={minF} friendR={friendR} friends={gateFr ? gateFr.friends : null} activeN={myF} pendingN={gate?.friends_pending ?? 0} onInvite={share5} /> : null}
              <button type="button" role="tab" data-s="how" aria-selected={sec5 === 'how'} className={sec5 === 'how' ? 'on' : ''} onClick={() => { setSec('how'); setMoreOpen(false); }}>{t('howWin')}</button>
              <button type="button" role="tab" data-s="fair" aria-selected={false} id="bv7FairTab" onClick={() => { setMoreOpen(false); openFairPlay(); }}>{t('fair')}</button>
            </div>
          </div>
          <div className="rb7-stage" key={sec5}>{render(sec5)}</div>
        </>
      ) : <>
      <IconRail items={items} cur={sec} onPick={setSec} cls="bv7" id="bv7Rail" />
      <RailStage cur={sec} render={render} railId="bv7Rail" />
      </>}
      {props.ghost || !props.myId || rv5 ? null : (
        <div className="bv7-pin" id="kxPin">
          <div className="bv7-you" id="kxMeRow">
            <div className="bv7-yt"><b>{sec === 'today' ? (meR && meR.rank ? `#${meR.rank}` : t('you')) : meW ? `#${meW.rank}` : t('you')}</b>{myLine ? <span className="bv7-near"> · {myLine}</span> : null}
              <div className="bv7-bar" id="bv7Gate" title={g.unlocked ? t('gateOpen') : t('gate', g.rings, g.need)} aria-label={g.unlocked ? t('gateOpen') : t('gate', g.rings, g.need)}><b style={{ width: `${g.pct}%` }} /></div>
              </div>
            {props.onShareKind || props.onShareWin ? <button type="button" className="bv7-ri" id="kxShareWinOpen" aria-label={t('shareH')} onClick={() => (props.onShareKind ? setShareOpen(true) : props.onShareWin?.())}>{RI.share}</button> : null}
          </div>
        </div>
      )}
      {shareOpen && props.onShareKind ? (
        <div className="pv7-layer" lang={lang}>
          <div className="pv7-shade" onClick={() => setShareOpen(false)} />
          <div className="pv7-sheet rv7-grow" id="bv7ShareSheet" role="dialog" aria-label={t('shareH')}>
            <h3>{t('shareH')}</h3>
            {([['luck', t('shLuck'), RI.luck], ['answer', t('shAnswer'), RI.qs], ['reel', t('shReel'), RI.cam], ['rank', t('shRank'), RI.week]] as const).map(([k, label, ic]) => (
              <button type="button" key={k} className="bv7-shrow" data-share={k} onClick={() => { setShareOpen(false); props.onShareKind?.(k, meW?.rank ?? null); }}>
                <i>{ic}</i><span>{label}</span>{RI.share}
              </button>
            ))}
            <p className="pv7-note">{t('shareRow')}</p>
          </div>
        </div>
      ) : null}
    </div>
  );
}
