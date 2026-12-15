/**
 * Me v2 (4 Dec 2026, founder: the old Me "Shitty design. No one will like it."). Test site first.
 * Borrowed patterns: Instagram (photo-first header + 3-number stat row + Reel grid), BeReal (your own photo IS the page),
 * Strava (this week's standing as the headline), Duolingo (today's goal + streak line that pulls you back), Hinge (quiet
 * secondary edits under the photo, never big round icon buttons).
 * Kring tokens (rv2.css): ink #0B0A12, surface #1A1B2C, ring blue #737BFF (buttons #858CFF → #5B6CFF), gold #D8B477,
 * muted #A6A4B5. No pink. One primary action: "Post a Reel" (no Reels yet) or the board line (active members).
 * Every old function stays reachable: edit, share card, my code, settings, install, aura, traveller tag, opening question, activity, help.
 */
import { Tip } from './V9Info';
import { AlertsCard } from './V7Alerts';
import { V7VisitorHearts } from './V7VisitorHearts';
import React, { useEffect, useState } from 'react';
import { useRv7 } from './revamp7';
import { d2PosOf, dailySet, raceV2, savedBalance, type DailySet, type SavedBalance } from './soiApi';
import { MeDrawers, MeIconRow, meLayTx, meLayoutPreview, type MeSection } from './MeLayout15';
import { d2PrizeLine, useD2 } from './d2Switch';
import type { RaceV2 } from './daily2';
import { goalLine, rv7Tx } from './rv7Strings';
import { usePosters, type GoReel } from './V5Go';
import { memberPhotos, type MemberPhoto } from './ret10';
import { PHOTO_VIEW } from './V5Ret10';
import './meV2.css';
import { Levels9 } from './Levels9';
import './meTidy10.css';
import type { V5Profile } from './v5Live';
import { kxMyLevel, type KxCardExtras, type KxRanking } from './v5Kx';
import type { ChipTasks } from './V5Me';
import { MyPrizesBtn } from './V5Ret10';
import { Kr7Rings } from './Kr7Rings';
import { MeWallet } from './meWallet';

