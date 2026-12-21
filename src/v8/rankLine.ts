/**
 * "Your rank" card, variant B (founder 2-3 Dec, mock rank_strip_mock/recommended_B_*): one line "You're #N · <score>", the gap line
 * under it ("<n> Rings to #M · ฿X"), a thin bar and a rank coin on the member's own photo (podium colours: #1 gold, #2 blue, #3 rose,
 * others purple). Three states on every board: (a) in a prize spot, (b) ranked below the prizes, (c) not on the board yet.
 * Every number comes from the server (kr8_weekly_ranking gap / kr8_rules_v3_me / kr8_rising50). One language at a time:
 * Thai mode = Thai only, every other mode = English only. Pure functions (tested in rankLine.test.ts).
 */
import { tx } from './tx';
import { fmtN } from './kxLogic';
import type { KxConnMe, KxGap, KxRanking, KxRising50 } from './v5Kx';

/** a piece of a line: plain text, or a prize amount (always gold) */
export type RankPart = string | { pz: string };
export type CoinTone = 'gold' | 'blue' | 'rose' | 'mid';
export interface RankLine {
  /** a = in a prize spot · b = ranked below the prizes · c = not on the board yet */
  state: 'a' | 'b' | 'c';
  /** finer reason (gap state, 'review', 'won', 'old', …) for tests and data-state */
  key: string;
  coin: number | null;
  tone: CoinTone;
  l1: RankPart[];
  l2: RankPart[];
  /** bar 0-100, null = no bar */
  pct: number | null;
  gold?: boolean;
}

const th = (lang: string) => lang === 'th';
const baht = (n: number) => `฿${fmtN(n)}`;
export const coinTone = (rank: number | null | undefined): CoinTone => (rank === 1 ? 'gold' : rank === 2 ? 'blue' : rank === 3 ? 'rose' : 'mid');
const clampPct = (p: number) => Math.max(4, Math.min(100, Math.round(p)));
const rings = (lang: string, n: number) => (th(lang) ? `${fmtN(n)} ริง` : `${fmtN(n)} ${n === 1 ? 'Ring' : 'Rings'}`);
/** plain text of a line (tests, aria-label) */
export const partsText = (p: RankPart[]): string => p.map((x) => (typeof x === 'string' ? x : x.pz)).join('');

/** shared lines */
const youAre = (lang: string, rank: number, rest: RankPart[]): RankPart[] => [th(lang) ? `คุณอยู่อันดับ ${rank} · ` : tx("You’re #{0} · ", rank), ...rest];
const spot = (lang: string, prize: number): RankPart[] => (th(lang) ? ['ที่นั่ง ', { pz: baht(prize) }] : [{ pz: baht(prize) }, ' spot']);
const notOnBoard = (lang: string) => [th(lang) ? 'ยังไม่ติดบอร์ด' : tx('Not on the board yet')];
/** founder rule: the prize always shows. State (c) ends with the board's top prize from the live settings, in gold. */
const upTo = (lang: string, top: number | null | undefined): RankPart[] => (top && top > 0 ? [th(lang) ? ' · รับสูงสุด ' : tx(' · up to '), { pz: baht(top) }] : []);

