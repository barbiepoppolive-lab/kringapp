/**
 * Rules v3 (founder 29 Nov, decisions 66-75): Kring Connectors board, friend Rings, Weekly 50, last week's winners for both boards,
 * the Coming soon teaser (variant B) and the profile "Brought X friends" card. Every number comes from the server
 * (kr8_rules_v3_me / kr8_conn_profile / kr8_last_week_winners, m261). One language at a time: Thai mode = Thai, every other mode = English.
 */
import { useBackLayerOver } from './backStack';
import { tx } from './tx';
import { b9 } from './bal9Strings';
import { Tip } from './V9Info';
import { useRv7 } from './revamp7';
import React, { useEffect, useState } from 'react';
import './conn.css';
import { kxConnMe, kxConnProfile, kxLastWeekWinners, kxRising50, type KxConnMe, type KxConnProfile, type KxConnRow, type KxFace, type KxLastWin, type KxRising50, type KxRiseRow } from './v5Kx';
import { boardPhoto, ensureBoardPhotos, useBoardPhotosVer } from './boardPhotos';
import { fmtN } from './kxLogic';
import { Crown, Medal, PlusIcon, type Tone } from './BoardArt';
import { LineLogo } from './V5Sheets';
import { RISING50_ON, RISING_NAME } from './risingName';
import { connRuleV2, connV2Tx } from './connRule';
import { d2Tx } from './daily2Strings';
import { FriendIcon } from './d2FriendIcon';

const baht = (n: number) => `฿${fmtN(n)}`;
/** The third board's name in ONE place (the founder may rename it). */
export { RISING_NAME, risingName } from './risingName';
const isTh = (lang: string) => lang === 'th';

/** m305: is the new friend rule (face check + back on another day) in force for this data? */
export const connV2 = (d?: KxConnMe | null, now: number = Date.now()): boolean => connRuleV2(now, d?.rule_v2_from);
/** the "x/of days" goal for a pending friend: 3 task days (old rule) or 2 open days (m305 rule, join day + one more) */
export const connOf = (d?: KxConnMe | null, v2: boolean = connV2(d)): number => (v2 ? d?.return_days ?? 2 : d?.task_days ?? 3);