type Tx = (en: string) => string;
const T = {
  en: { since: 'since {0}', board: 'You’re #{0} this week', boardNo: 'Post a Reel to get on this week’s board', toPrize: '{0} Rings to a prize', prize: 'Win up to ฿1,200 a week + ฿60 a day',
    rings: 'Rings this week', reels: 'Reels', friends: 'Friends', tasks: 'Today’s tasks', tasksN: '{0} of {1} done', tasksGo: 'Do them',
    first: 'Post your first Reel', firstP: 'A short clip of your city. Likes and saves become Rings.', firstBtn: 'Post a Reel', example: 'Like this one',
    edit: 'Edit profile', share: 'Share card', code: 'My code', more: 'More', trav: 'Traveller tag', qa: 'Today’s question', act: 'Activity', help: 'Help', shareApp: 'Share Kring', rate: 'Rate Kring', settings: 'Settings', verified: 'Verified', saved: 'Saved',
    invite: 'Invite a friend', inviteS: 'Earn Rings when they verify', post: 'Post a Reel', postS: 'Likes and saves become Rings',
    ghost: 'Ghost mode · nobody can see you', ghostSee: 'See this week’s leaderboard',
    rankR: '#{0} this week', ringsN: '{0} Rings', ring1: '1 Ring' },
  th: { since: 'ตั้งแต่ {0}', board: 'คุณอยู่อันดับ {0} สัปดาห์นี้', boardNo: 'ลงรีลเพื่อขึ้นบอร์ดสัปดาห์นี้', toPrize: 'อีก {0} ริงได้รางวัล', prize: 'รับสูงสุด ฿1,200 ต่อสัปดาห์ + ฿60 ต่อวัน',
    rings: 'ริงสัปดาห์นี้', reels: 'รีล', friends: 'เพื่อน', tasks: 'ภารกิจวันนี้', tasksN: 'ทำแล้ว {0} จาก {1}', tasksGo: 'ไปทำเลย',
    first: 'ลงรีลแรกของคุณ', firstP: 'คลิปสั้นๆ จากเมืองของคุณ ไลก์และเซฟกลายเป็นริง', firstBtn: 'ลงรีล', example: 'แบบนี้เลย',
    edit: 'แก้ไขโปรไฟล์', share: 'แชร์การ์ด', code: 'โค้ดของฉัน', more: 'เพิ่มเติม', trav: 'แท็กนักท่องเที่ยว', qa: 'คำถามวันนี้', act: 'กิจกรรม', help: 'ช่วยเหลือ', shareApp: 'แชร์กริ๊ง!', rate: 'ให้คะแนนกริ๊ง!', settings: 'ตั้งค่า', verified: 'ยืนยันแล้ว', saved: 'ที่บันทึกไว้',
    invite: 'ชวนเพื่อน', inviteS: 'ได้ริงเมื่อเพื่อนยืนยันหน้า', post: 'ลงรีล', postS: 'ไลก์และเซฟกลายเป็นริง',
    ghost: 'โหมดล่องหน · ไม่มีใครเห็นคุณ', ghostSee: 'ดูอันดับสัปดาห์นี้',
    rankR: 'อันดับ {0} สัปดาห์นี้', ringsN: '{0} ริง', ring1: '1 ริง' },
  // round 6 (the whole revamp in all six app languages)
  zh: { since: '{0} 加入', board: '本周第 {0} 名', boardNo: '发一条 Reel 就能上本周榜单', toPrize: '再 {0} 个 Ring 拿奖品', prize: '最高每周 ฿1,200 + 每天 ฿60',
    rings: '本周 Ring', reels: 'Reels', friends: '好友', tasks: '今日任务', tasksN: '已完成 {0}/{1}', tasksGo: '去完成',
    first: '发你的第一条 Reel', firstP: '拍一段你城市的短片。点赞和收藏都会变成 Ring。', firstBtn: '发 Reel', example: '比如这条',
    edit: '编辑资料', share: '分享名片', code: '我的码', more: '更多', trav: '旅行者标签', qa: '今日问题', act: '动态', help: '帮助', shareApp: '分享 Kring', rate: '给 Kring 评分', settings: '设置', verified: '已验证', saved: '收藏',
    invite: '邀请好友', inviteS: '好友完成验证后你得 Ring', post: '发 Reel', postS: '点赞和收藏都会变成 Ring',
    ghost: '隐身模式 · 没人看得到你', ghostSee: '看本周排行榜',
    rankR: '本周第 {0} 名', ringsN: '{0} 个 Ring', ring1: '1 个 Ring' },
  hi: { since: '{0} से', board: 'इस हफ़्ते आप #{0} हैं', boardNo: 'इस हफ़्ते की रैंकिंग में आने के लिए Reel पोस्ट करें', toPrize: 'इनाम तक {0} Rings', prize: 'हफ़्ते में ฿1,200 + रोज़ ฿60 तक जीतें',
    rings: 'इस हफ़्ते के Rings', reels: 'Reels', friends: 'दोस्त', tasks: 'आज के टास्क', tasksN: '{1} में से {0} पूरे', tasksGo: 'करें',
    first: 'अपनी पहली Reel पोस्ट करें', firstP: 'अपने शहर की एक छोटी क्लिप। लाइक और सेव Rings बनते हैं।', firstBtn: 'Reel पोस्ट करें', example: 'जैसे यह',
    edit: 'प्रोफ़ाइल बदलें', share: 'कार्ड शेयर करें', code: 'मेरा कोड', more: 'और', trav: 'ट्रैवलर टैग', qa: 'आज का सवाल', act: 'गतिविधि', help: 'मदद', shareApp: 'Kring शेयर करें', rate: 'Kring को रेट करें', settings: 'सेटिंग्स', verified: 'वेरिफ़ाइड', saved: 'सेव किए',
    invite: 'दोस्त को बुलाएँ', inviteS: 'उनके वेरिफ़ाई करने पर Rings पाएँ', post: 'Reel पोस्ट करें', postS: 'लाइक और सेव Rings बनते हैं',
    ghost: 'घोस्ट मोड · आपको कोई नहीं देख सकता', ghostSee: 'इस हफ़्ते की रैंकिंग देखें',
    rankR: 'इस हफ़्ते #{0}', ringsN: '{0} Rings', ring1: '1 Ring' },
  ja: { since: '{0}から', board: '今週{0}位', boardNo: 'Reelを投稿して今週のランキングに入ろう', toPrize: 'あと{0} Ringで賞品', prize: '最大 週฿1,200 + 1日฿60',
    rings: '今週のRing', reels: 'Reels', friends: '友だち', tasks: '今日のタスク', tasksN: '{0}/{1} 完了', tasksGo: 'やる',
    first: '最初のReelを投稿', firstP: '街の短いクリップを。いいねと保存がRingになります。', firstBtn: 'Reelを投稿', example: 'こんな感じ',
    edit: 'プロフィール編集', share: 'シェア', code: 'マイコード', more: 'その他', trav: '旅行者タグ', qa: '今日の質問', act: 'アクティビティ', help: 'ヘルプ', shareApp: 'Kringをシェア', rate: 'Kringを評価', settings: '設定', verified: '認証済み', saved: '保存済み',
    invite: '友だちを招待', inviteS: '友だちが認証するとRingがもらえる', post: 'Reelを投稿', postS: 'いいねと保存がRingになります',
    ghost: 'ゴーストモード · 誰にも見えません', ghostSee: '今週のランキングを見る',
    rankR: '今週{0}位', ringsN: '{0} Ring', ring1: '1 Ring' },
  ko: { since: '{0}부터', board: '이번 주 {0}위', boardNo: 'Reel을 올리고 이번 주 순위에 들어가요', toPrize: '상품까지 {0}링', prize: '최대 주 ฿1,200 + 하루 ฿60',
    rings: '이번 주 링', reels: '릴스', friends: '친구', tasks: '오늘의 미션', tasksN: '{1}개 중 {0}개 완료', tasksGo: '하러 가기',
    first: '첫 Reel 올리기', firstP: '내 도시의 짧은 클립. 좋아요와 저장이 링이 돼요.', firstBtn: 'Reel 올리기', example: '이런 느낌',
    edit: '프로필 수정', share: '카드 공유', code: '내 코드', more: '더보기', trav: '여행자 태그', qa: '오늘의 질문', act: '활동', help: '도움말', shareApp: 'Kring 공유', rate: 'Kring 평가하기', settings: '설정', verified: '인증됨', saved: '저장됨',
    invite: '친구 초대', inviteS: '친구가 인증하면 링을 받아요', post: 'Reel 올리기', postS: '좋아요와 저장이 링이 돼요',
    ghost: '고스트 모드 · 아무도 나를 못 봐요', ghostSee: '이번 주 순위 보기',
    rankR: '이번 주 {0}위', ringsN: '{0}링', ring1: '1링' },
};
/** 13 Dec (daily rules v2, fix 12): the rank line from today's race, only while daily_rules_v2 = 1 */
const D2ME: Record<string, { board: string; boardNo: string; rankR: string }> = {
  en: { board: 'You’re #{0} today', boardNo: 'Earn Rings to join today’s race', rankR: '#{0} today' },
  th: { board: 'วันนี้คุณอันดับ {0}', boardNo: 'เก็บริงเพื่อเข้าแข่งวันนี้', rankR: 'อันดับ {0} วันนี้' },
  zh: { board: '今天第 {0} 名', boardNo: '赚 Ring 加入今日比赛', rankR: '今天第 {0} 名' },
  hi: { board: 'आज आप #{0} हैं', boardNo: 'Rings कमाएँ और आज की रेस में आएँ', rankR: 'आज #{0}' },
  ja: { board: '今日{0}位', boardNo: 'Ringを集めて今日のレースへ', rankR: '今日{0}位' },
  ko: { board: '오늘 {0}위', boardNo: '링을 모아 오늘의 레이스에 참가하세요', rankR: '오늘 {0}위' },
};
const fmt = (s: string, ...a: (string | number)[]) => a.reduce<string>((o, v, i) => o.replace(`{${i}}`, String(v)), s);
const Ic = {
  gear: <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="12" cy="12" r="3" /><path d="M12 2.8v2.4M12 18.8v2.4M4.2 4.2l1.7 1.7M18.1 18.1l1.7 1.7M2.8 12h2.4M18.8 12h2.4M4.2 19.8l1.7-1.7M18.1 5.9l1.7-1.7" strokeLinecap="round" /></svg>,
  share: <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12 15V3M7.5 7.5 12 3l4.5 4.5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6" /></svg>,
  chev: <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="m9 6 6 6-6 6" /></svg>,
  check: <svg viewBox="0 0 24 24" width="18" height="18"><circle cx="12" cy="12" r="11" fill="#737BFF" /><path d="M7 12.5l3.2 3.2L17 9" stroke="#fff" strokeWidth="2.4" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>,
};

