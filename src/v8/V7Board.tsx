/**
 * Revamp 7 Dec: the weekly board on the night skyline, with the icon rail Today · This week · How to win · Fair play (SPEC §4).
 * Today = the daily race (kr8_race_today): every row shows its ฿ saved + Rings pills. This week = the weekly board (same data as
 * before, kr8_weekly_ranking_lite): every row shows its prize. Own row: "X Rings to #N" + the prize-gate bar "32 / 50 to unlock
 * prizes" + Share ("friends can heart without joining"). How to win = the Rings v3 table in 10 seconds. Fair play = every anti-farm
 * rule with a one-line why + my personal line. Each new read is null before m314 → that section shows a quiet line.
 */
import React, { useEffect, useMemo, useState } from 'react';
import { IconRail, RailStage, RI, useRail } from './IconRail';
import { rv7Tx } from './rv7Strings';
import { gateView, mergeRules, nearMiss, racePills, type V3Rules } from './revamp7';
import * as A from './soiApi';
import { kxBoardPeek, kxBoardSave, kxRankingLite, type KxRanking } from './v5Kx';
import { boardPhoto, ensureBoardPhotos, useBoardPhotosVer } from './boardPhotos';
import { weekEnd } from './kxLogic';
import { BackIcon } from './BoardArt';

const baht = (n: number) => `฿${Math.round(n).toLocaleString('en-US')}`;
const Av: React.FC<{ photo: string | null; name: string }> = ({ photo, name }) => (
  <span className="bv7-av" style={photo ? { backgroundImage: `url('${photo}')` } : undefined}>{photo ? '' : (name || '?').charAt(0).toUpperCase()}</span>
);
function left(ms: number, th: boolean): string {
  const s = Math.max(0, Math.floor(ms / 1000)); const d = Math.floor(s / 86400), h = Math.floor(s / 3600) % 24, m = Math.floor(s / 60) % 60;
  if (d > 0) return th ? `${d} วัน ${h} ชม.` : `${d}d ${h}h`;
  if (h > 0) return th ? `${h} ชม. ${m} นาที` : `${h}h ${m}m`;
  return th ? `${m} นาที` : `${m}m`;
}