// ───────────── Weekly ─────────────
/** Weekly board, from the server's gap (kr8_rank_gap: top / paid / floor / board / far / off). */
export function weeklyLine(lang: string, gap: KxGap | null | undefined, mine: KxRanking['mine'] | null | undefined, top?: number | null): RankLine {
  const T = th(lang);
  const g = gap;
  if (!g || !g.rank) {
    const l2 = mine && mine.pending > 0 ? (T ? 'กำลังตรวจ · ปกติ < 2 ชม.' : tx('In review · usually < 2 h'))
      : mine && mine.live > 0 ? (T ? 'ได้ริงแรกก็ติดบอร์ดแล้ว' : tx('Your first Ring gets you in'))
        : (T ? 'โพสต์คลิปแรกก็ติดบอร์ดแล้ว' : tx('Your first Reel gets you in'));
    return { state: 'c', key: mine && mine.pending > 0 ? 'review' : 'none', coin: null, tone: 'mid', l1: notOnBoard(lang), l2: [l2, ...upTo(lang, top)], pct: null };
  }
  const rk = g.rank, t = g.target, tone = coinTone(rk);
  const toRank = (need: number, to: number, prize: number): RankPart[] => [T ? `อีก ${fmtN(need)} ริงถึงอันดับ ${to}` : tx("{0} to #{1}", rings(lang, need), to), ...(prize > 0 ? [' · ', { pz: baht(prize) }] : [])];
  if (g.state === 'top') {
    const l1 = g.prize_now > 0 ? youAre(lang, 1, spot(lang, g.prize_now)) : youAre(lang, 1, [rings(lang, g.rings)]);
    const d = g.behind?.diff ?? 0;
    const l2 = d > 0 ? (T ? `นำอันดับ 2 อยู่ ${fmtN(d)} ริง` : tx("{0} ahead of #2", rings(lang, d))) : (T ? 'อันดับ 1 ของบอร์ด' : tx('Top of the board'));
    return { state: 'a', key: 'top', coin: 1, tone, l1, l2: [l2], pct: 100, gold: true };
  }
  if (g.state === 'paid' && t) {
    return { state: 'a', key: 'paid', coin: rk, tone, l1: youAre(lang, rk, spot(lang, g.prize_now)), l2: toRank(t.need, t.rank, t.prize),
      pct: clampPct((g.rings * 100) / Math.max(1, g.rings + t.need)) };
  }
  if (g.state === 'floor' && t) {
    // in a prize seat by rank, but under the weekly minimum (25 Rings): the seat is not yours yet
    const l2: RankPart[] = T ? [`อีก ${fmtN(t.need)} ริงถึงที่นั่ง `, { pz: baht(t.prize) }] : [`${rings(lang, t.need)} to a `, { pz: baht(t.prize) }, ' spot'];
    return { state: 'a', key: 'floor', coin: rk, tone, l1: youAre(lang, rk, [rings(lang, g.rings)]), l2, pct: clampPct((g.rings * 100) / Math.max(1, g.floor)) };
  }
  // below the prize spots (board / far): the gap to the lowest prize seat
  const l1 = youAre(lang, rk, [rings(lang, g.rings)]);
  if (t) return { state: 'b', key: g.state, coin: rk, tone, l1, l2: toRank(t.need, t.rank, t.prize), pct: clampPct((g.rings * 100) / Math.max(1, g.rings + t.need)) };
  return { state: 'b', key: g.state, coin: rk, tone, l1, l2: [], pct: null };
}

// ───────────── Connectors ─────────────
const friendsMore = (lang: string, n: number, active: boolean) => (th(lang) ? `อีก ${fmtN(n)} เพื่อน` : tx("{0} more {1}{2}", fmtN(n), active ? 'active ' : '', n === 1 ? 'friend' : 'friends'));
/** Connectors board (kr8_rules_v3_me): prizes for the top 4 who qualify (3 active friends + 25 own Rings). */
export function connLine(lang: string, d: KxConnMe | null | undefined): RankLine {
  const T = th(lang);
  const none: RankLine = { state: 'c', key: 'none', coin: null, tone: 'mid', l1: notOnBoard(lang), l2: [T ? 'เพื่อนใช้งานจริง 1 คนก็ติดบอร์ดแล้ว' : tx('1 active friend gets you in'), ...upTo(lang, d?.prizes?.[0])], pct: null };
  if (!d || !d.me || !d.me.n || !d.me.rank) return none;
  const me = d.me, rk = me.rank as number, prize = (r: number) => d.prizes[r - 1] || 0;
  const seats = d.rows.filter((r) => r.qualified && r.rank <= d.prizes.length).sort((a, b) => a.rank - b.rank);
  const tone = coinTone(rk);
  const mine = me.qualified && rk <= d.prizes.length && prize(rk) > 0;
  if (mine) {
    const l1 = youAre(lang, rk, spot(lang, prize(rk)));
    if (rk === 1) {
      const second = d.rows.find((r) => r.rank === 2);
      const lead = second ? me.n - second.n : 0;
      const l2 = lead > 0 ? (T ? `นำอันดับ 2 อยู่ ${fmtN(lead)} เพื่อน` : tx("{0} active {1} ahead of #2", fmtN(lead), lead === 1 ? 'friend' : 'friends'))
        : (T ? `เพื่อนที่ใช้งานจริง ${fmtN(me.n)} คน` : tx("{0} active {1}", fmtN(me.n), me.n === 1 ? 'friend' : 'friends'));
      return { state: 'a', key: 'top', coin: 1, tone, l1, l2: [l2], pct: 100, gold: true };
    }
    const ab = me.above || (() => { const r = d.rows.find((x) => x.rank === rk - 1); return r ? { rank: r.rank, n: r.n } : null; })();
    const need = ab ? Math.max(1, ab.n - me.n + 1) : 1;
    const to = ab ? ab.rank : rk - 1;
    return { state: 'a', key: 'paid', coin: rk, tone, l1, l2: [`${friendsMore(lang, need, true)}${T ? 'ถึงอันดับ ' : tx(' to #')}${to} · `, { pz: baht(prize(to)) }],
      pct: clampPct((me.n * 100) / Math.max(1, me.n + need)) };
  }
  // ranked, not (yet) in a prize seat: the gap to the lowest prize seat (or the first open one)
  const l1 = youAre(lang, rk, [T ? `เพื่อนใช้งานจริง ${fmtN(me.n)} คน` : tx("{0} active {1}", fmtN(me.n), me.n === 1 ? 'friend' : 'friends')]);
  const full = seats.length >= d.prizes.length;
  const seatPrize = full ? prize(d.prizes.length) : prize(seats.length + 1);
  const last = full ? seats[seats.length - 1] : null;
  let needF = Math.max(0, d.min_active - me.n, last ? last.n - me.n + 1 : 0);
  const needR = Math.max(0, d.min_rings - me.rings);
  if (needF === 0 && needR === 0) needF = 1;
  const l2: RankPart[] = needF > 0
    ? (T ? [`${friendsMore(lang, needF, false)}ถึงที่นั่ง `, { pz: baht(seatPrize) }] : [`${friendsMore(lang, needF, false)} to a `, { pz: baht(seatPrize) }, ' spot'])
    : (T ? [`อีก ${fmtN(needR)} ริงถึงที่นั่ง `, { pz: baht(seatPrize) }] : [`${rings(lang, needR)} to a `, { pz: baht(seatPrize) }, ' spot']);
  const pct = needF > 0 ? (me.n * 100) / Math.max(1, me.n + needF) : (me.rings * 100) / Math.max(1, d.min_rings);
  return { state: 'b', key: 'board', coin: rk, tone, l1, l2, pct: clampPct(pct) };
}