/** 9 Dec: the level counts only Rings earned (ledger), read from kr8_my_level(); if the call fails the phone's own count is used */
function useSrvLifetime(on: boolean, fallback: number | null): number | null {
  const [srv, setSrv] = useState<number | null | undefined>(undefined);
  useEffect(() => {
    if (!on) return;
    let off = false;
    kxMyLevel().then((r) => { if (!off) setSrv(r && typeof r.lifetime === 'number' ? r.lifetime : null); }).catch(() => { if (!off) setSrv(null); });
    return () => { off = true; };
  }, [on]);
  return srv === undefined ? null : srv ?? fallback;
}

export interface MeV2Props {
  lang: string; L: Tx; p: V5Profile; kx: KxCardExtras | null | undefined; week: KxRanking | null | undefined;
  reelCount?: number; joinedAt?: string | null; tasks: ChipTasks | null | undefined; examplePoster?: string | null;
  reelsSlot: React.ReactNode; lockSlot?: React.ReactNode; /** 9 Dec: the Monday-to-Sunday recap row */ recapSlot?: React.ReactNode; moreSlot?: React.ReactNode; installSlot?: React.ReactNode; unread?: boolean;
  onPost: () => void; onRanking: () => void; onTasks: () => void; onEdit: () => void; onShare: () => void; onCode: () => void;
  onSettings: () => void; onActivity: () => void; onHelp: () => void; onTraveller: () => void; onQa?: () => void; onFriends: () => void; onSaved: () => void;
  /** funnel revamp (4 Dec): the next action for an active member, invite a friend for Rings */ onInvite?: () => void;
  /** 10 Dec (Play testers): "Share Kring" opens the same Bring-your-friends panel (my ?ref= link); "Rate Kring" only inside the Android app */
  onShareApp?: () => void; onRate?: () => void;
  /** 0061 ghost account (the founder's #117 via kringapp.com/ghost): hidden from the board, can't post */
  ghost?: boolean;
  /** 9 Dec levels: lifetime Rings when the card extras have not arrived yet (comes from the Rewards load) */ lifetime?: number | null;
  /** 4 Dec hotfix (member #74 report): Me v2 had no way into Rewards / My prizes (the old Rings chip sheet was the only door).
   *  "Rings this week" and a small "My prizes 🎁" pill under the board line now open the Rewards page at My prizes. */
  onPrizes?: () => void;
  /** 4 Dec hotfix (founder): the floating leaderboard orb (LeaderOrb) and the Rings chip (+ its sheet), exactly as on the classic Me */
  orbSlot?: React.ReactNode; ringsSlot?: React.ReactNode;
  /** 5 Dec (iPhone QA #4): the member's own profile has arrived (followers, Reels). Until then: calm grey shapes, never zeros. */
  pReady?: boolean;
  /** revamp round 3: the member's own Reels (and photos) as a 3-column grid on Me */
  gridReels?: GoReel[] | null; onOpenReel?: (i: number) => void;
}

/**
 * What the week-board line does. 4 Dec bugfix (founder: "I can't see the leaderboard via [the ghost link]"): a ghost account is never ON the
 * board (kr8_week_board_fast leaves ghosts out, so week.me is null), and Me v2 sent every member who is not on the board to "Post a Reel",
 * which ghost mode refuses. The leaderboard was unreachable. A ghost now always opens the leaderboard.
 */
export function meBoardAction(onBoard: boolean, ghost: boolean): 'ranking' | 'post' {
  return onBoard || ghost ? 'ranking' : 'post';
}