/** All rules v3 copy, Thai and English (founder-picked screens 01-13). m305: v2 = the new friend rule from Mon 7 Dec 00:00 Bangkok. */
export function connTx(lang: string, v2: boolean = connRuleV2()) {
  const th = isTh(lang);
  const V = connV2Tx(lang);
  return th ? {
    weekly: 'รายสัปดาห์', conn: 'คอนเนคเตอร์', connLong: 'คอนเนคเตอร์แห่งสัปดาห์', connShort: 'คอนเนคเตอร์',
    friends: (n: number) => `${fmtN(n)} เพื่อน`, active: (n: number) => `เพื่อนที่ใช้งานจริง ${fmtN(n)} คน`,
    prizeLine: (a: number, r: number) => `เส้นรับรางวัล · เพื่อนใช้งานจริง ${a} คน + ${r} ริง`,
    needs: (r: number, has: number) => `ขาดอีก ${Math.max(1, r - has)} ริง (มี ${has})`,
    def: (d: number) => (v2 ? 'เพื่อนที่ใช้งานจริง = สมัครผ่านลิงก์คุณ + สแกนหน้าผ่าน + กลับมาเปิดกริ๊ง!อีกวัน' : `เพื่อนที่ใช้งานจริง = สมัครผ่านลิงก์คุณ + สแกนหน้าผ่าน + ทำภารกิจรายวันครบ ${d} วัน`),
    news: v2 ? '' : V.news,
    pinTop: (n: number) => `คุณอยู่อันดับ 1 · ${fmtN(n)} เพื่อน`,
    pin: (rk: number, n: number, more: number, to: number) => `คุณอยู่อันดับ ${rk} · ${fmtN(n)} เพื่อน · อีก ${fmtN(more)} ถึงอันดับ ${to}`,
    pinNone: 'ยังไม่มีเพื่อนที่ใช้งานจริง · ชวนคนแรกเลย',
    yourSpot: 'ที่ของคุณ?', grab: (a: number) => `รับโค้ดรางวัลมูลค่า ฿${a}`, allTaken: (n: number) => `สมาชิกใหม่เท่านั้น · ครบ ${n} สิทธิ์แล้วสัปดาห์นี้`,
    seatsLeft: (l: number, n: number) => `เฉพาะสมาชิกใหม่สัปดาห์นี้ · เหลือ ${l}/${n} สิทธิ์`, racing: 'สมาชิกใหม่ที่กำลังล่า 50 ริง', noRacers: 'ยังไม่มีสมาชิกใหม่บนบอร์ดสัปดาห์นี้',
    riseOld: 'สมัครสัปดาห์นี้แล้วเก็บครบ 50 ริง รับโค้ดรางวัล ฿50 ทันที (จำกัด 10 คนแรก)', openSeat: 'สิทธิ์ว่าง',
    riseMe: (r: number, t: number) => `${fmtN(r)}/${t} · อีก ${fmtN(Math.max(0, t - r))} ริง`, riseWon: (a: number) => `ถึง 50 แล้ว · ได้โค้ดรางวัล ฿${a}`, riseFull: (r: number, t: number) => `${fmtN(r)}/${t} · สิทธิ์เต็มแล้วสัปดาห์นี้`,
    riseRule: (n: number, t: number) => `สำหรับสมาชิกที่สมัครกริ๊ง!สัปดาห์นี้ สมาชิกใหม่ ${n} คนแรกที่ถึง ${t} ริง ได้โค้ดรางวัลคนละ 1 โค้ด ต้องสแกนหน้าผ่าน`,
    you: 'คุณ', invite: 'ชวนเพื่อน', empty: 'ยังไม่มีใครบนบอร์ดนักชวนเพื่อนสัปดาห์นี้ เป็นคนแรกเลย!',
    howTitle: 'วิธีชนะ', howWeekly: 'บอร์ดรายสัปดาห์', howHero: 'ชวนเพื่อนมากริ๊ง!',
    howSub: '4 คนที่มีเพื่อนใช้งานจริงมากที่สุดในสัปดาห์นี้ได้รางวัล',
    youLine: (n: number, rk: number | null) => `คุณ · ${fmtN(n)} เพื่อน${rk ? ` · อันดับ ${rk}` : ''}`,
    steps: (d: number, a: number, r: number, f: number, p: number, mx: number) => [
      'แชร์ลิงก์ส่วนตัวของคุณ กด ชวนเพื่อน',
      v2 ? 'เพื่อนสมัครและสแกนหน้าผ่าน แล้วกลับมาเปิดกริ๊ง!อีกวัน (ภายใน 7 วันแรก) ก็นับเป็นเพื่อนที่ใช้งานจริงแล้ว'
        : `เพื่อนสมัคร สแกนหน้าผ่าน และทำภารกิจรายวันครบ ${d} วันในสัปดาห์แรก ก็นับเป็นเพื่อนที่ใช้งานจริงแล้ว`,
      `เพื่อนที่ใช้งานจริง ${a} คน + ริงของตัวเอง ${r} ริงในสัปดาห์นี้ ได้สิทธิ์รับรางวัล · ชวนเพิ่มได้อีกไม่จำกัด`,
      `เพื่อนช่วยเพิ่มริงด้วย: +${f} ตอนสแกนหน้าผ่าน +${p} ตอนโพสต์แรก นับได้สูงสุด ${mx} คนต่อสัปดาห์`,
      'คะแนนเท่ากัน? ใครถึงก่อนชนะ ลิงก์จากแคมเปญที่จ้างไม่นับ'],
    prizesTop4: 'รางวัลคอนเนคเตอร์ · 4 อันดับแรก',
    w50: RISING_NAME.th, w50Line: (n: number, a: number, t: number) => `สมาชิกใหม่ (สมัครสัปดาห์นี้) ${n} คนแรกที่ถึง ${t} ริง รับโค้ดรางวัล ${baht(a)}`,
    gotIt: 'เข้าใจแล้ว',
    invTitle: 'ชวนเพื่อน', invClose: '',
    invStat: (n: number, rk: number | null) => `เพื่อนที่ใช้งานจริง ${fmtN(n)} คน${rk ? ` · คอนเนคเตอร์อันดับ ${rk}` : ''}`,
    invRings: () => `เพื่อนสมัครทุกคน ได้ +25 ริง`, invRingsOld: (f: number, p: number, mx: number) => `ได้ +${f} ริงเมื่อเพื่อนสแกนหน้าผ่าน และอีก +${p} เมื่อเพื่อนโพสต์แรก · สูงสุด ${mx} คนต่อสัปดาห์`,
    days: (n: string, d: number, of: number) => `${n} ${d}/${of} วัน`,
    tip: 'แชร์ในกลุ่ม Facebook ได้ผลสุด (มหาลัย · ย่านบ้าน · กลุ่มงานอดิเรก)', copy: 'คัดลอก', myReel: 'แชร์รีลของฉัน', igStory: 'สตอรี่ IG',
    prizes: 'รางวัล', total: (t: number, w: number) => `รวม ${baht(t)} · ${w} รางวัล`, weeklyTop: (n: number) => `รายสัปดาห์ · ${n} อันดับ`, connTop: 'คอนเนคเตอร์ · 4 อันดับ',
    weeklyNote: (f: number) => `ที่นั่งรางวัลต้องมี ${f} ริง คะแนนเท่ากัน ใครถึงก่อนชนะ`,
    connNote: (d: number, a: number, r: number) => `เพื่อนที่ใช้งานจริง = สมัครผ่านลิงก์คุณ + สแกนหน้าผ่าน + ${v2 ? 'กลับมาเปิดกริ๊ง!อีกวัน' : `ทำภารกิจรายวันครบ ${d} วัน`} ต้องมี ${a} คน + ริงของตัวเอง ${r} ริง คะแนนเท่ากัน ใครถึงก่อนชนะ`,
    w50Card: (a: number) => `${RISING_NAME.th} · โค้ดรางวัล ${baht(a)}`, w50Sub: (n: number, t: number, left: number) => `สมาชิกใหม่ ${n} คนแรกที่ถึง ${t} ริงในสัปดาห์นี้ · เหลือ ${left} จาก ${n}`,
    w50Got: 'คุณได้แล้ว! กดรับโค้ดด้านบน',
    soon: 'เร็วๆ นี้', cafeT: 'Kring Cafés', cafeS: 'ถ่ายรูปกับสติกเกอร์กริ๊ง รับริงเพิ่ม', nightT: 'Kring Night for Two', nightS: 'ค่ำคืนพิเศษสำหรับสองคน ให้ผู้ชนะอันดับต้นๆ',
    lwTitle: 'ผู้ชนะสัปดาห์ที่แล้ว', lwWeek: (w: string) => `สัปดาห์ ${w}`, both: 'ทั้งสองบอร์ด', lwFoot: 'ผู้ชนะทุกคนสแกนหน้าผ่านแล้ว รางวัลอยู่ในแอปที่หน้ารางวัล',
    lwNone: 'ยังไม่มีผู้ชนะในบอร์ดนี้', ringsN: (n: number) => `${fmtN(n)} ริง`,
    brought: (n: number) => `ชวนเพื่อนมากริ๊ง! ${fmtN(n)} คน`, won: (n: number) => `ชนะคอนเนคเตอร์ ${n} สัปดาห์`, superTag: 'Super Connector',
    sheetConn: (rk: number | null) => rk ? `คอนเนคเตอร์ · อันดับ ${rk}` : 'คอนเนคเตอร์', sheetW50: RISING_NAME.th,
    sheetW50Got: (a: number, left: number) => `คุณได้โค้ดรางวัล ${baht(a)} · เหลือ ${left} จาก 10 สิทธิ์`,
    sheetW50Go: (t: number, left: number) => `สมาชิกใหม่ 10 คนแรกที่ถึง ${t} ริงได้รางวัล · ${left >= 10 ? 'เป็น 1 ใน 10 คนแรก' : `เหลือ ${left}`}`, prizesGo: 'รางวัล',
    more: (m: number, to: number) => `อีก ${m} ถึงอันดับ ${to}`,
    joinedLine: (n: number) => `เพื่อน ${fmtN(n)} คนสมัครผ่านคุณ`, joinedSub: 'เพื่อนที่ใช้งานจริงนับบนบอร์ดคอนเนคเตอร์ด้วย',
    friendsMath: (n: number, f: number, p: number) => `เพื่อน ${n} คน × (สแกนหน้า ${f} + โพสต์แรก ${p})`, friendsLbl: 'เพื่อน',
  } : {
    weekly: 'Weekly', conn: 'Connectors', connLong: 'Kring Connectors', connShort: 'Conn.',
    friends: (n: number) => (n === 1 ? '1 friend' : `${fmtN(n)} friends`), active: (n: number) => (n === 1 ? '1 active friend' : `${fmtN(n)} active friends`),
    prizeLine: (a: number, r: number) => `Prize line · ${a} active friends + ${r} Rings`,
    needs: (r: number, has: number) => `needs ${r} Rings · has ${has}`,
    def: (d: number) => (v2 ? 'Active friend = joined via your link + passed the face check + came back on another day' : `Active friend = joined via your link + passed face scan + did daily tasks on ${d} days`),
    news: v2 ? '' : V.news,
    pinTop: (n: number) => `You’re #1 · ${n === 1 ? '1 friend' : `${fmtN(n)} friends`}`,
    pin: (rk: number, n: number, more: number, to: number) => `You’re #${rk} · ${n === 1 ? '1 friend' : `${fmtN(n)} friends`} · ${more} more to #${to}`,
    pinNone: 'No active friends yet · invite your first',
    yourSpot: 'Your spot?', grab: (a: number) => `฿${a} Grab`, allTaken: (n: number) => `New members only · all ${n} seats taken this week`,
    seatsLeft: (l: number, n: number) => `New members only · ${l} of ${n} seats left`, racing: 'New members racing to 50', noRacers: 'No new members on the board yet this week',
    riseOld: 'For members who joined this week · invite a friend to race', openSeat: 'Open seat',
    riseMe: (r: number, t: number) => `${fmtN(r)}/${t} · ${fmtN(Math.max(0, t - r))} to go`, riseWon: (a: number) => `Reached 50 · ฿${a} prize code won`, riseFull: (r: number, t: number) => `${fmtN(r)}/${t} · all seats taken this week`,
    riseRule: (n: number, t: number) => `For members who joined Kring this week. The first ${n} new members to reach ${t} Rings each get a prize code. Face check needed.`,
    you: 'You', invite: 'Invite a friend', empty: 'Nobody on the Connectors board yet this week. Be the first!',
    howTitle: 'How to win', howWeekly: 'Weekly board', howHero: 'Bring friends to Kring',
    howSub: 'The 4 members with the most active friends this week win.',
    youLine: (n: number, rk: number | null) => `You · ${n === 1 ? '1 friend' : `${fmtN(n)} friends`}${rk ? ` · #${rk}` : ''}`,
    steps: (d: number, a: number, r: number, f: number, p: number, mx: number) => [
      'Share your personal link. Tap Invite a friend.',
      v2 ? 'Your friend joins and passes the face check. When they come back on another day (in their first 7 days), they’re an active friend.'
        : `Your friend joins, passes the face scan and does daily tasks on ${d} days in their first week. Now they’re an active friend.`,
      `${a} active friends + ${r} of your own Rings this week unlock prizes · keep inviting, no limit.`,
      `Friends add Rings too: +${f} at the face check, +${p} at their first post. Up to ${mx} friends a week.`,
      'Tie? First to get there wins. Paid campaign links don’t count.'],
    prizesTop4: 'Connectors prizes · top 4',
    w50: RISING_NAME.en, w50Line: (n: number, a: number, t: number) => `the first ${n} new members (joined this week) to reach ${t} Rings get a ${baht(a)} prize code`,
    gotIt: 'Got it',
    invTitle: 'Invite friends', invClose: '',
    invStat: (n: number, rk: number | null) => `${n === 1 ? '1 active friend' : `${fmtN(n)} active friends`}${rk ? ` · #${rk} Connector` : ''}`,
    invRings: () => `+25 Rings for every friend who joins`, invRingsOld: (f: number, p: number, mx: number) => `+${f} Rings when a friend passes the face check, +${p} more at their first post · up to ${mx} friends a week`,
    days: (n: string, d: number, of: number) => `${n} ${d}/${of} days`,
    tip: 'Facebook groups work best (uni · your area · hobby groups)', copy: 'Copy', myReel: 'Share my Reel', igStory: 'IG Story',
    prizes: 'Prizes', total: (t: number, w: number) => `Total ${baht(t)} · ${w} winners`, weeklyTop: (n: number) => `Weekly · top ${n}`, connTop: 'Connectors · top 4',
    weeklyNote: (f: number) => `A prize seat needs ${f} Rings. Ties: first to reach wins.`,
    connNote: (d: number, a: number, r: number) => `Active friend = joined via your link + passed face scan + ${v2 ? 'came back on another day' : `did daily tasks on ${d} days`}. Need ${a} + ${r} Rings of your own. Ties: first to reach wins.`,
    w50Card: (a: number) => `${RISING_NAME.en} · ${baht(a)} prize code`, w50Sub: (n: number, t: number, left: number) => `First ${n} new members to reach ${t} Rings this week · ${left} of ${n} left`,
    w50Got: 'You got it! Claim your code above',
    soon: 'Coming soon', cafeT: 'Kring Cafés', cafeS: 'Photo + Kring sticker = extra Rings', nightT: 'Kring Night for Two', nightS: 'A treat for two, for top winners',
    lwTitle: 'Last week’s winners', lwWeek: (w: string) => `Week of ${w}`, both: 'Both boards', lwFoot: 'All winners passed the face check. Prizes are in the app under Rewards.',
    lwNone: 'No winners on this board yet', ringsN: (n: number) => `${fmtN(n)} Rings`,
    brought: (n: number) => `Brought ${fmtN(n)} ${n === 1 ? 'friend' : 'friends'} to Kring`, won: (n: number) => `Won Connectors ${n} ${n === 1 ? 'week' : 'weeks'}`, superTag: 'Super Connector',
    sheetConn: (rk: number | null) => rk ? `Kring Connectors · #${rk}` : 'Kring Connectors', sheetW50: RISING_NAME.en,
    sheetW50Got: (a: number, left: number) => `You got a ${baht(a)} prize code · ${left} of 10 left`,
    sheetW50Go: (t: number, left: number) => `New members: first to ${t} Rings win · ${left >= 10 ? 'be one of the first 10' : `${left} of 10 left`}`,   // 5 Dec iPhone QA #23 prizesGo: 'Prizes',
    more: (m: number, to: number) => `${m} more to #${to}`,
    joinedLine: (n: number) => `${fmtN(n)} ${n === 1 ? 'friend' : 'friends'} joined through you`, joinedSub: 'Active ones also count on Connectors',
    friendsMath: (n: number, f: number, p: number) => `${n} ${n === 1 ? 'friend' : 'friends'} × (${f} face check + ${p} first post)`, friendsLbl: 'Friends',
  };
}