// ───────────── Rising 50 ─────────────
/** Rising 50 (kr8_rising50): the first N new members to reach the target win a prize code (Grab or TrueMoney). The racers list stops at 60. */
export function riseLine(lang: string, d: KxRising50 | null | undefined): RankLine | null {
  if (!d) return null;
  const T = th(lang);
  const grab: RankPart = { pz: T ? `โค้ดรางวัล ${baht(d.amount)}` : tx("{0} prize", baht(d.amount)) };
  if (d.me.won) {
    const seat = d.seats.find((r) => r.is_me);
    const sr = seat ? (seat.rank ?? d.seats.indexOf(seat) + 1) : null;
    const l1: RankPart[] = T ? [sr ? `ได้ที่นั่ง ${sr} · ` : 'ได้', grab] : [sr ? `Seat #${sr} · ` : '', grab, ' code won'];
    return { state: 'a', key: 'won', coin: sr, tone: 'mid', l1, l2: [T ? `ถึง ${d.target} ริงแล้ว` : tx("You reached {0} Rings", d.target)], pct: 100, gold: true };
  }
  const notYet = T ? 'ยังไม่ได้เริ่มล่า' : tx('Not racing yet');
  // m267: only members who joined this board week race; everyone else gets a friendly line (and the Invite button)
  if (d.new_only && d.me.is_new === false) return { state: 'c', key: 'old', coin: null, tone: 'mid', l1: [notYet], l2: [T ? 'สำหรับสมาชิกใหม่ · ' : tx('New members only · '), grab, ...(T ? [] : [' code'])], pct: null };
  const r = Math.max(0, d.me.rings | 0);
  if (r <= 0) return { state: 'c', key: 'none', coin: null, tone: 'mid', l1: [notYet], l2: [T ? 'โพสต์คลิปแรกก็เริ่มได้เลย · ' : tx('Your first Reel gets you in · '), grab, ...(T ? [] : [' code'])], pct: null };
  const i = d.racers.findIndex((x) => x.is_me);
  const rank = i >= 0 ? i + 1 : null;
  const shown = Math.min(r, d.target);
  const l1: RankPart[] = rank ? (T ? [`คุณอยู่อันดับ ${rank} · ${fmtN(shown)}/${d.target} ริง`] : [`You’re #${rank} racing · ${fmtN(shown)}/${d.target} Rings`])
    : (T ? [`กำลังล่า · ${fmtN(shown)}/${d.target} ริง`] : [`Racing · ${fmtN(shown)}/${d.target} Rings`]);
  const left = Math.max(0, d.target - r);
  const l2: RankPart[] = d.full ? [T ? 'ที่นั่งเต็มแล้วสัปดาห์นี้' : tx('All seats taken this week')]
    : T ? [`อีก ${fmtN(left)} ริงรับ `, grab] : [`${rings(lang, left)} to a `, grab, ' code'];
  return { state: 'b', key: d.full ? 'full' : 'racing', coin: rank, tone: 'mid', l1, l2, pct: clampPct((r * 100) / Math.max(1, d.target)) };
}