export function MeV2(p: MeV2Props) {
  const d2 = useD2();
  const [race, setRace] = useState<RaceV2 | null>(null);
  useEffect(() => { if (!d2) return; let dead = false; void raceV2().then((r) => { if (!dead && r && r.v === 2) setRace(r); }).catch(() => undefined); return () => { dead = true; }; }, [d2]);
  const t0 = (T as Record<string, typeof T.en>)[p.lang] || T.en;
  const t = d2 ? { ...t0, ...(D2ME[p.lang] || D2ME.en), prize: d2PrizeLine(p.lang) } : t0;
  const dPos = d2PosOf(race?.me);   // patch13: the shared rule (Rewards + Daily set read the same)
  // 5 Dec (iPhone QA #4): unknown numbers show as grey shapes (no "0", no "Post your first Reel") until they arrive
  const reels: number | null = p.reelCount ?? (p.pReady === false ? null : p.p.reels.length);
  const ringsKnown = !!(p.week || p.kx);
  const sk = <i className="m3-sk" aria-hidden="true" />;
  const me = p.week?.me || null;
  const gap = p.week?.gap?.target?.need ?? null;
  const weekRings = me?.rings ?? p.kx?.week ?? 0;
  const since = (() => { try { return p.joinedAt ? new Date(p.joinedAt).toLocaleDateString(({ th: 'th-TH', zh: 'zh-CN', hi: 'hi-IN', ja: 'ja-JP', ko: 'ko-KR' } as Record<string, string>)[p.lang] || 'en-GB', { month: 'short', year: 'numeric' }) : ''; } catch { return ''; } })();
  const area = p.p.area && p.p.area !== 'Bangkok' ? p.L(p.p.area) : p.L('Bangkok');
  const sub = [area, since ? fmt(t.since, since) : (p.kx?.member_no ? `#${p.kx.member_no}` : '')].filter(Boolean).join(' · ');
  const row = (id: string, label: string, on: () => void, dot = false) => (
    <button type="button" className="m2-row" id={id} onClick={on}><span>{label}{dot ? <i className="m2-dot" aria-hidden="true" /> : null}</span>{Ic.chev}</button>
  );
  const base = (import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL || '/app/';
  // revamp 7 Dec: the same row opens the Daily set (3 dots: flip · vote · heart 3)
  const rv7 = useRv7();
  const [exOk, setExOk] = useState(true);
  const [ds, setDs] = useState<DailySet | null>(null);
  useEffect(() => { if (rv7) void dailySet().then(setDs); }, [rv7]);
  const dsOf = rv7 && ds ? { done: [ds.flip, ds.vote, ds.hearts >= (ds.hearts_goal || 3)].filter(Boolean).length, of: 3 } : null;
  const tasksOf = dsOf || (p.tasks && p.tasks.of > 0 ? p.tasks : null);
  // revamp 7 Dec (founder, 6 Dec): ONE night photo (the page background), avatar ring, one rank line, line icons, a stats strip that never
  // sits on faces, a compact first-Reel row. Every door of the classic Me stays (same ids), only the look changes.
  const [photos7, setPhotos7] = useState<MemberPhoto[] | null>(null);
  useEffect(() => { if (rv7 && p.p.user_id) void memberPhotos(p.p.user_id).then((x) => setPhotos7(x || []), () => setPhotos7([])); }, [rv7, p.p.user_id]);
  const posters7 = usePosters(rv7 ? (p.gridReels || []).map((r) => r.poster_path) : []);
  const [scrolled, setScrolled] = useState(false);
  // 15 Dec "less clutter" preview (harness only; null for every member = today's layout)
  const lay = rv7 ? meLayoutPreview() : null;
  const [bal, setBal] = useState<SavedBalance | null | undefined>(undefined);
  useEffect(() => { if (!lay) return; let off = false; void savedBalance().then((r) => { if (!off) setBal(r || null); }).catch(() => { if (!off) setBal(null); }); return () => { off = true; }; }, [lay]);
  // 10 Dec Me tidy: one server read of lifetime Rings feeds both the avatar Lv pill and the Level stat (tap opens the same ladder)
  const lifetime = useSrvLifetime(!!rv7, p.lifetime ?? (p.kx ? p.kx.lifetime ?? 0 : null));
  useEffect(() => {
    if (!rv7) return;
    const el = document.getElementById('s-me'); if (!el) return;
    const on = () => setScrolled(el.scrollTop > 6);
    el.addEventListener('scroll', on, { passive: true }); on();
    return () => el.removeEventListener('scroll', on);
  }, [rv7]);
  if (rv7) {
    const tiles = [
      ...(p.gridReels || []).map((r, i) => ({ key: 'r' + r.id, img: posters7[r.poster_path] || '', reel: true, open: () => p.onOpenReel?.(i) })),
      ...(photos7 || []).map((ph) => ({ key: 'p' + ph.id, img: ph.photo, reel: false, open: () => { try { window.dispatchEvent(new CustomEvent(PHOTO_VIEW, { detail: { ...ph, mine: true, user: p.p.user_id } })); } catch { /* */ } } })),
    ];
    const row7 = (id: string, label: string, on: () => void, ic: React.ReactNode, dot = false) => (
      <button type="button" className="m2-row" id={id} onClick={on}><span><svg className="m7-ri" viewBox="0 0 24 24" aria-hidden="true">{ic}</svg>{label}{dot ? <i className="m2-dot" aria-hidden="true" /> : null}</span>{Ic.chev}</button>
    );
    const goBoard = meBoardAction(!!me, !!p.ghost) === 'ranking' ? p.onRanking : p.onPost;
    // 10 Dec tidy v2 (founder: "Why so much big things"): compact and light. One slim rank line (no box) with the small Rings logo and
    // My prizes, a small pink prize line under it, the alerts bell in the top bar, the actions and a slim Post a Reel on one row, and the
    // numbers as one short line. Same doors and ids as before (#meBoard, #meRings, #meOrb, #mePrizes, #meAlerts, #mePostBig).
    const rankHead = d2 ? (p.ghost ? t.ghost : race ? (dPos ? fmt(t.rankR, dPos) : t.boardNo) : null)
      : !p.week && !p.ghost ? null : p.ghost && !me ? t.ghost : me ? fmt(t.rankR, me.all_rank || me.rank) : t.boardNo;
    const rankGoal = me && !d2 ? (() => {
      const rk = me.all_rank || me.rank; const up = (p.week?.rows || []).find((r) => r.rank === rk - 1);
      return goalLine(p.lang, me.rings, p.week?.floor || 50, up ? { rings: up.rings, rank: up.rank } : null);
    })() : '';
    const friends = p.pReady === false && p.p.followers == null ? sk : (Number(p.p.followers) || 0);
    const prizeDot = (p.kx?.prizes ?? 0) > 0;
    const tasksBtn = tasksOf ? (
      <button type="button" className="m3-tasks m7-tasks" id="meTasks" onClick={p.onTasks}>
        <span className="m3-tl"><b>{dsOf ? rv7Tx(p.lang)('hwDaily') : t.tasks}</b><small>{fmt(t.tasksN, tasksOf.done, tasksOf.of)}</small></span>
        <span className="m3-bar" aria-hidden="true">{Array.from({ length: tasksOf.of }, (_, i) => <i key={i} className={i < tasksOf.done ? 'on' : ''} />)}</span>
        <span className="m3-go">{t.tasksGo}{Ic.chev}</span>
      </button>
    ) : null;
    const statsLine = (
      <div className="m7-sl" role="list">
        <div role="listitem"><b>{reels === null ? sk : reels}</b>{t.reels}</div>
        <i aria-hidden="true">·</i>
        <button type="button" role="listitem" onClick={p.onFriends}><b>{friends}</b>{t.friends}</button>
      </div>
    );
    // 15 Dec "less clutter" preview: identity + rank + prize line stay; the numbers sit beside an always-visible Post a Reel; the rest folds away
    const layBody = lay ? (() => {
      const lx = meLayTx(p.lang);
      const IC = {
        wallet: <><rect x="3" y="6" width="18" height="13" rx="3" /><path d="M3 10h18M16 14.5h2" /></>,
        today: <><circle cx="12" cy="12" r="9" /><path d="M8 12.5l2.8 2.8 5.7-5.8" /></>,
        year: <><rect x="4" y="5" width="16" height="15" rx="2.5" /><path d="M4 10h16M9 3v4M15 3v4" /></>,
        saved: <path d="M7 4h10v16l-5-4-5 4z" />,
        more: <><circle cx="5.5" cy="12" r="1.3" /><circle cx="12" cy="12" r="1.3" /><circle cx="18.5" cy="12" r="1.3" /></>,
        gift: <><rect x="4" y="9" width="16" height="11" rx="2" /><path d="M12 9v11M4 13h16M12 9c-1.5-3-5-3.5-5-1.2C7 9 9.5 9 12 9zM12 9c1.5-3 5-3.5 5-1.2C17 9 14.5 9 12 9z" /></>,
        edit: <><path d="M4 20h4L19 9l-4-4L4 16z" /><path d="M13.5 6.5l4 4" /></>,
        share: <path d="M12 15V3M7.5 7.5 12 3l4.5 4.5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6" />,
        code: <><rect x="4" y="4" width="6" height="6" rx="1" /><rect x="14" y="4" width="6" height="6" rx="1" /><rect x="4" y="14" width="6" height="6" rx="1" /><path d="M14 14h2v2h-2zM18 14h2M14 18h2M18 18h2v2" /></>,
      };
      const unfinished = !!tasksOf && tasksOf.done < tasksOf.of;
      const wallet: MeSection = { key: 'wallet', label: lx.wallet, icon: IC.wallet, dot: prizeDot,
        summary: bal && typeof bal.balance_thb === 'number' ? <strong>{`฿${Math.round(bal.balance_thb).toLocaleString('en-US')}`}</strong> : null,
        body: <>{bal ? <MeWallet lang={p.lang} saved={bal} onOpen={p.onPrizes || p.onRanking} /> : null}{p.onPrizes ? row7('mePrizes', rv7Tx(p.lang)('myPrizes'), p.onPrizes, IC.gift, prizeDot) : null}</> };
      const today: MeSection | null = tasksOf ? { key: 'today', label: lx.today, icon: IC.today, dot: unfinished,
        summary: <><span className="m15-dots" aria-hidden="true">{Array.from({ length: tasksOf.of }, (_, i) => <i key={i} className={i < tasksOf.done ? 'on' : i === tasksOf.done ? 'nx' : ''} />)}</span>{fmt(t.tasksN, tasksOf.done, tasksOf.of)}</>,
        body: <>{tasksBtn}{reels === 0 ? <p className="m15-idea">{t.firstP}</p> : null}</> } : null;
      const rows = (<>
        {row7('meEdit', t.edit, p.onEdit, IC.edit)}
        {row7('meShareCard', t.share, p.onShare, IC.share)}
        {row7('meCode', t.code, p.onCode, IC.code)}
        {row7('meTrav', t.trav, p.onTraveller, <><path d="M3 14l18-7-5 13-4-5-4 2z" /><path d="M12 15l4-5" /></>)}
        {p.onQa ? row7('meQa', t.qa, p.onQa, <><circle cx="12" cy="12" r="9" /><path d="M9.6 9.3a2.5 2.5 0 1 1 3.4 2.3c-.7.3-1 .8-1 1.5v.6M12 17h.01" /></>) : null}
        {row7('meActivity', t.act, p.onActivity, <path d="M12 21a2 2 0 0 0 2-2h-4a2 2 0 0 0 2 2zM6 17V11a6 6 0 0 1 12 0v6l2 2H4z" />, !!p.unread)}
        {p.onShareApp ? row7('meShareApp', t.shareApp, p.onShareApp, <><circle cx="18" cy="5" r="2.5" /><circle cx="6" cy="12" r="2.5" /><circle cx="18" cy="19" r="2.5" /><path d="M8.2 10.8l7.6-4.4M8.2 13.2l7.6 4.4" /></>) : null}
        {p.onRate ? row7('meRate', t.rate, p.onRate, <path d="M12 3.5l2.5 5.3 5.8.7-4.3 4 1.1 5.7L12 16.4l-5.1 2.8 1.1-5.7-4.3-4 5.8-.7z" />) : null}
        {row7('meHelp', t.help, p.onHelp, <><circle cx="12" cy="12" r="9" /><path d="M12 16v.01M12 8v5" /></>)}
      </>);
      const post = (
        <div className="m15-post">
          {statsLine}
          <button type="button" className="m7-postbig" id="mePostBig" onClick={p.onPost}><b aria-hidden="true">+</b>{t.post}</button>
        </div>
      );
      if (lay === 'v1') {
        const more: MeSection = { key: 'more', label: t.more, icon: IC.more, dot: !!p.unread, summary: lx.moreS,
          body: <>{p.recapSlot}{rows}{row7('meSaved', t.saved, p.onSaved, IC.saved)}</> };
        return <>{post}{p.lockSlot}<MeDrawers uid={p.p.user_id || 'me'} todayOpen={unfinished} sections={[wallet, ...(today ? [today] : []), more]} /></>;
      }
      const secs: MeSection[] = [wallet, ...(today ? [today] : []), { key: 'year', label: lx.year, icon: IC.year, body: p.recapSlot },
        { key: 'saved', label: t.saved, icon: IC.saved, onTap: p.onSaved }, { key: 'more', label: t.more, icon: IC.more, dot: !!p.unread, body: rows }];
      return <>{post}{p.lockSlot}<MeIconRow sections={secs} /></>;
    })() : null;
    return (
      <div className={`m7 m7t${scrolled ? ' sc' : ''}`} id="meV2" lang={p.lang}>
        <div className="m7-top">
          <span className="m2-inst">{p.installSlot}</span>
          {/* 10 Dec tidy v2: Prize alerts is a small bell here (shown only while Kring can't reach this member, same one-tap turn-on) */}
          <AlertsCard lang={p.lang} uid={p.p.user_id || null} where="me" compact />
          {/* 10 Dec tidy: the floating "?" (it sat over Daily set) is this round button on Me; same Help sheet */}
          <button type="button" className="m7-tic" id="meHelpTop" aria-label={t.help} onClick={p.onHelp}><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="M9.3 9.2a2.8 2.8 0 1 1 3.9 2.6c-.8.4-1.2.9-1.2 1.7v.6" /><path d="M12 17.4h.01" strokeWidth="2.4" /></svg></button>
          <button type="button" className="m7-tic" aria-label={t.share} onClick={p.onShare}>{Ic.share}</button>
          <button type="button" className="m7-tic" id="meSettings" aria-label={t.settings} onClick={p.onSettings}>{Ic.gear}</button>
        </div>
        <header className="m7-id">
          <span className="m7-ring">{p.p.photo ? <img src={p.p.photo} alt="" /> : <span className="m7-ini" aria-hidden="true">{[...(p.p.first_name || '•')][0]}</span>}</span>
          <Levels9 lang={p.lang} lifetime={lifetime} gender={(p.p as { gender?: string | null }).gender as never} />
          <h1>{p.p.first_name}{p.p.verified ? <span className="m7-v" title={t.verified}>{Ic.check}</span> : null}</h1>
          <p className="m7-sub">{sub}</p>
        </header>
        <section className="m7-rl" id="meRankCard">
          <div className="m7-c1">
            <div className="m7-rkw">
              <button type="button" className="m7-rank" id="meBoard" data-go={meBoardAction(!!me, !!p.ghost)} onClick={goBoard}>{rankHead ? <b className="m7-rk1">{rankHead}</b> : sk}</button>
              {me || rankGoal ? (
                <span className="m7-rkt">
                  {me ? <button type="button" className="m7-rk2" id="meRings" onClick={p.onPrizes || p.onRanking}><span aria-hidden="true">·</span>{weekRings === 1 ? t.ring1 : fmt(t.ringsN, weekRings)}</button> : null}
                  {rankGoal ? <Tip lang={p.lang} text={rankGoal} /> : null}
                </span>
              ) : null}
            </div>
            <button type="button" className="m7-orb" id="meOrb" aria-label={rv7Tx(p.lang)('rankingH')} onClick={p.onRanking}><Kr7Rings /></button>
            {p.onPrizes && !lay ? (
              <button type="button" className="m7-myp" id="mePrizes" data-dot={prizeDot ? '1' : '0'} onClick={p.onPrizes}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="9" width="16" height="11" rx="2" /><path d="M12 9v11M4 13h16M12 9c-1.5-3-5-3.5-5-1.2C7 9 9.5 9 12 9zM12 9c1.5-3 5-3.5 5-1.2C17 9 14.5 9 12 9z" /></svg>
                {rv7Tx(p.lang)('myPrizes')}{prizeDot ? <i className="dot" /> : null}
              </button>
            ) : null}
          </div>
          {/* 15 Dec (Thai tester): the pink prize line looked like a link and did nothing: it opens the race (the daily race under rules v2) */}
          <button type="button" className="m7-prize m7-prize-go" id="mePrizeLine" onClick={p.onRanking}>{t.prize.split(' + ')[0]}<span aria-hidden="true"> ›</span></button>
          {/* 13 Dec (founder): the Kring wallet inside the Rewards card */}
          {lay ? null : <MeWallet lang={p.lang} onOpen={p.onPrizes || p.onRanking} />}
        </section>
        {lay ? layBody : (<>
        <div className="m7-acts">
          <button type="button" id="meEdit" onClick={p.onEdit}><i><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16z" /><path d="M13.5 6.5l4 4" /></svg></i><span>{t.edit}</span></button>
          <button type="button" id="meShareCard" onClick={p.onShare}><i>{Ic.share}</i><span>{t.share}</span></button>
          <button type="button" id="meCode" onClick={p.onCode}><i><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="6" height="6" rx="1" /><rect x="14" y="4" width="6" height="6" rx="1" /><rect x="4" y="14" width="6" height="6" rx="1" /><path d="M14 14h2v2h-2zM18 14h2M14 18h2M18 18h2v2" /></svg></i><span>{t.code}</span></button>
          {/* 9 Dec balanced: "Post a Reel" always visible (same action as the tile); 10 Dec tidy v2: a slim pill on the same row */}
          <button type="button" className="m7-postbig" id="mePostBig" onClick={p.onPost}><b aria-hidden="true">+</b>{t.post}</button>
        </div>
        {p.lockSlot}
        {p.recapSlot}
        <div className="m7-sl" role="list">
          <div role="listitem"><b>{reels === null ? sk : reels}</b>{t.reels}</div>
          <i aria-hidden="true">·</i>
          <button type="button" role="listitem" onClick={p.onFriends}><b>{friends}</b>{t.friends}</button>
        </div>
        {tasksOf ? (
          <button type="button" className="m3-tasks m7-tasks" id="meTasks" onClick={p.onTasks}>
            <span className="m3-tl"><b>{dsOf ? rv7Tx(p.lang)('hwDaily') : t.tasks}</b><small>{fmt(t.tasksN, tasksOf.done, tasksOf.of)}</small></span>
            <span className="m3-bar" aria-hidden="true">{Array.from({ length: tasksOf.of }, (_, i) => <i key={i} className={i < tasksOf.done ? 'on' : ''} />)}</span>
            <span className="m3-go">{t.tasksGo}{Ic.chev}</span>
          </button>
        ) : null}
        </>)}
        <V7VisitorHearts lang={p.lang} uid={p.p.user_id || null} />
        {/* round 3 (founder): an Instagram-style grid of my own Reels and photos; empty → one "Post your first Reel" tile */}
        <div className="m7-grid" id="meGrid">
          {reels === null && photos7 === null ? <><i className="m7-gsk" /><i className="m7-gsk" /><i className="m7-gsk" /></> : tiles.length ? tiles.map((x) => (
            <button type="button" key={x.key} className="m7-tile" style={x.img ? { backgroundImage: `url('${x.img}')` } : undefined} onClick={x.open} aria-label={x.reel ? 'Reel' : 'Photo'}>
              {x.reel ? <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l11-6.5z" /></svg> : null}
            </button>
          )) : (
            <button type="button" className="m7-tile first" id="mePostFirst" onClick={p.onPost} style={{ backgroundImage: `url('${p.examplePoster && exOk ? p.examplePoster : `${base}media/trip/bkk-rooftop.webp`}')` }}>
              <span><b>+</b>{t.first}</span>
            </button>
          )}
        </div>
        {lay ? null : <nav className="m7-more" aria-label={t.more}>
          {reels === 0 ? row7('meSaved', t.saved, p.onSaved, <path d="M7 4h10v16l-5-4-5 4z" />) : null}
          {row7('meTrav', t.trav, p.onTraveller, <><path d="M3 14l18-7-5 13-4-5-4 2z" /><path d="M12 15l4-5" /></>)}
          {p.onQa ? row7('meQa', t.qa, p.onQa, <><circle cx="12" cy="12" r="9" /><path d="M9.6 9.3a2.5 2.5 0 1 1 3.4 2.3c-.7.3-1 .8-1 1.5v.6M12 17h.01" /></>) : null}
          {row7('meActivity', t.act, p.onActivity, <path d="M12 21a2 2 0 0 0 2-2h-4a2 2 0 0 0 2 2zM6 17V11a6 6 0 0 1 12 0v6l2 2H4z" />, !!p.unread)}
          {p.onShareApp ? row7('meShareApp', t.shareApp, p.onShareApp, <><circle cx="18" cy="5" r="2.5" /><circle cx="6" cy="12" r="2.5" /><circle cx="18" cy="19" r="2.5" /><path d="M8.2 10.8l7.6-4.4M8.2 13.2l7.6 4.4" /></>) : null}
          {p.onRate ? row7('meRate', t.rate, p.onRate, <path d="M12 3.5l2.5 5.3 5.8.7-4.3 4 1.1 5.7L12 16.4l-5.1 2.8 1.1-5.7-4.3-4 5.8-.7z" />) : null}
          {row7('meHelp', t.help, p.onHelp, <><circle cx="12" cy="12" r="9" /><path d="M12 16v.01M12 8v5" /></>)}
        </nav>}
        {p.moreSlot ? <div className="m2-extra">{p.moreSlot}</div> : null}
      </div>
    );
  }
  // funnel revamp (4 Dec, founder: "huge portrait, grey pills, opaque boxes"): a short hero where the photo melts into the Bangkok sky,
  // this week's standing + the gold prize as the headline, three clean numbers, a slim tasks line and ONE clear next action. No boxes.
  return (
    <div className="m2 m3" id="meV2" lang={p.lang} style={{ ['--m3-hid' as string]: `url('${base}media/board/skyline.jpg')` } as React.CSSProperties}>
      <header className="m3-hero">
        <span className="m3-sky" aria-hidden="true" style={{ backgroundImage: `url('${base}media/places/rv4-me-sky.jpg')` }} />
        {p.p.photo ? <img className="m3-ph" src={p.p.photo} alt="" /> : <span className="m3-ph m3-ini" aria-hidden="true">{[...(p.p.first_name || '•')][0]}</span>}
        {p.orbSlot || null}
        <div className="m2-top">
          <span className="m2-inst">{p.installSlot}</span>
          <button type="button" className="m2-ic" aria-label={t.share} onClick={p.onShare}>{Ic.share}</button>
          <button type="button" className="m2-ic" id="meSettings" aria-label={t.settings} onClick={p.onSettings}>{Ic.gear}</button>
        </div>
        <div className="m3-id">
          <h1>{p.p.first_name}{p.p.verified ? <span className="m2-v" title={t.verified}>{Ic.check}</span> : null}</h1>
          <p className="m3-sub">{sub}</p>
          <button type="button" className={`m3-board${me ? '' : ' none'}${p.ghost ? ' ghost' : ''}`} id="meBoard" data-go={meBoardAction(!!me, !!p.ghost)}
            onClick={meBoardAction(!!me, !!p.ghost) === 'ranking' ? p.onRanking : p.onPost}>
            {!p.week && !p.ghost ? (
              <><b>{sk}</b><span className="m3-prize">{t.prize}</span></>
            ) : p.ghost && !me ? (
              <><b><span aria-hidden="true">👻 </span>{t.ghost}</b><span className="m3-prize">{t.ghostSee} ›</span></>
            ) : (
              <><b>{d2 ? (dPos ? fmt(t.board, dPos) : t.boardNo) : me ? fmt(t.board, me.all_rank || me.rank) : t.boardNo}</b>
              <span className="m3-prize">{t.prize}{me && gap && !d2 ? <small> · {fmt(t.toPrize, gap)}</small> : null}</span></>
            )}
          </button>
          {p.ringsSlot || p.onPrizes ? (
            <div className="m3-doors">
              {p.ringsSlot ? <span className="m2-rings">{p.ringsSlot}</span> : null}
              {p.onPrizes ? <MyPrizesBtn lang={p.lang} id="mePrizes" cls="m3" dot={!p.ringsSlot && (p.kx?.prizes ?? 0) > 0} onOpen={p.onPrizes} /> : null}
            </div>
          ) : null}
        </div>
      </header>
      <div className="m3-quiet">
        <button type="button" id="meEdit" onClick={p.onEdit}>{t.edit}</button>
        <button type="button" id="meShareCard" onClick={p.onShare}>{t.share}</button>
        <button type="button" id="meCode" onClick={p.onCode}>{t.code}</button>
      </div>
      {p.lockSlot}
      {p.recapSlot}
      <div className="m3-stats" role="list">
        <button type="button" role="listitem" id="meRings" onClick={p.onPrizes || p.onRanking}><b>{ringsKnown ? weekRings : sk}</b><span>{t.rings}</span></button>
        <div role="listitem"><b>{reels === null ? sk : reels}</b><span>{t.reels}</span></div>
        <button type="button" role="listitem" onClick={p.onFriends}><b>{p.pReady === false ? sk : p.p.followers}</b><span>{t.friends}</span></button>
      </div>
      {tasksOf ? (
        <button type="button" className="m3-tasks" id="meTasks" onClick={p.onTasks}>
          <span className="m3-tl"><b>{dsOf ? rv7Tx(p.lang)('hwDaily') : t.tasks}</b><small>{fmt(t.tasksN, tasksOf.done, tasksOf.of)}</small></span>
          <span className="m3-bar" aria-hidden="true">{Array.from({ length: tasksOf.of }, (_, i) => <i key={i} className={i < tasksOf.done ? 'on' : ''} />)}</span>
          <span className="m3-go">{t.tasksGo}{Ic.chev}</span>
        </button>
      ) : null}
      {reels === null ? (
        <div className="m3-next m3-skn" id="meNextWait" aria-busy="true"><i className="m3-sk wide" aria-hidden="true" /></div>
      ) : reels === 0 ? (
        <section className="m2-first" id="meFirstReel">
          {/* 6 Dec: a broken or missing example photo falls back to a Kring night photo (never an empty dark box) */}
          <img src={p.examplePoster && exOk ? p.examplePoster : `${base}media/trip/bkk-rooftop.webp`} alt="" onError={() => setExOk(false)} />
          <span className="m2-ex">{t.example}</span>
          <div className="m2-fc">
            <h2>{t.first}</h2>
            <p>{t.firstP}</p>
            <button type="button" className="m2-btn" id="mePostFirst" onClick={p.onPost}>{t.firstBtn}</button>
          </div>
        </section>
      ) : (
        <div className="m3-next" id="meNext">
          {p.onInvite ? <button type="button" className="m3-cta" id="meInvite" onClick={p.onInvite}><b>{t.invite}</b><small>{t.inviteS}</small></button> : null}
          <button type="button" className={p.onInvite ? 'm3-cta2' : 'm3-cta'} id="mePost" onClick={p.onPost}><b>{t.post}</b>{p.onInvite ? null : <small>{t.postS}</small>}</button>
        </div>
      )}
      {!reels ? null : <div className="m2-grid">{p.reelsSlot}</div>}
      <nav className="m2-more m3-more" aria-label={t.more}>
        {reels === 0 ? row('meSaved', t.saved, p.onSaved) : null}
        {row('meTrav', t.trav, p.onTraveller)}
        {p.onQa ? row('meQa', t.qa, p.onQa) : null}
        {row('meActivity', t.act, p.onActivity, !!p.unread)}
        {p.onShareApp ? row('meShareApp', t.shareApp, p.onShareApp) : null}
        {p.onRate ? row('meRate', t.rate, p.onRate) : null}
        {row('meHelp', t.help, p.onHelp)}
      </nav>
      {p.moreSlot ? <div className="m2-extra">{p.moreSlot}</div> : null}
    </div>
  );
}