// ───── one shared copy of kr8_rules_v3_me per signed-in member ─────
let cache: KxConnMe | null = null;
let cacheFor = '';
let at = 0;
let inflight: Promise<KxConnMe | null> | null = null;
const subs = new Set<(d: KxConnMe | null) => void>();
function photosOf(d: KxConnMe) {
  const faces = d.rows.flatMap((r) => (r.faces || []).map((f) => ({ user_id: f.user_id, pv: f.pv })));
  void ensureBoardPhotos([...d.rows.map((r) => ({ user_id: r.user_id, pv: r.pv })), ...faces, ...d.friends.map((f) => ({ user_id: f.user_id, pv: f.pv }))]);
}
export const connStore = {
  peek: (uid: string | null | undefined): KxConnMe | null => (uid && uid === cacheFor ? cache : null),
  refresh(uid: string | null | undefined, force = false): Promise<KxConnMe | null> {
    if (!uid) return Promise.resolve(null);
    if (uid !== cacheFor) { cache = null; cacheFor = uid; at = 0; }
    if (inflight) return inflight;
    if (!force && cache && Date.now() - at < 60_000) return Promise.resolve(cache);
    const mine = uid;
    inflight = kxConnMe().then((d) => {
      if (mine !== cacheFor || !d) return cache;
      cache = d; at = Date.now(); photosOf(d); subs.forEach((f) => f(d)); return d;
    }).catch(() => cache).finally(() => { inflight = null; });
    return inflight;
  },
};
/** the member's rules v3 data (null while loading / signed out); refreshes every 5 min while mounted */
export function useConn(uid: string | null | undefined, on = true): KxConnMe | null {
  const [d, setD] = useState<KxConnMe | null>(() => connStore.peek(uid));
  useEffect(() => {
    if (!on || !uid) { setD(null); return undefined; }
    const f = (x: KxConnMe | null) => setD(x);
    subs.add(f);
    setD(connStore.peek(uid));
    void connStore.refresh(uid).then((x) => setD(x));
    const t = window.setInterval(() => { if (document.visibilityState !== 'hidden') void connStore.refresh(uid, true); }, 300_000);
    return () => { subs.delete(f); window.clearInterval(t); };
  }, [uid, on]);
  return d;
}