export function V7Board(props: { lang: string; myId: string | null; myName: string; myPhoto: string | null; ghost?: boolean;
  onBack: () => void; onPerson: (id: string) => void; onPost: () => void; onShareWin?: () => void }) {
  const { lang } = props; const th = lang === 'th'; const t = rv7Tx(lang);
  const ids = ['today', 'week', 'how', 'fair'];
  const [sec, setSec] = useRail('board', props.myId, ids, 'today');
  const [rules, setRules] = useState<V3Rules>(() => mergeRules(null));
  const [race, setRace] = useState<A.RaceToday | null | undefined>(undefined);
  const [week, setWeek] = useState<KxRanking | null | undefined>(() => kxBoardPeek(props.myId) || undefined);
  const [gate, setGate] = useState<A.GateMe | null>(null);
  const [fair, setFair] = useState<A.FairMe | null | undefined>(undefined);
  const [now, setNow] = useState(Date.now());
  const phv = useBoardPhotosVer();
  useEffect(() => {
    let dead = false;
    void A.v3Rules().then((r) => { if (!dead && r) setRules(mergeRules(r)); });
    void A.raceToday().then((r) => { if (!dead) setRace(r); });
    void A.gateMe().then((g) => { if (!dead) setGate(g); });
    void A.fairMe().then((f) => { if (!dead) setFair(f); });
    kxRankingLite('all').then((d) => { if (dead) return; setWeek(d); kxBoardSave(props.myId, d); void ensureBoardPhotos(d.rows); }).catch(() => { if (!dead) setWeek((w) => w || null); });
    const tk = window.setInterval(() => setNow(Date.now()), 30000);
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
  const nmW = meW && aboveW ? nearMiss(meW.rings, aboveW.rings, aboveW.rank) : null;
  const g = gateView(gate?.rings_week ?? meW?.rings ?? week?.me?.rings ?? 0, gate?.need ?? rules.seat_min_rings);
  const meR = race?.me || null;

  const items = [
    { id: 'today', label: t('today'), icon: RI.today },
    { id: 'week', label: t('thisWeek'), icon: RI.week },
    { id: 'how', label: t('howWin'), icon: RI.how },
    { id: 'fair', label: t('fair'), icon: RI.fair },
  ];
  const tbl: [string, string, string?][] = [
    [t('hwPostReel'), `+${rules.post.reel}`, t('hwPerDay', rules.post.per_day)],
    [t('hwPostPhoto'), `+${rules.post.photo}`],
    [t('hwHeart'), `+${rules.heart.member}`, t('hwHeartCap', rules.heart.pair_cap_day)],
    [t('hwVisitor'), '0', t('hwVisitorV')],
    [t('hwDaily'), `+${rules.daily_set}`, t('hwDailyV')],
    [t('hwLuck'), '+1 · +3 · +10', t('hwLuckV')],
    [t('hwBack'), `+${rules.answer_back.rings}`, t('hwBackV', rules.answer_back.max_per_answer)],
    [t('hwQ'), `+${rules.question_answers.rings}`],
    [t('hwStreak'), `+${rules.streak.d3} · +${rules.streak.d7}`, t('hwStreakV', rules.streak.d3, rules.streak.d7)],
    [t('hwInvite'), `+${rules.invite.inviter}`, t('hwInviteV', rules.invite.friend)],
    [t('hwHello'), `+${rules.hello_reply.rings}`, t('hwHelloV', rules.hello_reply.per_day)],
  ];
  const render = (s: string) => {
    if (s === 'today') return (
      <div className="bv7-pad">
        <p className="bv7-sub">{t('todayRaceP')}</p>
        {race === undefined ? <><div className="soi-skel" /><div className="soi-skel" /><div className="soi-skel" /></> : !race || !race.rows.length ? <p className="bv7-empty">{race ? t('raceEmpty') : t('soon')}</p> : race.rows.map((r) => {
          // the server's own reward per row (0 under the 2-point minimum); the rules table only when an old answer has no fields
          const pl = typeof r.rings === 'number' || typeof r.thb === 'number' ? { rings: r.rings || 0, thb: r.thb || 0 } : racePills(r.rank, rules);
          return (
            <div key={r.member.id} className={`bv7-row${r.me ? ' me' : ''}`} data-rank={r.rank}>
              <span className="n">{r.rank}</span>
              <button type="button" className="who" onClick={() => props.onPerson(r.member.id)}><Av photo={r.member.photo} name={r.member.name} />
                <span className="bv7-nm"><b>{r.me ? t('you') : r.member.name}</b><small>{t('hearts', (r.member_hearts || 0) + (r.visitor_hearts || 0))}</small></span></button>
              <span className="bv7-pills">{pl.thb ? <i className="bv7-pill thb">{baht(pl.thb)} {t('saved')}</i> : null}{pl.rings ? <i className="bv7-pill">+{pl.rings}</i> : null}</span>
            </div>
          );
        })}
        {race?.climber ? (
          <div className="bv7-row"><span className="n">↑</span><button type="button" className="who" onClick={() => props.onPerson(race.climber!.member.id)}><Av photo={race.climber.member.photo} name={race.climber.member.name} />
            <span className="bv7-nm"><b>{race.climber.member.name}</b><small>{t('climber')}</small></span></button><span className="bv7-pills"><i className="bv7-pill">+{race.climber.rings}</i></span></div>
        ) : null}
      </div>
    );
    if (s === 'week') return (
      <div className="bv7-pad">
        {week === undefined ? <><div className="soi-skel" /><div className="soi-skel" /><div className="soi-skel" /></> : !week || !rows.length ? <p className="bv7-empty">{t('weekEmpty')}</p> : (
          <>
            {rows.map((r, i) => (
              <React.Fragment key={r.user_id}>
                {i > 0 && rows[i - 1].rank <= paid && r.rank > paid ? <div className="bv7-line">{th ? 'เส้นรางวัล' : 'PRIZE LINE'}</div> : null}
                <div className={`bv7-row${r.is_me ? ' me' : ''}`} data-rank={r.rank}>
                  <span className="n">{r.rank}</span>
                  <button type="button" className="who" onClick={() => props.onPerson(r.user_id)}><Av photo={r.photo} name={r.first_name} />
                    <span className="bv7-nm"><b>{r.is_me ? t('you') : r.first_name}</b><small>{r.rings} {th ? 'ริง' : 'Rings'}</small></span></button>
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
        <div className="bv7-tbl">{tbl.map(([a, b]) => <React.Fragment key={a}><span>{a}</span><b>{b}</b></React.Fragment>)}</div>
        <ul className="bv7-lines">
          <li>{t('hwGate', rules.seat_min_rings)}</li>
          <li>{t('hwDailyS', rules.race.top_thb.map(baht).join(' / '))}</li>
          <li>{t('hwWeekS', rules.weekly_prizes.map(baht).join(' · '))}</li>
          <li>{t('hwRising', baht(rules.rising.thb), rules.rising.slots, rules.rising.rings)}</li>
          <li>{t('hwClosesS')}</li>
          <li className="dim">{t('hwZero')}</li>
        </ul>
      </div>
    );
    // founder audit 6 Dec: rows of action left, the value right (tabular), no bullets
    const fp: [string, string][] = [
      [t('fq1'), `+${rules.heart.member}`], [t('fq2'), t('fqMax', rules.heart.pair_cap_day)], [t('fq3'), '0'], [t('fq4', rules.heart.burst_n), t('fqHeld')],
      [t('fq5'), t('fqRace')], [t('fq6'), t('fqMax', rules.race.visitor_cap_per_post_day)], [t('fq7', rules.answer_back.min_chars), t('fqNoBack')], [t('fq8'), t('fqMon')],
    ];
    return (
      <div className="bv7-pad">
        <p className="bv7-sub">{t('fpSub')}</p>
        {fair ? <div className="bv7-mine" id="bv7FairMe"><small>{t('fpMine')}</small><b>{th ? fair.line_th : fair.line_en}</b></div> : null}
        <div className="bv7-tbl">{fp.map(([a, b]) => <React.Fragment key={a}><span>{a}</span><b>{b}</b></React.Fragment>)}</div>
      </div>
    );
  };
  const myLine = sec === 'today'
    ? (meR ? (meR.to_next && meR.next_rank ? t('heartsTo', Math.max(1, Math.ceil(meR.to_next / 2)), meR.next_rank) : t('hearts', Math.ceil(meR.points / 2))) : race ? t('notYet') : '')
    : (nmW ? t('ringsTo', nmW.need, nmW.rank) : meW ? `${meW.rings} ${th ? 'ริง' : 'Rings'}` : '');
  return (
    <div className="bv7" id="kxRanking" lang={th ? 'th' : 'en'} data-rv7="1">
      <div className="bv7-top">
        <button type="button" className="bv7-bk" aria-label={th ? 'กลับ' : 'Back'} onClick={props.onBack}><BackIcon /></button>
        <h1>{th ? 'อันดับประจำสัปดาห์' : 'Weekly Ranking'}</h1>
        <span className="bv7-cd" id="kxCountdown">{t('closesIn', left((sec === 'today' ? dEnd : wEnd) - now, th))}</span>
      </div>
      <IconRail items={items} cur={sec} onPick={setSec} cls="bv7" id="bv7Rail" />
      <RailStage cur={sec} render={render} railId="bv7Rail" />
      {props.ghost || !props.myId ? null : (
        <div className="bv7-pin" id="kxPin">
          <div className="bv7-you" id="kxMeRow">
            <div className="bv7-yt"><b>{sec === 'today' ? (meR && meR.rank ? `#${meR.rank}` : t('you')) : meW ? `#${meW.rank}` : t('you')}</b>{myLine ? <span className="bv7-near"> · {myLine}</span> : null}
              <div className="bv7-bar" id="bv7Gate" title={g.unlocked ? t('gateOpen') : t('gate', g.rings, g.need)} aria-label={g.unlocked ? t('gateOpen') : t('gate', g.rings, g.need)}><b style={{ width: `${g.pct}%` }} /></div>
              <small className="bv7-gl">{g.unlocked ? t('gateOpen') : t('gate', g.rings, g.need)}</small></div>
            <button type="button" className="bv7-ri" id="kxBoardCta" aria-label={th ? 'โพสต์' : 'Post'} onClick={props.onPost}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg></button>
            {props.onShareWin ? <button type="button" className="bv7-ri sec" id="kxShareWinOpen" aria-label={t('shareRow')} onClick={props.onShareWin}>{RI.share}</button> : null}
          </div>
        </div>
      )}
    </div>
  );
}