/** a small face: the photo kept on this phone (initial until it arrives) */
export function Face(props: { f: KxFace | { user_id: string; pv: string | null }; name?: string; size?: number; cls?: string }) {
  useBoardPhotosVer();
  const ph = boardPhoto(props.f.user_id, props.f.pv);
  const s = props.size || 26;
  return <i className={`cn-face ${props.cls || ''}`} style={{ width: s, height: s, ...(ph ? { backgroundImage: `url('${ph}')` } : {}) }} aria-hidden="true">{ph ? '' : (props.name || '').charAt(0).toUpperCase()}</i>;
}
/** up to 3 friend faces + "+N" */
export function Faces(props: { faces: KxFace[] | null | undefined; n: number; size?: number }) {
  const f = (props.faces || []).slice(0, 3);
  if (!f.length) return null;
  const more = Math.max(0, props.n - f.length);
  return (
    <span className="cn-faces" aria-hidden="true">
      {f.map((x) => <Face key={x.user_id} f={x} size={props.size} />)}
      {more ? <i className="cn-face cn-more" style={{ width: props.size || 26, height: props.size || 26 }}>+{more}</i> : null}
    </span>
  );
}

/** next step on the Connectors board for my pinned row */
export function connPin(lang: string, d: KxConnMe | null): string {
  const T = connTx(lang);
  if (!d || !d.me || !d.me.n) return T.pinNone;
  if (d.me.rank === 1) return T.pinTop(d.me.n);
  if (d.me.rank && d.me.above) return T.pin(d.me.rank, d.me.n, Math.max(1, d.me.above.n - d.me.n + 1), d.me.above.rank);
  return T.youLine(d.me.n, d.me.rank);
}

// ───── 03 C: the Connectors board (the body under the Weekly | Connectors | Rising 50 switch) ─────
// 30 Nov (founder): the prize seats ฿400 / ฿250 / ฿150 / ฿100 always show; only members who qualify (3+ active friends + 25 Rings) take a seat.
const TONE: Record<number, Tone> = { 1: 'gold', 2: 'blue', 3: 'rose' };
export function ConnBoard(props: { lang: string; d: KxConnMe | null; onPerson: (id: string) => void; onInvite: () => void }) {
  const { lang, d } = props;
  const T = connTx(lang, connV2(d));
  useBoardPhotosVer();
  if (!d) return <div className="cn-wait" aria-busy="true"><i /><i /><i /></div>;
  const rows = d.rows;
  const seat = (rk: number) => rows.find((r) => r.rank === rk && r.qualified && rk <= 4);
  const ph = (r: KxConnRow) => boardPhoto(r.user_id, r.pv);
  const name = (r: KxConnRow) => (r.is_me ? `${T.you} · ${r.first_name}` : r.first_name);
  const prize = (rk: number) => d.prizes[rk - 1] || 0;
  const below = rows.filter((r) => !(r.qualified && r.rank <= 4));
  const Row = (r: KxConnRow) => (
    <div className={`kx-row bx-row cn-row${r.is_me ? ' mer' : ''}${r.qualified ? '' : ' plain'}`} data-rank={r.rank} key={r.user_id}>
      <button type="button" className="who" onClick={() => props.onPerson(r.user_id)} aria-label={r.is_me ? T.you : r.first_name}>
        <span className="n">{r.rank}</span>
        <span className="bx-ra"><i className="kx-av" style={{ width: 36, height: 36, ...(ph(r) ? { backgroundImage: `url('${ph(r)}')` } : {}) }} aria-hidden="true">{ph(r) ? '' : r.first_name.charAt(0).toUpperCase()}</i></span>
      </button>
      <span className="bx-rt">
        <button type="button" className="t" onClick={() => props.onPerson(r.user_id)}>{name(r)}</button>
        <span className="cn-sub">{T.friends(r.n)} <Faces faces={r.faces} n={r.faces_n} size={20} /></span>
        <i className="rv5-prog" aria-hidden="true"><b style={{ width: `${Math.max(6, Math.min(100, Math.round((r.n * 100) / Math.max(1, d.min_active))))}%` }} /></i>
      </span>
      {r.prize > 0 ? <span className="kx-pz" data-prize={r.prize}>{baht(r.prize)}</span>
        : r.needs ? <span className="cn-need" data-needs={r.needs}>{T.needs(r.needs, r.rings)}</span> : <span className="kx-tl" />}
    </div>
  );
  const EmptySeat = (rk: number) => (
    <button type="button" className="kx-row bx-row seat" data-rank={rk} data-seat="open" key={`s${rk}`} onClick={props.onInvite}>
      <span className="n">{rk}</span><i className="kx-plus" aria-hidden="true"><PlusIcon /></i>
      <span className="bx-rt"><span className="t">{T.yourSpot}</span></span>
      <span className="kx-pz">{baht(prize(rk))}</span>
    </button>
  );
  const s4 = seat(4);
  return (
    <div className="cn-board" id="cnBoard" data-rows={rows.length}>
      <div className="bx-pod cn-pod" id="cnPodium">
        <i className="bx-aura" aria-hidden="true" />
        {[2, 1, 3].map((rank) => {
          const r = seat(rank);
          return (
            <div key={rank} className={`bx-pc p${rank}${r ? '' : ' open'}${r?.is_me ? ' me' : ''}`}>
              <i className={`bx-beam b${rank}`} aria-hidden="true" />
              <div className="bx-ph">
                <Crown tone={TONE[rank]} w={rank === 1 ? 40 : 30} cls="bx-crown" />
                {r ? (
                  <button type="button" className="bx-img" data-rank={rank} aria-label={r.first_name} onClick={() => props.onPerson(r.user_id)}
                    style={ph(r) ? { backgroundImage: `url('${ph(r)}')` } : undefined}>{ph(r) ? '' : r.first_name.charAt(0).toUpperCase()}</button>
                ) : <button type="button" className="bx-img empty" data-seat="open" aria-label={T.yourSpot} onClick={props.onInvite}><PlusIcon /></button>}
                <Medal n={rank as 1 | 2 | 3} />
              </div>
              <span className="bx-nm">{r ? name(r) : T.yourSpot}</span>
              {r ? <span className="cn-pn">{T.friends(r.n)}</span> : null}
              {r ? <Faces faces={r.faces} n={r.faces_n} size={22} /> : null}
              <b className="bx-pz" data-prize={prize(rank)}>{baht(prize(rank))}</b>
              <i className={`bx-pool p${rank}`} aria-hidden="true" />
            </div>
          );
        })}
      </div>
      <div className="kx-list bx-list" id="cnList">
        {s4 ? Row(s4) : EmptySeat(4)}
        <div className="kx-div bx-line cn-line" id="cnPrizeLine"><span>{T.prizeLine(d.min_active, d.min_rings)}</span></div>
        {below.map(Row)}
      </div>
      <p className="cn-def" id="cnDef">{T.def(d.task_days)}</p>
      {T.news ? <p className="cn-new" id="cnNew">{T.news}</p> : null}
    </div>
  );
}

// ───── Rising 50 (30 Nov, founder): the race to the Weekly 50 prize, as a third board ─────
let riseCache: { uid: string; d: KxRising50 } | null = null;
export function useRising50(uid: string | null | undefined, on: boolean): KxRising50 | null {
  const [d, setD] = useState<KxRising50 | null>(() => (uid && riseCache?.uid === uid ? riseCache.d : null));
  useEffect(() => {
    if (!on || !uid) return undefined;
    let dead = false;
    const go = () => kxRising50().then((x) => { if (dead || !x) return; riseCache = { uid, d: x }; setD(x); void ensureBoardPhotos([...x.seats, ...x.racers]); }).catch(() => undefined);
    void go();
    const t = window.setInterval(() => { if (document.visibilityState !== 'hidden') void go(); }, 300_000);
    return () => { dead = true; window.clearInterval(t); };
  }, [uid, on]);
  return d;
}
/** m267 (founder 30 Nov): Rising 50 is for members who joined this board week; older members get a friendly line + invite */
export const riseOld = (d: KxRising50 | null): boolean => !!d && !!d.new_only && d.me.is_new === false && !d.me.won;
export function risePin(lang: string, d: KxRising50 | null): string {
  const T = connTx(lang);
  if (!d) return '';
  if (d.me.won) return T.riseWon(d.amount);
  if (riseOld(d)) return T.riseOld;
  if (d.full) return T.riseFull(d.me.rings, d.target);
  return T.riseMe(d.me.rings, d.target);
}
export function Rising50Board(props: { lang: string; d: KxRising50 | null; onPerson: (id: string) => void; onPost: () => void }) {
  const { lang, d } = props;
  const T = connTx(lang);
  useBoardPhotosVer();
  // 5 Dec (Android QA #13): never an empty tab. If the race can't be read (or takes long), the rule + "Be the first" shows instead
  const [slow, setSlow] = useState(false);
  useEffect(() => { if (d) return undefined; const t = window.setTimeout(() => setSlow(true), 5000); return () => window.clearTimeout(t); }, [!!d]);   // eslint-disable-line react-hooks/exhaustive-deps
  if (!d && slow) return (
    <div className="cn-board rs-board" id="rsBoard" data-filled="0" data-fallback="1">
      <p className="rs-state" id="rsState">{lang === 'th' ? 'เป็น 1 ใน 10 คนแรก' : tx('Be one of the first 10')}</p>
      <p className="cn-def" id="rsRule">{T.riseRule(10, 50)}</p>
      <button type="button" className="kx-row bx-row seat" data-seat="open" onClick={props.onPost}><i className="kx-plus" aria-hidden="true"><PlusIcon /></i>
        <span className="bx-rt"><span className="t">{T.yourSpot}</span></span></button>
    </div>
  );
  if (!d) return <div className="cn-wait" aria-busy="true"><i /><i /><i /></div>;
  const Av = (r: KxRiseRow) => { const ph = boardPhoto(r.user_id, r.pv); return <i className="kx-av" style={{ width: 36, height: 36, ...(ph ? { backgroundImage: `url('${ph}')` } : {}) }} aria-hidden="true">{ph ? '' : r.first_name.charAt(0).toUpperCase()}</i>; };
  const seats = Array.from({ length: d.slots }, (_, i) => d.seats.find((x) => x.rank === i + 1) || null);
  return (
    <div className="cn-board rs-board" id="rsBoard" data-filled={d.filled}>
      <p className={`rs-state${d.full ? ' full' : ''}`} id="rsState">{d.full ? T.allTaken(d.slots) : d.filled === 0 ? (lang === 'th' ? `เป็น 1 ใน ${d.slots} คนแรก` : tx("Be one of the first {0}", d.slots)) /* 5 Dec iPhone QA #23: no "10 of 10 left" */ : T.seatsLeft(Math.max(0, d.slots - d.filled), d.slots)}</p>
      <div className="kx-list bx-list" id="rsSeats">
        {seats.map((r, i) => r ? (
          <div className={`kx-row bx-row${r.is_me ? ' mer' : ''}`} data-rank={i + 1} data-seat="won" key={`w${i}`}>
            <button type="button" className="who" onClick={() => props.onPerson(r.user_id)} aria-label={r.first_name}><span className="n">{i + 1}</span><span className="bx-ra">{Av(r)}</span></button>
            <span className="bx-rt"><button type="button" className="t" onClick={() => props.onPerson(r.user_id)}>{r.is_me ? `${T.you} · ${r.first_name}` : r.first_name}</button>
              <span className="cn-sub">{fmtN(r.rings)} {lang === 'th' ? 'ริง' : tx('Rings')} ✓</span></span>
            <span className="kx-pz rs-pz">{T.grab(d.amount)}</span>
          </div>
        ) : (
          <button type="button" className="kx-row bx-row seat" data-rank={i + 1} data-seat="open" key={tx("o{0}", i)} onClick={props.onPost}>
            <span className="n">{i + 1}</span><i className="kx-plus" aria-hidden="true"><PlusIcon /></i>
            <span className="bx-rt"><span className="t">{riseOld(d) ? T.openSeat : T.yourSpot}</span></span>
            <span className="kx-pz rs-pz">{T.grab(d.amount)}</span>
          </button>
        ))}
        <div className="kx-div bx-line" id="rsLine"><span>{T.racing}</span></div>
        {d.racers.length === 0 ? <p className="cn-def">{T.noRacers}</p> : d.racers.map((r, i) => (
          <div className={`kx-row bx-row plain${r.is_me ? ' mer' : ''}`} data-rank={i + 1} key={r.user_id} data-rings={r.rings}>
            <button type="button" className="who" onClick={() => props.onPerson(r.user_id)} aria-label={r.first_name}><span className="n">{i + 1}</span><span className="bx-ra">{Av(r)}</span></button>
            <span className="bx-rt"><button type="button" className="t" onClick={() => props.onPerson(r.user_id)}>{r.is_me ? `${T.you} · ${r.first_name}` : r.first_name}</button>
              <span className="cn-sub">{fmtN(Math.min(r.rings, d.target))}/{d.target}</span>
              <i className="rv5-prog" aria-hidden="true"><b style={{ width: `${Math.max(4, Math.min(100, Math.round((r.rings * 100) / Math.max(1, d.target))))}%` }} /></i></span>
            <span className="kx-tl" />
          </div>
        ))}
      </div>
      <p className="cn-def" id="rsRule">{T.riseRule(d.slots, d.target)}</p>
    </div>
  );
}

// ───── shared bits for sheets ─────
function Sheet(props: { id: string; label: string; onClose: () => void; children: React.ReactNode; cls?: string }) {
  useBackLayerOver(true, props.onClose);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') props.onClose(); };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [props.onClose]);
  return (
    <div className="kx-shbg cn-shbg" onClick={props.onClose}>
      <div className={`cn-sh ${props.cls || ''}`} id={props.id} role="dialog" aria-modal="true" aria-label={props.label} onClick={(e) => e.stopPropagation()}>
        <span className="grab" />
        {props.children}
      </div>
    </div>
  );
}
function Tabs(props: { a: string; b: string; v: 0 | 1; on: (v: 0 | 1) => void; id?: string }) {
  return (
    <div className="cn-tabs" id={props.id} role="tablist">
      <button type="button" role="tab" aria-selected={props.v === 0} className={props.v === 0 ? 'on' : ''} onClick={() => props.on(0)}>{props.a}</button>
      <button type="button" role="tab" aria-selected={props.v === 1} className={props.v === 1 ? 'on' : ''} onClick={() => props.on(1)}>{props.b}</button>
    </div>
  );
}

// ───── 04 C: How to win · Connectors ─────
/** 30 Nov: rule lines lead to their task; the app (KringAppV8) runs the action */
export const htwGo = (a: string) => window.dispatchEvent(new CustomEvent('kr8:htwgo', { detail: a }));
export function ConnHowSheet(props: { lang: string; d: KxConnMe | null; onClose: () => void; onWeekly: () => void }) {
  const T = connTx(props.lang, connV2(props.d));
  const d = props.d;
  const fr = (d?.friends || []).filter((f) => f.active);
  const st = T.steps(d?.task_days ?? 3, d?.min_active ?? 3, d?.min_rings ?? 25, d?.friend_face ?? 10, d?.friend_post ?? 10, d?.friend_week_max ?? 5);
  return (
    <Sheet id="cnHow" label={T.howTitle} onClose={props.onClose}>
      <h2>{T.howTitle}</h2>
      <Tabs a={T.howWeekly} b={T.conn} v={1} on={(v) => { if (v === 0) { props.onClose(); props.onWeekly(); } }} />
      <div className="cn-hero">
        <h3>{T.howHero}</h3>
        <p>{T.howSub}</p>
        {d ? <div className="cn-hero-me"><Faces faces={fr.map((f) => ({ user_id: f.user_id, pv: f.pv }))} n={fr.length} size={30} /><b>{T.youLine(d.me.n, d.me.rank)}</b></div> : null}
      </div>
      <ol className="cn-steps">{st.map((s, i) => <li key={i}><i>{i + 1}</i><span>{s}</span></li>)}</ol>
      {T.news ? <p className="cn-new" id="cnHowNew">{T.news}</p> : null}
      <button type="button" className="htw-cta" data-go="invite" id="cnHowInvite" onClick={() => { props.onClose(); htwGo('invite'); }}>{T.invite}<i aria-hidden="true">›</i></button>
      <div className="cn-pzbox"><small>{T.prizesTop4}</small>
        <div className="cn-chips">{(d?.prizes || [400, 250, 150, 100]).map((p, i) => <span key={i}><b>#{i + 1}</b> {baht(p)}</span>)}</div></div>
      {RISING50_ON && (d?.w50.amount ?? 50) > 0 ? <p className="cn-w50l"><i aria-hidden="true">⚡</i><span><b>{T.w50}</b> · {T.w50Line(d?.w50.slots ?? 10, d?.w50.amount ?? 50, d?.w50.target ?? 50)}</span></p> : null}
      <button type="button" className="htw-cta" data-go="rising" id="cnHowRising" onClick={() => { props.onClose(); htwGo('rising'); }}>
        {props.lang === 'th' ? 'ดูการแข่ง' : tx('See the race')}<i aria-hidden="true">›</i></button>
      <button type="button" className="cn-ok" id="cnHowOk" onClick={props.onClose}>{T.gotIt}</button>
    </Sheet>
  );
}

// ───── 05 C: Bring your friends (invite sheet) ─────
export function ConnInviteSheet(props: { lang: string; d: KxConnMe | null; onClose: () => void; onShare: () => void; onLine: () => void; onFacebook: () => void; onCopy: () => void;
  onReel: () => void; onStory: () => void }) {
  const T = connTx(props.lang, connV2(props.d));
  const d = props.d;
  const fr = (d?.friends || []).slice(0, 4);
  const pending = fr.find((f) => !f.active);
  return (
    <Sheet id="cnInvite" label={T.invTitle} onClose={props.onClose} cls="cn-inv">
      <button type="button" className="cn-x" aria-label={tx("Close")} onClick={props.onClose}>✕</button>
      <h2>{T.invTitle}</h2>
      {/* 8 Dec one-build: ONE panel for every Share entry: the +25 line, one pink button, the apps. No friend counts, no empty "+" slot, no Facebook-group tip */}
      {fr.length ? (
        <div className="cn-frs">
          {fr.map((f) => (
            <span key={f.user_id} className={`cn-fr${f.active ? ' on' : ''}`}>
              <Face f={f} name={f.first_name} size={54} />
              {!f.active && f === pending ? <small>{T.days(f.first_name, f.days, connOf(d))}</small> : null}
            </span>
          ))}
        </div>
      ) : null}
      <p className="cn-rings">{T.invRings()}</p>
      <button type="button" className="cn-btn big" id="cnInviteGo" onClick={props.onShare}>{T.invite}</button>
      <div className="cn-share">
        <button type="button" id="cnShareLine" onClick={props.onLine}><i className="ln"><LineLogo /></i><span>{tx("LINE")}</span></button>
        <button type="button" id="cnShareFb" onClick={props.onFacebook}><i className="fb">f</i><span>{tx("Facebook")}</span></button>
        <button type="button" id="cnShareStory" onClick={props.onStory}><i className="ig"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><rect x="3.5" y="3.5" width="17" height="17" rx="5" fill="none" stroke="currentColor" strokeWidth="2" /><circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" strokeWidth="2" /><circle cx="17.2" cy="6.8" r="1.2" fill="currentColor" /></svg></i><span>{T.igStory}</span></button>
        <button type="button" id="cnShareReel" onClick={props.onReel}><i><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="4" fill="none" stroke="currentColor" strokeWidth="2" /><path d="M10 8.8v6.4l5-3.2z" fill="currentColor" /></svg></i><span>{T.myReel}</span></button>
        <button type="button" id="cnShareCopy" onClick={props.onCopy}><i><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg></i><span>{T.copy}</span></button>
      </div>
    </Sheet>
  );
}

// ───── 06 C: Prizes block on the Rewards page (Weekly top 8 | Connectors top 4) + Weekly 50 card ─────
export function PrizesBlock(props: { lang: string; d: KxConnMe | null; ladder: number[]; floor: number; myRank: number | null;
  /** 15 Dec (Thai tester): the ladder is today's race (daily rules v2) */ daily?: { full: number } | null }) {
  const T = connTx(props.lang, connV2(props.d));
  const [v, setV] = useState<0 | 1>(0);
  const d = props.d;
  const wk = props.ladder.filter((x) => x > 0);
  const cp = d?.prizes || [400, 250, 150, 100];
  const w50raw = d?.w50 || { target: 50, slots: 10, amount: 50, left: 10, mine: false };
  const w50 = RISING50_ON && w50raw.amount > 0 ? w50raw : { ...w50raw, slots: 0, amount: 0 };   // patch13: Rising 50 is over   // 15 Dec: a ฿0 Rising prize is not a prize (not counted, card hidden below)
  // revamp 7 Dec: Connectors closed (no tab, not in the total)
  const rv7 = useRv7();
  const total = wk.reduce((s, n) => s + n, 0) + (rv7 ? 0 : cp.reduce((s, n) => s + n, 0)) + w50.slots * w50.amount;
  return (
    <div className="cn-prizes" id="cnPrizes">
      {props.daily ? <div className="kx-sec" data-daily="1"><h2>{d2Tx(props.lang)('title')}</h2><span>{d2Tx(props.lang)('prizes', wk.length)}</span></div>
        : <div className="kx-sec"><h2>{T.prizes}</h2><span>{T.total(total, wk.length + (rv7 ? 0 : cp.length) + w50.slots)}</span></div>}
      {rv7 || props.daily ? null : <Tabs a={T.weeklyTop(wk.length)} b={T.connTop} v={v} on={setV} id="cnPrizeTabs" />}
      {v === 0 || rv7 || props.daily ? (
        <>
          <div className="kx-ladder" id="kxLadder">
            {wk.map((amt, i) => <span key={i} className={props.myRank === i + 1 ? 'me' : ''} data-rank={i + 1} data-amount={amt}><i>#{i + 1}</i><b>{baht(amt)}</b></span>)}
          </div>
          <p className="kx-ladder-note" id="kxLadderNote">{props.daily ? (() => { const [a, b] = d2Tx(props.lang)('top5', props.daily.full).split('{icon}'); return <>{a}<FriendIcon half full />{b}</>; })() : rv7 ? <>{b9(props.lang)('needs', props.floor)}<Tip lang={props.lang} text={T.weeklyNote(props.floor)} /></> : T.weeklyNote(props.floor)}</p>
        </>
      ) : (
        <>
          <div className="kx-ladder cn-l4" id="cnLadder">
            {cp.map((amt, i) => <span key={i} className={d?.me.rank === i + 1 && d.me.qualified ? 'me' : ''} data-rank={i + 1} data-amount={amt}><i>#{i + 1}</i><b>{baht(amt)}</b></span>)}
          </div>
          <p className="kx-ladder-note">{T.connNote(d?.task_days ?? 3, d?.min_active ?? 3, d?.min_rings ?? 25)}</p>
        </>
      )}
      {w50.amount > 0 ? (   /* 15 Dec (Thai tester): no "฿0 prize code" card */
      <div className={`cn-w50${w50.mine ? ' got' : ''}`} id="cnW50" data-left={w50.left}>
        <i aria-hidden="true">⚡</i>
        <span><b>{T.w50Card(w50.amount)}</b><small>{w50.mine ? T.w50Got : w50.new === false ? T.riseOld : rv7 ? <>{b9(props.lang)('left', w50.left, w50.slots)}<Tip lang={props.lang} text={T.w50Sub(w50.slots, w50.target, w50.left)} /></> : T.w50Sub(w50.slots, w50.target, w50.left)}</small></span>
      </div>
      ) : null}
    </div>
  );
}

// ───── 07 C: Connectors + Weekly 50 rows in the Me Rings sheet ─────
export function ConnSheetRows(props: { lang: string; d: KxConnMe | null; onInvite: () => void; onPrizes: () => void; onRising?: () => void }) {
  const T = connTx(props.lang, connV2(props.d));
  const d = props.d;
  if (!d) return null;
  const fr = d.friends.filter((f) => f.active);
  const pending = d.friends.find((f) => !f.active);
  const sub = [d.me.rank && d.me.rank > 1 && d.me.above ? T.more(Math.max(1, d.me.above.n - d.me.n + 1), d.me.above.rank) : '',
    pending ? T.days(pending.first_name, pending.days, connOf(d)) : '', !d.me.n && !pending ? T.invite : ''].filter(Boolean).join(' · ');
  return (
    <>
      <button type="button" className="mc-row" id="meSheetConn" onClick={props.onInvite}>
        <span className="mc-e cn-e" aria-hidden="true">{fr.length ? <Faces faces={fr.map((f) => ({ user_id: f.user_id, pv: f.pv }))} n={fr.length} size={22} /> : '🤝'}</span>
        <span className="mc-t"><b>{T.sheetConn(d.me.n ? d.me.rank : null)}</b>{sub ? <small>{sub}</small> : null}</span>
        <span className="mc-go">{T.invite.split(' ')[0]}<i aria-hidden="true">›</i></span>
      </button>
      {RISING50_ON && d.w50.amount > 0 ? (   /* 15 Dec: no ฿0 Rising row; patch13: no Rising 50 at all */
      <button type="button" className="mc-row" id="meSheetW50" onClick={d.w50.mine ? props.onPrizes : d.w50.new === false ? props.onInvite : (props.onRising || props.onPrizes)}>
        <span className="mc-e" aria-hidden="true">⚡</span>
        <span className="mc-t"><b>{T.sheetW50}{d.w50.mine ? ' ✓' : ''}</b>
          <small>{d.w50.mine ? T.sheetW50Got(d.w50.amount, d.w50.left) : d.w50.new === false ? T.riseOld : T.sheetW50Go(d.w50.target, d.w50.left)}</small></span>
        <span className="mc-go">{d.w50.mine ? T.prizesGo : d.w50.new === false ? T.invite.split(' ')[0] : (props.lang === 'th' ? 'ดูการแข่ง' : tx('Race'))}<i aria-hidden="true">›</i></span>
      </button>
      ) : null}
    </>
  );
}

// ───── 08 C: friends card under the Rings math (my own) ─────
export function ConnMathCard(props: { lang: string; d: KxConnMe | null; onOpen: () => void }) {
  const T = connTx(props.lang);
  const d = props.d;
  if (!d || !d.friends.length) return null;
  const n = d.friends.length;
  return (
    <button type="button" className="cn-mathcard" id="cnMathCard" onClick={props.onOpen}>
      <Faces faces={d.friends.map((f) => ({ user_id: f.user_id, pv: f.pv }))} n={n} size={26} />
      <span><b>{T.joinedLine(n)}</b><small>{T.joinedSub}</small></span>
      {d.me.rank && d.me.n ? <em>#{d.me.rank} ›</em> : <em>›</em>}
    </button>
  );
}

// ───── 09 C: profile card (Brought X friends · Won Connectors N weeks · Super Connector) ─────
export function ConnProfileCard(props: { lang: string; userId: string }) {
  const T = connTx(props.lang);
  const [p, setP] = useState<KxConnProfile | null>(null);
  useEffect(() => {
    let dead = false;
    setP(null);
    kxConnProfile(props.userId).then((x) => { if (!dead && x) { setP(x); void ensureBoardPhotos(x.faces); } }).catch(() => undefined);
    return () => { dead = true; };
  }, [props.userId]);
  if (!p || p.brought < 1) return null;
  return (
    <div className={`cn-prof${p.super ? ' sup' : ''}`} id="cnProfile" data-brought={p.brought}>
      <Faces faces={p.faces} n={Math.min(p.brought, p.faces.length)} size={30} />
      <span><b>{T.brought(p.brought)}</b>{p.won_weeks > 0 ? <small>{T.won(p.won_weeks)}</small> : null}</span>
      {p.super ? <i className="cn-super" id="cnSuper">✦ {T.superTag}</i> : null}
    </div>
  );
}

// ───── 13 B: Last week's winners (both boards) ─────
export function LastWeekSheet(props: { lang: string; onClose: () => void }) {
  const T = connTx(props.lang);
  const [v, setV] = useState<0 | 1>(0);
  const [d, setD] = useState<{ week: string | null; weekly: KxLastWin[]; connectors: KxLastWin[] } | null>(null);
  useBoardPhotosVer();
  useEffect(() => {
    kxLastWeekWinners().then((x) => { setD(x); if (x) void ensureBoardPhotos([...x.weekly, ...x.connectors]); }).catch(() => setD({ week: null, weekly: [], connectors: [] }));
  }, []);
  const list = d ? (v === 0 ? d.weekly : d.connectors) : [];
  const wk = d?.week ? (() => {
    const a = Date.parse(`${d.week}T00:00:00Z`); const f = (t: number, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(isTh(props.lang) ? 'th-TH' : 'en-GB', { ...o, timeZone: 'UTC' }).format(t);
    return `${f(a, { day: 'numeric' })}–${f(a + 6 * 864e5, { day: 'numeric', month: 'short' })}`;
  })() : '';
  return (
    <Sheet id="cnLastWeek" label={T.lwTitle} onClose={props.onClose}>
      <h2>{T.lwTitle}</h2>
      {wk ? <p className="cn-sub2">{T.lwWeek(wk)}</p> : null}
      <Tabs a={T.weekly} b={T.conn} v={v} on={setV} />
      {d === null ? <p className="cn-sub2">…</p> : list.length === 0 ? <p className="cn-sub2" id="cnLwNone">{T.lwNone}</p> : (
        <div className="cn-lw">
          {list.map((w) => {
            const ph = boardPhoto(w.user_id, w.pv);
            return (
              <div className="cn-lwr" key={w.user_id + w.rank} data-rank={w.rank}>
                <span className="n">{w.rank}</span>
                <i className="cn-face" style={{ width: 40, height: 40, ...(ph ? { backgroundImage: `url('${ph}')` } : {}) }}>{ph ? '' : w.first_name.charAt(0).toUpperCase()}</i>
                <span className="t"><b>{w.first_name}{w.both ? <em className="cn-both">{T.both}</em> : null}</b><small>{v === 0 ? T.ringsN(w.rings || 0) : T.friends(w.n || 0)}</small></span>
                <b className="a">{baht(w.amount)}</b>
              </div>
            );
          })}
        </div>
      )}
      <p className="cn-foot">{T.lwFoot}</p>
    </Sheet>
  );
}

// ───── Coming soon teaser, variant B (founder pick 29 Nov): two half-width photo cards, in-app only, no dates, no amounts ─────
export function ComingSoon(props: { lang: string }) {
  const T = connTx(props.lang);
  const rv7 = useRv7();
  return (
    <div className="cs-b" id="kxComingSoon">
      <div className="cs-h">{tx(T.soon)}</div>
      <div className="cs-grid">
        <div className="cs-card"><div className="cs-ph cs-cafe" /><i className="cs-stk" aria-hidden="true" /><div className="cs-cap"><b>{T.cafeT}</b>{rv7 ? <Tip lang={props.lang} text={tx(T.cafeS)} /> : <small>{tx(T.cafeS)}</small>}</div></div>
        <div className="cs-card"><div className="cs-ph cs-roof" /><div className="cs-cap"><b>{T.nightT}</b>{rv7 ? <Tip lang={props.lang} text={tx(T.nightS)} /> : <small>{tx(T.nightS)}</small>}</div></div>
      </div>
    </div>
  );
}

// ───── 10 D (founder pick, with 10 B): the Activity row = the newest friend who joined through me, the faces of all my friends this week, my Connectors place ─────
export function ConnActivityRow(props: { lang: string; d: KxConnMe | null; onPerson: (id: string) => void; ago: (iso: string) => string }) {
  const { lang, d } = props;
  useBoardPhotosVer();
  const fr = (d?.friends || []).filter((f) => f.this_week).sort((a, b) => Date.parse(b.joined_at) - Date.parse(a.joined_at));
  if (!d || !fr.length) return null;
  const th = lang === 'th';
  const last = fr[0];
  const rk = d.me.n ? d.me.rank : null;
  const more = rk && rk > 1 && d.me.above ? Math.max(1, d.me.above.n - d.me.n + 1) : null;
  const head = th
    ? `🎉 ${last.first_name} สมัครผ่านคุณแล้ว${rk ? ` · ตอนนี้คุณเป็นคอนเนคเตอร์อันดับ ${rk}${more ? ` อีก ${more} เพื่อนถึงอันดับ ${rk - 1}` : ''}` : ''}`
    : tx("🎉 {0} joined through you{1}", last.first_name, rk ? ` · you’re now #${rk} Connector${more ? `, ${more} more ${more === 1 ? 'friend' : 'friends'} to #${rk - 1}` : ''}` : '');
  const sub = th ? `เพื่อน ${fmtN(fr.length)} คน${rk ? ` · คอนเนคเตอร์อันดับ ${rk}` : ''}` : `${fmtN(fr.length)} ${fr.length === 1 ? 'friend' : 'friends'}${rk ? ` · #${rk} Connector` : ''}`;
  const ph = boardPhoto(last.user_id, last.pv);
  return (
    <div className="li new cn-act" id="actConnRow" data-activity="friend_join">
      <button type="button" className="av" aria-label={last.first_name} onClick={() => props.onPerson(last.user_id)}>
        <i className="kx-av" style={{ width: 44, height: 44, ...(ph ? { backgroundImage: `url('${ph}')` } : {}) }} aria-hidden="true">{ph ? '' : last.first_name.charAt(0).toUpperCase()}</i>
      </button>
      <button type="button" className="who" onClick={() => props.onPerson(last.user_id)}>
        <span className="n">{head}<small>{props.ago(last.joined_at)}</small>
          <span className="cn-actf"><Faces faces={fr.map((f) => ({ user_id: f.user_id, pv: f.pv }))} n={fr.length} size={20} /><em>{sub}</em></span></span>
      </button>
      <button type="button" className="pb cn-hi" id="actSayHi" onClick={() => props.onPerson(last.user_id)}>{th ? 'ทักทาย' : tx('Say hi')}</button>
    </div>
  );
}
