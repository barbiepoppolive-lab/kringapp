import { tx as tx8, dateLoc } from './tx';
import { setTxLang } from './tx';
import { ConnActivityRow, ConnHowSheet, ConnInviteSheet, ConnSheetRows, LastWeekSheet, useConn } from './V5Conn';
import { shareCard } from './rankStory';
import { winStory } from './luckCard';
import { vidMe as vidMeApi } from './soiApi';
import { AlertsSheetHost, alertsMoment } from './V7Alerts';
import { visitorHeart as visitorHeartApi } from './soiApi';
import { reelWatchedMs } from './V5ReelVideo';
import { initNativeBack } from './native';
import { initExitGuard, isTwa, rateMoment } from './playApp';
import { RateStrip, rateNow } from './RateStrip';
import { closeTop, openLayers, useBackLayer } from './backStack';
import { rememberLike, withLike } from './likeMemo';
import { kxSetUiLang } from './v5Kx';
import { ringsRules, weeklyLadder, weeklyTotal } from './rewardsConfig';
import { FairPlayHost } from './FairPlayPage';
import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { cardBadgeIcons } from './badges';
import './fonts-v8.css';
import './v8.css';
import { KDock } from './KDock';
import {
  clearOfflineQueue,
  DEFAULT_WEATHER,
  enqueueOfflineAction,
  fetchBangkokWeather,
  fetchRealDealsFromSupabase,
  fetchRealFeedFromSupabase,
  fetchRealPeopleFromSupabase,
  formatTravellerCurrency,
  getOfflineQueue,
  isDemoOrDevEnvironment,
  NEUTRAL_IMG,
  initialAvatar,
  submitWaitlistEmail,
  V8ChatThread,
  V8CurrencyInfo,
  V8Deal,
  V8FeedItem,
  V8HelloRequest,
  V8Person,
  V8StorySlide,
  V8Weather,
  validateFirstHelloMessage,
  weatherText,
} from './v8Data';
import {
  hasThaiScript,
  translateThaiLineToEnglish,
  V8_STRINGS,
  V8Lang,
} from './v8I18n';
import { RingsState } from './RiveRings';
import { v8LiveEvents, V8PublicEvent } from './v8Events';
import {
  V5_AUTH_LIVE,
  v5Block,
  v5Claim,
  v5StaffUrl,
  v5CompressImage,
  v5CreatePost,
  v5DeleteMe,
  v5ErrCode,
  v5Export,
  v5Feed,
  v5FeedPeek,
  v5Hello,
  v5Inbox,
  v5TeamIds,
  kringTeamLogo,
  v5Me,
  v5Messages,
  v5OnAuth,
  v5People,
  v5PeopleFind,
  v5PeopleIds,
  v5Report,
  v5SendMessage,
  v5PrepareShot,
  v5SendHelpShot,
  v5LinkTry,
  v5ForgetMyFace,
  v5Session,
  v5AuthKey,
  v5SignOut,
  v5AdminViewOk,
  v5AdminPendingReels,
  v5Subscribe,
  v5TakeOAuthError,
  v5Treats,
  v5ToggleLike,
  v5UnvStats,
  v5ToggleSave,
  v5MergeSaves,
  v5MySaves,
  v5NotInterested,
  v5ReportReel,
  v5TagPlaces,
  v5SetReelPlace,
  v5LogView,
  v5LogShare,
  v5ReelLink,
  v5MyBlocks,
  v5Unblock,
  v5Profile,
  v5ReelAuthor,
  v5Follow,
  v5Unfollow,
  v5FollowList,
  v5Top10,
  v5Activity,
  v5SetInterests,
  v5SetListsPrivate,
  v5Touch,
  v5MyGhost,
  v5ProfileLink,
  V5_INTERESTS,
  v5SyncAttribution,
  v5StoredRef,
} from './v5Live';
import { ActivitySheet, FollowSheet, INTEREST, InterestsSheet, LANG_NAME, FriendsTrips, MeView, MeRingsDoor, myChipData, kxWeekHook } from './V5Me';
const CommentsSheet = lazyPart(() => import('./V5Comments').then((m) => m.CommentsSheet));
import { KC_L } from './commentStrings';
import { PEEK_L } from './peekStrings';
import { QA5_L } from './qaStrings';
import { startSessionBeat } from './sessionBeat';
import { v5CommentCounts } from './v5Live';
import { v5AskLocalPrice } from './v5Live';
import { ASK_TX, askDemo, askLocalSend, askPendingSet, askPendingTake, askSentLoad, askSentSave, askSentText, type AskState } from './askLocal';
import { rvHeroFrom } from './rvMotion';
import { inAppBrowser, A2HSBanner, a2hsFirstValue, a2hsMoment, a2hsSignedInVisit, InstallChip, openInstallSheet, takeInstallAsk } from './A2HS';
import { parsePushLink, pushConfigured, pushDisable, pushEnable, pushLikesSeen, pushMoment, pushRankSeen, pushResync, pushState, type PushLink, type PushState } from './push';
import { PUSH_ASK_LINE, PushAskCard } from './V5Push';
import { PushOptInHost, pushOptInAsk } from './V5PushOptIn';
import { funnel, funnelReplyScan, funnelSignedIn } from './waves/funnel';
import { WinShare } from './waves/WinShare';
import { unreadCount, unreadLabel, setIconBadge } from './waves/unread';
import { askDraftRead } from './waves/askDraft';
import { winEmit, ringsGained, rankImproved } from './waves/winShare';
import { GenderAskSheet, genderSkipped, onbSignupTab } from './V5GenderAsk';
import { OPEN_TO_LABEL, PeopleAskSheet, cardOpenTo, needsPeopleAsk, peopleAskSeen } from './V5OpenTo';
import { inviterShort, cameFromInvite, inviteSeen, markInviteSeen, type Inviter, type HostBg } from './V5InviteWelcome';
import { LangPick, bindLangSetter, dropLangParam, guestAt, guestPillOn } from './LangPick';
import { createPortal } from 'react-dom';
import { cameForToday, startedOnTools } from './tourLogic';
import { TourLayer, TourVoted, tourPageIn, useTourFlow } from './Tour';   // 8 Dec: first-visit tour (tourLogic.ts, Tour.tsx)
import { loadHostLanding } from './hostLanding';
import { shellUp, shellDone, takeShellTap, takeShellRefCard } from './landingShell';
import { takeOpenSlot } from './openGate';
import { retryImagesNow } from './imgRetry';
import { DuoActivityRows, DuoCard } from './DuoCard';
import { isGender as isGenderV } from './V5Gender';
const EscapeScreen = lazyPart(() => import('./V5Escape').then((m) => m.EscapeScreen));
import { inAppOf, isLiffOpen, openEscape } from './escape';
const DealsHome = lazyPart(() => import('./DealsHome').then((m) => m.DealsHome));   // 8 Dec waves: Treasure tab is not the first screen
/** 16 Dec (slow data): a photo post's picture is fetched only when its slide is within ~2.5 screens of the one on screen (the
 *  first two slides at once), so the pictures far down the Feed no longer share a slow line with the first Reel. Same look. */
function LazyBg({ url, now }: { url: string; now?: boolean }) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [on, setOn] = useState<boolean>(!!now || typeof IntersectionObserver === 'undefined' || /^(data:|blob:)/.test(url));
  useEffect(() => {
    if (on) return;
    const el = ref.current;
    if (!el) { setOn(true); return; }
    const io = new IntersectionObserver(([e]) => { if (e && e.isIntersecting) { setOn(true); io.disconnect(); } }, { rootMargin: '250% 0px 250% 0px', threshold: 0 });
    io.observe(el);
    return () => io.disconnect();
  }, [on]);
  return <div className="bg" ref={ref} style={on ? { backgroundImage: `url('${url}')` } : undefined} />;
}
/** 16 Dec (slow data): while the Feed is still on its way, a quiet shimmer (existing dark colours) and, after 6 s, one line in the app's language. */
function FeedWait({ lang, poster }: { lang: V8Lang; poster: string }) {
  const [slow, setSlow] = useState(false);
  useEffect(() => { const id = window.setTimeout(() => setSlow(true), 6000); return () => window.clearTimeout(id); }, []);
  return (
    <div className="slide kr-slide-wait" aria-busy="true">
      {poster ? <div className="bg" style={{ backgroundImage: `url('${poster}')` }} /> : <div className="kr-skel" aria-hidden="true" />}
      {slow ? <div className="kr-slow-note" role="status">{lang === 'th' ? 'สัญญาณช้า กำลังโหลด…' : tx8('Slow connection, loading…')}</div> : null}
    </div>
  );
}
// founder 17 Nov: hide café treats / stays; Deals = trip partners + "more deals coming soon"
const DEALS_TRIP_ONLY = true;
// Kring Light (18 Nov): low-end Android phones get a plain dark tint on sheets instead of a costly blur.
const KR_LOWEND = typeof navigator !== 'undefined' && /Android/i.test(navigator.userAgent || '') &&
  (((navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8) <= 2 || (navigator.hardwareConcurrency ?? 8) <= 4);
/** 0093 (supabase/migrations/0093_kr8_face_required_to_be_seen.sql): members above this number had to pass the face check before
 *  they post, answer, say hi or chat; members ≤ 68 are exempt. Mirrors kr8_rcfg('face_gate_after_no', 68); the server is the real guard.
 *  0111 (founder 18 Nov, "Do it later"): the face check is needed ONLY to claim a prize, so this client copy is OFF
 *  (mirrors kr8_rcfg('face_gate_on', 0)). Everything else (card, Feed, People, Reels, likes, chat, Rings, board) works without it. */
const FACE_GATE_AFTER_NO_OLD = 68;
const FACE_GATE_ON = true;   // 19 Nov (founder): face check right after the card photo; no posting / chat / People until verified (server: face_gate_on = 1)
/** 25 Nov open onboarding (Claude Doc "Kring — open onboarding change list"): a new card is name + photo only and lands in the Feed;
 *  the face check is offered when the member reaches for something social (say hi, chat, post, ask, answer, daily task, People),
 *  after their 5th like ("you can see them, they can't see you"), and on their own Me (profile hidden). Watching, liking, saving and
 *  reading Ask BKK stay open. The server rules (kr8_face_gate, m207) are unchanged and remain the real guard. */
const OPEN_JOIN = true;
/** Me v2 (4 Dec, founder): photo-first Me. false = the old MeView (kept for rollback). */
const ME_V2 = true;
/** 25 Nov (founder): the old unchecked members (#68 and below) follow the same rule as everyone (m210 sets face_gate_after_no = 0) */
const FACE_GATE_AFTER_NO = OPEN_JOIN ? 0 : FACE_GATE_AFTER_NO_OLD;
import { StayDo } from './V5StayDo';
import { v5InboxLastTr, v5MarkThreadRead } from './v5Live';
import { openSafe, safeTx, SafeHost } from './safeAct';
import { v5BlockThread, v5TwinHello, v5TwinSeen, type TwinThread, type VoteTwin, type VoteTwins } from './v5Live';
import { v5ReelHello, v5ReelReplyInfo, v5ReelRepliesOn, v5SetReelReplies } from './v5Live';
import { ReelReplySheet, RrReelCard, type ReelReplyInfo, type ReelReplyTarget } from './V5ReelReply';
import { rrError, rrShortName, rrTx, stickerBody, stickerEmoji, stickerLabel, type StickerCode } from './reelReply';
import { AuraCard, TwinAvatar, TwinChatHead, TwinOpeners, TwinProgress, TwinReveal, TwinSysLine, VoteTwinsRow, twinChoice, twinTx } from './VoteTwins';
import { bkkDayKey, hiLeft as hiLeftCalc, isParrotId, markParrotMet, newParrot, parrotOf, parrotThreadId, parrotTurn, recordHi, type ParrotState } from './parrotTwins/engine';
import { PARROT_CARD, type ParrotWho } from './parrotTwins/lines';
import { ParrotReveal, parrotAsset } from './parrotTwins/ParrotReveal';
import { v5SaveCard } from './v5Live';
import { kxNotePhotoCheck } from './v5Kx';
import { v5DeviceSeen, v5HandoffBoot, v5LogClient, v5MyVerification, V5_AREAS } from './v5Live';
import { founderGhostBoot, mountFounderGhostScreen } from './founderGhost';
import { v5AcceptTerms, V5_TERMS_VERSION } from './v5Live';
import { TermsAgreeText } from './V5Sheets';
import type { V5Activity, V5FollowRow, V5Profile } from './v5Live';
import type { V5Blocked, V5Card, V5FeedItem, V5Me, V5ReportReason, V5TagPlace, V5Thread } from './v5Live';
import { V5_L, KX_L, kxArea, v5ErrText, loadV5Lang, v5LangReady } from './v5Strings';
import { OnbCardV2 } from './onbCardV2';
import { gin, actTitle, ACT_WHY } from './gettingIn';
import { clearPendingAct, keepPendingAct, peekPendingAct } from './pendingAct';
import { bankTot, FIRST_VISIT } from './totBank';
import { MsgFromRow } from './msgFrom';
import { checkProfilePhoto, prefetchFaceApi } from './v5Face';
// 19 Nov fix5: cardPrint (on-phone face code) retired
import { afterStartIdle } from './idle';
/** K-006: face work (card-photo check, card face code) starts this long after the page has loaded, when the phone is idle (once per photo per phone) */
const FACE_IDLE_MS = 12000;
import { GoCoach, GoCompose, GoMeReels, GoProfilePage, GoReelPlayer, goPlaceName, gridToGo, ReelCaption, savedToGo, type CoachSpot, type GoReel } from './V5Go';
import { coachDue, coachMark, coachPick, coachReplay, coachSync, newCoachState, type CoachKey, type CoachState } from './goCoach';
import { shownGender } from './V5Gender';
import { detectLang, readerLang, useChatTranslate } from './v5Translate';
import { ShareWinSheet, closesWhen, facebookShareUrl, shareWinHead, shareWinText } from './V5ShareWin';
import { kxMyInvites, kxBreakdown, kxGenderShown, kxMemberReels, kxReelPeople, kxTagPeople, type KxGridReel, type KxMemberReels, type KxTagPerson } from './v5Kx';
import { kxRules, kxSetWebReels, kxWebReelsGet, type KxWebReels } from './v5Kx';
import { facePassedHere, markFacePassed, skipClaimFace } from './faceSkip';
import { lineShareUrl, lineOut, lineInviteUrl, invitedByMember, liveSeen, markLiveSeen, oneTapShare, pickLiveReel, refCode, shareText, withRef, type ShareKind, type ShareResult } from './invite';
import { InviteHint } from './V5Invite';
import { copyText } from './camGuard';
import { PlacePage, PlacePickRow, PlaceSearchPage, rememberPlaces, SavedReelsPage, type PickedPlace } from './V5KxPlaces';
import { kxCheckin, kxCardExtras, kxCreateReel, kxFeedExtras, kxMyRewards, kxRankingLite, kxBoardSave, kxRefName, kxRefCard, kxRefPost, kxSavedReels, kxShareLink, kxShareLinkCached, kxShareOpenSeen, kxReelUnvLikes,
  type KxCardExtras, type KxClaimResult, type KxFeedExtra, type KxPrize, type KxRanking, type KxRewards, type KxSavedReel, type KxWeekResult } from './v5Kx';
import { inviteCode, levelFor as kxLevelFor, weekEnd } from './kxLogic';
import { armFirstTapSound } from './reelSound';
import { V5Qr, V5SignInSheet } from './V5Sheets';
const V5MintSheet = lazyPart(() => import('./V5KxCard').then((m) => m.V5MintSheet));
const V5ShareCard = lazyPart(() => import('./V5ShareCard').then((m) => m.V5ShareCard));
import { FirstIdeas } from './firstIdeas';
import { YearRecapLine } from './yearRecap';
import { FirstReelChip, ReelNudgeSheet, markReelNudgeSeen, setReelNudgeLater, showFirstReelChip } from './V5ReelNudge';
import { V5ReelVideo, holdReels, reelsHeld, toggleReelSound, waitForOwnFeed } from './V5ReelVideo';
import { PmSongLine, usePmLibrary, V5PhotoMusic } from './PhotoMusic';
import { postMusic, type PmChoice } from './photoMusic';
import { TasksFeed, TasksFromMe, tasksClaimReady, tasksRefresh, ThisOrThatCard, ThisOrThatChip, useTasksSummary } from './V5Tasks';
import { FaceIntroSheet, LockIc, UnvMeLine, openInviteLine, unvLikeShown, unvLikeTick, unvWhy, type UnvWhy } from './V5Unverified';
import { startOpenBeacon } from './openBeacon';
import { restoredTab, rememberTab } from './tabMemory';
import { AskSwitch, type FeedMode } from './V5AskSwitch';
import { railSet, reloadRv7, RV7_HOW, rv7On, rvPreviewWanted, useRv7 } from './revamp7';
import { V7Soi } from './V7Soi';
import { rv7Tx } from './rv7Strings';
import { V7TotRule } from './V7TotRule';
import { Kr7Rings } from './Kr7Rings';
import { recordProfileView, V7Visitors } from './V7Visitors';
import { createAskApi, type AskPerson } from './askThai';
import { lazyPart, prefetchParts } from './lazyPart';
import { warmOffline } from './offlineWarm';
import { PrizeBanner } from './V5PrizeBanner';
import { E9Banner, E9Popups, RecapRow, useEngage9 } from './Engage9';   // 9 Dec engagement picks
import { NextStepCard } from './V5NextStep';
import { hideNextStep, hideVerifyRow, nextStepHidden, pickNextStep, verifyRowHidden } from './nextStep';
import { onbActive, onbCount, onbHide, onbRefresh as onbRefreshNow, useOnb, type OnbStep } from './onboard';
import { AlikeRow, OnbMeLine, OnbStrip, onbTx } from './V5Onboard';
import './kx.css';
import './rv2.css';
import './rv4.css';
/** rv4 (20 Nov, founder pick Feed A): the next-step pill no longer floats over Reels */
const RV4_FEED_PILL = false;
/** rv4: the thin outline pin of the Feed A mock-up (replaces the 📍 emoji on Reels) */
const RvPin = () => <svg className="rv4-pin" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z" /><circle cx="12" cy="10" r="2.3" /></svg>;
import { rvArea, rvLangs } from './rvLabels';
import { fmtN as kxFmtN } from './kxLogic';
// 16 Nov perf 2: not needed for the first screen, so downloaded separately (see lazyPart)
// 0125: V5VerifyPick opens the server face check (face_aws_on = 1) or the on-phone one (V5Verify, unchanged)
const V5VerifySheet = lazyPart(() => import('./V5VerifyPick').then((m) => m.V5VerifyPick));
const AskThaiView = lazyPart(() => import('./V5AskThai').then((m) => m.AskThaiView));
const StandHowSheet = lazyPart(() => import('./V5Ticket').then((m) => m.StandHowSheet));
const V5TicketSheet = lazyPart(() => import('./V5Ticket').then((m) => m.V5TicketSheet));
const ClaimedPage = lazyPart(() => import('./V5KxRewards').then((m) => m.ClaimedPage));
const ClaimPage = lazyPart(() => import('./V5KxRewards').then((m) => m.ClaimPage));
const ResultPage = lazyPart(() => import('./V5KxRewards').then((m) => m.ResultPage));
const Celebrate = lazyPart(() => import('./V5Celebrate').then((m) => m.Celebrate));
const RingFly = lazyPart(() => import('./V5Celebrate').then((m) => m.RingFly));
import { kxTop3, type KxTop3 } from './v5Kx';
import { ensureBoardPhotos } from './boardPhotos';
import { kxCoachState } from './v5Kx';
import { isUnseen, seenMark, seenRead } from './activitySeen';
import { kxMyNext, type KxNext } from './v5Kx';
import { V5Build, QA_KEY, buildIncomplete, buildLeftLabel, cardDoneSteps, missingSteps, type BuildStep } from './V5Build';
import { cardBlob, displayCode } from './rankStory';
const RewardsPage = lazyPart(() => import('./V5KxRewards').then((m) => m.RewardsPage));
const MathSheet = lazyPart(() => import('./V5KxRanking').then((m) => m.MathSheet));
const HowSheet = lazyPart(() => import('./V5KxRanking').then((m) => m.HowSheet));
const RankingPage = lazyPart(() => import('./V5KxRanking').then((m) => m.RankingPage));
const baht = (n: number) => `฿${kxFmtN(n)}`;
import { installZoomGuard } from './zoomGuard';
import { installInputFont } from './inputFont';
import { setAskLang } from './askTr';
import { installKeyboardFocus } from './keyboardFocus';
import { clearSignInDraft, loadSignInDraft, saveSignInDraft } from './signInDraft';
import { installVersionWatch } from './appVersion';
import { applyTrim, checkReel, createReel, isImageFile, makeAudio, photoToReel, prepareReel, ReelError, uploadReel, type ReelInfo, type ReelReady, type UploadedReel } from './v5Reel';
import { GoTrim, WindowVideo } from './V5Trim';
import { clock } from './reelTrim';
import { isMemberId } from './deepLink';
import { ADMIN_VIEW_NO_SHEETS, adminPanelHref, adminViewActive, adminViewWanted, mirrorActive, setAdminViewActive } from './adminView';
const appBasePath = () => ((import.meta as unknown as { env?: Record<string, string | undefined> }).env?.BASE_URL) || '/app/';
import { AdminViewMe, AdminViewPill } from './V5AdminView';
import { HELP_UI, HelpSheet } from './V5Help';
import { v5HelpEvent, v5HelpOpen } from './v5Live';
import { bkkClock, bkkDay, dayLabel, postAgo } from './postTime';
import { FirstHelloBar, FirstHelloSheet, dropHello, endFirstRun, f1, firstRunOn, helloV2, markFirstRun, onbV2, peekHello, queueHello } from './onbV2';
import { onbCame, onbOn as onb2On, setOnbCame, useOnbFlags } from './onbFlags';
import { inAppTx } from './onbJoin';
import { TravellerJoin, submitTravellerProof } from './V5Traveller';
import { tcTx } from './travStrings';
import { otpPending } from './V5Sheets';
import { MeV2 } from './MeV2';
import { JoinedMoment, markJoinFlow } from './onbFun';
import { takeHiInviter, takeTotHi, takeTotPick, stashTotPick, totHiBody, TotTeaser, TwinInBar, TwinJoinSheet, twinJoinStash, type TotPublic, totV2Tx } from './tot2';
import { useGoogleOneTap } from './googleOneTap';
import { VisitorMe, vmTx } from './VisitorMe';
import { tasksSet } from './V5Tasks';
import { taskVote } from './v5Tasks';
import { v5FirstHelloTarget, v5TotHelloTarget, v5TotPublic } from './v5Live';
import { JoinPrompt, useJoinGo, joinPromptCameBack, joinPromptSeen, markJoinPromptSeen } from './JoinPrompt';
import { VisitorLanding } from './VisitorLanding';
import { FirstOpen, FoWelcome, FO_DUE, foLaterAdd, foLaterCount, foLine, foLog, foTx, foWelcomeArm, type FoWhy } from './firstOpen';
import { FeedStoryLead, PeopleStoriesRow, peopleStories, peopleStoryGroups, type StoryGroup, type StoryMember } from './PeopleStories';
import { GoJoinRunner, useGoTags } from './GoRow';
import { GoGroupScreen } from './GoGroupScreen';
import { askTodayCard, PlanLine, TodayCard } from './PlanToday';
import { newPlanDraft, planCreate, planErr, planJoin, planTimeOk, plansForPosts, todayList, todayListGuest, type PlanCard, type PlanDraft, type TodayList } from './planTodayLogic';
import { featureOpen, featureOnce, msgKindOf, BOOT_MSG } from './featureLog';
import { guestToday as guestTodayOf, keepAskSeen, markKeepAskSeen, openedWithoutInvite } from './guestEntry';
import { TOUR_STEPS } from './tourLogic';
import { AUTO_GATE_MS, AUTO_GATE_REELS, GATE_GAP_MS, pickProofReel, realFace, visitorLog, type GateWhy } from './visitorFlow';
import { feedNewFaces, feedVote, feedVoteCards, NewFacesRow, VOTE_EVERY, VoteSlide, type NewFace, type VoteCard, type VoteResult } from './feedRet';
import { HowItWorksHost, HowToWinHost, PhotoIntroSheet, photoIntroSeen, type HtwAct, LeaderOrb, orbConnFill, orbWeekFill, openPhotoSheet, PHOTO_OPEN, PhotoSheet, PhotoViewer, B5Banner, B5Sheet, B5Tile, BestieMeLine, Follow3Row, Follow3Sheet, OpenQAnswer, OpenQMeLine, ProfileBestie, ProfileOnlyWatcher, ProfileQCard, R10_PLAY, R10_PROFILE, useOpenQ } from './V5Ret10';
import { photoStore as photoStoreOf, b5AfterPost, b5Hidden, b5Store, errCode as r10Err, extraStore, openHtw, poStore, r10Tx, reelOpeners, type R10Reel } from './ret10';
import { DeletePostHost, delTx, openDelPost, type DelKind } from './delPost';
import './glass.css';   // 20 Nov: light glass on every sheet; last so it wins
import './appFix4dec.css';   // 4 Dec: signed-in visual audit fixes (after glass so they win)
import './waves/qaFix.css';   // 8 Dec QA fixes (tap targets, spacing)
import './qaFix5dec.css';   // 5 Dec: overnight iPhone QA fixes (last so they win)
import './revamp7.css';   // revamp 7 Dec: the new skin, scoped under html.rv7 (the revamp_7dec switch); after everything so it wins
import { KringNotices } from './notices';
import { blockInsights, getConsent, setConsent } from '../lib/consent';
import { stopSentry } from '../lib/sentryLazy';
import './balanced9.css';   // 9 Dec balanced preview: Saturday's brighter look on the new layout (after revamp7.css)
import './lbfix9.css';
import './calm9.css';   // 9 Dec calm: removes coloured glows (last so it wins)
import './polish9.css';   // 9 Dec polish: slimmer Me alerts, small orb halo, small Answer buttons
import { d2HowNext, useD2 } from './d2Switch';
/** 9 Dec Ask BKK page layout flag: 0 = today's page, 1 = slim This or That strip on top, 2 = Ask first + compact card after the first question,
 *  3 = "Ask | This or That" sub-tabs, 4 = floating vote chip + sheet. Build-time VITE_ASK_LAYOUT, or ?askv=N in the address bar for review. */
const ASK_LAYOUT: 0 | 1 | 2 | 3 | 4 = (() => {
  let n = Number(import.meta.env.VITE_ASK_LAYOUT || 3);
  try { const m = /[?&]askv=([0-4])\b/.exec(location.search); if (m) n = Number(m[1]); } catch { /* no location */ }
  return (n >= 1 && n <= 4 ? n : 0) as 0 | 1 | 2 | 3 | 4;
})();   // 9 Dec lbfix: ranking timer pill, podium spotlight, More outline, Me orb

const V9_L: Record<string, Record<string, string>> = {
  th: {
    "All Bangkok": "ทั่วกรุงเทพฯ",
    "Ari": "อารีย์",
    "Siam": "สยาม",
    "Thonglor": "ทองหล่อ",
    "Talad Noi": "ตลาดน้อย",
    "Talat Noi": "ตลาดน้อย",
    "Yaowarat": "เยาวราช",
    "Silom": "สีลม",
    "Ratchada": "รัชดา",
    "Rain until 9pm · indoor plans win tonight": "ฝนตกถึง 3 ทุ่ม · คืนนี้แผนในร่มชนะเลิศ",
    "Warm afternoon · shaded cafés & evening walks": "บ่ายอากาศอุ่น · แวะคาเฟ่ร่ม ๆ แล้วเดินเล่นเย็นนี้",
    "Plan ›": "ดูแพลน ›",
    "Tonight in Bangkok": "คืนนี้ในกรุงเทพฯ",
    "real public events": "อีเวนต์สาธารณะของจริง",
    "Who’s going? กริ๊ง!": "ใครไปบ้าง? กริ๊ง!",
    "I’m going to {0}": "ฉันกำลังจะไป {0}",
    "Be the first in {0} today": "ประเดิมคนแรกใน{0}วันนี้",
    "ASK BKK": "ถาม BKK",
    "Visiting? Ask anything — real Thais answer, no AI.": "มาเที่ยวเหรอ? ถามได้ทุกเรื่อง — คนไทยตัวจริงตอบ ไม่ใช่ AI",
    "Ask a question": "ถามคำถาม",
    "Search interests: coffee, running…": "ค้นหาความสนใจ: กาแฟ, วิ่ง…",
    "Everyone": "ทุกคน",
    "Here now": "อยู่ที่นี่ตอนนี้",
    "Visiting": "มาเที่ยว",
    "Here now · {0}": "อยู่ที่นี่ · {0}",
    "{0} · now": "{0} · ตอนนี้",
    "No one fits this filter yet": "ยังไม่มีใครตรงกับตัวกรองนี้",
    "Try clearing your filter or search to see everyone in Bangkok.": "ลองล้างตัวกรองหรือคำค้นหาเพื่อดูทุกคนในกรุงเทพฯ",
    "First 100": "100 คนแรก",
    "Be one of Kring’s first 100 in Bangkok": "ร่วมเป็น 1 ใน 100 คนแรกของ กริ๊ง! ในกรุงเทพฯ",
    "People appear here as they join. Create your card early to say hi first on launch day.": "สมาชิกจะปรากฏที่นี่เมื่อเข้าร่วม สร้างบัตรของคุณไว้ก่อนเพื่อทักทายได้ตั้งแต่วันเปิดตัว",
    "Create my card": "สร้างบัตรของฉัน",
    "Meanwhile": "ระหว่างนี้",
    "Lumpini Running Club · Thu 5:45pm": "Lumpini Running Club · พฤ. 17:45",
    "Real public event. Post “I’m going” and others can say hi.": "อีเวนต์สาธารณะของจริง โพสต์ว่า “ฉันจะไป” ให้คนอื่นทักทายได้",
    "More actions": "ตัวเลือกเพิ่มเติม",
    "Block {0}": "บล็อก {0}",
    "Kring treats": "ดีลพิเศษ กริ๊ง!",
    "Claim in 2 taps": "กดรับใน 2 แตะ",
    "Show QR at counter": "โชว์ QR ที่เคาน์เตอร์",
    "Pay the treat price": "จ่ายราคาพิเศษที่ร้าน",
    "Today’s treat": "ดีลเด่นวันนี้",
    "Quiet hours today · 2–5pm": "ช่วงร้านโล่งวันนี้ · 14:00–17:00",
    "Quiet hours today · 2:30–5pm": "ช่วงร้านโล่งวันนี้ · 14:30–17:00",
    "Quiet hours today · 1–4pm": "ช่วงร้านโล่งวันนี้ · 13:00–16:00",
    "Quiet hours today · 2–6pm": "ช่วงร้านโล่งวันนี้ · 14:00–18:00",
    "Quiet hours today · 1–5pm": "ช่วงร้านโล่งวันนี้ · 13:00–17:00",
    "Early evening · 5–6:30pm": "ช่วงหัวค่ำ · 17:00–18:30",
    "{0} left": "เหลือ {0} สิทธิ์",
    "Claim · กริ๊ง!": "รับสิทธิ์ · กริ๊ง!",
    "Claimed · show at counter": "รับแล้ว · โชว์ที่เคาน์เตอร์",
    "Classes": "คลาสเรียน",
    "Treats arrive 1 Dec": "ดีลพิเศษเริ่ม 1 ธ.ค.",
    "Partner cafés, gyms, studios, and food spots unlock their quiet-hour treats on 1 Dec.": "คาเฟ่ ยิม สตูดิโอ และร้านอาหารพาร์ทเนอร์จะเปิดดีลช่วงเวลาพิเศษวันที่ 1 ธ.ค. นี้",
    "Own a café, gym or studio?": "เป็นเจ้าของคาเฟ่ ยิม หรือสตูดิโอใช่ไหม?",
    "Fill your quiet hours. Free during launch.": "เติมลูกค้าช่วงร้านโล่ง เข้าร่วมฟรีช่วงเปิดตัว",
    "Join": "เข้าร่วม",
    "YOUR KRING CARD": "บัตร กริ๊ง! ของคุณ",
    "Explore Bangkok, make new friends": "แชร์ที่เที่ยว หาเพื่อนใหม่",
    "New friends in Bangkok": "เพื่อนใหม่ ในกรุงเทพฯ",
    "People into the same things": "คนที่ชอบเหมือนกัน",
    "Say hi to people heading the same way": "ทักทายคนที่กำลังไปทางเดียวกัน",
    "Claim café treats in quiet hours": "รับดีลคาเฟ่ราคาพิเศษช่วงร้านโล่ง",
    "Level up · passport stamps · weekly prizes": "อัปเลเวล · สะสมแสตมป์พาสปอร์ต · รางวัลประจำสัปดาห์",
    "Continue with Google": "ดำเนินการต่อด้วย Google",
    "More options": "ตัวเลือกอื่น",
    "Free · 18+ · we never post for you": "ฟรี · อายุ 18+ · เราไม่โพสต์แทนคุณ",
    "Without signing in": "ใช้งานได้โดยไม่ต้องล็อกอิน",
    "{0} places": "{0} แห่ง",
    "Today in BKK": "วันนี้ใน กทม.",
    "1155 · 191 · 1669": "1155 · 191 · 1669",
    "ANCHAN · LEVEL 1": "อัญชัน · เลเวล 1",
    "THAI TEA · LEVEL 2": "ชาไทย · เลเวล 2",
    "PANDAN · LEVEL 3": "ใบเตย · เลเวล 3",
    "Member since Nov 2026 · Day {0} of {1}": "สมาชิกตั้งแต่ พ.ย. 2026 · วันที่ {0} จาก {1}",
    "Member since Nov 2026 · {0}-day streak": "สมาชิกตั้งแต่ พ.ย. 2026 · ต่อเนื่อง {0} วัน",
    "plans joined": "แพลนที่เข้าร่วม",
    "hellos left today": "ทักทายได้อีกวันนี้",
    "saved on treats": "ประหยัดจากดีล",
    "Next: Thai tea level": "ถัดไป: เลเวลชาไทย",
    "{0} more post → 10% off coffee": "อีก {0} โพสต์ → ลดค่ากาแฟ 10%",
    "{0} more posts → 10% off coffee": "อีก {0} โพสต์ → ลดค่ากาแฟ 10%",
    "Bangkok passport": "พาสปอร์ตกรุงเทพฯ",
    "{0} of 6 stamps · free treat at 6": "{0} จาก 6 แสตมป์ · ครบ 6 รับดีลฟรี",
    "My plans": "แพลนของฉัน",
    "See all": "ดูทั้งหมด",
    "Post a plan": "โพสต์แพลน",
    "Night market · Fri 7pm": "ตลาดนัดกลางคืน · ศ. 19:00",
    "Run club · Sun": "ชมรมวิ่ง · อา.",
    "Sign-in opens on 1 Dec · join the waitlist": "ระบบล็อกอินเปิด 1 ธ.ค. · ลงชื่อรอรับสิทธิ์",
    "Leave your email and we’ll invite you the moment sign-in goes live on 1 Dec.": "ฝากอีเมลไว้ แล้วเราจะส่งคำเชิญให้คุณทันทีที่เปิดระบบล็อกอินในวันที่ 1 ธ.ค.",
    "Your email address": "อีเมลของคุณ",
    "Join the waitlist · กริ๊ง!": "ลงชื่อรอรับสิทธิ์ · กริ๊ง!",
    "You’re on the 1 Dec launch list · กริ๊ง!": "คุณอยู่ในรายชื่อเปิดตัว 1 ธ.ค. แล้ว · กริ๊ง!",
    "Enter a valid email first": "กรุณากรอกอีเมลให้ถูกต้องก่อน",
    "EXAMPLE": "ตัวอย่าง",
    "Public events · say hi": "อีเวนต์สาธารณะ · ทักทายได้",
    "Post": "โพสต์",
    "now": "ตอนนี้",
    "Partner cafés, gyms, and studios open quiet-hour treats on launch day. Claim in 2 taps and pay at the counter.": "คาเฟ่ ยิม และสตูดิโอพาร์ทเนอร์เปิดดีลช่วงร้านโล่งในวันเปิดตัว กดรับใน 2 แตะแล้วจ่ายที่เคาน์เตอร์",
    "Rain plan": "แผนรับมือฝน",
    "Shaded cafés": "คาเฟ่ร่ม ๆ",
    "Member since Nov 2026": "สมาชิกตั้งแต่ พ.ย. 2026",
    "Day {0} of {1}": "วันที่ {0} จาก {1}",
    "1 more post → 10% off coffee": "อีก 1 โพสต์ → ลดค่ากาแฟ 10%",
    "ANCHAN MEMBER": "สมาชิกอัญชัน",
    "Cafés": "คาเฟ่",
    "Claim": "กดรับ",
    "Classes & fun": "คลาสและกิจกรรม",
    "Coffee": "กาแฟ",
    "Coming soon": "เร็ว ๆ นี้",
    "Expats & nomads": "ชาวต่างชาติที่อยู่ไทย",
    "Free member card": "บัตรสมาชิกฟรี",
    "Fun": "สนุก",
    "GUEST": "ผู้เยี่ยมชม",
    "I’m going": "ฉันจะไป",
    "Member treat": "ดีลสมาชิก",
    "Next level": "เลเวลถัดไป",
    "PANDAN MEMBER": "สมาชิกใบเตย",
    "Pandan member": "สมาชิกใบเตย",
    "People appear here as they join": "คนที่เข้าร่วมจะขึ้นที่นี่",
    "Public event": "อีเวนต์สาธารณะ",
    "Rewards and passport": "รางวัลและพาสปอร์ต",
    "Sign in and make your card to see people and say hi.": "ลงชื่อเข้าใช้และสร้างบัตรของคุณ เพื่อดูผู้คนและทักทาย",
    "Sign in to say hi, claim treats and post": "ลงชื่อเข้าใช้เพื่อทักทาย รับดีล และโพสต์",
    "Sign in to start your card · free": "ลงชื่อเข้าใช้เพื่อเริ่มบัตรของคุณ · ฟรี",
    "Sign in · free": "ลงชื่อเข้าใช้ · ฟรี",
    "THAI TEA MEMBER": "สมาชิกชาไทย",
    "Thai tea member": "สมาชิกชาไทย",
    "YOUR PHOTO HERE": "รูปของคุณตรงนี้",
    "Your Bangkok trip": "ทริปกรุงเทพฯ ของคุณ",
    "Your photo here": "รูปของคุณตรงนี้",
    "You’re one of the first. Post a photo so people can find you.": "คุณเป็นหนึ่งในคนแรก ๆ โพสต์รูปเพื่อให้คนอื่นเห็นคุณ",
    "off": "ลด",
    "since Nov 2026": "ตั้งแต่ พ.ย. 2026",
    "{0} claimed today": "วันนี้รับไปแล้ว {0}",
    "{0} of 6 stamps": "แสตมป์ {0} จาก 6",
    "Street food": "สตรีทฟู้ด",
    "Food": "อาหาร",
    "Beauty & spa": "บิวตี้และสปา",
    "Beauty": "บิวตี้",
  },
  zh: {
    "All Bangkok": "全曼谷",
    "Ari": "阿里 (Ari)",
    "Siam": "暹罗 (Siam)",
    "Thonglor": "通罗 (Thonglor)",
    "Talad Noi": "哒叻仔",
    "Talat Noi": "哒叻仔",
    "Yaowarat": "耀华力 (唐人街)",
    "Silom": "是隆 (Silom)",
    "Ratchada": "拉差达",
    "Rain until 9pm · indoor plans win tonight": "降雨持续至晚 9 点 · 今晚适合室内活动",
    "Warm afternoon · shaded cafés & evening walks": "午后温暖 · 适合树荫咖啡馆与傍晚漫步",
    "Plan ›": "攻略 ›",
    "Tonight in Bangkok": "今晚在曼谷",
    "real public events": "真实公共活动",
    "Who’s going? กริ๊ง!": "谁一起去？Kring!",
    "I’m going to {0}": "我打算去 {0}",
    "Be the first in {0} today": "成为今天在 {0} 第一个分享的人",
    "ASK BKK": "问 BKK",
    "Visiting? Ask anything — real Thais answer, no AI.": "来旅行？尽管问——泰国本地真人回答，非 AI。",
    "Ask a question": "提个问题",
    "Search interests: coffee, running…": "搜索兴趣：咖啡、跑步…",
    "Everyone": "所有人",
    "Here now": "现在在这儿",
    "Visiting": "旅行者",
    "Here now · {0}": "在这儿 · {0}",
    "{0} · now": "{0} · 现在",
    "No one fits this filter yet": "暂时没有人符合此筛选条件",
    "Try clearing your filter or search to see everyone in Bangkok.": "尝试清除筛选或搜索词以查看曼谷所有人。",
    "First 100": "首批 100 人",
    "Be one of Kring’s first 100 in Bangkok": "成为 Kring 曼谷首批 100 位成员之一",
    "People appear here as they join. Create your card early to say hi first on launch day.": "成员加入后会显示在这里。提前创建你的名片，上线当天抢先打招呼。",
    "Create my card": "创建我的名片",
    "Meanwhile": "与此同时",
    "Lumpini Running Club · Thu 5:45pm": "伦披尼跑步俱乐部 · 周四 17:45",
    "Real public event. Post “I’m going” and others can say hi.": "真实的公开活动。发布“我打算去”，其他人就能向你打招呼。",
    "More actions": "更多操作",
    "Block {0}": "屏蔽 {0}",
    "Kring treats": "Kring 礼遇",
    "Claim in 2 taps": "点 2 下即可领取",
    "Show QR at counter": "在柜台出示二维码",
    "Pay the treat price": "按礼遇价到店付款",
    "Today’s treat": "今日礼遇",
    "Quiet hours today · 2–5pm": "今日闲时可用 · 14:00–17:00",
    "Quiet hours today · 2:30–5pm": "今日闲时可用 · 14:30–17:00",
    "Quiet hours today · 1–4pm": "今日闲时可用 · 13:00–16:00",
    "Quiet hours today · 2–6pm": "今日闲时可用 · 14:00–18:00",
    "Quiet hours today · 1–5pm": "今日闲时可用 · 13:00–17:00",
    "Early evening · 5–6:30pm": "傍晚时段 · 17:00–18:30",
    "{0} left": "剩余 {0} 份",
    "Claim · กริ๊ง!": "领取 · Kring!",
    "Claimed · show at counter": "已领取 · 柜台出示",
    "Classes": "课程体验",
    "Treats arrive 1 Dec": "礼遇将于 12 月 1 日上线",
    "Partner cafés, gyms, studios, and food spots unlock their quiet-hour treats on 1 Dec.": "合作咖啡馆、拳馆、工作室与美食店将于 12 月 1 日开放闲时礼遇。",
    "Own a café, gym or studio?": "拥有咖啡馆、健身房或工作室？",
    "Fill your quiet hours. Free during launch.": "让闲时满座。上线期间免费入驻。",
    "Join": "入驻",
    "YOUR KRING CARD": "你的 KRING 名片",
    "Explore Bangkok, make new friends": "来曼谷玩，交新朋友",
    "New friends in Bangkok": "曼谷的新朋友",
    "People into the same things": "和你爱好相同的人",
    "Say hi to people heading the same way": "向顺路的人打个招呼",
    "Claim café treats in quiet hours": "在闲时领取咖啡馆专属礼遇",
    "Level up · passport stamps · weekly prizes": "升级 · 收集护照印章 · 每周好礼",
    "Continue with Google": "通过 Google 继续",
    "More options": "更多选项",
    "Free · 18+ · we never post for you": "免费 · 18岁以上 · 绝不代发动态",
    "Without signing in": "免登录也可使用",
    "{0} places": "{0} 个收藏",
    "Today in BKK": "今日曼谷",
    "1155 · 191 · 1669": "1155 · 191 · 1669",
    "ANCHAN · LEVEL 1": "蝶豆花 · 等级 1",
    "THAI TEA · LEVEL 2": "泰茶 · 等级 2",
    "PANDAN · LEVEL 3": "斑兰 · 等级 3",
    "Member since Nov 2026 · Day {0} of {1}": "2026年11月加入 · 第 {0}/{1} 天",
    "Member since Nov 2026 · {0}-day streak": "2026年11月加入 · 连续 {0} 天",
    "plans joined": "已参与计划",
    "hellos left today": "今日剩余招呼",
    "saved on treats": "礼遇已省金额",
    "Next: Thai tea level": "下一级：泰茶等级",
    "{0} more post → 10% off coffee": "再发 {0} 条 → 咖啡 9 折",
    "{0} more posts → 10% off coffee": "再发 {0} 条 → 咖啡 9 折",
    "Bangkok passport": "曼谷护照",
    "{0} of 6 stamps · free treat at 6": "{0}/6 枚印章 · 集满 6 枚送免费礼遇",
    "My plans": "我的计划",
    "See all": "查看全部",
    "Post a plan": "发布计划",
    "Night market · Fri 7pm": "夜市 · 周五 19:00",
    "Run club · Sun": "跑步俱乐部 · 周日",
    "Sign-in opens on 1 Dec · join the waitlist": "登录将于 12 月 1 日开放 · 加入候补名单",
    "Leave your email and we’ll invite you the moment sign-in goes live on 1 Dec.": "留下你的邮箱，12 月 1 日登录上线时我们将第一时间邀请你。",
    "Your email address": "你的电子邮箱",
    "Join the waitlist · กริ๊ง!": "加入候补名单 · Kring!",
    "You’re on the 1 Dec launch list · กริ๊ง!": "你已加入 12 月 1 日首发名单 · Kring!",
    "Enter a valid email first": "请先输入有效的电子邮箱",
    "EXAMPLE": "示例",
    "Public events · say hi": "公共活动 · 打个招呼",
    "Post": "发布",
    "now": "现在",
    "Partner cafés, gyms, and studios open quiet-hour treats on launch day. Claim in 2 taps and pay at the counter.": "合作咖啡馆、健身房与工作室将在上线当天开放闲时礼遇。点 2 下领取，到店在柜台付款。",
    "Rain plan": "雨天方案",
    "Shaded cafés": "树荫咖啡馆",
    "Member since Nov 2026": "2026年11月加入",
    "Day {0} of {1}": "第 {0}/{1} 天",
    "1 more post → 10% off coffee": "再发 1 条 → 咖啡 9 折",
    "ANCHAN MEMBER": "蝶豆花会员",
    "Cafés": "咖啡馆",
    "Claim": "领取",
    "Classes & fun": "课程与娱乐",
    "Coffee": "咖啡",
    "Coming soon": "即将上线",
    "Expats & nomads": "外籍人士和数字游民",
    "Free member card": "免费会员卡",
    "Fun": "娱乐",
    "GUEST": "访客",
    "I’m going": "我要去",
    "Member treat": "会员优惠",
    "Next level": "下一级",
    "PANDAN MEMBER": "斑斓会员",
    "Pandan member": "斑斓会员",
    "People appear here as they join": "新加入的人会出现在这里",
    "Public event": "公共活动",
    "Rewards and passport": "奖励与护照",
    "Sign in and make your card to see people and say hi.": "登录并创建你的卡片，就能看到大家并打招呼。",
    "Sign in to say hi, claim treats and post": "登录后可打招呼、领取优惠和发帖",
    "Sign in to start your card · free": "登录开启你的卡片 · 免费",
    "Sign in · free": "登录 · 免费",
    "THAI TEA MEMBER": "泰式奶茶会员",
    "Thai tea member": "泰式奶茶会员",
    "YOUR PHOTO HERE": "你的照片放这里",
    "Your Bangkok trip": "你的曼谷之旅",
    "Your photo here": "你的照片放这里",
    "You’re one of the first. Post a photo so people can find you.": "你是最早的一批人。发张照片让大家找到你。",
    "off": "折扣",
    "since Nov 2026": "自 2026 年 11 月",
    "{0} claimed today": "今天已领取 {0}",
    "{0} of 6 stamps": "印章 {0}/6",
    "Street food": "街头小吃",
    "Food": "美食",
    "Beauty & spa": "美容与水疗",
    "Beauty": "美容",
  },
  hi: {
    "All Bangkok": "पूरा बैंकॉक",
    "Ari": "आरी (Ari)",
    "Siam": "सियाम (Siam)",
    "Thonglor": "थोंगलोर (Thonglor)",
    "Talad Noi": "तलात नोई",
    "Talat Noi": "तलात नोई",
    "Yaowarat": "याओवरात",
    "Silom": "सिलोम",
    "Ratchada": "राचादा",
    "Rain until 9pm · indoor plans win tonight": "रात 9 बजे तक बारिश · आज इनडोर प्लान बेहतर हैं",
    "Warm afternoon · shaded cafés & evening walks": "गर्म दोपहर · छायादार कैफ़े और शाम की सैर",
    "Plan ›": "प्लान ›",
    "Tonight in Bangkok": "आज रात बैंकॉक में",
    "real public events": "असली पब्लिक इवेंट्स",
    "Who’s going? กริ๊ง!": "कौन चल रहा है? Kring!",
    "I’m going to {0}": "मैं {0} जा रहा/रही हूँ",
    "Be the first in {0} today": "आज {0} में पोस्ट करने वाले पहले बनें",
    "ASK BKK": "BKK से पूछें",
    "Visiting? Ask anything — real Thais answer, no AI.": "घूमने आए हैं? कुछ भी पूछें — असली थाई लोग जवाब देते हैं, AI नहीं।",
    "Ask a question": "सवाल पूछें",
    "Search interests: coffee, running…": "दिलचस्पी खोजें: कॉफ़ी, रनिंग…",
    "Everyone": "सभी",
    "Here now": "अभी यहाँ",
    "Visiting": "यात्री",
    "Here now · {0}": "अभी यहाँ · {0}",
    "{0} · now": "{0} · अभी",
    "No one fits this filter yet": "अभी इस फ़िल्टर से कोई मेल नहीं खाता",
    "Try clearing your filter or search to see everyone in Bangkok.": "बैंकॉक में सभी को देखने के लिए फ़िल्टर या खोज हटाएँ।",
    "First 100": "पहले 100",
    "Be one of Kring’s first 100 in Bangkok": "बैंकॉक में Kring के पहले 100 सदस्यों में शामिल हों",
    "People appear here as they join. Create your card early to say hi first on launch day.": "जैसे-जैसे लोग जुड़ेंगे यहाँ दिखेंगे। लॉन्च के दिन सबसे पहले हाय कहने के लिए अपना कार्ड बनाएँ।",
    "Create my card": "मेरा कार्ड बनाएँ",
    "Meanwhile": "तब तक",
    "Lumpini Running Club · Thu 5:45pm": "लुम्पिनी रनिंग क्लब · गुरु शाम 5:45",
    "Real public event. Post “I’m going” and others can say hi.": "असली सार्वजनिक इवेंट। “मैं जा रहा हूँ” पोस्ट करें ताकि बाकी लोग हाय कह सकें।",
    "More actions": "अन्य विकल्प",
    "Block {0}": "{0} को ब्लॉक करें",
    "Kring treats": "Kring ट्रीट्स",
    "Claim in 2 taps": "2 टैप में लें",
    "Show QR at counter": "काउंटर पर QR दिखाएँ",
    "Pay the treat price": "काउंटर पर ट्रीट कीमत दें",
    "Today’s treat": "आज की ट्रीट",
    "Quiet hours today · 2–5pm": "आज शांत घंटे · दोपहर 2–5",
    "Quiet hours today · 2:30–5pm": "आज शांत घंटे · दोपहर 2:30–5",
    "Quiet hours today · 1–4pm": "आज शांत घंटे · दोपहर 1–4",
    "Quiet hours today · 2–6pm": "आज शांत घंटे · दोपहर 2–6",
    "Quiet hours today · 1–5pm": "आज शांत घंटे · दोपहर 1–5",
    "Early evening · 5–6:30pm": "शाम · 5–6:30",
    "{0} left": "{0} बाकी",
    "Claim · กริ๊ง!": "लें · Kring!",
    "Claimed · show at counter": "ले लिया · काउंटर पर दिखाएँ",
    "Classes": "क्लासेस",
    "Treats arrive 1 Dec": "ट्रीट्स 1 दिसंबर से",
    "Partner cafés, gyms, studios, and food spots unlock their quiet-hour treats on 1 Dec.": "पार्टनर कैफ़े, जिम, स्टूडियो और फ़ूड स्पॉट्स 1 दिसंबर को अपने ऑफ़र खोलेंगे।",
    "Own a café, gym or studio?": "क्या आपका कैफ़े, जिम या स्टूडियो है?",
    "Fill your quiet hours. Free during launch.": "अपने शांत घंटों में मेहमान पाएँ। लॉन्च के दौरान मुफ़्त।",
    "Join": "जुड़ें",
    "YOUR KRING CARD": "आपका KRING कार्ड",
    "Explore Bangkok, make new friends": "बैंकॉक घूमें, नए दोस्त बनाएँ",
    "New friends in Bangkok": "बैंकॉक में नए दोस्त",
    "People into the same things": "आपकी जैसी पसंद वाले लोग",
    "Say hi to people heading the same way": "उसी तरफ़ जा रहे लोगों को हाय कहें",
    "Claim café treats in quiet hours": "शांत घंटों में कैफ़े ट्रीट्स लें",
    "Level up · passport stamps · weekly prizes": "लेवल अप · पासपोर्ट स्टैम्प्स · साप्ताहिक इनाम",
    "Continue with Google": "Google से जारी रखें",
    "More options": "अन्य विकल्प",
    "Free · 18+ · we never post for you": "मुफ़्त · 18+ · हम आपकी तरफ़ से कभी पोस्ट नहीं करते",
    "Without signing in": "बिना साइन इन किए",
    "{0} places": "{0} जगहें",
    "Today in BKK": "आज बैंकॉक में",
    "1155 · 191 · 1669": "1155 · 191 · 1669",
    "ANCHAN · LEVEL 1": "अनचन · लेवल 1",
    "THAI TEA · LEVEL 2": "थाई टी · लेवल 2",
    "PANDAN · LEVEL 3": "पांडन · लेवल 3",
    "Member since Nov 2026 · Day {0} of {1}": "नवंबर 2026 से सदस्य · दिन {0} / {1}",
    "Member since Nov 2026 · {0}-day streak": "नवंबर 2026 से सदस्य · {0}-दिन स्ट्रीक",
    "plans joined": "शामिल प्लान",
    "hellos left today": "आज बाकी हाय",
    "saved on treats": "ट्रीट्स पर बचत",
    "Next: Thai tea level": "अगला: थाई टी लेवल",
    "{0} more post → 10% off coffee": "{0} और पोस्ट → कॉफ़ी पर 10% छूट",
    "{0} more posts → 10% off coffee": "{0} और पोस्ट → कॉफ़ी पर 10% छूट",
    "Bangkok passport": "बैंकॉक पासपोर्ट",
    "{0} of 6 stamps · free treat at 6": "6 में से {0} स्टैम्प · 6 पर मुफ़्त ट्रीट",
    "My plans": "मेरे प्लान",
    "See all": "सभी देखें",
    "Post a plan": "प्लान पोस्ट करें",
    "Night market · Fri 7pm": "नाइट मार्केट · शुक्र शाम 7",
    "Run club · Sun": "रन क्लब · रवि",
    "Sign-in opens on 1 Dec · join the waitlist": "साइन-इन 1 दिसंबर को खुलेगा · वेटलिस्ट में जुड़ें",
    "Leave your email and we’ll invite you the moment sign-in goes live on 1 Dec.": "अपना ईमेल छोड़ें — 1 दिसंबर को साइन-इन शुरू होते ही हम आपको आमंत्रित करेंगे।",
    "Your email address": "आपका ईमेल पता",
    "Join the waitlist · กริ๊ง!": "वेटलिस्ट में जुड़ें · Kring!",
    "You’re on the 1 Dec launch list · กริ๊ง!": "आप 1 दिसंबर की लॉन्च लिस्ट में जुड़ गए हैं · Kring!",
    "Enter a valid email first": "कृपया पहले सही ईमेल लिखें",
    "EXAMPLE": "उदाहरण",
    "Public events · say hi": "पब्लिक इवेंट्स · हाय कहें",
    "Post": "पोस्ट करें",
    "now": "अभी",
    "Partner cafés, gyms, and studios open quiet-hour treats on launch day. Claim in 2 taps and pay at the counter.": "पार्टनर कैफ़े, जिम और स्टूडियो लॉन्च के दिन शांत-घंटों के ट्रीट्स खोलेंगे। 2 टैप में लें और काउंटर पर भुगतान करें।",
    "Rain plan": "बारिश प्लान",
    "Shaded cafés": "छायादार कैफ़े",
    "Member since Nov 2026": "नवंबर 2026 से सदस्य",
    "Day {0} of {1}": "दिन {0} / {1}",
    "1 more post → 10% off coffee": "1 और पोस्ट → कॉफ़ी पर 10% छूट",
    "ANCHAN MEMBER": "अंचन मेंबर",
    "Cafés": "कैफ़े",
    "Claim": "लें",
    "Classes & fun": "क्लास और मज़ा",
    "Coffee": "कॉफ़ी",
    "Coming soon": "जल्द आ रहा है",
    "Expats & nomads": "एक्सपैट्स और नोमैड्स",
    "Free member card": "फ़्री मेंबर कार्ड",
    "Fun": "मज़ा",
    "GUEST": "मेहमान",
    "I’m going": "मैं जा रहा/रही हूँ",
    "Member treat": "मेंबर ट्रीट",
    "Next level": "अगला लेवल",
    "PANDAN MEMBER": "पांडन मेंबर",
    "Pandan member": "पांडन मेंबर",
    "People appear here as they join": "जुड़ने वाले लोग यहाँ दिखेंगे",
    "Public event": "पब्लिक इवेंट",
    "Rewards and passport": "इनाम और पासपोर्ट",
    "Sign in and make your card to see people and say hi.": "लोगों को देखने और हाय कहने के लिए साइन इन करके अपना कार्ड बनाएँ।",
    "Sign in to say hi, claim treats and post": "हाय कहने, ट्रीट लेने और पोस्ट करने के लिए साइन इन करें",
    "Sign in to start your card · free": "अपना कार्ड शुरू करने के लिए साइन इन करें · फ़्री",
    "Sign in · free": "साइन इन · फ़्री",
    "THAI TEA MEMBER": "थाई टी मेंबर",
    "Thai tea member": "थाई टी मेंबर",
    "YOUR PHOTO HERE": "आपकी फ़ोटो यहाँ",
    "Your Bangkok trip": "आपकी बैंकॉक ट्रिप",
    "Your photo here": "आपकी फ़ोटो यहाँ",
    "You’re one of the first. Post a photo so people can find you.": "आप सबसे पहले लोगों में हैं। फ़ोटो पोस्ट करें ताकि लोग आपको ढूँढ सकें।",
    "off": "छूट",
    "since Nov 2026": "नवंबर 2026 से",
    "{0} claimed today": "आज {0} ने लिया",
    "{0} of 6 stamps": "6 में से {0} स्टैम्प",
    "Street food": "स्ट्रीट फ़ूड",
    "Food": "खाना",
    "Beauty & spa": "ब्यूटी और स्पा",
    "Beauty": "ब्यूटी",
  },
  ja: {
    "All Bangkok": "バンコク全域",
    "Ari": "アーリー",
    "Siam": "サイアム",
    "Thonglor": "トンロー",
    "Talad Noi": "タラートノイ",
    "Talat Noi": "タラートノイ",
    "Yaowarat": "ヤワラート",
    "Silom": "シーロム",
    "Ratchada": "ラチャダー",
    "Rain until 9pm · indoor plans win tonight": "21時まで雨予報 · 今夜は屋内プランがおすすめ",
    "Warm afternoon · shaded cafés & evening walks": "暖かい午後 · 日陰のカフェと夕方の散歩に最適",
    "Plan ›": "プラン ›",
    "Tonight in Bangkok": "今夜のバンコク",
    "real public events": "実際の公開イベント",
    "Who’s going? กริ๊ง!": "行く人いる？ Kring!",
    "I’m going to {0}": "{0} に行きます",
    "Be the first in {0} today": "今日の {0} で最初の投稿者に",
    "ASK BKK": "BKKに聞く",
    "Visiting? Ask anything — real Thais answer, no AI.": "旅行中？何でも聞いてください — AIではなく本物のタイ人が答えます。",
    "Ask a question": "質問する",
    "Search interests: coffee, running…": "興味で検索：コーヒー、ランニング…",
    "Everyone": "全員",
    "Here now": "今ここにいる",
    "Visiting": "旅行中",
    "Here now · {0}": "今ここ · {0}",
    "{0} · now": "{0} · 今",
    "No one fits this filter yet": "この条件に合う人はまだいません",
    "Try clearing your filter or search to see everyone in Bangkok.": "フィルターや検索をクリアしてバンコクの全員を表示しましょう。",
    "First 100": "最初の100人",
    "Be one of Kring’s first 100 in Bangkok": "バンコクで Kring 最初の100人のメンバーになろう",
    "People appear here as they join. Create your card early to say hi first on launch day.": "参加したメンバーがここに表示されます。公開日にすぐ挨拶できるよう早めにカードを作成しましょう。",
    "Create my card": "カードを作成",
    "Meanwhile": "その間に",
    "Lumpini Running Club · Thu 5:45pm": "ルンピニー・ランニングクラブ · 木曜 17:45",
    "Real public event. Post “I’m going” and others can say hi.": "実際の公開イベント。「行きます」と投稿すると他の人が挨拶できます。",
    "More actions": "その他の操作",
    "Block {0}": "{0} をブロック",
    "Kring treats": "Kring 特典",
    "Claim in 2 taps": "2タップで取得",
    "Show QR at counter": "会計時にQRを提示",
    "Pay the treat price": "特典価格をお支払い",
    "Today’s treat": "今日の特典",
    "Quiet hours today · 2–5pm": "本日のオフピーク · 14:00–17:00",
    "Quiet hours today · 2:30–5pm": "本日のオフピーク · 14:30–17:00",
    "Quiet hours today · 1–4pm": "本日のオフピーク · 13:00–16:00",
    "Quiet hours today · 2–6pm": "本日のオフピーク · 14:00–18:00",
    "Quiet hours today · 1–5pm": "本日のオフピーク · 13:00–17:00",
    "Early evening · 5–6:30pm": "夕方 · 17:00–18:30",
    "{0} left": "残り {0} 枠",
    "Claim · กริ๊ง!": "受け取る · Kring!",
    "Claimed · show at counter": "取得済み · カウンターで提示",
    "Classes": "クラス・体験",
    "Treats arrive 1 Dec": "特典は12月1日スタート",
    "Partner cafés, gyms, studios, and food spots unlock their quiet-hour treats on 1 Dec.": "提携カフェ、ジム、スタジオ、飲食店のオフピーク特典は12月1日に公開されます。",
    "Own a café, gym or studio?": "カフェ・ジム・スタジオのオーナー様へ",
    "Fill your quiet hours. Free during launch.": "アイドルタイムを集客に。ローンチ期間は無料。",
    "Join": "参加する",
    "YOUR KRING CARD": "あなたの KRING カード",
    "Explore Bangkok, make new friends": "バンコクを楽しんで、新しい友だちを",
    "New friends in Bangkok": "バンコクの新しい友だち",
    "People into the same things": "同じことが好きな人たち",
    "Say hi to people heading the same way": "同じ方向へ向かう人に気軽にあいさつ",
    "Claim café treats in quiet hours": "オフピーク時間にカフェ特典を利用",
    "Level up · passport stamps · weekly prizes": "レベルアップ · パスポートスタンプ · 週替わり特典",
    "Continue with Google": "Google で続ける",
    "More options": "その他の方法",
    "Free · 18+ · we never post for you": "無料 · 18歳以上 · 勝手な投稿は一切ありません",
    "Without signing in": "ログインせずに使える機能",
    "{0} places": "{0} 件",
    "Today in BKK": "今日のバンコク",
    "1155 · 191 · 1669": "1155 · 191 · 1669",
    "ANCHAN · LEVEL 1": "アンチャン · レベル 1",
    "THAI TEA · LEVEL 2": "タイティー · レベル 2",
    "PANDAN · LEVEL 3": "パンダン · レベル 3",
    "Member since Nov 2026 · Day {0} of {1}": "2026年11月登録 · {1}日中 {0}日目",
    "Member since Nov 2026 · {0}-day streak": "2026年11月登録 · {0}日連続",
    "plans joined": "参加した予定",
    "hellos left today": "今日の残りあいさつ",
    "saved on treats": "特典での節約額",
    "Next: Thai tea level": "次：タイティー・レベル",
    "{0} more post → 10% off coffee": "あと{0}件の投稿 → コーヒー10%オフ",
    "{0} more posts → 10% off coffee": "あと{0}件の投稿 → コーヒー10%オフ",
    "Bangkok passport": "バンコク・パスポート",
    "{0} of 6 stamps · free treat at 6": "スタンプ {0}/6個 · 6個で無料特典",
    "My plans": "マイプラン",
    "See all": "すべて見る",
    "Post a plan": "予定を投稿",
    "Night market · Fri 7pm": "ナイトマーケット · 金曜 19:00",
    "Run club · Sun": "ランクラブ · 日曜",
    "Sign-in opens on 1 Dec · join the waitlist": "ログインは12月1日開始 · ウェイトリストに登録",
    "Leave your email and we’ll invite you the moment sign-in goes live on 1 Dec.": "メールアドレスを登録すると、12月1日のログイン開始と同時にご招待します。",
    "Your email address": "メールアドレス",
    "Join the waitlist · กริ๊ง!": "ウェイトリストに登録 · Kring!",
    "You’re on the 1 Dec launch list · กริ๊ง!": "12月1日の先行リストに登録しました · Kring!",
    "Enter a valid email first": "有効なメールアドレスを入力してください",
    "EXAMPLE": "例",
    "Public events · say hi": "公開イベント · 気軽にあいさつ",
    "Post": "投稿",
    "now": "今",
    "Partner cafés, gyms, and studios open quiet-hour treats on launch day. Claim in 2 taps and pay at the counter.": "提携カフェ・ジム・スタジオのオフピーク特典は公開日にスタート。2タップで取得しカウンターでお支払い。",
    "Rain plan": "雨の日プラン",
    "Shaded cafés": "日陰のカフェ",
    "Member since Nov 2026": "2026年11月登録",
    "Day {0} of {1}": "{1}日中 {0}日目",
    "1 more post → 10% off coffee": "あと1件の投稿 → コーヒー10%オフ",
    "ANCHAN MEMBER": "アンチャン会員",
    "Cafés": "カフェ",
    "Claim": "受け取る",
    "Classes & fun": "クラス・体験",
    "Coffee": "コーヒー",
    "Coming soon": "近日公開",
    "Expats & nomads": "在住外国人・ノマド",
    "Free member card": "無料会員カード",
    "Fun": "お楽しみ",
    "GUEST": "ゲスト",
    "I’m going": "行きます",
    "Member treat": "会員特典",
    "Next level": "次のレベル",
    "PANDAN MEMBER": "パンダン会員",
    "Pandan member": "パンダン会員",
    "People appear here as they join": "参加した人がここに表示されます",
    "Public event": "公開イベント",
    "Rewards and passport": "特典とパスポート",
    "Sign in and make your card to see people and say hi.": "ログインしてカードを作ると、人を見てあいさつできます。",
    "Sign in to say hi, claim treats and post": "ログインしてあいさつ・特典・投稿",
    "Sign in to start your card · free": "ログインしてカードを作成 · 無料",
    "Sign in · free": "ログイン · 無料",
    "THAI TEA MEMBER": "タイティー会員",
    "Thai tea member": "タイティー会員",
    "YOUR PHOTO HERE": "あなたの写真をここに",
    "Your Bangkok trip": "あなたのバンコク旅",
    "Your photo here": "あなたの写真をここに",
    "You’re one of the first. Post a photo so people can find you.": "あなたは最初のメンバーの一人。写真を投稿して見つけてもらおう。",
    "off": "オフ",
    "since Nov 2026": "2026年11月から",
    "{0} claimed today": "今日 {0} 件受け取り",
    "{0} of 6 stamps": "スタンプ {0}/6",
    "Street food": "屋台グルメ",
    "Food": "グルメ",
    "Beauty & spa": "美容・スパ",
    "Beauty": "美容",
  },
  ko: {
    "All Bangkok": "방콕 전체",
    "Ari": "아리 (Ari)",
    "Siam": "시암 (Siam)",
    "Thonglor": "통로 (Thonglor)",
    "Talad Noi": "탈랏노이",
    "Talat Noi": "탈랏노이",
    "Yaowarat": "야와랏 (차이나타운)",
    "Silom": "실롬 (Silom)",
    "Ratchada": "라차다",
    "Rain until 9pm · indoor plans win tonight": "밤 9시까지 비 예보 · 오늘 밤은 실내 일정이 딱이에요",
    "Warm afternoon · shaded cafés & evening walks": "따뜻한 오후 · 그늘진 카페와 저녁 산책을 추천해요",
    "Plan ›": "일정 ›",
    "Tonight in Bangkok": "오늘 밤 방콕",
    "real public events": "실제 공개 행사",
    "Who’s going? กริ๊ง!": "같이 갈 사람? Kring!",
    "I’m going to {0}": "저 {0} 가요",
    "Be the first in {0} today": "오늘 {0}의 첫 게시물을 올려보세요",
    "ASK BKK": "BKK에 묻기",
    "Visiting? Ask anything — real Thais answer, no AI.": "여행 중이신가요? 무엇이든 물어보세요 — AI가 아닌 실제 태국인이 답해드려요.",
    "Ask a question": "질문하기",
    "Search interests: coffee, running…": "관심사 검색: 커피, 러닝…",
    "Everyone": "전체",
    "Here now": "지금 여기",
    "Visiting": "여행 중",
    "Here now · {0}": "지금 여기 · {0}",
    "{0} · now": "{0} · 지금",
    "No one fits this filter yet": "아직 이 필터에 맞는 사람이 없어요",
    "Try clearing your filter or search to see everyone in Bangkok.": "방콕의 모든 멤버를 보려면 필터나 검색어를 지워보세요.",
    "First 100": "첫 100명",
    "Be one of Kring’s first 100 in Bangkok": "방콕 Kring의 첫 100명 멤버가 되어보세요",
    "People appear here as they join. Create your card early to say hi first on launch day.": "합류하는 멤버들이 이곳에 표시됩니다. 출시일에 먼저 인사할 수 있도록 카드를 미리 만들어 두세요.",
    "Create my card": "내 카드 만들기",
    "Meanwhile": "그동안 여기는 어때요?",
    "Lumpini Running Club · Thu 5:45pm": "룸피니 러닝 클럽 · 목 17:45",
    "Real public event. Post “I’m going” and others can say hi.": "실제 공개 이벤트예요. ‘저 가요’라고 올리면 다른 멤버들이 인사할 수 있어요.",
    "More actions": "더보기",
    "Block {0}": "{0} 차단",
    "Kring treats": "Kring 혜택",
    "Claim in 2 taps": "2번 탭해 받기",
    "Show QR at counter": "카운터에 QR 제시",
    "Pay the treat price": "할인가로 현장 결제",
    "Today’s treat": "오늘의 혜택",
    "Quiet hours today · 2–5pm": "오늘 한가한 시간 · 오후 2–5시",
    "Quiet hours today · 2:30–5pm": "오늘 한가한 시간 · 오후 2:30–5시",
    "Quiet hours today · 1–4pm": "오늘 한가한 시간 · 오후 1–4시",
    "Quiet hours today · 2–6pm": "오늘 한가한 시간 · 오후 2–6시",
    "Quiet hours today · 1–5pm": "오늘 한가한 시간 · 오후 1–5시",
    "Early evening · 5–6:30pm": "이른 저녁 · 오후 5–6:30",
    "{0} left": "{0}개 남음",
    "Claim · กริ๊ง!": "받기 · Kring!",
    "Claimed · show at counter": "받음 · 카운터에 제시",
    "Classes": "클래스",
    "Treats arrive 1 Dec": "혜택 12월 1일 오픈",
    "Partner cafés, gyms, studios, and food spots unlock their quiet-hour treats on 1 Dec.": "파트너 카페, 짐, 스튜디오, 맛집의 한가한 시간 혜택이 12월 1일에 열립니다.",
    "Own a café, gym or studio?": "카페, 짐, 스튜디오를 운영하시나요?",
    "Fill your quiet hours. Free during launch.": "한가한 시간을 채워보세요. 출시 기간 무료.",
    "Join": "파트너 신청",
    "YOUR KRING CARD": "나의 KRING 카드",
    "Explore Bangkok, make new friends": "방콕을 즐기고, 새 친구를 사귀어요",
    "New friends in Bangkok": "방콕의 새 친구",
    "People into the same things": "같은 걸 좋아하는 사람들",
    "Say hi to people heading the same way": "같은 방향으로 가는 사람들에게 인사해요",
    "Claim café treats in quiet hours": "한가한 시간대 카페 혜택을 받아요",
    "Level up · passport stamps · weekly prizes": "레벨업 · 여권 스탬프 · 주간 선물",
    "Continue with Google": "Google로 계속하기",
    "More options": "다른 방법 보기",
    "Free · 18+ · we never post for you": "무료 · 만 18세 이상 · 임의로 게시하지 않아요",
    "Without signing in": "로그인 없이 바로 쓰기",
    "{0} places": "{0}곳",
    "Today in BKK": "오늘의 방콕",
    "1155 · 191 · 1669": "1155 · 191 · 1669",
    "ANCHAN · LEVEL 1": "안찬 · 레벨 1",
    "THAI TEA · LEVEL 2": "타이티 · 레벨 2",
    "PANDAN · LEVEL 3": "판단 · 레벨 3",
    "Member since Nov 2026 · Day {0} of {1}": "2026년 11월 가입 · {1}일 중 {0}일째",
    "Member since Nov 2026 · {0}-day streak": "2026년 11월 가입 · {0}일 연속",
    "plans joined": "참여한 일정",
    "hellos left today": "오늘 남은 인사",
    "saved on treats": "혜택 절약 금액",
    "Next: Thai tea level": "다음: 타이티 레벨",
    "{0} more post → 10% off coffee": "게시물 {0}개 더 → 커피 10% 할인",
    "{0} more posts → 10% off coffee": "게시물 {0}개 더 → 커피 10% 할인",
    "Bangkok passport": "방콕 여권",
    "{0} of 6 stamps · free treat at 6": "스탬프 {0}/6개 · 6개 모으면 무료 혜택",
    "My plans": "내 일정",
    "See all": "모두 보기",
    "Post a plan": "일정 올리기",
    "Night market · Fri 7pm": "야시장 · 금 오후 7시",
    "Run club · Sun": "런 클럽 · 일",
    "Sign-in opens on 1 Dec · join the waitlist": "로그인 12월 1일 오픈 · 대기자 명단 등록",
    "Leave your email and we’ll invite you the moment sign-in goes live on 1 Dec.": "이메일을 남겨주시면 12월 1일 로그인이 열리자마자 초대해 드릴게요.",
    "Your email address": "이메일 주소",
    "Join the waitlist · กริ๊ง!": "대기자 등록 · Kring!",
    "You’re on the 1 Dec launch list · กริ๊ง!": "12월 1일 출시 알림 명단에 등록되었어요 · Kring!",
    "Enter a valid email first": "먼저 올바른 이메일을 입력해 주세요",
    "EXAMPLE": "예시",
    "Public events · say hi": "공개 모임 · 인사해요",
    "Post": "게시",
    "now": "지금",
    "Partner cafés, gyms, and studios open quiet-hour treats on launch day. Claim in 2 taps and pay at the counter.": "파트너 카페, 짐, 스튜디오가 출시일에 한가한 시간 혜택을 엽니다. 2번 탭해 받고 카운터에서 결제하세요.",
    "Rain plan": "우천 일정",
    "Shaded cafés": "그늘진 카페",
    "Member since Nov 2026": "2026년 11월 가입",
    "Day {0} of {1}": "{1}일 중 {0}일째",
    "1 more post → 10% off coffee": "게시물 1개 더 → 커피 10% 할인",
    "ANCHAN MEMBER": "안찬 멤버",
    "Cafés": "카페",
    "Claim": "받기",
    "Classes & fun": "클래스 & 즐길 거리",
    "Coffee": "커피",
    "Coming soon": "곧 공개",
    "Expats & nomads": "외국인 거주자 & 노마드",
    "Free member card": "무료 멤버 카드",
    "Fun": "즐길 거리",
    "GUEST": "게스트",
    "I’m going": "저 가요",
    "Member treat": "멤버 혜택",
    "Next level": "다음 레벨",
    "PANDAN MEMBER": "판단 멤버",
    "Pandan member": "판단 멤버",
    "People appear here as they join": "가입한 사람들이 여기에 보여요",
    "Public event": "공개 행사",
    "Rewards and passport": "보상 & 여권",
    "Sign in and make your card to see people and say hi.": "로그인하고 카드를 만들면 사람들을 보고 인사할 수 있어요.",
    "Sign in to say hi, claim treats and post": "로그인하고 인사, 혜택 받기, 게시하기",
    "Sign in to start your card · free": "로그인하고 카드 시작하기 · 무료",
    "Sign in · free": "로그인 · 무료",
    "THAI TEA MEMBER": "타이티 멤버",
    "Thai tea member": "타이티 멤버",
    "YOUR PHOTO HERE": "여기에 당신의 사진",
    "Your Bangkok trip": "나의 방콕 여행",
    "Your photo here": "여기에 당신의 사진",
    "You’re one of the first. Post a photo so people can find you.": "당신은 첫 멤버 중 한 명이에요. 사진을 올리면 사람들이 찾을 수 있어요.",
    "off": "할인",
    "since Nov 2026": "2026년 11월부터",
    "{0} claimed today": "오늘 {0}명 받음",
    "{0} of 6 stamps": "도장 {0}/6",
    "Street food": "길거리 음식",
    "Food": "음식",
    "Beauty & spa": "뷰티 & 스파",
    "Beauty": "뷰티",
  },
};

/** Feed top bar with the + button and area chips. Off in the live app since 15 Nov (founder): weather + chat only (demo/test builds keep it). */
const FEED_TOP_BAR = false;
/** 16 Nov: the weekly-prize ticker on the Feed, beside the weather pill (founder copy pack §1). One flag turns it off; the Me card stays. */
const PRIZE_TICKER_ON_FEED = true;

/** 3 Dec: the Reel card's caption line (no hashtags, one line) */
const rrCaption = (cap?: string | null) => (cap || '').replace(/#\S+/g, '').replace(/\s+/g, ' ').trim().slice(0, 90);
const QA_L: Record<string, Record<string, string>> = {"th": {"Something went wrong": "มีบางอย่างผิดพลาด", "Your saved places, deals, and queued messages are safe on your phone.": "ที่บันทึกไว้ ดีล และข้อความที่รอส่ง ยังอยู่ในเครื่องของคุณ", "Reload Kring": "โหลด Kring! ใหม่", "Quiet in the Bangkok Feed right now": "ตอนนี้ฟีดกรุงเทพฯ ยังเงียบอยู่", "Share a neighbourhood café photo or ask a question about Bangkok to start today’s feed.": "แชร์รูปคาเฟ่ในย่าน หรือถามอะไรเกี่ยวกับกรุงเทพฯ เพื่อเริ่มฟีดวันนี้", "Post a photo": "โพสต์รูป", "Ask BKK": "ถาม BKK", "Ask BKK · Local Q&amp;A": "ถาม BKK · ถาม-ตอบกับคนไทย", "Answer": "ตอบ", "Ask yours": "ถามของคุณ", "★ Best of week": "★ ดีที่สุดของสัปดาห์", "Online now": "ออนไลน์อยู่", "Loading people in Bangkok…": "กำลังโหลดผู้คนในกรุงเทพฯ…", "Clear filters": "ล้างตัวกรอง", "Partner venue perks coming soon": "สิทธิพิเศษจากร้านพาร์ทเนอร์ เร็ว ๆ นี้", "Partner cafés and food spots appear here as soon as they join Kring.": "คาเฟ่และร้านอาหารพาร์ทเนอร์จะขึ้นที่นี่ทันทีที่เข้าร่วม Kring!", "Kring member card": "บัตรสมาชิก Kring!", "You are browsing as a guest": "คุณกำลังดูแบบผู้เยี่ยมชม", "Sign in to make your member card": "ลงชื่อเข้าใช้เพื่อสร้างบัตรสมาชิก", "Today in Bangkok": "วันนี้ที่กรุงเทพฯ", "Local’s pick for this weather": "คนท้องถิ่นแนะนำสำหรับอากาศแบบนี้", "Next ›": "ถัดไป ›", "Kring! Say hi": "Kring! ทักทาย", "Say hi · Kring!": "ทักทาย · Kring!", "One-message rule:": "กฎหนึ่งข้อความ:", "Sign in to continue": "ลงชื่อเข้าใช้เพื่อดำเนินการต่อ", "Browsing is always open. Sign in once to send a hello, claim a venue deal, or post a photo.": "ดูได้เสมอโดยไม่ต้องล็อกอิน ลงชื่อเข้าใช้ครั้งเดียวเพื่อทักทาย รับดีล หรือโพสต์รูป", "✈ Visiting Bangkok": "✈ มาเที่ยวกรุงเทพฯ", "🏠 I live here": "🏠 ฉันอยู่ที่นี่", "Continue with Apple": "ดำเนินการต่อด้วย Apple", "G Continue with Google": "G ดำเนินการต่อด้วย Google", "LINE Continue with LINE": "LINE ดำเนินการต่อด้วย LINE", "We only notify you when someone replies to your hello or answers your question. Zero spam.": "เราแจ้งเตือนเฉพาะตอนมีคนตอบคำทักทายหรือตอบคำถามของคุณ ไม่มีสแปม", "Turn on reply ring · Kring!": "เปิดเสียงแจ้งตอบกลับ · Kring!", "Share neighbourhood area only?": "แชร์แค่ชื่อย่านไหม?", "“I’m here now” shows only the neighbourhood name (like": "“อยู่ที่นี่ตอนนี้” จะแสดงแค่ชื่อย่าน (เช่น", ") — never your exact street or distance — and turns off automatically after 2 hours.": ") ไม่แสดงถนนหรือระยะทาง และปิดเองอัตโนมัติหลัง 2 ชั่วโมง", "Allow area-only for 2 hours": "อนุญาตเฉพาะชื่อย่าน 2 ชั่วโมง", "Share with Bangkok": "แชร์กับกรุงเทพฯ", "Post a photo or story": "โพสต์รูปหรือสตอรี่", "Share a café, street bite, or neighbourhood moment": "แชร์คาเฟ่ ของกินริมทาง หรือโมเมนต์ในย่าน", "Get real tips from locals on where to eat, walk, or explore": "รับเคล็ดลับจริงจากคนท้องถิ่น ว่าจะกิน เดิน หรือเที่ยวที่ไหน", "Feed Post": "โพสต์ในฟีด", "Area Story (24h)": "สตอรี่ย่าน (24 ชม.)", "+ Add area": "+ เพิ่มย่าน", "I’m here now (2h area only)": "อยู่ที่นี่ตอนนี้ (เฉพาะย่าน 2 ชม.)", "Share now · Kring!": "แชร์เลย · Kring!", "Post question to Feed": "โพสต์คำถามลงฟีด", "Share your local tip": "แชร์เคล็ดลับของคุณ", "Post answer": "โพสต์คำตอบ", "Filter people": "กรองผู้คน", "Speaks": "พูดภาษา", "Who": "ใคร", "Availability": "ว่างตอนไหน", "Report profile": "รายงานโปรไฟล์", "Deal for two · Split at counter": "ดีลสำหรับสองคน · แยกจ่ายที่เคาน์เตอร์", "Plan": "แพลน", "Deal": "ดีล", "Photo": "รูป", "Voice": "เสียง", "Show at counter · works offline": "โชว์ที่เคาน์เตอร์ · ใช้ได้แม้ออฟไลน์", "Valid for": "ใช้ได้อีก", "What “✓ verified” means": "“✓ ยืนยันแล้ว” หมายถึงอะไร", "A green": "ป้ายสีเขียว", "✓ verified": "✓ ยืนยันแล้ว", "Public places · In groups · Chats translated. Pick public cafés, BTS skywalks or lively food spots, and use the green shield in any chat for 1-tap help.": "ที่สาธารณะ · เป็นกลุ่ม · แชทแปลให้ เลือกคาเฟ่ สกายวอล์ก BTS หรือร้านอาหารที่คนเยอะ และกดโล่สีเขียวในแชตเพื่อขอความช่วยเหลือได้ใน 1 แตะ", "Scan at a café to connect &amp; log your Bangkok passport stamp": "สแกนที่คาเฟ่ เพื่อเชื่อมต่อและเก็บแสตมป์พาสปอร์ตกรุงเทพฯ", "Remove": "ลบ", "Traveller Passport": "พาสปอร์ตนักเดินทาง", "Thai Local Streak": "สตรีคคนไทย", "Trip Collection": "คอลเลกชันทริป", "🎟 Venue deals claimed": "🎟 ดีลร้านที่รับแล้ว", "👋 New friends over coffee": "👋 เพื่อนใหม่จากร้านกาแฟ", "💬 Ask BKK questions": "💬 คำถามใน ถาม BKK", "Daily helper reward": "รางวัลคนช่วยประจำวัน", "Save profile": "บันทึกโปรไฟล์", "Hello sent · usually replies within a few hours · we’ll ring you": "ส่งคำทักทายแล้ว · ปกติตอบภายในไม่กี่ชั่วโมง · เราจะกริ๊งบอก", "Ticket saved to Me · show code at counter": "บันทึกตั๋วไว้ที่ ฉัน แล้ว · โชว์โค้ดที่เคาน์เตอร์", "Link copied": "คัดลอกลิงก์แล้ว", "Link ready to share": "ลิงก์พร้อมแชร์", "Area-only badge on · auto-turns off after 2 hours": "เปิดป้ายเฉพาะย่านแล้ว · ปิดเองหลัง 2 ชม.", "Add a photo first": "เพิ่มรูปก่อน", "Write your question first": "เขียนคำถามก่อน", "Question queued · will post when back online": "คำถามรอส่ง · จะโพสต์เมื่อกลับมาออนไลน์", "Question posted · we’ll ring you when answered": "โพสต์คำถามแล้ว · มีคนตอบเมื่อไรเราจะกริ๊งบอก", "Write a helpful tip first": "เขียนเคล็ดลับก่อน", "Your PDPA data JSON has been downloaded": "ดาวน์โหลดข้อมูล PDPA (JSON) แล้ว", "Data export prepared": "เตรียมไฟล์ข้อมูลแล้ว", "Signed out": "ออกจากระบบแล้ว", "Profile updated": "อัปเดตโปรไฟล์แล้ว", "Signed in with {0}": "ลงชื่อเข้าใช้ด้วย {0} แล้ว", "Queued hello to {0} · will send automatically when back online": "คำทักทายถึง {0} รอส่ง · จะส่งเองเมื่อออนไลน์", "No stories in {0} yet today — tap + to share the first one!": "วันนี้ยังไม่มีสตอรี่ใน {0} กด + เพื่อแชร์เป็นคนแรก!", "We’ll ring you as soon as {0} replies": "{0} ตอบเมื่อไร เราจะกริ๊งบอกทันที", "Back online · sent {0} queued items": "กลับมาออนไลน์ · ส่งรายการที่รอ {0} รายการแล้ว", "Write one friendly hello…": "เขียนคำทักทายสั้น ๆ หนึ่งข้อความ…", "What is good here right now?": "ตอนนี้ที่นี่มีอะไรดี?", "Ask anything about Bangkok cafés, neighbourhoods, street food, or getting around…": "ถามอะไรก็ได้เรื่องคาเฟ่ ย่าน ของกินริมทาง หรือการเดินทางในกรุงเทพฯ…", "Name the exact soi, best time to go, or what to order…": "บอกซอย เวลาที่ดีที่สุด หรือเมนูที่ควรสั่ง…", "Write a message (Thai auto-translates)…": "พิมพ์ข้อความ (แปลไทยอัตโนมัติ)…", "Your name": "ชื่อของคุณ", "Languages (e.g. EN · HI)": "ภาษา (เช่น TH · EN)", "One-line interest hook": "แนะนำตัวสั้น ๆ หนึ่งบรรทัด", "Claim · 2 taps": "รับ · กด 2 ครั้ง", "Example": "ตัวอย่าง", "for 2 people": "สำหรับ 2 คน", "Speaks {0}": "พูด {0}", "Thai locals": "คนไทย", "Travellers": "นักเดินทาง", "Anyone": "ทุกคน", "Any language": "ทุกภาษา", "Show {0} people": "ดู {0} คน", "Change photo": "เปลี่ยนรูป", "＋ Add photo": "＋ เพิ่มรูป", "Replying to {0} post": "ตอบโพสต์จาก {0}", "Replying to {0} story": "ตอบสตอรี่จาก {0}", "{0} of 15 daily hellos left today · no external links or phone numbers": "วันนี้ทักได้อีก {0} จาก 15 ครั้ง · ห้ามใส่ลิงก์หรือเบอร์โทร", "Hi {0}! Around for an iced coffee or short walk today?": "สวัสดี {0}! วันนี้ว่างไปกินกาแฟเย็นหรือเดินเล่นสั้น ๆ ไหม?", "Hey {0}! Which spot in this area is your favourite right now?": "หวัดดี {0}! แถวนี้ตอนนี้ชอบร้านไหนที่สุด?", "Hi {0}! Would you like to split a 2-for-1 coffee deal?": "สวัสดี {0}! ไปใช้ดีลกาแฟ 2 แก้วด้วยกันไหม?", "Hi {0}! Would love to say hi — are you around for coffee or a walk today?": "สวัสดี {0}! อยากทักทายหน่อย วันนี้ว่างไปกินกาแฟหรือเดินเล่นไหม?", "Expires at midnight": "หมดอายุเที่ยงคืน", "Want us to ring you when {0} replies?": "ให้เรากริ๊งบอกเมื่อ {0} ตอบไหม?", "Pay ฿{0} ({1}) at counter": "จ่าย ฿{0} ({1}) ที่เคาน์เตอร์", "Thai auto-translated": "แปลไทยอัตโนมัติ", "Traveller": "นักเดินทาง", "Thai local": "คนไทย", "Write a short friendly hello first.": "เขียนคำทักทายสั้น ๆ ก่อน", "Links are blocked in a first hello. Keep your first message inside Kring.": "ข้อความแรกห้ามใส่ลิงก์ คุยกันใน Kring! ก่อนนะ", "Phone numbers are blocked in a first hello for everyone’s safety.": "เพื่อความปลอดภัย ข้อความแรกห้ามใส่เบอร์โทร", "LINE IDs and external handles are blocked in the first message. Chat opens once they reply.": "ข้อความแรกห้ามใส่ไอดี LINE หรือบัญชีภายนอก แชตจะเปิดเมื่ออีกฝ่ายตอบ", "Please keep your first hello friendly and safe.": "ขอให้คำทักทายแรกเป็นมิตรและปลอดภัยนะ", "You already sent your one hello to {0}. Full chat opens as soon as they reply.": "คุณทัก {0} ไปแล้ว 1 ครั้ง แชตจะเปิดเมื่อเขาตอบ", "You have reached your daily limit of 15 hellos today. Try again tomorrow!": "วันนี้ทักครบ 15 ครั้งแล้ว พรุ่งนี้ลองใหม่นะ!"}, "zh": {"Something went wrong": "出了点问题", "Your saved places, deals, and queued messages are safe on your phone.": "你收藏的地点、优惠和待发消息都安全保存在手机上。", "Reload Kring": "重新加载 Kring", "Quiet in the Bangkok Feed right now": "曼谷动态现在还很安静", "Share a neighbourhood café photo or ask a question about Bangkok to start today’s feed.": "分享一张街区咖啡馆照片，或问一个关于曼谷的问题，开启今天的动态。", "Post a photo": "发照片", "Ask BKK": "问 BKK", "Ask BKK · Local Q&amp;A": "问 BKK · 本地问答", "Answer": "回答", "Ask yours": "提问", "★ Best of week": "★ 本周最佳", "Online now": "在线", "Loading people in Bangkok…": "正在加载曼谷的人…", "Clear filters": "清除筛选", "Partner venue perks coming soon": "合作店铺福利即将上线", "Partner cafés and food spots appear here as soon as they join Kring.": "合作咖啡馆和美食店加入 Kring 后会立刻出现在这里。", "Kring member card": "Kring 会员卡", "You are browsing as a guest": "你正在以访客身份浏览", "Sign in to make your member card": "登录以创建会员卡", "Today in Bangkok": "今日曼谷", "Local’s pick for this weather": "本地人推荐（适合今天天气）", "Next ›": "下一个 ›", "Kring! Say hi": "Kring! 打招呼", "Say hi · Kring!": "打招呼 · Kring!", "One-message rule:": "一条消息规则：", "Sign in to continue": "登录以继续", "Browsing is always open. Sign in once to send a hello, claim a venue deal, or post a photo.": "浏览随时开放。登录一次即可打招呼、领取店铺优惠或发照片。", "✈ Visiting Bangkok": "✈ 来曼谷旅行", "🏠 I live here": "🏠 我住在这里", "Continue with Apple": "通过 Apple 继续", "G Continue with Google": "G 通过 Google 继续", "LINE Continue with LINE": "LINE 通过 LINE 继续", "We only notify you when someone replies to your hello or answers your question. Zero spam.": "只有在有人回复你的招呼或回答你的问题时才通知你。零骚扰。", "Turn on reply ring · Kring!": "开启回复提醒 · Kring!", "Share neighbourhood area only?": "只分享所在街区？", "“I’m here now” shows only the neighbourhood name (like": "“我在这儿”只显示街区名称（如", ") — never your exact street or distance — and turns off automatically after 2 hours.": "），绝不显示具体街道或距离，2 小时后自动关闭。", "Allow area-only for 2 hours": "允许仅显示街区 2 小时", "Share with Bangkok": "分享给曼谷", "Post a photo or story": "发照片或快拍", "Share a café, street bite, or neighbourhood moment": "分享咖啡馆、街头小吃或街区瞬间", "Get real tips from locals on where to eat, walk, or explore": "向本地人获取吃喝、散步、探索的真实建议", "Feed Post": "动态帖子", "Area Story (24h)": "街区快拍 (24 小时)", "+ Add area": "+ 添加街区", "I’m here now (2h area only)": "我在这儿（仅街区，2 小时）", "Share now · Kring!": "立即分享 · Kring!", "Post question to Feed": "把问题发到动态", "Share your local tip": "分享你的本地建议", "Post answer": "发布回答", "Filter people": "筛选用户", "Speaks": "会说", "Who": "谁", "Availability": "空闲状态", "Report profile": "举报资料", "Deal for two · Split at counter": "双人优惠 · 柜台分开付", "Plan": "计划", "Deal": "优惠", "Photo": "照片", "Voice": "语音", "Show at counter · works offline": "在柜台出示 · 离线可用", "Valid for": "有效期", "What “✓ verified” means": "“✓ 已验证”是什么意思", "A green": "绿色的", "✓ verified": "✓ 已验证", "Public places · In groups · Chats translated. Pick public cafés, BTS skywalks or lively food spots, and use the green shield in any chat for 1-tap help.": "公共场所 · 结伴成群 · 聊天自动翻译。选择公共咖啡馆、BTS 天桥或热闹的餐饮点，聊天中点绿色盾牌即可一键求助。", "Scan at a café to connect &amp; log your Bangkok passport stamp": "在咖啡馆扫码，互相连接并记录曼谷护照印章", "Remove": "移除", "Traveller Passport": "旅行者护照", "Thai Local Streak": "泰国本地连续打卡", "Trip Collection": "旅程收藏", "🎟 Venue deals claimed": "🎟 已领取的店铺优惠", "👋 New friends over coffee": "👋 喝咖啡认识的新朋友", "💬 Ask BKK questions": "💬 问问泰国人 提问数", "Daily helper reward": "每日助人奖励", "Save profile": "保存资料", "Hello sent · usually replies within a few hours · we’ll ring you": "招呼已发送 · 通常几小时内回复 · 我们会提醒你", "Ticket saved to Me · show code at counter": "券已保存到“我” · 在柜台出示代码", "Link copied": "链接已复制", "Link ready to share": "链接可分享", "Area-only badge on · auto-turns off after 2 hours": "已开启仅街区标识 · 2 小时后自动关闭", "Add a photo first": "请先添加照片", "Write your question first": "请先写下问题", "Question queued · will post when back online": "问题已排队 · 恢复联网后发布", "Question posted · we’ll ring you when answered": "问题已发布 · 有回答时会提醒你", "Write a helpful tip first": "请先写下有用的建议", "Your PDPA data JSON has been downloaded": "你的 PDPA 数据 JSON 已下载", "Data export prepared": "数据导出已准备好", "Signed out": "已退出登录", "Profile updated": "资料已更新", "Signed in with {0}": "已通过 {0} 登录", "Queued hello to {0} · will send automatically when back online": "给 {0} 的招呼已排队 · 联网后自动发送", "No stories in {0} yet today — tap + to share the first one!": "今天 {0} 还没有快拍 — 点 + 分享第一个！", "We’ll ring you as soon as {0} replies": "{0} 一回复就提醒你", "Back online · sent {0} queued items": "已恢复联网 · 已发送 {0} 条待发内容", "Write one friendly hello…": "写一句友好的招呼…", "What is good here right now?": "这里现在有什么好的？", "Ask anything about Bangkok cafés, neighbourhoods, street food, or getting around…": "问任何关于曼谷咖啡馆、街区、街头小吃或交通的问题…", "Name the exact soi, best time to go, or what to order…": "写出具体的巷子、最佳时间或推荐点什么…", "Write a message (Thai auto-translates)…": "写消息（泰语自动翻译）…", "Your name": "你的名字", "Languages (e.g. EN · HI)": "语言（如 ZH · EN）", "One-line interest hook": "一句话兴趣介绍", "Claim · 2 taps": "领取 · 点 2 下", "Example": "示例", "for 2 people": "2 人份", "Speaks {0}": "会说 {0}", "Thai locals": "曼谷本地人", "Travellers": "旅行者", "Anyone": "所有人", "Any language": "任何语言", "Show {0} people": "显示 {0} 人", "Change photo": "更换照片", "＋ Add photo": "＋ 添加照片", "Replying to {0} post": "回复 {0} 的帖子", "Replying to {0} story": "回复 {0} 的快拍", "{0} of 15 daily hellos left today · no external links or phone numbers": "今天还剩 {0}/15 次招呼 · 不可含外部链接或电话", "Hi {0}! Around for an iced coffee or short walk today?": "嗨 {0}！今天有空喝杯冰咖啡或散散步吗？", "Hey {0}! Which spot in this area is your favourite right now?": "嘿 {0}！这附近你现在最喜欢哪里？", "Hi {0}! Would you like to split a 2-for-1 coffee deal?": "嗨 {0}！要不要一起用买一送一的咖啡优惠？", "Hi {0}! Would love to say hi — are you around for coffee or a walk today?": "嗨 {0}！想打个招呼——今天有空喝咖啡或散步吗？", "Expires at midnight": "午夜过期", "Want us to ring you when {0} replies?": "{0} 回复时要提醒你吗？", "Pay ฿{0} ({1}) at counter": "在柜台支付 ฿{0}（{1}）", "Thai auto-translated": "泰语自动翻译", "Traveller": "旅行者", "Thai local": "曼谷本地人", "Write a short friendly hello first.": "请先写一句友好的招呼。", "Links are blocked in a first hello. Keep your first message inside Kring.": "首次招呼不能含链接，请先在 Kring 内聊天。", "Phone numbers are blocked in a first hello for everyone’s safety.": "为了大家的安全，首次招呼不能含电话号码。", "LINE IDs and external handles are blocked in the first message. Chat opens once they reply.": "首条消息不能含 LINE ID 或外部账号。对方回复后即可聊天。", "Please keep your first hello friendly and safe.": "请让第一句招呼友好且安全。", "You already sent your one hello to {0}. Full chat opens as soon as they reply.": "你已向 {0} 打过招呼。对方回复后即可完整聊天。", "You have reached your daily limit of 15 hellos today. Try again tomorrow!": "今天 15 次招呼已用完，明天再试！"}, "hi": {"Something went wrong": "कुछ गड़बड़ हो गई", "Your saved places, deals, and queued messages are safe on your phone.": "आपकी सेव की गई जगहें, डील और कतार में रखे संदेश आपके फ़ोन पर सुरक्षित हैं।", "Reload Kring": "Kring फिर से लोड करें", "Quiet in the Bangkok Feed right now": "बैंकॉक फ़ीड अभी शांत है", "Share a neighbourhood café photo or ask a question about Bangkok to start today’s feed.": "आज की फ़ीड शुरू करने के लिए किसी मोहल्ले के कैफ़े की फ़ोटो शेयर करें या बैंकॉक के बारे में सवाल पूछें।", "Post a photo": "फ़ोटो पोस्ट करें", "Ask BKK": "BKK से पूछें", "Ask BKK · Local Q&amp;A": "BKK से पूछें · लोकल सवाल-जवाब", "Answer": "जवाब दें", "Ask yours": "अपना सवाल पूछें", "★ Best of week": "★ हफ़्ते का बेस्ट", "Online now": "अभी ऑनलाइन", "Loading people in Bangkok…": "बैंकॉक के लोग लोड हो रहे हैं…", "Clear filters": "फ़िल्टर हटाएँ", "Partner venue perks coming soon": "पार्टनर जगहों के ऑफ़र जल्द आ रहे हैं", "Partner cafés and food spots appear here as soon as they join Kring.": "पार्टनर कैफ़े और खाने की जगहें Kring से जुड़ते ही यहाँ दिखेंगी।", "Kring member card": "Kring मेंबर कार्ड", "You are browsing as a guest": "आप मेहमान के रूप में देख रहे हैं", "Sign in to make your member card": "मेंबर कार्ड बनाने के लिए साइन इन करें", "Today in Bangkok": "आज बैंकॉक में", "Local’s pick for this weather": "इस मौसम के लिए लोकल पसंद", "Next ›": "अगला ›", "Kring! Say hi": "Kring! हाय कहें", "Say hi · Kring!": "हाय कहें · Kring!", "One-message rule:": "एक-संदेश नियम:", "Sign in to continue": "जारी रखने के लिए साइन इन करें", "Browsing is always open. Sign in once to send a hello, claim a venue deal, or post a photo.": "देखना हमेशा खुला है। हाय भेजने, डील लेने या फ़ोटो पोस्ट करने के लिए एक बार साइन इन करें।", "✈ Visiting Bangkok": "✈ बैंकॉक घूमने आए हैं", "🏠 I live here": "🏠 मैं यहीं रहता/रहती हूँ", "Continue with Apple": "Apple से जारी रखें", "G Continue with Google": "G Google से जारी रखें", "LINE Continue with LINE": "LINE LINE से जारी रखें", "We only notify you when someone replies to your hello or answers your question. Zero spam.": "हम सिर्फ़ तब बताते हैं जब कोई आपके हाय या सवाल का जवाब दे। कोई स्पैम नहीं।", "Turn on reply ring · Kring!": "रिप्लाई रिंग चालू करें · Kring!", "Share neighbourhood area only?": "सिर्फ़ इलाका शेयर करें?", "“I’m here now” shows only the neighbourhood name (like": "“मैं अभी यहाँ हूँ” सिर्फ़ इलाके का नाम दिखाता है (जैसे", ") — never your exact street or distance — and turns off automatically after 2 hours.": ") — कभी आपकी सड़क या दूरी नहीं — और 2 घंटे बाद अपने-आप बंद हो जाता है।", "Allow area-only for 2 hours": "2 घंटे के लिए सिर्फ़ इलाका दिखाएँ", "Share with Bangkok": "बैंकॉक के साथ शेयर करें", "Post a photo or story": "फ़ोटो या स्टोरी पोस्ट करें", "Share a café, street bite, or neighbourhood moment": "कैफ़े, स्ट्रीट फ़ूड या मोहल्ले का कोई पल शेयर करें", "Get real tips from locals on where to eat, walk, or explore": "लोकल लोगों से असली टिप्स पाएँ — कहाँ खाएँ, घूमें या एक्सप्लोर करें", "Feed Post": "फ़ीड पोस्ट", "Area Story (24h)": "इलाका स्टोरी (24 घंटे)", "+ Add area": "+ इलाका जोड़ें", "I’m here now (2h area only)": "मैं अभी यहाँ हूँ (2 घंटे, सिर्फ़ इलाका)", "Share now · Kring!": "अभी शेयर करें · Kring!", "Post question to Feed": "सवाल फ़ीड पर पोस्ट करें", "Share your local tip": "अपनी लोकल टिप शेयर करें", "Post answer": "जवाब पोस्ट करें", "Filter people": "लोगों को फ़िल्टर करें", "Speaks": "बोलते हैं", "Who": "कौन", "Availability": "उपलब्धता", "Report profile": "प्रोफ़ाइल रिपोर्ट करें", "Deal for two · Split at counter": "दो लोगों की डील · काउंटर पर बाँटें", "Plan": "प्लान", "Deal": "डील", "Photo": "फ़ोटो", "Voice": "आवाज़", "Show at counter · works offline": "काउंटर पर दिखाएँ · ऑफ़लाइन भी चलता है", "Valid for": "मान्य समय", "What “✓ verified” means": "“✓ verified” का मतलब", "A green": "हरा", "✓ verified": "✓ verified", "Public places · In groups · Chats translated. Pick public cafés, BTS skywalks or lively food spots, and use the green shield in any chat for 1-tap help.": "सार्वजनिक जगहें · ग्रुप में · चैट का अनुवाद। सार्वजनिक कैफ़े, BTS स्काईवॉक या भीड़ वाली खाने की जगहें चुनें, और मदद के लिए किसी भी चैट में हरी ढाल दबाएँ।", "Scan at a café to connect &amp; log your Bangkok passport stamp": "कैफ़े में स्कैन करें — जुड़ें और अपनी बैंकॉक पासपोर्ट स्टैम्प लें", "Remove": "हटाएँ", "Traveller Passport": "ट्रैवलर पासपोर्ट", "Thai Local Streak": "थाई लोकल स्ट्रीक", "Trip Collection": "ट्रिप कलेक्शन", "🎟 Venue deals claimed": "🎟 ली गई डील", "👋 New friends over coffee": "👋 कॉफ़ी पर बने नए दोस्त", "💬 Ask BKK questions": "💬 Ask BKK सवाल", "Daily helper reward": "रोज़ का मददगार इनाम", "Save profile": "प्रोफ़ाइल सेव करें", "Hello sent · usually replies within a few hours · we’ll ring you": "हाय भेज दिया · आमतौर पर कुछ घंटों में जवाब · हम आपको बताएँगे", "Ticket saved to Me · show code at counter": "टिकट 'मैं' में सेव · काउंटर पर कोड दिखाएँ", "Link copied": "लिंक कॉपी हो गया", "Link ready to share": "लिंक शेयर के लिए तैयार", "Area-only badge on · auto-turns off after 2 hours": "सिर्फ़-इलाका बैज चालू · 2 घंटे बाद अपने-आप बंद", "Add a photo first": "पहले फ़ोटो जोड़ें", "Write your question first": "पहले अपना सवाल लिखें", "Question queued · will post when back online": "सवाल कतार में · ऑनलाइन होते ही पोस्ट होगा", "Question posted · we’ll ring you when answered": "सवाल पोस्ट हो गया · जवाब आने पर हम बताएँगे", "Write a helpful tip first": "पहले एक काम की टिप लिखें", "Your PDPA data JSON has been downloaded": "आपका PDPA डेटा JSON डाउनलोड हो गया", "Data export prepared": "डेटा एक्सपोर्ट तैयार", "Signed out": "साइन आउट हो गया", "Profile updated": "प्रोफ़ाइल अपडेट हो गई", "Signed in with {0}": "{0} से साइन इन हो गया", "Queued hello to {0} · will send automatically when back online": "{0} को हाय कतार में · ऑनलाइन होते ही अपने-आप जाएगा", "No stories in {0} yet today — tap + to share the first one!": "आज {0} में अभी कोई स्टोरी नहीं — पहली शेयर करने के लिए + दबाएँ!", "We’ll ring you as soon as {0} replies": "{0} के जवाब देते ही हम बताएँगे", "Back online · sent {0} queued items": "फिर ऑनलाइन · कतार के {0} आइटम भेजे", "Write one friendly hello…": "एक दोस्ताना हाय लिखें…", "What is good here right now?": "यहाँ अभी क्या अच्छा है?", "Ask anything about Bangkok cafés, neighbourhoods, street food, or getting around…": "बैंकॉक के कैफ़े, इलाकों, स्ट्रीट फ़ूड या आने-जाने के बारे में कुछ भी पूछें…", "Name the exact soi, best time to go, or what to order…": "सही सोई, जाने का सबसे अच्छा समय या क्या ऑर्डर करें बताएँ…", "Write a message (Thai auto-translates)…": "संदेश लिखें (थाई अपने-आप अनुवाद)…", "Your name": "आपका नाम", "Languages (e.g. EN · HI)": "भाषाएँ (जैसे EN · HI)", "One-line interest hook": "एक लाइन में अपनी दिलचस्पी", "Claim · 2 taps": "लें · 2 टैप", "Example": "उदाहरण", "for 2 people": "2 लोगों के लिए", "Speaks {0}": "{0} बोलते हैं", "Thai locals": "BKK लोकल", "Travellers": "यात्री", "Anyone": "कोई भी", "Any language": "कोई भी भाषा", "Show {0} people": "{0} लोग दिखाएँ", "Change photo": "फ़ोटो बदलें", "＋ Add photo": "＋ फ़ोटो जोड़ें", "Replying to {0} post": "{0} की पोस्ट का जवाब", "Replying to {0} story": "{0} की स्टोरी का जवाब", "{0} of 15 daily hellos left today · no external links or phone numbers": "आज 15 में से {0} हाय बाकी · कोई बाहरी लिंक या फ़ोन नंबर नहीं", "Hi {0}! Around for an iced coffee or short walk today?": "हाय {0}! आज आइस्ड कॉफ़ी या छोटी सैर के लिए फ़्री हो?", "Hey {0}! Which spot in this area is your favourite right now?": "हे {0}! इस इलाके में अभी तुम्हारी पसंदीदा जगह कौन सी है?", "Hi {0}! Would you like to split a 2-for-1 coffee deal?": "हाय {0}! 2-फ़ॉर-1 कॉफ़ी डील साथ में लोगे?", "Hi {0}! Would love to say hi — are you around for coffee or a walk today?": "हाय {0}! बस हाय कहना था — आज कॉफ़ी या सैर के लिए फ़्री हो?", "Expires at midnight": "आधी रात को खत्म", "Want us to ring you when {0} replies?": "{0} के जवाब देने पर बताएँ?", "Pay ฿{0} ({1}) at counter": "काउंटर पर ฿{0} ({1}) दें", "Thai auto-translated": "थाई अपने-आप अनुवाद", "Traveller": "यात्री", "Thai local": "BKK लोकल", "Write a short friendly hello first.": "पहले एक छोटा दोस्ताना हाय लिखें।", "Links are blocked in a first hello. Keep your first message inside Kring.": "पहले हाय में लिंक मना है। पहला संदेश Kring के अंदर रखें।", "Phone numbers are blocked in a first hello for everyone’s safety.": "सबकी सुरक्षा के लिए पहले हाय में फ़ोन नंबर मना है।", "LINE IDs and external handles are blocked in the first message. Chat opens once they reply.": "पहले संदेश में LINE ID या बाहरी हैंडल मना है। जवाब मिलते ही चैट खुल जाएगी।", "Please keep your first hello friendly and safe.": "कृपया पहला हाय दोस्ताना और सुरक्षित रखें।", "You already sent your one hello to {0}. Full chat opens as soon as they reply.": "आप {0} को अपना एक हाय भेज चुके हैं। जवाब मिलते ही पूरी चैट खुलेगी।", "You have reached your daily limit of 15 hellos today. Try again tomorrow!": "आज की 15 हाय की सीमा पूरी हो गई। कल फिर कोशिश करें!"}, "ja": {"Something went wrong": "問題が発生しました", "Your saved places, deals, and queued messages are safe on your phone.": "保存した場所・特典・送信待ちメッセージは端末に安全に残っています。", "Reload Kring": "Kring を再読み込み", "Quiet in the Bangkok Feed right now": "バンコクのフィードは今静かです", "Share a neighbourhood café photo or ask a question about Bangkok to start today’s feed.": "近所のカフェの写真を共有するか、バンコクについて質問して今日のフィードを始めましょう。", "Post a photo": "写真を投稿", "Ask BKK": "BKKに聞く", "Ask BKK · Local Q&amp;A": "BKKに聞く · 地元Q&A", "Answer": "回答する", "Ask yours": "質問する", "★ Best of week": "★ 今週のベスト", "Online now": "オンライン", "Loading people in Bangkok…": "バンコクの人を読み込み中…", "Clear filters": "絞り込みを解除", "Partner venue perks coming soon": "提携店の特典はまもなく", "Partner cafés and food spots appear here as soon as they join Kring.": "提携カフェや飲食店は Kring に参加するとここに表示されます。", "Kring member card": "Kring 会員カード", "You are browsing as a guest": "ゲストとして閲覧中です", "Sign in to make your member card": "ログインして会員カードを作成", "Today in Bangkok": "今日のバンコク", "Local’s pick for this weather": "この天気に地元民のおすすめ", "Next ›": "次へ ›", "Kring! Say hi": "Kring! あいさつ", "Say hi · Kring!": "あいさつ · Kring!", "One-message rule:": "1メッセージルール：", "Sign in to continue": "続けるにはログイン", "Browsing is always open. Sign in once to send a hello, claim a venue deal, or post a photo.": "閲覧はいつでも自由。あいさつ・特典の受け取り・写真投稿には一度ログインしてください。", "✈ Visiting Bangkok": "✈ バンコク旅行中", "🏠 I live here": "🏠 ここに住んでいます", "Continue with Apple": "Apple で続ける", "G Continue with Google": "G Google で続ける", "LINE Continue with LINE": "LINE LINE で続ける", "We only notify you when someone replies to your hello or answers your question. Zero spam.": "通知はあいさつへの返信や質問への回答があった時だけ。スパムなし。", "Turn on reply ring · Kring!": "返信通知をオン · Kring!", "Share neighbourhood area only?": "エリア名だけ共有しますか？", "“I’m here now” shows only the neighbourhood name (like": "「今ここにいる」はエリア名だけを表示（例：", ") — never your exact street or distance — and turns off automatically after 2 hours.": "）。正確な通りや距離は表示されず、2時間後に自動でオフになります。", "Allow area-only for 2 hours": "2時間エリアのみ許可", "Share with Bangkok": "バンコクに共有", "Post a photo or story": "写真やストーリーを投稿", "Share a café, street bite, or neighbourhood moment": "カフェ、屋台、街のひとコマを共有", "Get real tips from locals on where to eat, walk, or explore": "どこで食べ、歩き、探検するか地元民から本当のヒントを", "Feed Post": "フィード投稿", "Area Story (24h)": "エリアストーリー (24時間)", "+ Add area": "+ エリアを追加", "I’m here now (2h area only)": "今ここにいる（エリアのみ 2時間）", "Share now · Kring!": "今すぐ共有 · Kring!", "Post question to Feed": "質問をフィードに投稿", "Share your local tip": "地元のヒントを共有", "Post answer": "回答を投稿", "Filter people": "人を絞り込む", "Speaks": "話す言語", "Who": "誰", "Availability": "空き状況", "Report profile": "プロフィールを通報", "Deal for two · Split at counter": "2人向け特典 · 会計は別々", "Plan": "予定", "Deal": "特典", "Photo": "写真", "Voice": "音声", "Show at counter · works offline": "カウンターで提示 · オフラインでも使えます", "Valid for": "有効期限", "What “✓ verified” means": "「✓ 認証済み」とは", "A green": "緑の", "✓ verified": "✓ 認証済み", "Public places · In groups · Chats translated. Pick public cafés, BTS skywalks or lively food spots, and use the green shield in any chat for 1-tap help.": "公共の場所 · グループで · チャットは翻訳。人の多いカフェ、BTS スカイウォーク、にぎやかな飲食店を選んで。チャットの緑の盾で1タップでヘルプ。", "Scan at a café to connect &amp; log your Bangkok passport stamp": "カフェでスキャンしてつながり、バンコク・パスポートのスタンプを記録", "Remove": "削除", "Traveller Passport": "トラベラー・パスポート", "Thai Local Streak": "タイ地元ストリーク", "Trip Collection": "旅のコレクション", "🎟 Venue deals claimed": "🎟 受け取った特典", "👋 New friends over coffee": "👋 コーヒーで知り合った新しい友だち", "💬 Ask BKK questions": "💬 BKKへの質問", "Daily helper reward": "毎日のお助け報酬", "Save profile": "プロフィールを保存", "Hello sent · usually replies within a few hours · we’ll ring you": "あいさつを送りました · 返信は通常数時間以内 · お知らせします", "Ticket saved to Me · show code at counter": "チケットをマイページに保存 · カウンターでコードを提示", "Link copied": "リンクをコピーしました", "Link ready to share": "共有リンクの準備ができました", "Area-only badge on · auto-turns off after 2 hours": "エリアのみバッジ オン · 2時間後に自動オフ", "Add a photo first": "先に写真を追加してください", "Write your question first": "先に質問を書いてください", "Question queued · will post when back online": "質問を保留中 · オンラインに戻ったら投稿します", "Question posted · we’ll ring you when answered": "質問を投稿しました · 回答があればお知らせします", "Write a helpful tip first": "先に役立つヒントを書いてください", "Your PDPA data JSON has been downloaded": "PDPA データ (JSON) をダウンロードしました", "Data export prepared": "データの書き出しを準備しました", "Signed out": "ログアウトしました", "Profile updated": "プロフィールを更新しました", "Signed in with {0}": "{0} でログインしました", "Queued hello to {0} · will send automatically when back online": "{0} へのあいさつを保留中 · オンラインで自動送信", "No stories in {0} yet today — tap + to share the first one!": "今日の {0} のストーリーはまだありません — + で最初の1件を！", "We’ll ring you as soon as {0} replies": "{0} さんが返信したらすぐお知らせします", "Back online · sent {0} queued items": "オンラインに復帰 · 保留中の {0} 件を送信", "Write one friendly hello…": "やさしいあいさつを1つ…", "What is good here right now?": "今ここで何がいい？", "Ask anything about Bangkok cafés, neighbourhoods, street food, or getting around…": "バンコクのカフェ、エリア、屋台、移動について何でも…", "Name the exact soi, best time to go, or what to order…": "ソイ名、おすすめの時間、注文すべきものを…", "Write a message (Thai auto-translates)…": "メッセージを入力（タイ語は自動翻訳）…", "Your name": "名前", "Languages (e.g. EN · HI)": "言語（例：JA · EN）", "One-line interest hook": "ひとことで興味を紹介", "Claim · 2 taps": "受け取る · 2タップ", "Example": "例", "for 2 people": "2名分", "Speaks {0}": "話す言語 {0}", "Thai locals": "バンコクの地元民", "Travellers": "旅行者", "Anyone": "誰でも", "Any language": "すべての言語", "Show {0} people": "{0}人を表示", "Change photo": "写真を変更", "＋ Add photo": "＋ 写真を追加", "Replying to {0} post": "{0}の投稿に返信", "Replying to {0} story": "{0}のストーリーに返信", "{0} of 15 daily hellos left today · no external links or phone numbers": "今日のあいさつ残り {0}/15 · 外部リンクや電話番号は不可", "Hi {0}! Around for an iced coffee or short walk today?": "こんにちは {0}！今日アイスコーヒーか少し散歩どう？", "Hey {0}! Which spot in this area is your favourite right now?": "やあ {0}！この辺で今いちばん好きな場所は？", "Hi {0}! Would you like to split a 2-for-1 coffee deal?": "こんにちは {0}！コーヒー2杯の特典、一緒に使わない？", "Hi {0}! Would love to say hi — are you around for coffee or a walk today?": "こんにちは {0}！あいさつしたくて — 今日コーヒーか散歩どう？", "Expires at midnight": "深夜0時に期限切れ", "Want us to ring you when {0} replies?": "{0}さんが返信したらお知らせしますか？", "Pay ฿{0} ({1}) at counter": "カウンターで ฿{0}（{1}）を支払い", "Thai auto-translated": "タイ語は自動翻訳", "Traveller": "旅行者", "Thai local": "バンコクの地元民", "Write a short friendly hello first.": "まず短いあいさつを書いてください。", "Links are blocked in a first hello. Keep your first message inside Kring.": "最初のあいさつにリンクは使えません。まずは Kring 内で。", "Phone numbers are blocked in a first hello for everyone’s safety.": "安全のため、最初のあいさつに電話番号は使えません。", "LINE IDs and external handles are blocked in the first message. Chat opens once they reply.": "最初のメッセージに LINE ID や外部アカウントは使えません。返信があればチャットが開きます。", "Please keep your first hello friendly and safe.": "最初のあいさつは親しみやすく安全に。", "You already sent your one hello to {0}. Full chat opens as soon as they reply.": "{0}さんへのあいさつは送信済みです。返信があればチャットが開きます。", "You have reached your daily limit of 15 hellos today. Try again tomorrow!": "今日のあいさつ上限15回に達しました。また明日！"}, "ko": {"Something went wrong": "문제가 발생했어요", "Your saved places, deals, and queued messages are safe on your phone.": "저장한 장소, 혜택, 대기 중인 메시지는 휴대폰에 안전하게 남아 있어요.", "Reload Kring": "Kring 다시 불러오기", "Quiet in the Bangkok Feed right now": "지금 방콕 피드는 조용해요", "Share a neighbourhood café photo or ask a question about Bangkok to start today’s feed.": "동네 카페 사진을 공유하거나 방콕에 대해 질문해서 오늘의 피드를 시작해 보세요.", "Post a photo": "사진 올리기", "Ask BKK": "BKK에 묻기", "Ask BKK · Local Q&amp;A": "BKK에 묻기 · 현지 Q&A", "Answer": "답하기", "Ask yours": "질문하기", "★ Best of week": "★ 이번 주 베스트", "Online now": "지금 온라인", "Loading people in Bangkok…": "방콕 사람들을 불러오는 중…", "Clear filters": "필터 지우기", "Partner venue perks coming soon": "파트너 매장 혜택 곧 공개", "Partner cafés and food spots appear here as soon as they join Kring.": "파트너 카페와 맛집은 Kring에 합류하는 즉시 여기에 표시돼요.", "Kring member card": "Kring 멤버 카드", "You are browsing as a guest": "게스트로 둘러보는 중이에요", "Sign in to make your member card": "로그인하고 멤버 카드 만들기", "Today in Bangkok": "오늘의 방콕", "Local’s pick for this weather": "이 날씨엔 현지인 추천", "Next ›": "다음 ›", "Kring! Say hi": "Kring! 인사하기", "Say hi · Kring!": "인사하기 · Kring!", "One-message rule:": "한 메시지 규칙:", "Sign in to continue": "계속하려면 로그인", "Browsing is always open. Sign in once to send a hello, claim a venue deal, or post a photo.": "둘러보기는 언제나 가능해요. 인사, 혜택 받기, 사진 올리기는 한 번만 로그인하면 돼요.", "✈ Visiting Bangkok": "✈ 방콕 여행 중", "🏠 I live here": "🏠 여기 살아요", "Continue with Apple": "Apple로 계속하기", "G Continue with Google": "G Google로 계속하기", "LINE Continue with LINE": "LINE LINE으로 계속하기", "We only notify you when someone replies to your hello or answers your question. Zero spam.": "인사에 답장하거나 질문에 답할 때만 알려드려요. 스팸 없음.", "Turn on reply ring · Kring!": "답장 알림 켜기 · Kring!", "Share neighbourhood area only?": "동네 이름만 공유할까요?", "“I’m here now” shows only the neighbourhood name (like": "‘지금 여기’는 동네 이름만 보여줘요 (예:", ") — never your exact street or distance — and turns off automatically after 2 hours.": ") 정확한 거리나 위치는 절대 안 보여주고, 2시간 뒤 자동으로 꺼져요.", "Allow area-only for 2 hours": "2시간 동안 동네만 허용", "Share with Bangkok": "방콕과 공유하기", "Post a photo or story": "사진 또는 스토리 올리기", "Share a café, street bite, or neighbourhood moment": "카페, 길거리 음식, 동네 순간을 공유해요", "Get real tips from locals on where to eat, walk, or explore": "어디서 먹고 걷고 둘러볼지 현지인의 진짜 팁을 받아요", "Feed Post": "피드 게시물", "Area Story (24h)": "동네 스토리 (24시간)", "+ Add area": "+ 동네 추가", "I’m here now (2h area only)": "지금 여기 (동네만, 2시간)", "Share now · Kring!": "지금 공유 · Kring!", "Post question to Feed": "질문을 피드에 올리기", "Share your local tip": "현지 팁 공유하기", "Post answer": "답변 올리기", "Filter people": "사람 필터", "Speaks": "사용 언어", "Who": "누구", "Availability": "가능 여부", "Report profile": "프로필 신고", "Deal for two · Split at counter": "2인 혜택 · 카운터에서 따로 결제", "Plan": "계획", "Deal": "혜택", "Photo": "사진", "Voice": "음성", "Show at counter · works offline": "카운터에서 보여주세요 · 오프라인에서도 돼요", "Valid for": "유효 시간", "What “✓ verified” means": "‘✓ 인증됨’이란?", "A green": "초록색", "✓ verified": "✓ 인증됨", "Public places · In groups · Chats translated. Pick public cafés, BTS skywalks or lively food spots, and use the green shield in any chat for 1-tap help.": "공공장소 · 여럿이 함께 · 채팅 번역. 공공 카페, BTS 스카이워크, 붐비는 식당을 고르고, 채팅의 초록 방패로 한 번에 도움을 요청하세요.", "Scan at a café to connect &amp; log your Bangkok passport stamp": "카페에서 스캔해서 연결하고 방콕 여권 도장을 남기세요", "Remove": "삭제", "Traveller Passport": "여행자 여권", "Thai Local Streak": "태국 현지 연속 기록", "Trip Collection": "여행 컬렉션", "🎟 Venue deals claimed": "🎟 받은 매장 혜택", "👋 New friends over coffee": "👋 커피로 사귄 새 친구", "💬 Ask BKK questions": "💬 태국인에게 묻기 질문", "Daily helper reward": "일일 도우미 보상", "Save profile": "프로필 저장", "Hello sent · usually replies within a few hours · we’ll ring you": "인사를 보냈어요 · 보통 몇 시간 안에 답장 · 알려드릴게요", "Ticket saved to Me · show code at counter": "티켓을 나에 저장 · 카운터에서 코드를 보여주세요", "Link copied": "링크를 복사했어요", "Link ready to share": "공유할 링크가 준비됐어요", "Area-only badge on · auto-turns off after 2 hours": "동네만 배지 켜짐 · 2시간 뒤 자동으로 꺼져요", "Add a photo first": "먼저 사진을 추가하세요", "Write your question first": "먼저 질문을 써 주세요", "Question queued · will post when back online": "질문 대기 중 · 다시 연결되면 올라가요", "Question posted · we’ll ring you when answered": "질문을 올렸어요 · 답이 오면 알려드릴게요", "Write a helpful tip first": "먼저 도움이 되는 팁을 써 주세요", "Your PDPA data JSON has been downloaded": "PDPA 데이터 JSON을 다운로드했어요", "Data export prepared": "데이터 내보내기 준비 완료", "Signed out": "로그아웃했어요", "Profile updated": "프로필을 업데이트했어요", "Signed in with {0}": "{0}(으)로 로그인했어요", "Queued hello to {0} · will send automatically when back online": "{0}님께 인사 대기 중 · 연결되면 자동 전송", "No stories in {0} yet today — tap + to share the first one!": "오늘 {0}에는 아직 스토리가 없어요 — +를 눌러 첫 번째로 공유하세요!", "We’ll ring you as soon as {0} replies": "{0}님이 답장하면 바로 알려드릴게요", "Back online · sent {0} queued items": "다시 연결됨 · 대기 중이던 {0}개를 보냈어요", "Write one friendly hello…": "친근한 인사 한 마디…", "What is good here right now?": "지금 여기 뭐가 좋아요?", "Ask anything about Bangkok cafés, neighbourhoods, street food, or getting around…": "방콕 카페, 동네, 길거리 음식, 이동 방법 무엇이든 물어보세요…", "Name the exact soi, best time to go, or what to order…": "정확한 골목, 가기 좋은 시간, 주문할 메뉴를…", "Write a message (Thai auto-translates)…": "메시지 입력 (태국어 자동 번역)…", "Your name": "이름", "Languages (e.g. EN · HI)": "언어 (예: KO · EN)", "One-line interest hook": "관심사 한 줄 소개", "Claim · 2 taps": "받기 · 2번 탭", "Example": "예시", "for 2 people": "2인용", "Speaks {0}": "사용 언어 {0}", "Thai locals": "방콕 현지인", "Travellers": "여행자", "Anyone": "누구나", "Any language": "모든 언어", "Show {0} people": "{0}명 보기", "Change photo": "사진 변경", "＋ Add photo": "＋ 사진 추가", "Replying to {0} post": "{0} 게시물에 답장", "Replying to {0} story": "{0} 스토리에 답장", "{0} of 15 daily hellos left today · no external links or phone numbers": "오늘 남은 인사 {0}/15 · 외부 링크·전화번호 금지", "Hi {0}! Around for an iced coffee or short walk today?": "안녕 {0}! 오늘 아이스 커피나 짧은 산책 어때요?", "Hey {0}! Which spot in this area is your favourite right now?": "안녕 {0}! 요즘 이 근처에서 제일 좋아하는 곳이 어디예요?", "Hi {0}! Would you like to split a 2-for-1 coffee deal?": "안녕 {0}! 1+1 커피 혜택 같이 쓸래요?", "Hi {0}! Would love to say hi — are you around for coffee or a walk today?": "안녕 {0}! 인사하고 싶어서요 — 오늘 커피나 산책 어때요?", "Expires at midnight": "자정에 만료", "Want us to ring you when {0} replies?": "{0}님이 답장하면 알려드릴까요?", "Pay ฿{0} ({1}) at counter": "카운터에서 ฿{0} ({1}) 결제", "Thai auto-translated": "태국어 자동 번역", "Traveller": "여행자", "Thai local": "방콕 현지인", "Write a short friendly hello first.": "먼저 짧고 친근한 인사를 써 주세요.", "Links are blocked in a first hello. Keep your first message inside Kring.": "첫 인사에는 링크를 넣을 수 없어요. 첫 메시지는 Kring 안에서 해 주세요.", "Phone numbers are blocked in a first hello for everyone’s safety.": "모두의 안전을 위해 첫 인사에는 전화번호를 넣을 수 없어요.", "LINE IDs and external handles are blocked in the first message. Chat opens once they reply.": "첫 메시지에는 LINE ID나 외부 계정을 넣을 수 없어요. 답장이 오면 채팅이 열려요.", "Please keep your first hello friendly and safe.": "첫 인사는 친근하고 안전하게 해 주세요.", "You already sent your one hello to {0}. Full chat opens as soon as they reply.": "{0}님께 이미 인사를 보냈어요. 답장이 오면 채팅이 열려요.", "You have reached your daily limit of 15 hellos today. Try again tomorrow!": "오늘 인사 15회를 모두 썼어요. 내일 다시 해 주세요!"}};

const QA_TX = {
  en: { deleteRow: 'Delete my account & data', deleteQ: 'Delete everything?', deleteBody: 'This erases your Kring profile, saves, claimed treats, blocks and reports from this phone. Sign-in is not live yet, so Kring keeps no account for you on its servers. After launch, this also deletes your server data within 30 days.', deleteYes: 'Yes, delete', cancel: 'Cancel', deletedToast: 'Deleted from this phone. No server account exists yet.', pdpaIntro: 'Under Thailand’s PDPA you can download a copy of your data or delete it at any time. Questions: ops@kringapp.com', download: 'Download my data (JSON)', pickFirst: 'Open a chat first, then report or block that person from there', blockedToast: 'Blocked · they won’t see you and you won’t see them', reportedToast: 'Report saved · thank you', report: 'Report this person or message', block: 'Block this person', sharePlan: 'Share my plan with a friend', touristPolice: 'Tourist police (English & more)', police: 'Thai police', ambulance: 'Ambulance', embassy: 'Call my embassy', embassyToast: 'Tourist Police 1155 can connect you with your embassy' },
  th: { deleteRow: 'ลบบัญชีและข้อมูลของฉัน', deleteQ: 'ลบทั้งหมดเลยไหม?', deleteBody: 'จะลบโปรไฟล์ รายการที่บันทึก ดีลที่รับ การบล็อก และการรายงาน ออกจากเครื่องนี้ ตอนนี้ยังไม่เปิดระบบล็อกอิน กริ๊ง! จึงไม่มีบัญชีของคุณบนเซิร์ฟเวอร์ หลังเปิดตัว การลบนี้จะลบข้อมูลบนเซิร์ฟเวอร์ภายใน 30 วันด้วย', deleteYes: 'ลบเลย', cancel: 'ยกเลิก', deletedToast: 'ลบออกจากเครื่องนี้แล้ว ยังไม่มีบัญชีบนเซิร์ฟเวอร์', pdpaIntro: 'ตาม พ.ร.บ. คุ้มครองข้อมูลส่วนบุคคล (PDPA) คุณดาวน์โหลดหรือลบข้อมูลของคุณได้ทุกเมื่อ สอบถาม: ops@kringapp.com', download: 'ดาวน์โหลดข้อมูลของฉัน (JSON)', pickFirst: 'เปิดแชตก่อน แล้วรายงานหรือบล็อกคนนั้นจากในแชต', blockedToast: 'บล็อกแล้ว · จะไม่เห็นกันอีก', reportedToast: 'บันทึกการรายงานแล้ว · ขอบคุณ', report: 'รายงานคนนี้หรือข้อความนี้', block: 'บล็อกคนนี้', sharePlan: 'แชร์แพลนให้เพื่อน', touristPolice: 'ตำรวจท่องเที่ยว (ภาษาอังกฤษและอื่น ๆ)', police: 'ตำรวจ', ambulance: 'รถพยาบาล', embassy: 'โทรหาสถานทูต', embassyToast: 'ตำรวจท่องเที่ยว 1155 ช่วยติดต่อสถานทูตให้ได้' },
  zh: { deleteRow: '删除我的账户和数据', deleteQ: '全部删除？', deleteBody: '这会从本机删除你的资料、收藏、已领取的优惠、屏蔽和举报记录。登录功能尚未上线，因此 Kring 服务器上没有你的账户。上线后，此操作也会在 30 天内删除服务器数据。', deleteYes: '确认删除', cancel: '取消', deletedToast: '已从本机删除。服务器上尚无账户。', pdpaIntro: '根据泰国 PDPA，你可随时下载或删除你的数据。咨询：ops@kringapp.com', download: '下载我的数据 (JSON)', pickFirst: '请先打开聊天，再在聊天中举报或屏蔽对方', blockedToast: '已屏蔽 · 你们将互相看不到', reportedToast: '举报已保存 · 谢谢', report: '举报此人或此消息', block: '屏蔽此人', sharePlan: '把我的计划分享给朋友', touristPolice: '旅游警察（英语等多语种）', police: '泰国警察', ambulance: '救护车', embassy: '联系我的大使馆', embassyToast: '旅游警察 1155 可帮你联系大使馆' },
  hi: { deleteRow: 'मेरा अकाउंट और डेटा हटाएँ', deleteQ: 'सब कुछ हटाएँ?', deleteBody: 'इससे इस फ़ोन से आपकी प्रोफ़ाइल, सेव, लिए गए ऑफ़र, ब्लॉक और रिपोर्ट मिट जाएँगे। साइन-इन अभी शुरू नहीं हुआ है, इसलिए Kring के सर्वर पर आपका कोई अकाउंट नहीं है। लॉन्च के बाद यह 30 दिनों में सर्वर डेटा भी हटा देगा।', deleteYes: 'हाँ, हटाएँ', cancel: 'रद्द करें', deletedToast: 'इस फ़ोन से हटा दिया। सर्वर पर अभी कोई अकाउंट नहीं है।', pdpaIntro: 'थाईलैंड के PDPA के तहत आप कभी भी अपना डेटा डाउनलोड या डिलीट कर सकते हैं। सवाल: ops@kringapp.com', download: 'मेरा डेटा डाउनलोड करें (JSON)', pickFirst: 'पहले चैट खोलें, फिर वहीं से रिपोर्ट या ब्लॉक करें', blockedToast: 'ब्लॉक किया · अब आप एक-दूसरे को नहीं देखेंगे', reportedToast: 'रिपोर्ट सेव हुई · धन्यवाद', report: 'इस व्यक्ति या संदेश की रिपोर्ट करें', block: 'इस व्यक्ति को ब्लॉक करें', sharePlan: 'अपना प्लान दोस्त से शेयर करें', touristPolice: 'टूरिस्ट पुलिस (अंग्रेज़ी और अन्य)', police: 'थाई पुलिस', ambulance: 'एम्बुलेंस', embassy: 'मेरे दूतावास को कॉल करें', embassyToast: 'टूरिस्ट पुलिस 1155 आपको दूतावास से जोड़ सकती है' },
  ja: { deleteRow: 'アカウントとデータを削除', deleteQ: 'すべて削除しますか？', deleteBody: 'この端末からプロフィール、保存、受け取った特典、ブロック、通報を消去します。ログインはまだ公開前のため、Kring のサーバーにあなたのアカウントはありません。公開後は、サーバー上のデータも 30 日以内に削除されます。', deleteYes: '削除する', cancel: 'キャンセル', deletedToast: 'この端末から削除しました。サーバーにアカウントはまだありません。', pdpaIntro: 'タイの PDPA に基づき、いつでもデータのダウンロードや削除ができます。お問い合わせ：ops@kringapp.com', download: 'データをダウンロード (JSON)', pickFirst: '先にチャットを開き、そこから通報またはブロックしてください', blockedToast: 'ブロックしました · お互いに表示されません', reportedToast: '通報を保存しました · ありがとうございます', report: 'この人・メッセージを通報', block: 'この人をブロック', sharePlan: '予定を友だちに共有', touristPolice: 'ツーリストポリス（英語ほか）', police: 'タイ警察', ambulance: '救急車', embassy: '大使館に電話', embassyToast: 'ツーリストポリス 1155 が大使館につないでくれます' },
  ko: { deleteRow: '내 계정 및 데이터 삭제', deleteQ: '모두 삭제할까요?', deleteBody: '이 기기에서 프로필, 저장 항목, 받은 혜택, 차단 및 신고 기록이 지워집니다. 아직 로그인이 열리지 않아 Kring 서버에는 계정이 없습니다. 출시 후에는 30일 이내에 서버 데이터도 삭제됩니다.', deleteYes: '삭제', cancel: '취소', deletedToast: '이 기기에서 삭제했어요. 서버에는 아직 계정이 없어요.', pdpaIntro: '태국 PDPA에 따라 언제든지 데이터를 다운로드하거나 삭제할 수 있어요. 문의: ops@kringapp.com', download: '내 데이터 다운로드 (JSON)', pickFirst: '먼저 채팅을 연 뒤 그 안에서 신고하거나 차단하세요', blockedToast: '차단했어요 · 서로 보이지 않아요', reportedToast: '신고가 저장됐어요 · 감사합니다', report: '이 사람 또는 메시지 신고', block: '이 사람 차단', sharePlan: '친구에게 내 계획 공유', touristPolice: '관광 경찰 (영어 등)', police: '태국 경찰', ambulance: '구급차', embassy: '대사관에 전화', embassyToast: '관광 경찰 1155가 대사관과 연결해 드려요' },
} as const;

export type V8Tab = 'feed' | 'people' | 'deals' | 'me';

/** Language codes: cards store ISO-like ZH / JA / KO; older demo cards say CN / JP / KR. One code for both (audit P2-1). */
const LANG_ALIAS: Record<string, string> = { CN: 'ZH', JP: 'JA', KR: 'KO' };
const langCode = (c: string) => LANG_ALIAS[(c || '').toUpperCase()] || (c || '').toUpperCase();
const LANG_CHIP: Record<string, string> = { ZH: '中文', JA: '日本語', KO: '한국어' };

type SheetId =
  | null
  | 'ticket'
  | 'standhow'
  | 'weather'
  | 'story'
  | 'hi'
  | 'signin'
  | 'choose'
  | 'post'
  | 'filter'
  | 'inbox'
  | 'review'
  | 'thread'
  | 'redeem'
  | 'safety'
  | 'verified'
  | 'settings'
  | 'mycode'
  | 'saved'
  | 'passport'
  | 'editprofile'
  | 'notifprompt'
  | 'locationprompt'
  | 'pdpa'
  | 'persondetail'
  | 'v5card'
  | 'reelNudge'
  | 'rewards'
  | 'claim'
  | 'claimed'
  | 'ranking'
  | 'result'
  | 'savedreels'
  | 'place'
  | 'reelshare'
  | 'reelmore'
  | 'blocked'
  | 'official'
  | 'help'
  | 'follow'
  | 'activity'
  | 'interests'
  | 'profile'
  | 'comments'
  | 'verify';
/** Back (24 Dec): a sheet opened from one of KEEPS, when it is in OVER, goes back there instead of closing to the tab. */
const SHEET_KEEPS: string[] = ['settings', 'thread', 'inbox', 'profile', 'activity', 'rewards', 'ranking', 'comments', 'follow', 'persondetail', 'savedreels', 'place', 'result'];
const SHEET_OVER: string[] = ['safety', 'help', 'profile', 'comments', 'follow', 'place', 'savedreels', 'ranking', 'rewards', 'result', 'official', 'persondetail', 'saved', 'passport', 'editprofile', 'reelmore', 'redeem', 'thread', 'hi'];

export interface V8UserAccount {
  id: string;
  name: string;
  provider: 'Apple' | 'Google' | 'LINE';
  role: 'traveller' | 'local';
  tripDay: number;
  tripTotalDays: number;
  langs: string;
  hook: string;
  avatar: string;
  verified?: boolean;
  currency: V8CurrencyInfo['code'];
  level: 'anchan' | 'tea' | 'pandan';
  postsCount: number;
  questionsAnsweredToday: number;
  streakDays: number;
  freeSkipsLeft: number;
}

/** Signed-out guest: no name, no photo, no trip, no level, never "verified". */
const GUEST_USER_PROFILE: V8UserAccount = {
  id: 'guest',
  name: '',
  provider: 'Google',
  role: 'traveller',
  tripDay: 0,
  tripTotalDays: 0,
  langs: '',
  hook: '',
  avatar: NEUTRAL_IMG,
  currency: 'INR',
  level: 'anchan',
  postsCount: 0,
  questionsAnsweredToday: 0,
  streakDays: 0,
  freeSkipsLeft: 2,
};

/** Shown when a guest taps Apple / Google / LINE in production mode (real sign-in is not wired yet). */
export const SIGNIN_NOT_READY_MSG = 'Sign-in opens in the test build';

function ringHaptic(): void {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate([25, 70, 25]);
    }
  } catch {
    // ignore
  }
}

/** 21 Nov: the Kring rings loading screen (index.html, outside #root) goes away once the first screen is really there. */
function bootDone(): void {
  try { (window as unknown as { __kr8BootDone?: () => void }).__kr8BootDone?.(); } catch { /* ignore */ }
}

class V8ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error?.message || 'Unexpected error' };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    bootDone();   // the error screen must never sit under the loading rings
    // 26 Nov: the crash screen used to leave no trace (Pich saw it, Sentry and kr8_client_events were empty).
    // Log the message + where it broke, so the team can fix the real cause. Never throws.
    try {
      // the server keeps 60 chars of code and 300 of detail
      const msg = String(error?.message || error || 'unknown').slice(0, 60);
      const stack = String(error?.stack || '').split('\n').slice(0, 3).join(' ').replace(/https?:\/\/[^/]+/g, '');
      const comp = String(info?.componentStack || '').replace(/\s+/g, ' ').trim();
      const where = `${location.search.slice(0, 40)} | ${stack.slice(0, 170)} | ${comp.slice(0, 80)}`.slice(0, 300);
      v5LogClient('ui_crash', msg, where);
    } catch { /* never block */ }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          style={{
            minHeight: '100dvh',
            background: '#15131F',
            color: '#FFF7EC',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 28,
            textAlign: 'center',
            fontFamily: "'Bricolage Grotesque', 'Anuphan', sans-serif",
          }}
        >
          <div style={{ fontSize: 22, fontWeight: 800, marginBottom: 8 }}>
            {tx8("Something went wrong")}</div>
          <div
            style={{
              fontSize: 13,
              color: 'rgba(255,247,236,0.7)',
              marginBottom: 18,
              maxWidth: 300,
              lineHeight: 1.5,
            }}
          >
            {tx8("Your saved places, deals, and queued messages are safe on your phone.")}</div>
          <button
            type="button"
            onClick={() => {
              this.setState({ hasError: false, message: '' });
              window.location.reload();
            }}
            style={{
              padding: '12px 24px',
              borderRadius: 999,
              border: 0,
              background: 'linear-gradient(135deg,#FF8A3D,#FF4FA3)',
              color: '#0B0A12',
              fontWeight: 800,
              fontSize: 14,
              cursor: 'pointer',
            }}
          >
            {tx8("Reload Kring")}</button>
        </div>
      );
    }
    return this.props.children;
  }
}

export const KringAppV8Inner: React.FC<{ initialTab?: V8Tab }> = ({ initialTab }) => {
  const isDemo = useMemo(() => isDemoOrDevEnvironment(), []);

  // Language & Settings
  const [lang, setLang] = useState<V8Lang>(() => {
    try {
      // ?lang=th (LINE OA / shared links) wins over the saved choice and becomes the saved choice
      const asked = new URLSearchParams(window.location.search).get('lang')?.toLowerCase() as V8Lang | undefined;
      if (asked && V8_STRINGS[asked]) {
        localStorage.setItem('kr8_lang', asked);
        return asked;
      }
      const saved = localStorage.getItem('kr8_lang') as V8Lang | null;
      if (saved && V8_STRINGS[saved]) return saved;
      const nav = (navigator.languages && navigator.languages[0]) || navigator.language || '';
      const code = nav.slice(0, 2).toLowerCase() as V8Lang;
      if (V8_STRINGS[code]) return code;
    } catch {
      // ignore
    }
    return 'en';
  });
  useEffect(() => installZoomGuard(), []);   // F: pinching a Reel never leaves the app zoomed in
  setAskLang(lang);   // 5 Dec: Ask BKK / captions follow the app language the moment it changes
  setTxLang(lang);   // 22 Dec: tx() words follow the app language too
  useEffect(() => installInputFont(), []);   // 5 Dec iPhone QA #2/#3/#6: every typing box ≥ 16 px on phones, so Safari never zooms in
  useEffect(() => installKeyboardFocus(), []);   // P: the keyboard never covers the box being typed in
  const busyRef = useRef(false);
  const [updateReady, setUpdateReady] = useState(false);
  useEffect(() => installVersionWatch(import.meta.env.BASE_URL || '/app/', () => busyRef.current, () => setUpdateReady(true), (c, d) => v5LogClient(c, d.slice(0, 60))), []);   // J1 + round 21b (5-min check, reload on a list screen)
  useEffect(() => {
    try {
      document.documentElement.lang = lang;   // A-17: screen readers read Thai as Thai
    } catch {
      // ignore
    }
  }, [lang]);
  const t = V8_STRINGS[lang] || V8_STRINGS.en;
  const qx = (k: keyof typeof QA_TX['en']) => (QA_TX[lang] || QA_TX.en)[k] || QA_TX.en[k];
  const [confirmDelete, setConfirmDelete] = useState(false);
  // Safety opened from inside a chat targets that chat; from Settings it targets nobody.
  const [safetyFromChat, setSafetyFromChat] = useState(false);
  // 16 Nov perf 2: Chinese, Hindi, Japanese and Korean strings are downloaded only when chosen (English shows for a moment)
  const [, setStringsTick] = useState(0);
  useEffect(() => { if (!v5LangReady(lang)) void loadV5Lang(lang).then(() => setStringsTick((n) => n + 1)); }, [lang]);
  const L = (en: string): string =>
    ((V5_L[lang] && V5_L[lang][en]) || (KX_L[lang] && KX_L[lang][en]) || (V9_L[lang] && V9_L[lang][en]) || (QA_L[lang] && QA_L[lang][en]) || (KC_L[lang] && KC_L[lang][en]) || (PEEK_L[lang] && PEEK_L[lang][en]) || (QA5_L[lang] && QA5_L[lang][en]) || en).replace(/&amp;/g, '&').replace(/กริ๊ง!/g, lang === 'th' || lang === 'en' ? 'กริ๊ง!' : 'Kring!');   // 22 Dec: zh / hi / ja / ko read the brand in Latin letters (Thai and English keep กริ๊ง! as locked on 6 Nov)
  const Lf = (en: string, a: string, b = ''): string => L(en).replace('{0}', a).replace('{1}', b);
  /** "TH · EN" → "ไทย · อังกฤษ" in the member's language (polish #11: no stray English codes in a Thai line) */
  const langWords = (codes: string) => codes.split(/\s*·\s*/).filter(Boolean).map((c) => L(LANG_NAME[c.toUpperCase()] || c)).join(' · ');
  /** Real partner deals (0023) carry their own words in baht; Thai screens show Thai with English under it. */
  const dealMain = (d: V8Deal): string => (lang === 'th' ? d.dealTh || d.dealEn : d.dealEn) || '';
  // audit P3-5: never the same treat twice (the owner typed Thai in the English box, or the same text in both)
  const dealSub = (d: V8Deal): string => (lang === 'th' && d.dealTh && d.dealEn && d.dealEn.trim() !== d.dealTh.trim() && !/[\u0E01-\u0E3A\u0E40-\u0E5B]/.test(d.dealEn) ? d.dealEn : '');
  const dealHours = (d: V8Deal): string => (lang === 'th' ? d.hoursTh || d.hoursEn : d.hoursEn) || '';
  const dealVenue = (d: V8Deal): string => (lang === 'th' && d.venueTh ? d.venueTh : d.venue);

  const [selectedArea, setSelectedArea] = useState<string>('All Bangkok');
  const [waitlistEmail, setWaitlistEmail] = useState<string>('');
  const [waitlistSubmitted, setWaitlistSubmitted] = useState<boolean>(false);
  const [personMenuOpen, setPersonMenuOpen] = useState(false);

  const [calmMode, setCalmMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem('kr8_calm') === '1';
    } catch {
      return false;
    }
  });

  const [morningNotif, setMorningNotif] = useState<boolean>(() => {
    try {
      const v = localStorage.getItem('kr8_morning_notif');
      return v === null ? true : v === '1';
    } catch {
      return true;
    }
  });

  // Auth: sign-in only at action (Say hi, Claim, Post, Ask)
  const [signedIn, setSignedIn] = useState<boolean>(() => {
    if (!isDemo) return false;
    try {
      return localStorage.getItem('kr8_signed_in') === '1';
    } catch {
      return false;
    }
  });
  const [user, setUser] = useState<V8UserAccount>(() => {
    // Production: always the guest profile until real sign-in exists (never a stored/fake identity).
    // Demo: the prototype profile is filled in by the lazy demo-data loader below.
    return GUEST_USER_PROFILE;
  });
  const dispCur: V8UserAccount['currency'] =
    user.id !== 'guest' && !isDemo
      ? user.currency
      : (({ hi: 'INR', zh: 'CNY', ja: 'JPY', ko: 'KRW' } as Record<string, V8UserAccount['currency']>)[lang] || 'USD');
  const [signInNotice, setSignInNotice] = useState<string>('');
  const pendingActionRef = useRef<(() => void) | null>(null);
  const draftDoneRef = useRef(false);   // N: the draft was already used on this page (email-code sign-in) or restored

  // Navigation & Sheets (all sheets closed by default)
  // 17 Nov: a refresh keeps the tab (deep links still win; see tabMemory.ts)
  const [tab, setTab] = useState<V8Tab>(() => initialTab || (typeof window !== 'undefined' ? restoredTab(window.location.search) : null) || 'feed');
  useEffect(() => { rememberTab(tab); }, [tab]);
  // 20 Nov (founder): the member's first tap anywhere turns Reel sound on for good (remembered; the mute button still works)
  useEffect(() => armFirstTapSound(), []);
  const [v5AuthReady, setV5AuthReady] = useState(false);
  const [sheet, setSheetRaw] = useState<SheetId>(null);
  const sheetRef = useRef<SheetId>(null);
  // join prompt (shared-Reel visitors): set further down, called by the sign-in gate on the first like / follow
  const jpShowRef = useRef<(why: string) => boolean>(() => false);
  const gateWhyRef = useRef<GateWhy>('tap');   // 8 Dec: which action the visitor reached for (set just before requireSignInForAction)
  const gateWhy = (w: GateWhy) => { gateWhyRef.current = w; };
  const gateNameRef = useRef('');   // whom the visitor wanted to say hi to / follow
  const [jpAct, setJpAct] = useState<{ why: GateWhy; name: string } | null>(null);   // the small join sheet, asked for by a tap
  const jpAtRef = useRef('');
  /** 23 Dec (guest entry): this visit has no invite code, so nothing asks for a sign-up by itself */
  const coldRef = useRef<boolean>(openedWithoutInvite());
  const tourFirstRef = useRef<(then: () => void) => boolean>(() => false);
  const gateAtRef = useRef(0);   // when the visitor gate last opened (it never opens twice in a row)
  // 17 Nov admin view (?admin=1, adminView.ts): an admin sign-in sees every tab, read-only. Sheets that would make a card,
  // post, say hi, claim or log something never open while it is on (one toast instead).
  const adminWantedRef = useRef<boolean>(adminViewWanted());
  const [adminView, setAdminViewState] = useState(false);
  const adminViewRef = useRef(false);
  const adminNoRef = useRef<() => void>(() => undefined);
  // 0093 face gate on the phone: a gated member (see FACE_GATE_AFTER_NO) is sent to the face check BEFORE the Reel composer
  // opens, so no video / thumbnail is ever uploaded for the server to refuse. The kr8_posts trigger stays the real guard.
  const faceGateRef = useRef(false);
  const verifyFirstRef = useRef<() => void>(() => undefined);
  /** true (and the member told why) when this account is in ghost mode and can't post */
  const ghostNoPostRef = useRef<() => boolean>(() => false);
  /** 20 Nov (variant A): no passed face check (and not a team / admin account) → People, Say hi and chat open the Quick face check */
  const unvRef = useRef(false);
  const [faceIntro, setFaceIntro] = useState<UnvWhy | null>(null);
  const [faceIntroStats, setFaceIntroStats] = useState<{ views: number; likes: number } | null>(null);
  const setSheet = useCallback((v: SheetId | ((cur: SheetId) => SheetId)) => {
    if (adminViewRef.current && typeof v !== 'function' && v && ADMIN_VIEW_NO_SHEETS.has(v)) { adminNoRef.current(); return; }
    if (v === 'post' && faceGateRef.current) { verifyFirstRef.current(); return; }
    // 25 Nov bugfix: a ghost (hidden admin) account is refused by the server (KR8_GHOST); say so BEFORE the camera opens,
    // not after the member filmed, captioned and tapped Post
    if (v === 'post' && ghostNoPostRef.current()) return;
    if ((v === 'hi' || v === 'inbox') && unvRef.current) { setFaceIntro(v === 'hi' ? 'hi' : 'chat'); return; }
    setSheetRaw((cur) => {
      const next = typeof v === 'function' ? v(cur) : v;
      return adminViewRef.current && next && ADMIN_VIEW_NO_SHEETS.has(next) ? cur : next;
    });
  }, []);
  // T-301 (T301-005): an open sheet used to push TWO history steps (this block and the A-11 block below), so one Back closed the
  // sheet but left a stale step behind (the next Back did nothing visible). Only the A-11 block keeps history now.
  useEffect(() => { sheetRef.current = sheet; }, [sheet]);
  // T-310 (17 Nov): the Reels behind the face check stop and unload while it is open; a ?open=verify link holds them from the
  // first paint and lets go when the check closes (or after 8 s if the check never opened, e.g. signed out)
  const verifySeenRef = useRef(false);
  /** 17 Nov: the face check opened straight after a new card was minted */
  const afterVerifyRef = useRef(false);
  /** 0111: which words the face check opens with: right after a new card ("Do it later"), from Me, or as the claim's required step */
  const [verifyMode, setVerifyMode] = useState<'signup' | 'me' | 'claim'>('me');
  /** 0111: the face check opened ON TOP of the claim screen (the claim stays underneath and goes on once verified) */
  const [claimVerify, setClaimVerify] = useState(false);
  /** 0111: the Me "Verify your face in 10 seconds" row was hidden (×) */
  const [verifyHideTick, setVerifyHideTick] = useState(0);
  /** 0092: two taps to delete face data (the page can't show confirm dialogs) */
  const [forgetArm, setForgetArm] = useState(false);
  // 0093: a new member tried to post / chat before the face check → open it (once the card exists).
  // 0111: the server now asks only at a prize claim (KR8_VERIFY_FIRST): the check opens on top of the claim screen.
  useEffect(() => {
    const on = (e: Event) => {
      if (sheetRef.current === 'claim') { setClaimVerify(true); return; }
      // 25 Nov open onboarding: the event says what the member reached for (post / ask / answer / task …), the prompt names it
      if (unvRef.current && sheetRef.current !== 'verify') { setFaceIntro(unvWhy((e as CustomEvent).detail)); return; }
      if (sheetRef.current !== 'verify') setTimeout(() => { setVerifyMode('me'); setSheet('verify'); }, 80);
    };
    window.addEventListener('kr8-verify-first', on);
    return () => window.removeEventListener('kr8-verify-first', on);
  }, []);
  useEffect(() => { if (sheet !== 'claim') setClaimVerify(false); }, [sheet]);
  useEffect(() => {
    if (sheet === 'verify') { verifySeenRef.current = true; holdReels(true); }
    else if (verifySeenRef.current) holdReels(false);
  }, [sheet]);
  useEffect(() => {
    if (!reelsHeld()) return undefined;
    const t = window.setTimeout(() => { if (sheetRef.current !== 'verify' && !verifySeenRef.current) holdReels(false); }, 8000);
    return () => clearTimeout(t);
  }, []);
  useEffect(() => {
    // keyboard users: Escape closes the open sheet (same path as the Back button)
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && sheetRef.current) setSheet(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  useEffect(() => { if (sheet !== 'pdpa') setConfirmDelete(false); }, [sheet]);

  // Offline & Queue state
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine !== false : true
  );
  const [offlineQueueCount, setOfflineQueueCount] = useState<number>(
    () => getOfflineQueue().length
  );

  // Toast & Inline ring burst
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [burstActive, setBurstActive] = useState<boolean>(false);
  const [, setMemberRingsState] = useState<RingsState>('spin');

  // Feed & Pull-to-refresh (production starts empty and fetches real Supabase rows; ?demo=1 loads prototype examples)
  const [feedItems, setFeedItems] = useState<V8FeedItem[]>(() =>
    []
  );
  const [feedSettled, setFeedSettled] = useState(false);
  useEffect(() => {   // once the feed is up, fetch the other screens quietly so opening them is instant
    if (!feedSettled) return;
    const id = window.setTimeout(prefetchParts, 2500);
    const id2 = window.setTimeout(warmOffline, 6000);   // 21 Dec speed fix 6: Today / Tools pictures + Thai font kept for offline
    return () => { window.clearTimeout(id); window.clearTimeout(id2); };
  }, [feedSettled]);
  const boot0Poster = typeof window === 'undefined' ? '' : String((window as unknown as { __kr8Poster0?: string }).__kr8Poster0 || '');
  const [stories, setStories] = useState<Record<string, V8StorySlide[]>>({});
  const [seenStoryAreas, setSeenStoryAreas] = useState<Record<string, boolean>>({});
  const [activeStoryArea, setActiveStoryArea] = useState<string>('Ari');
  const [activeStoryIndex, setActiveStoryIndex] = useState<number>(0);
  const [, setOrbVisible] = useState<boolean>(false);
  const [newPillVisible, setNewPillVisible] = useState<boolean>(false);
  // Number of genuinely new feed rows found on refresh; the "N new" pill only shows when > 0.
  const [newRowsCount, setNewRowsCount] = useState<number>(0);
  const feedScrollRef = useRef<HTMLDivElement | null>(null);
  const feedTopRef = useRef(false);   // set when the ranked feed replaces the visitor feed: open it at the first Reel

  // Weather
  const [weather, setWeather] = useState<V8Weather>(DEFAULT_WEATHER);
  const wxText = weatherText(weather, L, Lf, lang);   // T-301 (T301-007): Weather sheet in the member's language

  // People & Filters (production fetches ONLY real Supabase profiles — zero fake people in production)
  const [people, setPeople] = useState<V8Person[]>([]);
  const [peopleLoading, setPeopleLoading] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [filterLang, setFilterLang] = useState<string>('');
  const [filterWho, setFilterWho] = useState<string>('');
  const [filterOnline, setFilterOnline] = useState<boolean>(false);
  // revamp Phase 1 (ChatGPT direction): People chips Nearby / Language / Interests, all client-side on data we already have
  const [pplNear, setPplNear] = useState<boolean>(false);
  const [filterInt, setFilterInt] = useState<string>('');
  const [pplPanel, setPplPanel] = useState<'' | 'lang' | 'int'>('');
  const [pplSearchOpen, setPplSearchOpen] = useState<boolean>(false);
  // People tab Variant B (founder-approved 29 Nov): Show me switch (remembered per phone + member) and three more quick chips
  const [showMe, setShowMeState] = useState<'' | 'female' | 'male' | 'kathoey'>('');
  const [fMore, setFMore] = useState<boolean>(false);
  const [fNew, setFNew] = useState<boolean>(false);
  const [fClips, setFClips] = useState<boolean>(false);
  const [blockedIds, setBlockedIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem('kr8_blocked');
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });
  const [selectedPerson, setSelectedPerson] = useState<V8Person | null>(null);

  // Say Hi / One-Message Rule / Daily Limit 15
  const [hiTarget, setHiTarget] = useState<{
    name: string;
    img: string;
    context: string;
    id?: string;
    /** opened from a Reel: the first line asks about the spot (audit P2-9) */
    fromReel?: boolean;
    /** Retention 10: the Reel's pinned place (reader's language) for the playful openers */
    place?: string;
    /** 17 Dec: hello suggestions about the Go-together event (zone, bus) when opened from the group screen */
    openers?: string[];
  }>({
    name: '',
    img: NEUTRAL_IMG,
    context: '',
  });
  const [hiMessage, setHiMessage] = useState<string>('');
  const kitHelloRef = useRef<{ text: string; t: number } | null>(null);
  const grpOpenersRef = useRef<{ list: string[]; t: number } | null>(null);   // 17 Dec: event-aware hello chips from the group screen
  // 4 Dec: one-tap "Ask a local" on a deal: per-deal state (sending / sent / limit), kept for the Bangkok day
  const [askedDeals, setAskedDeals] = useState<Record<string, AskState>>(() => askSentLoad());
  const askedRef = useRef(askedDeals); askedRef.current = askedDeals;
  const [hiError, setHiError] = useState<string>('');
  const [sentHelloRecipients, setSentHelloRecipients] = useState<Record<string, boolean>>(
    () => {
      try {
        const raw = localStorage.getItem('kr8_sent_hellos');
        return raw ? JSON.parse(raw) : {};
      } catch {
        return {};
      }
    }
  );
  const [dailyHelloCount, setDailyHelloCount] = useState<number>(() => {
    try {
      const todayKey = new Date().toISOString().slice(0, 10);
      const raw = localStorage.getItem(`kr8_hellos_${todayKey}`);
      return raw ? Number(raw) || 0 : 0;
    } catch {
      return 0;
    }
  });
  const [askedNotifAfterFirstHello, setAskedNotifAfterFirstHello] = useState<boolean>(() => {
    try {
      return localStorage.getItem('kr8_notif_prompted') === '1';
    } catch {
      return false;
    }
  });
  const [lastHelloTargetName, setLastHelloTargetName] = useState<string>('');

  // Saved items
  const feedItemsRef = useRef<V8FeedItem[]>([]);
  feedItemsRef.current = feedItems;
  // m338 (10 Dec, "Photo with music"): which feed photos carry a song (one small read per new batch of photos; fails soft)
  const [pmMap, setPmMap] = useState<Record<string, PmChoice>>({});
  const pmAsked = useRef<Set<string>>(new Set());
  useEffect(() => {
    const ids = feedItems.filter((f) => f.id && !f.video && (f as V5FeedItem).v5Kind === 'photo' && !pmAsked.current.has(f.id)).map((f) => f.id as string);
    if (!ids.length) return;
    ids.forEach((x) => pmAsked.current.add(x));
    void postMusic(ids).then((m) => { if (Object.keys(m).length) setPmMap((o) => ({ ...o, ...m })); });
  }, [feedItems]);
  const pmLib = usePmLibrary(Object.keys(pmMap).length > 0).lib;
  const [savedIds, setSavedIds] = useState<Record<string, boolean>>(() => {
    try {
      const raw = localStorage.getItem('kr8_saved');
      return raw ? JSON.parse(raw) : isDemo ? { 'post-nam-yaowarat': true } : {};
    } catch {
      return isDemo ? { 'post-nam-yaowarat': true } : {};
    }
  });

  // Deals & Claimed Vouchers (production fetches ONLY real partner deals — zero fake deals in production)
  const [deals, setDeals] = useState<V8Deal[]>([]);
  const [dealCat, setDealCat] = useState<'all' | 'coffee' | 'food' | 'fun'>('all');
  const [claimedDeals, setClaimedDeals] = useState<Record<string, { claimedAt: number; used: boolean }>>(
    () => {
      try {
        const raw = localStorage.getItem('kr8_claimed_deals');
        return raw ? JSON.parse(raw) : {};
      } catch {
        return {};
      }
    }
  );
  const [activeRedeemDealId, setActiveRedeemDealId] = useState<string>('');
  const [redeemSecondsLeft, setRedeemSecondsLeft] = useState<number>(600);

  // Chat / Inbox / Requests
  const [requests, setRequests] = useState<V8HelloRequest[]>([]);
  const [reviewIdx, setReviewIdx] = useState<number>(0);
  const [threads, setThreads] = useState<V8ChatThread[]>([]);
  const [activeThreadId, setActiveThreadId] = useState<string>('');
  const [chatInput, setChatInput] = useState<string>('');
  /** m337: a photo picked for the Kring Team help chat (preview before sending) and the full-size viewer */
  const [helpShot, setHelpShot] = useState<{ blob: Blob; url: string } | null>(null);
  const [shotView, setShotView] = useState<string | null>(null);
  const shotInput = useRef<HTMLInputElement>(null);
  const [plusMenuOpen, setPlusMenuOpen] = useState<boolean>(false);

  // Posting / Ask BKK / Answer state
  // Composer always opens empty: the member picks their own photo ("Add photo").
  const [postPhotoUrl, setPostPhotoUrl] = useState<string>('');
  // Reels (0024): picked file, problems, upload stage + progress, and what already landed (for Retry)
  const [reelInfo, setReelInfo] = useState<ReelInfo | null>(null);
  const [reelTrim, setReelTrim] = useState<ReelInfo | null>(null);   // 16 Nov: a clip over 60 s waiting on the trim step
  const [reelProblem, setReelProblem] = useState<string>('');
  const [reelStage, setReelStage] = useState<'idle' | 'preparing' | 'uploading' | 'saving' | 'failed'>('idle');
  busyRef.current = ['preparing', 'uploading', 'saving'].includes(reelStage) || sheet !== null;   // J1: never reload mid-upload / claim / chat
  const [reelProgress, setReelProgress] = useState(0);
  const reelWorkRef = useRef<{ ready?: ReelReady; up?: UploadedReel & { done: string[] } }>({});
  const [postKind, setPostKind] = useState<'post' | 'story'>('post');
  const [postCaption, setPostCaption] = useState<string>('');
  const [postArea, setPostArea] = useState<string | null>(null);
  const [postHereNow, setPostHereNow] = useState<boolean>(false);
  const [locationGranted, setLocationGranted] = useState<boolean>(() => {
    try {
      return localStorage.getItem('kr8_loc_granted') === '1';
    } catch {
      return false;
    }
  });

  // Sign-in form options
  const [signInTripMode, setSignInTripMode] = useState<'trip' | 'local'>('trip');

  // Edit profile form
  const [editName, setEditName] = useState<string>(user.name);
  const [editLangs, setEditLangs] = useState<string>(user.langs);
  const [editHook, setEditHook] = useState<string>(user.hook);
  // ── V5 live mode (VITE_AUTH_LIVE=1): real Supabase account + member card. Demo builds keep their examples.
  const live = V5_AUTH_LIVE && !isDemo;
  // 21 Nov: the rings loading screen stays exactly as long as the feed is on its way (index.html keeps it ≥ ~0.9 s on a cold start only)
  const bootWaiting = live && tab === 'feed' && !feedSettled && feedItems.length === 0;
  useEffect(() => { if (!bootWaiting) bootDone(); }, [bootWaiting]);
  // Ask BKK (16 Nov, founder-approved Screen 2): Feed top switch. Reels stays the default.
  // 0185: /q/<short> "Join Kring to answer" → /app/?ask=<question id> opens that Ask BKK thread
  const askLink = (() => { try { const v = new URLSearchParams(location.search).get('ask'); return v && /^[0-9a-f-]{36}$/.test(v) ? v : null; } catch { return null; } })();
  const [feedMode, setFeedMode] = useState<FeedMode>(() => (typeof location !== 'undefined' && (/[?&]feed=ask\b/.test(location.search) || /[?&]go=(ask|vote)\b/.test(location.search) || !!askLink) ? 'ask'
    : typeof location !== 'undefined' && /[?&]feed=soi\b/.test(location.search) && rv7On() ? 'soi' : 'reels'));   // 30 Nov: /rules → Ask opens on Ask, no Reels flash
  // revamp 7 Dec: the kr8_rings_config 'revamp_7dec' switch (Soi tab, new board, Daily set, skin); a visitor coming back from the Soi sign-in
  // lands on Soi again (kr8_soi_return), never on "Make your card"
  const rv7 = useRv7();
  useD2();   // 13 Dec: daily rules v2 switch (kr8_rings_rules.daily_rules_v2) — every weekly prize line switches to the daily race wording
  const [soiOpen, setSoiOpen] = useState<{ s: 'luck' | 'thread' | 'qs' | null; n: number }>({ s: null, n: 0 });
  useEffect(() => { if (!rv7 && feedMode === 'soi') setFeedMode('reels'); }, [rv7, feedMode]);
  useEffect(() => {
    const f = (e: Event) => {
      const d = (e as CustomEvent).detail as string;
      setTab('feed'); setFeedMode('soi');
      setSoiOpen((o) => ({ s: d === 'post' ? 'thread' : (d as 'luck' | 'thread' | 'qs'), n: o.n + 1 }));
    };
    window.addEventListener('kr8:soi', f);
    return () => window.removeEventListener('kr8:soi', f);
  }, []);   // eslint-disable-line react-hooks/exhaustive-deps
  // round 4: Today's quests → the action itself
  const questRef = useRef<(k: string) => void>(() => undefined);
  questRef.current = (k: string) => {
    if (k === 'reel') { setTab('me'); kxPostAt(); }
    else if (k === 'photo') { setTab('me'); openPhotoSheet(); }
    else if (k === 'ask') { setTab('feed'); pickFeedMode('ask'); }
    else if (k === 'invite') window.dispatchEvent(new Event('kr8:conninvite'));
  };
  useEffect(() => { const f = (e: Event) => questRef.current(String((e as CustomEvent).detail)); window.addEventListener('kr8:quest', f); return () => window.removeEventListener('kr8:quest', f); }, []);
  // round 8: screens without a toast prop (Me / Ranking alerts card) show the app's toast
  const toastRef8 = useRef<(m: string) => void>(() => undefined);   // set right after showToast is defined
  useEffect(() => { const f = (e: Event) => toastRef8.current(String((e as CustomEvent).detail || '')); window.addEventListener('kr8:toast', f); return () => window.removeEventListener('kr8:toast', f); }, []);
  // round 7: Me "people outside Kring hearted your Reels" → Share my latest Reel (same as the board's share sheet)
  const meReelShareRef = useRef<() => void>(() => undefined);
  meReelShareRef.current = () => {
    if (!v5Uid) return;
    void kxMemberReels(v5Uid).then((m) => { const id = (m?.reels || []).find((r) => r.status === 'approved')?.id; if (id) void kxShareReelId(id); else showToast(rv7Tx(lang)('shNone')); }).catch(() => showToast(rv7Tx(lang)('shNone')));
  };
  useEffect(() => { const f = () => meReelShareRef.current(); window.addEventListener('kr8:sharereel', f); return () => window.removeEventListener('kr8:sharereel', f); }, []);
  // round 9: reach quests → share my own Kring link (one tap, my ref)
  const linkShareRef9 = useRef<() => void>(() => undefined);
  linkShareRef9.current = () => { void shareNow(withRef(kxInviteLink(null), getMyRef()), rv7Tx(lang)('rcShareT')); };
  // 8 Dec one-build: every Share entry (board bar, Daily sheet, twin row, vote result) opens the SAME invite panel; its one button shares
  const [joinStripOk, setJoinStripOk] = useState(false);
  useEffect(() => { const t = window.setTimeout(() => setJoinStripOk(true), 1800); return () => window.clearTimeout(t); }, []);
  const hasInvitePanelRef = useRef(false);
  useEffect(() => { const f = () => { if (hasInvitePanelRef.current) window.dispatchEvent(new Event('kr8:conninvite')); else linkShareRef9.current(); }; window.addEventListener('kr8:sharelink', f); return () => window.removeEventListener('kr8:sharelink', f); }, []);
  useEffect(() => { const f = () => setSheet('help'); window.addEventListener('kr8:help', f); return () => window.removeEventListener('kr8:help', f); }, []);
  // 8 Dec one-build: after a vote anywhere the member lands on the twin row (Ask BKK) with it open, scrolled into view
  useEffect(() => {
    const f = (e: Event) => {
      const inl = !!(e as CustomEvent)?.detail?.inline;
      setSheet(null); setTab('feed'); setFeedMode('ask');
      let n = 0;
      const tryScroll = () => {
        const el = document.getElementById('voteTwins') || document.getElementById('twinPromise');
        if (el) { if (!inl) { try { el.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch { el.scrollIntoView(); } } el.classList.add('tw-flash'); window.setTimeout(() => el.classList.remove('tw-flash'), 2200); let moved = false; const mv = () => { moved = true; }; try { window.addEventListener('touchstart', mv, { once: true, passive: true }); window.addEventListener('wheel', mv, { once: true, passive: true }); } catch { /* */ } window.setTimeout(() => { try { window.removeEventListener('touchstart', mv); window.removeEventListener('wheel', mv); } catch { /* */ } if (moved) return; /* the member already scrolled: never yank the page */ try { let sc: HTMLElement | null = el.parentElement; while (sc && !(sc.scrollHeight > sc.clientHeight + 4 && /(auto|scroll)/.test(getComputedStyle(sc).overflowY))) sc = sc.parentElement; if (sc) sc.scrollTo({ top: sc.scrollTop + el.getBoundingClientRect().top - sc.getBoundingClientRect().top - 150 - (parseFloat(getComputedStyle(el).scrollMarginTop) > 150 ? parseFloat(getComputedStyle(el).scrollMarginTop) - 150 : 0), behavior: 'smooth' }); } catch { /* */ } }, inl ? 60 : 2700); return; }   // second pass: the vote card above shrinks after the first scroll

        if (++n < 14) window.setTimeout(tryScroll, 350);
      };
      // 25 Dec: a vote on the big card first plays out there (my side grows, the card folds at 2 s), then the page moves on to the hidden people
      window.setTimeout(tryScroll, inl ? 2650 : 500);
    };
    window.addEventListener('kr8:voted', f);
    return () => window.removeEventListener('kr8:voted', f);
  }, []);
  // round 9: "I won ฿X on Kring" 9:16 story (prize page) with my link; rank line for a weekly prize
  const winShareRef9 = useRef<(d: { thb: number; rank: number | null }) => void>(() => undefined);
  winShareRef9.current = (d) => {
    const t9 = rv7Tx(lang); const link = withRef(kxInviteLink(null), getMyRef());
    void winStory({ amount: `฿${Math.round(d.thb).toLocaleString('en-US')}`, title: t9('wnWon', Math.round(d.thb).toLocaleString('en-US')), sub: d.rank ? t9('wnRank', d.rank) : '', brand: 'Kring', link })
      .then((blob) => shareCard(blob, { name: 'kring-win.png', caption: t9('wnWon', Math.round(d.thb).toLocaleString('en-US')), link,
        copy: async (x) => { try { await navigator.clipboard.writeText(x); return true; } catch { return false; } }, toast: showToast, copied: t9('linkCopied') }));
  };
  useEffect(() => { const f = (e: Event) => { const d = (e as CustomEvent).detail; if (d && typeof d.thb === 'number') winShareRef9.current(d); }; window.addEventListener('kr8:sharewin', f); return () => window.removeEventListener('kr8:sharewin', f); }, []);
  // revamp 7 Dec: the old How it works / How to win sheets (old Ring numbers) open the new board's How to win section instead
  const rv7HowRef = useRef<() => void>(() => undefined);
  rv7HowRef.current = () => { railSet('board', v5Card ? v5Uid || null : null, 'how'); d2HowNext(); setSheet('ranking'); };   // 13 Dec: under daily rules v2 the new How to win sheet opens
  useEffect(() => { const f = () => rv7HowRef.current(); window.addEventListener(RV7_HOW, f); return () => window.removeEventListener(RV7_HOW, f); }, []);
  useEffect(() => {
    try { if (rv7 && localStorage.getItem('kr8_soi_return')) { localStorage.removeItem('kr8_soi_return'); setFeedMode('soi'); setSoiOpen((o) => ({ s: 'qs', n: o.n + 1 })); } } catch { /* private */ }
  }, [rv7]);
  // 0171 daily tasks: the Ask BKK question to open from the task sheet, and the sheet opened from Me
  const [askOpenThread, setAskOpenThread] = useState<string | null>(askLink);
  const [askAnswerFor, setAskAnswerFor] = useState<string | null>(() => { try { return askLink && /[?&]draft=1\b/.test(location.search) ? askLink : null; } catch { return null; } });   // r13: How to win → today's question opens with the answer box
  const [meTasks, setMeTasks] = useState(false);
  useEffect(() => { if (feedMode === 'reels') setAskOpenThread(null); }, [feedMode]);
  const askMeRef = useRef<AskPerson | null>(null);
  const [askSeen, setAskSeen] = useState<boolean>(() => { try { return localStorage.getItem('kr8_ask_seen') === '1'; } catch { return true; } });
  const pickFeedMode = (m: FeedMode) => {
    setFeedMode(m);
    if (m === 'ask' && !askSeen) { setAskSeen(true); try { localStorage.setItem('kr8_ask_seen', '1'); } catch { /* private mode */ } }
  };
  const askApi = useMemo(() => createAskApi({ live, demo: isDemo, me: () => askMeRef.current,
    // 0093: no Ask / answer photo upload for a face-gated member; the Ask screen shows the verify text, this opens the check
    gate: (why) => { if (!faceGateRef.current) return false; try { window.dispatchEvent(new CustomEvent('kr8-verify-first', { detail: why || 'answer' })); } catch { /* ignore */ } return true; },
    base: ((import.meta as unknown as { env?: Record<string, string | undefined> }).env?.BASE_URL) || '/' }), [live, isDemo]);
  const [v5Uid, setV5Uid] = useState<string>('');
  // founder preview (?rv=preview + admin): the admin check needs the session, so read again once signed in
  useEffect(() => { if (v5Uid && rvPreviewWanted() && !rv7On()) void reloadRv7(); }, [v5Uid]);   // eslint-disable-line react-hooks/exhaustive-deps
  const inboxUidRef = useRef('');
  inboxUidRef.current = v5Uid;
  hasInvitePanelRef.current = !!(live && v5Uid);
  // 5 Dec (iPhone QA #4 / Android QA #2, #3): a sign-in is stored on this phone → Me waits (grey shapes) for the session instead of
  // showing the visitor card; with no signal the member stays signed in (offline line) and Kring reconnects by itself
  const [hadStoredSession] = useState<boolean>(() => { try { return !!localStorage.getItem(v5AuthKey()); } catch { return false; } });
  const [meOffline, setMeOffline] = useState(false);
  const [deepPersonId, setDeepPersonId] = useState<string>('');
  const [v5Card, setV5Card] = useState<V5Card | null>(null);
  // ── six-step profile builder (25 Nov): which steps are done (kr8_member_coach), the flow itself, and the re-prompt ──
  const [coachDone, setCoachDone] = useState<string[] | null>(null);
  const [buildOpen, setBuildOpen] = useState(false);
  /** 25 Nov: the Me question bubble opens the builder straight on its question step */
  const [buildStart, setBuildStart] = useState<BuildStep | null>(null);
  const [pplAsk, setPplAsk] = useState<boolean>(false);
  const buildAskedRef = useRef(false);   // at most one re-prompt per app session
  /** open join: the builder was opened right after a new card, so closing it lands in the Feed (not People, which waits for the face check) */
  const joinBuildRef = useRef(false);
  askMeRef.current = !signedIn ? null
    : live ? (v5Uid && v5Card ? { id: v5Uid, name: v5Card.first_name, photo: v5Card.photo || initialAvatar(v5Card.first_name), local: v5Card.who === 'local' } : null)
    : { id: user.id || 'me', name: user.name, photo: user.avatar || initialAvatar(user.name), local: user.role === 'local' };
  const [v5SignInNotice, setV5SignInNotice] = useState<string>('');
  const [postEventId, setPostEventId] = useState<string>('');
  const v5BusyRef = useRef<Record<string, boolean>>({});
  const v5Msg = (e: unknown, name = ''): string => {
    const [k, a] = v5ErrText(typeof e === 'string' ? e : v5ErrCode(e), name);
    return a !== undefined ? L(k).replace('{0}', a) : L(k);
  };
  /** Runs one live action at a time per key, so double taps never send twice. */
  const v5Once = async (key: string, fn: () => Promise<void>) => {
    if (v5BusyRef.current[key]) return;
    v5BusyRef.current[key] = true;
    try {
      await fn();
    } finally {
      v5BusyRef.current[key] = false;
    }
  };
  const v5LastUid = useRef<string>('');
  const activeThreadIdRef = useRef<string>('');
  /** onboarding v2 C: the newest card name, for "Hi Jaaaa! Ploy is here 👋" right after the card is saved */
  const myNameRef = useRef('');
  /** the server answered: signed in, but no card yet. Every "join" then reads "finish your card". */
  const [noCard, setNoCard] = useState(false);
  const v5ApplyMe = (me: V5Me) => {
    setNoCard(!me.card);
    setV5Card(me.card);
    myNameRef.current = me.card?.first_name || '';
    setDailyHelloCount(me.hellos_today || 0);
    if (me.card) {
      const c = me.card;
      setSignedIn(true);
      setUser((prev) => ({
        ...prev,
        id: v5LastUid.current || prev.id,
        name: c.first_name,
        langs: (c.langs || []).join(' · '),
        hook: c.bio || '',
        avatar: c.photo || NEUTRAL_IMG,
        role: c.who,
        verified: c.verified === true,
        provider: 'Google',
        postsCount: me.posts || 0,
      }));
    } else {
      setSignedIn(false);
    }
  };
  // ?join=1 (website join buttons, LIFF join link): read once, then removed from the address bar so a reload does not repeat it
  const v5JoinRef = useRef<boolean>((() => {
    try {
      const u = new URL(window.location.href);
      const st = u.searchParams.get('liff.state') || '';
      const on = u.searchParams.get('join') === '1' || /[?&]join=1\b/.test(decodeURIComponent(st));
      // kept for this tab so it survives the LINE login / LIFF round trip, which can drop the query
      if (on) sessionStorage.setItem('kr8_join', '1');
      if (u.searchParams.get('join') === '1' && !st) { u.searchParams.delete('join'); history.replaceState(history.state, '', u.pathname + u.search + u.hash); }
      return on || sessionStorage.getItem('kr8_join') === '1';
    } catch { return false; }
  })());
  const v5JoinAsked = useRef<boolean>(v5JoinRef.current);
  // ?install=1 (website Install button): the install sheet comes first; sign-in / "Make your card" wait until it is closed (16 Nov)
  const installAskRef = useRef<boolean>(takeInstallAsk());
  const [installAsking, setInstallAsking] = useState<boolean>(installAskRef.current);
  const [pushOptOpen, setPushOptOpen] = useState(false);   // r14: the notification opt-in sheet is up
  const cardAfterInstallRef = useRef(false);
  const installAskDone = () => {
    if (!installAskRef.current) return;
    installAskRef.current = false;
    setInstallAsking(false);
    if (cardAfterInstallRef.current) { cardAfterInstallRef.current = false; if (!sheetRef.current) setSheet('v5card'); }
  };
  const v5ApplySession = async (uid: string | null) => {
    if (!uid) {
      if (adminViewRef.current) { adminViewRef.current = false; setAdminViewActive(false); setAdminViewState(false); adminWantedRef.current = true; }
      setV5Uid('');
      setNoCard(false);
      setV5Card(null);
      setSignedIn(false);
      setUser(GUEST_USER_PROFILE);
      setThreads([]);
      setRequests([]);
      return;
    }
    setV5Uid(uid);
    try {
      const me = await v5Me();
      v5ApplyMe(me);
      // 17 Nov admin view: ?admin=1 on this phone + the server says admin → every tab, read-only, never "Make your card"
      if (adminWantedRef.current) {
        if (await v5AdminViewOk()) {
          setAdminView(true);
          setSignedIn(true);
          if (!me.card) setUser((prev) => ({ ...prev, id: uid, name: 'Admin' }));
          if (sheetRef.current === 'signin' || sheetRef.current === 'v5card') setSheetRaw(null);
          return;
        }
        adminWantedRef.current = false;   // not an admin: nothing extra, the app goes on exactly as before
        setAdminView(false);
      }
      if (me.card) void v5SyncAttribution();   // signed in on a phone that opened a ?ref= / ?src= link
      if (!me.card) {
        // revamp 7 Dec: signed in from the Soi "Ask without joining" sheet = a visitor (no card, no face check): stay on Soi
        let visitorIntent = false;
        try { const v = Number(localStorage.getItem('kr8_visitor_intent') || 0); visitorIntent = rv7On() && v > 0 && Date.now() - v < 30 * 864e5; } catch { /* private */ }
        if (visitorIntent) { if (sheetRef.current === 'signin' || sheetRef.current === 'v5card') setSheetRaw(null); }
        else if (installAskRef.current) cardAfterInstallRef.current = true;   // after the install step, never before it
        else setSheet('v5card');
      } else if (v5JoinRef.current) {
        // 13 Nov: a website "Join the community" tap from someone already in: their card on Me, plus the first-Reel nudge if they have no Reel yet
        v5JoinRef.current = false;
        try { sessionStorage.removeItem('kr8_join'); } catch { /* ignore */ }
        setTab('me');
        if (sheetRef.current === 'signin') setSheet(null);
        if (!(me.posts > 0) && !installAskRef.current) setTimeout(() => setSheet('reelNudge'), 400);
      } else if (sheetRef.current === 'signin') {
        setSheet(null);
        showToast(L('Signed in · กริ๊ง!'));
        const next = pendingActionRef.current;
        pendingActionRef.current = null;
        if (next) { draftDoneRef.current = true; void clearSignInDraft(); setTimeout(() => next(), 60); }
      }
    } catch (e) {
      // 5 Dec (Android QA #3): no signal → keep the member signed in on screen and retry when the phone is back online
      if ((typeof navigator !== 'undefined' && navigator.onLine === false) || v5ErrCode(e) === 'OFFLINE' || v5ErrCode(e) === 'NETWORK') { setMeOffline(true); return; }
      showToast(v5Msg(e));
    }
  };
  const v5LoadMessages = async (tid: string) => {
    if (tid.startsWith('twin-new:') || isParrotId(tid)) return;   // m282: a twin chat not started yet has no messages on the server (9 Dec: a parrot chat never has any)
    try {
      const msgs = await v5Messages(tid);
      void v5MarkThreadRead(tid);   // 0160: read on the server too, so the dot does not come back after a reload
      // once the other person has written, the one-message rule no longer applies (even before the next inbox refresh)
      setThreads((prev) =>
        prev.map((t) =>
          t.id === tid
            ? ({ ...t, messages: msgs, unread: false, ...(msgs.some((m) => m.sender === 'them') ? { v5Status: 'open' } : {}) } as V8ChatThread)
            : t
        )
      );
    } catch {
      // keep what is on screen
    }
  };
  const v5RefreshInbox = async () => {
    if (!inboxUidRef.current) return;   // 5 Dec (iPhone QA #10): signed out → no chat calls (they only came back 401)
    try {
      const { threads: th, requests: rq } = await v5Inbox();
      setThreads((prev) => [
        // m282: the twin chat being written (not on the server yet) stays while it is open
        ...prev.filter((o) => (o.id.startsWith('twin-new:') || isParrotId(o.id)) && o.id === activeThreadIdRef.current),
        ...th
          // a hello waiting for my answer lives in "requests" until I open it (m282: a secret chat never does)
          .filter((t) => !(t.v5Status === 'pending' && !t.v5OpenedByMe) || t.id === activeThreadIdRef.current || (!!t.twin && !t.twin.revealed))
          .map((t) => {
            const old = prev.find((o) => o.id === t.id);
            return old ? { ...t, messages: old.messages } : t;
          }),
      ]);
      setRequests(rq);
      if (sheetRef.current === 'thread' && activeThreadIdRef.current) await v5LoadMessages(activeThreadIdRef.current);
    } catch {
      // offline or signed out: keep what is on screen
    }
  };
  const v5Download = (data: unknown, name: string) => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const showToast = (msg: string) => {
    setToastMsg(msg);
  };
  toastRef8.current = showToast;
  // round 9 (m317): this phone's site visit id belongs to a signed-in person, so its later visits never count as "outside" views
  useEffect(() => { if (!v5Uid) return; try { const vid = localStorage.getItem('kr_vid'); if (vid && /^[a-z0-9]{4,40}$/.test(vid)) void vidMeApi(vid); } catch { /* private mode */ } }, [v5Uid]);

  adminNoRef.current = () => showToast(L('Admin view · read-only'));
  /** 17 Nov admin view: on after the server says this sign-in is an admin (kr8_admin_view_ok); off for everyone else. */
  const setAdminView = (on: boolean) => {
    adminViewRef.current = on;
    setAdminViewActive(on);
    setAdminViewState(on);
  };
  /** Exit: forget the admin view on this phone and sign out (the admin sign-in has no card; a member signs in again as usual). */
  const exitAdminView = () => {
    adminWantedRef.current = false;
    setAdminView(false);
    void v5SignOut().finally(() => { try { location.replace(appBasePath()); } catch { /* ignore */ } });
  };

  useEffect(() => {
    if (!toastMsg) return;
    const timer = setTimeout(() => setToastMsg(null), 2600);
    return () => clearTimeout(timer);
  }, [toastMsg]);

  const triggerRingBurst = () => {
    ringHaptic();
    setBurstActive(true);
    setMemberRingsState('celebrate');
    setTimeout(() => {
      setBurstActive(false);
      setMemberRingsState('spin');
    }, 900);
  };

  useEffect(() => {
    try {
      localStorage.setItem('kr8_calm', calmMode ? '1' : '0');
    } catch {
      // ignore
    }
  }, [calmMode]);

  useEffect(() => {
    try {
      localStorage.setItem('kr8_lang', lang);
    } catch {
      // ignore
    }
    dropLangParam(lang);   // 22 Dec: a ?lang= from a website link no longer undoes a language chosen in the app on the next reload
  }, [lang]);
  useEffect(() => bindLangSetter(setLang), []);   // 22 Dec: the language button on a guest's first screen (LangPick) uses this same setLang

  // Fetch live Bangkok weather from Open-Meteo
  // 4 Dec (visual audit bug 34): asked 6 s after start (never competing with the first screen on a slow phone), and cached (v8Data)
  useEffect(() => {
    let cancelled = false;
    const t = window.setTimeout(() => {
      fetchBangkokWeather().then((w) => {
        if (!cancelled) setWeather(w);
      });
    }, 6000);
    return () => {
      cancelled = true;
      window.clearTimeout(t);
    };
  }, []);

  // Load real data from Supabase in production (or keep demo data when ?demo=1)
  const loadLiveData = async () => {
    if (isDemo) {
      // Prototype examples live in a separate lazy chunk that production never downloads.
      const demo = await import('./v8DemoData');
      setFeedItems(demo.INITIAL_FEED_ITEMS);
      setFeedSettled(true);
      setStories(demo.INITIAL_STORIES);
      setPeople(demo.DEMO_PEOPLE);
      setDeals(demo.INITIAL_DEALS);
      setRequests(demo.DEMO_REQUESTS);
      setThreads(demo.DEMO_THREADS);
      setActiveThreadId(demo.DEMO_THREADS[0]?.id || '');
      setActiveRedeemDealId(demo.INITIAL_DEALS[0]?.id || '');
      setUser(() => {
        try {
          const raw = localStorage.getItem('kr8_user');
          if (raw) return { ...demo.DEMO_USER_PROFILE, ...JSON.parse(raw) };
        } catch {
          // ignore
        }
        return demo.DEMO_USER_PROFILE;
      });
      setPeopleLoading(false);
      return;
    }
    setPeopleLoading(true);
    if (live) {
      // 16 Nov perf 2: the feed goes on screen the moment it is here (it no longer waits for treats and people). A signed-in
      // member first sees the visitor feed index.html already fetched, then their own. Treats and people start after the feed,
      // so on a slow phone they do not compete with the first Reel for the network.
      let shown = false;
      let ownIn = false;   // 21 Dec speed fix 3: the visitor Reels shown meanwhile keep to their posters (no MP4) until the member's own feed is in
      const releaseVideos = () => { ownIn = true; waitForOwnFeed(false); };
      v5FeedPeek().then((q) => { if (q && q.length) { shown = true; if (!ownIn) { waitForOwnFeed(true); window.setTimeout(releaseVideos, 8000); } setFeedItems((prev) => (prev.length ? prev : q)); setFeedSettled(true); } }).catch(() => undefined);
      const feedP = v5Feed().then((f) => {
        if (!(f.length || !shown)) return;
        // 25 Nov: the member's own ranked feed replaces the visitor feed. Scroll snap re-snaps to the Reel that was on screen, which can sit
        // 2–3 places down in the new list, so a member who had not swiped yet goes back to the top (a ?reel= link still wins).
        const el = feedScrollRef.current;
        if (shown && !reelLinkRef.current && (!el || el.scrollTop < (el.clientHeight || 600) / 2)) feedTopRef.current = true;
        setFeedItems(f);
      }, () => { if (!shown) setFeedItems([]); }).finally(() => { setFeedSettled(true); releaseVideos(); });
      const after = <T,>(f: () => Promise<T>) => Promise.race([feedP, new Promise((r) => setTimeout(r, 2500))]).then(f);
      const [p, d] = await Promise.all([
        v5Card || adminViewRef.current ? after(() => v5People()).catch(() => [] as V8Person[]) : Promise.resolve([] as V8Person[]),
        after(() => v5Treats()).catch(() => [] as V8Deal[]),
      ]);
      setPeople(p);
      setDeals(d);
      setClaimedDeals(Object.fromEntries(d.filter((x) => x.code).map((x) => [x.id, { claimedAt: Date.now(), used: false }])));
      setPeopleLoading(false);
      return;
    }
    const [supaPeople, supaFeed, supaDeals] = await Promise.all([
      fetchRealPeopleFromSupabase(),
      fetchRealFeedFromSupabase(),
      fetchRealDealsFromSupabase(),
    ]);
    setPeople(supaPeople);
    setFeedItems(supaFeed);
    setDeals(supaDeals);
    setPeopleLoading(false);
  };

  useEffect(() => {
    loadLiveData();
  }, [isDemo, v5Uid, v5Card, adminView]);

  // V5: real session (Google redirect or email code) → member card → signed in.
  useEffect(() => {
    if (!live) return;
    let off: (() => void) | undefined;
    let cancelled = false;
    setSignedIn(false);
    const oauthErr = v5TakeOAuthError();
    if (oauthErr) {
      setV5SignInNotice(v5Msg(oauthErr));
      setSheet('signin');
    }
    (async () => {
      // LIFF one-tap (only in builds with VITE_LIFF_ID; empty → this block is not even in the bundle)
      // arrived from an in-app browser with a one-time hand-off code (?ho=): signed in here before anything reads the session
      await v5HandoffBoot().catch(() => 'failed');
      if (cancelled) return;
      // 20 Nov founder bookmark (?me=ghost): signed in as #117 here → Feed; otherwise the founder sign-in screen (founderGhost.ts)
      const fg = await founderGhostBoot();
      if (cancelled) return;
      if (fg !== 'none') {
        setTab('feed');
        if (fg === 'need') mountFounderGhostScreen(() => { setSheet(null); setTab('feed'); });
      }
      if (import.meta.env.VITE_LIFF_ID) {
        try {
          const r = await import('./v5Liff').then((m) => m.v5LiffBoot());
          if (r === 'redirect' || cancelled) return;
        } catch (e) {
          if (cancelled) return;
          setV5SignInNotice(v5Msg(e));
          setSheet('signin');
        }
      }
      const s0 = await v5Session().catch(() => null);
      if (cancelled) return;
      v5LastUid.current = s0?.user?.id || '';
      if (!s0 && hadStoredSession && typeof navigator !== 'undefined' && navigator.onLine === false) setMeOffline(true);   // 5 Dec: offline start, session kept
      else await v5ApplySession(s0?.user?.id || null);
      setV5AuthReady(true);
      // Recruiter / invite link (?ref=… or ?join=1) and not signed in: open the join sheet straight away, LINE first (13 Nov funnel fix)
      try {
        const q0 = new URLSearchParams(window.location.search);
        if (!s0?.user?.id && adminWantedRef.current && !sheetRef.current) { setV5SignInNotice(L('Admin view · sign in with your admin email')); setSheet('signin'); }
        // audit 18 Nov: every share now carries ?ref=. A link to something (a Reel, a profile, a place, a pass) shows that thing first;
        // the join sheet waits for the first like / follow (the friend's name is still on it). A plain invite link opens it at once.
        // 27 Nov: a member / campaign invite code (?ref=k00114, ?ref=pich) gets the invite welcome card instead (it falls back to this sheet)
        else if (!s0?.user?.id && ((q0.get('via') === 'email' && v5JoinAsked.current && (setSignInEmail(true), true)) || (q0.get('ref') && !cameFromInvite(`?${q0.toString()}`) && !['reel', 'u', 'place', 'v', 'so', 'person'].some((k) => q0.get(k))) || v5JoinAsked.current) && !sheetRef.current && !installAskRef.current) setSheet('signin');
        // audit P3-14: ?open=rewards while signed out → sign-in first; the rewards page opens right after (pushOpenRef effect)
        else if (!s0?.user?.id && q0.get('open') === 'rewards' && !sheetRef.current) { try { sessionStorage.setItem('kr8_open_after', 'rewards'); } catch { /* private mode */ } setV5SignInNotice(L('Sign in to see your rewards')); setSheet('signin'); }
        else if (!s0?.user?.id && (q0.get('open') === 'share' || q0.get('open') === 'signin') && !sheetRef.current) setSheet('signin');   // m255: "Welcome back" → sign in with email
      } catch { /* ignore */ }
      off = await v5OnAuth((s1) => {
        const id = s1?.user?.id || '';
        if (id !== v5LastUid.current) {
          v5LastUid.current = id;
          v5ApplySession(id || null);
        }
      });
      if (cancelled) off();
    })();
    return () => {
      cancelled = true;
      off?.();
    };
  }, [live]);

  // V5: inbox + live chat (Realtime, with a polling fallback when the socket is not up).
  useEffect(() => { if (live && v5Uid && v5Card) a2hsSignedInVisit(); }, [live, v5Uid, !!v5Card]);   // J5: second visit on another day
  // 4 Dec: a signed-out "Ask a local" tap goes out by itself once the member is in (also after a Google / LINE redirect)
  useEffect(() => {
    if (!live || !v5Uid || !v5Card) return;
    const p = askPendingTake();
    if (p) runAskDeal(p.deal, p.text, true);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [live, v5Uid, !!v5Card]);
  // N: after a sign-in that left the page (LINE / Google), put the visitor's Reel draft or greeting back
  useEffect(() => {
    if (!live || !v5Uid || !v5Card || draftDoneRef.current) return;
    draftDoneRef.current = true;
    if (pendingActionRef.current) { void clearSignInDraft(); return; }
    void loadSignInDraft().then(async (got) => {
      if (!got) return;
      await clearSignInDraft();
      const d = got.draft;
      if (d.kind === 'hi' && d.hi) {
        setHiTarget({ name: d.hi.name, img: d.hi.img, context: d.hi.context, id: d.hi.id });
        setHiMessage(d.hi.message);
        setHiError('');
        setSheet('hi');
      } else if (d.kind === 'reel') {
        if (got.video) { try { acceptReelRef.current(await checkReel(got.video)); } catch { /* the member picks the clip again */ } }
        setPostCaption(d.caption || '');
        if (d.places?.length) setPostPlaces(d.places);
        if (d.area) setPostArea(d.area);
        setPostHereNow(!!d.here);
        setSheet('post');
      }
      showToast(L('Your draft is back · กริ๊ง!'));
    }).catch(() => undefined);
  }, [live, v5Uid, !!v5Card]);
  useEffect(() => {
    if (!live || !v5Uid || !v5Card) return;
    let off: (() => void) | undefined;
    let dead = false;
    v5RefreshInbox();
    v5Subscribe(() => {
      v5RefreshInbox();
    }).then((f) => {
      if (dead) f();
      else off = f;
    });
    return () => {
      dead = true;
      off?.();
    };
  }, [live, v5Uid, Boolean(v5Card)]);
  useEffect(() => {
    activeThreadIdRef.current = activeThreadId;
    if (live && sheet === 'thread' && activeThreadId) v5LoadMessages(activeThreadId);
  }, [live, sheet, activeThreadId]);
  useEffect(() => {
    if (sheet === null) setPostEventId('');
  }, [sheet]);
  // V5: People and Feed refresh when their tab is opened (at most every 20 s), so new members and posts show up.
  const v5TabFetchedAt = useRef<Record<string, number>>({});
  useEffect(() => {
    if (!live) return;
    const now = Date.now();
    if (now - (v5TabFetchedAt.current[tab] || 0) < 20000) return;
    v5TabFetchedAt.current[tab] = now;
    if (tab === 'people' && (v5Card || adminViewRef.current)) v5People().then(setPeople).catch(() => undefined);
    if (tab === 'feed') v5Feed().then(setFeedItems).catch(() => undefined);
    if (tab === 'deals') v5Treats().then(setDeals).catch(() => undefined);
  }, [live, tab, Boolean(v5Card), adminView]);

  // audit P2-8: back online → People (and the feed) load again by themselves (they stayed empty until a manual refresh)
  const wasOffline = useRef(false);
  useEffect(() => {
    if (!isOnline) { wasOffline.current = true; return; }
    if (!wasOffline.current || !live) return;
    wasOffline.current = false;
    v5TabFetchedAt.current = {};
    if (v5Card || adminViewRef.current) v5People().then(setPeople).catch(() => undefined);
    v5Feed().then(setFeedItems).catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOnline, live]);

  // Online / Offline listeners + auto-flush offline queue
  useEffect(() => {
    const onOnline = () => {
      setIsOnline(true);
      const q = getOfflineQueue();
      if (q.length > 0) {
        clearOfflineQueue();
        setOfflineQueueCount(0);
        showToast(Lf('Back online · sent {0} queued items', String(q.length)));
      }
    };
    const onOffline = () => {
      setIsOnline(false);
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  // Deep link support (?tab=, ?deal=, ?person=, ?post=)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    // 4 Dec: the Deals tab is called Treasure now. ?tab=treasure, #treasure and the old ?tab=deals / #deals all open the same screen ('deals' inside the code).
    const rawTab = (params.get('tab') || '').toLowerCase();
    const tabParam = (rawTab === 'treasure' ? 'deals' : rawTab) as V8Tab | '';
    if (tabParam && ['feed', 'people', 'deals', 'me'].includes(tabParam)) {
      setTab(tabParam);
    } else if (/^#\/?(people|me|feed)$/i.test(window.location.hash)) {
      // 8 Dec QA: a shared link ending #people / #/people / #me / #feed opens that tab
      setTab(window.location.hash.replace(/^#\/?/, '').toLowerCase() as V8Tab);
      try { history.replaceState(history.state, '', window.location.pathname + window.location.search); } catch { /* ignore */ }
    } else if (/^#\/?soi$/i.test(window.location.hash) && rv7On()) {
      window.dispatchEvent(new CustomEvent('kr8:soi', { detail: 'qs' }));   // same door the in-app Soi links use
      try { history.replaceState(history.state, '', window.location.pathname + window.location.search); } catch { /* ignore */ }
    } else if (/^#(deals|treasure)$/i.test(window.location.hash)) {
      setTab('deals');
      try { history.replaceState(history.state, '', window.location.pathname + window.location.search); } catch { /* ignore */ }
    }
    // 17 Nov: ?tab= is used once, so a later refresh opens the tab the member moved to (not the link's tab again)
    if (params.has('tab')) {
      try { const u = new URL(window.location.href); u.searchParams.delete('tab'); history.replaceState(history.state, '', u.pathname + u.search + u.hash); } catch { /* ignore */ }
    }
    const dealParam = params.get('deal');
    if (dealParam) {
      setTab('deals');
      setActiveRedeemDealId(dealParam);
    }
    const personParam = params.get('person');
    if (personParam && isMemberId(personParam)) {
      // T301-019: ?person=<member id> opens that member's profile (a name still searches People below)
      setTab('people');
      setDeepPersonId(personParam.toLowerCase());
    } else if (personParam) {
      setTab('people');
      setSearchQuery(personParam);
    }
    const postParam = params.get('post');
    if (postParam) {
      setTab('feed');
    }
  }, []);

  // 10-minute voucher countdown timer when Redeem sheet is open
  useEffect(() => {
    if (sheet !== 'redeem') return;
    setRedeemSecondsLeft(600);
    const interval = setInterval(() => {
      setRedeemSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(interval);
  }, [sheet, activeRedeemDealId]);

  // Auto-expire "I'm here now" badges after 2 hours
  useEffect(() => {
    const interval = setInterval(() => {
      const now = Date.now();
      setFeedItems((prev) =>
        prev.map((item) =>
          item.here && item.hereExpiresAt && item.hereExpiresAt < now
            ? { ...item, here: false }
            : item
        )
      );
    }, 30000);
    return () => clearInterval(interval);
  }, []);

  /** a visitor tapped a Join / Sign in button: sign-up opens at once (24 Dec, founder yes; the tour only leads in the first locked action, like a heart or Say hi) */
  const guestJoin = () => { pendingActionRef.current = null; setSignInNotice(''); setSheet(v5Uid && !v5Card ? 'v5card' : 'signin'); };
  const cardDue = live && noCard && !!v5Uid && !signedIn && !adminView;
  const g = gin(lang);
  // Sign-in gate helper: only prompt sign-in when performing an action
  const requireSignInForAction = (action: () => void) => {
    if (adminViewRef.current) { adminNoRef.current(); return; }   // admin view: read-only
    if (signedIn) {
      action();
    } else {
      pendingActionRef.current = action;
      const why = gateWhyRef.current; gateWhyRef.current = 'tap';
      const name = gateNameRef.current; gateNameRef.current = '';
      if (!v5Uid) {
        // 24 Dec: a tap on like / save / comment / follow / say hi / reply never starts the tour: the small join sheet names it, the Reel plays on
        if (live && ACT_WHY.includes(why)) {
          if (why === 'like' || why === 'save' || why === 'follow') pendingActionRef.current = null;   // kept on the phone instead (pendingAct)
          markJoinPromptSeen();
          jpAtRef.current = `${sheetRef.current || ''}|${tab}`;
          setIvMode((m) => (m === 'card' ? 'bar' : m));
          visitorLog(v5LogClient, 'intent_gate_shown', why, true);
          setJpAct({ why, name });
          setJpWhy(why);
          return;
        }
        // 8 Dec: a visitor meets ONE gate, at the moment of intent. Never twice in a row; the compact sheet first, the full sign-in after it was closed.
        if (Date.now() - gateAtRef.current < GATE_GAP_MS) return;
        gateAtRef.current = Date.now();
        setIvMode((m) => (m === 'card' ? 'bar' : m));   // the landing panel makes way for the gate
        visitorLog(v5LogClient, 'intent_gate_shown', why, true);
        // 23 Dec (guest entry): the first ask a guest reaches is led in by the parrots' tour, then the sheet
        if (tourFirstRef.current(() => { if (!jpShowRef.current(why)) { setSignInNotice(''); setSheet('signin'); } })) return;
        if (jpShowRef.current(why)) return;
      }
      setSignInNotice('');
      setSheet(live && v5Uid && !v5Card ? 'v5card' : 'signin');
    }
  };

  // Deals → "Is this a fair price? Ask a local": ONE tap sends the question to 3 Thai locals (m299). Signed out: sign in first, then it
  // goes out by itself. No local free right now: the old way (People filtered to Thai locals, the question ready) so the tap still helps.
  const askViaPeople = (hello: string) => { kitHelloRef.current = { text: hello, t: Date.now() }; setFilterWho('local'); setTab('people'); showToast(L('Pick a Thai local and say hi. Your question is ready.')); };
  const runAskDeal = (deal: string, text: string, toast = false) => {   // toast: sent after a sign-in, when the deal sheet is closed
    const was = askedRef.current[deal];
    if (was && was.s !== 'limit') return;   // sending, or already sent today
    void v5Once('ask:' + deal, async () => {
      setAskedDeals((x) => ({ ...x, [deal]: { s: 'sending' } }));
      const undo = () => setAskedDeals((x) => { const n = { ...x }; delete n[deal]; return n; });
      try {
        const r = await askLocalSend(deal, text, v5AskLocalPrice);
        if ((r.status === 'sent' || r.status === 'already') && r.sent > 0) {
          askSentSave(deal, r.sent);
          setAskedDeals((x) => ({ ...x, [deal]: { s: 'sent', n: r.sent } }));
          if (toast) showToast(askSentText(r.sent, lang === 'th'));
        } else if (r.status === 'limit') {
          setAskedDeals((x) => ({ ...x, [deal]: { s: 'limit' } }));
          if (toast) showToast(lang === 'th' ? ASK_TX.limit.th : tx8(ASK_TX.limit.en));
        } else { undo(); askViaPeople(text); }
      } catch (e) { undo(); showToast(v5Msg(e)); }
    });
  };
  const askDeal = (deal: string, text: string) => {
    const was = askedRef.current[deal];
    if (was && was.s !== 'limit') return;
    if (askDemo()) { runAskDeal(deal, text); return; }   // test site switch only (?ask=demo|none|limit): acts as signed in
    if (!signedIn) askPendingSet(deal, text);   // survives a Google / LINE sign-in that leaves the page
    const wasIn = signedIn;
    requireSignInForAction(() => { askPendingTake(); runAskDeal(deal, text, !wasIn); });
  };
  const completeSignIn = (provider: 'Apple' | 'Google' | 'LINE') => {
    if (live) {
      // V5: every sign-in button opens the real sheet (Google + email code); the auth listener finishes the job.
      setSheet(v5Uid && !v5Card ? 'v5card' : 'signin');
      return;
    }
    if (!isDemo) {
      // No fake success in production: real OAuth is not wired in this build yet.
      setSignInNotice(SIGNIN_NOT_READY_MSG);
      showToast(SIGNIN_NOT_READY_MSG);
      return;
    }
    setSignedIn(true);
    const updatedUser: V8UserAccount = {
      ...user,
      provider,
      role: signInTripMode === 'local' ? 'local' : 'traveller',
    };
    setUser(updatedUser);
    try {
      localStorage.setItem('kr8_signed_in', '1');
      localStorage.setItem('kr8_user', JSON.stringify(updatedUser));
    } catch {
      // ignore
    }
    const nextAction = pendingActionRef.current;
    pendingActionRef.current = null;
    setSheet(null);
    showToast(Lf('Signed in with {0}', provider));
    if (nextAction) {
      setTimeout(() => nextAction(), 60);
    }
  };

  const peopleStills = feedItems.map((f) => f.poster || (f.video ? f.img : '')).filter((u): u is string => !!u).slice(0, 6);
  const myArea = (v5Card?.area || '').trim().toLowerCase();
  // Variant B: "Show me" is remembered on this phone for this member (guest = its own key)
  const showMeKey = `kr8_showme:${v5Uid || 'guest'}`;
  useEffect(() => {
    try { const v = localStorage.getItem(showMeKey); setShowMeState(v === 'female' || v === 'male' || v === 'kathoey' ? v : ''); } catch { setShowMeState(''); }
  }, [showMeKey]);
  const setShowMe = (v: '' | 'female' | 'male' | 'kathoey') => {
    setShowMeState(v);
    try { if (v) localStorage.setItem(showMeKey, v); else localStorage.removeItem(showMeKey); } catch { /* private mode: this session only */ }
  };
  const pplAny = !!(filterLang || filterWho || filterOnline || searchQuery || pplNear || filterInt || showMe || fMore || fNew || fClips);
  const pplClearAll = () => { setShowMe(''); setFilterOnline(false); setFMore(false); setFNew(false); setPplNear(false); setFClips(false); setFilterLang(''); setFilterInt(''); setSearchQuery(''); setPplPanel(''); };
  const localFiltered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    // Variant B: search also finds interests, in English and in the screen's language
    const intHit = (p: V8Person) => !!q && (p.interests || []).some((k) => {
      const e = INTEREST[k];
      return k.replace(/_/g, ' ').includes(q) || (!!e && (e[1].toLowerCase().includes(q) || L(e[1]).toLowerCase().includes(q)));
    });
    const list = people.filter((p) => {
      if (blockedIds.includes(p.id) || blockedIds.includes(p.name)) return false;
      // 20 Nov: People listed face-verified members only. 25 Nov open join (founder): unverified members stay visible, without the ✓
      if (live && !adminView && !p.verified && !OPEN_JOIN) return false;
      const matchQuery =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.hook.toLowerCase().includes(q) ||
        p.tags.toLowerCase().includes(q) ||
        p.langs.toLowerCase().includes(q) ||
        intHit(p);
      const matchLang = !filterLang || p.langCodes.some((c) => langCode(c) === filterLang);
      const matchWho = !filterWho || p.who === filterWho;
      const matchOnline = !filterOnline || p.online;
      const matchNear = !pplNear || !myArea || (p.area || '').trim().toLowerCase() === myArea;
      const matchInt = !filterInt || (p.interests || []).includes(filterInt);
      const matchShow = !showMe || p.gender === showMe;
      const matchMore = !fMore || (p.openTo || []).includes('more');
      const matchNew = !fNew || p.isNew === true;
      const matchClips = !fClips || (p.reels || 0) > 0;
      return matchQuery && matchLang && matchWho && matchOnline && matchNear && matchInt && matchShow && matchMore && matchNew && matchClips;
    });
    // revamp Phase 1: verified members first, then Kring Locals (Thai members lead), server order otherwise; no-photo cards stay last
    const key = (p: V8Person) => (p.verified ? 0 : 4) + (p.img === NEUTRAL_IMG ? 2 : 0) + (p.who === 'traveller' ? 1 : 0);   // m276: face-checked first (same order as the server)
    return list.map((p, i) => [p, i] as const).sort((a, b) => key(a[0]) - key(b[0]) || a[1] - b[1]).map((x) => x[0]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [people, blockedIds, searchQuery, filterLang, filterWho, filterOnline, pplNear, myArea, filterInt, live, adminView, showMe, fMore, fNew, fClips, lang]);
  // m257 (founder fix 2): with any filter on, the server answers over ALL members (60 a page). The phone's own result shows at once
  // (always a subset of the server's), then the full answer replaces it, usually within a few hundred ms.
  // 30 Nov (founder): everyone is listed — the server pages through ALL members, with or without filters (60 a page, more on scroll)
  const [pplSeen, setPplSeen] = useState(false);   // the full list is asked for once the People tab has been opened
  useEffect(() => { if (tab === 'people' && !pplSeen) setPplSeen(true); }, [tab, pplSeen]);
  // m304 (5 Dec live bug): a signed-out visitor browses People through kr8_people_peek. Online now / Open to more / Nearby / Has clips /
  // Show me are member-only filters: for a visitor they are ignored and their chips ask to sign in instead of toggling.
  const pplVisitor = live && !signedIn && !adminView;
  const [tourWomen, setTourWomen] = useState(false);   // 9 Dec: first-visit tour on the People tab = Women chip on, face-verified women only
  const [pplLockNote, setPplLockNote] = useState(false);
  const [pplTry, setPplTry] = useState(0);   // "Try again" after a failed load
  const vShowMe = tourWomen ? 'female' : pplVisitor ? '' : showMe, vOnline = !pplVisitor && filterOnline, vMore = !pplVisitor && fMore, vClips = !pplVisitor && fClips;
  const vNear = !pplVisitor && pplNear;
  const pplLocked = () => { setPplLockNote(true); setPplPanel(''); };
  const pplFindKey = live && pplSeen
    ? JSON.stringify([vShowMe, vOnline, vMore, fNew, vClips, vNear && !!myArea, filterLang, filterInt, searchQuery.trim().toLowerCase(), filterWho, pplVisitor ? 'v' : 'm', pplTry])
    : '';
  const [pplRemote, setPplRemote] = useState<{ key: string; list: V8Person[]; total: number; ids?: string[]; at?: number; failed?: boolean } | null>(null);
  const [pplMoreBusy, setPplMoreBusy] = useState(false);
  const pplFindArgs = () => {
    const q = searchQuery.trim().toLowerCase();
    const qInts = q ? Object.keys(INTEREST).filter((k) => k.replace(/_/g, ' ').includes(q) || INTEREST[k][1].toLowerCase().includes(q) || L(INTEREST[k][1]).toLowerCase().includes(q)) : [];
    return { show: vShowMe || undefined, online: vOnline, more: vMore, isNew: fNew, clips: vClips, near: vNear && !!myArea,
      lang: filterLang || undefined, int: filterInt || undefined, q: q || undefined, qInts, who: filterWho || undefined };
  };
  useEffect(() => {
    if (!pplFindKey) return;
    let on = true;
    const t = setTimeout(() => {
      // m277: freeze the order (whole id list), then the first page of it; older server → paging by offset as before
      void (async () => {
        const a = pplFindArgs();
        // m304: never stay on "Loading people…" — a failed or stalled call (401, network) ends in a Try again state after 15 s at most
        const cap = <T,>(p: Promise<T>) => Promise.race([p, new Promise<T>((_, no) => setTimeout(() => no(new Error('timeout')), 15000))]);
        const ids = await cap(v5PeopleIds(a));
        const r = ids ? await cap(v5PeopleFind(a, 0, 60, ids.slice(0, 60))) : await cap(v5PeopleFind(a));
        if (on) setPplRemote({ key: pplFindKey, list: r.list, total: ids ? ids.length : r.total, ...(ids ? { ids, at: 60 } : {}) });
      })().catch(() => { if (on) setPplRemote({ key: pplFindKey, list: [], total: 0, failed: true }); });
    }, searchQuery ? 220 : 0);
    return () => { on = false; clearTimeout(t); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pplFindKey]);
  const pplRemoteNow = pplFindKey && pplRemote && pplRemote.key === pplFindKey ? pplRemote : null;
  const pplWaiting = !!pplFindKey && !pplRemoteNow;
  // 9 Dec (founder): while the first-visit tour has the People tab open it lists only face-verified women (this tour only; members' People tab is untouched)
  const filteredPeople = useMemo(() => {
    const tw = (l: V8Person[]) => (tourWomen ? l.filter((p) => p.gender === 'female' && p.verified !== false) : l);
    if (!pplRemoteNow) return tw(localFiltered);
    const list = tw(pplRemoteNow.list).filter((p) => !blockedIds.includes(p.id) && !blockedIds.includes(p.name));
    const key = (p: V8Person) => (p.verified ? 0 : 4) + (p.img === NEUTRAL_IMG ? 2 : 0) + (p.who === 'traveller' ? 1 : 0);   // m276: face-checked first (same order as the server)
    return list.map((p, i) => [p, i] as const).sort((a, b) => key(a[0]) - key(b[0]) || a[1] - b[1]).map((x) => x[0]);
  }, [pplRemoteNow, localFiltered, blockedIds, tourWomen]);
  const goTags = useGoTags(filteredPeople.map((x) => x.id), lang, live && !!v5Uid);
  const pplMoreLeft = pplRemoteNow ? Math.max(0, pplRemoteNow.ids ? pplRemoteNow.ids.length - (pplRemoteNow.at ?? 0) : pplRemoteNow.total - pplRemoteNow.list.length) : 0;
  // 4 Dec (founder audit): no member counts on screen at all (a small number downsells Kring). The header is just "People";
  // the filters that are on are named in words in the "Women · Online now · Clear all" line (replaces the 30 Nov / 2 Dec counts).
  const pplEndRef = useRef<HTMLDivElement | null>(null);
  const pplLoadMore = () => {
    if (!pplRemoteNow || pplMoreBusy) return;
    const k = pplRemoteNow.key; setPplMoreBusy(true);
    const ids = pplRemoteNow.ids, at = pplRemoteNow.at ?? 0, n = pplRemoteNow.list.length;
    void (ids ? v5PeopleFind(pplFindArgs(), 0, 60, ids.slice(at, at + 60)) : v5PeopleFind(pplFindArgs(), n))
      .then((r) => setPplRemote((cur) => (cur && cur.key === k ? { ...cur, ...(cur.ids ? { at: (cur.at ?? 0) + 60 } : {}), total: cur.ids ? cur.ids.length : r.total || cur.total, list: [...cur.list, ...r.list.filter((x) => !cur.list.some((y) => y.id === x.id))] } : cur)))
      .catch(() => undefined).finally(() => setPplMoreBusy(false));
  };
  // 30 Nov: infinite scroll — the next page loads when the end of the grid comes near (the "Show more" button stays as a fallback)
  const pplMoreRef = useRef(pplLoadMore); pplMoreRef.current = pplLoadMore;
  useEffect(() => {
    const el = pplEndRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return undefined;
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) pplMoreRef.current(); }, { rootMargin: '600px 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, [pplMoreLeft > 0, pplRemoteNow?.key, pplRemoteNow?.list.length, tab]);   // eslint-disable-line react-hooks/exhaustive-deps
  // Variant B: interest chips suggested while typing (counts from the people already loaded, no extra call)
  // m304: a visitor has no local member list, so the Language / Interests choices come from the people the server has shown so far
  const [pplPool, setPplPool] = useState<V8Person[]>([]);
  useEffect(() => {
    if (!pplVisitor || !pplRemote?.list.length) return;
    setPplPool((cur) => { const have = new Set(cur.map((x) => x.id)); const add = pplRemote.list.filter((x) => !have.has(x.id)); return add.length ? [...cur, ...add] : cur; });
  }, [pplRemote, pplVisitor]);
  const pplSrc = people.length || !pplVisitor ? people : pplPool;
  const pplIntSug = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const n = new Map<string, number>();
    for (const p of pplSrc) for (const k of p.interests || []) if (INTEREST[k]) n.set(k, (n.get(k) || 0) + 1);
    const hit = (k: string) => !q || k.replace(/_/g, ' ').includes(q) || INTEREST[k][1].toLowerCase().includes(q) || L(INTEREST[k][1]).toLowerCase().includes(q);
    return [...n.entries()].filter(([k]) => hit(k)).sort((a, b) => b[1] - a[1]).slice(0, 8);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pplSrc, searchQuery, lang]);
  const pplLangs = useMemo(() => {
    const n = new Map<string, number>();
    for (const p of pplSrc) for (const c of p.langCodes || []) { const k = langCode(c); if (k) n.set(k, (n.get(k) || 0) + 1); }
    // 5 Dec (Android QA #18): the main languages are always offered, even before the list has loaded or with a narrow filter
    const got = [...n.entries()].sort((a, b) => b[1] - a[1]).map(([k]) => k);
    for (const k of ['TH', 'EN', 'ZH', 'JA', 'KO']) { const c = langCode(k); if (c && !got.includes(c)) got.push(c); }
    return got.slice(0, 10);
  }, [pplSrc]);
  const pplInts = useMemo(() => {
    const n = new Map<string, number>();
    for (const p of pplSrc) for (const k of p.interests || []) n.set(k, (n.get(k) || 0) + 1);
    return [...n.entries()].sort((a, b) => b[1] - a[1]).map(([k]) => k);
  }, [pplSrc]);

  const filteredDeals = useMemo(() => {
    if (dealCat === 'all') return deals;
    return deals.filter((d) => d.cat === dealCat);
  }, [deals, dealCat]);

  const unusedClaimedDeal = useMemo(() => {
    const unusedIds = Object.keys(claimedDeals).filter(
      (id) => claimedDeals[id] && !claimedDeals[id].used
    );
    if (unusedIds.length === 0) return null;
    const latestId = unusedIds[unusedIds.length - 1];
    return deals.find((d) => d.id === latestId) || deals[0] || null;
  }, [claimedDeals, deals]);

  const savedFeedItems = useMemo(
    () => feedItems.filter((item) => item.id && savedIds[item.id]),
    [feedItems, savedIds]
  );

  const visitedAreasSet = useMemo(() => {
    const s = new Set<string>();
    Object.keys(claimedDeals).forEach((id) => {
      const d = deals.find((item) => item.id === id);
      if (d?.area) s.add(d.area.toUpperCase());
    });
    feedItems.forEach((f) => {
      if (f.name === user.name && f.area) {
        s.add(f.area.toUpperCase());
      }
    });
    if (isDemo && signedIn) {
      s.add('ARI');
      s.add('SIAM');
      s.add('TALAD NOI');
      s.add('TALAT NOI');
    }
    return s;
  }, [claimedDeals, deals, feedItems, user.name, isDemo, signedIn]);

  const PASSPORT_AREAS = ['ARI', 'SIAM', 'TALAT NOI', 'THONGLOR', 'YAOWARAT', 'SILOM'] as const;
  const stampsFilledCount = PASSPORT_AREAS.filter(
    (a) => visitedAreasSet.has(a) || (a === 'TALAT NOI' && visitedAreasSet.has('TALAD NOI'))
  ).length;

  /** Re-fetch the feed and return how many rows are genuinely new (0 on an empty or unchanged feed). */
  const refreshFeedForNewRows = async (): Promise<number> => {
    if (isDemo) return 0;
    const fresh = await fetchRealFeedFromSupabase();
    const known = new Set(feedItems.map((f) => f.id));
    const added = fresh.filter((f) => f.id && !known.has(f.id));
    if (added.length > 0) setFeedItems(fresh);
    return added.length;
  };

  const handleDockTap = (target: V8Tab) => {
    if (sheet && ['rewards', 'claim', 'claimed', 'ranking', 'result', 'savedreels', 'place', 'profile'].includes(sheet)) setSheet(null);
    if (target === 'feed' && tab === 'feed') {
      setOrbVisible(true);
      void refreshFeedForNewRows().then((count) => {
        setTimeout(() => {
          setOrbVisible(false);
          setNewRowsCount(count);
          setNewPillVisible(count > 0);
        }, 950);
      });
      return;
    }
    setTab(target);
    // an unfinished profile is re-prompted when the member opens People, where it actually costs them
    if (target === 'people') setTimeout(() => askBuild('people'), 260);
  };

  // ── 3 Dec (founder variant C, m285): "Reply to this Reel" from the Feed and the full-screen viewer ──
  const [rrOpen, setRrOpen] = useState<{ t: ReelReplyTarget; info: ReelReplyInfo | null; authorId?: string } | null>(null);
  const rrT = rrTx(lang);
  const openReelReply = (t: ReelReplyTarget, authorId?: string) => {
    if (adminViewRef.current) { adminNoRef.current(); return; }
    if (!live) return;
    if (!signedIn) { gateWhy('hello'); gateNameRef.current = t.name; requireSignInForAction(() => openReelReply(t, authorId)); return; }
    if (unvRef.current) { setFaceIntro('hi'); return; }   // Say hi needs the face check (same as every hello)
    // 5 Dec (iPhone QA #11): the hello box comes first; "Help the right people find you" is asked after the hello is sent
    const had = authorId ? threads.find((x) => x.personId === authorId) : undefined;
    if (had) { setGoPlayer(null); setActiveThreadId(had.id); setSheet('thread'); return; }
    setRrOpen({ t, info: null, authorId });
    void v5ReelReplyInfo(t.postId).then((x) => {
      if (!x || !x.ok) { setRrOpen(null); showToast(rrError(lang, 'NO_POST') || ''); return; }
      if (x.thread) {   // one hello per person: an existing chat opens instead
        setRrOpen(null); setGoPlayer(null);
        activeThreadIdRef.current = x.thread; setActiveThreadId(x.thread); setSheet('thread'); v5RefreshInbox();
        return;
      }
      setRrOpen((o) => (o && o.t.postId === t.postId ? { ...o, info: { left: x.left ?? 15, limit: x.limit ?? 15, repliesOn: x.replies_on !== false } } : o));
    }).catch((e) => { setRrOpen(null); showToast(v5Msg(e, t.name)); });
  };
  const sendReelReply = async (code: StickerCode, line: string): Promise<string | null> => {
    const o = rrOpen;
    if (!o) return null;
    if (line) {
      const pre = validateFirstHelloMessage(line);
      if (!pre.valid) return L(pre.reason || 'Please keep your first hello friendly and safe.');
    }
    try {
      await v5ReelHello(o.t.postId, code, line);
    } catch (e) {
      const c = r10Err(e);
      if (c === 'ANSWER_FIRST') return r10Tx(lang).answerFirst;
      if (c === 'DAILY_LIMIT') setRrOpen((x) => (x ? { ...x, info: { left: 0, limit: x.info?.limit || 15, repliesOn: true } } : x));
      if (c === 'REPLIES_OFF') setRrOpen((x) => (x ? { ...x, info: { left: x.info?.left ?? 15, limit: x.info?.limit || 15, repliesOn: false } } : x));
      return rrError(lang, c || '') || v5Msg(e, o.t.name);
    }
    setDailyHelloCount((n) => n + 1);
    setSentHelloRecipients((prev) => ({ ...prev, [o.t.name]: true }));
    a2hsFirstValue('hello');
    setLastHelloTargetName(o.t.name);
    setRrOpen(null);
    showToast(rrT.sent(rrShortName(o.t.name)));   // no Rings for sending or receiving (founder 3 Dec)
    v5RefreshInbox();
    if (!firstRunOn()) window.setTimeout(() => { if (!sheetRef.current) askBuild('hi'); }, 1500);   // optional, after the hello (#11)
    return null;
  };
  // the poster's side: the "Replies on my Reels" setting (null = not read yet / before m285)
  const [reelRepliesOn, setReelRepliesOn] = useState<boolean | null>(null);
  const [reelRepliesBusy, setReelRepliesBusy] = useState(false);
  const toggleReelReplies = () => {
    if (reelRepliesOn === null || reelRepliesBusy) return;
    const next = !reelRepliesOn;
    setReelRepliesOn(next); setReelRepliesBusy(true);
    void v5SetReelReplies(next).then((v) => setReelRepliesOn(v !== false)).catch((e) => { setReelRepliesOn(!next); showToast(v5Msg(e)); }).finally(() => setReelRepliesBusy(false));
  };
  // the first message of a Reel reply is "<sticker emoji> <line>": it reads as the sticker in the reader's language + the line
  const rrThreadMsgs = (th: V5Thread) => {
    const rf = th.reel;
    if (!rf) return th.messages;
    return th.messages.map((m, i) => { if (i !== 0) return m; const sb = stickerBody(lang, rf.sticker, m.text); return sb ? { ...m, text: `${sb.emoji} ${sb.label}${sb.line ? ` · ${sb.line}` : ''}` } : m; });
  };
  // signed Reel thumbnails for the review card, the Chats banner and the chat header
  const [rrPosters, setRrPosters] = useState<Record<string, string>>({});
  useEffect(() => {
    if (!live) return;
    const need = [...requests.map((r) => r.reel?.posterPath), ...threads.map((x) => (x as V5Thread).reel?.posterPath)].filter((x): x is string => !!x && !rrPosters[x]);
    if (!need.length) return;
    let dead = false;
    void import('./v5Reel').then((m) => m.signReelPaths(Array.from(new Set(need)))).then((m) => { if (!dead) setRrPosters((prev) => ({ ...prev, ...m })); }).catch(() => undefined);
    return () => { dead = true; };
  }, [requests, threads]);   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!live || !signedIn || reelRepliesOn !== null || (sheet !== 'review' && sheet !== 'settings')) return;
    void v5ReelRepliesOn().then((v) => { if (v !== null) setReelRepliesOn(v); });
  }, [sheet, live, signedIn]);   // eslint-disable-line react-hooks/exhaustive-deps

  // audit P2-9: friendly first lines, never a meet-up ask (founder: "make new friends", no meet wording)
  const openSayHi = (name: string, img: string, context: string, id?: string, fromReel = false, place?: string) => {
    if (adminViewRef.current) { adminNoRef.current(); return; }
    if (unvRef.current) { setFaceIntro('hi'); return; }   // 20 Nov: Say hi needs the face check
    // 5 Dec (iPhone QA #11): Say hi opens the hello box first; the soft "Help the right people find you" ask comes after the hello is sent
    // 25 Nov open join: an unchecked member is visible (no ✓) but cannot be messaged yet (the server refuses); say so kindly
    if (OPEN_JOIN && live && id && ((otherProfile?.user_id === id && otherProfile.verified === false) || people.some((p) => p.id === id && p.verified === false))) {
      showToast(L('They don’t have their ✓ yet. You can say hi once they do.')); return;
    }
    // T301-022: one hello per person. If we already have a chat with them, open it instead of a second hello (the server says no with a 400).
    const had = live && id ? threads.find((t) => t.personId === id) : undefined;
    if (had) {
      setActiveThreadId(had.id);
      setSheet('thread');
      return;
    }
    const gop = grpOpenersRef.current; grpOpenersRef.current = null;
    setHiTarget({ name, img, context, id, fromReel, place, openers: gop && Date.now() - gop.t < 60_000 && !fromReel ? gop.list : undefined });
    setHiMessage(fromReel ? Lf('Hi {0}! Love this Reel! Where is it?', name) : Lf('Hi {0}! 👋 Hi from Kring.', name));
    if (kitHelloRef.current && Date.now() - kitHelloRef.current.t < 30 * 60_000 && !fromReel) { setHiMessage(kitHelloRef.current.text); kitHelloRef.current = null; }   // Trip Kit: "Ask a local" question ready to send
    setHiError('');
    setSheet('hi');
  };

  const hiQ = useOpenQ(sheet === 'hi' && live && signedIn ? hiTarget.id || null : null);
  const handleSendHello = () => {
    if (live) {
      const pre = validateFirstHelloMessage(hiMessage);
      if (!pre.valid) {
        setHiError(L(pre.reason || 'Please keep your first hello friendly and safe.'));
        return;
      }
      const target = hiTarget;
      const body = hiMessage.trim();
      if (!signedIn) void saveSignInDraft({ kind: 'hi', hi: { ...target, message: hiMessage } });   // N
      gateWhy('hello');
      gateNameRef.current = target.name;
      requireSignInForAction(() =>
        void v5Once('hello', async () => {
          if (!target.id || target.id === v5LastUid.current) {
            setHiError(v5Msg('NO_PERSON'));
            return;
          }
          try {
            await v5Hello(target.id, body);
          } catch (e) {
            setHiError(r10Err(e) === 'ANSWER_FIRST' ? r10Tx(lang).answerFirst : v5Msg(e, target.name));
            return;
          }
          setDailyHelloCount((n) => n + 1);
          setSentHelloRecipients((prev) => ({ ...prev, [target.name]: true }));
          a2hsFirstValue('hello');
          triggerRingBurst();
          setLastHelloTargetName(target.name);
          showToast(L('Hello sent · usually replies within a few hours · we’ll ring you'));
          v5RefreshInbox();
          if (!askedNotifAfterFirstHello) {
            setAskedNotifAfterFirstHello(true);
            try {
              localStorage.setItem('kr8_notif_prompted', '1');
            } catch {
              // ignore
            }
            setSheet('notifprompt');
          } else {
            setSheet(null);
            if (!firstRunOn()) window.setTimeout(() => { if (!sheetRef.current) askBuild('hi'); }, 1500);   // optional, after the hello (#11)
          }
        })
      );
      return;
    }
    const pre = validateFirstHelloMessage(hiMessage);
    if (!pre.valid) {
      setHiError(L(pre.reason || 'Please keep your first hello friendly and safe.'));
      return;
    }
    requireSignInForAction(() => {
      if (sentHelloRecipients[hiTarget.name]) {
        setHiError(
          Lf('You already sent your one hello to {0}. Full chat opens as soon as they reply.', hiTarget.name)
        );
        return;
      }
      if (dailyHelloCount >= 15) {
        setHiError(
          L('You have reached your daily limit of 15 hellos today. Try again tomorrow!')
        );
        return;
      }
      const check = validateFirstHelloMessage(hiMessage);
      if (!check.valid) {
        setHiError(L(check.reason || 'Please keep your first hello friendly and safe.'));
        return;
      }

      if (!isOnline) {
        const q = enqueueOfflineAction('hello', {
          to: hiTarget.name,
          message: hiMessage.trim(),
        });
        setOfflineQueueCount(q.length);
        setSheet(null);
        showToast(
          Lf('Queued hello to {0} · will send automatically when back online', hiTarget.name)
        );
        return;
      }

      const nextSent = { ...sentHelloRecipients, [hiTarget.name]: true };
      setSentHelloRecipients(nextSent);
      const nextCount = dailyHelloCount + 1;
      setDailyHelloCount(nextCount);
      try {
        localStorage.setItem('kr8_sent_hellos', JSON.stringify(nextSent));
        const todayKey = new Date().toISOString().slice(0, 10);
        localStorage.setItem(`kr8_hellos_${todayKey}`, String(nextCount));
      } catch {
        // ignore
      }

      triggerRingBurst();
      setLastHelloTargetName(hiTarget.name);
      showToast(
        L('Hello sent · usually replies within a few hours · we’ll ring you')
      );

      if (!askedNotifAfterFirstHello) {
        setAskedNotifAfterFirstHello(true);
        try {
          localStorage.setItem('kr8_notif_prompted', '1');
        } catch {
          // ignore
        }
        setSheet('notifprompt');
      } else {
        setSheet(null);
      }
    });
  };

  const [standHowDeal, setStandHowDeal] = useState<V8Deal | null>(null);
  const [hereBusy, setHereBusy] = useState(false);
  // OPTION A (D-10NOV-E): "I'm here" → soft location (never blocks) → live pass; opening it is the use
  const openHerePass = (deal: V8Deal) => {
    requireSignInForAction(() => {
      setHereBusy(true);
      const go = (lat: number | null, lng: number | null) => {
        setHereBusy(false);
        standRef.current = null;
        setStandOpen({ slug: deal.id, src: 'here', lat, lng });
        setSheet('ticket');
      };
      try {
        if (!navigator.geolocation) { go(null, null); return; }
        navigator.geolocation.getCurrentPosition((p) => go(p.coords.latitude, p.coords.longitude), () => go(null, null),
          { enableHighAccuracy: true, timeout: 7000, maximumAge: 60_000 });
      } catch { go(null, null); }
    });
  };
  const handleClaimDeal = (deal: V8Deal) => {
    if (live && (deal.dealEn || deal.dealTh)) {
      // partner treat (OPTION A, D-10NOV-E): nothing to claim here; at the place the guest taps "I'm here"
      setStandHowDeal(deal);
      setSheet('standhow');
      return;
    }
    if (live) {
      requireSignInForAction(() =>
        void v5Once('claim-' + deal.id, async () => {
          if (deal.code) {
            setActiveRedeemDealId(deal.id);
            setSheet('redeem');
            return;
          }
          try {
            const code = await v5Claim(deal.id);
            setDeals((prev) => prev.map((d) => (d.id === deal.id ? { ...d, code, claimed: d.claimed + 1, leftCount: Math.max(0, (d.leftCount ?? 1) - 1) } : d)));
            setClaimedDeals((prev) => ({ ...prev, [deal.id]: { claimedAt: Date.now(), used: false } }));
            setActiveRedeemDealId(deal.id);
            setSheet('redeem');
            triggerRingBurst();
            showToast(L('Treat claimed · show the QR at the counter'));
          } catch (e) {
            showToast(v5Msg(e));
          }
          v5Treats().then(setDeals).catch(() => undefined);
        })
      );
      return;
    }
    requireSignInForAction(() => {
      if (claimedDeals[deal.id] && !claimedDeals[deal.id].used) {
        setActiveRedeemDealId(deal.id);
        setSheet('redeem');
        return;
      }
      const next = {
        ...claimedDeals,
        [deal.id]: { claimedAt: Date.now(), used: false },
      };
      setClaimedDeals(next);
      try {
        localStorage.setItem('kr8_claimed_deals', JSON.stringify(next));
      } catch {
        // ignore
      }
      setDeals((prev) =>
        prev.map((d) => (d.id === deal.id ? { ...d, claimed: d.claimed + 1 } : d))
      );
      setActiveRedeemDealId(deal.id);
      triggerRingBurst();
      showToast(L("Ticket saved to Me · show code at counter"));
    });
  };

  const storeSaved = (next: Record<string, boolean>) => {
    setSavedIds(next);
    try {
      localStorage.setItem('kr8_saved', JSON.stringify(next));
    } catch {
      // ignore
    }
  };
  const handleToggleSave = (id: string) => {
    if (adminViewRef.current) { adminNoRef.current(); return; }
    const on = !savedIds[id];
    storeSaved({ ...savedIds, [id]: on });
    showToast(on ? L('Saved to Me') : L('Removed from Saved'));
    if (on && signedIn) a2hsFirstValue('save');   // a visitor gets only the small "Saved" note
    // signed in (live): saves live on the account, so they follow the member to a new phone
    if (live && v5Card && /^[0-9a-f-]{36}$/.test(id)) {
      void v5ToggleSave(id)
        .then((serverOn) => {
          if (serverOn !== on) setSavedIds((prev) => ({ ...prev, [id]: serverOn }));
        })
        .catch((e) => {
          setSavedIds((prev) => ({ ...prev, [id]: !on }));
          showToast(v5Msg(e));
        });
    }
  };

  // ── Reel social (0026): like, double-tap, share sheet, Not interested / Report, place tag, views
  const [reelSheetId, setReelSheetId] = useState<string>('');
  const [heartBurst, setHeartBurst] = useState<{ id: string; n: number } | null>(null);
  const [tagPlaces, setTagPlaces] = useState<V5TagPlace[]>([]);
  const [postPlace, setPostPlace] = useState<string>('');
  const reelTapRef = useRef<{ id: string; at: number }>({ id: '', at: 0 });
  const patchFeed = (id: string, patch: Partial<V8FeedItem>) =>
    setFeedItems((prev) => prev.map((f) => (f.id === id ? { ...f, ...patch } : f)));
  /** 25 Nov open onboarding (trigger 2): after the 5th like before the face check, one prompt with their real numbers
   *  ("You've watched 14 clips and liked 9"), from kr8_my_unv_stats. At most 3 times, 3+ days apart; never over another sheet. */
  const unvLiked = () => {
    if (!OPEN_JOIN || !live || !unvRef.current || !v5Uid) return;
    const uid = v5Uid;
    if (!unvLikeTick(uid).due) return;
    void v5UnvStats().then((st) => {
      if (!st || !st.gated || st.likes < st.prompt_at || !unvRef.current) return;
      window.setTimeout(() => {
        if (sheetRef.current || document.getElementById('unvSheet')) return;
        unvLikeShown(uid);
        setFaceIntroStats({ views: st.views, likes: st.likes });
        setFaceIntro('likes');
      }, 900);
    }).catch(() => undefined);
  };
  const handleLikeReel = (p: V8FeedItem, fromDoubleTap = false) => {
    if (!live || !p.id) return;
    if ((p as V5FeedItem).mine) {
      if (!fromDoubleTap) showToast(L('That’s your own Reel.'));
      return;
    }
    if (fromDoubleTap && p.liked) return;   // double-tap only ever likes
    const id = p.id;
    // round 7 (m315): under the revamp a visitor (signed in, no card yet) hearts a Reel right away; the server decides if it earns a Ring
    if (rv7 && v5Uid && !v5Card && !adminViewRef.current) {
      void v5Once('like-' + id, async () => {
        const cur = feedItemsRef.current.find((f) => f.id === id) || p;
        const was = { liked: !!cur.liked, likes: cur.likes || 0 };
        patchFeed(id, { liked: !was.liked, likes: Math.max(0, was.likes + (was.liked ? -1 : 1)) });
        try { const r = await visitorHeartApi(id, reelWatchedMs(id)); patchFeed(id, { liked: r.liked, likes: r.hearts }); rememberLike(id, r.liked, r.hearts); }
        catch (e) { patchFeed(id, was); showToast(v5Msg(e)); }
      });
      return;
    }
    gateWhy('like');
    if (!v5Uid) keepPendingAct('like', id);
    requireSignInForAction(() =>
      void v5Once('like-' + id, async () => {
        const cur = feedItemsRef.current.find((f) => f.id === id) || p;
        const was = { liked: !!cur.liked, likes: cur.likes || 0 };
        patchFeed(id, { liked: !was.liked, likes: Math.max(0, was.likes + (was.liked ? -1 : 1)) });
        try {
          const r = await v5ToggleLike(id);
          patchFeed(id, { liked: r.liked, likes: r.likes });
          rememberLike(id, r.liked, r.likes);
          if (r.liked) unvLiked();
        } catch (e) {
          patchFeed(id, was);
          showToast(v5Msg(e));
        }
      })
    );
  };
  /** One tap = sound on/off (right away, inside the tap, so phones allow it). Two quick taps = like + heart. */
  const handleReelTap = (e: React.MouseEvent<HTMLDivElement>, p: V8FeedItem) => {
    const target = e.target as HTMLElement | null;
    if (!target || target.closest('button, a, input, textarea, select')) return;
    toggleReelSound(e);
    const now = Date.now();
    const last = reelTapRef.current;
    if (p.id && last.id === p.id && now - last.at < 320) {
      reelTapRef.current = { id: '', at: 0 };
      if ((p as V5FeedItem).mine || p.reelPending) return;
      setHeartBurst({ id: p.id, n: now });
      handleLikeReel(p, true);
    } else {
      reelTapRef.current = { id: p.id || '', at: now };
    }
  };
  const activeReel = feedItems.find((f) => f.id === reelSheetId);
  const [reportStep, setReportStep] = useState(false);
  const openReelSheet = (p: V8FeedItem, which: 'reelshare' | 'reelmore') => {
    if (!p.id) return;
    setReportStep(false);
    setReelSheetId(p.id);
    setSheet(which);
    // the share link (/r/<short>) is fetched now, so the tap on Copy / Share can use it at once (phones only allow copy inside the tap)
    if (which === 'reelshare' && live && /^[0-9a-f-]{36}$/.test(p.id)) void kxShareLink(p.id).catch(() => undefined);
  };
  /** invite-1: my own invite code (?ref=k00184), added to every link the app shares. */
  /** "Show my QR" from my own profile's ⋯ menu: closing the QR card goes back to the profile */
  const qrBackRef = useRef<'profile' | null>(null);
  useEffect(() => { if (sheet !== 'mycode') qrBackRef.current = null; }, [sheet]);
  // founder 18 Nov: the share right after posting shows for EVERYONE. 'posted' = approved on upload (shares the Reel);
  // 'pending' = still in review (shares my profile + ref: it shows the Reel once approved, never a hidden Reel);
  // 'live' = a Reel the team approved later: "Your Reel is live · Share" once, the next time the member is on the Feed.
  const [postedShare, setPostedShare] = useState<{ id: string; mode: 'posted' | 'pending' | 'live' } | null>(null);
  // r14: the share pill's timer waits while the notification opt-in sheet is up, so it still gets its full time after
  useEffect(() => { if (!postedShare || pushOptOpen) return; const t = setTimeout(() => setPostedShare(null), postedShare.mode === 'live' ? 12000 : 9000); return () => clearTimeout(t); }, [postedShare, pushOptOpen]);
  const [liveReel, setLiveReel] = useState<string | null>(null);
  const [myInvites, setMyInvites] = useState<{ friends: number; rings: number; x: number } | null>(null);
  useEffect(() => {
    if (!live || !v5Uid || tab !== 'me') return;
    let on = true;
    kxMyInvites().then((r) => { if (on) setMyInvites(r && typeof r.friends === 'number' ? r : null); }).catch(() => undefined);
    return () => { on = false; };
  }, [live, v5Uid, tab]);
  const getMyRef = () => refCode(kxMe?.member_no ?? (v5Card as { member_no?: number | null } | null)?.member_no ?? myMemberNo ?? null);   // read at tap time
  const shareLang = lang === 'th' ? 'th' : 'en';
  /** ONE tap → the phone's share sheet (LINE picker inside LINE / without a share sheet; copy + toast otherwise). Call straight from the tap. */
  const tapShare = (url: string, kind: ShareKind, name = ''): Promise<ShareResult> => shareNow(url, shareText(shareLang, kind, name));
  /** audit 18 Nov: the same one tap for every other share (Ask, places, old share buttons), with its own line of text. */
  const shareNow = (url: string, text: string): Promise<ShareResult> => {
    const u = withRef(url, getMyRef());
    funnel(v5LogClient, 'share_tap', 'native');   // 8 Dec waves
    return oneTapShare({ title: shareLang === 'th' ? 'กริ๊ง!' : tx8('Kring'), text, url: u }, {
      ua: navigator.userAgent, lang: shareLang, copied: L('Link copied'), toast: showToast, copy: copyText,
      share: typeof navigator.share === 'function' ? (d) => navigator.share(d) : null,
      open: (x) => { if (inAppBrowser(navigator.userAgent) === 'line') location.href = x; else window.open(x, '_blank', 'noopener'); },
    });
  };
  /** Reel share link: the /r/<short> one when it is ready within 600 ms (fetched on finger-down), else the plain app link. */
  const reelUrlFast = async (id: string): Promise<string> => {
    const c = kxShareLinkCached(id);
    if (c) return c;
    if (!(live && /^[0-9a-f-]{36}$/.test(id))) return v5ReelLink(id);
    return Promise.race([kxShareLink(id).catch(() => v5ReelLink(id)), new Promise<string>((ok) => setTimeout(() => ok(v5ReelLink(id)), 600))]);
  };
  const prefetchReelLink = (id?: string | null) => { if (id && live && /^[0-9a-f-]{36}$/.test(id) && !kxShareLinkCached(id)) void kxShareLink(id).catch(() => undefined); };
  const shareReel = async (p: V8FeedItem) => {
    if (!p.id) return;
    const mine = !!(p as V5FeedItem).mine;
    const url = kxShareLinkCached(p.id) || await reelUrlFast(p.id);
    const res = await tapShare(url, mine ? 'my_reel' : 'reel', p.name || '');
    if (res !== 'cancelled') void v5LogShare(p.id, res);
    if (sheet === 'reelmore') setSheet(null);
  };
  const dropReelLocally = (id: string) => setFeedItems((prev) => prev.filter((f) => f.id !== id));
  const handleNotInterested = (p: V8FeedItem) => {
    const id = p.id;
    if (!id) return;
    requireSignInForAction(() =>
      void v5Once('hide-' + id, async () => {
        try {
          await v5NotInterested(id);
          dropReelLocally(id);
          setSheet(null);
          showToast(L('Hidden · you won’t see this Reel again'));
        } catch (e) {
          showToast(v5Msg(e));
        }
      })
    );
  };
  const handleReportReel = (p: V8FeedItem, reason: V5ReportReason) => {
    const id = p.id;
    if (!id) return;
    requireSignInForAction(() =>
      void v5Once('report-' + id, async () => {
        try {
          await v5ReportReel(id, reason);
          dropReelLocally(id);
          setSheet(null);
          showToast(reason === 'block' ? safeTx(lang).done : L('Thanks · we’ll check it. You won’t see this Reel again.'));
          v5Feed().then(setFeedItems).catch(() => undefined);
        } catch (e) {
          showToast(v5Msg(e));
        }
      })
    );
  };
  // Settings → Blocked people (A-08: unblock screen)
  const [blockList, setBlockList] = useState<V5Blocked[] | null>(null);
  useEffect(() => {
    if (sheet !== 'blocked' || !live) return;
    setBlockList(null);
    v5MyBlocks().then((r) => setBlockList(r || [])).catch(() => setBlockList([]));
  }, [sheet, live]);
  const handleUnblock = (b: V5Blocked) =>
    void v5Once('unblock-' + b.user_id, async () => {
      try {
        await v5Unblock(b.user_id);
        setBlockList((prev) => (prev || []).filter((x) => x.user_id !== b.user_id));
        setBlockedIds((prev) => prev.filter((x) => x !== b.user_id));
        showToast(L('Unblocked'));
        v5Feed().then(setFeedItems).catch(() => undefined);
      } catch (e) {
        showToast(v5Msg(e));
      }
    });

  // Phone Back / browser Back (backStack.ts): tab → Feed, Ask BKK / Soi → Reels, then one layer per sheet level; only Back on Reels leaves.
  const tabNowRef = useRef(tab);
  tabNowRef.current = tab;
  // the sheet one level up = where the sheet's own ‹ / ✕ goes; "from" = the sheet it was opened from
  const sheetFrom = useRef<Exclude<SheetId, null>[]>([]);
  const lastSheet = useRef<Exclude<SheetId, null> | null>(null);
  if (lastSheet.current !== sheet) {
    const was = lastSheet.current, tr = sheetFrom.current, i = sheet ? tr.indexOf(sheet) : -1;
    if (i >= 0) sheetFrom.current = tr.slice(0, i);
    else if (sheet && was && SHEET_KEEPS.includes(was) && SHEET_OVER.includes(sheet)) sheetFrom.current = [...tr, was];
    else sheetFrom.current = [];
    lastSheet.current = sheet;
  }
  const sheetUp = (x: Exclude<SheetId, null>, from: Exclude<SheetId, null> | null): Exclude<SheetId, null> | null => (x === 'thread' ? 'inbox' : x === 'pdpa' || x === 'interests' || x === 'blocked' ? 'settings' : x === 'claim' ? 'rewards'
    : x === 'mycode' ? qrBackRef.current : from);
  const sheetChain: Exclude<SheetId, null>[] = [];
  for (let x = sheet, i = sheetFrom.current.length - 1; x && sheetChain.length < 4; i -= 1) { sheetChain.push(x); x = sheetUp(x, sheetFrom.current[i] || null) as typeof sheet; }
  const backSheet = () => {
    if (!sheet) return;
    const up = sheetUp(sheet, sheetFrom.current[sheetFrom.current.length - 1] || null);
    if (sheet === 'verify') { closeVerifyRef.current(); return; }
    if (sheet === 'v5card' || sheet === 'signin') { v5JoinRef.current = false; try { sessionStorage.removeItem('kr8_join'); } catch { /* ignore */ } }
    if (sheet === 'mycode') qrBackRef.current = null;
    setSheet(up);
  };
  const closeVerifyRef = useRef<() => void>(() => undefined);
  closeVerifyRef.current = () => {
    setSheet(null); setVerifyMode('me'); void loadMe();
    // a brand-new member goes on to Me, where "Your next step" offers the first Reel
    if (afterVerifyRef.current) { afterVerifyRef.current = false; markReelNudgeSeen(v5LastUid.current || v5Uid); setTab('me'); startBuild(); }   // 25 Nov: then the six-step builder
  };
  const touringRef = useRef(false);   // the first-visit tour moves between tabs by itself: its own Back step (below) is the only one then
  useBackLayer(tab !== 'feed' && !touringRef.current, () => setTab('feed'));
  useBackLayer(tab === 'feed' && feedMode !== 'reels' && !touringRef.current, () => setFeedMode('reels'));
  useBackLayer(sheetChain.length > 0, backSheet);
  useBackLayer(sheetChain.length > 1, backSheet);
  useBackLayer(sheetChain.length > 2, backSheet);
  useBackLayer(sheetChain.length > 3, backSheet);

  // ── Me tab (locked 10 Nov): my profile, Top 10 rank, someone else's profile, follow lists, activity
  const [meProfile, setMeProfile] = useState<V5Profile | null>(null);
  // ── six-step profile builder: done = coach marks on the account + whatever the card already answers ──
  const buildDone = coachDone ? [...new Set([...coachDone, ...cardDoneSteps(v5Card, meProfile?.qa_answer)])] : null;
  const buildNeeded = !!(live && !adminView && v5Card && buildDone && buildIncomplete(buildDone));
  const buildLeft = buildDone ? missingSteps(buildDone).length : 0;
  const markBuildStep = (key: string) => setCoachDone((p) => (p && p.includes(key) ? p : [...(p || []), key]));
  const startBuild = () => { setCoachDone((p) => p || []); setTimeout(() => setBuildOpen(true), 120); };
  // ── onboarding v2 (3 Dec, funnel audit): from the new card to the first hello with nothing else in the way. The builder, the
  //    coach bubble, the photo-of-the-day and "open to" sheets wait until the first hello went out (or 3 days passed). ──
  const [firstRun, setFirstRun] = useState<boolean>(() => firstRunOn());
  /** onboarding v2 (5 Dec): the switches (all off by default; see onbFlags.ts) */
  const onb2 = useOnbFlags();
  /** onboarding v2 C: the open hello sheet is the one to the member's own inviter (no face words, Send / Later) */
  const [fhV2, setFhV2] = useState(false);
  /** onboarding v2 E: the face check at a payoff moment opens "Get your ✓" first (reason + what is kept / deleted + consent) */
  const faceAt = (why: 'board' | 'prize' | 'me') => { if (onb2On('face') && unvRef.current) { setSheet(null); setFaceIntro(why); return; } setVerifyMode('me'); setSheet('verify'); };
  /** onboarding v2 D: the gender ask was skipped in this app open */
  const [genderLater, setGenderLater] = useState(false);
  // onboarding v2 E: the "Get your ✓" sheet says which check opens next (server / phone), so read the switch when it opens
  useEffect(() => { if (faceIntro && onb2.face) void import('./V5VerifyPick').then((m) => m.faceAwsFlag()).then(setFhAws).catch(() => undefined); }, [faceIntro, onb2.face]);
  const [fhT, setFhT] = useState<{ id: string; name: string; photo: string | null } | null>(null);
  const [fhOpen, setFhOpen] = useState(false);
  const [fhBusy, setFhBusy] = useState(false);
  /** 4 Dec: the first hello just went out (shown calmly on the result screen with the one prize line, instead of a toast) */
  const [fhSent, setFhSent] = useState<string | null>(null);
  useEffect(() => { if (sheet !== 'verify') { setFhSent(null); markJoinFlow(false); } }, [sheet]);
  const [fhAws, setFhAws] = useState(true);
  /** reveal (4 Dec): the pre-filled hello to the member revealed on the landing, editable before it is sent (null: the usual hello) */
  const [fhText, setFhText] = useState<string | null>(null);
  const fhBody = (n: string) => Lf('Hi {0}! 👋 Hi from Kring.', inviterShort(n));
  /** the queued first hello goes out (the server still refuses it before the face check: then it simply waits) */
  const flushHello = async (quiet = false) => {
    const h = peekHello();
    if (!h) return;
    try { await v5Hello(h.id, h.body); } catch (e) {
      if (v5ErrCode(e) === 'VERIFY_FIRST') return;
      dropHello(); endFirstRun(); setFirstRun(false);
      if (!quiet) showToast(v5Msg(e, inviterShort(h.name)));
      return;
    }
    dropHello(); endFirstRun(); setFirstRun(false); setFhT(null);
    setDailyHelloCount((n) => n + 1);
    setSentHelloRecipients((prev) => ({ ...prev, [h.name]: true }));
    a2hsFirstValue('hello'); triggerRingBurst(); setLastHelloTargetName(h.name);
    if (sheetRef.current === 'verify') setFhSent(inviterShort(h.name)); else showToast(f1(onbV2(lang).sent, inviterShort(h.name)));
    v5RefreshInbox();
  };
  const startFirstRun = async () => {
    markFirstRun(); setFirstRun(true);
    const tr = await submitTravellerProof();
    if (tr) {
      const ob = onbV2(lang);
      const rs = tr.request?.reason_code;
      showToast(tr.who === 'traveller' ? ob.travOk : tr.request?.status === 'pending' ? ob.travPend : (rs && (tcTx(lang) as Record<string, string>)[rs]) || tcTx(lang).noH);
    }
    const t = await v5FirstHelloTarget().catch(() => null);
    setFhAws(await import('./V5VerifyPick').then((m) => m.faceAwsFlag()).catch(() => true));
    // onboarding v2 C: the first hello is to the member's own inviter, never to a stranger from the landing reveal.
    //   A visitor from the host landing (no invite) gets no hello sheet at all; a vote made on the landing is still cast.
    if (onb2On('reveal')) {
      takeTotHi(); const hiInv = takeHiInviter(); const came = onbCame(); setOnbCame(null);
      const tp2 = takeTotPick();
      if (tp2) { if (tp2.live !== false) { try { tasksSet(await taskVote(tp2.k)); } catch { void tasksRefresh(); } } pickFeedMode('ask'); }
      if (t && t.id && t.id !== (v5LastUid.current || v5Uid) && came !== 'host') {
        const me = inviterShort(myNameRef.current || v5Card?.first_name || '');
        setFhT(t); setFhV2(true); setFhText(helloV2(lang).body(inviterShort(t.name), me)); setFhOpen(true);
        v5LogClient('onb_v2', 'hello_sheet', hiInv ? 'landing_hi' : 'invite');
        return;
      }
      showToast(helloV2(lang).inH);
      return;
    }
    // This or That v2: a pick made before sign-in is cast now and the twin row opens (the hello to the inviter waits in the bar)
    const tp = takeTotPick();
    // reveal (4 Dec): "Say hi to <name>" on the landing → the say-hi to THAT member opens now, pre-filled and editable (never sent for them).
    //   The server re-checks they are still eligible (m303 kr8_tot_hello_target); if not, the twins list as before.
    const th = takeTotHi();
    const rt = th ? await v5TotHelloTarget(th.k) : null;
    if (th) v5LogClient('tot_public', 'hi_target', rt ? 'ok' : 'gone');
    if (tp) {
      // reveal (4 Dec): a pick on an older question (m303 fallback) is not cast as today's vote
      if (tp.live !== false) { try { tasksSet(await taskVote(tp.k)); } catch { void tasksRefresh(); } }
      pickFeedMode('ask');
    }
    if (rt && th && rt.id !== (v5LastUid.current || v5Uid)) {
      setFhT(rt); setFhText(totHiBody(lang, inviterShort(rt.name), th.choice)); setFhOpen(true);
      return;
    }
    if (tp) {
      if (t && t.id && t.id !== (v5LastUid.current || v5Uid)) setFhT(t);
      return;
    }
    if (t && t.id && t.id !== (v5LastUid.current || v5Uid)) { setFhT(t); setFhOpen(true); }
  };
  // 24 Dec: right after a new card, the face check is offered once; when the hello to the inviter opens first, it comes after that
  const [faceDue, setFaceDue] = useState(false);
  const faceAfterFirstRun = () => { void startFirstRun().catch(() => undefined).finally(() => setFaceDue(true)); };
  const goFirstHello = () => {
    const t = fhT;
    if (!t) return;
    // onboarding v2 C: the hello to the inviter goes straight out (m306 lets it through before the face check). If the server still
    //   says "face check first" (m306 not applied / switched off), it waits and the face check is offered: E's sheet, else the old one.
    if (fhV2) {
      const body = (fhText || '').trim().slice(0, 280) || helloV2(lang).body(inviterShort(t.name), '');
      queueHello({ id: t.id, name: t.name, photo: t.photo, body });
      setFhText(null); setFhOpen(false); setFhV2(false); setFhBusy(true);
      void v5Hello(t.id, body).then(() => { dropHello(); v5LogClient('onb_v2', 'hello_sent', 'inviter'); void flushHello(true); endFirstRun(); setFirstRun(false); setFhT(null);
        triggerRingBurst(); showToast(f1(onbV2(lang).sent, inviterShort(t.name))); v5RefreshInbox(); }, (e) => {
        if (v5ErrCode(e) === 'VERIFY_FIRST') { v5LogClient('onb_v2', 'hello_wait', 'verify_first'); if (onb2On('face')) setFaceIntro('hi'); else { markJoinFlow(!onb2On('signup')); setVerifyMode('me'); setSheet('verify'); } return; }
        dropHello(); showToast(v5Msg(e, inviterShort(t.name)));
      }).finally(() => setFhBusy(false));
      return;
    }
    const own = fhText === null ? '' : fhText.trim().slice(0, 300);
    queueHello({ id: t.id, name: t.name, photo: t.photo, body: own || fhBody(t.name) });
    setFhText(null);
    setFhOpen(false);
    if (!unvRef.current) { setFhBusy(true); void flushHello().finally(() => setFhBusy(false)); return; }
    markJoinFlow(true); setVerifyMode('me'); setSheet('verify');
  };
  /** Re-prompt at the moment it matters (opening People, tapping to message someone), never on a timer. Once per app session. */
  // People tab Variant B (29 Nov): the one-time "Help the right people find you" prompt (gender + Open to) REPLACES the old
  // "People see you better with a full card" sheet. Once per phone per member (Save or Later), only while something is missing.
  const askBuild = (_where: 'people' | 'hi'): boolean => {
    if (!live || adminView || !v5Card || !v5Uid || buildAskedRef.current || buildOpen) return false;
    if (OPEN_JOIN && unvRef.current) return false;   // before the face check, the face-check prompt is the one ask
    if (!needsPeopleAsk(v5Card) || peopleAskSeen(v5Uid)) return false;
    buildAskedRef.current = true;
    setPplAsk(true);
    return true;
  };

  const [meRank, setMeRank] = useState<number | null>(null);
  const [mePosters, setMePosters] = useState<Record<string, string>>({});
  const [otherProfile, setOtherProfile] = useState<V5Profile | null>(null);
  const [, setOtherRank] = useState<number | null>(null);
  // Card + Rings + Ranking + Places (feat/card-rewards-rank-places)
  const [kxMe, setKxMe] = useState<KxCardExtras | null>(null);
  const [kxOther, setKxOther] = useState<KxCardExtras | null>(null);
  // 25 Nov (Me chip): today's tasks in numbers, from the same store as the tasks sheet
  const meChipTasks = useTasksSummary(!!(live && v5Card && v5Uid && !adminView));
  const [kxWeekRank, setKxWeekRank] = useState<number | null>(null);
  const [kxRewards, setKxRewards] = useState<KxRewards | null>(null);
  const [kxClaimFocus, setKxClaimFocus] = useState<{ id: string | null; fresh: boolean }>({ id: null, fresh: false });
  const [kxPrizeSel, setKxPrizeSel] = useState<KxPrize | null>(null);
  const [kxResult, setKxResult] = useState<KxWeekResult | null>(null);
  /** 22 Nov: week-close celebration (winner: gift → fireworks → claim; everyone else: fireworks + Top 3). */
  const setLastWeekOpenRef = useRef<(v: boolean) => void>(() => undefined);
  const [kxCeleb, setKxCeleb] = useState<{ mode: 'winner' | 'all'; week: string; top3: KxTop3['top'] } | null>(null);
  useEffect(() => {   // 22 Nov: "Last week's winners" on the ranking page replays the everyone view
    // rules v3 (29 Nov, screen 13 B): one sheet with both boards (Weekly | Connectors)
    const on = () => setLastWeekOpenRef.current(true);
    void kxTop3;
    window.addEventListener('kr8:lastweek', on);
    return () => window.removeEventListener('kr8:lastweek', on);
  }, []);
  const [kxFly, setKxFly] = useState(false);
  // QA only on *.pages.dev previews: ?celebtest=winner|all shows the celebration with my own card (never on kringapp.com)
  useEffect(() => {
    try {
      const m = new URLSearchParams(location.search).get('celebtest');
      if (!m || !/\.pages\.dev$/.test(location.hostname)) return;
      const t = window.setTimeout(() => {
        setKxResult({ week: '2026-11-16', rank: 1, rings: 212, reel: null, prize: { id: 'qa', amount: 1500, status: 'claimed' }, line_need: null, line_prize: 0 });
        setKxCeleb({ mode: m === 'all' ? 'all' : 'winner', week: '2026-11-16', top3: ['Jaaaa', 'Nut', 'Otop', 'game_pnp', 'M.n', 'Guy', 'Nes', 'พลอยรุ้ง', 'Pichy', 'ผึ้ง'].map((n, i) => ({ rank: i + 1, name: n, photo: v5Card?.photo || null, rings: [212, 189, 176, 70, 55, 32, 29, 26, 25, 24][i] })) });
      }, 2500);
      return () => window.clearTimeout(t);
    } catch { return undefined; }
  }, []);
  const [kxSaved, setKxSaved] = useState<KxSavedReel[] | null>(null);
  const [kxRankLine, setKxRankLine] = useState<string>('');
  /** 21 Nov: my best Reel this week (highest score in the ranking math), for the Me strip's "one Story could do it" Share chip */
  const [kxBestReel, setKxBestReel] = useState<string | null>(null);
  // 16 Nov prize banner: this week's board for the member (the same kr8_weekly_ranking call the Me row makes), shared by the Feed ticker and the Me card
  const [kxWeek, setKxWeek] = useState<KxRanking | null>(null);
  const [prizeHideTick, setPrizeHideTick] = useState(0);
  const kxWeekAt = useRef(0);
  const [kxMathFor, setKxMathFor] = useState<string | null>(null);
  const [kxHow, setKxHow] = useState(false);
  const [kxPlaceId, setKxPlaceId] = useState<string>('');
  const [kxFeedX, setKxFeedX] = useState<Record<string, KxFeedExtra>>({});
  // 0189 Reel comments: count + off per feed Reel, and the Reel whose comments sheet is open
  const [commentInfo, setCommentInfo] = useState<Record<string, { n: number; off: boolean }>>({});
  const [commentsPost, setCommentsPost] = useState<string>('');
  const [postPlaces, setPostPlaces] = useState<PickedPlace[]>([]);
  const [placeSearchOpen, setPlaceSearchOpen] = useState(false);
  const [kxInviter, setKxInviter] = useState<string>('');
  const [signInEmail, setSignInEmail] = useState(false);   // 30 Nov: "Use email instead" opens the sign-in sheet on the email box
  const kxLoadRewards = async () => {
    // 16 Nov fix: one quiet retry before the error toast (the card shows the last known number, never a stuck '…')
    try { const r = await kxMyRewards().catch(() => new Promise<void>((ok) => setTimeout(ok, 1500)).then(() => kxMyRewards())); setKxRewards(r); setKxMe((m) => (m ? { ...m, week: r.week, week_rank: r.rank, lifetime: r.lifetime, level: r.level, prizes: r.prizes.filter((x) => x.status === 'won').length } : m)); return r; } catch (e) { showToast(v5Msg(e)); return null; }
  };
  /** r12: My prizes 🎁 → the Rewards page, scrolled to the member's won prizes */
  const openMyPrizes = () => {
    setKxReady(false); setSheet('rewards'); void kxLoadRewards();
    let n = 0; const go = () => { const el = document.getElementById('kxPrizes'); if (el) el.scrollIntoView({ block: 'center' }); else if (++n < 20) window.setTimeout(go, 150); };
    window.setTimeout(go, 200);
  };
  const kxInviteLink = (no: number | null | undefined) => `${location.origin}${import.meta.env.BASE_URL}?ref=${inviteCode(no ?? kxMe?.member_no)}`;
  const kxShareInvite = async (no?: number | null) => { await tapShare(kxInviteLink(no), 'invite'); };   // just made a card: no Reel yet
  const [kxPlaceHalf, setKxPlaceHalf] = useState<{ half: boolean; preview: { name_en: string; name_th: string | null; area: string } | null }>({ half: false, preview: null });
  const kxOpenPlace = (id: string, preview: { name_en: string; name_th: string | null; area: string } | null = null, half = false) => { setKxPlaceHalf({ half, preview }); setKxPlaceId(id); setSheet('place'); };
  /** Share one of my Reels by its /r/<short> link (from the math sheet or the week result). */
  const kxShareReelId = async (id: string | null, kind: ShareKind = 'my_reel', name = '') => {
    if (!id) return;
    const res = await tapShare(await reelUrlFast(id), kind, name);
    if (res !== 'cancelled') void v5LogShare(id, res);
  };
  /** Share & win Rings (22 Nov): ?open=share and the board line open one sheet. My best Reel this week (highest score) for "Share my Reel". */
  const [shareWin, setShareWin] = useState(false);
  const [shareWinReel, setShareWinReel] = useState<string | null>(null);
  const openShareWin = () => {
    setShareWin(true);
    if (!live || !v5Uid) return;
    kxBreakdown(v5Uid).then((b) => {
      const best = [...(b?.reels || [])].sort((x, y) => (y.score || 0) - (x.score || 0))[0]?.post_id || null;
      setShareWinReel(best);
      if (best) prefetchReelLink(best);
    }).catch(() => undefined);
  };
  const shareWinUrl = () => withRef(kxInviteLink(null), getMyRef());
  /** 10 Dec (Play testers): "Share Kring" in Me and Settings = the same invite entry as everywhere (kr8:sharelink → Bring your friends
   *  panel with my ?ref= link; no account → one-tap share of the app link). Call straight from the tap. */
  const shareKringApp = () => { funnel(v5LogClient, 'share_app', tab); window.dispatchEvent(new Event('kr8:sharelink')); };
  // rules v3 (29 Nov): Bring your friends sheet (screen 05 C) and Last week's winners for both boards (13 B)
  const [connInvite, setConnInvite] = useState(false);
  const [lastWeekOpen, setLastWeekOpen] = useState(false);
  const [connHowOpen, setConnHowOpen] = useState(false);
  useEffect(() => { const on = () => setConnHowOpen(true); window.addEventListener('kr8:connhow', on); return () => window.removeEventListener('kr8:connhow', on); }, []);
  setLastWeekOpenRef.current = setLastWeekOpen;
  const connMe = useConn(v5Card && live ? v5Uid || null : null, !!live);
  useEffect(() => { if (live && v5Uid) void kxSetUiLang(lang); }, [live, v5Uid, lang]);   // m265: pushes in the member's own app language
  useEffect(() => {
    const on = () => { setConnInvite(true); if (live && v5Uid) kxBreakdown(v5Uid).then((b) => { const best = [...(b?.reels || [])].sort((x, y) => (y.score || 0) - (x.score || 0))[0]?.post_id || null; setShareWinReel(best); if (best) prefetchReelLink(best); }).catch(() => undefined); };
    window.addEventListener('kr8:conninvite', on);
    return () => window.removeEventListener('kr8:conninvite', on);
  }, [live, v5Uid]);
  const openOut = (x: string) => { if (inAppBrowser(navigator.userAgent) === 'line') location.href = x; else window.open(x, '_blank', 'noopener'); };
  /** The post-success / "Your Reel is live" button. Pending: my profile link (+ref) with "my new Reel is coming up" text. */
  const sharePosted = (m: { id: string; mode: 'posted' | 'pending' | 'live' }) => {
    setPostedShare(null);
    if (m.mode === 'pending') { if (v5Uid) void tapShare(v5ProfileLink(v5Uid), 'my_reel_soon'); return; }
    void kxShareReelId(m.id);
  };
  // "Your Reel is live · Share": a Reel the team approved after it was posted (kr8_my_activity 'approved'; the approval also sends
  // the existing ding, 0059 kr8_push_on_reel). Checked on open, when the app comes back to the front, on the Feed tab and when a
  // ding is tapped; shown once per Reel on this phone.
  const liveCheckAt = useRef(0);
  const checkReelLive = (force = false) => {
    if (!live || !v5Uid || !v5Card) return;
    if (!force && Date.now() - liveCheckAt.current < 60_000) return;
    liveCheckAt.current = Date.now();
    const uid = v5Uid;
    v5Activity().then((rows) => {
      const id = pickLiveReel(rows, liveSeen(uid));
      if (!id) return;
      markLiveSeen(uid, (rows || []).filter((r) => r.kind === 'approved' && r.post_id).map((r) => r.post_id as string));   // once, the newest only
      setLiveReel(id);
      prefetchReelLink(id);
    }).catch(() => { liveCheckAt.current = 0; });
  };
  const checkReelLiveRef = useRef(checkReelLive);
  checkReelLiveRef.current = checkReelLive;
  useEffect(() => { checkReelLiveRef.current(true); }, [live, v5Uid, !!v5Card]);   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const vis = () => { if (document.visibilityState === 'visible') checkReelLiveRef.current(); };
    document.addEventListener('visibilitychange', vis);
    return () => document.removeEventListener('visibilitychange', vis);
  }, []);
  useEffect(() => { if (tab === 'feed') checkReelLiveRef.current(); }, [tab]);
  // shown on the Feed, with no sheet open, never on top of a post-success share
  useEffect(() => {
    if (!liveReel || tab !== 'feed' || sheet || postedShare) return;
    setPostedShare({ id: liveReel, mode: 'live' });
    setLiveReel(null);
  }, [liveReel, tab, sheet, postedShare]);
  // 21 Nov: close to a prize (10 Rings or less) → find my best Reel this week and warm its share link, so the chip's tap opens the sheet at once
  const kxNearKey = (() => { const h = kxWeek ? kxWeekHook(kxWeek, 0) : null; return h?.near ? `${h.near.n}:${h.near.prize}` : ''; })();
  useEffect(() => {
    if (!live || !v5Uid || !kxNearKey) { setKxBestReel(null); return; }
    let on = true;
    kxBreakdown(v5Uid).then((b) => {
      const best = [...(b?.reels || [])].sort((x, y) => (y.score || 0) - (x.score || 0))[0]?.post_id || null;
      if (!on) return;
      setKxBestReel(best);
      if (best) prefetchReelLink(best);
    }).catch(() => undefined);
    return () => { on = false; };
  }, [live, v5Uid, kxNearKey]);   // eslint-disable-line react-hooks/exhaustive-deps
  /** The Ranking tile's second line: the next step and what it pays. */
  const kxTileLine = (r: KxRanking): string => {
    const g = r.gap;
    if (!g) return '';
    if (g.prize_now > 0 && (g.state === 'top' || !g.target)) return Lf('{0} now', baht(g.prize_now));
    if (g.state === 'far') return Lf('{0} to top 10', String(g.top10_need ?? g.target?.need ?? ''));
    if (g.state === 'off' && !(r.mine && r.mine.live > 0)) return r.open_seats > 0 ? (r.open_seats === 1 ? L('1 seat open') : Lf('{0} seats open', String(r.open_seats))) : '';
    if (g.target && g.target.prize > 0) return Lf('{0} to {1}', String(g.target.need), baht(g.target.prize));
    return '';
  };
  /** One call refreshes the Me row and both prize banners. At most once a minute unless forced (opening Me forces it, as before). */
  const kxLoadWeek = (force = false) => {
    if (!force && Date.now() - kxWeekAt.current < 60_000) return;
    kxWeekAt.current = Date.now();
    kxRankingLite('all').then((r) => {
      setKxWeek(r); setKxWeekRank(r.me?.rank ?? null); setKxRankLine(kxTileLine(r));
      kxBoardSave(v5Uid, r);   // 28 Nov: the board opens with this at once (then refreshes itself)
      if (pushRankSeen(v5Uid, r.week_start, r.me?.rank, r.me?.rings)) pushOptInAsk('passed');   // 29 Nov: someone passed you on the board
      // the "This week" Rings on Me come from the same board (kr8_week_board), so the row and the banners never disagree
      setKxMe((m) => (m ? { ...m, week: r.me?.rings ?? 0, week_rank: r.me?.all_rank ?? null } : m));
    }).catch(() => { kxWeekAt.current = 0; });
  };
  const kxLoadSaved = () => kxSavedReels().then((rows) => { setKxSaved(rows || []); void signPosters((rows || []).slice(0, 3).map((x) => x.poster_path)); }).catch(() => setKxSaved((x) => x || []));
  // a visitor who came through a share link (/r/<short> → ?reel=…&so=<open id>): once signed in, tell the server who it was (own opens count 0)
  useEffect(() => { startOpenBeacon(); }, []);   // 0182: the share-link open counts only after 2 s of visible page
  const kxOpenRef = useRef<string | null>((() => { try { const v = new URLSearchParams(location.search).get('so'); return v && /^[0-9a-f-]{36}$/.test(v) ? v : null; } catch { return null; } })());
  useEffect(() => {
    if (!live || !v5Uid || !kxOpenRef.current) return;
    const id = kxOpenRef.current;
    kxOpenRef.current = null;
    void kxShareOpenSeen(id);
  }, [live, v5Uid]);   // eslint-disable-line react-hooks/exhaustive-deps
  // on open: marks today for the streak badge (no Rings), tells the member when a held code has arrived, and shows last week's result once
  const [kxReady, setKxReady] = useState(false);
  useEffect(() => {
    if (!live || !v5Uid || !v5Card) return;
    v5DeviceSeen(v5Uid);   // 0124: once a day, this phone's id (Fake Finder)
    const day = new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);
    const key = `kr8_checkin_${v5Uid}`;
    let seenDay = '';
    try { seenDay = localStorage.getItem(key) || ''; } catch { /* private mode */ }
    let dead = false;
    kxCheckin().then((c) => {
      if (dead) return;
      try { localStorage.setItem(key, day); } catch { /* private mode */ }
      let seen: string[] = [];
      try { seen = JSON.parse(localStorage.getItem('kr8_ready_seen') || '[]'); } catch { seen = []; }
      const fresh = (c.ready || []).filter((r) => !seen.includes(r.id));
      if (fresh.length) {
        setKxReady(true);
        const r = fresh[0];
        setTimeout(() => showToast(Lf('Your {0} code is ready', `${r.brand === 'grab' ? 'Grab' : r.brand === 'shopeepay' ? 'ShopeePay' : 'TrueMoney'} ฿${r.amount}`)), 1200);
        try { localStorage.setItem('kr8_ready_seen', JSON.stringify([...seen, ...fresh.map((x) => x.id)].slice(-50))); } catch { /* private mode */ }
      }
      // week close: the first open after Monday 00:00 shows the result once (top 10 only; winners get one-tap Claim)
      const res = c.result;
      if (res && res.rank <= 10) {
        const k = `kr8_result_seen_${v5Uid}`;
        let seenWeek = '';
        try { seenWeek = localStorage.getItem(k) || ''; } catch { /* private mode */ }
        if (seenWeek !== res.week) {
          try { localStorage.setItem(k, res.week); } catch { /* private mode */ }
          setKxResult(res);
          if (res.prize) {
            try { localStorage.setItem(`kr8_celeb_seen_${v5Uid}`, res.week); } catch { /* private mode */ }
            setTimeout(() => { if (!sheetRef.current) setKxCeleb({ mode: 'winner', week: res.week, top3: [] }); }, 700);
          } else setTimeout(() => { if (!sheetRef.current) setSheet('result'); }, 900);
        }
      }
      if (!(res && res.prize)) {
        // everyone else: once per closed week, fireworks + this week's Top 3
        kxTop3().then((t) => {
          if (!t || !t.week || !t.top?.length) return;
          const ck = `kr8_celeb_seen_${v5Uid}`;
          let seen = '';
          try { seen = localStorage.getItem(ck) || ''; } catch { /* private mode */ }
          if (seen === t.week) return;
          try { localStorage.setItem(ck, t.week); } catch { /* private mode */ }
          setTimeout(() => { if (!sheetRef.current) setKxCeleb({ mode: 'all', week: t.week, top3: t.top }); }, 1600);
        }).catch(() => undefined);
      }
      if ((c.prizes ?? 0) > 0) setKxReady(true);
      void seenDay;
    }).catch(() => undefined);
    return () => { dead = true; };
  }, [live, v5Uid, !!v5Card]);   // eslint-disable-line react-hooks/exhaustive-deps
  // places + TikTok for the Reels in the feed (one call per new batch)
  useEffect(() => {
    if (!live) return;
    const ids = feedItems.filter((f) => (f as { video?: string }).video && /^[0-9a-f-]{36}$/.test(f.id) && !(f.id in kxFeedX)).map((f) => f.id);
    if (!ids.length) return;
    let dead = false;
    kxFeedExtras(ids).then((rows) => {
      if (dead) return;
      setKxFeedX((prev) => {
        const next = { ...prev };
        for (const id of ids) next[id] = next[id] || { post_id: id, tiktok: null, places: [] };
        for (const r of rows || []) next[r.post_id] = r;
        return next;
      });
    }).catch(() => undefined);
    return () => { dead = true; };
  }, [live, feedItems]);   // eslint-disable-line react-hooks/exhaustive-deps
  // m461: the plan line on Reels (one call per new batch, signed in only)
  useEffect(() => {
    if (!live || !signedIn) return;
    const ids = feedItems.filter((f) => (f as { video?: string }).video && /^[0-9a-f-]{36}$/.test(f.id) && !(f.id in feedPlans)).map((f) => f.id).slice(0, 60);
    if (!ids.length) return;
    let dead = false;
    plansForPosts(ids).then((rows) => {
      if (dead) return;
      setFeedPlans((prev) => { const next = { ...prev }; for (const id of ids) if (!(id in next)) next[id] = null; for (const r of rows) if (r.post_id) next[r.post_id] = r; return next; });
    }).catch(() => undefined);
    return () => { dead = true; };
  }, [live, signedIn, feedItems]);   // eslint-disable-line react-hooks/exhaustive-deps
  // 0189: comment counts for the Reels in the feed (one call per new batch)
  useEffect(() => {
    if (!live) return;
    const ids = feedItems.filter((f) => (f as { video?: string }).video && /^[0-9a-f-]{36}$/.test(f.id) && !(f.id in commentInfo)).map((f) => f.id);
    if (!ids.length) return;
    let dead = false;
    v5CommentCounts(ids).then((rows) => {
      if (dead) return;
      setCommentInfo((prev) => {
        const next = { ...prev };
        for (const id of ids) next[id] = next[id] || { n: 0, off: false };
        for (const r of rows || []) next[r.post_id] = { n: r.n, off: r.off };
        return next;
      });
    }).catch(() => undefined);
    return () => { dead = true; };
  }, [live, feedItems]);   // eslint-disable-line react-hooks/exhaustive-deps
  const openComments = (id: string) => {
    if (!live || !/^[0-9a-f-]{36}$/.test(id)) return;
    setCommentsPost(id);
    setSheet('comments');
  };
  // ?place=<id> opens a place page; a member invite code (?ref=k00412) shows the friend's first name on the join sheet
  useEffect(() => {
    if (!live) return;
    try {
      const q = new URLSearchParams(location.search);
      const pid = q.get('place');
      // m253: a partner's QR sticker opens that place's own page (?place=<venue slug>&src=v_<slug>); a uuid = a Kring place
      if (pid && (/^[0-9a-f-]{36}$/.test(pid) || /^[a-z0-9-]{3,40}$/.test(pid))) kxOpenPlace(pid);
    } catch { /* ignore */ }
    const ref = v5StoredRef();
    if (/^k[0-9]{5,7}$/.test(ref)) kxRefName(ref).then((n) => { if (n) setKxInviter(n); }).catch(() => undefined);
  }, [live]);   // eslint-disable-line react-hooks/exhaustive-deps
  // did the member already have a card when the card sheet opened? (new card → "Card minted!")
  const v5CardWasRef = useRef<boolean>(false);
  useEffect(() => { if (sheet === 'v5card') v5CardWasRef.current = !!v5Card; }, [sheet]);   // eslint-disable-line react-hooks/exhaustive-deps
  // 16 Nov: Kring is for real people. A member whose card photo shows no clear face (helmet, fireworks, scenery, cartoon)
  // gets the card screen once per app session with "add a photo where your face is clearly visible". Checked on the phone.
  const [photoFix, setPhotoFix] = useState(false);
  const photoAskedRef = useRef(false);
  const photoWaitedRef = useRef(false);   // m477: had a waiting photo in this session
  useEffect(() => {
    if (!live || !v5Card) { setPhotoFix(false); return; }
    // 19 Nov: the founder's View-as-member mirror and the admin view never get pushed into the card screen
    if (mirrorActive() || adminViewRef.current) { setPhotoFix(false); return; }
    // m477: a waiting photo is not asked for again; after the face check, if it was not published, ask once for a new one
    if (v5Card.photo_wait) { photoWaitedRef.current = true; setPhotoFix(false); return; }
    if (v5Card.photo_redo) { photoWaitedRef.current = true; setPhotoFix(true); return; }
    const src = v5Card.photo || '';
    const key = 'kr8_dp_ok2:' + src.split('?')[0];   // 17 Nov: v2 = stricter check (old 'ok' marks are ignored)
    let ok = false;
    try { ok = !!src && localStorage.getItem(key) === '1'; } catch { /* ignore */ }
    // 0076: the card photo's face code (one person, one account), once per photo, in the background
    // 19 Nov fix5: the on-phone face code (1.3 MB face-api, heavy on cheap Androids) is retired: AWS keeps one face per member now
    const cardPrint = () => undefined;
    if (ok) { setPhotoFix(false); return afterStartIdle(cardPrint, FACE_IDLE_MS); }
    let gone = false;
    // K-006 (18 Nov): the photo check downloads and runs face-api (1.3 MB + model). It waits until the first screen is loaded and
    // the phone is idle, so the Feed / Board open fast; the result and the "add a clear face photo" screen are unchanged.
    const stop = afterStartIdle(() => { void (async () => {
      const v = src ? await checkProfilePhoto(src, { auto: true }) : 'none';
      if (gone) return;
      if (v === 'ok' || v === 'error') {
        if (v === 'ok') { try { localStorage.setItem(key, '1'); } catch { /* ignore */ } cardPrint(); }
        setPhotoFix(false);
        return;
      }
      setPhotoFix(true);
      if (!photoAskedRef.current && !photoWaitedRef.current) {
        photoAskedRef.current = true;
        setSheet((cur) => cur || 'v5card');
      }
    })(); }, src ? FACE_IDLE_MS : 0);
    return () => { gone = true; stop(); };
  }, [live, v5Card?.photo, !!v5Card?.photo_wait, !!v5Card?.photo_redo]);   // eslint-disable-line react-hooks/exhaustive-deps
  // m477: ask for the new photo only when nothing else is open (the face check screen is, when the answer arrives)
  useEffect(() => { if (photoFix && v5Card?.photo_redo && photoWaitedRef.current && !photoAskedRef.current && !sheet) { photoAskedRef.current = true; setSheet('v5card'); } }, [photoFix, sheet, v5Card?.photo_redo]);   // eslint-disable-line react-hooks/exhaustive-deps
  // K-006: the face check's consent screen or a prize claim is open → fetch face-api's code while the member reads
  // 19 Nov fix5: only the classic on-phone check needs face-api; with the server check on, nothing is downloaded
  useEffect(() => { if (sheet === 'verify' || sheet === 'claim') void import('./V5VerifyPick').then((m) => m.faceAwsFlag()).then((on) => { if (!on) prefetchFaceApi(); }).catch(() => undefined); }, [sheet]);
  const kxPostAt = (p?: PickedPlace) => {
    if (faceGateRef.current) { verifyFirstRef.current(); return; }   // 0093: face check first, no composer, no upload
    if (p) { setPostPlaces((prev) => (prev.some((x) => x.id === p.id) ? prev : [p, ...prev].slice(0, 2))); setPostArea((a) => a || p.kr_area || 'Bangkok'); }
    setTab('feed');
    setPostPhotoUrl('');
    setSheet('post');
    v5LogClient('reel_open', 'place');
  };
  const kxPostRef = useRef(kxPostAt); kxPostRef.current = kxPostAt;
  useEffect(() => {   // 23 Nov: Daily Card "Post a photo or Reel" → the composer
    const on = () => kxPostRef.current();
    window.addEventListener('kr8:post', on);
    return () => window.removeEventListener('kr8:post', on);
  }, []);
  // ───────── go-live build (15 Nov): Reel player, profile grid, tagged people, one-time coach marks ─────────
  const [goPlayer, setGoPlayer] = useState<{ reels: GoReel[]; start: number; viewProfile?: { id: string; name: string; photo: string | null } | null; title?: string } | null>(null);
  const [goOtherReels, setGoOtherReels] = useState<KxMemberReels | null>(null);
  const [goOtherGender, setGoOtherGender] = useState<string | null>(null);
  const [goMine, setGoMine] = useState<KxGridReel[] | null>(null);
  const [goMeTab, setGoMeTab] = useState<'reels' | 'saved'>('reels');
  const [goDealF, setGoDealF] = useState<'all' | 'perks' | 'trip'>('all');
  const [postPeople, setPostPeople] = useState<KxTagPerson[]>([]);
  const [goPeople, setGoPeople] = useState<Record<string, KxTagPerson[]>>({});
  const [coachSpot, setCoachSpot] = useState<CoachSpot | null>(null);
  const coachRef = useRef<CoachState>(newCoachState());
  const goLoadMine = () => { if (v5Uid) kxMemberReels(v5Uid).then((r) => { setGoMine(r.reels || []); if ((r.reels || []).some((x) => x.status === 'approved')) a2hsMoment('reel_approved'); }).catch(() => setGoMine((x) => x || [])); };
  const goOpenPlayer = (reels0: GoReel[], start: number, extra: { viewProfile?: { id: string; name: string; photo: string | null } | null; title?: string } = {}) => {
    if (!reels0.length) return;
    // 4 Dec: hearts stay as the member left them (likes made after this list loaded; Saved rows carry no like state → the Feed's)
    const known = (id: string) => { const f = feedItemsRef.current.find((x) => x.id === id); return f && typeof f.liked === 'boolean' ? { liked: f.liked, likes: f.likes || 0 } : null; };
    const reels = reels0.map((r) => withLike(r, known));
    setGoPlayer({ reels, start, ...extra });
    kxReelPeople(reels.map((r) => r.id)).then((rows) => {
      if (!rows || !rows.length) return;
      const m = new Map(rows.map((x) => [x.post_id, x.people]));
      setGoPlayer((cur) => (cur && cur.reels === reels ? { ...cur, reels: reels.map((r) => ({ ...r, people: m.get(r.id) || r.people })) } : cur));
    }).catch(() => undefined);
  };
  // 4 Dec (member report "Back closes the app"): screens on top of a tab are Back layers; Android Back (app) and browser Back close them first
  useBackLayer(!!goPlayer, () => setGoPlayer(null));
  useBackLayer(!!rrOpen, () => setRrOpen(null));
  useBackLayer(!!kxMathFor, () => setKxMathFor(null));
  useBackLayer(kxHow, () => setKxHow(false));
  useBackLayer(!!kxCeleb, () => setKxCeleb(null));
  useBackLayer(placeSearchOpen, () => setPlaceSearchOpen(false));
  useBackLayer(shareWin, () => setShareWin(false));
  // 5 Dec (Android QA #4): phone Back on Today's tasks (and these small sheets) closes the sheet, never Kring itself
  useBackLayer(!!faceIntro, () => setFaceIntro(null));
  useEffect(() => {
    if (!faceDue || fhOpen || fhBusy) return;
    if (faceIntro || sheet === 'verify') { setFaceDue(false); return; }   // the face check is already in front of them
    if (sheet || buildOpen || tab !== 'feed') return;
    if (!unvRef.current) return;   // verified, or the member number is still loading
    setFaceDue(false);
    setFaceIntro('joined');
  });
  // 4 Dec: the full-screen player (profile, New in Bangkok, ranking, saved) shows the comment icon too; its counts / off state load here
  useEffect(() => {
    if (!live || !goPlayer) return undefined;
    const ids = goPlayer.reels.map((r) => r.id).filter((id) => /^[0-9a-f-]{36}$/.test(id) && !(id in commentInfo));
    if (!ids.length) return undefined;
    let dead = false;
    v5CommentCounts(ids).then((rows) => {
      if (dead) return;
      setCommentInfo((prev) => {
        const next = { ...prev };
        for (const id of ids) next[id] = next[id] || { n: 0, off: false };
        for (const r of rows || []) next[r.post_id] = { n: r.n, off: r.off };
        return next;
      });
    }).catch(() => undefined);
    return () => { dead = true; };
  }, [live, goPlayer?.reels]);   // eslint-disable-line react-hooks/exhaustive-deps
  // Android app: Back = newest layer → Feed → (on the Feed) "Press Back again to exit"
  const toastRefBack = useRef<(m: string) => void>(() => undefined);
  toastRefBack.current = (m: string) => showToast(L(m));
  useEffect(() => initNativeBack(() => {
    if (closeTop()) return true;
    if (tabNowRef.current !== 'feed') { setTab('feed'); return true; }
    return false;
  }, () => toastRefBack.current('Press Back again to exit')), []);   // eslint-disable-line react-hooks/exhaustive-deps
  // 10 Dec (Play testers): the Play Store app is a TWA, where the Capacitor Back above never runs. One guard history step under the
  // app: Back on the Feed with nothing open shows the same hint first, a second Back leaves (playApp.ts initExitGuard).
  useEffect(() => initExitGuard({
    atRoot: () => openLayers() === 0 && tabNowRef.current === 'feed',
    hint: () => toastRefBack.current('Press Back again to exit'),
  }), []);   // eslint-disable-line react-hooks/exhaustive-deps
  // 10 Dec rate moment: leaving a chat where the other person replied (and I wrote too) is a happy moment (RateStrip decides)
  const threadMsgsRef = useRef<{ sender: string }[] | null>(null);
  const prevSheetRate = useRef(sheet);
  useEffect(() => {
    const was = prevSheetRate.current; prevSheetRate.current = sheet;
    if (was !== 'thread' || sheet === 'thread') return;
    const m = threadMsgsRef.current || [];
    if (m.some((x) => x.sender === 'them') && m.some((x) => x.sender === 'me')) rateMoment('reply');
  }, [sheet]);
  // ── Retention 10 (26 Nov): sheets and rows play Reels / open profiles through two window events (V5Ret10.tsx) ──
  const goOpenPlayerRef = useRef(goOpenPlayer); goOpenPlayerRef.current = goOpenPlayer;
  const openProfileR10 = useRef<(id: string) => void>(() => undefined);
  useEffect(() => {
    const play = (e: Event) => {
      const d = (e as CustomEvent<{ reels: R10Reel[]; start: number; title?: string }>).detail;
      if (!d || !d.reels || !d.reels.length) return;
      goOpenPlayerRef.current(d.reels.map((r) => ({ id: r.id, video_path: r.video_path, poster_path: r.poster_path, body: r.body ?? null, status: 'approved',
        likes: r.likes, liked: r.liked, saved: r.saved, mine: r.mine, author: { id: r.author_id, name: r.name, photo: null } })), d.start, { title: d.title });
    };
    const prof = (e: Event) => { const id = (e as CustomEvent<string>).detail; if (id) openProfileR10.current(id); };
    window.addEventListener(R10_PLAY, play); window.addEventListener(R10_PROFILE, prof);
    return () => { window.removeEventListener(R10_PLAY, play); window.removeEventListener(R10_PROFILE, prof); };
  }, []);
  const [b5Open, setB5Open] = useState(false);
  const [photoOpen, setPhotoOpen] = useState(false);
  const [photoIntro, setPhotoIntro] = useState(() => !photoIntroSeen());   // m242: one-time intro to the photo of the day
  // 30 Nov (re-audit build 4): opened through a rule button (How to win, FAQ, Connectors how-to) or a /rules deep link (?go=) → land on the task:
  // no one-time intros, coach marks or push/install asks this visit. Nothing is marked seen, so they come on the next normal open.
  const [ctaQuiet, setCtaQuiet] = useState(() => { try { return !!new URLSearchParams(location.search).get('go'); } catch { return false; } });
  const [attnBubble, setAttnBubble] = useState(false);
  useEffect(() => { const on = (e: Event) => setAttnBubble(!!(e as CustomEvent<boolean>).detail); window.addEventListener('kr8:attn-bubble', on); return () => window.removeEventListener('kr8:attn-bubble', on); }, []);
  useEffect(() => { const on = () => setPhotoOpen(true); window.addEventListener(PHOTO_OPEN, on); return () => window.removeEventListener(PHOTO_OPEN, on); }, []);
  const [f3Open, setF3Open] = useState(false);
  const [b5Tick, setB5Tick] = useState(0);
  const r10On = live && signedIn && !!v5Card && !adminView;
  /** r12: How to win action buttons → the real screen */
  /** 30 Nov: open the board on one tab (the board reads ?board= when it opens) */
  const openBoard = (b: 'weekly' | 'conn' | 'rising50') => {
    (window as unknown as { __kr8Board?: string }).__kr8Board = b === 'weekly' ? 'weekly' : b;   // read once by the board when it opens
    try { const u = new URL(window.location.href); u.searchParams.delete('board'); window.history.replaceState(window.history.state, '', u.toString()); } catch { /* ignore */ }
    setSheet(null); window.setTimeout(() => setSheet('ranking'), 0);
  };
  const htwActRef = useRef<(a: HtwAct) => void>(() => undefined);
  useEffect(() => {   // 30 Nov: rule lines inside other sheets (Connectors how-to, FAQ) lead to their task
    const f = (e: Event) => htwActRef.current((e as CustomEvent<string>).detail as HtwAct);
    window.addEventListener('kr8:htwgo', f);
    return () => window.removeEventListener('kr8:htwgo', f);
  }, []);
  const htwAct = (a: HtwAct, arg?: string | null) => {
    setCtaQuiet(true);
    if (a === 'tasks') { setSheet(null); setMeTasks(true); return; }
    if (a === 'top' || a === 'weekly') { openBoard('weekly'); return; }
    if (a === 'conn') { openBoard('conn'); return; }
    if (a === 'rising') { openBoard('rising50'); return; }   // 30 Nov (4c check): the race tab for everyone; older members see the invite line + button there
    if (a === 'vote') { setAskOpenThread(null); onbGo('vote'); return; }
    if (a === 'feed') { setSheet(null); setTab('feed'); pickFeedMode('reels'); return; }
    if (a === 'ask') {   // r13: open TODAY's question (newest Kring Team question in the live Ask feed) with the answer box, not the task's pick
      setSheet(null); setTab('feed'); pickFeedMode('ask');
      void askApi.feed().then((qs) => [...qs].filter((q) => q.by.official).sort((x, y) => (x.at < y.at ? 1 : -1))[0]?.id || qs[0]?.id || arg || null)
        .catch(() => arg || null)
        .then((id) => { if (id) { setAskAnswerFor(id); setAskOpenThread(id); } });
      return;
    }
    if (a === 'invite') { setSheet(null); window.dispatchEvent(new Event('kr8:conninvite')); return; }
    if (a === 'share') { if (arg) void kxShareReelId(arg); return; }
    if (a === 'photo') { setSheet(null); openPhotoSheet(); return; }
    if (a === 'reel') { setSheet(null); kxPostAt(); }
  };
  htwActRef.current = (a) => htwAct(a);
  const extra10 = extraStore.use(r10On);
  const b5Row10 = b5Store.use(r10On);
  useEffect(() => {   // the 5pm banner opens at 17:00 Bangkok even if the app was opened before
    if (!r10On) return undefined;
    const t = setInterval(() => {
      const h = Number(new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hourCycle: 'h23', timeZone: 'Asia/Bangkok' }).format(new Date()));
      if (h >= 16 && h < 19) { void extraStore.refresh(); void b5Store.refresh(); }
    }, 5 * 60_000);
    return () => clearInterval(t);
  }, [r10On]);
  const b5BanOn = r10On && tab === 'feed' && feedMode === 'reels' && !sheet && !!extra10 && !extra10.gated && !!extra10.b5?.open && !extra10.b5?.clip && !b5Hidden(extra10.day || '');
  void b5Tick;
  // ── retention push, Feed part (25 Nov): "New in Bangkok" row + Ask BKK vote cards (feedRet.tsx, m212) ──
  const [newFaces, setNewFaces] = useState<NewFace[]>([]);
  const [voteCards, setVoteCards] = useState<VoteCard[]>([]);
  const [voteDone, setVoteDone] = useState<Record<string, { pick: string; r: VoteResult }>>({});
  const [voteBusy, setVoteBusy] = useState<Record<string, string>>({});
  useEffect(() => {
    if (!live || !signedIn || adminView) { setNewFaces([]); setVoteCards([]); return undefined; }
    let dead = false;
    const load = () => {
      feedNewFaces().then((x) => { if (!dead) setNewFaces(x); }).catch(() => undefined);
    };
    load();
    // vote cards: once per visit (a card the member votes on stays in place with its result)
    feedVoteCards().then((x) => { if (!dead) setVoteCards(x); }).catch(() => undefined);
    const t = setInterval(load, 10 * 60_000);
    return () => { dead = true; clearInterval(t); };
  }, [live, signedIn, adminView]);
  // 16 Dec (founder): People stories (members' approved photo posts, 48 h); refreshed when People opens
  const [pplStories, setPplStories] = useState<StoryMember[]>([]);
  const [pplStoryGroups, setPplStoryGroups] = useState<StoryGroup[]>([]);
  const loadStoryGroups = () => { peopleStoryGroups().then(setPplStoryGroups).catch(() => undefined); };
  // m461 (17 Dec): Plan chip draft for the New Reel composer, plans on Feed Reels, Today near you (People)
  const [planDraft, setPlanDraft] = useState<PlanDraft>(() => newPlanDraft());
  const [feedPlans, setFeedPlans] = useState<Record<string, PlanCard | null>>({});
  const [todayData, setTodayData] = useState<TodayList | null>(null);
  const loadToday = () => { todayList(null).then(setTodayData).catch(() => undefined); };
  // 17 Dec (m458): the Go-together GROUP SCREEN. Opens after a join, from the group bubble / People title, or from a notification (?gogroup=<slug>)
  const [grpOpen, setGrpOpen] = useState<{ slug: string; fresh: boolean } | null>(null);
  const grpUrl = useRef<string | null>((() => { try { const s = new URLSearchParams(window.location.search).get('gogroup'); return s && /^[a-z0-9-]{3,61}$/.test(s) ? s : null; } catch { return null; } })());
  const grpFresh = useRef<boolean>((() => { try { return new URLSearchParams(window.location.search).get('fresh') === '1'; } catch { return false; } })());
  const openGroup = (slug: string, fresh = false) => { if (/^[a-z0-9-]{3,61}$/.test(slug)) { setGrpOpen({ slug, fresh }); loadStoryGroups(); } };
  // 17 Dec fix #3: the group screen is one Back layer (phone Back closes it; the tab underneath stays as it was)
  useBackLayer(!!grpOpen, () => setGrpOpen(null));
  // 17 Dec: while the group screen is open its link stays in the address bar (?gogroup=<slug>), so a refresh reopens it
  useEffect(() => {
    if (!grpOpen) return;
    try {
      const u = new URL(window.location.href);
      if (u.searchParams.get('gogroup') !== grpOpen.slug || u.searchParams.has('fresh')) {
        u.searchParams.set('gogroup', grpOpen.slug); u.searchParams.delete('fresh');
        window.history.replaceState(window.history.state, '', u.pathname + u.search + u.hash);
      }
    } catch { /* ignore */ }
  }, [grpOpen]);
  useEffect(() => {
    if (!live || !signedIn || !v5Card || !grpUrl.current) return;
    const s = grpUrl.current; grpUrl.current = null;
    try { const u = new URL(window.location.href); u.searchParams.delete('gogroup'); u.searchParams.delete('fresh'); window.history.replaceState(null, '', u.pathname + u.search + u.hash); } catch { /* ignore */ }
    setGrpOpen({ slug: s, fresh: grpFresh.current });
  }, [live, signedIn, v5Card]);   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    // 18 Dec: groups + Today also lead the Feed's "New in Bangkok" row, so they load on Feed too (member stories: People only)
    if (!live || !signedIn || adminView || (tab !== 'people' && tab !== 'feed')) return;
    let dead = false;
    if (tab === 'people') peopleStories().then((x) => { if (!dead) setPplStories(x); }).catch(() => undefined);
    peopleStoryGroups().then((x) => { if (!dead) setPplStoryGroups(x); }).catch(() => undefined);
    todayList(null).then((x) => { if (!dead) setTodayData(x); }).catch(() => undefined);   // m461: Today near you
    return () => { dead = true; };
  }, [live, signedIn, adminView, tab]);
  // 23 Dec (guest entry): guests get the Today ring, board and tools too. Invite visits stay as they were.
  const guestCold = live && v5AuthReady && !signedIn && !v5Uid && coldRef.current && !adminView && !adminWantedRef.current && !mirrorActive();
  useEffect(() => {
    if (!guestCold || (tab !== 'people' && tab !== 'feed')) return undefined;
    let dead = false;
    todayListGuest().catch(() => null).then((x) => { if (!dead) setTodayData(guestTodayOf(x)); });
    return () => { dead = true; };
  }, [guestCold, tab]);
  useEffect(() => { if (live && tab === 'deals' && !adminViewRef.current) featureOpen('treasure_tab'); }, [live, tab]);
  // 26 Dec (audit release 1): count the first open of each tab, feed mode and sheet in a visit, and a tapped outside message. Nothing on screen changes.
  useEffect(() => { if (live && !adminViewRef.current) featureOnce(`tab_${tab}`); }, [live, tab]);
  useEffect(() => { if (live && tab === 'feed' && !adminViewRef.current) featureOnce(`feed_${feedMode}`); }, [live, tab, feedMode]);
  // demo build only (pictures for the founder): ?steps=msg,vote sets what is left today
  useEffect(() => { if (!import.meta.env.VITE_RV_DEMO) return; try { const q = new URLSearchParams(location.search).get('steps'); if (q) setMyNext({ day: '', steps: q.split(',').filter(Boolean), unread: 1, voted: false, luck: false, days: 0 }); } catch { /* ignore */ } }, []);
  // 26 Dec (audit release 2): ask the account what is left today each time the Soi opens, so the birds speak from this member's own day
  useEffect(() => { if (import.meta.env.VITE_RV_DEMO || !live || !signedIn || tab !== 'feed' || feedMode !== 'soi') return; let on = true; void kxMyNext().then((r) => { if (on && r) setMyNext(r); }); return () => { on = false; }; }, [live, signedIn, tab, feedMode]);
  useEffect(() => { if (live && sheet && !adminViewRef.current && /^[a-z0-9]{2,14}$/i.test(sheet)) featureOnce(`sheet_${sheet.toLowerCase()}`); }, [live, sheet]);
  useEffect(() => { if (!live || adminViewRef.current) return; const n = BOOT_MSG || msgKindOf(typeof location !== 'undefined' ? location.search : ''); if (n) featureOnce('msg_open', n); }, [live]);
  /** m461: "Make a plan" / "Make it a plan" (Today card) -> the New Reel composer with the Plan chip on (place + time from the pick) */
  const openPlanComposer = (d: PlanDraft | null) => {
    if (faceGateRef.current) { verifyFirstRef.current(); return; }
    setPlanDraft(d || { ...newPlanDraft(), on: true });
    setPostPhotoUrl('');
    setSheet('post');
    v5LogClient('reel_open', d ? 'today_pick' : 'today_plan');
  };
  const guestPlan = (d: PlanDraft | null) => { gateWhy('post'); requireSignInForAction(() => openPlanComposer(d)); };
  /** m461: Join on a plan (Feed line) = join its go-together group, then the group screen */
  const joinPlan = async (c: PlanCard) => {
    if (unvRef.current) { setVerifyMode('me'); setSheet('verify'); return; }
    try {
      await planJoin(c);
      setFeedPlans((m) => { const n = { ...m }; for (const k of Object.keys(n)) if (n[k]?.slug === c.slug) n[k] = { ...n[k]!, joined: true, going: n[k]!.going + 1 }; return n; });
      openGroup(c.slug, true);
    } catch (e) {
      if (/KR8_NEED_FACE/.test(String((e as { message?: string })?.message || ''))) { setVerifyMode('me'); setSheet('verify'); return; }
      showToast(planErr(lang === 'th', e));
    }
  };
  const openNewFaceReel = (i: number) => {
    const reels = newFaces.filter((f) => f.k === 'reel' && f.video_path && f.poster_path);
    if (i < 0 || !reels.length) return;
    v5LogClient('newfaces_open', 'reel');
    // the member's photo as the Feed already has it (the row itself sends none: photos are large)
    const photoOf = (uid: string): string | null => {
      const it = feedItems.find((x) => (x as V5FeedItem).authorId === uid && !!x.av && !x.av.startsWith('data:image/svg') && x.av !== x.img && x.av !== x.poster);
      return it ? (it.av as string) : null;
    };
    goOpenPlayer(reels.map((f) => ({ id: f.id, video_path: f.video_path as string, poster_path: f.poster_path as string, body: f.body, status: 'approved',
      likes: f.likes || 0, liked: !!f.liked, saved: !!f.saved, mine: f.mine, author: { id: f.author_id, name: f.name, photo: photoOf(f.author_id) } })), Math.min(i, reels.length - 1),
      { title: L('New in Bangkok 👋') });
  };
  const pickVote = (card: VoteCard, answer: string) => {
    if (voteDone[card.id] || voteBusy[card.id]) return;
    if (adminViewRef.current) { adminNoRef.current(); return; }
    gateWhy('vote');
    requireSignInForAction(() => {
      setVoteBusy((b) => ({ ...b, [card.id]: answer }));
      try { navigator.vibrate?.(12); } catch { /* no haptics */ }
      feedVote(answer)
        .then((r) => setVoteDone((d) => ({ ...d, [card.id]: { pick: answer, r } })))
        .catch((e) => showToast(v5Msg(e)))
        .finally(() => setVoteBusy((b) => { const n = { ...b }; delete n[card.id]; return n; }));
    });
  };
  const nfOn = (guestCold && !!todayData) || live && signedIn && !adminView && (newFaces.length > 0 || !!b5Row10?.items?.length || pplStoryGroups.length > 0 || !!todayData?.picks?.length);
  // The row floats over the top of the Feed (not inside one slide: the signed-in feed can land a few Reels down when it
  // replaces the first one). It slides away once the member swipes on, and comes back at the top.
  const [nfAway, setNfAway] = useState(false);
  useEffect(() => {
    const el = feedScrollRef.current;
    if (!el || !nfOn) return undefined;
    let base: number | null = null;
    const down = () => { base = el.scrollTop; };
    const onScroll = () => {
      if (el.scrollTop < 40) { setNfAway(false); return; }
      if (base !== null && Math.abs(el.scrollTop - base) > 60) setNfAway(true);
    };
    el.addEventListener('touchstart', down, { passive: true });
    el.addEventListener('wheel', down, { passive: true });
    el.addEventListener('pointerdown', down, { passive: true });
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      el.removeEventListener('touchstart', down); el.removeEventListener('wheel', down);
      el.removeEventListener('pointerdown', down); el.removeEventListener('scroll', onScroll);
    };
  }, [nfOn, feedSettled, feedItems.length]);
  const nfShow = nfOn && !nfAway && tab === 'feed' && feedMode === 'reels' && !postedShare;   // Retention 10: never stacked under the share pill
  /** after every VOTE_EVERY-th slide, the next Ask BKK vote card (each card once; none for guests / admin view) */
  const withVoteCards = (slides: React.ReactNode[]): React.ReactNode[] => {
    if (!voteCards.length || !live || !signedIn || adminView) return slides;
    const out: React.ReactNode[] = [];
    let k = 0;
    slides.forEach((el, i) => {
      out.push(el);
      if ((i + 1) % VOTE_EVERY === 0 && k < voteCards.length && i < slides.length - 1) {
        const c = voteCards[k++];
        out.push(<VoteSlide key={`vote-${c.id}`} L={L} lang={lang} card={c} result={voteDone[c.id] || null} busy={voteBusy[c.id] || null}
          onPick={(a) => pickVote(c, a)} onOpen={() => { setAskOpenThread(c.id); pickFeedMode('ask'); }} />);
      }
    });
    return out;
  };
  /** Admin view: the Reels waiting for review, in the same full-screen player, each marked "in review" (like / save / share off). */
  const openPendingReels = async () => {
    try {
      const rows = await v5AdminPendingReels();
      if (!rows.length) { showToast(L('No Reels waiting for review')); return; }
      goOpenPlayer(rows.map((r) => ({ id: r.id, video_path: r.video_path, poster_path: r.poster_path, body: r.body, status: 'pending',
        author: { id: r.author_id, name: r.author_name, photo: null } })), 0, { title: L('Waiting for review') });
    } catch (e) {
      showToast(v5Msg(e));
    }
  };
  const goIsMine = (id: string) => !!goPlayer?.reels.find((r) => r.id === id)?.mine;
  const goLike = (id: string): Promise<{ liked: boolean; likes: number } | null> => new Promise((done) => {
    if (adminViewRef.current) { adminNoRef.current(); done(null); return; }
    if (goIsMine(id)) { showToast(L('That’s your own Reel.')); done(null); return; }
    let ran = false;
    gateWhy('like');
    if (!v5Uid) keepPendingAct('like', id);
    requireSignInForAction(() => {
      ran = true;
      v5ToggleLike(id).then((r) => { patchFeed(id, { liked: r.liked, likes: r.likes }); rememberLike(id, r.liked, r.likes); done(r); if (r.liked) { unvLiked(); alertsMoment('first'); } }).catch((e) => { showToast(v5Msg(e)); done(null); });
    });
    if (!ran) { if (v5Uid) setGoPlayer(null); done(null); }
  });
  const goSave = (id: string): Promise<boolean | null> => new Promise((done) => {
    if (adminViewRef.current) { adminNoRef.current(); done(null); return; }
    let ran = false;
    gateWhy('save');
    if (!v5Uid) keepPendingAct('save', id);
    requireSignInForAction(() => {
      ran = true;
      v5ToggleSave(id).then((on) => {
        setSavedIds((prev) => ({ ...prev, [id]: on }));
        showToast(on ? L('Saved to Me') : L('Removed from Saved'));
        void kxLoadSaved();
        done(on);
      }).catch((e) => { showToast(v5Msg(e)); done(null); });
    });
    if (!ran) { if (v5Uid) setGoPlayer(null); done(null); }
  });
  /** Ranking: tap a member → their best Reel of the week, full screen, with "View profile". No Reel this week → their profile. */
  const goOpenBest = async (id: string) => {
    try {
      const [mr, p] = await Promise.all([kxMemberReels(id), v5Profile(id)]);
      const ok = mr.reels.filter((r) => r.status === 'approved');
      const best = ok.find((r) => r.id === mr.best);
      if (!best) { void openProfile(id); return; }
      const author = { id, name: p.first_name, photo: p.photo, handle: p.ig_handle };
      const rest = ok.filter((r) => r.id !== best.id && r.this_week).sort((a, b) => b.rings - a.rings);
      goOpenPlayer([best, ...rest].map((r) => gridToGo(r, author, id === v5Uid)), 0, { viewProfile: { id, name: p.first_name, photo: p.photo } });
    } catch { void openProfile(id); }
  };
  const coachTry = (due: CoachKey[], find: (k: CoachKey) => { el: Element | null | undefined; text: string }) => {
    if (!live || coachSpot || ctaQuiet || firstRunOn()) return;   // onboarding v2: no coach bubble before the first hello
    const st = coachRef.current;
    const key = coachPick(st, due.filter((k) => coachDue(st, k, { sheetOpen: false, onScreen: false })));
    if (!key) return;
    const { el, text } = find(key);
    const r = el?.getBoundingClientRect();
    if (!r || !r.width || !r.height) return;
    const root = document.querySelector('.v8-app-root')?.getBoundingClientRect();
    // marked as seen when the member closes it (below), so a mark that a sheet covered straight away shows again next time
    if (!takeOpenSlot('coach')) return;   // 15 Dec: another tip or sheet already showed this open: this one waits for the next open
    setCoachSpot({ key, rect: { x: r.left - (root?.left || 0), y: r.top, w: r.width, h: r.height }, text });
  };
  useEffect(() => {
    if (live && v5Uid && v5Card) void coachSync(coachRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [live, v5Uid, !!v5Card]);
  // which profile-builder steps this member already finished (kr8_coach_state); never blocks anything
  useEffect(() => {
    if (!(live && v5Uid && v5Card)) { setCoachDone(null); return; }
    let on = true;
    kxCoachState().then((k) => { if (on) setCoachDone((p) => [...new Set([...(k || []), ...(p || [])])]); }).catch(() => { if (on) setCoachDone((p) => p || []); });
    return () => { on = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [live, v5Uid, !!v5Card]);
  // a sheet that opens by itself (week result, sign-in…) always wins over a feed coach mark: the mark steps aside, unseen
  useEffect(() => {
    if (sheet && coachSpot && (coachSpot.key === 'save' || coachSpot.key === 'post')) setCoachSpot(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sheet]);
  const goSessionN = useMemo(() => {
    try { const n = Number(localStorage.getItem('kr8_sessions') || '0') + 1; localStorage.setItem('kr8_sessions', String(n)); return n; } catch { return 1; }
  }, []);
  // Feed coach marks: Save on the first Reel (mark 1); from the second visit, "+" for members with no Reel yet (mark 2)
  useEffect(() => {
    if (!live || !v5Card || tab !== 'feed' || sheet || goPlayer || coachSpot) return;
    let t = 0;
    const tryCoach = () => {
      if (sheetRef.current || document.querySelector('.kx-page, .go-page, .v8-sheet, .kx-shbg')) return;
      // 20 Nov: never on top of the daily check-in toast: wait until it is gone, then show the tip
      if (document.querySelector('.dt-toast')) { t = window.setTimeout(tryCoach, 1500); return; }
      const slides = [...document.querySelectorAll<HTMLElement>('#s-feed .slide.has-reel')];
      const cur = slides.find((el) => { const r = el.getBoundingClientRect(); return r.top > -80 && r.top < window.innerHeight / 2; });
      const due: CoachKey[] = [];
      if (FEED_TOP_BAR && goSessionN >= 2 && kxMe && kxMe.has_reel === false) due.push('post');   // the + only exists with the top bar
      if (cur?.querySelector('[data-act="save"]')) due.push('save');
      coachTry(due, (k) => (k === 'post'
        ? { el: document.querySelector('#s-feed .kp-plus'), text: L('Post your first Reel here') }
        : { el: cur?.querySelector('[data-act="save"]'), text: Lf('A save gives {0} 3 Rings. A like gives 1.', cur?.querySelector('.reel-author')?.textContent?.trim().split(/\s/)[0] || L('the poster')) }));
    };
    t = window.setTimeout(tryCoach, 2600);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [live, !!v5Card, tab, sheet, !!goPlayer, feedItems.length, kxMe?.has_reel]);
  // "with @name" under Reels in the feed (one call per new batch)
  useEffect(() => {
    if (!live) return;
    const ids = feedItems.filter((f) => (f as { video?: string }).video && /^[0-9a-f-]{36}$/.test(f.id) && !(f.id in goPeople)).map((f) => f.id);
    if (!ids.length) return;
    let dead = false;
    kxReelPeople(ids).then((rows) => {
      if (dead) return;
      setGoPeople((prev) => { const next = { ...prev }; for (const id of ids) next[id] = next[id] || []; for (const r of rows || []) next[r.post_id] = r.people; return next; });
    }).catch(() => undefined);
    return () => { dead = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [live, feedItems]);
  const [followFor, setFollowFor] = useState<{ user: string; name: string; counts: [number, number]; initial: 'followers' | 'following' } | null>(null);
  const [activityRows, setActivityRows] = useState<V5Activity[] | null>(null);
  const [activityUnread, setActivityUnread] = useState(false);
  const [askTot, setAskTot] = useState(false);   // 26 Dec: Ask BKK opens on its This or That side once
  const [myNext, setMyNext] = useState<KxNext | null>(null);   // 26 Dec (audit release 2): what this member has left to do today
  const [activitySeenAt, setActivitySeenAt] = useState('');
  const [followBusy, setFollowBusy] = useState(false);
  const [verifyPending, setVerifyPending] = useState(false);
  // 0093 face gate (client copy): gated = not verified AND member_no > FACE_GATE_AFTER_NO AND not ghost.
  const [faceOkNow, setFaceOkNow] = useState(false);   // passed the check in this visit
  const [myMemberNo, setMyMemberNo] = useState<number | null>(null);
  useEffect(() => {
    if (!FACE_GATE_ON || !live || !v5Uid || !v5Card || v5Card.verified) { setMyMemberNo(null); return; }
    let on = true;
    kxCardExtras().then((x) => { if (on) setMyMemberNo(x?.member_no ?? null); }).catch(() => undefined);
    return () => { on = false; };
  }, [live, v5Uid, !!v5Card, v5Card?.verified]);   // eslint-disable-line react-hooks/exhaustive-deps
  const [langOpen, setLangOpen] = useState(false);
  const [legalOpen, setLegalOpen] = useState(false);
  // 16 Dec (founder): "Analytics & error reports" switch in Settings (default ON; OFF = existing opt-out)
  const [analyticsOn, setAnalyticsOn] = useState(() => getConsent() !== 'no');
  const toggleAnalytics = () => {
    const on = !analyticsOn;
    setAnalyticsOn(on);
    setConsent(on ? 'ok' : 'no');
    if (!on) { blockInsights(); stopSentry(); }
  };
  // 0184: Settings → Privacy → who can see my followers & following
  const [listsOpen, setListsOpen] = useState(false);
  const [listsBusy, setListsBusy] = useState(false);
  const setListsPrivate = async (on: boolean) => {
    if (listsBusy) return;
    setListsBusy(true);
    try { const v = await v5SetListsPrivate(on); setMeProfile((p) => (p ? { ...p, lists_private: v } : p)); setListsOpen(false); showToast(L('Saved')); }
    catch (e) { showToast(v5Msg(e)); }
    finally { setListsBusy(false); }
  };
  // 0183 batch: the card editor opens the interests sheet on top of itself (the editor keeps what was typed)
  const [cardInterests, setCardInterests] = useState(false);
  const signPosters = async (paths: string[]) => {
    if (!paths.length) return;
    try {
      const m = await import('./v5Reel');
      const signed = await m.signReelPaths(paths);
      setMePosters((prev) => ({ ...prev, ...signed }));
    } catch {
      // posters stay blank
    }
  };
  const rankOf = async (uid: string): Promise<number | null> => {
    try {
      const rows = await v5Top10('today');
      return rows.find((r) => r.user_id === uid)?.rank ?? null;
    } catch {
      return null;
    }
  };
  // m477: the selfie just checked becomes the card photo, only on the member's tap: the normal card save with exactly that string
  const refreshCard = () => v5Me().then(v5ApplyMe).catch(() => undefined);
  const selfieOffer = {
    ask: gin(lang).selfieAsk, use: gin(lang).selfieUse, other: gin(lang).selfieOther,
    onUse: async (photo: string) => {
      const c = v5Card;
      if (!c) return;
      await v5SaveCard({ first_name: c.first_name, langs: c.langs, bio: c.bio || '', area: c.area, who: c.who, photo, age_ok: true });
      await kxNotePhotoCheck(true).catch(() => undefined);
      try { localStorage.setItem('kr8_dp_ok2:' + photo, '1'); } catch { /* the background photo check just runs once more */ }
      await refreshCard();
    },
  };
  const loadMe = async () => {
    if (!live || !v5Uid || !v5Card) return;
    try {
      const p = await v5Profile();
      setMeProfile(p);
      void signPosters(p.reels.map((r) => r.poster_path));
      if (pushLikesSeen(v5Uid, p.likes)) { pushOptInAsk('like'); winEmit({ kind: 'liked' }); }   // 29 Nov: the first like this phone has seen arrive
      kxCardExtras().then(setKxMe).catch(() => undefined);
      kxLoadWeek(true);
      void kxLoadSaved();
      goLoadMine();
      setMeRank(await rankOf(p.user_id));
      if (!p.verified) v5MyVerification().then((v) => setVerifyPending(v?.status === 'pending')).catch(() => undefined);
    } catch {
      // keep what is on screen
    }
    try {
      const a = await v5Activity();
      setActivityRows(a);
      const seen = await seenRead();   // 26 Dec: the later of this phone's copy and the account's copy
      setActivityUnread(!!a.length && isUnseen(a[0].at, seen));
      void signPosters(a.map((x) => x.poster_path || '').filter(Boolean));
    } catch {
      // no activity yet
    }
  };
  // 0081 asked every member ONCE (a pop-up 6 s after opening) to do the 3-second check. 0111 (founder 18 Nov): no pop-ups; the face
  // check is only needed to claim a prize, so the gentle row on Me ("Verify your face in 10 seconds") and the claim screen ask instead.
  // A ?open=verify link still opens the check.
  useEffect(() => {
    if (!live || !v5Uid || !v5Card?.photo || adminViewActive()) return;
    let t = 0;
    try { if (new URLSearchParams(location.search).get('open') === 'verify') t = window.setTimeout(() => { if (!sheetRef.current && !document.getElementById('termsDlg')) { setVerifyMode('me'); setSheet('verify'); } }, 1500); } catch { /* ignore */ }
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [live, v5Uid, !!v5Card?.photo]);
  // 8 Dec QA (demo builds only): ?demo_state=inapp opens the sign-in sheet (with "Trouble signing in?"), ?demo_state=camdenied opens the face check with the camera refused
  useEffect(() => {
    if (import.meta.env.VITE_RV_DEMO !== '1') return undefined;
    let st = ''; try { st = new URLSearchParams(location.search).get('demo_state') || ''; } catch { /* ignore */ }
    if (st !== 'inapp' && st !== 'camdenied') return undefined;
    const t = window.setTimeout(() => { if (st === 'inapp') setSheet('signin'); else { setVerifyMode('me'); setSheet('verify'); } }, 3000);
    return () => clearTimeout(t);
  }, []);   // eslint-disable-line react-hooks/exhaustive-deps
  // 0138: the traveller-check ding opens /app/?tab=me&open=traveller → the card screen with the traveller page on top
  const [travDeep, setTravDeep] = useState(false);
  useEffect(() => {
    if (!live || !v5Uid || !v5Card || adminViewActive()) return;
    let t = 0;
    try { if (new URLSearchParams(location.search).get('open') === 'traveller') t = window.setTimeout(() => { if (!sheetRef.current) { setTravDeep(true); setSheet('v5card'); } }, 900); } catch { /* ignore */ }
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [live, v5Uid, !!v5Card]);
  useEffect(() => {
    if (live && v5Uid && v5Card && tab === 'me') void loadMe();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [live, v5Uid, !!v5Card, tab, v5Card?.first_name, v5Card?.photo]);
  // r14: once per app open, Me offers notifications to a member who has posted (the sheet checks 3 days, permission and first open)
  const optInMeRef = useRef(false);
  useEffect(() => {
    if (optInMeRef.current || !live || !signedIn || !v5Uid || !v5Card || tab !== 'me') return;
    if (!((goMine?.length || 0) > 0 || (photoStoreOf(v5Uid).get()?.length || 0) > 0)) return;
    optInMeRef.current = true;
    pushOptInAsk('me');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [live, signedIn, v5Uid, !!v5Card, tab, goMine]);
  // 16 Nov prize banner: the week is fetched once signed in, again when the app comes back to the front or the Feed is opened
  // (at most once a minute), and every 5 minutes while the app is on screen, so the Rings on the banner stay current.
  useEffect(() => {
    if (!live || !v5Uid || !(v5Card || adminView)) { setKxWeek(null); kxWeekAt.current = 0; return; }
    kxLoadWeek(true);
    const vis = () => { if (document.visibilityState === 'visible') kxLoadWeek(); };
    document.addEventListener('visibilitychange', vis);
    const id = window.setInterval(() => { if (document.visibilityState === 'visible') kxLoadWeek(); }, 300000);
    return () => { document.removeEventListener('visibilitychange', vis); window.clearInterval(id); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [live, v5Uid, !!v5Card, adminView]);
  useEffect(() => { if (live && v5Uid && (v5Card || adminView) && tab === 'feed') kxLoadWeek(); }, [tab]);   // eslint-disable-line react-hooks/exhaustive-deps
  // 28 Nov: while Me (with the board orb) is open, get the board ready in the quiet moment after Me has drawn: the board's code
  // and the top 10 photos (once per phone; kept small). Opening the board then shows everything at once.
  const kxTop10Key = (kxWeek?.rows || []).slice(0, 10).map((r) => r.user_id + (r.pv || '')).join(',');
  useEffect(() => {
    if (tab !== 'me' || !r10On || !kxWeek) return;
    const t = window.setTimeout(() => {
      void import('./V5KxRanking').catch(() => undefined);
      void ensureBoardPhotos((kxWeek.rows || []).slice(0, 10));
    }, 1500);
    return () => window.clearTimeout(t);
  }, [tab, r10On, kxTop10Key]);   // eslint-disable-line react-hooks/exhaustive-deps
  // 17 Nov "Your next step": the one thing to do next (Feed pill + top of Me), from my Reels, prizes, claims and verified.
  // Reels + rewards load quietly once signed in, and again when Feed / Me opens (at most once a minute).
  const [nextHideTick, setNextHideTick] = useState(0);
  const nextAt = useRef(0);
  useEffect(() => {
    if (!live || !v5Uid || !v5Card || (tab !== 'feed' && tab !== 'me')) return;
    if (Date.now() - nextAt.current < 60_000) return;
    nextAt.current = Date.now();
    if (tab === 'feed' || goMine === null) goLoadMine();
    kxMyRewards().then(setKxRewards).catch(() => { nextAt.current = 0; });
    if (!v5Card.verified && !meProfile?.verified) v5MyVerification().then((v) => setVerifyPending(v?.status === 'pending')).catch(() => undefined);
  }, [live, v5Uid, !!v5Card, tab]);   // eslint-disable-line react-hooks/exhaustive-deps
  const nextStep = (() => {
    if (!live || !signedIn || !v5Uid || adminView) return null;
    const s = pickNextStep({
      hasCard: !!v5Card, reels: goMine, prizes: kxRewards?.prizes ?? null, claims: kxRewards?.claims ?? null,
      verified: !!(meProfile?.verified || v5Card?.verified), verifyPending,
      foundingLeft: kxRewards?.founding_left ?? kxMe?.founding_left ?? 0, foundingThb: kxMe?.founding_thb ?? 100,
      rings: kxWeek?.me?.rings ?? kxMe?.week ?? 0, floor: kxWeek?.floor || kxRewards?.floor || 25,
      topPrize: kxWeek?.prizes?.[0] || kxRewards?.ladder?.[0] || null,
    });
    void nextHideTick;
    return s && !nextStepHidden(v5Uid, s.kind) ? s : null;
  })();
  // K-006 (18 Nov) kept an empty space on Me while the next step loaded; 19 Nov (Me A): Me shows only action steps, so no space is held.
  const nextGo = (where: 'feed' | 'me') => {
    const s = nextStep;
    if (!s) return;
    if (s.kind === 'reel' || s.kind === 'retry') kxPostAt();
    else if (s.kind === 'claim' && s.prize) { setKxPrizeSel(s.prize); void kxLoadRewards(); setSheet('claim'); }
    else if (s.kind === 'verify') setSheet('verify');
    else if (s.kind === 'climb') { if (where === 'feed') setTab('me'); setSheet('ranking'); }
  };
  /** 15 Dec: a first-Reel idea chip → the usual composer with the idea in the caption (editable) */
  const pickFirstIdea = (text: string, id: string) => { v5LogClient('first_idea', id); setPostCaption(text); kxPostAt(); };
  const nextHide = () => { if (nextStep) { hideNextStep(v5Uid, nextStep.kind); setNextHideTick((n) => n + 1); } };
  // ── m214/m216 first-visit steps (first 3 days): 1 This-or-That vote · 1 Ask BKK answer · 3 Reel likes · first clip → "Bangkok Local ✓" tag (no Rings) ──
  const onb = useOnb(live && signedIn && v5Card && !adminView ? v5Uid : '');
  const [onbTick, setOnbTick] = useState(0);
  void onbTick;
  const onbOn = live && signedIn && !!v5Card && !adminView && onbActive(onb, v5Uid);
  const onbFeed = onbOn && !!onb && feedMode === 'reels' && tab === 'feed' && !sheet && !buildOpen && !faceIntro && !postedShare && !firstRun;
  const onbPrev = useRef<{ uid: string; n: number; done: boolean } | null>(null);
  useEffect(() => {
    if (!onb || !onb.on || !v5Uid) return;
    const n = onbCount(onb), done = !!onb.done, prev = onbPrev.current;
    onbPrev.current = { uid: v5Uid, n, done };
    if (!prev || prev.uid !== v5Uid || !onb.new) return;   // first read of the session: no toast
    const tx = onbTx(lang);
    if (done && !prev.done) { showToast(tx.done); void loadMe(); }
    else if (n > prev.n && !done) showToast(tx.step.replace('{0}', String(n)));
  }, [onb, v5Uid]);   // eslint-disable-line react-hooks/exhaustive-deps
  const onbGo = (k: OnbStep) => {
    if (k === 'clip') { kxPostAt(); return; }
    setSheet(null);
    setTab('feed');
    // the This-or-That card is the first card of Ask BKK, so the vote step opens Ask BKK too (the answer step keeps its face-check route)
    pickFeedMode(k === 'ask' || k === 'vote' ? 'ask' : 'reels');
  };
  const onbHideNow = () => { onbHide(v5Uid); setOnbTick((n) => n + 1); };
  const alikeFollow = (id: string) => toggleFollow(id, false);
  const alikeRow = (kind: 'any' | 'vote' | 'ask', ref: string | null, place: 'people' | 'result') =>
    live && signedIn && v5Card && !adminView
      ? <AlikeRow key={`${kind}-${ref || ''}`} lang={lang} kind={kind} refId={ref} place={place} onPerson={(id) => void openProfile(id)} onFollow={alikeFollow} />
      : null;
  // "Online" = opened the app in the last 5 minutes
  // 0061: the admin's own ghost card shows one line on Me (the database already hides it from everyone else)
  const [v5Ghost, setV5Ghost] = useState(false);
  useEffect(() => {
    if (!live || !v5Uid || !v5Card) { setV5Ghost(false); return; }
    let on = true;
    void v5MyGhost().then((g) => { if (on) setV5Ghost(g); });
    return () => { on = false; };
  }, [live, v5Uid, !!v5Card]);   // eslint-disable-line react-hooks/exhaustive-deps
  {
    const no = myMemberNo ?? kxMe?.member_no ?? null;
    faceGateRef.current = FACE_GATE_ON && live && !!v5Card && !adminView && !(v5Card.verified || meProfile?.verified || faceOkNow)
      && !v5Ghost && no != null && Number(no) > FACE_GATE_AFTER_NO;
    // 20 Nov (founder): same rule as the server's kr8_face_gate: members #68 and below keep chat without a face check
    unvRef.current = live && !!v5Card && !adminView && !v5Ghost && !(v5Card.verified || meProfile?.verified || faceOkNow)
      && no != null && Number(no) > FACE_GATE_AFTER_NO;
    ghostNoPostRef.current = () => {
      if (!(live && v5Ghost)) return false;
      showToast(L('Ghost mode is on, so this account can’t post Reels. Turn ghost mode off, or post from a normal account.'));
      v5LogClient('reel_ghost_block', 'open');
      return true;
    };
    verifyFirstRef.current = () => {
      // 25 Nov open onboarding: the "Ready to post your first Reel?" prompt says it; the old toast stays for gated non-OPEN_JOIN cases
      if (!(OPEN_JOIN && unvRef.current)) showToast(L('Verify your face in 10 seconds to post and chat. One person, one account.'));
      try { window.dispatchEvent(new CustomEvent('kr8-verify-first', { detail: 'post' })); } catch { /* ignore */ }
    };
  }
  // m213: session length (one beat every 30 s while on screen) from sign-in on, card or not
  useEffect(() => (live && v5Uid ? startSessionBeat() : undefined), [live, v5Uid]);
  useEffect(() => {
    if (!live || !v5Uid || !v5Card) return;
    void v5Touch();
    const id = window.setInterval(() => { if (document.visibilityState === 'visible') void v5Touch(); }, 120000);
    return () => window.clearInterval(id);
  }, [live, v5Uid, !!v5Card]);
  openProfileR10.current = (id: string) => { setF3Open(false); void openProfile(id); };
  const openProfile = async (id?: string | null) => {
    if (!id) return;
    // 0073: the Kring Team account is a sender only: a small official card, never a member profile (no Say hi / Follow)
    if (live && signedIn && (await v5TeamIds().catch(() => [] as string[])).includes(id)) { setSheet('official'); return; }   // 5 Dec: no 401 call for visitors
    if (live && id === v5Uid) {
      setSheet(null);
      setTab('me');
      return;
    }
    // 20 Nov (variant A): no passed face check → the Quick face check instead of a locked profile
    if (live && unvRef.current) { setFaceIntro('people'); return; }
    try {
      const p = await v5Profile(id);
      // m304: kr8_profile sends no photo to a visitor; a face-checked member listed by kr8_people_peek keeps the grid photo on the card
      if (!p.photo && !signedIn) { const seen = (pplRemote?.list || []).find((x) => x.id === id); if (seen && seen.img !== NEUTRAL_IMG) p.photo = seen.img; }
      setOtherProfile(p);
      setOtherRank(null);
      setKxOther(null);
      kxCardExtras(id).then(setKxOther).catch(() => undefined);
      setGoOtherGender(null);
      void kxGenderShown(id).then(setGoOtherGender);
      setGoOtherReels(null);
      kxMemberReels(id).then(setGoOtherReels).catch(() => setGoOtherReels({ user_id: id, mine: false, best: null, reels: [] }));
      setSheet('profile');
      if (rv7On() && live && signedIn && v5Card && v5Uid && id !== v5Uid) recordProfileView(id);   // revamp 7 Dec: once per open, never my own card
      void signPosters(p.reels.map((r) => r.poster_path));
      void rankOf(id).then(setOtherRank);
    } catch (e) {
      // m304: a visitor still gets the public card from the People list (Say hi there asks to sign in)
      const seen = !signedIn ? (pplRemote?.list || []).find((x) => x.id === id) : undefined;
      if (seen) { setSelectedPerson(seen); setSheet('persondetail'); return; }
      showToast(v5Msg(e));
    }
  };
  /** 5 Dec (iPhone QA #9): a name / photo on a Reel opens that member's card for everyone. A visitor's feed has no author ids,
   *  so the one Reel's author is asked for (m308); before m308, a small card from what the Reel shows (Say hi there asks to sign in). */
  const openAuthor = async (p: V8FeedItem) => {
    const aid = (p as V5FeedItem).authorId;
    if (aid) { void openProfile(aid); return; }
    if (!live || !p.id) return;
    const id = await v5ReelAuthor(p.id);
    if (id) { void openProfile(id); return; }
    const codes = (p.langs || '').split(/\s*·\s*/).filter(Boolean);
    setSelectedPerson({ id: `reel:${p.id}`, name: p.name || '', langs: p.langs || '', langCodes: codes, who: 'local', online: false, verified: (p as { verified?: boolean }).verified === true,
      img: p.av || initialAvatar(p.name), hook: '', tags: '', area: p.area || undefined });
    setSheet('persondetail');
  };
  const toggleFollow = async (id: string, on: boolean): Promise<boolean> => {
    gateWhy('follow');
    let result = on;
    if (!signedIn && !v5Uid) {   // nothing to wait for: the button stays as it was
      gateNameRef.current = otherProfile?.user_id === id ? otherProfile.first_name : '';
      if (!on) keepPendingAct('follow', id);
      requireSignInForAction(() => undefined);
      return on;
    }
    await new Promise<void>((done) =>
      requireSignInForAction(() =>
        void v5Once('follow-' + id, async () => {
          try {
            if (on) await v5Unfollow(id);
            else await v5Follow(id);
            result = !on;
          } catch (e) {
            showToast(v5Msg(e));
          } finally {
            done();
          }
        })
      )
    );
    return result;
  };
  const handleProfileFollow = async () => {
    if (!otherProfile) return;
    setFollowBusy(true);
    const was = otherProfile.i_follow;
    const now = await toggleFollow(otherProfile.user_id, was);
    setOtherProfile((p) => (p ? { ...p, i_follow: now, followers: Math.max(0, p.followers + (now === was ? 0 : now ? 1 : -1)) } : p));
    setFollowBusy(false);
    if (now !== was) showToast(now ? Lf('Following {0}', otherProfile.first_name) : Lf('Unfollowed {0}', otherProfile.first_name));
  };
  const openFollowList = (p: V5Profile, kind: 'followers' | 'following') => {
    if (!live || !v5Uid) {
      gateWhy('follow'); gateNameRef.current = p.first_name;   // the small join sheet, never the tour
      requireSignInForAction(() => undefined);
      return;
    }
    setFollowFor({ user: p.user_id, name: p.first_name, counts: [p.followers, p.following], initial: kind });
    setSheet('follow');
  };
  const shareProfile = async (p: V5Profile) => {
    await tapShare(v5ProfileLink(p.user_id), p.user_id === v5Uid ? 'my_profile' : 'profile', p.first_name);
  };
  const openReelFromProfile = (id: string) => {
    setSheet(null);
    setTab('feed');
    setTimeout(() => document.querySelector(`[data-post-id="${CSS.escape(id)}"]`)?.scrollIntoView({ block: 'start' }), 150);
  };
  // tapping the dock while a profile is open goes to that tab
  const tabForProfileRef = useRef(tab);
  useEffect(() => {
    if (tabForProfileRef.current !== tab && sheetRef.current === 'profile') setSheet(null);
    tabForProfileRef.current = tab;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);
  // kringapp.com/app/?u=<id> opens that profile
  const profileLinkRef = useRef<string | null>((() => { try { return new URLSearchParams(location.search).get('u'); } catch { return null; } })());
  useEffect(() => {
    const id = profileLinkRef.current;
    if (!live || !id || !/^[0-9a-f-]{36}$/.test(id)) return;
    profileLinkRef.current = null;
    void openProfile(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [live, v5Uid]);

  // STAFF SWIPE: kringapp.com/app/?v=<slug>&src=stand (counter stand QR) opens the live ticket; survives the Google sign-in redirect
  const [standInit] = useState<{ slug: string; src: string } | null>(() => {
    try {
      const q = new URLSearchParams(location.search);
      const v = (q.get('v') || '').trim().toLowerCase();
      if (/^[a-z0-9-]{2,60}$/.test(v)) {
        const r = { slug: v, src: 'here' };   // OPTION A: any ?v=<place> link (practice test link, old stand QRs) opens the live pass
        sessionStorage.setItem('kr8_stand', JSON.stringify({ ...r, at: Date.now() }));
        return r;
      }
      const s0 = JSON.parse(sessionStorage.getItem('kr8_stand') || 'null') as { slug: string; src: string; at: number } | null;
      if (s0 && Date.now() - s0.at < 15 * 60_000) return { slug: s0.slug, src: s0.src };
    } catch { /* ignore */ }
    return null;
  });   // lazy: runs once (it writes the resume note, so it must not run on every render)
  const standRef = useRef(standInit);
  // 5 Dec (iPhone QA #4): a sign-in is stored on this phone → Me waits (grey shapes) for the session instead of showing the visitor card
  const meBoot = live && !adminView && hadStoredSession && !signedIn && (!v5AuthReady || meOffline);
  useEffect(() => {   // 5 Dec (Android QA #3): back online / back on screen → read the session again, no Try again tap needed
    if (!meOffline || !live) return undefined;
    let busy = false;
    const again = async () => {
      if (busy || (typeof navigator !== 'undefined' && navigator.onLine === false) || document.visibilityState === 'hidden') return;
      busy = true;
      try {
        const s = await v5Session().catch(() => null);
        if (!s && hadStoredSession && navigator.onLine === false) return;
        setMeOffline(false);
        v5LastUid.current = s?.user?.id || '';
        await v5ApplySession(s?.user?.id || null);
      } finally { busy = false; }
    };
    const ts = [2500, 6000, 12000].map((ms) => window.setTimeout(() => void again(), ms));   // a short hiccup (busy server) clears fast
    const t = window.setInterval(() => void again(), 15000);
    window.addEventListener('online', again); document.addEventListener('visibilitychange', again);
    return () => { ts.forEach((x) => window.clearTimeout(x)); window.clearInterval(t); window.removeEventListener('online', again); document.removeEventListener('visibilitychange', again); };
  }, [meOffline, live]);   // eslint-disable-line react-hooks/exhaustive-deps
  // ── join prompt (25 Nov, test build): a signed-out visitor who opened a shared Reel sees one compact LINE / Google sheet after
  // ~3 s of watching, or on the first like / follow / swipe. Never blocks the Reel, ✕ closes it, at most once per visit. ──
  const [ivMode, setIvMode] = useState<'card' | 'bar' | null>(null);
  const [totPub, setTotPub] = useState<TotPublic | null>(null);
  const [twinJoin, setTwinJoin] = useState<'a' | 'b' | null>(null);
  // ── first-visit tour (8 Dec): Kaew and Mango hand-guide the real app (hello, 3 guided steps, the real Join button); invite visitors are split 50/50 with today's app (tourLogic.ts) ──
  const tourPostRef = useRef<string | null>(null);
  /** 23 Dec (guest entry): the tour no longer starts by itself for a guest; it starts at their first own tap towards signing up */
  const tourReadyRef = useRef(false);
  const tourThenRef = useRef<{ then: () => void; tab: typeof tab; mode: typeof feedMode } | null>(null);
  const tour = useTourFlow({
    live, ready: v5AuthReady, signedIn, hasSession: !!v5Uid, log: v5LogClient, totPub, lang,
    onGo: (w) => {   // the parrot's next stop: put the real app on that screen
      setSheet(null); setTourWomen(w === 'people');
      // 9 Dec (tour5): a beat that introduces a feature opens the real tab / page under the birds, as if the visitor had tapped it
      if (w === 'deals' || w === 'people' || w === 'me') { setTab(w); tourPageIn(w); return; }
      setTab('feed');
      if (w === 'reels') { pickFeedMode('reels'); tourPageIn('feed'); return; }
      if (w === 'ask') { pickFeedMode('ask'); tourPageIn('feed'); return; }
      if (w === 'join') { pickFeedMode('reels'); markJoinPromptSeen(); setJpWhy('tour'); tourPageIn('feed'); return; }   // the real Join card; the tour lights its real buttons
      pickFeedMode('soi'); setSoiOpen((o) => (o.s === 'thread' ? o : { s: 'thread', n: o.n + 1 })); tourPageIn('feed');
    },
    onJoin: () => { setSignInNotice(''); setSheet('signin'); },
    onEnd: (e) => {
      setTourWomen(false);
      const from = tourThenRef.current; tourThenRef.current = null;
      if (e.reason === 'join') return;   // the visitor tapped the real Join button: sign-in is under way
      setJpWhy(null);
      setIvMode((m) => m || (ivInviterRef.current ? 'bar' : null));
      if (from) {   // a guest's tap started the tour: back to where they were, then the sheet they were heading for (not after closing the tour's own Join card)
        setTab(from.tab); setFeedMode(from.mode);
        if (e.step < TOUR_STEPS) window.setTimeout(from.then, 80);
        return;
      }
      if (e.step > 0) {
        setFeedMode('reels'); setTab('feed');
        const id = tourPostRef.current;   // the inviter's newest public Reel first, when it is in the feed
        if (id) { reelLinkRef.current = id; setFeedItems((f) => f.slice()); window.setTimeout(() => { if (reelLinkRef.current === id) reelLinkRef.current = null; }, 6000); }
      }
    },
  });
  // 9 Dec engagement picks (A2 claim, C1 passed, D1b last day, E1 hearts, F1 comeback, G1 Monday recap). One pop-up per open (engage9.ts).
  const e9 = useEngage9({
    lang, uid: v5Uid || '', name: v5Card?.first_name || '', live, signedIn: signedIn && !!v5Card, isDemo, rv7,
    idle: tab === 'feed' && !sheet && !kxCeleb && !onbFeed && !buildOpen && !faceIntro && !postedShare && !firstRun && !rrOpen && !fhOpen && !f3Open && !b5Open && !tour.phase && !adminView && !unvRef.current,
    week: kxWeek, feed: feedItems as unknown as Parameters<typeof useEngage9>[0]['feed'],
  });
  const e9Link = () => withRef(kxInviteLink(null), getMyRef());
  const [jpWhy, setJpWhy] = useState<string | null>(null);
  tourFirstRef.current = (then) => {
    if (!guestCold || !tourReadyRef.current || tour.phase) return false;
    tourReadyRef.current = false;
    if (!tour.claim(null, null)) return false;   // this phone saw the tour already
    tourThenRef.current = { then, tab, mode: feedMode };
    setKeepAsk(false);
    return true;
  };
  const dropJoinAct = () => { setJpAct(null); setJpWhy(null); clearPendingAct(); pendingActionRef.current = null; };
  useBackLayer(!!jpAct && !!jpWhy, dropJoinAct);
  // it belongs to where it was asked: another tab or sheet puts it away (the tap itself stays kept)
  useEffect(() => { if (jpAct && jpAtRef.current !== `${sheet || ''}|${tab}`) { setJpAct(null); setJpWhy(null); } }, [sheet, tab]);   // eslint-disable-line react-hooks/exhaustive-deps
  // the tapped like / save / follow, done once after joining (a like is counted as soon as there is an account)
  useEffect(() => {
    if (!live || !v5Uid || adminView) return;
    const a = peekPendingAct();
    if (!a || !(v5Card || (noCard && rv7 && a.kind === 'like'))) return;
    clearPendingAct();
    void (async () => {
      try {
        if (a.kind === 'follow') { await v5Follow(a.id); return; }
        if (a.kind === 'save') { let on = await v5ToggleSave(a.id); if (!on) on = await v5ToggleSave(a.id); setSavedIds((prev) => ({ ...prev, [a.id]: on })); return; }
        const tap = async () => (v5Card ? v5ToggleLike(a.id) : visitorHeartApi(a.id, 0).then((r) => ({ liked: r.liked, likes: r.hearts })));
        let r = await tap();
        if (!r.liked) r = await tap();   // already liked before: the second tap puts it back
        patchFeed(a.id, { liked: r.liked, likes: r.likes });
        rememberLike(a.id, r.liked, r.likes);
      } catch { /* the Reel is gone, or offline: nothing to show */ }
    })();
  }, [live, v5Uid, !!v5Card, noCard, rv7]);   // eslint-disable-line react-hooks/exhaustive-deps
  const [keepTot, setKeepTot] = useState<'a' | 'b' | null>(null);   // 25 Dec: the panel came from a This or That vote on this side
  const [keepAsk, setKeepAsk] = useState(false);   // the one calm "Keep this. Join free." panel
  useBackLayer(keepAsk, () => setKeepAsk(false));
  useEffect(() => { setKeepAsk(false); }, [tab, signedIn, v5Uid]);
  // 24 Dec: /app/today or /app/tools opened while signed out: the Today page opens straight away, no join card in front of it; joining is asked only when they tap something that needs an account
  const [guestToday, setGuestToday] = useState<TodayList | null>(null);
  const guestTodayDone = useRef(false);
  // 26 Dec (first open): a brand-new guest without an invite opens on This or That, once per phone (firstOpen.tsx). Everyone else: as before.
  const [fo, setFo] = useState<boolean>(FO_DUE);
  const [foLaterN, setFoLaterN] = useState<number>(() => foLaterCount());
  const foMine = fo && live && !signedIn && !v5Uid && coldRef.current && !adminView && !adminWantedRef.current && !mirrorActive();
  const foUp = foMine && guestCold && !!totPub && tab === 'feed' && !sheet && !tour.phase && ivMode !== 'card' && !guestToday && !goPlayer;
  useEffect(() => { if (fo && (signedIn || v5Uid || tab !== 'feed' || adminView)) setFo(false); }, [fo, signedIn, v5Uid, tab, adminView]);
  // no question to show within a few seconds (offline, no pair question today): the Feed, as before
  useEffect(() => { if (!foMine || totPub) return undefined; const tm = window.setTimeout(() => setFo(false), 7000); return () => window.clearTimeout(tm); }, [foMine, !!totPub]);   // eslint-disable-line react-hooks/exhaustive-deps
  const foVote = (k: 'a' | 'b') => { if (!totPub) return; stashTotPick(totPub.day, k, totPub.live !== false); v5LogClient('tot_public', 'pick', k); markKeepAskSeen(); setKeepTot(k); };
  const foJoin = (_w: FoWhy, k: 'a' | 'b') => { foWelcomeArm(); foLog('join'); setJpWhy(null); setKeepTot(k); setKeepAsk(true); };
  const foLater = () => { setFoLaterN(foLaterAdd()); foLog('later'); showToast(`${lang === 'th' ? 'แก้ว' : 'Kaew'}: ${foLine(lang, 'later')[0]}`); };
  useEffect(() => {
    if (!cameForToday || guestTodayDone.current || !live || !v5AuthReady || signedIn || v5Uid) return;
    guestTodayDone.current = true;
    todayListGuest().catch(() => null).then((x) => setGuestToday(x || { day: new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10), area: 'siam', picks: [], plans: { n: 0, faces: [] } } as unknown as TodayList));
  }, [live, v5AuthReady, signedIn, v5Uid]);
  const guestTodayJoin = () => { setGuestToday(null); setSignInNotice(''); setSheet(v5Uid && !v5Card ? 'v5card' : 'signin'); };
  const jpOk =live && v5AuthReady && !signedIn && !v5Uid && !adminWantedRef.current && !mirrorActive() && !tour.phase && !(cameForToday && (!guestTodayDone.current || guestToday));   // 8 Dec: every visitor, not only a shared Reel
  jpShowRef.current = (why: string) => {
    if (!jpOk || joinPromptSeen()) return false;
    if (coldRef.current && (tab !== 'feed' || sheetRef.current)) return false;   // the small card only draws on the Feed with no sheet open: use the full sheet there
    markJoinPromptSeen();
    setJpWhy(why);
    return true;
  };
  useEffect(() => {
    if (coldRef.current) return undefined;   // 23 Dec: no timed prompt for a guest without an invite
    if (!jpOk || joinPromptSeen() || tab !== 'feed' || feedMode !== 'reels' || !feedItems.length || sheet || ivMode === 'card' || tour.phase) return undefined;
    const t = setTimeout(() => { if (!sheetRef.current && Date.now() - gateAtRef.current > GATE_GAP_MS) { gateAtRef.current = Date.now(); visitorLog(v5LogClient, 'intent_gate_shown', 'time', true); jpShowRef.current('time'); } }, AUTO_GATE_MS);
    // a swipe counts only after the visitor's own touch / wheel (the ?reel= link scrolls the feed to the shared Reel by itself)
    const el = feedScrollRef.current;
    let start: number | null = null;
    const down = () => { if (el && start === null) start = el.scrollTop; };
    // 8 Dec: after the visitor's own swipe past 2 Reels (the ?reel= link scrolls the feed to the shared Reel by itself)
    const onScroll = () => { if (el && start !== null && Math.abs(el.scrollTop - start) > el.clientHeight * (AUTO_GATE_REELS - 0.5) && !sheetRef.current && Date.now() - gateAtRef.current > GATE_GAP_MS) { gateAtRef.current = Date.now(); visitorLog(v5LogClient, 'intent_gate_shown', 'reels', true); jpShowRef.current('reels'); } };
    el?.addEventListener('touchstart', down, { passive: true });
    el?.addEventListener('pointerdown', down, { passive: true });
    el?.addEventListener('wheel', down, { passive: true });
    el?.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      clearTimeout(t);
      el?.removeEventListener('touchstart', down); el?.removeEventListener('pointerdown', down);
      el?.removeEventListener('wheel', down); el?.removeEventListener('scroll', onScroll);
    };
  }, [jpOk, tab, feedMode, feedItems.length > 0, sheet, ivMode, tour.phase]);   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (signedIn) { setJpWhy(null); joinPromptCameBack(); funnelSignedIn(v5LogClient); } }, [signedIn]);
  // 17 Dec fix #2/#5: a signed-out visitor who tapped "Join the group" (?gojoin) or a group link (?gogroup) gets the sign-in sheet straight away
  // (no tour, no bare People tab). After sign-in the saved join intent finishes the join (GoJoinRunner) and the group screen opens.
  const goDeepRef = useRef<boolean>((() => { try { const q = new URLSearchParams(window.location.search); return !!(q.get('gojoin') || q.get('gogroup')); } catch { return false; } })());
  useEffect(() => {
    if (!goDeepRef.current || !live || !v5AuthReady || signedIn || v5Uid || adminWantedRef.current) return undefined;
    const t = window.setTimeout(() => {
      if (sheetRef.current || !goDeepRef.current) return;
      goDeepRef.current = false;
      pendingActionRef.current = null;
      setIvMode(null);
      setV5SignInNotice(lang === 'th' ? 'เข้าสู่ระบบเพื่อเข้ากลุ่ม' : tx8('Sign in to join the group'));
      setSheet('signin');
    }, 300);
    return () => window.clearTimeout(t);
  }, [live, v5AuthReady, signedIn, v5Uid, sheet]);   // eslint-disable-line react-hooks/exhaustive-deps
  // ── invite welcome (27 Nov, founder): a signed-out visitor on a member's invite link (?ref=) gets the inviter's invitation card once
  // per invite, then a quiet LINE bar while browsing. Only when the inviter is a verified, visible adult (kr8_ref_card); else nothing new. ──
  const duoDemo = (() => { try { return !/(^|\.)kringapp\.com$/.test(location.hostname) && new URLSearchParams(location.search).get('kd') === 'duo'; } catch { return false; } })();   // test site only
  const ivCodeRef = useRef<string>(cameFromInvite());
  const [ivInviter, setIvInviter] = useState<Inviter | null>(null);
  const ivInviterRef = useRef<Inviter | null>(null); ivInviterRef.current = ivInviter;
  const [ivHost, setIvHost] = useState<HostBg | null>(null);
  /** 4 Dec (audit bug 2): known that no landing card opens this visit (no host this week, an unknown invite code, …) */
  const [ivNone, setIvNone] = useState(false);
  useEffect(() => {
    const code = ivCodeRef.current;
    const sp = new URLSearchParams(location.search);
    // organic = no ?ref= at all and no place / person / venue deep link (a shared Reel is fine: its poster becomes the inviter)
    const organic = !code && !sp.get('ref') && !['u', 'place', 'v', 'so', 'person', 'gojoin', 'gogroup'].some((k) => sp.get(k));
    if (duoDemo || (!code && !organic) || adminWantedRef.current || mirrorActive()) { setIvNone(true); return undefined; }
    if (!live || !v5AuthReady || signedIn || v5Uid) return undefined;
    // a shared Reel / place / person link keeps its own flow for a friend's invite (the Reel first, then the join prompt)
    // 24 Dec: the same for a shared question or Thread (?ask= / ?feed=soi|ask): they land on what they came to read; the inviter still gets the credit
    if (code && (['reel', 'post', 'u', 'place', 'v', 'so', 'person', 'gojoin', 'gogroup', 'ask'].some((k) => sp.get(k)) || /^(soi|ask)$/.test(sp.get('feed') || ''))) { setIvNone(true); return undefined; }
    let dead = false;
    if (organic) {
      const cold = coldRef.current;   // 23 Dec (guest entry): straight to content; the host of the week still sets the sign-up ref quietly
      const tc = cold ? false : tour.claim(null, null);
      if (cold) tourReadyRef.current = true;
      if (tc || cold) setIvNone(true);
      void loadHostLanding(sp.get('reel') || sp.get('post')).then((h) => {
        if (dead) return;
        if (!h) { setIvNone(true); return; }
        ivCodeRef.current = h.ref;
        try { if (!localStorage.getItem('kr8_ref')) localStorage.setItem('kr8_ref', h.ref); } catch { /* private mode */ }
        setIvInviter(h.inviter); setIvHost(h.bg); setOnbCame('host');
        if (cold) return;
        if (tc) { markInviteSeen('host'); return; }
        if (inviteSeen('host')) setIvMode('bar'); else { markInviteSeen('host'); setIvMode('card'); }
      });
      return () => { dead = true; };
    }
    // no card for this code (unknown / not verified): the old join sheet, exactly as before (plain invite links only)
    const fallback = () => { if (!dead) setIvNone(true); if (!dead && !sheetRef.current && !installAskRef.current && !['reel', 'u', 'place', 'v', 'so', 'person'].some((k) => new URLSearchParams(location.search).get(k))) setSheet('signin'); };
    // 15 Dec: the plain landing's kr8_ref_card answer (same call) is reused; if it failed, the app asks itself
    const shellCard = takeShellRefCard<Awaited<ReturnType<typeof kxRefCard>>>(code);
    (shellCard ? shellCard.catch(() => kxRefCard(code)) : kxRefCard(code)).then((c) => {
      if (dead) return;
      // tour (variant A, or an unresolved inviter): the inviter's face on the tour landing; the old card never opens for this visit
      if (tour.claim(code, c && c.name ? { name: c.name, photo: c.photo || null } : null)) {
        if (c && c.name) { setIvInviter({ name: c.name, photo: c.photo || null, friends: (c.friends || []).filter((f) => f && f.name && f.photo).slice(0, 2), friendsN: c.friends_n || 0 }); setOnbCame('friend'); }
        markInviteSeen(code); setIvNone(true);
        void kxRefPost(code).then((id) => { tourPostRef.current = id; });
        return;
      }
      if (!c || !c.name) { fallback(); return; }
      setIvInviter({ name: c.name, photo: c.photo || null, friends: (c.friends || []).filter((f) => f && f.name && f.photo).slice(0, 2), friendsN: c.friends_n || 0 });
      setOnbCame('friend');
      if (inviteSeen(code)) setIvMode('bar'); else { markInviteSeen(code); setIvMode('card'); }
    }).catch(() => { if (!dead && !tour.claim(code, null)) fallback(); else if (!dead) { markInviteSeen(code); setIvNone(true); } });
    return () => { dead = true; };
  }, [live, v5AuthReady, signedIn]);   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (signedIn) setIvMode(null); }, [signedIn]);
  // 4 Dec (visual audit bug 2): the plain-HTML landing from index.html (shown at once on slow phones) stays over the app until the app
  // knows whether its own landing opens. The landing card takes over by itself; otherwise it fades here, and a join tap made on it
  // opens the sign-in sheet (never a bare feed after a tap).
  useEffect(() => {
    if (!shellUp()) return;
    if (ivMode === 'card' && !signedIn && !sheet) return;   // InviteWelcome takes over (and does the tap)
    if (live && !(signedIn || v5Uid || ivMode === 'bar' || ivNone || sheet || tour.phase)) return;   // still finding out
    const t = takeShellTap();
    shellDone();
    if (t && t !== 'peek' && live && !signedIn && !v5Uid && !sheetRef.current) { setSignInNotice(''); setSignInEmail(t === 'email'); setSheet('signin'); }
  }, [live, signedIn, v5Uid, ivMode, ivNone, sheet, tour.phase]);   // eslint-disable-line react-hooks/exhaustive-deps
  // join sheet opened (variant B is measured the same way as the tour's Join tap)
  useEffect(() => { if (sheet === 'signin' && !signedIn && !v5Uid) tour.joinSheetOpened(); }, [sheet]);   // eslint-disable-line react-hooks/exhaustive-deps
  // 8 Dec: reaching for another tab while the landing panel is up counts as a peek (the panel is for the Feed only)
  useEffect(() => { if (ivMode === 'card' && tab !== 'feed') { visitorLog(v5LogClient, 'peek', 'tab', true); setIvMode('bar'); } }, [tab, ivMode]);
  // onboarding v2: someone to greet after the card (the landing showed an inviter or this week's host)
  useEffect(() => { if (ivInviter) { try { localStorage.setItem('kr8_greet', '1'); } catch { /* private */ } } }, [ivInviter]);
  useEffect(() => { if (live && signedIn && v5Card?.verified && peekHello()) void flushHello(true); }, [live, signedIn, v5Card?.verified]);   // eslint-disable-line react-hooks/exhaustive-deps
  const [travJoin, setTravJoin] = useState(false);
  // 4 Dec (code screen fix): coming back from the mail app with a code asked for in the last 15 min reopens the code boxes
  useEffect(() => { if (live && v5AuthReady && !signedIn && !v5Uid && otpPending() && !sheetRef.current) { setIvMode(null); setSignInEmail(true); setSheet('signin'); } }, [live, v5AuthReady, signedIn]);   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (live && v5AuthReady && !signedIn && !totPub && !(onb2.qbank && FIRST_VISIT)) void v5TotPublic().then(setTotPub); }, [live, v5AuthReady, signedIn]);   // eslint-disable-line react-hooks/exhaustive-deps
  // onboarding v2 F: a first visit gets a light question from the bank (no couples, no fights); never cast as a vote
  useEffect(() => { if (live && !signedIn && onb2.qbank && FIRST_VISIT && !totPub?.day.startsWith('bank')) setTotPub(bankTot()); }, [live, signedIn, onb2.qbank]);   // eslint-disable-line react-hooks/exhaustive-deps
  const totPick = (k: 'a' | 'b') => { if (!totPub) return; stashTotPick(totPub.day, k, totPub.live !== false); v5LogClient('tot_public', 'pick', k); if (tour.phase === 'stop') { tour.vote(k); return; }
    if (v5Uid && !v5Card) { setSheet('v5card'); return; }
    if (!guestCold) { setTimeout(() => setTwinJoin(k), 260); return; }
    // 23 Dec (guest entry): the pick stays on this phone and shows on the card; the ask comes once per phone, never again by itself
    if (keepAskSeen()) return;
    markKeepAskSeen();
    window.setTimeout(() => { if (!sheetRef.current) { setJpWhy(null); setKeepTot(k); setKeepAsk(true); } }, 1400);
  };   // tour stop 1: the vote shows who picked the same, no sheet
  /** reveal (4 Dec): the visitor changes the pick inside the twin sheet */
  const totRepick = (k: 'a' | 'b') => { if (!totPub) return; stashTotPick(totPub.day, k, totPub.live !== false); v5LogClient('tot_public', 'repick', k); setTwinJoin(k); };
  // signin-1tap-5dec (founder: ask at a happy moment): right after the This or That vote, once the pick sheet has settled, Google One Tap
  // offers "Continue as …" (real browsers only; never in LINE / LIFF / Instagram). The sheet's own buttons stay. The same stash as its Join.
  const twinV2 = !!totPub && (onb2.reveal || totPub.day.startsWith('bank')) ? { invite: ivInviter && !ivHost ? { name: ivInviter.name, photo: ivInviter.photo } : null } : null;
  // a One Tap sign-in stays on this page (no redirect): once the session is there, the pick sheet makes way for the card sheet
  useEffect(() => { if (v5Uid && twinJoin) setTwinJoin(null); }, [v5Uid]);   // eslint-disable-line react-hooks/exhaustive-deps
  // signed in, no card yet: any "join" surface that is still up, or asked for, becomes the card
  useEffect(() => {
    if (!cardDue) return;
    setJpWhy(null); setKeepAsk(false); setTravJoin(false); setGuestToday(null); setIvMode((m) => (m === 'card' ? 'bar' : m));
    if (sheet === 'signin') setSheet('v5card');
  }, [cardDue, sheet]);   // eslint-disable-line react-hooks/exhaustive-deps
  useGoogleOneTap('tot', live && !signedIn && !!twinJoin && !!totPub, twinV2 || !totPub?.reveal ? 1200 : 2600,
    () => { if (totPub && twinJoin) twinJoinStash(lang, totPub, twinJoin, twinV2); });
  const travGo = useJoinGo('traveller_join', 'pre', () => { setTravJoin(false); setSignInNotice(''); setSheet('signin'); });
  // T301-019: the ?person=<member id> deep link, once we know whether this is the live app and who is signed in
  useEffect(() => {
    if (!deepPersonId || (live && !v5AuthReady)) return;
    const id = deepPersonId;
    setDeepPersonId('');
    void openProfile(id);
  }, [deepPersonId, live, v5AuthReady]);   // eslint-disable-line react-hooks/exhaustive-deps
  // T301-020: sign-in inside TikTok / IG / FB / Messenger / LINE (not a LIFF open): offer the phone's real browser, once per tab
  const escSignInAsked = useRef(false);
  useEffect(() => {
    if (sheet !== 'signin' || !live || escSignInAsked.current || typeof navigator === 'undefined') return;
    if (!inAppOf(navigator.userAgent) || isLiffOpen(location.search, navigator.userAgent)) return;
    // onboarding v2 A: inside LINE the sign-in stays in LINE (LINE login works there); B: the sheet itself leads with the browser / email
    if ((inAppOf(navigator.userAgent) === 'line' && onb2On('line')) || (inAppOf(navigator.userAgent) !== 'line' && onb2On('inapp'))) return;
    escSignInAsked.current = true;
    openEscape('signin');
  }, [sheet, live]);
  const [standOpen, setStandOpen] = useState<{ slug: string; src: string; lat?: number | null; lng?: number | null } | null>(null);
  useEffect(() => {
    if (!live || !standRef.current || standOpen) return;
    setStandOpen(standRef.current);
    setSheet('ticket');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [live]);
  const closeTicket = () => {
    standRef.current = null;
    setStandOpen(null);
    try { sessionStorage.removeItem('kr8_stand'); } catch { /* ignore */ }
    try { const u = new URL(location.href); u.searchParams.delete('v'); u.searchParams.delete('src'); history.replaceState(null, '', u.pathname + (u.search || '') + u.hash); } catch { /* ignore */ }
    setSheet(null);
  };
  // door sticker QR kringapp.com/app/?place=<slug>: since m253 (28 Nov) it opens the place's own page (see the ?place effect above)

  const openReelPlace = (place: NonNullable<V8FeedItem['place']>) => {
    setDealCat('all');
    setTab('deals');
    setTimeout(() => {
      const el = place.dealId ? document.querySelector(`[data-deal-id="${CSS.escape(place.dealId)}"]`) : null;
      if (el) {
        el.scrollIntoView({ block: 'center' });
        el.classList.add('kp-flash');
        setTimeout(() => el.classList.remove('kp-flash'), 1600);
      }
    }, 150);
  };

  const handleShareLink = async (title: string, queryParam: string) => {
    // audit 18 Nov: one tap like every other share; closing the share sheet shows nothing (it used to show a toast)
    void title;
    await shareNow(`${window.location.origin}${window.location.pathname}?${queryParam}`, shareText(shareLang, 'invite'));
  };

  const handleToggleHereNow = () => {
    if (!postHereNow && !locationGranted) {
      setSheet('locationprompt');
      return;
    }
    setPostHereNow((v) => !v);
  };

  const handleGrantLocationAreaOnly = () => {
    setLocationGranted(true);
    try {
      localStorage.setItem('kr8_loc_granted', '1');
    } catch {
      // ignore
    }
    setPostHereNow(true);
    setSheet('post');
    showToast(L("Area-only badge on · auto-turns off after 2 hours"));
  };

  const [reelPreviewPoster, setReelPreviewPoster] = useState('');
  const reelProblemText = (code: string): string => {
    // 18 Nov (founder rule): one language at a time on member screens — Thai mode shows only Thai
    const both = (en: string) => L(en);
    switch (code) {
      case 'TOO_SHORT': return L('Reel is too short · 5–60 seconds');
      case 'TOO_LONG': return both('Clip is over 10 minutes · pick a shorter one');
      // trim (16 Nov): neither WebCodecs nor the re-record could cut the part on this phone; the long file is never uploaded
      case 'TRIM_FAIL': return both('This phone couldn’t cut this clip, so nothing was uploaded. Pick a clip of 60 s or less, or open Kring in Chrome or Safari.');
      case 'INTERRUPTED': return both('The screen closed while your Reel was being prepared, so nothing was uploaded. Tap Post again and keep this screen open.');
      case 'EMPTY': return both('This file is empty (0 KB). Save the clip to your phone first, then pick it again.');
      case 'HEVC': return both('This clip is HEVC (High efficiency video), which this browser can’t open. Fix: Camera settings → turn off “High efficiency video” and film again, or send the clip to yourself in LINE and pick that copy.');
      case 'NOT_VERTICAL': return L('Please use a vertical (9:16) video');
      // วิดีโอใหญ่ไป ลองตัดให้สั้นลง หรือถ่ายที่ 1080p (Video is too big; try trimming it shorter or filming at 1080p)
      case 'TOO_BIG': return both('Video is too big · try trimming it shorter or filming at 1080p');
      case 'NOT_VIDEO': return L('Pick a video file (MP4, MOV or WebM)');
      case 'UPLOAD': return L('Upload stopped · tap Retry');
      case 'REPICK': return both('Your phone lost the video file. Choose the video again, then tap Post.');
      // 18 Nov (#74): the clip's bytes could not be read even after retries (still downloading from Google Photos / cloud)
      case 'NOT_LOCAL': return both('This video isn’t fully on your phone yet. Open it once in your Gallery or Google Photos (or download it), then pick it again.');
      // audit P3-12: a damaged file is not fixed by "save it to your phone first"
      default: return both('This browser can’t open this clip. The file may be damaged, or still only in the cloud. Try another clip, or send it to yourself in LINE and pick that copy.');
    }
  };
  const showReelPoster = (info: ReelInfo) => {
    // 16 Nov: a clip the phone's <video> cannot draw (4K / HEVC) showed a black preview; show the WebCodecs-decoded frame
    void import('./v5Reel').then((m) => m.previewPoster(info)).then((u) => { if (u) setReelPreviewPoster((old) => { if (old) URL.revokeObjectURL(old); return u; }); }).catch(() => undefined);
  };
  /** A checked clip: over 60 s goes to the trim step first (16 Nov), otherwise straight to compose (unchanged). */
  const acceptReel = (info: ReelInfo) => {
    if (info.needsTrim) {
      setReelTrim(info);
      v5LogClient('reel_trim', 'open', `${Math.round(info.durationMs / 1000)}s ${Math.round(info.file.size / 1e5) / 10}MB ${info.decodable === false ? 'nodecode' : ''} ${/; wv\)/.test(navigator.userAgent) ? 'inapp' : ''}`.trim());
      if (info.decodable === false) showReelPoster(info);
      return;
    }
    setReelInfo(info);
    showReelPoster(info);
  };
  const acceptReelRef = useRef(acceptReel);
  acceptReelRef.current = acceptReel;
  const chooseTrim = (w: { startMs: number; endMs: number }) => {
    if (!reelTrim) return;
    const info = applyTrim(reelTrim, w);
    v5LogClient('reel_trim', 'done', `${clock(w.startMs)}-${clock(w.endMs)} of ${clock(reelTrim.durationMs)}`);
    setReelTrim(null);
    setReelPreviewPoster((old) => { if (old) URL.revokeObjectURL(old); return ''; });
    setReelInfo(info);
    showReelPoster(info);
  };
  // Back for the small overlays that live in this file
  useBackLayer(!!shotView, () => setShotView(null));
  useBackLayer(personMenuOpen, () => setPersonMenuOpen(false));
  useBackLayer(plusMenuOpen, () => setPlusMenuOpen(false));
  useBackLayer(confirmDelete, () => setConfirmDelete(false));
  useBackLayer(!!coachSpot && !sheet, () => setCoachSpot(null));
  touringRef.current = !!tour.phase;
  useBackLayer(!!tour.phase, () => tour.skip());
  useBackLayer(sheet === 'post' && !!reelTrim, () => leaveTrim());
  const leaveTrim = () => {
    v5LogClient('reel_trim', 'back');
    if (reelTrim) URL.revokeObjectURL(reelTrim.url);
    setReelTrim(null);
    setReelPreviewPoster((old) => { if (old) URL.revokeObjectURL(old); return ''; });
  };
  const pickReel = async (file: File | undefined) => {
    setReelProblem('');
    setReelStage('idle');
    reelWorkRef.current = {};
    if (reelInfo) URL.revokeObjectURL(reelInfo.url);
    setReelInfo(null);
    if (reelTrim) URL.revokeObjectURL(reelTrim.url);
    setReelTrim(null);
    setReelPreviewPoster((old) => { if (old) URL.revokeObjectURL(old); return ''; });
    if (!file) return;
    try {
      if (isImageFile(file)) {   // 23 Nov: a photo becomes a 6 s Reel, then the normal Reel path
        setReelProblem(L('Turning your photo into a Reel…'));
        file = await photoToReel(file);
        setReelProblem('');
        v5LogClient('reel_photo', 'made', `${Math.round(file.size / 1e4) / 100}MB ${file.type}`);
      }
      acceptReel(await checkReel(file));
    } catch (e) {
      const re = e instanceof ReelError ? e : null;
      const code = re ? (re.code === 'UNREADABLE' && re.why?.startsWith('read:') ? 'NOT_LOCAL' : re.code) : 'UNREADABLE';
      setReelProblem(reelProblemText(code));
      v5LogClient('reel_pick_fail', code, `${file.type || '?'} ${Math.round(file.size / 1e5) / 10}MB${re?.why ? ' ' + re.why : ''} ${/; wv\)/.test(navigator.userAgent) ? 'inapp' : ''}`.trim());
    }
  };
  const publishReel = async (cap: string) => {
    if (!reelInfo) return;
    if (faceGateRef.current) { verifyFirstRef.current(); return; }   // 0093: never upload what the server will refuse
    // errfix-1 (18 Nov): a ghost account is refused by kr8_create_reel AFTER the whole video went up (#58: 6 tries, up to 18 MB
    // each, files left behind). Say it before preparing or uploading anything.
    if (v5Ghost) { setReelProblem(L('Ghost mode is on, so this account can’t post Reels. Turn ghost mode off, or post from a normal account.')); v5LogClient('reel_ghost_block', 'publish'); return; }
    // m259 (founder 29 Nov): the pin is optional; with no place and no area the Reel is filed under Bangkok
    const reelArea = postArea || postPlaces[0]?.kr_area || 'Bangkok';
    // m461: a plan needs a public place (Add place or the Today pick) and a time in the next 7 days, checked before any upload
    if (planDraft.on && !postPlaces.length && !planDraft.pick) { setReelProblem(lang === 'th' ? 'แผนต้องมีสถานที่ กด "เพิ่มสถานที่" ก่อนนะ' : tx8('Your plan needs a place. Tap Add place first.')); return; }
    if (planDraft.on && !planTimeOk(planDraft.at)) { setReelProblem(planErr(lang === 'th', 'KR8_PLAN_TIME')); return; }
    const ac = reelWorkRef.current.ready ? null : makeAudio();   // inside the tap: lets the phone capture the sound
    try {
      if (!reelWorkRef.current.ready) {
        setReelStage('preparing');
        setReelProgress(0);
        reelWorkRef.current.ready = await prepareReel(reelInfo, ac, setReelProgress);
      }
      setReelStage('uploading');
      setReelProgress(0);
      reelWorkRef.current.up = await uploadReel(reelWorkRef.current.ready, setReelProgress, reelWorkRef.current.up);
      setReelStage('saving');
      const r = postPlaces.length
        ? await kxCreateReel(reelWorkRef.current.up, reelWorkRef.current.ready, reelArea, cap, postHereNow, postPlaces.map((x) => x.id))
        : { ...(await createReel(reelWorkRef.current.up, reelWorkRef.current.ready, reelArea, cap, postHereNow)), rings: 0, places: 0 };
      if (postPeople.length) await kxTagPeople(r.id, postPeople.map((x) => x.user_id)).catch(() => undefined);
      setPostPeople([]);
      // m461: the plan goes on the Reel just posted (the Reel stays posted even when the plan is refused)
      let planMsg = '';
      if (planDraft.on && r.id) {
        try { const pr = await planCreate(r.id, planDraft, postPlaces[0]?.id || null); planMsg = lang === 'th' ? 'ลงแผนแล้ว · ใครกดไปด้วยจะเข้ากลุ่มเดียวกัน' : tx8('Plan is up · people who join land in one group'); loadStoryGroups(); setFeedPlans((m) => { const n = { ...m }; delete n[r.id]; return n; }); void pr; }
        catch (e) { planMsg = planErr(lang === 'th', e); }
      }
      setPlanDraft(newPlanDraft());
      goLoadMine();
      if (postPlace) await v5SetReelPlace(r.id, postPlace).catch(() => undefined);
      setPostPlace('');
      if (postPlaces.length) rememberPlaces(postPlaces);
      setPostPlaces([]);
      URL.revokeObjectURL(reelInfo.url);
      setReelInfo(null);
      reelWorkRef.current = {};
      setReelStage('idle');
      setPostCaption('');
      setSheet(null);
      setTab('feed');
      triggerRingBurst();
      showToast(planMsg || (r.status === 'approved' ? L('Reel posted · Kring!') : L('Reel sent · it shows in the feed after a quick check')));
      // invite-1 + founder 18 Nov: one-tap share right after posting, for EVERYONE (in review → my profile link, see sharePosted)
      if (r.id) {
        if (r.status === 'approved') { if (v5Uid) markLiveSeen(v5Uid, r.id); setPostedShare({ id: r.id, mode: 'posted' }); prefetchReelLink(r.id); }
        else setPostedShare({ id: r.id, mode: 'pending' });
        void b5AfterPost(r.id);   // Retention 10: marks it as today's 5pm clip only when the camera was opened from the 5pm banner / task
      }
      a2hsFirstValue('reel');
      pushOptInAsk('reel');   // r14: the notification opt-in sheet after every upload (at most once per 3 days); replaces the 16 Nov first-Reel card
      // audit 18 Nov: back at the top of the feed (it could land on the end card "Be the first in Bangkok today" right after posting)
      v5Feed().then((f) => { setFeedItems(f); requestAnimationFrame(() => feedScrollRef.current?.scrollTo({ top: 0 })); }).catch(() => undefined);
    } catch (e) {
      if (e instanceof ReelError && e.code === 'TRIM_FAIL') {
        // nothing was uploaded; back to "Pick a clip" with the Thai + English message (caption, place and tags are kept)
        v5LogClient('reel_trim', `fail:${e.why || 'none'}`, `${reelInfo.file.type || '?'} ${Math.round(reelInfo.file.size / 1e5) / 10}MB ${Math.round((reelInfo.fullMs || 0) / 1000)}s ${/; wv\)/.test(navigator.userAgent) ? 'inapp' : ''}`);
        URL.revokeObjectURL(reelInfo.url);
        setReelInfo(null);
        reelWorkRef.current = {};
        setReelStage('idle');
        setReelProblem(reelProblemText('TRIM_FAIL'));
        return;
      }
      if (e instanceof ReelError && e.code === 'REPICK') {
        // errfix-1 (18 Nov, #68): the phone lost the picked file. "Retry" kept sending that same dead file and every try came
        // back 400 (6 failures in a row). Back to "Pick a clip" instead (caption, place and tags are kept), like TRIM_FAIL.
        v5LogClient('reel_publish_fail', 'REPICK', `${reelInfo.file.type || '?'} ${Math.round(reelInfo.file.size / 1e5) / 10}MB ${Math.round(reelInfo.durationMs / 1000)}s ${reelInfo.width}x${reelInfo.height} ${/; wv\)/.test(navigator.userAgent) ? 'inapp' : ''}`);
        URL.revokeObjectURL(reelInfo.url);
        setReelInfo(null);
        reelWorkRef.current = {};
        setReelStage('idle');
        setReelProblem(reelProblemText('REPICK'));
        return;
      }
      setReelStage('failed');
      setReelProblem(e instanceof ReelError ? reelProblemText(e.code) : v5Msg(e));
      v5LogClient('reel_publish_fail', e instanceof ReelError ? `${e.code}${e.status !== undefined ? ':' + e.status : ''}` : ((e as { code?: string })?.code || (e as Error)?.message || 'UNKNOWN'),
        `${reelInfo.file.type || '?'} ${Math.round(reelInfo.file.size / 1e5) / 10}MB ${Math.round(reelInfo.durationMs / 1000)}s ${reelInfo.width}x${reelInfo.height} ${/; wv\)/.test(navigator.userAgent) ? 'inapp' : ''}${e instanceof ReelError && e.why ? ' ' + e.why : ''}`.trim());
    } finally {
      void ac?.close().catch(() => undefined);
    }
  };

  // Signed in: saves made on this phone while signed out join the account once, then the account list wins.
  useEffect(() => {
    if (!live || !v5Uid || !v5Card) return;
    let dead = false;
    (async () => {
      try {
        const local = Object.keys(savedIds).filter((k) => savedIds[k] && /^[0-9a-f-]{36}$/.test(k));
        if (local.length) await v5MergeSaves(local.slice(0, 100));
        const ids = await v5MySaves();
        if (dead) return;
        const next: Record<string, boolean> = {};
        for (const k of Object.keys(savedIds)) if (savedIds[k] && !/^[0-9a-f-]{36}$/.test(k)) next[k] = true;   // demo / deal ids stay on the phone
        for (const id of ids || []) next[id] = true;
        storeSaved(next);
      } catch {
        // keep the phone list
      }
    })();
    return () => {
      dead = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [live, v5Uid, !!v5Card]);
  // Composer: live partner places a Kring Local can tag on a Reel
  useEffect(() => {
    if (!live || sheet !== 'post' || tagPlaces.length) return;
    v5TagPlaces().then((r) => setTagPlaces(r || [])).catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [live, sheet]);

  // Deep link from a gift winner list: /app/?reel=<id> scrolls the feed to that Reel once it is loaded.
  const reelLinkRef = useRef<string | null>((() => { try { return new URLSearchParams(location.search).get('reel'); } catch { return null; } })());
  useEffect(() => {
    const id = reelLinkRef.current;
    if (!id || !feedItems.some((f) => f.id === id)) return;
    reelLinkRef.current = null;
    setTab('feed');
    requestAnimationFrame(() => document.querySelector(`[data-post-id="${CSS.escape(id)}"]`)?.scrollIntoView({ block: 'start' }));
  }, [feedItems]);

  // the ranked feed just replaced the visitor feed: back to the first Reel before paint (and once more after the snap settles)
  useLayoutEffect(() => {
    if (!feedTopRef.current) return;
    feedTopRef.current = false;
    const el = feedScrollRef.current;
    if (!el) return;
    el.scrollTop = 0;
    requestAnimationFrame(() => { if (el.scrollTop > 0 && el.scrollTop < el.clientHeight * 4) el.scrollTo({ top: 0 }); });
  }, [feedItems]);

  // ── 16 Nov dings (push): Settings toggle, links from a tapped ding, daily re-sync of this phone ──
  const [pushSt, setPushSt] = useState<PushState>('off');
  const [pushBusy, setPushBusy] = useState(false);
  useEffect(() => { if (sheet === 'settings' && pushConfigured()) void pushState().then(setPushSt).catch(() => undefined); }, [sheet]);
  const pushSubLine = (st: PushState): string =>
    st === 'on' ? 'On · this phone gets dings'
      : st === 'denied' ? 'Blocked in your browser settings'
        : st === 'ios-install' ? 'Add Kring to your home screen first'
          : st === 'inapp' ? 'Open Kring in your phone’s browser'
            : st === 'unsupported' ? 'This browser can’t show dings' : PUSH_ASK_LINE;
  // 0078 (17 Nov): "Show my Reels on the web". Off until the member says yes (Thai PDPA): one ask card on Me (members with an approved
  // Reel who were never asked) and a switch in Settings. Public pages: kringapp.com/reel/<short> and /bangkok/<area>/.
  const [webReels, setWebReels] = useState<KxWebReels | null>(null);
  const [webBusy, setWebBusy] = useState(false);
  useEffect(() => {
    if (!live || !signedIn || !v5Card || adminView) return;
    if (tab !== 'me' && sheet !== 'settings') return;
    let dead = false;
    kxWebReelsGet().then((r) => { if (!dead && r) setWebReels(r); }).catch(() => undefined);
    return () => { dead = true; };
  }, [live, signedIn, !!v5Card, adminView, tab, sheet === 'settings']);
  const setWeb = async (on: boolean) => {
    if (webBusy) return;
    setWebBusy(true);
    try {
      await kxSetWebReels(on);
      setWebReels((w) => ({ has_reel: w?.has_reel ?? false, on, asked: true }));
      showToast(on ? L('Your Reels can now show on kringapp.com') : L('Your Reels stay in the app only'));
    } catch { showToast(L('Could not save. Try again.')); } finally { setWebBusy(false); }
  };
  // 0079 (17 Nov): Terms §4 now lets Kring feature members' posts in its own promotion (founder decision). Existing members see a
  // one-time "We updated our Terms" dialog (Agree / Not now; Not now asks again after 3 days, never locks anyone out). Agreeing is
  // stored server-side (kr8_terms_log). 3 Dec (founder): no Settings switch and no member-facing opt-out wording; internally the 4 members
  // who switched off before stay out, and support can flip the admin-only "Exclude from promo" (kr8_admin_set_no_promo).
  const [promoBusy, setPromoBusy] = useState(false);   // the Agree button's busy state
  const [termsDlg, setTermsDlg] = useState(false);
  const termsAgreed = !!v5Card && v5Card.terms_version === V5_TERMS_VERSION;
  const termsSnoozeKey = `kr8_terms_later_${V5_TERMS_VERSION}`;
  useEffect(() => {
    if (!live || !signedIn || !v5Card || adminView || termsAgreed) return;
    let later = 0;
    try { later = Number(localStorage.getItem(termsSnoozeKey) || 0); } catch { /* private window: ask */ }
    if (later && Date.now() - later < 3 * 86400_000) return;
    const id = window.setTimeout(() => setTermsDlg(true), 1200);   // after the first screen has drawn
    return () => window.clearTimeout(id);
  }, [live, signedIn, !!v5Card, adminView, termsAgreed]);
  const agreeTerms = async (source: 'update' | 'settings') => {
    if (promoBusy) return;
    setPromoBusy(true);
    try {
      const at = await v5AcceptTerms(source);
      setV5Card((c) => (c ? { ...c, terms_accepted_at: at, terms_version: V5_TERMS_VERSION } : c));
      setTermsDlg(false);
      showToast(L('Thanks, you’re all set'));
    } catch { showToast(L('Could not save. Try again.')); } finally { setPromoBusy(false); }
  };
  const termsLater = () => {
    try { localStorage.setItem(termsSnoozeKey, String(Date.now())); } catch { /* ignore */ }
    setTermsDlg(false);
  };
  const togglePush = async () => {
    if (pushBusy) return;
    if (pushSt === 'ios-install') { setSheet(null); openInstallSheet(); return; }
    if (pushSt === 'inapp') { setSheet(null); openEscape('dings'); return; }   // in-app browser: into the real browser first
    if (pushSt === 'unsupported') return;
    setPushBusy(true);
    try {
      if (pushSt === 'on') { await pushDisable(); setPushSt('off'); showToast(L('Dings off')); return; }
      const r = await pushEnable();   // a tap: the only other place the browser prompt can appear
      if (r === 'on') { setPushSt('on'); showToast(L('Dings on · กริ๊ง!')); }
      else if (r === 'denied') { setPushSt('denied'); showToast(L('Dings are blocked. Allow notifications for kringapp.com in your browser settings.')); }
      else showToast(L('Could not turn on dings. Try again in Settings.'));
    } finally { setPushBusy(false); }
  };
  const openPushLink = (link: PushLink | null) => {
    if (!link) return;
    if (link.reel) { reelLinkRef.current = link.reel; setSheet(null); setTab('feed'); v5Feed().then(setFeedItems).catch(() => undefined); checkReelLiveRef.current(true); return; }   // the "Reel approved" ding → "Your Reel is live · Share"
    if (link.ask) { setSheet(null); setTab('feed'); setAskOpenThread(link.ask); pickFeedMode('ask'); return; }   // m213
    if (link.say) { setSheet(null); setTab('feed'); pickFeedMode('soi'); setSoiOpen((o) => ({ s: 'thread', n: o.n + 1 })); openComments(link.say); return; }   // m476: "Boom replied to your post"
    if (link.tab) setTab(link.tab);
    if (link.rewards && live) { setKxReady(false); setSheet('rewards'); void kxLoadRewards(); }
    if (link.ranking && live) setSheet('ranking');   // rules v3: Sunday countdown push
  };
  // a ding tapped while Kring is open: the service worker focuses this window and sends the link (no reload)
  const openPushLinkRef = useRef(openPushLink);
  openPushLinkRef.current = openPushLink;
  useEffect(() => {
    const sw = typeof navigator !== 'undefined' ? navigator.serviceWorker : undefined;
    if (!sw) return;
    const on = (e: MessageEvent) => { const d = e.data as { type?: string; url?: string } | null; if (d?.type === 'kr8-push-open' && d.url) openPushLinkRef.current(parsePushLink(d.url)); };
    sw.addEventListener('message', on);
    return () => sw.removeEventListener('message', on);
  }, []);
  // a ding tapped while Kring was closed opens /app/?tab=me&open=rewards: the rewards page once the member is signed in
  // 4 Dec hotfix: a signed-out ?open=rewards survives the Google sign-in round trip (it returns to /app/ without the query) via sessionStorage
  const pushOpenRef = useRef<string | null>((() => { try {
    const o = new URLSearchParams(location.search).get('open') || sessionStorage.getItem('kr8_open_after');
    sessionStorage.removeItem('kr8_open_after');
    return o === 'rewards' || o === 'ranking' ? o : null;
  } catch { return null; } })());
  useEffect(() => {
    if (!pushOpenRef.current || !live || !signedIn || !v5Uid) return;
    const o = pushOpenRef.current;
    pushOpenRef.current = null;
    try { sessionStorage.removeItem('kr8_open_after'); } catch { /* private mode */ }
    openPushLink(o === 'ranking' ? { ranking: true } : { rewards: true });
  }, [live, signedIn, v5Uid]);   // eslint-disable-line react-hooks/exhaustive-deps
  // m476: a reply alert tapped while Kring was closed (/app/?feed=soi&say=<post>); a signed-out phone just reads Thread
  const sayOpenRef = useRef<string | null>((() => { try { return parsePushLink(location.href.replace(location.origin, 'https://kringapp.com'))?.say || null; } catch { return null; } })());
  useEffect(() => {
    if (!sayOpenRef.current || !live || !signedIn || !v5Uid || !v5Card) return;
    const say = sayOpenRef.current; sayOpenRef.current = null;
    try { const u = new URL(location.href); u.searchParams.delete('say'); history.replaceState(history.state, '', u.pathname + u.search + u.hash); } catch { /* ignore */ }
    openPushLink({ say });
  }, [live, signedIn, v5Uid, !!v5Card]);   // eslint-disable-line react-hooks/exhaustive-deps
  // 22 Nov: kringapp.com/app/?open=share → the Share & win Rings sheet once signed in with a card (signed out: sign-in first)
  const shareOpenRef = useRef<boolean>((() => { try { return new URLSearchParams(location.search).get('open') === 'share'; } catch { return false; } })());
  useEffect(() => {
    if (!shareOpenRef.current || !live || !signedIn || !v5Uid || !v5Card || sheet || adminViewActive()) return;
    shareOpenRef.current = false;
    openShareWin();
  }, [live, signedIn, v5Uid, !!v5Card, sheet]);   // eslint-disable-line react-hooks/exhaustive-deps
  // 30 Nov (founder): kringapp.com/rules → every rule opens its task in the app: /app/?go=reel|photo|ask|vote|tasks|invite|feed|weekly|conn|rising
  // signin-1tap-5dec: also read inside LIFF's ?liff.state= (liff.line.me/<id>?go=invite), in case the LIFF hop keeps the page
  const goOpenRef = useRef<HtwAct | null>((() => { try { const q0 = new URLSearchParams(location.search); const st0 = q0.get('liff.state') || ''; const g = q0.get('go') || (st0 ? new URLSearchParams(decodeURIComponent(st0).replace(/^[^?]*\?/, '')).get('go') : '') || ''; return (['reel', 'photo', 'ask', 'vote', 'tasks', 'invite', 'feed', 'weekly', 'conn', 'rising'] as const).includes(g as never) ? g as HtwAct : null; } catch { return null; } })());
  useEffect(() => {
    if (!goOpenRef.current || !live || !signedIn || !v5Uid || !v5Card || adminViewActive()) return;
    const g = goOpenRef.current;
    goOpenRef.current = null;
    try { const u = new URL(location.href); u.searchParams.delete('go'); history.replaceState(history.state, '', u.pathname + u.search + u.hash); } catch { /* ignore */ }
    window.setTimeout(() => htwAct(g), 700);
  }, [live, signedIn, v5Uid, !!v5Card]);   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (live && signedIn && v5Uid) void pushResync(v5Uid).catch(() => undefined); }, [live, signedIn, v5Uid]);
  // came here from an in-app browser after tapping Turn on dings (?dings=1): ask again here, one tap
  useEffect(() => {
    try {
      const u = new URL(location.href);
      if (u.searchParams.get('dings') !== '1') return;
      u.searchParams.delete('dings');
      history.replaceState(history.state, '', u.pathname + u.search + u.hash);
      pushMoment('escaped');
    } catch { /* ignore */ }
  }, []);

  // "+" (15 Nov): live, it goes straight to the Reel compose screen ("Ask BKK" is gone, so there is nothing to choose)
  const openCreate = () => {
    if (!live) { setSheet('choose'); return; }
    setPostPhotoUrl('');
    setPostCaption('');
    setSheet('post');
    v5LogClient('reel_open', 'feed');
  };
  const handlePublishPost = () => {
    gateWhy('post');
    if (live) {
      if (!signedIn) void saveSignInDraft({ kind: 'reel', caption: postCaption, places: postPlaces, area: postArea, here: postHereNow }, reelInfo?.file);   // N
      requireSignInForAction(() =>
        void v5Once('post', async () => {
          const cap = postCaption.trim();
          if (reelInfo) {
            await publishReel(cap);
            return;
          }
          // Reels-only (founder 9 Nov): without a Reel only an event "I'm going" plan can still be posted as text
          if (!postEventId) {
            showToast(L('Add a Reel first'));
            return;
          }
          const kind = postPhotoUrl ? 'photo' : 'plan';
          if (kind === 'plan' && !cap) {
            showToast(L('Write your plan first'));
            return;
          }
          try {
            const photo = postPhotoUrl ? await v5CompressImage(postPhotoUrl, 1080, 380000) : null;
            await v5CreatePost({ kind, area: postArea, body: cap, photo, eventId: postEventId || null, here: postHereNow });
          } catch (e) {
            showToast(v5Msg(e));
            return;
          }
          setPostCaption('');
          setPostPhotoUrl('');
          setPostEventId('');
          setSheet(null);
          setTab('feed');
          triggerRingBurst();
          showToast(L('Posted to Bangkok Feed · กริ๊ง!'));
          if (kind === 'photo') pushOptInAsk('photo');   // r14
          v5Feed().then(setFeedItems).catch(() => undefined);
        })
      );
      return;
    }
    requireSignInForAction(() => {
      if (!postPhotoUrl) {
        showToast(L("Add a photo first"));
        return;
      }
      const cap = postCaption.trim();
      const areaName = postArea || 'Bangkok';
      if (postKind === 'story') {
        const newSlide: V8StorySlide = {
          img: postPhotoUrl,
          who: `${user.name} · ${user.langs}`,
          av: user.avatar,
          cap,
          time: 'Just now · expires midnight',
          expiresAtMidnight: true,
        };
        setStories((prev) => ({
          ...prev,
          [areaName]: [newSlide, ...(prev[areaName] || [])],
        }));
        setSeenStoryAreas((prev) => ({ ...prev, [areaName]: false }));
      } else {
        const newPost: V8FeedItem = {
          id: `post-${Date.now()}`,
          type: 'photo',
          img: postPhotoUrl,
          av: user.avatar,
          name: user.name,
          langs: user.langs,
          area: postArea || undefined,
          here: postHereNow,
          hereExpiresAt: postHereNow ? Date.now() + 2 * 60 * 60 * 1000 : undefined,
          cap,
          hiCount: 0,
        };
        setFeedItems((prev) => [newPost, ...prev]);
      }

      const nextPostsCount = user.postsCount + 1;
      const nextLevel: V8UserAccount['level'] =
        nextPostsCount >= 6 ? 'pandan' : nextPostsCount >= 3 ? 'tea' : 'anchan';
      const updatedUser = { ...user, postsCount: nextPostsCount, level: nextLevel };
      setUser(updatedUser);
      try {
        localStorage.setItem('kr8_user', JSON.stringify(updatedUser));
      } catch {
        // ignore
      }

      setPostCaption('');
      setPostPhotoUrl('');
      setSheet(null);
      setTab('feed');
      triggerRingBurst();
      showToast(
        postKind === 'story'
          ? tx8("Story added to {0} · expires at midnight", areaName)
          : 'Posted to Bangkok Feed · กริ๊ง!'
      );
    });
  };


  const handleReviewDecision = (replyNow: boolean) => {
    if (live) {
      const req = requests[reviewIdx];
      if (!req) {
        setSheet('inbox');
        return;
      }
      setRequests((prev) => prev.filter((r) => r.id !== req.id));
      setReviewIdx(0);
      if (replyNow) {
        activeThreadIdRef.current = req.id;
        setActiveThreadId(req.id);
        setThreads((prev) =>
          prev.some((t) => t.id === req.id)
            ? prev
            : [({ id: req.id, personId: '', name: req.name, avatar: req.img, langs: '', verified: req.verified, lastPreview: req.msg, timeLabel: postAgo(Date.now()),
                unread: false, messages: [{ id: 'hello', sender: 'them', text: req.msg, createdAt: '' }], v5Status: 'pending', v5OpenedByMe: false } as V5Thread), ...prev]
        );
        setSheet('thread');
        v5RefreshInbox();
      } else if (requests.length <= 1) {
        setSheet('inbox');
      }
      return;
    }
    const currentReq = requests[reviewIdx];
    if (!currentReq) {
      setSheet('inbox');
      return;
    }
    const remaining = requests.filter((_, i) => i !== reviewIdx);
    setRequests(remaining);
    setReviewIdx(0);

    if (replyNow) {
      const newThreadId = `thread-${currentReq.id}`;
      const newThread: V8ChatThread = {
        id: newThreadId,
        personId: currentReq.id,
        name: currentReq.name,
        avatar: currentReq.img,
        langs: currentReq.meta.replace(/^.*Speaks\s*/i, '') || 'TH · EN',
        verified: currentReq.verified,
        lastPreview: currentReq.msg,
        timeLabel: postAgo(Date.now()),
        unread: false,
        messages: [
          {
            id: `m-${Date.now()}`,
            sender: 'them',
            text: currentReq.msg,
            translation: hasThaiScript(currentReq.msg)
              ? translateThaiLineToEnglish(currentReq.msg)
              : undefined,
            createdAt: 'Just now', at: new Date().toISOString(),
          },
        ],
      };
      setThreads((prev) => [newThread, ...prev]);
      setActiveThreadId(newThreadId);
      triggerRingBurst();
      setSheet('thread');
    } else {
      if (remaining.length === 0) {
        setSheet('inbox');
      }
    }
  };

  const handleSendChatMessage = (customText?: string) => {
    if (isParrotId(activeThreadId)) {   // 9 Dec: a parrot chat never leaves the phone
      const pth = activeThread as V5Thread | null; const ptxt = (customText ?? chatInput).trim();
      if (pth && ptxt) { if (!customText) setChatInput(''); parrotSend(pth, ptxt.slice(0, 280)); }
      return;
    }
    if (live && helpShot && (activeThread as V5Thread | null)?.official) {   // m337: the photo (+ the typed line as its caption) goes to the Kring Team
      const th = activeThread as V5Thread; const cap = chatInput.trim(); const shot = helpShot;
      void v5Once('msg', async () => {
        try { await v5SendHelpShot(th.id, shot.blob, cap); } catch (e) { showToast(v5Msg(e, th.name)); return; }
        URL.revokeObjectURL(shot.url); setHelpShot(null); setChatInput('');
        await v5LoadMessages(th.id); await v5RefreshInbox();
      });
      return;
    }
    if (live) {
      const th = activeThread as V5Thread | null;
      const txt = (customText ?? chatInput).trim();
      if (!th || !txt) return;
      if (th.id.startsWith('twin-new:')) {   // m282: the first message to a vote twin opens the secret chat
        const tok = th.id.slice('twin-new:'.length);
        void v5Once('msg', async () => {
          let tid: string | null = null;
          try { tid = (await v5TwinHello(tok, txt))?.thread || null; } catch (e) { showToast(v5ErrCode(e) === 'TWIN_HI_LIMIT' ? twinTx(lang).hi0 : v5Msg(e)); return; }
          if (!tid) { showToast(v5Msg('UNKNOWN')); return; }
          recordHi(v5Uid, tok); setHiTick((n) => n + 1);   // 9 Dec: counts toward the 2 hi a day
          if (!customText) setChatInput('');
          activeThreadIdRef.current = tid;
          setThreads((prev) => prev.map((x) => (x.id === th.id ? { ...x, id: tid as string } : x)));
          setActiveThreadId(tid);
          await v5RefreshInbox();
          await v5LoadMessages(tid);
          try { window.dispatchEvent(new Event('kr8-twins-poke')); } catch { /* old browser */ }
        });
        return;
      }
      if (th.v5Status === 'pending' && th.v5OpenedByMe && !th.messages.some((m) => m.sender === 'them')) {
        showToast(v5Msg('ONE_MESSAGE_RULE', th.name));
        return;
      }
      void v5Once('msg', async () => {
        const tmpId = `tmp-${Date.now()}`;
        setThreads((prev) => prev.map((t) => (t.id === th.id ? { ...t, lastPreview: txt, timeLabel: postAgo(Date.now()), messages: [...t.messages, { id: tmpId, sender: 'me', text: txt, createdAt: 'Now', at: new Date().toISOString() }] } : t)));
        if (!customText) setChatInput('');
        try {
          await v5SendMessage(th.id, txt);
        } catch (e) {
          setThreads((prev) => prev.map((t) => (t.id === th.id ? { ...t, messages: t.messages.filter((m) => m.id !== tmpId) } : t)));
          if (!customText) setChatInput(txt);
          const code = v5ErrCode(e);
          if (code === 'NO_LINKS') void v5LinkTry();
          showToast(code === 'NETWORK' || code === 'UNKNOWN' ? L('Message not sent. Tap send to try again.') : v5Msg(e, th.name));
          return;
        }
        if (th.messages.some((m) => m.sender === 'them')) { funnel(v5LogClient, 'reply_sent', undefined, true); pushOptInAsk('reply'); }   // 8 Dec waves: first reply sent -> our own notification pre-screen
        await v5LoadMessages(th.id);
        await v5RefreshInbox();
        if (th.twin && !th.twin.revealed) { try { window.dispatchEvent(new Event('kr8-twins-poke')); } catch { /* old browser */ } }
      });
      return;
    }
    const txt = (customText ?? chatInput).trim();
    if (!txt) return;
    setThreads((prev) =>
      prev.map((th) =>
        th.id === activeThreadId
          ? {
              ...th,
              lastPreview: txt,
              timeLabel: postAgo(Date.now()),
              messages: [
                ...th.messages,
                {
                  id: `msg-${Date.now()}`,
                  sender: 'me',
                  text: txt,
                  translation: hasThaiScript(txt)
                    ? translateThaiLineToEnglish(txt)
                    : undefined,
                  createdAt: 'Now', at: new Date().toISOString(),
                },
              ],
            }
          : th
      )
    );
    if (!customText) setChatInput('');
  };

  // 24 Dec: ask before blocking or reporting (safeAct.tsx)
  const askBlock = (name: string, block: () => unknown) => openSafe({ name, block });
  const askReport = (name: string, user: string | null, place: string, block?: () => unknown, thread?: string) => openSafe({ name, block,
    report: async (reason, note) => { try { await v5Report({ user, reason: `${place}: ${reason}${note ? ` · ${note}` : ''}`, thread }); } catch (e) { showToast(v5Msg(e)); throw e; } } });
  const blockProfile = (u: string) => void v5Once('block-p', async () => {
    try {
      await v5Block(u);
      setBlockedIds((prev) => Array.from(new Set([...prev, u])));
      setSheet(null);
      showToast(safeTx(lang).done);
      v5Feed().then(setFeedItems).catch(() => undefined);
    } catch (e) { showToast(v5Msg(e)); }
  });
  const handleBlockTarget = (targetIdOrName: string) => {
    if (live) {
      if (!/^[0-9a-f-]{36}$/i.test(targetIdOrName || '')) {
        showToast(qx('pickFirst'));
        return;
      }
      void v5Once('block', async () => {
        try {
          await v5Block(targetIdOrName);
        } catch (e) {
          showToast(v5Msg(e));
          return;
        }
        setBlockedIds((prev) => Array.from(new Set([...prev, targetIdOrName])));
        setThreads((prev) => prev.filter((th) => th.personId !== targetIdOrName));
        setPeople((prev) => prev.filter((p) => p.id !== targetIdOrName));
        setSheet(null);
        showToast(safeTx(lang).done);
        v5RefreshInbox();
        v5Feed().then(setFeedItems).catch(() => undefined);
      });
      return;
    }
    if (!targetIdOrName || targetIdOrName === 'user') {
      showToast(qx('pickFirst'));
      return;
    }
    const next = Array.from(new Set([...blockedIds, targetIdOrName]));
    setBlockedIds(next);
    try {
      localStorage.setItem('kr8_blocked', JSON.stringify(next));
    } catch {
      // ignore
    }
    setThreads((prev) =>
      prev.filter((th) => th.personId !== targetIdOrName && th.name !== targetIdOrName)
    );
    setRequests((prev) =>
      prev.filter((r) => r.id !== targetIdOrName && r.name !== targetIdOrName)
    );
    setSheet(null);
    showToast(safeTx(lang).done);
  };

  const handleDownloadPdpaJson = () => {
    if (live) {
      void v5Once('export', async () => {
        try {
          v5Download(await v5Export(), 'kring-pdpa-data.json');
          showToast(L('Your PDPA data JSON has been downloaded'));
        } catch (e) {
          showToast(v5Msg(e));
        }
      });
      return;
    }
    const exportPayload = {
      exportedAt: new Date().toISOString(),
      pdpaController: 'Kring Bangkok',
      profile: user,
      savedIds,
      claimedDeals,
      sentHelloRecipients,
    };
    try {
      const blob = new Blob([JSON.stringify(exportPayload, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `kring-pdpa-data-${user.name.toLowerCase()}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showToast(L("Your PDPA data JSON has been downloaded"));
    } catch {
      showToast(L("Data export prepared"));
    }
  };

  const handleDeleteAccount = () => {
    if (live) {
      void v5Once('delete', async () => {
        let kept = false;
        try {
          kept = (await v5DeleteMe()).keptSignIn;
        } catch {
          showToast(L('Couldn’t delete right now. Try again.'));
          return;
        }
        v5LastUid.current = '';
        await v5ApplySession(null);
        setClaimedDeals({});
        setSavedIds({});
        setSentHelloRecipients({});
        setBlockedIds([]);
        setConfirmDelete(false);
        setSheet(null);
        showToast(kept ? L('Your card was deleted. Your admin sign-in is kept.') : L('Your Kring account and data were deleted.'));
      });
      return;
    }
    try {
      localStorage.removeItem('kr8_signed_in');
      localStorage.removeItem('kr8_user');
      localStorage.removeItem('kr8_saved');
      localStorage.removeItem('kr8_claimed_deals');
      localStorage.removeItem('kr8_sent_hellos');
    } catch {
      // ignore
    }
    setSignedIn(false);
    setClaimedDeals({});
    setSavedIds({});
    setSentHelloRecipients({});
    try {
      localStorage.removeItem('kr8_blocked');
      localStorage.removeItem('kr8_reports');
    } catch {
      // ignore
    }
    setConfirmDelete(false);
    setSheet(null);
    showToast(qx('deletedToast'));
  };

  const activeThread = useMemo(
    () => threads.find((th) => th.id === activeThreadId) || threads[0] || null,
    [threads, activeThreadId]
  );
  // m282: vote twins. "Say hi" opens the secret chat (or the one already going); the first message creates it on the server.
  /** 9 Dec: real hellos left today (2 a day). The inbox is the truth; recordHi() fills the gap until it reloads. Parrot chats never count. */
  const [hiTick, setHiTick] = useState(0);
  const twinHiLeft = useMemo(() => hiLeftCalc((threads as V5Thread[]).filter((x) => !!x.twin && !!x.twin.opened_by_me && !x.id.startsWith('twin-new:') && !isParrotId(x.id)
    && bkkDayKey(Date.parse(x.twin.started || '')) === bkkDayKey()).length, v5Uid), [threads, v5Uid, hiTick]);   // eslint-disable-line react-hooks/exhaustive-deps
  const [parrotTick, setParrotTick] = useState(0);
  const parrotSt = useRef<Record<string, ParrotState>>({});
  const parrotReal = useRef(0);   // 25 Dec: real twins today; with none, the parrot's reveal never says one is waiting
  /** a parrot chat: a normal secret-chat sheet that lives only on this phone (no server call, no real message, no Rings) */
  const parrotHi = (w: ParrotWho, d: VoteTwins) => {
    if (unvRef.current || d.can_chat === false) { setFaceIntro('hi'); return; }
    const c = PARROT_CARD[w];
    const id = parrotThreadId(w);
    parrotSt.current[id] = newParrot(w);
    parrotReal.current = d.total || (d.twins || []).length;
    const tw: TwinThread = { thread_id: id, revealed: false, reveal_new: false, day: d.day || null, opened_by_me: true, started: new Date().toISOString(),
      choice_en: d.choice_en || null, choice_th: d.choice_th || null, gender: c.gender, who: c.who, area: c.area, thumb: parrotAsset(c.blur),
      mine: 0, theirs: 0, name: null, other_id: null, photo: null, my_photo: null };
    const th: V5Thread = { id, personId: '', name: twinTx(lang).twin, avatar: parrotAsset(c.blur), langs: '', verified: false, lastPreview: '', timeLabel: '',
      unread: false, messages: [], v5Status: 'open', v5OpenedByMe: true, twin: tw };
    activeThreadIdRef.current = id;
    setThreads((prev) => [th, ...prev.filter((x) => x.id !== id)]);
    setActiveThreadId(id);
    setChatInput('');
    setSheet('thread');
  };
  /** the member wrote to a parrot: scripted answer after a short "typing" pause; the 5th beat (or a rude line) opens the reveal */
  const parrotSend = (th: V5Thread, txt: string) => {
    const id = th.id; const st0 = parrotSt.current[id] || newParrot(parrotOf(id) || 'kaew');
    if (st0.done) return;
    const choice = twinChoice(lang, th.twin as TwinThread);
    const turn = parrotTurn(st0, txt, lang, choice);
    parrotSt.current[id] = turn.state;
    const now = () => new Date().toISOString();
    setThreads((prev) => prev.map((x) => (x.id === id ? ({ ...x, lastPreview: txt, messages: [...x.messages, { id: `pm-${Date.now()}`, sender: 'me', text: txt, createdAt: 'Now', at: now() }],
      twin: { ...(x as V5Thread).twin, mine: Math.min(5, turn.state.sent) } } as V8ChatThread) : x)));
    window.setTimeout(() => {
      setThreads((prev) => prev.map((x) => (x.id === id ? ({ ...x, lastPreview: turn.text, messages: [...x.messages, { id: `pr-${Date.now()}`, sender: 'them', text: turn.text, createdAt: 'Now', at: now() }],
        twin: { ...(x as V5Thread).twin, theirs: Math.min(5, turn.state.replies) } } as V8ChatThread) : x)));
      if (turn.reveal) {
        window.setTimeout(() => {
          markParrotMet(v5Uid, turn.state.who);
          setThreads((prev) => prev.map((x) => (x.id === id ? ({ ...x, twin: { ...(x as V5Thread).twin, reveal_new: true } } as V8ChatThread) : x)));
        }, 1700);
      }
    }, 950);
  };
  const parrotDone = (goHi: boolean) => {
    const id = activeThreadIdRef.current;
    delete parrotSt.current[id];
    setThreads((prev) => prev.filter((x) => x.id !== id));
    activeThreadIdRef.current = '';
    setActiveThreadId('');
    setSheet(null);
    setParrotTick((n) => n + 1);
    try { window.dispatchEvent(new Event('kr8-twins-poke')); } catch { /* old browser */ }
    if (goHi) { try { document.getElementById('voteTwins')?.scrollIntoView({ block: 'center' }); } catch { /* old browser */ } }
  };
  const twinHi = async (t: VoteTwin, d: VoteTwins) => {
    if (unvRef.current || d.can_chat === false) { setFaceIntro('hi'); return; }
    if (twinHiLeft <= 0 && !t.chat) { showToast(twinTx(lang).hi0); return; }
    try {
      const r = await v5TwinHello(t.k, null);
      if (r?.thread) { activeThreadIdRef.current = r.thread; setActiveThreadId(r.thread); await v5RefreshInbox(); setSheet('thread'); return; }
    } catch (e) { showToast(v5Msg(e)); return; }
    const id = `twin-new:${t.k}`;
    const tw: TwinThread = { thread_id: id, revealed: false, reveal_new: false, day: d.day || null, opened_by_me: true, started: new Date().toISOString(),
      choice_en: d.choice_en || null, choice_th: d.choice_th || null, gender: t.gender, who: t.who, area: t.area, thumb: t.thumb,
      mine: 0, theirs: 0, name: null, other_id: null, photo: null, my_photo: null };
    const th: V5Thread = { id, personId: '', name: twinTx(lang).twin, avatar: t.thumb || '', langs: '', verified: false, lastPreview: '', timeLabel: '',
      unread: false, messages: [], v5Status: 'open', v5OpenedByMe: true, twin: tw };
    activeThreadIdRef.current = id;
    setThreads((prev) => [th, ...prev.filter((x) => x.id !== id)]);
    setActiveThreadId(id);
    setChatInput('');
    setSheet('thread');
  };
  const twinOpen = live && sheet === 'thread' && !!(activeThread as V5Thread | null)?.twin && !(activeThread as V5Thread).twin?.revealed && !activeThread?.id.startsWith('twin-new:') && !isParrotId(activeThread?.id);
  /** This or That v2: a twin said hi first and this member has not answered yet */
  const twinIn = live && signedIn ? (threads as V5Thread[]).find((x) => !!x.twin && !x.twin.revealed && !x.twin.opened_by_me && x.twin.mine === 0 && !x.id.startsWith('twin-new:') && !isParrotId(x.id)) : undefined;
  const twinAny = live && threads.some((x) => !!(x as V5Thread).twin && !(x as V5Thread).twin?.revealed && !x.id.startsWith('twin-new:') && !isParrotId(x.id));
  useEffect(() => {   // m282: secret chats skip Realtime (RLS), so an open one reads every 5 s and the list every 30 s
    if (!twinOpen && !twinAny) return undefined;
    const id = window.setInterval(() => { if (document.visibilityState === 'visible') void v5RefreshInbox(); }, twinOpen ? 5000 : 30000);
    return () => window.clearInterval(id);
  }, [twinOpen, twinAny]);   // eslint-disable-line react-hooks/exhaustive-deps
  const twinSeen = (tid: string) => {
    void v5TwinSeen(tid);
    setThreads((prev) => prev.map((x) => ((x as V5Thread).twin && x.id === tid ? ({ ...x, twin: { ...(x as V5Thread).twin, reveal_new: false } } as V8ChatThread) : x)));
  };
  useEffect(() => { if (live && sheet === 'inbox') void v5RefreshInbox(); }, [sheet]);   // eslint-disable-line react-hooks/exhaustive-deps -- m282: secret hellos skip Realtime, so the list reads when it opens
  const handleBlockThread = (tid: string) => {
    void v5Once('block', async () => {
      try { await v5BlockThread(tid); } catch (e) { showToast(v5Msg(e)); return; }
      setThreads((prev) => prev.filter((th) => th.id !== tid));
      setSheet(null);
      showToast(safeTx(lang).done);
      v5RefreshInbox();
    });
  };
  // automatic chat translation (free on the device where the browser can; the server for everyone else)
  const chatTr = useChatTranslate(live && sheet === 'thread', activeThread?.id ?? null, activeThread?.messages ?? [], lang);
  if (sheet === 'thread') threadMsgsRef.current = (activeThread?.messages as { sender: string }[] | undefined) || null;
  // 30 Nov (live audit): the chat list shows the other person's last message in the reader's language (stored translations),
  // and never a line in the other language: if no translation is stored yet, a short "New message · tap to read" instead
  const [inboxTr, setInboxTr] = useState<Record<string, string>>({});
  const inboxSig = live ? threads.map((th) => `${th.id}:${th.lastPreview.length}`).join('|') : '';
  useEffect(() => { if (!inboxSig) return; let dead = false; void v5InboxLastTr(readerLang(lang)).then((m) => { if (!dead) setInboxTr(m); }); return () => { dead = true; }; }, [inboxSig, lang]);
  const listPreview = (th: { id: string; lastPreview: string; lastMine?: boolean; official?: boolean }): string => {
    if (th.lastMine || !th.lastPreview) return th.lastPreview;
    if (inboxTr[th.id]) return inboxTr[th.id];
    const src = detectLang(th.lastPreview);
    return src && src !== readerLang(lang) ? (lang === 'th' ? 'ข้อความใหม่ · แตะเพื่ออ่าน' : tx8('New message · tap to read')) : th.lastPreview;
  };
  const [trOrig, setTrOrig] = useState<Record<string, boolean>>({});      // messages the member tapped to see the original

  const activeRedeemDeal = useMemo(
    () => deals.find((d) => d.id === activeRedeemDealId) || deals[0] || null,
    [deals, activeRedeemDealId]
  );

  const currentStorySlides = stories[activeStoryArea] || [];
  const currentStorySlide =
    currentStorySlides[activeStoryIndex] || currentStorySlides[0] || null;

  const hasUnreadChat = requests.length > 0 || threads.some((th) => th.unread);
  const unreadN = unreadCount(threads, requests.length);   // 8 Dec waves
  useEffect(() => { if (live && signedIn) setIconBadge(unreadN); }, [unreadN, live, signedIn]);
  // 8 Dec waves: Ask BKK web hand-off. After sign-in AND the member card, a saved web answer (kr_ask_draft) opens its question with the text filled in.
  useEffect(() => {
    const inv = () => openShareWin(); const ppl = () => { setSheet(null); setTab('people'); };
    window.addEventListener('kr8:wave-invite', inv); window.addEventListener('kr8:wave-people', ppl);
    return () => { window.removeEventListener('kr8:wave-invite', inv); window.removeEventListener('kr8:wave-people', ppl); };
  });
  const draftOpened = useRef(false);
  useEffect(() => {
    if (draftOpened.current || !live || !signedIn || !v5Card) return;
    const d = askDraftRead();
    if (!d) return;
    draftOpened.current = true;
    setSheet(null); setTab('feed'); setAskAnswerFor(d.qid); setAskOpenThread(d.qid); pickFeedMode('ask');
    funnel(v5LogClient, 'draft_open', undefined, false);
  }, [live, signedIn, v5Card]);   // eslint-disable-line react-hooks/exhaustive-deps
  // 8 Dec waves: first reply received to a hello of mine -> funnel step + our own notification pre-screen (never on first load: it needs a real reply)
  useEffect(() => {
    if (!live || !signedIn) return;
    if (funnelReplyScan(v5LogClient, threads as unknown as { v5OpenedByMe?: boolean; v5Status?: string; messages?: { sender: string }[] }[])) pushOptInAsk('reply');
  }, [threads, live, signedIn]);   // eslint-disable-line react-hooks/exhaustive-deps
  // 8 Dec waves: wins that offer "Send to LINE" (Rings earned, board place up, prize). Only changes seen inside this visit count.
  const winRings = useRef<number | null>(null);
  const winRank = useRef<number | null>(null);
  const weekRings = kxWeek?.me?.rings ?? null;
  useEffect(() => {
    if (typeof weekRings !== 'number') return;
    const g = ringsGained(winRings.current, weekRings); winRings.current = weekRings;
    if (g > 0) winEmit({ kind: 'ring', n: g });
  }, [weekRings]);
  useEffect(() => {
    if (typeof kxWeekRank !== 'number') return;
    if (rankImproved(winRank.current, kxWeekRank)) winEmit({ kind: 'board', n: kxWeekRank });
    winRank.current = kxWeekRank;
  }, [kxWeekRank]);
  useEffect(() => { if (kxCeleb && kxCeleb.mode === 'winner') winEmit({ kind: 'prize' }); }, [kxCeleb]);

  /** Tonight in Bangkok public events with “Who’s going? กริ๊ง!” — shown on the empty feed and as the first card of a busy feed. */
  /** Locked 6 Nov feed: full-screen swipe photos. Quiet-day fillers = public events as full-screen photos, full-screen pink Ask BKK, first-post invite. */
  const renderFillerSlides = () => (
    <>
      {v8LiveEvents(selectedArea).map((ev: V8PublicEvent) => {
        const tagText = ev.tagByLang[lang] || ev.tag;
        const nameText = ev.nameByLang[lang] || ev.name;
        const whenWhereText = ev.whenWhereByLang[lang] || ev.whenWhere;
        return (
          <div className="slide kp-ev-slide" key={`ev-${ev.id}`}>
            <div
              className="kp-ev-bg"
              style={{ backgroundImage: ev.bgImage ? `url('${ev.bgImage}')` : ev.bgGradient }}
            />
            <div className="kp-shade" />
            <span className="kp-live">{tagText}</span>
            <div className="kp-meta">
              <b>{nameText}</b>
              <span>{whenWhereText} · {L('Public event')}</span>
            </div>
            <div className="kp-side">
              <button
                type="button"
                className="kp-sb ring v9-ev-btn"
                aria-label={L('Who’s going? กริ๊ง!')}
                onClick={() => requireSignInForAction(() => {
                  setPostPhotoUrl('');
                  setPostArea(ev.area);
                  setPostEventId(ev.id);
                  setPostCaption(Lf('I’m going to {0}', nameText));
                  setSheet('post');
                })}
              >
                <span style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0,0,0,0)', whiteSpace: 'nowrap' }}>
                  {L('Who’s going? กริ๊ง!')}
                </span>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" /><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" /></svg>
              </button>
              <span className="kp-lbl">{L('I’m going')}</span>
            </div>
          </div>
        );
      })}
      <div className="slide kp-first-slide">
        <div className="kp-ask-in">
          <div className="kp-ask-k" style={{ color: '#6EE7A8' }}>{L('YOUR PHOTO HERE')}</div>
          <div className="kp-ask-q" style={{ color: '#FFF7EC' }}>
            {Lf('Be the first in {0} today', selectedArea === 'All Bangkok' ? L('Bangkok') : L(selectedArea))}
          </div>
          <button
            type="button"
            className="kp-ask-btn"
            style={{ background: '#FF4FA3', color: '#fff' }}
            onClick={() => {
              setPostPhotoUrl('');
              setPostCaption('');
              // audit P2-2: a Reel takes its area from the pinned place (was always saved as "Ari" from All Bangkok)
              setPostArea(live ? null : selectedArea === 'All Bangkok' ? 'Ari' : selectedArea);
              setSheet('post');
            }}
          >
            {live ? L('Post a Reel') : L('Post a photo')}
          </button>
        </div>
      </div>
    </>
  );

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const renderQrCells = (seedMul = 7) =>
    Array.from({ length: 121 }, (_, idx) => {
      const x = idx % 11;
      const y = Math.floor(idx / 11);
      const isFinder = (x < 3 && y < 3) || (x > 7 && y < 3) || (x < 3 && y > 7);
      const isWhite = isFinder
        ? (x === 1 && y === 1) || (x === 9 && y === 1) || (x === 1 && y === 9)
        : (x * seedMul + y * 13 + x * y) % 3 === 0;
      return <i key={idx} className={isWhite ? 'w' : ''} />;
    });

  return (
    <div
      translate="no"
      className={`v8-app-root ${calmMode ? 'calm' : ''}${adminView ? ' kr-admin-view' : ''}${KR_LOWEND ? ' kr-lowend' : ''}`}
      data-demo={isDemo ? '1' : undefined}
      data-testid="kring-v8-root"
    >
      {live && adminView && !sheet && !goPlayer && <AdminViewPill L={L} panelHref={adminPanelHref(appBasePath())} onExit={exitAdminView} />}
      {/* Official #kr dual-ring SVG symbol from kringapp.com */}
      <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true">
        <defs>
          <linearGradient id="lensG" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#6874FB" />
            <stop offset=".38" stopColor="#3946E3" />
            <stop offset=".52" stopColor="#FBE4A8" />
            <stop offset=".6" stopColor="#C47FB8" />
            <stop offset=".78" stopColor="#A14FBF" />
            <stop offset="1" stopColor="#CE4BB1" />
          </linearGradient>
          <linearGradient id="coreG" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#FFFFFF" stopOpacity=".15" />
            <stop offset=".32" stopColor="#F9F1D9" />
            <stop offset=".6" stopColor="#FBE4A8" />
            <stop offset="1" stopColor="#FBE4A8" stopOpacity="0" />
          </linearGradient>
          <clipPath id="cA">
            <circle cx="392" cy="512" r="226" />
          </clipPath>
          <clipPath id="cAi">
            <circle cx="392" cy="512" r="150" />
          </clipPath>
          <symbol id="kr" viewBox="0 0 1024 1024">
            <g className="gB">
              <circle className="ring-b" cx="392" cy="512" r="225" fill="none" stroke="#3440E0" strokeWidth="60" />
            </g>
            <g className="gP">
              <circle className="ring-p" cx="632" cy="512" r="225" fill="none" stroke="#FF4FA3" strokeWidth="60" />
            </g>
            <g className="lens">
              <g clipPath="url(#cA)">
                <circle cx="632" cy="512" r="226" fill="url(#lensG)" />
              </g>
              <g clipPath="url(#cAi)">
                <circle cx="632" cy="512" r="150" fill="url(#coreG)" />
              </g>
              <g clipPath="url(#cA)">
                <circle cx="632" cy="512" r="225" fill="none" stroke="#FF4FA3" strokeWidth="60" />
              </g>
            </g>
          </symbol>
        </defs>
      </svg>
      <div className="v8-shell" id="phone">
        {/* Offline Banner with Retry */}
        {!isOnline && (
          <div
            role="status"
            style={{
              position: 'absolute',
              top: 12,
              left: 14,
              right: 14,
              zIndex: 85,
              background: 'rgba(23,21,32,0.96)',
              border: '1px solid rgba(255,196,77,0.55)',
              borderRadius: 14,
              padding: '8px 12px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 8,
              fontSize: 11,
              color: '#FFF7EC',
            }}
          >
            <span>
              {t.offlineBanner}
              {offlineQueueCount > 0 ? ` (${offlineQueueCount})` : ''}
            </span>
            <button
              type="button"
              onClick={() => {
                fetchBangkokWeather().then(setWeather);
                loadLiveData();
                retryImagesNow();   // 4 Dec (visual audit bug 1): photos that failed come back too
              }}
              style={{
                flex: 'none',   // 4 Dec (visual audit bug 16): "ลองใหม่" never wraps onto two lines
                whiteSpace: 'nowrap',
                minHeight: 32,
                padding: '6px 12px',
                borderRadius: 999,
                border: 0,
                background: '#FFC44D',
                color: '#0B0A12',
                fontWeight: 800,
                fontSize: 11,
                cursor: 'pointer',
              }}
            >
              {t.retry}
            </button>
          </div>
        )}

        {/* Chat Bubble Top-Right on Feed & People ONLY (HIDDEN on Deals & Me). T-301 (T301-004): hidden whenever ANY sheet or the
            Reel player is open (a member's card 'persondetail', a profile, …), so their ⋯ Report/Block and close buttons are never covered */}
        {jpAct && jpWhy && !signedIn && !v5Uid ? (
          <JoinPrompt key={`${jpAct.why}|${jpAct.name}`} lang={lang} why={jpAct.why} title={actTitle(lang, jpAct.why, jpAct.name)} emailLabel={g.email}
            onClose={dropJoinAct}
            onEmail={() => { setJpAct(null); setJpWhy(null); setSignInNotice(''); setSignInEmail(true); setSheet('signin'); }}
            onFallback={() => { setJpAct(null); setJpWhy(null); setSignInNotice(''); setSignInEmail(false); setSheet('signin'); }} />
        ) : null}
        {live && !signedIn && !v5Uid ? <TourLayer lang={lang} f={tour} /> : null}
        {/* 23 Dec (founder): a signed-out visitor keeps the language choice in reach on the Feed too (a returning guest no longer gets the tour,
            whose first step has this pill). Not while the tour, a sheet or the join card is up: the join card and the sign-in sheet carry their own line.
            23 Dec (2): ONE control on every guest screen (Reels, Ask BKK, Soi, People, Treasure, Me); where it sits on each: LangPick.tsx / langPick.css. */}
        {(() => { const at = guestAt(tab, feedMode); return at && guestPillOn({ live, signedIn, hasSession: !!v5Uid, sheet: !!sheet, tour: !!tour.phase, joinCard: !!jpWhy || !!twinJoin, admin: !!adminView }) ? <LangPick key={at} lang={lang} kind="feed" at={at} id="guestLang" /> : null; })()}
        {foMine && tab === 'feed' && !sheet && !tour.phase && !foUp && (!v5AuthReady || !totPub) ? <div className="fo fo-wait" aria-hidden="true" /> : null}
        {foUp && totPub ? <FirstOpen lang={lang} L={L} d={totPub} joinUp={keepAsk} onVote={foVote} onSkip={() => setFo(false)} onDone={() => setFo(false)} onJoin={foJoin} onJoinDismiss={() => setKeepAsk(false)} /> : null}
        {live && signedIn && v5Card && !adminView ? <FoWelcome lang={lang} idle={tab === 'feed' && !sheet && !firstRun && !fhOpen && !faceIntro} onAnswer={() => { setTab('feed'); pickFeedMode('ask'); }} /> : null}
        {keepAsk && guestCold && !sheet && !v5Uid ? (
          <VisitorLanding lang={lang} keep proof={null} onPeek={() => { setKeepAsk(false); if (foUp) foLater(); else setKeepTot(null); }}
            later={foUp ? (foLaterN < 2 ? { label: foTx(lang).later } : null) : undefined}
            mys={keepTot && totPub ? { faces: keepTot === 'a' ? totPub.a_blur : totPub.b_blur, line: totV2Tx(lang).open } : null}
            onFallback={() => { setKeepAsk(false); setSignInNotice(''); setSignInEmail(false); setSheet('signin'); }}
            onEmail={() => { setKeepAsk(false); setSignInNotice(''); setSignInEmail(true); setSheet('signin'); }} />
        ) : null}
        {twinJoin && totPub && !signedIn && !v5Uid ? (
          <TwinJoinSheet lang={lang} d={totPub} k={twinJoin} lineOn={travGo.lineOn} googleOn={travGo.goog} prize={onbV2(lang).prize} trust={onbV2(lang).trust}
            v2={onb2.reveal || totPub.day.startsWith('bank') ? { invite: ivInviter && !ivHost ? { name: ivInviter.name, photo: ivInviter.photo } : null } : null} out={travGo.out} outLabel={inAppTx(lang).open}
            line={tcTx(lang).line} google={onbV2(lang).google} email={onbV2(lang).email} onClose={() => setTwinJoin(null)} onChange={totRepick}
            onJoin={(via) => { if (via === 'email') { setTwinJoin(null); setIvMode('bar'); setSignInNotice(''); setSignInEmail(true); setSheet('signin'); return; } void travGo.go(via); }} />
        ) : null}
        {fhSent && sheet === 'verify' ? (
          <JoinedMoment lang={lang} sent={f1(onbV2(lang).sentH, fhSent)} prize={onbV2(lang).prize}
            onTot={() => { v5LogClient('joined_next', 'tot'); setSheet(null); setTab('feed'); pickFeedMode('ask'); }}
            onFeed={() => { v5LogClient('joined_next', 'feed'); setSheet(null); setTab('feed'); pickFeedMode('reels'); }} />
        ) : null}
        {travJoin && !signedIn && !v5Uid ? (
          <TravellerJoin lang={lang} lineOn={travGo.lineOn} googleOn={travGo.goog} onClose={() => setTravJoin(false)}
            onJoin={(via) => { if (via === 'email') { setTravJoin(false); setIvMode('bar'); setSignInNotice(''); setSignInEmail(true); setSheet('signin'); return; } void travGo.go(via); }} />
        ) : null}
        {fhOpen && fhT ? <FirstHelloSheet lang={lang} L={L} name={inviterShort(fhT.name)} photo={fhT.photo} body={fhText ?? fhBody(fhT.name)} onBody={fhText === null ? undefined : setFhText} verified={!unvRef.current} aws={fhAws} busy={fhBusy} onGo={goFirstHello} onLater={() => setFhOpen(false)} v2={fhV2} /> : null}
        {faceIntro ? <FaceIntroSheet lang={lang} why={faceIntro} stats={faceIntroStats} v2={onb2.face ? { aws: fhAws } : null} onClose={() => setFaceIntro(null)} onStart={() => { setFaceIntro(null); setVerifyMode('me'); setSheet('verify'); }} /> : null}
        {/* revamp round 3: the Kring rings button opens the board from every main tab (on Me it sits above the eye) */}
        {rv7 && live && signedIn && v5Card && v5Uid && !sheet && !goPlayer && !adminView && (tab as string) !== 'me' ? (
          <button type="button" className={`kr7-ring${tab === 'me' ? ' up' : ''}${tab === 'feed' && feedMode === 'reels' ? ' top' : ''}`} id="kr7Ring" aria-label={rv7Tx(lang)('rankingH')}
            onClick={(e) => { const el = e.currentTarget; el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); window.setTimeout(() => setSheet('ranking'), 200); }}>
            <span className="kr7-float"><Kr7Rings /></span><i className="kr7-shadow" aria-hidden="true" />
          </button>
        ) : null}
        {/* one-8dec tester: signed-out first screen gets one line with the reason to join (item 37). Waits 1.8 s so a member never sees it flash while the session loads */}
        {live && !signedIn && !v5Uid && joinStripOk && !keepAsk && !jpWhy && !twinJoin && !travJoin && ivMode !== 'card' && !sheet && !goPlayer && !adminView && tab === 'feed' && feedMode === 'reels' ? (   /* 24 Dec: only over Reels; it covered answers on Ask BKK and the writing line in Thread */
          <button type="button" className="kr8-joinstrip" id="kr8JoinStrip" onClick={() => { gateWhyRef.current = 'tap'; guestJoin(); }}>
            <span>{vmTx(lang).prize.split(' + ')[0].split(' + ')[0]}</span><b>{vmTx(lang).youBtn}</b>
          </button>
        ) : null}
        {/* one-8dec: a small Help entry on every tab (not over full-screen Reels). 10 Dec tidy: on Me it is a round button in the top bar (#meHelpTop) */}
        {live && signedIn && v5Card && !sheet && !goPlayer && !adminView && !(tab === 'feed' && feedMode === 'reels') && tab !== 'people' && !(rv7 && ME_V2 && tab === 'me') ? (
          <button type="button" className="kr8-qhelp" id="kr8QHelp" aria-label={L('Help')} onClick={() => setSheet('help')}>?</button>
        ) : null}
        {/* revamp 7 Dec: Who visited your profile (Me, bottom-right above the tabs; hidden with 0 visitors in 7 days) */}
        {rv7 && live && signedIn && v5Card && v5Uid && tab === 'me' && !sheet && !goPlayer && !adminView ? (
          <V7Visitors lang={lang} uid={v5Uid} onPerson={(id) => void openProfile(id)}
            onHi={(v) => { if (v.id) openSayHi(v.name, v.photo || initialAvatar(v.name), L('Visited your profile'), v.id); }} />
        ) : null}
        {/* 17 Dec: group screen lives outside the Feed section so it opens on People too (it was invisible there) */}
        {live && signedIn && grpOpen ? <GoGroupScreen slug={grpOpen.slug} fresh={grpOpen.fresh} lang={lang} hidden={!!sheet || adminView}
            onClose={() => setGrpOpen(null)} toast={showToast} onPerson={(id) => void openProfile(id)}
            needFace={() => unvRef.current} openVerify={() => { setVerifyMode('me'); setSheet('verify'); }} onChanged={loadStoryGroups}
            onSayHi={(x, v) => { if (x.hi === 'none') { kitHelloRef.current = { text: v.text, t: Date.now() }; grpOpenersRef.current = { list: v.openers, t: Date.now() }; } openSayHi(x.first_name, x.photo || initialAvatar(x.first_name), v.tag, x.user_id, false); }} /> : null}
        {(tab === 'feed' || tab === 'people') && !sheet && !goPlayer && (
          <button
            type="button"
            className={`chat-fab${tab === 'feed' && feedMode !== 'reels' ? ' at-solid' : ''}`}
            id="chatFab"
            aria-label={L('Messages')}
            onClick={() => setSheet('inbox')}
          >
            <svg viewBox="0 0 24 24">
              <path d="M21 12a8.5 8.5 0 0 1-8.5 8.5c-1.5 0-2.9-.4-4.1-1.1L3 21l1.6-5.2A8.4 8.4 0 0 1 3.5 12 8.5 8.5 0 0 1 12 3.5 8.5 8.5 0 0 1 21 12Z" />
            </svg>
            {hasUnreadChat && !unvRef.current && <span className={`badge${unreadN > 0 ? ' wv-n' : ''}`} id="chatBadge">{unreadN > 0 ? unreadLabel(unreadN) : ''}</span>}
            {unvRef.current ? <LockIc className="unv-fl" /> : null}
          </button>
        )}

        {/* ==================== 1. FEED SCREEN ==================== */}
        <section
          className={`v8-screen ${tab === 'feed' ? 'active' : ''} at-has-sw${feedMode !== 'reels' ? ' at-on' : ''}${feedMode === 'soi' ? ' soi-on' : ''}${feedMode === 'reels' && nextStep ? ' nx-on' : ''}${postedShare ? ' posted-on' : ''}${nfShow ? ' nf-on' : ''}${onbFeed ? ' onb-on' : ''}`}
          id="s-feed"
          aria-label={L('Feed')}
        >
          {((live && signedIn) || duoDemo) && tab === 'feed' && feedMode === 'reels' && !sheet ? <DuoCard lang={lang} signedIn={signedIn} myName={v5Card?.first_name || ''} myPhoto={meProfile?.photo || null} onAsk={(q) => { setAskOpenThread(q); pickFeedMode('ask'); }} onVerify={() => { setVerifyMode('me'); setSheet('verify'); }} /> : null}
          {/* 17 Dec (founder): the 'Going together' pill row is removed (cluttered); groups are reached from the People story bubbles only */}
          {live ? <GoJoinRunner live={live} uid={v5Uid || null} hasCard={!!v5Card} lang={lang} unverified={() => unvRef.current} openVerify={() => { setVerifyMode('me'); setSheet('verify'); }} onJoined={(slug) => openGroup(slug, true)} /> : null}
          {newPillVisible && newRowsCount > 0 && feedItems.length > 0 && (
            <button
              type="button"
              className="newpill on"
              id="newpill"
              onClick={() => {
                setNewPillVisible(false);
                setNewRowsCount(0);
                if (feedScrollRef.current) {
                  feedScrollRef.current.scrollTo({ top: 0, behavior: 'smooth' });
                }
              }}
            >
              <span className="dot" />
              {newRowsCount} {tx8("new since you left · tap to jump")}</button>
          )}

          {/* Top Bar: Area Chips (never show · 0; mint live dot only when area has posts).
              15 Nov (founder): hidden from the feed for now, the video stays clean; posting lives on Me. One flag brings it back. */}
          {(FEED_TOP_BAR || !live) && <div className="feed-top">
            <button
              type="button"
              className="kp-plus glass"
              aria-label={L('Create post')}
              onClick={openCreate}
            >
              <svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14" /></svg>
            </button>
            {(
              [
                'Ari',
                'Siam',
                'Thonglor',
                'Talad Noi',
                'Yaowarat',
              ] as const
            ).map((area) => {
              const areaCount =
                feedItems.filter((f) => f.area === area).length +
                ((stories[area] && stories[area].length) || 0);
              const hasAreaPosts = areaCount > 0;
              const isSelected = selectedArea === area;
              return (
                <button
                  type="button"
                  key={area}
                  className={`spill kp-area ${hasAreaPosts && !seenStoryAreas[area] ? 'new' : ''} ${isSelected ? 'on' : ''}`}
                  onClick={() => {
                    if (isSelected) { setSelectedArea('All Bangkok'); return; }
                    setSelectedArea(area);
                    if (
                      stories[area] &&
                      stories[area].length > 0
                    ) {
                      setActiveStoryArea(area);
                      setActiveStoryIndex(0);
                      setSeenStoryAreas((prev) => ({ ...prev, [area]: true }));
                      setSheet('story');
                    }
                  }}
                >
                  {L(area)}{hasAreaPosts ? ` · ${areaCount}` : ''}
                </button>
              );
            })}
          </div>}
          {Number.isFinite(weather.tempC) && (
            <button type="button" className="spill kp-wx glass" onClick={() => setSheet('weather')}>
              {weather.conditionIcon} {weather.tempC}°
            </button>
          )}
          <AskSwitch L={L} mode={feedMode} onMode={pickFeedMode} dot={!askSeen} soi={rv7} />
          {feedMode === 'ask' && (
            <AskThaiView key={askOpenThread || 'ask'} openThread={askOpenThread || undefined} openAnswer={!!askOpenThread && askAnswerFor === askOpenThread} L={L} api={askApi}
              askLayout={live && signedIn && v5Card && !adminView ? ASK_LAYOUT : 0}
              openTot={askTot} onTotOpened={() => setAskTot(false)}
              totSlot={(mode) => (mode === 'chip' ? <ThisOrThatChip lang={lang} /> : <><ThisOrThatCard lang={lang} inline compact={mode === 'hero' ? undefined : mode} alike={() => <VoteTwinsRow lang={lang} L={L} area={(a) => kxArea(lang, a, L)} onHi={(t, d) => void twinHi(t, d)} toast={showToast} hiLeft={twinHiLeft} parrots={{ uid: v5Uid, tick: parrotTick, onParrot: parrotHi }} />} />{rv7 && mode === 'hero' ? <V7TotRule lang={lang} /> : null}</>)}
              topSlot={live && !signedIn && !v5Uid && totPub ? (tour.phase && tour.voted ? <TourVoted lang={lang} d={totPub} k={tour.voted} onPick={totPick} /> : <TotTeaser lang={lang} d={totPub} onPick={totPick} keep={guestCold} />) : live && signedIn && v5Card && !adminView ? <><ThisOrThatCard lang={lang} inline alike={() => <VoteTwinsRow lang={lang} L={L} area={(a) => kxArea(lang, a, L)} onHi={(t, d) => void twinHi(t, d)} toast={showToast} hiLeft={twinHiLeft} parrots={{ uid: v5Uid, tick: parrotTick, onParrot: parrotHi }} />} />{rv7 ? <V7TotRule lang={lang} /> : null}</> : null} me={askMeRef.current}
              alikeSlot={(qid) => alikeRow('ask', qid, 'result')} areas={V5_AREAS} areaLabel={(a) => kxArea(lang, a, L)}
              defaultArea={(live && v5Card?.area) || 'Bangkok'} need={requireSignInForAction} officialOnly={rv7} toast={showToast} refCode={getMyRef()}
              shareLink={(url, text) => void shareNow(url, text)}
              onPerson={(p) => (p.official ? setSheet('official') : void openProfile(p.id))} />
          )}
          {rv7 && feedMode === 'soi' ? (
            <V7Soi key={`soi-${soiOpen.n}`} active={tab === 'feed'} lang={lang} uid={v5Uid || null} who={live && signedIn && v5Card ? 'member' : live && v5Uid ? 'visitor' : 'out'} verified={!unvRef.current}
              myName={v5Card?.first_name || user.name || ''} myPhoto={meProfile?.photo || v5Card?.photo || null} toast={showToast} open={soiOpen.s} onOpened={() => setSoiOpen((o) => (o.s ? { ...o, s: null } : o))}
              onJoin={(why) => { gateWhy(why || 'reply'); requireSignInForAction(() => undefined); }} onVerify={() => { setVerifyMode('me'); setSheet('verify'); }}
              onComments={(id) => openComments(id)} onQuestion={(q) => { setAskOpenThread(q); pickFeedMode('ask'); }}
              onShare={(text, q) => void shareNow(withRef(`${location.origin}${import.meta.env.BASE_URL || '/app/'}?feed=${q ? 'ask&ask=' + q : 'soi'}`, getMyRef()), text)}
              luckLink={() => withRef(`${location.origin}${import.meta.env.BASE_URL || '/app/'}?feed=soi`, getMyRef())}
              onPeople={() => setTab('people')} onDeals={() => setTab('deals')} onToday={(tools) => { setTab('people'); askTodayCard(tools ? 'tools' : 'today'); }}
              steps={myNext?.steps || null} onInbox={() => setSheet('inbox')} onVote={() => { setAskOpenThread(null); setAskTot(true); pickFeedMode('ask'); }}
              onVisitorGo={() => { try { localStorage.setItem('kr8_visitor_intent', String(Date.now())); localStorage.setItem('kr8_soi_return', '1'); } catch { /* private */ } }} />
          ) : null}
          {/* rv4 (founder pick Feed A): no floating "next step" pill over the Reel (e.g. "We're checking your Reel"); that status lives on Me */}
          {postedShare && tab === 'feed' ? null /* audit 18 Nov: the post-success share takes this spot (it overlapped the pill) */ : RV4_FEED_PILL && feedMode === 'reels' && nextStep ? (
            <NextStepCard step={nextStep} variant="pill" lang={lang} L={L} Lf={Lf} onGo={() => nextGo('feed')} onHide={nextHide} />
          ) : twinIn && tab === 'feed' && feedMode === 'reels' && !sheet ? (
            <TwinInBar lang={lang} thumb={twinIn.twin?.thumb || null} onOpen={() => { activeThreadIdRef.current = twinIn.id; setActiveThreadId(twinIn.id); setSheet('thread'); }} />
          ) : firstRun && fhT && !fhOpen && tab === 'feed' && !sheet ? (   /* 5 Dec: the hello reminder shows on Ask BKK too */
            <FirstHelloBar lang={lang} name={inviterShort(fhT.name)} photo={fhT.photo} onOpen={() => setFhOpen(true)} />
          ) : unvRef.current && live && tab === 'feed' && feedMode === 'reels' && !sheet && !goPlayer && !faceIntro && !fhOpen ? (
            /* 24 Dec: until the face check is done, one slim bar where "Join" sits for a visitor */
            <button type="button" className="kr8-joinstrip gin-bar" id="faceBar" lang={lang} onClick={() => setFaceIntro('me')}>
              <span>{g.faceBar}</span><b aria-hidden="true">›</b>
            </button>
          ) : onbFeed && onb ? (
            /* m214: the first-visit steps take the ticker's place for the first 3 days (never together with a sheet).
               Retention 10 attention order: first-visit steps > today's task reminder > 5pm banner > prize ticker — one at a time. */
            <OnbStrip lang={lang} st={onb} onGo={onbGo} onHide={onbHideNow} extra={<Follow3Row lang={lang} onOpen={() => setF3Open(true)} />} />
          ) : b5BanOn && !attnBubble ? (
            /* Retention 10: 17:00–19:00 Bangkok the "Bangkok at 5" banner takes the ticker's place (in-app only, no push) */
            <B5Banner lang={lang} onOpen={() => setB5Open(true)} onHidden={() => setB5Tick((n) => n + 1)} />
          ) : e9.banner && !nextStep && feedMode === 'reels' && !adminView ? (
            <E9Banner lang={lang} kind={e9.banner} passed={e9.passed} last={e9.last} me={meProfile?.photo || v5Card?.photo || null} onHide={e9.hideBanner} onPost={() => { setTab('me'); kxPostAt(); }} />
          ) : PRIZE_TICKER_ON_FEED && !nextStep && feedMode === 'reels' && live && signedIn && v5Card && v5Uid && kxWeek ? (
            <PrizeBanner variant="ticker" lang={lang} uid={v5Uid} week={kxWeek} hideTick={prizeHideTick} onHide={() => setPrizeHideTick((n) => n + 1)}
              onOpen={() => { setTab('me'); setSheet('ranking'); }} />
          ) : null}

          {/* 0171 daily tasks (founder 20 Nov): orb A on the left edge, check-in toast, watch-3 bar, reminder bubble; signed-in members only */}
          {tab === 'feed' && feedMode === 'reels' && live && signedIn && v5Card && v5Uid && !adminView && !sheet && !unvRef.current && (
            <TasksFeed lang={lang} quiet={!!(onbFeed && onb)} name={v5Card.first_name || ''} verified={!!(meProfile?.verified || v5Card.verified || faceOkNow)} scrollEl={feedScrollRef.current}
              onAsk={(q) => { setAskOpenThread(q); pickFeedMode('ask'); }}
              onVerify={() => { setVerifyMode('me'); setSheet('verify'); }} />
          )}
          {/* 8 Dec (conversion revamp): ONE promise panel over the real Reels feed (the dock stays free); "peek" just closes it. No green bar over the content any more. */}
          {ivMode === 'card' && ivInviter && !signedIn && !v5Uid && !sheet && tab === 'feed' ? (
            <VisitorLanding lang={lang} poster={feedItems.find((x) => (x as V5FeedItem).v5Kind === 'reel' && !x.reelPending && x.poster)?.poster} inviterName={ivHost ? undefined : ivInviter.name}
              proof={(() => { const f = pickProofReel(feedItems as V5FeedItem[]); return f ? { name: f.name || '', photo: realFace(f) || null, at: f.at } : null; })()}
              onPeek={() => setIvMode('bar')}
              onFallback={() => { setIvMode('bar'); setSignInNotice(''); setSignInEmail(false); setSheet('signin'); }}
              onEmail={() => { setIvMode('bar'); setSignInNotice(''); setSignInEmail(true); setSheet('signin'); }} />
          ) : null}
          {cardDue && tab === 'feed' && feedMode === 'reels' && !sheet && !goPlayer ? (
            /* 5 Dec (Thai onboarding test): signed in but the card isn't finished → finish it, never "Join free" again */
            <button type="button" className="kr8-joinstrip gin-bar" id="finishBar" lang={lang} onClick={(e) => { e.stopPropagation(); setSheet('v5card'); }}>
              <span>{g.finishCard}</span><b>{g.finishBtn}</b>
            </button>
          ) : null}
          {guestToday && !signedIn && !v5Uid && !sheet ? createPortal(
            <TodayCard th={lang === 'th'} start={startedOnTools ? 'tools' : 'today'} data={guestToday} onClose={() => setGuestToday(null)} onMakePlan={guestTodayJoin} onOpenGroup={guestTodayJoin}
              needFace={() => true} openVerify={guestTodayJoin} onChanged={() => undefined} toast={showToast} />, document.querySelector('.v8-app-root') || document.body) : null}
          {jpWhy && !jpAct && ivMode !== 'card' && !signedIn && !v5Uid && tab === 'feed' && !sheet && (
            <JoinPrompt lang={lang} why={jpWhy} onClose={() => setJpWhy(null)} onFallback={() => { setJpWhy(null); setSignInNotice(''); setSheet('signin'); }} />
          )}
          <E9Popups e={e9} lang={lang} name={v5Card?.first_name || ''} base={import.meta.env.BASE_URL || '/'} link={e9Link()} toast={showToast}
            onThanks={(id) => { if (id) void openProfile(id); }} onLuck={() => { try { window.dispatchEvent(new CustomEvent('kr8:soi', { detail: 'luck' })); } catch { /* old browser */ } }} />
          {nfOn && !(guestCold && tour.phase) && tab === 'feed' && feedMode === 'reels' ? (
            <NewFacesRow L={L} items={newFaces} away={!nfShow} onReel={openNewFaceReel}
              lead={<>
                <FeedStoryLead L={L} lang={lang} groups={pplStoryGroups} onOpenGroup={openGroup} onGroupChanged={() => { loadStoryGroups(); loadToday(); }}
                  needFace={() => unvRef.current} openVerify={() => { setVerifyMode('me'); setSheet('verify'); }} today={todayData} guest={guestCold} onMakePlan={guestCold ? guestPlan : openPlanComposer} toast={showToast} />
                {b5Row10?.items?.length ? <B5Tile lang={lang} onOpen={() => setB5Open(true)} /> : null}
              </>}
              onAnswer={(f) => { v5LogClient('newfaces_open', 'ans'); if (f.post_id) { setAskOpenThread(f.post_id); pickFeedMode('ask'); } }} />
          ) : null}
          {/* Vertical Snap Feed or Redesigned V9 Feed Hub */}
          {feedItems.length === 0 ? (
            <div className="feed-scroll" id="feedScroll" ref={feedScrollRef}>
              {live && !feedSettled ? (
                // 16 Nov perf 2: while the feed is on its way, keep the first Reel's poster the loading screen already showed
                <FeedWait lang={lang} poster={boot0Poster} />
              ) : renderFillerSlides()}
            </div>
          ) : (
            <div className="feed-scroll" id="feedScroll" ref={feedScrollRef}>
              {withVoteCards((selectedArea === 'All Bangkok'
                ? feedItems
                : feedItems.filter((item) => !item.area || item.area === selectedArea)
              ).filter((item) => item.type !== 'ask').map((p, idx) => {
                if (p.type === 'deal') {
                  return (
                    <div className="slide deal-slide" key={p.id || idx}>
                      <div className="deal-card-f">
                        <div
                          className="hero"
                          style={{ backgroundImage: `url('${p.img}')` }}
                        >
                          <span className="badge-t">{t.todaysTreat}</span>
                        </div>
                        <div className="body">
                          <div className="venue">{p.venue}</div>
                          <h3>{p.title}</h3>
                          <div className="row">
                            <div>
                              <div className="price">
                                <b>฿{p.now}</b>
                                <s>฿{p.was}</s>
                              </div>
                              <span className="sub">
                                {formatTravellerCurrency(p.now || 140, dispCur)} ·{' '}
                                {isDemo ? L('Example') : tx8("{0} claimed today", p.claimed)}
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                const found =
                                  deals.find((d) => d.id === p.dealId) || deals[0];
                                if (found) handleClaimDeal(found);
                              }}
                            >
                              {p.dealId && claimedDeals[p.dealId]
                                ? t.showCode
                                : L('Claim · 2 taps')}
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                }

                const isSaved = Boolean(p.id && savedIds[p.id]);
                // m338: a photo with music behaves like a Reel on the feed (sound, rails, caption), apart from Share
                const pmC = p.id && !p.video ? pmMap[p.id] : undefined;
                const pmT = pmC && pmLib ? pmLib.find((x) => x.id === pmC.track) || null : null;
                const rl = !!p.video || !!pmC;
                return (
                  <div className={`slide${rl ? ' has-reel' : ''}`} key={p.id || idx} data-post-id={p.id} onClick={rl ? (e) => handleReelTap(e, p) : undefined}>
                    {p.video ? (
                      <V5ReelVideo src={p.video} poster={p.poster} first={idx === 0} label={tx8("Reel · {0} · {1}", p.name || '', p.area || '')} soundHint={L('Tap for sound 🔊')}
                        postId={live && p.id && !p.reelPending && !(p as V5FeedItem).mine ? (p.id as string) : undefined}
                        pending={undefined /* 20 Nov founder: no 'waiting for a quick check' label on the Feed; the status lives in Me/Activity */}
                        onViewed={live && !fo /* first open covers the Feed: a Reel nobody saw is not counted */ && !adminView && !adminWantedRef.current && p.id && !p.reelPending && !(p as V5FeedItem).mine ? () => void v5LogView(p.id as string) : undefined} />
                    ) : pmC ? (
                      <V5PhotoMusic photo={p.img || ''} choice={pmC} track={pmT} first={idx === 0} label={`${L('Photo')} · ${p.name || ''} · ${p.area || ''}`} soundHint={L('Tap for sound 🔊')} />
                    ) : (
                    <LazyBg url={String(p.img || '')} now={idx < 2} />
                    )}
                    <div className="scrim" />
                    {rl && heartBurst?.id === p.id && (
                      <span key={heartBurst.n} className="reel-heart-burst" aria-hidden="true">♥</span>
                    )}
                    <div className="rails">
                      {(rl || rv7) && !p.reelPending && (
                        <button
                          type="button"
                          className={`rail like${p.liked ? ' on' : ''}`}
                          data-act="like"
                          aria-label={L('Like')}
                          aria-pressed={!!p.liked}
                          onClick={() => handleLikeReel(p)}
                        >
                          <svg viewBox="0 0 24 24">
                            <path d="M12 21s-7.5-4.6-9.5-9.2C1.2 8.7 3.1 5 6.7 5c2.1 0 3.6 1.1 4.3 2.4h2C13.7 6.1 15.2 5 17.3 5c3.6 0 5.5 3.7 4.2 6.8C19.5 16.4 12 21 12 21z" />
                          </svg>
                          <span className="lbl">{p.likes ? p.likes : rl ? '' : L('Like')}</span>
                        </button>
                      )}
                      {(rl || rv7) && !p.reelPending && live && (
                        <button type="button" className={`rail cmt${commentInfo[p.id]?.off ? ' off' : ''}`} data-act="comments" data-off={commentInfo[p.id]?.off ? '1' : undefined}
                          aria-label={commentInfo[p.id]?.off ? L('Comments are off for this Reel.') : L('Comments')} onClick={() => openComments(p.id)}>
                          <svg viewBox="0 0 24 24">
                            <path d="M20.5 11.6c0 4.4-3.8 7.9-8.5 7.9-1.3 0-2.6-.3-3.7-.8L3.5 20l1.2-3.9c-.8-1.3-1.2-2.8-1.2-4.5C3.5 7.2 7.3 3.7 12 3.7s8.5 3.5 8.5 7.9z" />
                          </svg>
                          {/* 4 Dec: comments off → the icon stays (greyed) with a small "off"; the tap opens the sheet's "Comments are off for this Reel." line */}
                          <span className="lbl">{commentInfo[p.id]?.off ? L('off') : commentInfo[p.id]?.n ? commentInfo[p.id].n : ''}</span>
                        </button>
                      )}
                      {!rl && (
                      <button
                        type="button"
                        className="rail hi"
                        aria-label={t.sayHi}
                        onClick={() =>
                          openSayHi(
                            p.name || 'Member',
                            p.av || initialAvatar(p.name),
                            `${Lf('Replying to {0} post', kxArea(lang, p.area || 'Bangkok', L))} · ${Lf('Speaks {0}', langWords(p.langs || 'TH · EN'))}`,
                (p as { authorId?: string }).authorId,
                Boolean(rl)
              )
                        }
                      >
                        <svg viewBox="0 0 24 24">{/* S: waving hand (the bell read as notifications) */}
                          <path d="M7.5 12.5V6.8a1.4 1.4 0 0 1 2.8 0v4.7M10.3 11V4.9a1.4 1.4 0 0 1 2.8 0V11M13.1 11V5.8a1.4 1.4 0 0 1 2.8 0v6.4M15.9 10.6V8.6a1.4 1.4 0 0 1 2.8 0v5.2c0 4.1-2.7 7.2-6.5 7.2-2.6 0-4.1-1.1-5.6-3.3l-2.3-3.6a1.45 1.45 0 0 1 2.3-1.75l1 1.25M3.2 6.2c.4-1.4 1.3-2.6 2.6-3.3M19.6 3.3c1.2.7 2 1.8 2.3 3.1" />
                        </svg>
                        <span className="lbl">{t.sayHi}</span>
                      </button>
                      )}
                      <button
                        type="button"
                        className="rail"
                        data-act="save"
                        aria-label={t.save}
                        onClick={() => handleToggleSave(p.id)}
                        style={
                          isSaved
                            ? {
                                // Kring Light: no ring on video icons; the green icon shows it is saved
                                color: '#6EE7A8',
                              }
                            : undefined
                        }
                      >
                        <svg viewBox="0 0 24 24">
                          <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
                        </svg>
                        {rl ? null : <span className="lbl">{isSaved ? t.saved : t.save}</span>}
                      </button>
                      {(p.video || rv7) && !p.reelPending && !pmC && (
                        <button type="button" className="rail" data-act="share" aria-label={L('Share')} onPointerDown={() => prefetchReelLink(p.id)} onClick={() => void shareReel(p)}>
                          <svg viewBox="0 0 24 24">
                            <path d="M4 12v7a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7M16 6l-4-4-4 4M12 2v14" />
                          </svg>
                        </button>
                      )}
                      {rl && !(p as V5FeedItem).mine && (
                        <button type="button" className="rail more" data-act="more" aria-label={L('More')} onClick={() => openReelSheet(p, 'reelmore')}>
                          <svg viewBox="0 0 24 24">
                            <circle cx="5" cy="12" r="1.4" /><circle cx="12" cy="12" r="1.4" /><circle cx="19" cy="12" r="1.4" />
                          </svg>
                        </button>
                      )}
                    </div>
                    <div className={`meta${rl ? ' reel-meta' : ''}`}>
                      {rl && live && signedIn && feedPlans[p.id] ? <PlanLine th={lang === 'th'} plan={feedPlans[p.id]!} onJoin={(c) => void joinPlan(c)} onOpen={(c) => openGroup(c.slug, false)} /> : null}
                      <div className="who">
                        {live && ((p as V5FeedItem).authorId || (!signedIn && rl && !p.reelPending)) ? (
                          <button type="button" className="av-btn" data-act="author-av" aria-label={p.name || ''} onClick={(e) => { e.stopPropagation(); void openAuthor(p); }}><img className="av" src={p.av} alt="" loading="lazy" decoding="async" /></button>
                        ) : <img className="av" src={p.av} alt={p.name || ''} loading="lazy" decoding="async" />}
                        <div>
                          <div className="nm">
                            {live && ((p as V5FeedItem).authorId || (!signedIn && rl && !p.reelPending)) ? (
                              <button type="button" className="reel-author" data-act="author" onClick={(e) => { e.stopPropagation(); void openAuthor(p); }}
                                style={{ background: 'none', border: 0, padding: 0, color: 'inherit', font: 'inherit', cursor: 'pointer' }}>{p.name}</button>
                            ) : <span className="reel-author">{p.name}</span>}{' '}
                            {(p as { verified?: boolean }).verified === true && (
                            <button
                              type="button"
                              className="v"
                              onClick={() => setSheet('verified')}
                              style={{
                                background: 'none',
                                border: 0,
                                padding: 0,
                                cursor: 'pointer',
                              }}
                            >
                              ✓{rl ? '' : ` ${t.verifiedLabel}`}
                            </button>
                            )}
                            {p.at ? <span className="kr-pt" data-post-time="1">{postAgo(p.at)}</span> : null}
                          </div>
                          {/* S (15 Nov): handles + languages left the Reel overlay (they are on the profile, one tap on the name) */}
                          {!rl ? <div className="langs">{rvLangs(String(p.langs || "").split(/\s*·\s*/).filter(Boolean))}</div> : null}
                        </div>
                        {rl && !(p as V5FeedItem).mine && !p.reelPending ? (
                          <button type="button" className={`rv4-hi${unvRef.current ? ' locked' : ''}`} data-act="hi" aria-label={t.sayHi}
                            onClick={(e) => { e.stopPropagation(); const pl = kxFeedX[p.id]?.places?.[0];
                              // 3 Dec (founder variant C): Say hi on a Reel = "Reply to this Reel" (the Reel card + one-tap stickers)
                              if (live && (p as V5FeedItem).authorId) {
                                openReelReply({ postId: p.id, name: p.name || 'Member', photo: p.av || null, poster: p.poster || null, caption: rrCaption(p.cap),
                                  place: pl ? goPlaceName(lang, L, pl.name_en, pl.name_th) : kxArea(lang, p.area || 'Bangkok', L) }, (p as V5FeedItem).authorId);
                                return;
                              }
                              openSayHi(
                              p.name || 'Member',
                              p.av || initialAvatar(p.name),
                              `${Lf('Replying to {0} post', kxArea(lang, p.area || 'Bangkok', L))} · ${Lf('Speaks {0}', langWords(p.langs || 'TH · EN'))}`,
                              (p as { authorId?: string }).authorId,
                              true,
                              pl ? (lang === 'th' ? pl.name_th || pl.name_en : pl.name_en) : undefined
                            ); }}>
                            {unvRef.current ? <LockIc className="unv-hl" /> : <span className="rv-hi-rings" aria-hidden="true"><i /><i /></span>}{t.sayHi}
                          </button>
                        ) : null}
                        {!rl && p.area && <span className="atag">{p.area}</span>}
                        {p.here && <span className="here">{t.hereNow}</span>}
                        {p.bestOfWeek && (
                          <span className="atag">{L("★ Best of week")}</span>
                        )}
                      </div>
                      {rl ? (() => {
                        // S: ONE small pin "📍 place · area"; no place → the area only
                        const kp = kxFeedX[p.id]?.places?.[0];
                        // 24 Nov audit: a Reel may carry two places, and the second one was dropped here with no sign of it
                        const kp2 = kxFeedX[p.id]?.places?.[1];
                        if (kp) return (
                          <>
                          <button type="button" className="reel-pin" data-act="place" data-place-chip={kp.id} onClick={(e) => { e.stopPropagation(); kxOpenPlace(kp.id, { name_en: kp.name_en, name_th: kp.name_th, area: kp.area }, true); }}>
                            {/* polish #12: one language per pin (Thai UI: Thai name · Thai area; a place with no Thai name stays all English) */}
                            <RvPin /><b>{lang === 'th' && kp.name_th ? kp.name_th : tx8(kp.name_en)}</b>{kp.area && kxArea(lang, kp.area, L) !== (lang === 'th' && kp.name_th ? kp.name_th : tx8(kp.name_en)) && kp.area !== kp.name_en ? <span> · {kxArea(lang, kp.area, L) /* 5 Dec (iPhone QA #15): the area is always in the app language; Android #36: never "Bangkok · Bangkok" */}</span> : null}
                          </button>
                          {kp2 ? (
                            <button type="button" className="reel-pin more" data-act="place" data-place-chip={kp2.id}
                              aria-label={lang === 'th' && kp2.name_th ? kp2.name_th : tx8(kp2.name_en)}
                              onClick={(e) => { e.stopPropagation(); kxOpenPlace(kp2.id, { name_en: kp2.name_en, name_th: kp2.name_th, area: kp2.area }, true); }}>
                              <b>+1</b>
                            </button>
                          ) : null}
                          </>
                        );
                        if (p.place) return (
                          <button type="button" className="reel-pin" data-act="place" aria-label={`${p.place.name} · ${L('See place')}`} onClick={(e) => { e.stopPropagation(); openReelPlace(p.place!); }}>
                            <RvPin /><b>{lang === 'th' && p.place.nameTh ? p.place.nameTh : p.place.name}</b>{p.area ? <span> · {kxArea(lang, p.area, L)}</span> : null}
                          </button>
                        );
                        return p.area ? <span className="reel-pin area" data-act="area"><RvPin /><b>{kxArea(lang, p.area, L)}</b></span> : null;
                      })() : null}
                      {rl ? <ReelCaption text={p.cap || ''} L={L} id={p.id} /> : <div className="cap">{p.cap}</div>}
                      {pmC ? <PmSongLine lang={lang} choice={pmC} track={pmT} /> : null}
                      {rl && goPeople[p.id]?.length ? (
                        <p className="go-with" data-act="with">{L('with')}{goPeople[p.id].map((x) => <button type="button" key={x.user_id} onClick={() => void openProfile(x.user_id)}>@{x.first_name}</button>)}</p>
                      ) : null}
                      {rl && (p as V5FeedItem).mine && typeof p.views === 'number' && (
                        <div className="reel-views">👁 {Lf('{0} views · only you see this', String(p.views))}</div>
                      )}
                    </div>
                  </div>
                );
              }))}
              {renderFillerSlides()}
            </div>
          )}

        </section>

        {/* ==================== 2. PEOPLE SCREEN ==================== */}
        <section
          className={`v8-screen ${tab === 'people' ? 'active' : ''}`}
          id="s-people"
          aria-label={L('People')}
        >
          <div className="ppl-head">
            {live ? (
            <div className="go-tabh rv-phead" style={{ padding: 0 }}>
              {/* revamp Phase 1 (ChatGPT): "People" + a search icon; segments; then Nearby / Language / Interests */}
              <div className="rv-ptop">
                <h1 className="ppl-title" id="goPeopleTitle">{L('People')}</h1>
                <button type="button" className={`rv-sic${pplSearchOpen || searchQuery ? ' on' : ''}`} id="pplSearchBtn" aria-label={L('Search')} aria-expanded={pplSearchOpen}
                  onClick={() => { setPplSearchOpen((o) => !o); if (pplSearchOpen) setSearchQuery(''); else setTimeout(() => document.getElementById('pplSearch')?.focus(), 30); }}>
                  <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
                </button>
              </div>
              {unvRef.current ? null : (<>
              <div className="go-fch rv-seg" id="goPeopleChips" role="tablist">
                {([['', L('Everyone')], ['local', L('Kring Locals')], ['traveller', L('Travellers')]] as const).map(([k, label]) => (
                  <button type="button" role="tab" key={k || 'all'} data-who={k || 'all'} className={filterWho === k ? 'on' : ''} aria-pressed={filterWho === k} onClick={() => setFilterWho(k)}>{label}</button>
                ))}
              </div>
              {(pplSearchOpen || searchQuery) ? (
                <div className="search-row kot-srow">
                  <div className="sbox">
                    <svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
                    <input id="pplSearch" aria-label={L('Search name or interest')} placeholder={L('Search name or interest')} value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)} enterKeyHint="search" autoComplete="off" />
                    {searchQuery ? (
                      <button type="button" id="pplSearchClear" aria-label={L('Clear')} onClick={() => setSearchQuery('')}
                        style={{ background: 'none', border: 0, color: 'rgba(255,247,236,0.6)', cursor: 'pointer', fontSize: 12 }}>✕</button>
                    ) : null}
                  </div>
                </div>
              ) : null}
              {/* Variant B: Show me switch, remembered on this phone */}
              <div className="kot-sm" id="pplShowMe">
                <span>{L('Show me')}</span>
                <div className="kot-sw" role="radiogroup" aria-label={L('Show me')}>
                  {([['female', L('Women')], ['male', L('Men')], ['kathoey', 'LGBTQ+'], ['', L('Everyone')]] as const).map(([k, label]) => (
                    <button type="button" role="radio" key={k || 'all'} data-show={k || 'all'} aria-checked={vShowMe === k} className={`${vShowMe === k ? 'on' : ''}${pplVisitor && k ? ' vlock' : ''}`}
                      onClick={() => { if (pplVisitor && k) { pplLocked(); return; } setShowMe(k); }}>{label}</button>
                  ))}
                </div>
              </div>
              {(pplSearchOpen || searchQuery) ? (
                <div className="kot-sug" id="pplIntSug" key="sug">
                  {pplIntSug.map(([k]) => (
                    <button type="button" key={k} data-int={k} className={filterInt === k ? 'on' : ''}
                      onClick={() => { setFilterInt(k); setSearchQuery(''); setPplSearchOpen(false); setPplPanel(''); }}>
                      {`${INTEREST[k][0]} ${L(INTEREST[k][1])}`}
                    </button>
                  ))}
                </div>
              ) : (
              <div className="rv-fchips" id="pplChips" key="chips">
                <button type="button" data-chip="online" className={pplVisitor ? 'vlock' : filterOnline ? 'on' : ''} aria-pressed={vOnline} onClick={() => (pplVisitor ? pplLocked() : setFilterOnline((v) => !v))}>
                  {rv7 ? null : <em aria-hidden="true">🟢</em>}{L('Online now')}
                </button>
                <button type="button" data-chip="more" className={pplVisitor ? 'vlock' : fMore ? 'on' : ''} aria-pressed={vMore} onClick={() => (pplVisitor ? pplLocked() : setFMore((v) => !v))}>
                  {rv7 ? null : <em aria-hidden="true">💞</em>}{L('Open to more')}
                </button>
                <button type="button" data-chip="new" className={fNew ? 'on' : ''} aria-pressed={fNew} onClick={() => setFNew((v) => !v)}>
                  {rv7 ? null : <em aria-hidden="true">✨</em>}{L('New this week')}
                </button>
                <button type="button" data-chip="near" className={pplVisitor ? 'vlock' : pplNear ? 'on' : ''} aria-pressed={vNear} disabled={!myArea && !pplVisitor}
                  onClick={() => { if (pplVisitor) { pplLocked(); return; } setPplNear((n) => !n); setPplPanel(''); }}>
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z" /><circle cx="12" cy="10" r="2.3" /></svg>
                  {vNear && v5Card?.area ? rvArea(v5Card.area) : L('Nearby')}
                </button>
                <button type="button" data-chip="clips" className={pplVisitor ? 'vlock' : fClips ? 'on' : ''} aria-pressed={vClips} onClick={() => (pplVisitor ? pplLocked() : setFClips((v) => !v))}>
                  <em aria-hidden="true">🎬</em>{L('Has clips')}
                </button>
                <button type="button" data-chip="lang" className={filterLang ? 'on' : pplPanel === 'lang' ? 'open' : ''} aria-expanded={pplPanel === 'lang'}
                  onClick={() => setPplPanel((x) => (x === 'lang' ? '' : 'lang'))}>
                  {filterLang ? rvLangs([filterLang]) : L('Language')}<i aria-hidden="true">▾</i>
                </button>
                <button type="button" data-chip="int" className={filterInt ? 'on' : pplPanel === 'int' ? 'open' : ''} aria-expanded={pplPanel === 'int'}
                  onClick={() => setPplPanel((x) => (x === 'int' ? '' : 'int'))}>
                  {filterInt && INTEREST[filterInt] ? L(INTEREST[filterInt][1]) : L('Interests')}<i aria-hidden="true">▾</i>
                </button>
              </div>
              )}</>)}
              {!(pplSearchOpen || searchQuery) && pplPanel === 'lang' ? (
                <div className="rv-fsub" id="pplLangRow">
                  {['', ...pplLangs].map((k) => (
                    <button type="button" key={k || 'any'} data-lang={k || 'any'} className={filterLang === k ? 'on' : ''}
                      onClick={() => { setFilterLang(k); setPplPanel(''); }}>{k ? rvLangs([k]) : L('Any language')}</button>
                  ))}
                </div>
              ) : null}
              {!(pplSearchOpen || searchQuery) && pplPanel === 'int' ? (
                <div className="rv-fsub" id="pplIntRow">
                  {pplInts.length ? ['', ...pplInts].map((k) => (
                    <button type="button" key={k || 'any'} data-int={k || 'any'} className={filterInt === k ? 'on' : ''}
                      onClick={() => { setFilterInt(k); setPplPanel(''); }}>{k ? `${INTEREST[k]?.[0] || ''} ${L(INTEREST[k]?.[1] || k)}`.trim() : L('All interests')}</button>
                  )) : <span className="rv-fnone">{L('Members are still adding their interests')}</span>}
                </div>
              ) : null}
              {/* Variant B: what is switched on, in words, + Clear all */}
              {pplVisitor && pplLockNote ? (
                <div className="kot-rl" id="pplLockNote" role="status">
                  <b>🔒 {cardDue ? g.finishCard : L('Sign in to use this filter')}</b>
                  <button type="button" id="pplLockSignIn" onClick={() => { setPplLockNote(false); guestJoin(); }}>{cardDue ? g.finishBtn : L('Sign in')}</button>
                </div>
              ) : null}
              {!unvRef.current && (vShowMe || vOnline || vMore || fNew || vNear || vClips || filterLang || filterInt) ? (
                <div className="kot-rl" id="pplActive">
                  <b>{[
                    vShowMe === 'female' ? L('Women') : vShowMe === 'male' ? L('Men') : vShowMe === 'kathoey' ? 'LGBTQ+' : '',
                    vOnline ? L('Online now') : '', vMore ? L('Open to more') : '', fNew ? L('New this week') : '',
                    vNear ? (v5Card?.area ? rvArea(v5Card.area) : L('Nearby')) : '', vClips ? L('Has clips') : '',
                    filterLang ? rvLangs([filterLang]) : '', filterInt && INTEREST[filterInt] ? L(INTEREST[filterInt][1]) : '',
                  ].filter(Boolean).join(' · ')}</b>
                  <button type="button" id="pplClearAll" onClick={pplClearAll}>{L('Clear all')}</button>
                </div>
              ) : null}
              {pplAsk && tab === 'people' && live && !!v5Card && !!v5Uid && !buildOpen && (
          <PeopleAskSheet inline L={L} uid={v5Uid} card={v5Card} toast={showToast}
            onClose={() => setPplAsk(false)}
            onSaved={(r) => {
              // updated in place on purpose: a new card object would reload the whole Feed + People (loadLiveData depends on v5Card)
              Object.assign(v5Card, r); setPplAsk(false); showToast(L('Saved'));
            }} />
        )}
            </div>
            ) : (
              <>
            <h2 className="ppl-title">{L('New friends in Bangkok')}</h2>
            <p className="ppl-sub">{L('People into the same things')}</p>
              </>
            )}
            {!live ? (
            <div className="search-row">
              <div className="sbox">
                <svg viewBox="0 0 24 24">
                  <circle cx="11" cy="11" r="7" />
                  <path d="m20 20-3.5-3.5" />
                </svg>
                <input
                  id="pplSearch"
                  aria-label={t.searchPlaceholder}
                  placeholder={t.searchPlaceholder}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    style={{
                      background: 'none',
                      border: 0,
                      color: 'rgba(255,247,236,0.6)',
                      cursor: 'pointer',
                      fontSize: 12,
                    }}
                  >
                    ✕
                  </button>
                )}
              </div>
              {live ? null : (
              <button
                type="button"
                className="fbtn"
                id="fbtn"
                onClick={() => setSheet('filter')}
              >
                <svg viewBox="0 0 24 24">
                  <path d="M4 6h16M7 12h10M10 18h4" />
                </svg>
                {t.filter}
              </button>
              )}
            </div>
            ) : null}

            {!live && (filterLang || filterWho || filterOnline) && (
              <div className="active-chips" id="activeChips">
                {filterLang && (
                  <button
                    type="button"
                    className="achip"
                    onClick={() => setFilterLang('')}
                  >
                    {Lf('Speaks {0}', LANG_CHIP[filterLang] || filterLang)} <span>✕</span>
                  </button>
                )}
                {filterWho && (
                  <button
                    type="button"
                    className="achip"
                    onClick={() => setFilterWho('')}
                  >
                    {filterWho === 'local' ? L('Thai locals') : L('Travellers')}{' '}
                    <span>✕</span>
                  </button>
                )}
                {filterOnline && (
                  <button
                    type="button"
                    className="achip"
                    onClick={() => setFilterOnline(false)}
                  >
                    {L("Online now")} <span>✕</span>
                  </button>
                )}
              </div>
            )}
          </div>
          {/* 16 Dec (founder): stories row (members' photo posts, last 48 h) replaces "Best Reels this week" */}
          {guestCold && todayData ? <PeopleStoriesRow L={L} lang={lang} items={[]} groups={[]} guest onSayHi={() => undefined} onReel={() => undefined} onGroupChanged={() => undefined}
            needFace={() => false} openVerify={() => undefined} today={todayData} onMakePlan={guestPlan} toast={showToast} /> : null}
          {live && signedIn && !adminView ? <PeopleStoriesRow L={L} lang={lang} items={pplStories} groups={pplStoryGroups}
            onSayHi={(m) => openSayHi(m.name, m.photo || initialAvatar(m.name), L('Replying to their story'), m.author_id, false)}
            onReel={(m) => { if (!m.id || !m.video_path || !m.poster_path) return; goOpenPlayer([{ id: m.id, video_path: m.video_path, poster_path: m.poster_path, body: m.body || null, status: 'approved', likes: m.likes || 0, liked: !!m.liked, saved: !!m.saved,
              mine: !!m.mine, author: { id: m.author_id, name: m.name, photo: m.photo || null } }], 0, { title: L('Stories') }); }}
            onGroupChanged={() => { loadStoryGroups(); loadToday(); }} onOpenGroup={openGroup} needFace={() => unvRef.current} openVerify={() => { setVerifyMode('me'); setSheet('verify'); }}
            today={todayData} onMakePlan={openPlanComposer} toast={showToast} /> : null}
          {/* 17 Dec (founder): no group chips/sections in People; the group bubble in the stories row is the only entry */}

          {/* 30 Nov (founder): members who are not face-checked see the full list too; Say hi / chat still ask for the face check */}
          {peopleLoading || (pplWaiting && filteredPeople.length === 0) ? (
            <div
              style={{
                padding: '48px 24px',
                textAlign: 'center',
                color: 'rgba(255,247,236,0.72)',
                fontSize: 13,
              }}
            >
              {L("Loading people in Bangkok…")}
            </div>
          ) : filteredPeople.length === 0 && !isOnline && live ? (
            // audit P2-8: offline is not "you're the first one here"
            <div className="kp-empty" id="peopleOffline">
              <div className="kp-empty-t">{L('You’re offline')}</div>
              <div className="kp-empty-s">{L('People load again when you’re back online.')}</div>
            </div>
          ) : filteredPeople.length === 0 && pplRemoteNow?.failed ? (
            // m304: a failed People call never leaves the visitor on "Loading…"
            <div className="kp-empty" id="pplLoadFail" style={{ paddingTop: 40 }}>
              <div className="kp-empty-t">{L('Couldn’t load people right now')}</div>
              <div className="kp-empty-s">{L('Please try again in a moment.')}</div>
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
                <button type="button" className="kp-empty-btn" id="pplRetry" onClick={() => setPplTry((n) => n + 1)}>{L('Try again')}</button>
                {!signedIn ? (
                  <button type="button" className="kp-empty-btn pink" id="pplFailJoin"
                    onClick={() => { guestJoin(); }}>{cardDue ? g.finishBtn : L('Join the community now')}</button>
                ) : null}
              </div>
            </div>
          ) : filteredPeople.length === 0 && live && (vShowMe || vOnline) && !(vMore || fNew || vClips || vNear || filterLang || filterInt || searchQuery) ? (
            // Variant B friendly empty states: nobody of this kind yet / nobody online right now
            <div className="kp-empty" id="pplEmptyKind">
              <div className="kp-empty-t">
                {showMe && !filterOnline
                  ? (showMe === 'kathoey' ? L('No LGBTQ+ members here yet') : showMe === 'female' ? L('No women here yet') : L('No men here yet'))
                  : L('Nobody’s online right now')}
              </div>
              <div className="kp-empty-s">
                {showMe && !filterOnline ? L('New people join every week. Check back soon.') : L('People drop in all day. Check back in a little while.')}
              </div>
              <button type="button" className="kp-empty-btn" id="pplEmptyAll"
                onClick={() => { if (showMe && !filterOnline) setShowMe(''); else setFilterOnline(false); }}>
                {showMe && !filterOnline ? L('Show everyone') : L('Show everyone')}
              </button>
            </div>
          ) : filteredPeople.length === 0 ? (
            <div className="kp-empty">
              <div className="kp-empty-t">
                {pplAny ? t.emptyPeopleTitle : L('People appear here as they join')}
              </div>
              <div className="kp-empty-s">
                {pplAny ? t.emptyPeopleSub : (signedIn ? (live ? L('You’re one of the first. Post a Reel so people can find you.') : L('You’re one of the first. Post a photo so people can find you.')) : (cardDue ? g.finishCard : L('Sign in and make your card to see people and say hi.')))}
              </div>
              {pplAny ? (
                <button
                  type="button"
                  className="kp-empty-btn"
                  onClick={() => { pplClearAll(); setFilterWho(''); }}
                >
                  {L("Clear filters")}
                </button>
              ) : (!signedIn && peopleStills.length) ? null : (
                <button
                  type="button"
                  className="kp-empty-btn pink"
                  onClick={() => {
                    if (signedIn) { setPostPhotoUrl(''); setPostCaption(''); setSheet('post'); }
                    else { guestJoin(); }
                  }}
                >
                  {signedIn ? (live ? L('Post a Reel') : L('Post a photo')) : cardDue ? g.finishBtn : L('Join the community now')}
                </button>
              )}
              {!pplAny && (() => {
                // polish #1: real Reel stills, blurred, behind one Join button (no grey placeholder cards)
                const stills = peopleStills;
                if (!stills.length) return null;
                return (
                  <div className="kp-blurwall" id="pplBlurWall">
                    <div className="kp-blurgrid" aria-hidden="true">
                      {stills.map((u, i) => <i key={i} style={{ backgroundImage: `url('${u}')` }} />)}
                    </div>
                    {!signedIn ? (
                      <button type="button" className="kp-blurjoin" id="pplJoin" onClick={() => { guestJoin(); }}>
                        {cardDue ? g.finishBtn : L('Join')}
                      </button>
                    ) : null}
                  </div>
                );
              })()}
            </div>
          ) : (
            <div className="ppl-grid" id="pplGrid" data-total={pplRemoteNow ? pplRemoteNow.total : undefined} data-server={pplRemoteNow ? '1' : pplFindKey ? '0' : undefined}>
              {filteredPeople.map((p, pi) => {
                // 30 Nov: one small heading where the not-yet-face-checked members start
                const unvHead = !p.verified && (pi === 0 || filteredPeople[pi - 1].verified) ? (
                  <div className="ppl-sec" id="pplUnvHead" key="unv-head">
                    <b>{L('Not face-checked yet')}</b>
                    {unvRef.current ? <small id="pplUnvMove">{L('Face-check to move up')}</small> : null}
                  </div>
                ) : null;
                // Variant B: the matching interest leads (search or Interests chip), shown in pink-white
                const sq = searchQuery.trim().toLowerCase();
                const hl = (k: string) => k === filterInt || (!!sq && (k.replace(/_/g, ' ').includes(sq) || INTEREST[k][1].toLowerCase().includes(sq) || L(INTEREST[k][1]).toLowerCase().includes(sq)));
                const tags = (p.interests || []).filter((k) => INTEREST[k]).sort((x, y) => Number(hl(y)) - Number(hl(x))).slice(0, 2);
                const ot = cardOpenTo(p.openTo);
                const hi = (e: React.MouseEvent) => {
                  e.stopPropagation();
                  openSayHi(p.name, p.img, `${p.who === 'traveller' ? L('Traveller') : L('Thai local')} · ${Lf('Speaks {0}', p.langs)}`, p.id);
                };
                return (
                <React.Fragment key={p.id}>{unvHead}
                <div
                  className="pcard rv-pc"
                  data-who={p.who}
                  data-verified={p.verified ? '1' : '0'}
                  data-id={p.id}
                  onClick={(e) => {
                    if (live && /^[0-9a-f-]{36}$/.test(p.id)) {
                      rvHeroFrom((e.currentTarget as HTMLElement).querySelector('.img'), p.img);
                      void openProfile(p.id);
                      return;
                    }
                    setSelectedPerson(p);
                    setSheet('persondetail');
                  }}
                >
                  {/* revamp Phase 1: a natural portrait with nothing printed on it; the words sit under the photo */}
                  <div className="rv-ph">
                    <div className="img" style={{ backgroundImage: `url('${p.img}')` }} />
                    {rv7 ? (
                      /* round 3 (founder): tiny badges only: online · local · traveller */
                      <span className="pp7-b" role="img" aria-label={`${p.online ? L('Online') + ' · ' : ''}${p.who === 'traveller' ? L('Traveller') : L('Thai local')}`}>{p.online ? <i className="pp7-on" /> : null}<span aria-hidden="true">{p.who === 'traveller' ? '✈️' : '🏠'}</span></span>
                    ) : (<>
                    {p.online ? <span className="odot" aria-label={L('Online')} /> : null}
                    {p.isNew ? <span className="kot-new">{L('New')}</span> : null}
                    </>)}
                  </div>
                  <div className="info">
                    <div className="top">
                      <span className="nm">{p.name}</span>
                      {p.verified === true && (
                        <button type="button" className="v" aria-label={L('verified')}
                          onClick={(e) => { e.stopPropagation(); setSheet('verified'); }}>✓</button>
                      )}
                      {(() => { const ic = cardBadgeIcons(p.badges, p.lastRank); return ic ? <span className="kb-ic" aria-hidden="true">{ic}</span> : null; })()}
                    </div>
                    <div className="langs">{p.area ? <span className="rv-area">{rvArea(p.area)}</span> : null}{p.langCodes?.length ? rvLangs(p.langCodes) : p.langs}</div>
                    {tags.length || ot || goTags[p.id] ? (
                      <div className="rv-tags">
                        {goTags[p.id] ? <span className="go-tag">{goTags[p.id]}</span> : null}
                        {ot ? <span className={ot === 'more' ? 'kot-more' : 'kot-ot'} data-open={ot}>{OPEN_TO_LABEL[ot][0]} {L(OPEN_TO_LABEL[ot][2])}</span> : null}
                        {tags.map((k) => <span key={k}>{hl(k) ? <mark>{L(INTEREST[k][1])}</mark> : L(INTEREST[k][1])}</span>)}
                      </div>
                    ) : live ? null : <span className={`hook ${p.who === 'traveller' ? 'trav' : ''}`}>{p.hook}</span>}
                  </div>
                  <button type="button" className="hibtn" aria-label={Lf('Say hi to {0}', p.name)} onClick={hi}>
                    <span className="rv-hi-rings" aria-hidden="true"><i /><i /></span>
                    <span className="rv-hi-t">{L('Say hi')}</span>
                  </button>
                </div>
                </React.Fragment>
                );
              })}
              {pplMoreLeft > 0 ? <div className="ppl-end" ref={pplEndRef} aria-hidden="true" /> : null}
              {pplMoreLeft > 0 ? (
                <button type="button" className="kp-empty-btn kot-moreb" id="pplMore" disabled={pplMoreBusy} onClick={pplLoadMore}>
                  {pplMoreBusy ? L('Loading…') : L('Show more')}
                </button>
              ) : null}
            </div>
          )}
        </section>

        {/* ==================== 3. DEALS SCREEN ==================== */}
        <section
          className={`v8-screen ${tab === 'deals' ? 'active' : ''}`}
          id="s-deals"
          aria-label={L('Treasure')}
        >
          {live ? (
            <div className="go-tabh" id="goDealsHead">
              <h1>{L('Treasure')}</h1>
              {/* founder 17 Nov: Deals shows only the trip partners for now; café treats stay hidden until real partners join */}
              {DEALS_TRIP_ONLY ? <div style={{ height: 14 }} /> : deals.length > 0 ? (
                <div className="go-fch" id="goDealChips">
                  {([['all', L('All')], ['perks', L('For Locals')], ['trip', L('For travellers')]] as const).map(([k, label]) => (
                    <button type="button" key={k} data-df={k} className={goDealF === k ? 'on' : ''} aria-pressed={goDealF === k} onClick={() => setGoDealF(k)}>{label}</button>
                  ))}
                </div>
              ) : <div style={{ height: 14 }} />}
            </div>
          ) : null}
          {DEALS_TRIP_ONLY ? null : live && deals.length > 0 && goDealF !== 'trip' ? <div className="go-sech"><b>{L('Place perks')}</b><span>{L('Show your Kring card')}</span></div> : null}
          {DEALS_TRIP_ONLY || (live && (deals.length === 0 || goDealF === 'trip')) ? null : deals.length === 0 ? (
            <div className="kp-empty">
              <div className="kp-hero2">
                <div className="kp-hero kp-hero-ghost">
                  <span className="kp-ribbon">{t.todaysTreat}</span>
                  <span className="kp-ghost-rings big"><i /><i /></span>
                  <div className="kp-hinfo">
                    <b>{L("Partner venue perks coming soon")}</b>
                    <span>{L("Partner cafés and food spots appear here as soon as they join Kring.")}</span>
                  </div>
                </div>
              </div>
              <div className="kp-ghostwall" aria-hidden="true">
                {[
                  [L('Cafés'), L('Coffee')],
                  [L('Street food'), L('Food')],
                  [L('Classes & fun'), L('Fun')],
                  [L('Beauty & spa'), L('Beauty')],
                ].map(([label, tag]) => (
                  <div className="kp-ghost deal" key={label}>
                    <span className="kp-dtag">{tag}</span>
                    <span className="kp-ghost-rings"><i /><i /></span>
                    <span className="kp-ghost-l">{label}</span>
                    <span className="kp-ghost-soon">{L('Coming soon')}</span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <>
              <div className="kp-hero2">
                <img className="kp-glowimg" src={deals[0].img} alt="" aria-hidden="true" />
                <div className="kp-hero">
                  <img src={deals[0].img} alt="" />
                  <div className="kp-hshade" />
                  <span className="kp-ribbon">{t.todaysTreat}</span>
                  {deals[0].dealEn ? null : (
                    <span className="kp-tkt">
                      <b>฿{deals[0].now}</b>
                      <s>฿{deals[0].was}</s>
                    </span>
                  )}
                  <div className="kp-hinfo">
                    <b>{deals[0].dealEn ? dealMain(deals[0]) : deals[0].title}</b>
                    {deals[0].dealEn ? (
                      <>
                        {dealSub(deals[0]) ? <span>{dealSub(deals[0])}</span> : null}
                        <span>
                          {dealVenue(deals[0])} · {deals[0].area}
                          {dealHours(deals[0]) ? ` · ${dealHours(deals[0])}` : ''}
                        </span>
                        {deals[0].mapsUrl ? (
                          <a className="kp-dmap" href={deals[0].mapsUrl} target="_blank" rel="noopener noreferrer">
                            {L('Open in Maps')}
                          </a>
                        ) : null}
                      </>
                    ) : (
                      <>
                        <span>
                          {deals[0].venue} · {deals[0].area} · {formatTravellerCurrency(deals[0].now, dispCur)}
                        </span>
                        <span>{isDemo ? L('Example') : Lf('{0} claimed today', String(deals[0].claimed))}</span>
                      </>
                    )}
                  </div>
                  <button
                    type="button"
                    className={`kp-claim ${claimedDeals[deals[0].id] ? 'done' : ''}`}
                    id="heroClaim"
                    onClick={() => handleClaimDeal(deals[0])}
                  >
                    {claimedDeals[deals[0].id] ? t.claimedShowCounter : t.claimTwoTaps}
                  </button>
                </div>
              </div>

              <div className="kp-dcats" id="dealCats">
                {(
                  [
                    ['all', t.all, '#5B6CFF', 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z'],
                    ['coffee', t.coffee, '#FF8A3D', 'M5 9h11v5a5 5 0 0 1-5 5H10a5 5 0 0 1-5-5zM16 10h2a2 2 0 0 1 0 4h-2M8 3v3M12 3v3'],
                    ['food', t.food, '#FF4FA3', 'M4 12h16a8 8 0 0 1-16 0zM12 4v4M9 6l3 2 3-2'],
                    ['fun', t.fun, '#6EE7A8', 'M4 8h16v3a2 2 0 0 0 0 4v3H4v-3a2 2 0 0 0 0-4zM12 8v10'],
                  ] as const
                ).map(([catKey, label, col, d]) => (
                  <button
                    type="button"
                    key={catKey}
                    className={dealCat === catKey ? 'on' : ''}
                    onClick={() => setDealCat(catKey)}
                  >
                    <span style={{ ['--c' as string]: col } as React.CSSProperties}>
                      <svg viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>
                    </span>
                    {label}
                  </button>
                ))}
              </div>

              <div className="kp-dwall" id="dealGrid">
                {filteredDeals.map((d) => live && d.dealEn ? (
                  // partner treat = treat ticket card (founder pick B, 10 Nov): photo · pink ticket band with the treat · name, hours · I'm here
                  <div className="kp-ttile" key={d.id} data-deal-id={d.id} role="button" tabIndex={0}
                    onClick={() => handleClaimDeal(d)} onKeyDown={(e) => { if (e.key === 'Enter') handleClaimDeal(d); }}>
                    <div className="kp-tphoto" style={{ backgroundImage: `url(${d.img})` }}>
                      {d.area ? <span className="kp-tarea">📍 {L(d.area)}</span> : null}
                    </div>
                    <div className="kp-tband"><b>{dealMain(d)}</b>{dealSub(d) ? <small>{dealSub(d)}</small> : null}<i /><i /></div>
                    <div className="kp-tfoot">
                      <div><b>{dealVenue(d)}</b>{dealHours(d) ? <small>{dealHours(d)}</small> : null}</div>
                      <span className="kp-there">{L('I’m here')}</span>
                    </div>
                  </div>
                ) : (
                  <div className="kp-dtile" key={d.id} data-deal-id={d.id}>
                    <img src={d.img} alt="" />
                    <span className="kp-dtag">{d.dealEn ? L(d.tag) : d.tag}</span>
                    <div className="kp-dinfo">
                      {d.dealEn ? (
                        <>
                          <span className="kp-tstub kp-tstub-deal">
                            <b>{dealMain(d)}</b>
                          </span>
                          {dealSub(d) ? <span className="kp-dv">{dealSub(d)}</span> : null}
                          <b className="kp-dt">{dealVenue(d)}</b>
                          <span className="kp-dv">
                            {d.area}
                            {dealHours(d) ? ` · ${dealHours(d)}` : ''}
                          </span>
                          {d.mapsUrl ? (
                            <a className="kp-dmap" href={d.mapsUrl} target="_blank" rel="noopener noreferrer">
                              {L('Open in Maps')}
                            </a>
                          ) : null}
                        </>
                      ) : (
                        <>
                          <span className="kp-tstub">
                            <b>฿{d.now}</b>
                            <s>฿{d.was}</s>
                          </span>
                          <b className="kp-dt">{d.title}</b>
                          <span className="kp-dv">{d.venue} · {d.area}</span>
                        </>
                      )}
                    </div>
                    <button
                      type="button"
                      className={`kp-claim small ${claimedDeals[d.id] ? 'done' : ''}`}
                      onClick={() => handleClaimDeal(d)}
                    >
                      {live && (d.dealEn || d.dealTh) ? L('How to use') : claimedDeals[d.id] ? t.showCode : L('Claim')}
                    </button>
                  </div>
                ))}
              </div>
            </>
          )}
          {!DEALS_TRIP_ONLY && live && goDealF !== 'perks' ? <StayDo L={L} Lf={Lf} thai={lang === 'th'} signedIn={signedIn} /> : null}
          {DEALS_TRIP_ONLY || !live || goDealF !== 'perks' || deals.length === 0 ? <DealsHome lang={lang} memberNo={kxMe?.member_no ?? (v5Card as { member_no?: number | null } | null)?.member_no ?? myMemberNo ?? null} signedIn={signedIn}
            isLocal={!!live && v5Card?.who === 'local'} isTraveller={!!live && v5Card?.who === 'traveller'}
            onAsk={askViaPeople} onAskDeal={askDeal} asked={askedDeals}
            onShare={() => void shareNow(kxInviteLink(kxMe?.member_no), lang === 'th' ? 'ชุดทริปกรุงเทพฯ บนกริ๊ง!' : tx8('My Bangkok trip kit on Kring'))}
            onOpenPost={(id) => { try { window.location.assign(`${appBasePath()}?tab=feed&post=${encodeURIComponent(id)}`); } catch { setTab('feed'); } }} /> : null}
        </section>

        {/* ==================== 4. ME SCREEN (Calm Luxe #0B0A12) ==================== */}
        <section
          className={`v8-screen ${tab === 'me' ? 'active' : ''}`}
          id="s-me"
          aria-label={L('Me')}
        >
          {meBoot ? (
            /* 5 Dec (iPhone QA #4): a member with a stored sign-in never sees the visitor card while their session is read */
            <div className="m2 m3 m3-boot" id="meBoot" aria-busy="true" lang={lang}>
              <div className="m3-boot-hero"><i className="m3-sk ph" /><i className="m3-sk h1" /><i className="m3-sk sub" /><i className="m3-sk line" /></div>
              <div className="m3-stats"><div><b><i className="m3-sk" /></b></div><div><b><i className="m3-sk" /></b></div><div><b><i className="m3-sk" /></b></div></div>
              <div className="m3-next m3-skn"><i className="m3-sk wide" /></div>
              {meOffline ? <p className="m3-offline" id="meOffline" role="status">{L('You’re offline · Kring reconnects by itself')}</p> : null}
            </div>
          ) : live && adminView && !v5Card ? (
            <AdminViewMe L={L} panelHref={adminPanelHref(appBasePath())} onRanking={() => setSheet('ranking')}
              onRewards={() => { setKxReady(false); setSheet('rewards'); void kxLoadRewards(); }}
              onPending={() => void openPendingReels()} onExit={exitAdminView} />
          ) : live && signedIn && v5Card && ME_V2 ? (
            /* Me v2 (4 Dec, founder redesign): the member's photo is the page; every old function stays one tap away */
            <MeV2 lang={lang} L={L}
              p={(meProfile && v5Card.photo_wait ? { ...meProfile, photo: v5Card.photo_wait } : meProfile) || ({ user_id: v5Uid, first_name: v5Card.first_name, photo: v5Card.photo_wait || v5Card.photo || null, langs: v5Card.langs || [], bio: v5Card.bio || '', area: v5Card.area || 'Bangkok',
                who: v5Card.who === 'traveller' ? 'traveller' : 'local', verified: !!v5Card.verified, ig_handle: null, interests: [], member_no: '', online: true, here: false, mine: true,
                level: null, followers: 0, following: 0, likes: 0, gifts: 0, i_follow: false, follows_me: false, reels: [] } as unknown as V5Profile)}
              kx={kxMe} lifetime={kxMe?.lifetime ?? kxRewards?.lifetime ?? null} week={kxWeek} reelCount={goMine ? goMine.length : undefined} ghost={v5Ghost} pReady={!!meProfile}
              joinedAt={(v5Card as unknown as { created_at?: string | null }).created_at || null}
              tasks={meChipTasks} examplePoster={feedItems.find((f) => f.poster)?.poster || null}
              unread={activityUnread}
              installSlot={<InstallChip L={L} id="installChipMe" />}
              lockSlot={unvRef.current ? <UnvMeLine lang={lang} onVerify={() => setFaceIntro('me')} /> : null}
              recapSlot={(<>
                {e9.rowOn && e9.recap ? <RecapRow lang={lang} recap={e9.recap} onOpen={e9.openRecap} /> : null}
                {/* patch13 (15 Dec): "My Kring 2026" lives in the Me layout members actually see (was only in the old MeView's onbSlot) */}
                {!adminView ? <YearRecapLine row lang={lang} name={(v5Card.first_name || '').split(' ')[0]} toast={showToast} onShare={(t) => void shareNow(kxInviteLink(null), t)} /> : null}
              </>)}
              moreSlot={(<>
                {meProfile?.verified && r10On ? <OpenQMeLine lang={lang} uid={v5Uid} /> : null}
                <FriendsTrips lang={lang} />
                {!adminView ? <AuraCard lang={lang} uid={v5Uid} onStep={(k) => {
                  if (k === 'face') setSheet('verify');
                  else if (k === 'photo' || k === 'bio') setSheet('v5card');
                  else htwActRef.current(k === 'vote' ? 'vote' : 'reel');
                }} /> : null}
              </>)}
              reelsSlot={(
                <GoMeReels L={L} Lf={Lf} lang={lang} uid={v5Uid} mine={goMine} saved={kxSaved} tab={goMeTab} onTab={(k) => { setGoMeTab(k); if (k === 'saved') void kxLoadSaved(); }}
                  onPost={() => kxPostAt()} onBrowse={() => setTab('feed')}
                  onOpenMine={(i) => goOpenPlayer((goMine || []).map((r) => gridToGo(r, { id: v5Uid, name: v5Card?.first_name || '', photo: v5Card?.photo || null, handle: kxMe?.ig_handle }, true)), i)}
                  onOpenSaved={(i) => goOpenPlayer((kxSaved || []).map(savedToGo), i, { title: L('Saved Reels') })} />
              )}
              gridReels={goMine} onOpenReel={(i) => goOpenPlayer((goMine || []).map((r) => gridToGo(r, { id: v5Uid, name: v5Card?.first_name || '', photo: v5Card?.photo || null, handle: kxMe?.ig_handle }, true)), i)}
              onPost={() => kxPostAt()} onRanking={() => setSheet('ranking')} onTasks={() => setMeTasks(true)}
              onEdit={() => setSheet('v5card')} onShare={() => { if (meProfile) void shareProfile(meProfile); }} onCode={() => setSheet('mycode')}
              onSettings={() => setSheet('settings')} onHelp={() => setSheet('help')}
              onShareApp={shareKringApp} onRate={isTwa() ? rateNow : undefined}
              onActivity={() => {
                try { setActivitySeenAt(localStorage.getItem('kr8_activity_seen') || ''); } catch { setActivitySeenAt(''); }
                setSheet('activity'); setActivityUnread(false);
                try { seenMark(activityRows?.[0]?.at || new Date().toISOString()); } catch { /* ignore */ }
              }}
              onTraveller={() => { setTravDeep(true); setSheet('v5card'); }}
              onQa={() => { setBuildStart('pb_qa'); setBuildOpen(true); }}
              onFriends={() => { if (meProfile) openFollowList(meProfile, 'followers'); }}
              onSaved={() => { setSheet('savedreels'); void kxLoadSaved(); }}
              onInvite={() => window.dispatchEvent(new Event('kr8:conninvite'))}
              onPrizes={adminView ? undefined : openMyPrizes}
              orbSlot={r10On && !adminView && (kxWeek || kxWeekRank !== null) ? (   /* 5 Dec: no "Post to join" orb before the week has loaded */
                <LeaderOrb lang={lang} verified={!!(meProfile?.verified || v5Card.verified)} rank={kxWeek?.gap?.rank ?? kxWeekRank ?? null} connRank={connMe?.me.n ? connMe.me.rank : null}
                  wFill={orbWeekFill(kxWeek)} cFill={orbConnFill(connMe)}
                  need={kxWeek?.gap?.target?.need ?? null} nextRank={kxWeek?.gap?.target?.rank ?? null} state={kxWeek?.gap?.state ?? null}
                  onOpen={() => setSheet('ranking')} onFace={() => faceAt('board')}
                  onWarm={() => { void import('./V5KxRanking').catch(() => undefined); if (kxWeek) void ensureBoardPhotos(kxWeek.rows); }} />
              ) : null}
              ringsSlot={unvRef.current || adminView ? null : (
                <MeRingsDoor L={L} Lf={Lf} d={myChipData(kxMe, kxWeekHook(kxWeek, kxRewards?.ladder?.[0] || 0), meChipTasks ?? null, kxWeek)}
                  onRanking={() => setSheet('ranking')} onRings={() => { setKxReady(false); setSheet('rewards'); void kxLoadRewards(); }} onTasks={() => setMeTasks(true)}
                  onClaimTasks={async () => { const r = await tasksClaimReady(); if (r === 'ok') kxCardExtras().then(setKxMe).catch(() => undefined); return r; }}
                  onShareBest={kxBestReel ? () => void kxShareReelId(kxBestReel) : undefined} onShareBestDown={() => prefetchReelLink(kxBestReel)}
                  extra={live && v5Uid ? <ConnSheetRows lang={lang} d={connMe} onInvite={() => window.dispatchEvent(new Event('kr8:conninvite'))} onPrizes={openMyPrizes} onRising={() => openBoard('rising50')} /> : null} />
              )} />
          ) : live && signedIn && v5Card && meProfile ? (
            <MeView
              L={L}
              lang={lang}
              chipTasks={meChipTasks}
              onTasks={() => setMeTasks(true)}
              onClaimTasks={async () => { const r = await tasksClaimReady(); if (r === 'ok') kxCardExtras().then(setKxMe).catch(() => undefined); return r; }}
              week={kxWeek}
              qaKey={QA_KEY}
              onQa={live && v5Card ? () => { setBuildStart('pb_qa'); setBuildOpen(true); } : undefined}
              reelCount={goMine ? goMine.length : undefined}
              Lf={Lf}
              ghost={v5Ghost}
              onHelp={() => setSheet('help')}
              weekPrize={kxWeek?.me?.prize ?? null}
              nextKind={nextStep?.kind ?? null}
              invites={myInvites}
              p={meProfile}
              rank={meRank}
              posters={mePosters}
              savedCount={savedFeedItems.length}
              savedImgs={savedFeedItems.map((f) => f.poster || f.img || '').filter(Boolean)}
              unread={activityUnread}
              verifyState={meProfile.verified ? 'verified' : verifyPending ? 'pending' : 'none'}
              onTop10={() => setSheet('ranking')}
              onList={(k) => openFollowList(meProfile, k)}
              onSettings={() => setSheet('settings')}
              onActivity={() => {
                try { setActivitySeenAt(localStorage.getItem('kr8_activity_seen') || ''); } catch { setActivitySeenAt(''); }   // H: rows newer than this get a dot
                setSheet('activity');
                setActivityUnread(false);
                try { seenMark(activityRows?.[0]?.at || new Date().toISOString()); } catch { /* ignore */ }
              }}
              onEdit={() => setSheet('v5card')}
              onShare={() => void shareProfile(meProfile)}
              onCode={() => void shareProfile(meProfile)}
              onSaved={() => setSheet('saved')}
              onRewards={() => setSheet('activity')}
              onReel={openReelFromProfile}
              onPost={() => kxPostAt()}
              onVerify={() => setSheet('verify')}
              verifyHidden={verifyRowHidden(v5Uid, verifyHideTick)} onVerifyHide={() => { hideVerifyRow(v5Uid); setVerifyHideTick((n) => n + 1); }}
              orbSlot={r10On && !adminView ? (
                <LeaderOrb lang={lang} verified={!!meProfile.verified} rank={kxWeek?.gap?.rank ?? kxWeekRank ?? null} connRank={connMe?.me.n ? connMe.me.rank : null}
                  wFill={orbWeekFill(kxWeek)} cFill={orbConnFill(connMe)}
                  need={kxWeek?.gap?.target?.need ?? null} nextRank={kxWeek?.gap?.target?.rank ?? null} state={kxWeek?.gap?.state ?? null}
                  onOpen={() => setSheet('ranking')} onFace={() => faceAt('board')}
                  onWarm={() => { void import('./V5KxRanking').catch(() => undefined); if (kxWeek) void ensureBoardPhotos(kxWeek.rows); }} />
              ) : null}
              prizesSlot={null /* rules v3 (founder pick 01 D): no extra My prizes line under the orb; the Rings chip badge + sheet lead to prizes */}
              ringsExtra={live && v5Uid ? <ConnSheetRows lang={lang} d={connMe} onInvite={() => window.dispatchEvent(new Event('kr8:conninvite'))} onPrizes={openMyPrizes} onRising={() => openBoard('rising50')} /> : null}
              onbSlot={(onbOn && onb) || meProfile.verified || (live && !!v5Card && !adminView) ? (
                <>
                  {onbOn && onb ? <OnbMeLine lang={lang} st={onb} onGo={onbGo} extra={<Follow3Row lang={lang} onOpen={() => setF3Open(true)} />} /> : null}
                  {meProfile.verified && r10On ? <OpenQMeLine lang={lang} uid={v5Uid} /> : null}
                  {live && v5Card && !adminView ? <AuraCard lang={lang} uid={v5Uid} onStep={(k) => {   // m282: aura 0-5, server-side
                    if (k === 'face') setSheet('verify');
                    else if (k === 'photo' || k === 'bio') setSheet('v5card');
                    else htwActRef.current(k === 'vote' ? 'vote' : 'reel');
                  }} /> : null}
                  {meProfile.verified && r10On ? <BestieMeLine lang={lang} /> : null}
                  {live && v5Card && !adminView ? <YearRecapLine lang={lang} name={(v5Card.first_name || '').split(' ')[0]} toast={showToast} onShare={(t) => void shareNow(kxInviteLink(null), t)} /> : null}
                </>
              ) : null}
              nextSlot={nextStep ? <div className="nx-cardwrap"><NextStepCard step={nextStep} variant="card" lang={lang} L={L} Lf={Lf} onGo={() => nextGo('me')} onHide={nextHide} />{nextStep.kind === 'reel' ? <FirstIdeas lang={lang} onPick={pickFirstIdea} /> : null}</div> : null}
              gender={shownGender(v5Card)}
              onReplay={() => { void coachReplay(coachRef.current, true).then(() => { setTab('feed'); showToast(L('Intro is on again')); }); }}
              reelsSlot={(
                <GoMeReels L={L} Lf={Lf} lang={lang} uid={v5Uid} mine={goMine} saved={kxSaved} tab={goMeTab} onTab={(k) => { setGoMeTab(k); if (k === 'saved') void kxLoadSaved(); }}
                  onPost={() => kxPostAt()} onBrowse={() => setTab('feed')}
                  onOpenMine={(i) => goOpenPlayer((goMine || []).map((r) => gridToGo(r, { id: v5Uid, name: v5Card?.first_name || '', photo: v5Card?.photo || null, handle: kxMe?.ig_handle }, true)), i)}
                  onOpenSaved={(i) => goOpenPlayer((kxSaved || []).map(savedToGo), i, { title: L('Saved Reels') })} />
              )}
              firstReelChip={showFirstReelChip(v5Uid, meProfile.reels.length > 0) ? <FirstReelChip lang={lang} L={L} onPost={() => { setTab('feed'); openCreate(); }} /> : null}
              kx={kxMe}
              weekRank={kxWeekRank}
              buildLeft={buildNeeded ? buildLeft : 0}
              buildLabel={buildDone ? buildLeftLabel(L, Lf, buildDone) : ''}
              onBuild={() => { setBuildStart(null); setBuildOpen(true); }}
              weekHook={kxWeekHook(kxWeek, kxRewards?.ladder?.[0] || 0)}
              onShareBest={kxBestReel ? () => void kxShareReelId(kxBestReel) : undefined}
              onShareBestDown={() => prefetchReelLink(kxBestReel)}
              lockSlot={unvRef.current ? <UnvMeLine lang={lang} onVerify={() => setFaceIntro('me')} /> : null}
              onRings={() => { setKxReady(false); setSheet('rewards'); void kxLoadRewards(); }}
              ringsDot={kxReady}
              onRanking={() => setSheet('ranking')}
              prizeSlot={kxWeek ? (
                <PrizeBanner variant="card" lang={lang} uid={v5Uid} week={kxWeek} hideTick={prizeHideTick} onHide={() => setPrizeHideTick((n) => n + 1)}
                  onOpen={() => setSheet('ranking')} />
              ) : null}
              rankLine={kxRankLine}
              saved={kxSaved ? { count: kxSaved.length, thumbs: kxSaved.slice(0, 3).map((x) => mePosters[x.poster_path] || '').filter(Boolean) } : null}
              onSavedReels={() => { setSheet('savedreels'); void kxLoadSaved(); }}
              webAskSlot={webReels && webReels.has_reel && !webReels.asked && !v5Ghost && !nextStep && !onbOn ? (
                <div className="kme-webask" id="meWebAsk" role="group" aria-label={L('Show my Reels on the web')}>
                  <b>{L('Let your Reels show up on Google?')}</b>
                  <small>{L('Each approved Reel gets its own page on kringapp.com. First name and area only. Change it any time in Settings.')}</small>
                  <span className="kme-webask-b">
                    <button type="button" id="meWebYes" className="on" disabled={webBusy} onClick={() => void setWeb(true)}>{L('Yes, show them')}</button>
                    <button type="button" id="meWebNo" disabled={webBusy} onClick={() => void setWeb(false)}>{L('No thanks')}</button>
                  </span>
                </div>
              ) : null}
            />
          ) : live && !signedIn ? (
            /* visitor Me (founder 5 Dec 01:12 IST): the glowing prize orb + board peek, a live Kring card, today's This or That, one sign-up */
            <VisitorMe lang={lang} L={L} settingsLabel={t.settings} installSlot={<InstallChip L={L} id="installChipGuest" />}
              tot={totPub} totKeep={guestCold} onTotPick={totPick} onSettings={() => setSheet('settings')}
              onJoin={() => { guestJoin(); }} finish={cardDue} />
          ) : (<>
          <div className="kp-me-head">
            <InstallChip L={L} id="installChipGuest" />
            <button
              type="button"
              className="kp-gear"
              aria-label={t.settings}
              onClick={() => setSheet('settings')}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="3" />
                <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
              </svg>
            </button>
          </div>

          <div
            className={`kp-mcard ${signedIn && user.level === 'tea' ? 'tea' : ''}`}
            id={signedIn ? 'memberCard' : 'guestCard'}
            onClick={() => {
              setMemberRingsState('collide');
              setTimeout(() => setMemberRingsState('spin'), 900);
            }}
          >
            <span className="kp-shine" />
            <div className="kp-mtop">
              {signedIn ? (
                <img className="kp-av" src={user.avatar} alt="" />
              ) : null}
              <span className="kp-lvl">
                {!signedIn
                  ? ''
                  : user.level === 'pandan'
                  ? L('PANDAN MEMBER')
                  : user.level === 'tea'
                  ? L('THAI TEA MEMBER')
                  : L('ANCHAN MEMBER')}
              </span>
              <span className="kp-kmark" aria-hidden="true"><i /><i /></span>
            </div>
            <div className="kp-nm">{signedIn ? user.name : L('Your Kring card')}</div>
            <div className="kp-sub">
              {signedIn
                ? tx8("KR {0} · {1}", String(1000 + (Array.from(String(user.id || user.name)).reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) % 9000, 7))).padStart(4, '0'), L('since Nov 2026'))
                : L('Sign in to say hi, claim treats and post')}
            </div>
          </div>

          {!signedIn && (
            <ul className="kp-gets" id="guestGets">
              <li><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-6.5-5.5-6.5-11A6.5 6.5 0 0 1 18.5 10c0 5.5-6.5 11-6.5 11z" /><circle cx="12" cy="10" r="2.4" /></svg>{L('Post Reels of your Bangkok spots')}</li>
              <li><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7.5 12.5V6.8a1.4 1.4 0 0 1 2.8 0v4.7M10.3 11V4.9a1.4 1.4 0 0 1 2.8 0V11M13.1 11V5.8a1.4 1.4 0 0 1 2.8 0v6.4M15.9 10.6V8.6a1.4 1.4 0 0 1 2.8 0v5.2c0 4.1-2.7 7.2-6.5 7.2-2.6 0-4.1-1.1-5.6-3.3l-2.3-3.6a1.45 1.45 0 0 1 2.3-1.75l1 1.25" /></svg>{L('Say hi to locals and travellers')}</li>
              <li><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 4h8v5a4 4 0 0 1-8 0zM8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M9 20h6M10 17h4v3h-4z" /></svg>{L('Weekly prizes for the top 8 members by Rings')}</li>
            </ul>
          )}
          {!signedIn && (
              <button
              type="button"
              className="kp-signin"
              id="guestSignInBtn"
              onClick={() => {
                guestJoin();
              }}
            >
              {L('Join the community now')}
            </button>
          )}
          {signedIn && <div className="kp-qa">
              <button
                type="button"
                onClick={() => {
                  if (!signedIn) { guestJoin(); return; }
                  setEditName(user.name);
                  setEditLangs(user.langs);
                  setEditHook(user.hook);
                  setSheet(live ? 'v5card' : 'editprofile');
                }}
              >
                <span>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M4 20h4L19 9l-4-4L4 16v4z" /></svg>
                </span>
                {t.editProfile}
              </button>
              <button type="button" onClick={() => { if (!signedIn) { guestJoin(); return; } handleShareLink(user.name, `person=${user.name}`); }}>
                <span>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12 15V3M7 8l5-5 5 5M5 14v6h14v-6" /></svg>
                </span>
                {t.shareCard}
              </button>
              <button type="button" onClick={() => { if (!signedIn) { guestJoin(); return; } setSheet('mycode'); }}>
                <span>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="4" y="4" width="6" height="6" rx="1" /><rect x="14" y="4" width="6" height="6" rx="1" /><rect x="4" y="14" width="6" height="6" rx="1" /><path d="M14 14h2v2M20 14v6h-6" /></svg>
                </span>
                {t.myCode}
              </button>
            </div>}

          {signedIn && (
            <div className="kp-level">
              <div className="kp-level-r">
                <span className="kp-cap">{L('Next level')}</span>
                <span className="kp-level-next">
                  {!signedIn ? L('Free member card') : user.level === 'tea' ? L('Pandan member') : L('Thai tea member')}
                </span>
              </div>
              <div className="kp-bar">
                <i style={{ width: `${Math.min(100, Math.round(((user.postsCount || 0) / 6) * 100))}%` }} />
                <b style={{ left: `${Math.min(100, Math.round(((user.postsCount || 0) / 6) * 100))}%` }} />
              </div>
              <div className="kp-level-s">
                {!signedIn ? L('Sign in to start your card · free') : Lf('{0} more posts or 1 partner-café visit to go', String(Math.max(0, 6 - (user.postsCount || 0))))}
              </div>
            </div>
          )}

          {signedIn && unusedClaimedDeal && (
            <div className="ready" id="readyCard">
              <img src={unusedClaimedDeal.img} alt="" />
              <div className="txt">
                <div className="k">{t.readyToUse}</div>
                <div className="t">{L(unusedClaimedDeal.title)}</div>
                <div className="s">
                  {L(unusedClaimedDeal.venue)} · ฿{unusedClaimedDeal.now}
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setActiveRedeemDealId(unusedClaimedDeal.id);
                  setSheet('redeem');
                }}
              >
                {t.showCode}
              </button>
            </div>
          )}

          <div className="kp-rows">
            <button type="button" className="kp-row" onClick={() => setSheet('saved')}>
              <span>{t.saved}</span>
              <span className="kp-row-v">{savedFeedItems.length} ›</span>
            </button>
            {!live && (
            <button type="button" className="kp-row" onClick={() => setSheet('passport')}>
              <span>{L('Rewards and passport')}</span>
              <span className="kp-row-v pink">
                {user.role === 'traveller' && user.tripTotalDays > 0
                  ? Lf('Day {0} of {1}', String(user.tripDay), String(user.tripTotalDays))
                  : Lf('{0} of 6 stamps', String(stampsFilledCount))}{' '}
                ›
              </span>
            </button>
            )}
          </div>
                  </>)}
        </section>

        {/* ==================== BOTTOM DOCK (4 Tabs) ==================== */}
        <KDock tab={tab} labels={{ feed: t.feed, people: t.people, deals: t.deals, me: t.me }} onTap={handleDockTap} badges={live && signedIn ? { feed: tab === 'feed' ? 0 : unreadN, me: activityUnread } : undefined} />

        {/* ==================== CONDITIONAL SHEETS (mounted ONLY when open) ==================== */}
        {sheet && !['profile', 'rewards', 'claim', 'claimed', 'ranking', 'result', 'savedreels', 'place', 'v5card'].includes(sheet) && (
          <div
            className="sheet-backdrop"
            id="backdrop"
            onClick={() => setSheet(null)}
          />
        )}

        {sheet === 'weather' && (
          <div className="v8-sheet" id="sh-weather">
            <div className="grab" />
            <div className="sh-head">
              <h3>{L("Today in Bangkok")}</h3>
              <button
                type="button"
                className="xbtn"
                onClick={() => setSheet(null)}
              >
                ✕
              </button>
            </div>
            <div className="wx-card">
              <div className="wx-top">
                <div>
                  <div className="wx-temp">
                    {weather.conditionIcon}{' '}
                    {Number.isFinite(weather.tempC) ? `${weather.tempC}°` : '—°'}
                  </div>
                  <div style={{ fontSize: 12, color: 'rgba(255,247,236,0.72)' }}>
                    {wxText.feels}
                    {wxText.label}
                  </div>
                </div>
                {signedIn && user.tripTotalDays > 0 && (
                  <span className="wx-day">
                    {user.role === 'traveller'
                      ? Lf('Day {0} of {1}', String(user.tripDay), String(user.tripTotalDays))
                      : L('Thai local')}
                  </span>
                )}
              </div>
              <div className="wx-pick">
                <div className="k">{L("Local’s pick for this weather")}</div>
                <div style={{ fontSize: 14, fontWeight: 800, marginBottom: 4 }}>
                  {wxText.title}
                </div>
                <div
                  style={{
                    fontSize: 12,
                    color: 'rgba(255,247,236,0.76)',
                    lineHeight: 1.45,
                  }}
                >
                  {wxText.desc}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSheet(null);
                    setTab('deals');
                  }}
                  style={{
                    marginTop: 10,
                    padding: '8px 14px',
                    borderRadius: 999,
                    border: 0,
                    background: 'var(--tea)',
                    color: '#0B0A12',
                    fontWeight: 800,
                    fontSize: 12,
                    cursor: 'pointer',
                  }}
                >
                  {isDemo ? tx8("See today’s coffee treat →") : L('See Treasure →')}
                </button>
              </div>
              <div className="wx-tip">☂ {wxText.tip}</div>
            </div>
          </div>
        )}

        {sheet === 'story' && currentStorySlide && (
          <div className="v8-sheet full" id="sh-story">
            <div
              className="story-view"
              style={{ backgroundImage: `url('${currentStorySlide.img}')` }}
            >
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  background:
                    'linear-gradient(180deg,rgba(11,10,18,0.65) 0%,transparent 30%,transparent 65%,rgba(11,10,18,0.92) 100%)',
                }}
              />
              <div className="story-bars">
                {currentStorySlides.map((_, idx) => (
                  <span key={idx}>
                    <i
                      style={{
                        width: idx <= activeStoryIndex ? '100%' : '0%',
                      }}
                    />
                  </span>
                ))}
              </div>
              <div
                style={{
                  position: 'relative',
                  zIndex: 2,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <img
                    src={currentStorySlide.av}
                    alt=""
                    style={{
                      width: 36,
                      height: 36,
                      borderRadius: '50%',
                      objectFit: 'cover',
                    }}
                  />
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 800 }}>
                      {activeStoryArea} · {currentStorySlide.who}
                    </div>
                    <div
                      style={{ fontSize: 11, color: 'rgba(255,247,236,0.72)' }}
                    >
                      {currentStorySlide.time} · {L('Expires at midnight')}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  className="xbtn"
                  onClick={() => setSheet(null)}
                >
                  ✕
                </button>
              </div>

              <div className="story-foot" style={{ position: 'relative', zIndex: 2 }}>
                <div className="cap">{currentStorySlide.cap}</div>
                <div style={{ display: 'flex', gap: 8 }}>
                  {currentStorySlides.length > 1 && (
                    <button
                      type="button"
                      onClick={() =>
                        setActiveStoryIndex(
                          (activeStoryIndex + 1) % currentStorySlides.length
                        )
                      }
                      style={{
                        padding: '14px 16px',
                        borderRadius: 14,
                        background: 'rgba(255,247,236,0.14)',
                        color: '#FFF7EC',
                        border: 0,
                        fontWeight: 800,
                        fontSize: 13,
                        cursor: 'pointer',
                      }}
                    >
                      {L("Next ›")}
                    </button>
                  )}
                  <button
                    type="button"
                    className="story-hi"
                    style={{ flex: 1 }}
                    onClick={() => {
                      const speakerName =
                        currentStorySlide.who.split('·')[0].trim() || 'Member';
                      openSayHi(
                        speakerName,
                        currentStorySlide.av,
                        Lf('Replying to {0} story', activeStoryArea)
                      );
                    }}
                  >
                    {L("กริ๊ง! Say hi")}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {sheet === 'hi' && (
          <div className="v8-sheet" id="sh-hi">
            <div className="grab" />
            <div className="sh-head">
              <h3>{L("Say hi · กริ๊ง!")}</h3>
              <button
                type="button"
                className="xbtn"
                onClick={() => setSheet(null)}
              >
                ✕
              </button>
            </div>
            <div className="hi-target">
              <img src={hiTarget.img} alt={hiTarget.name} />
              <div>
                <div className="nm">
                  {hiTarget.name}{' '}
                  {people.find((x) => x.id === hiTarget.id)?.verified === true && (
                  <span style={{ color: '#6EE7A8', fontSize: 11 }}>
                    ✓ {t.verifiedLabel}
                  </span>
                  )}
                </div>
                <div className="sub">{hiTarget.context}</div>
              </div>
            </div>
            {hiQ && hiQ.on && hiQ.q && !hiQ.thread && hiTarget.id ? (
              /* Retention 10: this member starts new chats with their question — the answer is the first message */
              <OpenQAnswer lang={lang} to={hiTarget.id} name={hiTarget.name} q={hiQ.q}
                onSent={() => { setDailyHelloCount((n) => n + 1); triggerRingBurst(); showToast(L('Hello sent · usually replies within a few hours · we’ll ring you')); v5RefreshInbox(); setSheet(null); }}
                onError={(c) => showToast(v5Msg(new Error(`KR8_${c}`), hiTarget.name))} />
            ) : (<>
            <div className="openers">
              {(hiTarget.fromReel ? reelOpeners(lang, hiTarget.place) : hiTarget.openers && hiTarget.openers.length ? hiTarget.openers : [   // Retention 10: playful, place-aware openers from a Reel
                Lf('Hi {0}! 👋 Hi from Kring.', hiTarget.name),
                Lf('Hi {0}! Any favourite spot around here?', hiTarget.name),
                Lf('Hey {0}! Which spot in this area is your favourite right now?', hiTarget.name),
              ]).map((opener, i) => (
                <button
                  type="button"
                  className="opener"
                  key={i}
                  onClick={() => {
                    setHiMessage(opener);
                    setHiError('');
                  }}
                >
                  “{opener}”
                </button>
              ))}
            </div>
            <textarea
              className="hi-box"
              rows={3}
              value={hiMessage}
              onChange={(e) => {
                setHiMessage(e.target.value);
                setHiError('');
              }}
              placeholder={L("Write one friendly hello…")}
            />
            {hiError && (
              <div id="hiError"
                role="alert"
                style={{
                  marginTop: 8,
                  padding: '9px 12px',
                  borderRadius: 10,
                  background: 'rgba(255,90,107,0.16)',
                  border: '1px solid rgba(255,90,107,0.45)',
                  color: '#FFF7EC',
                  fontSize: 12,
                }}
              >
                {hiError}
              </div>
            )}
            <button
              type="button"
              className="primary-cta"
              onClick={handleSendHello}
            >
              {cardDue ? g.finishBtn : live && !signedIn ? L('Join to send') : t.sendHello}
            </button>
            {/* polish #11: the one-message rule as one grey line (5 Dec iPhone QA #24: no daily count for a visitor) */}
            {live && !signedIn ? null : <p className="hi-rule" id="hiRule">{Lf('1 hello · when they reply, chat opens · {0} left today', String(Math.max(0, 15 - dailyHelloCount)))}</p>}
            </>)}
          </div>
        )}

        {sheet === 'signin' && live && (
          <V5SignInSheet
            L={L}
            Lf={Lf}
            initialNotice={v5SignInNotice}
            lang={lang}
            invitedBy={kxInviter || undefined}
            refKind={/^stk/i.test(v5StoredRef() || '') ? 'sticker' : null}
            startEmail={signInEmail}
            onClose={() => {
              setSheet(null);
              v5JoinRef.current = false;
              try { sessionStorage.removeItem('kr8_join'); } catch { /* ignore */ }
              setV5SignInNotice('');
            }}
          />
        )}
        {sheet === 'reelNudge' && (
          <ReelNudgeSheet
            poster={`${import.meta.env.BASE_URL}media/demo/bangpu.jpg`}
            video={`${import.meta.env.BASE_URL}media/demo/bangpu.mp4`}
            onPost={() => { setReelNudgeLater(v5Uid, false); setTab('feed'); openCreate(); }}
            onIdea={(text, id) => { setReelNudgeLater(v5Uid, false); pickFirstIdea(text, id); }}
            onLater={() => { setReelNudgeLater(v5Uid, true); setSheet(null); }}
            lang={lang}
            L={L}
          />
        )}
        {/* onboarding v2 D: a NEW card is two short steps (nickname → photo + one tick); editing a card is unchanged */}
        {sheet === 'v5card' && live && onb2.signup && !v5Card && !photoFix && (
          <OnbCardV2 L={L} Lf={Lf} uiLang={lang} toast={showToast} uid={v5Uid}
            onClose={() => setSheet(null)}
            onSaved={(me) => { v5JoinRef.current = false; try { sessionStorage.removeItem('kr8_join'); } catch { /* ignore */ } v5ApplyMe(me); kxCardExtras().then(setKxMe).catch(() => undefined); }}
            onAfter={(what, no) => {
              const wasNew = !!no && !v5CardWasRef.current;
              setSheet(null);
              if (wasNew || what === 'verify') { markReelNudgeSeen(v5LastUid.current || v5Uid); setTab('feed'); faceAfterFirstRun(); }
            }} />
        )}
        {sheet === 'v5card' && live && !(onb2.signup && !v5Card && !photoFix) && (
          <V5MintSheet
            L={L}
            Lf={Lf}
            card={v5Card as never}
            uiLang={lang}
            interests={v5Card?.interests || []}
            interestLabel={(k) => (INTEREST[k] ? `${INTEREST[k][0]} ${L(INTEREST[k][1])}` : k)}
            onInterests={() => setCardInterests(true)}
            level={kxLevelFor(kxMe?.lifetime ?? 0).n}
            photoFix={photoFix}
            openTraveller={travDeep}
            greet={!!kxInviter || (() => { try { return !!localStorage.getItem('kr8_greet'); } catch { return false; } })()}
            toast={showToast}
            onClose={() => { setTravDeep(false); setSheet(null); }}
            onSaved={(me) => {
              v5JoinRef.current = false;
              try { sessionStorage.removeItem('kr8_join'); } catch { /* ignore */ }
              v5ApplyMe(me);
              kxCardExtras().then(setKxMe).catch(() => undefined);
            }}
            onAfter={(what, no) => {
              if (what === 'share') { void kxShareInvite(no); return; }
              const wasNew = !!no && !v5CardWasRef.current;
              // onboarding v2: the dings ask waits until after the first hello (it already shows then), so nothing stands before the hello
              setSheet(null);
              // 0111: the check still comes right after the card photo, with a clear "Do it later" (nothing below waits for it)
              // 25 Nov open onboarding: a new card lands straight in the Feed; the face check waits until they reach for something social
              // 25 Nov: then the six-step profile builder (all skippable); closing it goes to the Feed (joinBuildRef)
              if (what === 'verify' && OPEN_JOIN) { if (wasNew) { markReelNudgeSeen(v5LastUid.current || v5Uid); setTab('feed'); faceAfterFirstRun(); } return; }   // onboarding v2: Feed + "Say hi", builder later
              if (what === 'verify') { afterVerifyRef.current = wasNew; setVerifyMode(wasNew ? 'signup' : 'me'); setTimeout(() => setSheet('verify'), 60); return; }
              if (what === 'reel') { markReelNudgeSeen(v5LastUid.current || v5Uid); pendingActionRef.current = null; kxPostAt(); return; }
              const next = pendingActionRef.current;
              pendingActionRef.current = null;
              if (next) setTimeout(() => next(), 60);
              else if (standRef.current) setTimeout(() => { setStandOpen(standRef.current); setSheet('ticket'); }, 60);   // the stand ticket comes first
              else if (wasNew) { markReelNudgeSeen(v5LastUid.current || v5Uid); setTab('feed'); void startFirstRun(); }   // onboarding v2 (was: Me + builder); the minted screen already offered the first Reel; 25 Nov: then the six-step builder (all skippable)
            }}
          />
        )}
        {sheet === 'signin' && !live && (
          <div className="v8-sheet" id="sh-signin">
            <div className="grab" />
            <div className="sh-head">
              <h3>{L("Sign-in opens on 1 Dec · join the waitlist")}</h3>
              <button
                type="button"
                className="xbtn"
                onClick={() => setSheet(null)}
              >
                ✕
              </button>
            </div>
            <p
              style={{
                margin: '0 0 12px',
                fontSize: 12.5,
                color: 'rgba(255,247,236,0.78)',
                lineHeight: 1.5,
              }}
            >
              {L(
                "Leave your email and we’ll invite you the moment sign-in goes live on 1 Dec."
              )}
            </p>
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
                marginBottom: 14,
              }}
            >
              <input
                type="email"
                className="hi-box"
                id="waitlistEmailInput"
                style={{ marginBottom: 0 }}
                value={waitlistEmail}
                onChange={(e) => {
                  setWaitlistEmail(e.target.value);
                  setSignInNotice('');
                }}
                placeholder={L("Your email address")}
              />
              <button
                type="button"
                className="primary-cta"
                id="waitlistJoinBtn"
                onClick={async () => {
                  const clean = waitlistEmail.trim();
                  if (!clean || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) {
                    setSignInNotice(L("Enter a valid email first"));
                    return;
                  }
                  await submitWaitlistEmail(clean);
                  setWaitlistSubmitted(true);
                  const msg = L("You’re on the 1 Dec launch list · กริ๊ง!");
                  setSignInNotice(msg);
                  showToast(msg);
                }}
              >
                {waitlistSubmitted
                  ? L("You’re on the 1 Dec launch list · กริ๊ง!")
                  : L("Join the waitlist · กริ๊ง!")}
              </button>
            </div>
            {signInNotice && (
              <p
                id="signinNotice"
                role="status"
                aria-live="polite"
                style={{
                  margin: '0 0 12px',
                  padding: '10px 12px',
                  borderRadius: 14,
                  background: 'rgba(91,108,255,0.18)',
                  fontSize: 13,
                  fontWeight: 700,
                }}
              >
                {signInNotice}
              </p>
            )}
            {isDemo && (
              <>
                <div className="trip-opts" style={{ marginBottom: 10 }}>
                  <button
                    type="button"
                    className={signInTripMode === 'trip' ? 'on' : ''}
                    onClick={() => setSignInTripMode('trip')}
                  >
                    {L("✈ Visiting Bangkok")}
                  </button>
                  <button
                    type="button"
                    className={signInTripMode === 'local' ? 'on' : ''}
                    onClick={() => setSignInTripMode('local')}
                  >
                    {L("🏠 I live here")}
                  </button>
                </div>
                <div className="auth-btns">
                  <button
                    type="button"
                    className="auth-btn apple"
                    onClick={() => completeSignIn('Apple')}
                  >
                     {L('Continue with Apple')}
                  </button>
                  <button
                    type="button"
                    className="auth-btn google"
                    onClick={() => completeSignIn('Google')}
                  >
                    {L("G Continue with Google")}
                  </button>
                  <button
                    type="button"
                    className="auth-btn line"
                    onClick={() => completeSignIn('LINE')}
                  >
                    {L("LINE Continue with LINE")}
                  </button>
                </div>
              </>
            )}
          </div>
        )}

        {sheet === 'notifprompt' && (
          <div className="v8-sheet" id="sh-notifprompt">
            <div className="grab" />
            <div className="sh-head">
              <h3>{Lf('Want us to ring you when {0} replies?', lastHelloTargetName)}</h3>
              <button
                type="button"
                className="xbtn"
                onClick={() => setSheet(null)}
              >
                ✕
              </button>
            </div>
            <p
              style={{
                margin: '0 0 14px',
                fontSize: 13,
                color: 'rgba(255,247,236,0.78)',
                lineHeight: 1.5,
              }}
            >
              {L("We only notify you when someone replies to your hello. Zero spam.")}
            </p>
            <button
              type="button"
              className="primary-cta"
              onClick={() => {
                setSheet(null);
                showToast(Lf('We’ll ring you as soon as {0} replies', lastHelloTargetName));
              }}
            >
              {L("Turn on reply ring · กริ๊ง!")}
            </button>
          </div>
        )}

        {sheet === 'locationprompt' && (
          <div className="v8-sheet" id="sh-locationprompt">
            <div className="grab" />
            <div className="sh-head">
              <h3>{L("Share neighbourhood area only?")}</h3>
              <button
                type="button"
                className="xbtn"
                onClick={() => setSheet('post')}
              >
                ✕
              </button>
            </div>
            <p
              style={{
                margin: '0 0 14px',
                fontSize: 13,
                color: 'rgba(255,247,236,0.78)',
                lineHeight: 1.5,
              }}
            >
              {L("“I’m here now” shows only the neighbourhood name (like")} <b>{tx8("Ari")}</b> {tx8("or")}{' '}
              <b>{tx8("Siam")}</b>{L(") — never your exact street or distance — and turns off automatically after 2 hours.")}
            </p>
            <button
              type="button"
              className="primary-cta"
              onClick={handleGrantLocationAreaOnly}
            >
              {L("Allow area-only for 2 hours")}
            </button>
          </div>
        )}

        {sheet === 'choose' && (
          <div className="v8-sheet" id="sh-choose">
            <div className="grab" />
            <div className="sh-head">
              <h3>{L("Share with Bangkok")}</h3>
              <button
                type="button"
                className="xbtn"
                onClick={() => setSheet(null)}
              >
                ✕
              </button>
            </div>
            <div className="choice-grid">
              <button
                type="button"
                className="choice"
                style={{ width: '100%', textAlign: 'left', fontFamily: 'inherit', color: 'inherit' }}
                onClick={() => {
                  setPostPhotoUrl('');
                  setPostCaption('');
                  setSheet('post');
                }}
              >
                <div className="ic">📸</div>
                <div>
                  <div className="t">{live ? L('Post a Reel') : L("Post a photo or story")}</div>
                  <div className="s">
                    {live ? L('A 5–60 second vertical video of your Bangkok') : L("Share a café, street bite, or neighbourhood moment")}
                  </div>
                </div>
              </button>
            </div>
          </div>
        )}

        {sheet === 'post' && live && !postEventId && !placeSearchOpen && (
          <GoCompose L={L} Lf={Lf} lang={lang} reel={reelInfo} stage={reelStage} progress={reelProgress} problem={reelProblem}
            caption={postCaption} onCaption={setPostCaption} places={postPlaces} onAddPlace={() => setPlaceSearchOpen(true)}
            onRemovePlace={(id) => setPostPlaces((prev) => prev.filter((x) => x.id !== id))}
            people={postPeople} onPeople={setPostPeople} onPick={(f) => void pickReel(f)} onPost={handlePublishPost} onClose={() => { setSheet(null); setPlanDraft(newPlanDraft()); }}
            plan={planDraft} onPlan={setPlanDraft} canWomenOnly={v5Card?.gender === 'female'} />
        )}
        {sheet === 'post' && live && reelTrim && (
          <GoTrim L={L} lang={lang} reel={reelTrim} poster={reelPreviewPoster} onUse={chooseTrim} onBack={leaveTrim} />
        )}
        {sheet === 'post' && !(live && !postEventId) && (
          <div className="v8-sheet" id="sh-post">
            <div className="grab" />
            <div className="sh-head">
              <h3>{live ? L('Post a Reel') : L("Post a photo or story")}</h3>
              <button
                type="button"
                className="xbtn"
                onClick={() => setSheet(null)}
              >
                ✕
              </button>
            </div>
            {live && (
              <div className={`post-preview reel-pick ${reelInfo ? '' : 'empty'}`} id="reelPreview"
                style={reelInfo ? undefined : { background: 'rgba(255,247,236,0.06)', border: '1.5px dashed rgba(255,247,236,0.28)' }}>
                {reelInfo ? <WindowVideo className="reel-preview-video" src={reelInfo.url} win={reelInfo.trim} poster={reelPreviewPoster || undefined} /> : null}
                <label id="addReelPicker" className={`reel-add ${reelInfo ? 'small' : ''}`}>
                  {reelInfo ? L('Change') : L('＋ Add a photo or Reel')}
                  <input
                    type="file"
                    accept="video/*,image/*"
                    aria-label={L('Add a Reel')}
                    id="reelFile"
                    style={{ display: 'none' }}
                    disabled={reelStage === 'preparing' || reelStage === 'uploading' || reelStage === 'saving'}
                    onChange={(e) => { void pickReel(e.target.files?.[0]); e.target.value = ''; }}
                  />
                </label>
                {!reelInfo && <div className="reel-rule">{L('Photo or vertical video · 5–60 seconds')}</div>}
                {reelInfo && <span className="reel-len">{(reelInfo.durationMs / 1000).toFixed(0)} s</span>}
              </div>
            )}
            {live && reelProblem ? <div className="reel-problem" id="reelProblem" role="alert">{reelProblem}</div> : null}
            {live && reelStage !== 'idle' && reelStage !== 'failed' ? (
              <div className="reel-progress" id="reelProgress">
                <span>{reelStage === 'preparing' ? L('Preparing your Reel') : reelStage === 'uploading' ? L('Uploading') : L('Saving')}</span>
                <i style={{ width: `${Math.round(reelProgress * 100)}%` }} />
              </div>
            ) : null}
            {!live && (
            <div
              className={`post-preview ${postPhotoUrl ? '' : 'empty'}`}
              id="postPreview"
              style={
                postPhotoUrl
                  ? { backgroundImage: `url('${postPhotoUrl}')` }
                  : {
                      background: 'rgba(255,247,236,0.06)',
                      border: '1.5px dashed rgba(255,247,236,0.28)',
                    }
              }
            >
              {/* V5 has no 24 h area stories yet, so live mode only offers a feed post */}
              {!live && (
              <div className="seg">
                <button
                  type="button"
                  className={postKind === 'post' ? 'on' : ''}
                  onClick={() => setPostKind('post')}
                >
                  {L("Feed Post")}
                </button>
                <button
                  type="button"
                  className={postKind === 'story' ? 'on' : ''}
                  onClick={() => setPostKind('story')}
                >
                  {L("Area Story (24h)")}
                </button>
              </div>
              )}
              <label
                id="addPhotoPicker"
                style={{
                  background: postPhotoUrl ? 'rgba(11,10,18,0.78)' : 'var(--anchan)',
                  padding: postPhotoUrl ? '6px 10px' : '10px 18px',
                  borderRadius: 999,
                  fontSize: postPhotoUrl ? 11 : 14,
                  fontWeight: 800,
                  cursor: 'pointer',
                  border: '1px solid rgba(255,247,236,0.2)',
                  alignSelf: 'center',
                }}
              >
                {postPhotoUrl ? L('Change photo') : L('＋ Add photo')}
                <input
                  type="file"
                  accept="image/*"
                  aria-label={L('Add photo')}
                  style={{ display: 'none' }}
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    const reader = new FileReader();
                    reader.onload = () => {
                      if (typeof reader.result === 'string') {
                        setPostPhotoUrl(reader.result);
                      }
                    };
                    reader.readAsDataURL(file);
                  }}
                />
              </label>
            </div>
            )}
            <textarea
              className="hi-box"
              rows={2}
              value={postCaption}
              onChange={(e) => setPostCaption(e.target.value)}
              placeholder={L("What is good here right now?")}
            />
            {live && (
              <PlacePickRow L={L} Lf={Lf} lang={lang} picked={postPlaces} onOpen={() => setPlaceSearchOpen(true)}
                onChange={(list) => { setPostPlaces(list); if (list[0] && !postArea) setPostArea(list[0].kr_area || 'Bangkok'); }} />
            )}
            {live && (
              // 0072 (17 Nov): places outside Bangkok are fine to tag, but only Bangkok Reels count on the weekly prize board.
              // Thai line with English under it on every language (founder rule).
              <p className={`kx-bkk-note${postPlaces.length > 0 && postPlaces.every((p) => p.area === 'Outside Bangkok') ? ' warn' : ''}`} id="postBkkNote">
                {lang === 'th' ? <span lang="th">เฉพาะ Reel ในกรุงเทพฯ ที่นับรางวัลประจำสัปดาห์</span>   /* 22 Dec: one language at a time */
                  : <span lang={lang}>{tx8("Only Bangkok Reels count toward the weekly prize.")}</span>}
              </p>
            )}
            {live && reelInfo && tagPlaces.length > 0 && (
              <select
                id="reelPlace"
                className="hi-box reel-place-pick"
                aria-label={L('Tag a partner place (optional)')}
                value={postPlace}
                onChange={(e) => {
                  const v = e.target.value;
                  setPostPlace(v);
                  const pl = tagPlaces.find((x) => x.venue_id === v);
                  if (pl) setPostArea(pl.area);
                }}
              >
                <option value="">📍 {L('Tag a partner place (optional)')}</option>
                {tagPlaces.map((pl) => (
                  <option key={pl.venue_id} value={pl.venue_id}>
                    {lang === 'th' && pl.name_th ? pl.name_th : pl.name} · {L(pl.area)}
                  </option>
                ))}
              </select>
            )}
            <div className="post-meta">
              {postArea ? (
                <span className="pill-rem">
                  📍 {postArea}
                  <button
                    type="button"
                    onClick={() => setPostArea(null)}
                    aria-label={L('Remove area')}
                  >
                    ✕
                  </button>
                </span>
              ) : (
                <button
                  type="button"
                  className="pill-rem"
                  onClick={() => setPostArea(activeStoryArea || 'Ari')}
                  style={{ cursor: 'pointer' }}
                >
                  {L("+ Add area")}
                </button>
              )}
              <button
                type="button"
                className={`toggle-pill ${postHereNow ? 'on' : ''}`}
                onClick={handleToggleHereNow}
              >
                <span className="sw" /> {L("I’m here now (2h area only)")}
              </button>
            </div>
            <button
              type="button"
              className="primary-cta"
              id="shareNowBtn"
              disabled={live ? !(reelInfo || (postEventId && postCaption.trim())) || ['preparing', 'uploading', 'saving'].includes(reelStage) : !postPhotoUrl}
              style={(live ? reelInfo || (postEventId && postCaption.trim()) : postPhotoUrl) ? undefined : { opacity: 0.5, cursor: 'not-allowed' }}
              onClick={handlePublishPost}
            >
              {live && reelStage === 'failed' ? L('Retry') : L("Share now · กริ๊ง!")}
            </button>
          </div>
        )}


        {sheet === 'filter' && (
          <div className="v8-sheet" id="sh-filter">
            <div className="grab" />
            <div className="sh-head">
              <h3>{L("Filter people")}</h3>
              <button
                type="button"
                className="xbtn"
                onClick={() => setSheet(null)}
              >
                ✕
              </button>
            </div>
            <div className="fgroup">
              <div className="lbl">{L("Speaks")}</div>
              <div className="fchips">
                {/* audit P2-1: cards store ZH / JA / KO (the filter looked for CN / JP / KR and found nobody) */}
                {(['', 'TH', 'EN', 'ZH', 'HI', 'JA', 'KO'] as const).map((code) => (
                  <button
                    type="button"
                    key={code || 'any'}
                    className={`fchip ${filterLang === code ? 'on' : ''}`}
                    onClick={() => setFilterLang(code)}
                  >
                    {code === '' ? L('Any language') : LANG_CHIP[code] || code}
                  </button>
                ))}
              </div>
            </div>
            <div className="fgroup">
              <div className="lbl">{L("Who")}</div>
              <div className="fchips">
                {(
                  [
                    ['', L('Anyone')],
                    ['local', L('Thai locals')],
                    ['traveller', L('Travellers')],
                  ] as [string, string][]
                ).map(([whoVal, label]) => (
                  <button
                    type="button"
                    key={whoVal || 'any'}
                    className={`fchip ${filterWho === whoVal ? 'on' : ''}`}
                    onClick={() => setFilterWho(whoVal)}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
            <div className="fgroup">
              <div className="lbl">{L("Availability")}</div>
              <div className="fchips">
                <button
                  type="button"
                  className={`fchip ${filterOnline ? 'on' : ''}`}
                  onClick={() => setFilterOnline((v) => !v)}
                >
                  {L("Online now")}
                </button>
              </div>
            </div>
            <button
              type="button"
              className="primary-cta"
              id="applyFilterBtn"
              onClick={() => { if (!signedIn && !filteredPeople.length) { guestJoin(); return; } setSheet(null); }}
            >
              {!signedIn && !filteredPeople.length ? (cardDue ? g.finishBtn : L('Join')) : Lf('Show {0} people', String(filteredPeople.length))}
            </button>
          </div>
        )}

        {sheet === 'persondetail' && selectedPerson && (
          <div className="v8-sheet" id="sh-persondetail">
            <div className="grab" />
            <div className="sh-head">
              <h3>
                {selectedPerson.name}{' '}
                {selectedPerson.verified === true && (
                <button
                  type="button"
                  onClick={() => setSheet('verified')}
                  style={{
                    background: 'none',
                    border: 0,
                    color: '#6EE7A8',
                    fontSize: 12,
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  ✓ {t.verifiedLabel}
                </button>
                )}
              </h3>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, position: 'relative' }}>
                <button
                  type="button"
                  className="xbtn"
                  aria-label={L('More options')}
                  onClick={() => setPersonMenuOpen((v) => !v)}
                >
                  ⋯
                </button>
                <button
                  type="button"
                  className="xbtn"
                  onClick={() => setSheet(null)}
                >
                  ✕
                </button>
                {personMenuOpen && (
                  <div className="v9-more-menu" id="personMoreMenu">
                    <button
                      type="button"
                      onClick={() => {
                        setPersonMenuOpen(false);
                        if (live) {
                          const target = selectedPerson.id;
                          askReport(selectedPerson.name, target, 'profile-menu', () => handleBlockTarget(target));
                          return;
                        }
                        setSheet(null);
                        showToast(
                          isDemo
                            ? `Reported ${selectedPerson.name} · our safety team reviews within 15 minutes`
                            : `Reported ${selectedPerson.name} · thank you`
                        );
                      }}
                    >
                      {L("Report profile")}
                    </button>
                    <button
                      type="button"
                      className="danger"
                      onClick={() => {
                        setPersonMenuOpen(false);
                        if (live) { const target = selectedPerson.id; askBlock(selectedPerson.name, () => handleBlockTarget(target)); } else handleBlockTarget(selectedPerson.id);
                      }}
                    >
                      {tx8("Block")}{" "}{selectedPerson.name}
                    </button>
                  </div>
                )}
              </div>
            </div>
            <div className="hi-target">
              <img src={selectedPerson.img} alt={selectedPerson.name} />
              <div>
                <div className="nm">
                  {selectedPerson.who === 'traveller'
                    ? t.traveller
                    : t.thaiLocal}{' '}
                  · {Lf('Speaks {0}', selectedPerson.langs)}
                </div>
                <div className="sub">{selectedPerson.hook}</div>
              </div>
            </div>
            <button
              type="button"
              className="primary-cta"
              onClick={() =>
                openSayHi(
                  selectedPerson.name,
                  selectedPerson.img,
                  `${
                    selectedPerson.who === 'traveller'
                      ? L('Traveller')
                      : L('Thai local')
                  } · ${Lf('Speaks {0}', selectedPerson.langs)}`,
                selectedPerson.id
              )
              }
            >
              {t.sayHi} · กริ๊ง!
            </button>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                marginTop: 12,
                gap: 8,
              }}
            >
              <button
                type="button"
                onClick={() => {
                  if (live) {
                    const target = selectedPerson.id;
                    askReport(selectedPerson.name, target, 'profile-sheet', () => handleBlockTarget(target));
                    return;
                  }
                  setSheet(null);
                  showToast(
                    isDemo
                      ? `Reported ${selectedPerson.name} · our safety team reviews within 15 minutes`
                      : `Reported ${selectedPerson.name} · thank you`
                  );
                }}
                style={{
                  flex: 1,
                  padding: '10px',
                  borderRadius: 12,
                  background: 'rgba(255,247,236,0.06)',
                  border: '1px solid rgba(255,247,236,0.12)',
                  color: '#FFF7EC',
                  fontSize: 12,
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                {L("Report profile")}
              </button>
              <button
                type="button"
                onClick={() => { const target = selectedPerson.id; if (live) askBlock(selectedPerson.name, () => handleBlockTarget(target)); else handleBlockTarget(target); }}
                style={{
                  flex: 1,
                  padding: '10px',
                  borderRadius: 12,
                  background: 'rgba(255,90,107,0.14)',
                  border: '1px solid rgba(255,90,107,0.35)',
                  color: '#FF5A6B',
                  fontSize: 12,
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                {tx8("Block")}{" "}{selectedPerson.name}
              </button>
            </div>
          </div>
        )}

        {sheet === 'inbox' && (
          <div className={`v8-sheet full rv4-chats${live && !signedIn ? ' vis' : ''}`} id="sh-inbox">
            {/* rv4 (founder pick Chats A): ‹ Chats · a row of people to say hi to first · clean conversations with faces and pink unread counts */}
            <div className="rv4-chd">
              <button type="button" className="rv4-cbk" aria-label={L('Back')} onClick={() => setSheet(null)}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
              </button>
              <h3>{L('Chats')}</h3>
            </div>
            {/* 5 Dec (iPhone QA #10): a visitor gets a way in, not an empty list; no chat call is made while signed out */}
            {live && !signedIn ? (
              <div className="rv4-cempty" id="chatVisitor" lang={lang === 'th' ? 'th' : 'en'}>
                <b>{cardDue ? g.finishCard : L('Sign in to chat with people in Bangkok')}</b>
                <span>{L('Say hi to Thai locals and travellers. It’s free.')}</span>
                <button type="button" className="kp-empty-btn pink" id="chatVisitorJoin"
                  onClick={() => { guestJoin(); }}>{cardDue ? g.finishBtn : L('Join the community now')}</button>
              </div>
            ) : null}
            {(() => {
              // people you haven't chatted with yet (People order: verified, photo, Reels first); real members only
              const talked = new Set(threads.map((th) => th.personId));
              const first = live ? people.filter((p) => /^[0-9a-f-]{36}$/.test(p.id) && p.img && !talked.has(p.id) && p.id !== v5Uid).slice(0, 12) : [];
              if (!first.length) return null;
              return (
                <div className="rv4-new" id="chatSayHiFirst">
                  <div className="rv4-newh">{L('Say hi first')}</div>
                  <div className="rv4-newr">
                    {first.map((p) => (
                      <button type="button" key={p.id} className="rv4-nav" onClick={() => openSayHi(p.name, p.img, `${p.who === 'traveller' ? L('Traveller') : L('Thai local')} · ${Lf('Speaks {0}', p.langs)}`, p.id)}>
                        <span className="ph" style={{ backgroundImage: `url('${p.img}')` }} />
                        <span className="nm">{p.name}</span>
                      </button>
                    ))}
                  </div>
                </div>
              );
            })()}

            {threads[0]?.plan && (
              <div
                className="plan-pin"
                role="button"
                tabIndex={0}
                onClick={() => {
                  setActiveThreadId(threads[0].id);
                  setSheet('thread');
                }}
              >
                <div className="ic">📍</div>
                <div className="txt">
                  <div className="k">{t.todaysPlan}</div>
                  <div className="t">{threads[0].plan.title}</div>
                  <div className="s">
                    {threads[0].plan.venue} · {threads[0].plan.area}
                  </div>
                </div>
              </div>
            )}

            {requests.length > 0 && (
              <div
                className="req-banner"
                id="reqBanner"
                role="button"
                tabIndex={0}
                onClick={() => {
                  setReviewIdx(0);
                  setSheet('review');
                }}
              >
                {requests.length === 1 && requests[0].reel ? (
                  <span className="rr-bthumb" data-reel-reply="1" style={requests[0].reel.posterPath && rrPosters[requests[0].reel.posterPath] ? { backgroundImage: `url('${rrPosters[requests[0].reel.posterPath]}')` } : undefined}>
                    <img src={requests[0].img} alt={requests[0].name} /></span>
                ) : (
                <div className="avs">
                  {requests.slice(0, 3).map((r) => (
                    <img key={r.id} src={r.img} alt={r.name} />
                  ))}
                </div>
                )}
                <div className="txt">
                  <div className="t" id="reqTitle">
                    {requests.length === 1 && requests[0].reel ? rrT.replied(requests[0].name)
                      : lang === 'en' || lang === 'th' ? rrT.saidHi(requests.length) : `${requests.length} ${t.peopleSaidHi}`}
                  </div>
                  <div className="s">{t.oneAtATime}</div>
                </div>
                <span className="cta">{t.review}</span>
              </div>
            )}

            {threads.length === 0 ? (
              <div className="rv4-cempty" id="chatEmpty">
                <b>{t.emptyChatTitle}</b>
                <span>{t.emptyChatSub}</span>
              </div>
            ) : (
              <div className="chat-list">
                {threads.map((th) => (
                  <div
                    className="crow"
                    key={th.id}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); (e.currentTarget as HTMLElement).click(); } }}
                    onClick={() => {
                      setActiveThreadId(th.id);
                      setThreads((prev) =>
                        prev.map((item) =>
                          item.id === th.id ? { ...item, unread: false } : item
                        )
                      );
                      setSheet('thread');
                    }}
                  >
                    {(th as V5Thread).twin && !(th as V5Thread).twin?.revealed
                      ? <TwinAvatar thumb={(th as V5Thread).twin?.thumb} size="sm" />
                      : <img src={th.avatar} alt={th.name} className={th.official ? 'kt-logo' : undefined} />}
                    <div className="m">
                      <div className="nm">
                        {(th as V5Thread).twin && !(th as V5Thread).twin?.revealed ? `${twinTx(lang).twin} · ${twinChoice(lang, (th as V5Thread).twin as TwinThread)}` : th.name}{' '}
                        {th.official && <span className="kt-official" data-official="1">{lang === 'th' ? 'ทางการ' : tx8('Official')}</span>}
                        {th.verified && !th.official && (
                          <span style={{ color: '#6EE7A8', fontSize: 11 }}>✓</span>
                        )}
                      </div>
                      <div className="last">{listPreview(th as V5Thread)}</div>
                    </div>
                    <div className="r">
                      <div className="tm">{th.timeLabel}</div>
                      {th.unread ? <span className="rv4-un" aria-label={L('Unread')}>{th.unreadN && th.unreadN > 0 ? (th.unreadN > 9 ? '9+' : th.unreadN) : ''}</span> : null}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {sheet === 'review' && requests[reviewIdx] && (
          <div className="v8-sheet full" id="sh-review">
            <div className="grab" />
            <div className="sh-head">
              <h3 id="reviewTitle">
                {requests[reviewIdx].reel ? rrT.reviewTitle(Math.min(reviewIdx + 1, requests.length), requests.length)
                  : rrT.hiTitle(Math.min(reviewIdx + 1, requests.length), requests.length)}
              </h3>
              <button
                type="button"
                className="xbtn"
                onClick={() => setSheet('inbox')}
              >
                ✕
              </button>
            </div>
            {requests[reviewIdx].reel ? (() => {
              const rq = requests[reviewIdx];
              const rf = rq.reel!;
              const sb = stickerBody(lang, rf.sticker, rq.msg);
              const when = (() => { try { return new Date(rf.postAt).toLocaleDateString(dateLoc(lang), { day: 'numeric', month: 'short', timeZone: 'Asia/Bangkok' }); } catch { return ''; } })();
              const meta = [rvArea(rq.area || ''), (rq.langCodes || []).length ? `${lang === 'th' ? 'พูด' : tx8('Speaks')} ${rvLangs(rq.langCodes, 3)}` : ''].filter(Boolean).join(' · ');
              return (
                <div className="rr-rev" id="rrReview" data-sticker={rf.sticker || ''}>
                  <RrReelCard poster={rf.posterPath ? rrPosters[rf.posterPath] || null : null} title={rf.caption || (lang === 'th' ? 'รีล' : tx8('Reel'))} sub={rrT.yourReel(when)} />
                  <div className="rr-who">
                    <span className="av" style={{ backgroundImage: `url('${rq.img}')` }} />
                    <span className="nm"><b>{rq.name}</b>
                      {rq.verified === true ? <button type="button" className="v" onClick={() => setSheet('verified')}>✓ {t.verifiedLabel}</button> : null}
                      {meta ? <small>{meta}</small> : null}</span>
                  </div>
                  <div className="rr-big" id="rrBig">
                    <span className="e" aria-hidden="true">{sb?.emoji || stickerEmoji(rf.sticker)}</span>
                    <span className="t"><b>{sb?.label || stickerLabel(lang, rf.sticker)}</b>{sb ? (sb.line ? <small>{sb.line}</small> : null) : rq.msg ? <small>{rq.msg}</small> : null}</span>
                  </div>
                  <div className="qchips">
                    {rrT.chips.map((chip, idx) => (
                      <button type="button" className="qchip" key={idx} onClick={() => { if (live) setChatInput(chip); handleReviewDecision(true); }}>{chip}</button>
                    ))}
                  </div>
                  <div className="rev-actions">
                    <button type="button" className="pass" onClick={() => handleReviewDecision(false)}>{t.notNow}</button>
                    <button type="button" className="reply" onClick={() => handleReviewDecision(true)}>{t.reply} · กริ๊ง!</button>
                  </div>
                </div>
              );
            })() : (
              <div className="rev-card">
                <div
                  className="img"
                  style={{
                    backgroundImage: `url('${requests[reviewIdx].img}')`,
                  }}
                >
                  <div className="who">
                    <span className="nm">{requests[reviewIdx].name}</span>
                    {requests[reviewIdx].verified === true && (
                    <button
                      type="button"
                      className="v"
                      onClick={() => setSheet('verified')}
                    >
                      ✓ {t.verifiedLabel}
                    </button>
                    )}
                    <div className="sub">{(lang === 'en' || lang === 'th') && requests[reviewIdx].langCodes
                      ? [rvArea(requests[reviewIdx].area || ''), (requests[reviewIdx].langCodes || []).length ? `${lang === 'th' ? 'พูด' : tx8('Speaks')} ${rvLangs(requests[reviewIdx].langCodes, 3)}` : ''].filter(Boolean).join(' · ')
                      : requests[reviewIdx].meta}</div>
                  </div>
                </div>
                <div className="body">
                  <div className="msg">“{requests[reviewIdx].msg}”</div>
                  <div className="qchips">
                    {[
                      'Hi! Nice to hear from you 👋',
                      'Where are you from?',
                      'Thanks for the tip!',
                    ].map((chip, idx) => (
                      <button
                        type="button"
                        className="qchip"
                        key={idx}
                        onClick={() => {
                          // V5: a quick reply is prefilled for the person to send (never sent on their behalf)
                          if (live) setChatInput(L(chip));
                          handleReviewDecision(true);
                        }}
                      >
                        {L(chip)}
                      </button>
                    ))}
                  </div>
                  <div className="rev-actions">
                    <button
                      type="button"
                      className="pass"
                      onClick={() => handleReviewDecision(false)}
                    >
                      {t.notNow}
                    </button>
                    <button
                      type="button"
                      className="reply"
                      onClick={() => handleReviewDecision(true)}
                    >
                      {t.reply} · กริ๊ง!
                    </button>
                  </div>
                </div>
              </div>
            )}
            {live ? (
              <div className="rr-safe" id="reviewSafety">
                <button type="button" id="reviewBlock" onClick={() => { const rq = requests[reviewIdx]; if (rq) askBlock(rq.name, () => { setRequests((prev) => prev.filter((r) => r.id !== rq.id)); setReviewIdx(0); handleBlockThread(rq.id); }); }}>{lang === 'en' || lang === 'th' ? rrT.block : L('Block')}</button>
                <button type="button" id="reviewReport" onClick={() => { const rq = requests[reviewIdx]; if (!rq) return;
                  askReport(rq.name, rq.personId || null, 'hello-review', () => { setRequests((prev) => prev.filter((r) => r.id !== rq.id)); setReviewIdx(0); handleBlockThread(rq.id); }, rq.id); }}>{lang === 'en' || lang === 'th' ? rrT.report : L('Report')}</button>
              </div>
            ) : null}
            {live && requests[reviewIdx].reel && reelRepliesOn !== null ? (
              <div className="rr-tog" id="reviewReelReplies"><span>{rrT.toggle}</span>
                <button type="button" className="rr-sw" role="switch" aria-checked={reelRepliesOn} aria-label={rrT.toggle} disabled={reelRepliesBusy} onClick={toggleReelReplies} /></div>
            ) : null}
          </div>
        )}

        {sheet === 'thread' && activeThread && (
          <div className={`v8-sheet full${(activeThread as V5Thread).twin ? ' tw-secret' : ''}`} id="sh-thread">
            <div className="grab" />
            {(activeThread as V5Thread).twin?.reveal_new && isParrotId(activeThread.id) ? (
              <ParrotReveal lang={lang} who={parrotOf(activeThread.id) || 'kaew'} hiLeft={twinHiLeft} real={parrotReal.current} myPhoto={v5Card?.photo || null}
                onBack={() => parrotDone(false)} onHi={() => parrotDone(true)} />
            ) : (activeThread as V5Thread).twin?.reveal_new ? (
              <TwinReveal lang={lang} tw={(activeThread as V5Thread).twin as TwinThread} myPhoto={v5Card?.photo || null}
                onCard={() => { const tw = (activeThread as V5Thread).twin; twinSeen(activeThread.id); if (tw?.other_id) void openProfile(tw.other_id); }}
                onKeep={() => twinSeen(activeThread.id)} />
            ) : null}
            <div className="th-head">
              <button
                type="button"
                className="xbtn"
                onClick={() => setSheet('inbox')}
                aria-label={L('Back to inbox')}
              >
                {/* 4 Dec (audit): the same chevron as Chats / the board (the "‹" glyph looked squashed) */}
                <svg className="th-bk" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
              </button>
              {(activeThread as V5Thread).twin && !(activeThread as V5Thread).twin?.revealed ? (
                <TwinChatHead lang={lang} tw={(activeThread as V5Thread).twin as TwinThread} area={(a) => kxArea(lang, a, L)} />
              ) : (<>
              {/* 20 Nov (founder): the photo and the name open the profile (the Kring Team opens its official card) */}
              <button type="button" className="th-av" data-person={activeThread.personId} aria-label={activeThread.name}
                onClick={() => (activeThread.official ? setSheet('official') : void openProfile(activeThread.personId))}>
                <img src={activeThread.avatar} alt="" className={activeThread.official ? 'kt-logo' : undefined} />
              </button>
              <div className="who">
                <div className="nm">
                  <button type="button" className="th-nm" onClick={() => (activeThread.official ? setSheet('official') : void openProfile(activeThread.personId))}>{activeThread.name}</button>{' '}
                  {activeThread.official && <span className="kt-official" data-official="1">{lang === 'th' ? 'ทางการ' : tx8('Official')}</span>}
                  {activeThread.verified === true && !activeThread.official && (
                  <button
                    type="button"
                    onClick={() => setSheet('verified')}
                    style={{
                      background: 'none',
                      border: 0,
                      color: '#6EE7A8',
                      fontSize: 11,
                      fontWeight: 700,
                      cursor: 'pointer',
                      padding: 0,
                    }}
                  >
                    ✓ {t.verifiedLabel}
                  </button>
                  )}
                </div>
                <div className="sub">
                  {activeThread.official ? L('Messages from the Kring team') : Lf('Speaks {0}', activeThread.langs)}
                </div>
              </div>
              </>)}
              <button
                type="button"
                className="shield"
                aria-label={L('Safety & block')}
                onClick={() => { setSafetyFromChat(true); setSheet('safety'); }}
              >
                🛡
              </button>
            </div>

            {(activeThread as V5Thread).twin && !(activeThread as V5Thread).twin?.revealed ? <TwinProgress lang={lang} tw={(activeThread as V5Thread).twin as TwinThread} noRings={isParrotId(activeThread.id)} area={(a) => kxArea(lang, a, L)} L={L} /> : null}
            {(activeThread as V5Thread).reel ? (() => {
              const rf = (activeThread as V5Thread).reel!;
              return (
                <div className="rr-thr" id="threadReel" data-sticker={rf.sticker || ''}>
                  <RrReelCard poster={rf.posterPath ? rrPosters[rf.posterPath] || null : null} title={rf.mine ? rrT.yourReel((() => { try { return new Date(rf.postAt).toLocaleDateString(dateLoc(lang), { day: 'numeric', month: 'short', timeZone: 'Asia/Bangkok' }); } catch { return ''; } })()) : rrT.theirReel(activeThread.name)}
                    sub={rf.caption} />
                </div>
              );
            })() : null}
            <div className="msgs" id="threadMsgs">
              {(activeThread as V5Thread).twin ? (
                <TwinSysLine lang={lang} tw={(activeThread as V5Thread).twin as TwinThread}
                  when={`${dayLabel((activeThread as V5Thread).twin?.started || '')} ${bkkClock((activeThread as V5Thread).twin?.started || '')}`.trim()} />
              ) : null}
              {(activeThread as V5Thread).twin && !(activeThread as V5Thread).twin?.revealed && rrThreadMsgs(activeThread as V5Thread).length === 0 ? <TwinOpeners lang={lang} onSend={(t) => handleSendChatMessage(t)} /> : null}
              {rrThreadMsgs(activeThread as V5Thread).map((m, mi) => {
                // 21 Nov: a day line (Today / Yesterday / Sat 21 Nov) before the first message of each Bangkok day
                const prevAt = mi > 0 ? activeThread.messages[mi - 1].at : undefined;
                const dayLine = m.at && (!prevAt || bkkDay(Date.parse(prevAt)) !== bkkDay(Date.parse(m.at)))
                  && !(mi === 0 && (activeThread as V5Thread).twin && bkkDay(Date.parse(m.at)) === bkkDay(Date.parse((activeThread as V5Thread).twin?.started || ''))) ? dayLabel(m.at) : '';   // m282: the twin line carries the day
                // clean look (founder, 15 Nov): the bubble shows only the reader's language plus one tiny icon; a tap shows the original
                const tr = live ? chatTr.map[m.id] : undefined;
                const trText = tr?.s === 'ok' ? tr.text : (!live && m.sender === 'them' && m.translation ? m.translation : null);
                const orig = !!trText && !!trOrig[m.id];
                const shown = trText && !orig ? trText : m.text;
                return (
                <React.Fragment key={m.id}>
                {dayLine ? <div className="kr-day" data-day-line="1"><span>{dayLine}</span></div> : null}
                <div
                  data-msg-id={m.id}
                  data-tr={trText ? (orig ? 'orig' : (tr?.s === 'ok' ? tr.via : 'demo')) : undefined}
                  className={`bub ${m.sender === 'me' ? 'me' : 'them'}${trText ? ' go-trb' : ''}`}
                  {...(trText ? { role: 'button', tabIndex: 0, 'aria-pressed': orig,
                    'aria-label': `${shown}. ${orig ? L('Original. Tap to see the translation.') : L('Translated. Tap to see the original.')}`,
                    onClick: () => setTrOrig((p) => ({ ...p, [m.id]: !p[m.id] })),
                    onKeyDown: (e: React.KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setTrOrig((p) => ({ ...p, [m.id]: !p[m.id] })); } } } : {})}
                >
                  {m.image ? <img className="hs-img" src={m.image} alt={L('Photo')} loading="lazy" onClick={(e) => { e.stopPropagation(); setShotView(m.image || null); }} /> : null}
                  {m.image && m.text === '📷' ? null : <span className={hasThaiScript(shown) ? 'th' : ''} data-text="1">{shown}</span>}
                  {trText ? (
                    <svg className={`go-tri${orig ? ' on' : ''}`} viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M4 5h9M8.5 3v2M6 5c.6 3 2.6 5.6 5.5 7M11 5c-.7 3.4-3 6.3-6.5 8" /><path d="M13 21l4-9 4 9M14.5 18h5" />
                    </svg>
                  ) : null}
                  {m.at ? <time className="kr-bt" dateTime={m.at}>{bkkClock(m.at)}</time> : null}
                </div>
                </React.Fragment>
                );
              })}

              {activeThread.dealInvite && (
                <div className="deal2-card">
                  <div className="k">{L("Deal for two · Split at counter")}</div>
                  <div className="t">{activeThread.dealInvite.title}</div>
                  <div className="row">
                    <span>
                      <b>฿{activeThread.dealInvite.price}</b>{' '}
                      <s style={{ color: 'rgba(255,247,236,0.45)' }}>
                        ฿{activeThread.dealInvite.wasPrice}
                      </s>{' '}
                      ({formatTravellerCurrency(activeThread.dealInvite.price, dispCur)})
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setThreads((prev) =>
                          prev.map((th) =>
                            th.id === activeThread.id && th.dealInvite
                              ? {
                                  ...th,
                                  dealInvite: {
                                    ...th.dealInvite,
                                    joined: true,
                                  },
                                }
                              : th
                          )
                        );
                        const dealObj =
                          deals.find(
                            (d) => d.id === activeThread.dealInvite?.dealId
                          ) || deals[0];
                        if (dealObj) handleClaimDeal(dealObj);
                      }}
                    >
                      {activeThread.dealInvite.joined ? tx8("Joined ✓") : tx8("Join")}
                    </button>
                  </div>
                </div>
              )}

              {activeThread.plan && (
                <div className="plan-card">
                  <div className="k">✓ {t.publicPlaceJustYouTwo}</div>
                  <div className="t">{activeThread.plan.title}</div>
                  <div className="s">
                    {activeThread.plan.venue} · {activeThread.plan.area}
                  </div>
                </div>
              )}
            </div>

            {plusMenuOpen && (
              <div className="plus-menu">
                <button
                  type="button"
                  className="pm"
                  onClick={() => {
                    setPlusMenuOpen(false);
                    handleSendChatMessage(
                      'Café by BTS Ari Exit 3 at 15:00 · public spot. Want to join?'
                    );
                  }}
                >
                  <b>📅</b>{L("Plan")}
                </button>
                <button
                  type="button"
                  className="pm"
                  onClick={() => {
                    setPlusMenuOpen(false);
                    handleSendChatMessage(
                      'Want to split a 2-for-1 coffee deal this afternoon?'
                    );
                  }}
                >
                  <b>🎟</b>{L("Deal")}
                </button>
                <button
                  type="button"
                  className="pm"
                  onClick={() => {
                    setPlusMenuOpen(false);
                    handleSendChatMessage('📸 Shared a photo from Ari');
                  }}
                >
                  <b>📷</b>{L("Photo")}
                </button>
                <button
                  type="button"
                  className="pm"
                  onClick={() => {
                    setPlusMenuOpen(false);
                    handleSendChatMessage('🎙 Voice note (0:06) · “See you by the garden table!”');
                  }}
                >
                  <b>🎙</b>{L("Voice")}
                </button>
              </div>
            )}

            {(() => {
              // 24 Dec: a hello that waits for its reply has nothing to type into (Send did nothing): one calm line and 3 people to greet
              const waiting = live && !!activeThread && (activeThread as V5Thread).v5Status === 'pending' && !!(activeThread as V5Thread).v5OpenedByMe && !activeThread.messages.some((m) => m.sender === 'them');
              if (!waiting || !activeThread) return null;
              const talked = new Set(threads.map((x) => x.personId));
              const next = people.filter((p) => /^[0-9a-f-]{36}$/.test(p.id) && p.verified && p.img && p.id !== v5Uid && !talked.has(p.id) && !blockedIds.includes(p.id) && !sentHelloRecipients[p.name])
                .sort((x, y) => Number(y.online) - Number(x.online)).slice(0, 3);
              return (
                <div id="v5Wait" style={{ padding: '6px 16px calc(10px + env(safe-area-inset-bottom, 0px))' }}>
                  <p id="v5Waiting" role="status" style={{ margin: 0, fontSize: 13, fontWeight: 700, opacity: 0.85 }}>{Lf('Waiting for {0} to reply. Chat opens when they do.', activeThread.name)}</p>
                  {next.length ? (
                    <div className="rv4-new">
                      <div className="rv4-newh">{L('Say hi to someone else while you wait')}</div>
                      <div className="rv4-newr">
                        {next.map((p) => (
                          <button type="button" key={p.id} className="rv4-nav" onClick={() => openSayHi(p.name, p.img, `${p.who === 'traveller' ? L('Traveller') : L('Thai local')} · ${Lf('Speaks {0}', p.langs)}`, p.id)}>
                            <span className="ph" style={{ backgroundImage: `url('${p.img}')` }} />
                            <span className="nm">{p.name.split(' ')[0]}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : null}
                </div>
              );
            })()}
            {live && activeThread && (activeThread as V5Thread).v5Status === 'pending' && (activeThread as V5Thread).v5OpenedByMe && !activeThread.messages.some((m) => m.sender === 'them') ? null : <>
            {helpShot ? (
              <div className="hs-prev" data-hs-prev="1">
                <img src={helpShot.url} alt={L('Photo')} />
                <button type="button" aria-label={L('Remove photo')} onClick={() => setHelpShot((p) => { if (p) URL.revokeObjectURL(p.url); return null; })}>✕</button>
              </div>
            ) : null}
            <div className="composer">
              {!live && (
                <button
                  type="button"
                  className="plus"
                  aria-label={L('More chat attachments')}
                  onClick={() => setPlusMenuOpen((v) => !v)}
                >
                  +
                </button>
              )}
              {live && activeThread?.official ? (
                <>
                  <input ref={shotInput} type="file" accept="image/jpeg,image/png,image/webp" hidden data-hs-file="1"
                    onChange={(e) => {
                      const f = e.target.files?.[0]; e.target.value = '';
                      if (!f) return;
                      void v5PrepareShot(f).then((blob) => setHelpShot((p) => { if (p) URL.revokeObjectURL(p.url); return { blob, url: URL.createObjectURL(blob) }; }))
                        .catch(() => showToast(v5Msg('BAD_PHOTO')));
                    }} />
                  <button type="button" className="plus hs-btn" aria-label={L('Send a photo to the team')} onClick={() => shotInput.current?.click()}>
                    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3.5" y="5" width="17" height="14" rx="3" /><circle cx="9" cy="10" r="1.6" /><path d="M4.5 17l4.5-4.5 3 3 2.5-2.5 4.5 4.5" /></svg>
                  </button>
                </>
              ) : null}
              <input
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleSendChatMessage();
                }}
                placeholder={live ? L('Write a message…') : L("Write a message (Thai auto-translates)…")}
              />
              <button
                type="button"
                className="send"
                aria-label={L('Send message')}
                onClick={() => handleSendChatMessage()}
              >
                ➤
              </button>
            </div>
            </>}
          </div>
        )}

        {shotView ? (
          <div className="hs-view" role="dialog" aria-label={L('Photo')} onClick={() => setShotView(null)}>
            <img src={shotView} alt={L('Photo')} />
            <button type="button" aria-label={L('Close photo')} onClick={() => setShotView(null)}>✕</button>
          </div>
        ) : null}

        {sheet === 'redeem' && activeRedeemDeal && (
          <div className="v8-sheet" id="sh-redeem">
            <div className="grab" />
            <div className="sh-head">
              <h3>{L("Show at counter · works offline")}</h3>
              <button
                type="button"
                className="xbtn"
                onClick={() => setSheet(null)}
              >
                ✕
              </button>
            </div>
            <div className="ticket-box">
              <div style={{ fontSize: 12, fontWeight: 800, color: '#0B0A12' }}>
                {dealVenue(activeRedeemDeal)} · {activeRedeemDeal.area}
              </div>
              <div
                style={{
                  fontSize: 15,
                  fontWeight: 800,
                  color: '#0B0A12',
                  marginTop: 2,
                }}
              >
                {activeRedeemDeal.dealEn ? dealMain(activeRedeemDeal) : activeRedeemDeal.title}
              </div>
              {dealSub(activeRedeemDeal) ? (
                <div style={{ fontSize: 12, color: '#3A3A66', marginTop: 2 }}>{dealSub(activeRedeemDeal)}</div>
              ) : null}
              {live ? (
                activeRedeemDeal.code ? (
                  <V5Qr value={activeRedeemDeal.dealEn ? v5StaffUrl(activeRedeemDeal.code) : activeRedeemDeal.code} size={190} />
                ) : null
              ) : (
                <div className="qr" aria-label={L('Redemption QR code')}>
                  {renderQrCells(7)}
                </div>
              )}
              <div className="code">{activeRedeemDeal.code}</div>
              {live && activeRedeemDeal.dealEn ? (
                <div className="timer">
                  {L('Show this QR to the staff · one use only')}
                  {activeRedeemDeal.expiresAt
                    ? ` · ${Lf('Valid until {0}', new Date(activeRedeemDeal.expiresAt).toLocaleString(dateLoc(lang), { timeZone: 'Asia/Bangkok', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }))}`
                    : ''}
                </div>
              ) : (
              <div className="timer">
                {live ? (
                  <>
                    {L('Scan this pass at the counter')}
                    {activeRedeemDeal.validWindow ? ` · ${activeRedeemDeal.validWindow}` : ''} ·{' '}
                  </>
                ) : (
                  <>
                    {L("Valid for")} <b>{formatTimer(redeemSecondsLeft)}</b> ·{' '}
                  </>
                )}
                {Lf('Pay ฿{0} ({1}) at counter', String(activeRedeemDeal.now), formatTravellerCurrency(activeRedeemDeal.now, dispCur))}
              </div>
              )}
            </div>
          </div>
        )}

        {sheet === 'safety' && (
          <div className="v8-sheet" id="sh-safety">
            <div className="grab" />
            <div className="sh-head">
              <h3>{t.safety}</h3>
              <button
                type="button"
                className="xbtn"
                onClick={() => setSheet(null)}
              >
                ✕
              </button>
            </div>
            <div className="sos-grid">
              <a
                className="sos"
                href="tel:1155"
                style={{ textDecoration: 'none', color: 'inherit' }}
              >
                <div className="num">1155</div>
                <div className="lbl">{qx('touristPolice')}</div>
              </a>
              <a
                className="sos"
                href="tel:191"
                style={{ textDecoration: 'none', color: 'inherit' }}
              >
                <div className="num">191</div>
                <div className="lbl">{qx('police')}</div>
              </a>
              <a
                className="sos"
                href="tel:1669"
                style={{ textDecoration: 'none', color: 'inherit' }}
              >
                <div className="num">1669</div>
                <div className="lbl">{qx('ambulance')}</div>
              </a>
              <div
                className="sos"
                role="button"
                tabIndex={0}
                onClick={() => {
                  setSheet(null);
                  showToast(qx('embassyToast'));
                }}
                style={{ cursor: 'pointer' }}
              >
                <div className="num" style={{ color: '#FFF7EC' }}>
                  🏛
                </div>
                <div className="lbl">{qx('embassy')}</div>
              </div>
            </div>
            <div className="safe-list">
              <div
                className="srow"
                role="button"
                tabIndex={0}
                onClick={() =>
                  handleShareLink('My Bangkok café plan', 'tab=feed')
                }
              >
                <span>{qx('sharePlan')}</span>
                <span>›</span>
              </div>
              <div
                className="srow"
                role="button"
                tabIndex={0}
                onClick={() => {
                  const target = safetyFromChat ? activeThread?.personId : undefined;
                  const twinTh = safetyFromChat && !!(activeThread as V5Thread | null)?.twin && !activeThread?.id.startsWith('twin-new:') && !isParrotId(activeThread?.id);   // m282: no id in a secret chat
                  if (!target && !twinTh) {
                    showToast(qx('pickFirst'));
                    return;
                  }
                  if (live) {
                    const threadId = activeThread?.id;
                    const nm = activeThread?.name || '';
                    askReport(nm, target || null, 'safety-sheet', () => (twinTh && threadId ? handleBlockThread(threadId) : target ? handleBlockTarget(target) : undefined), threadId);
                    return;
                  }
                  try {
                    const prev = JSON.parse(localStorage.getItem('kr8_reports') || '[]');
                    prev.push({ target, at: new Date().toISOString() });
                    localStorage.setItem('kr8_reports', JSON.stringify(prev));
                  } catch {
                    // ignore
                  }
                  setSheet(null);
                  showToast(qx('reportedToast'));
                }}
              >
                <span>{qx('report')}</span>
                <span>›</span>
              </div>
              <div
                className="srow"
                role="button"
                tabIndex={0}
                onClick={() => {
                  // m282: a secret chat blocks through the thread (the app never knows who it is)
                  if (live && safetyFromChat && activeThread && (activeThread as V5Thread).twin && !(activeThread as V5Thread).twin?.revealed && !activeThread.id.startsWith('twin-new:') && !isParrotId(activeThread.id)) { const tid = activeThread.id; askBlock(activeThread.name, () => handleBlockThread(tid)); return; }
                  const who = (safetyFromChat && activeThread?.personId) || 'user';
                  if (live && who !== 'user') askBlock(activeThread?.name || '', () => handleBlockTarget(who)); else handleBlockTarget(who);
                }}
                style={{ color: '#FF5A6B' }}
              >
                <span>{qx('block')}{safetyFromChat && activeThread?.name ? ` · ${activeThread.name}` : ''}</span>
                <span>✕</span>
              </div>
            </div>
          </div>
        )}

        {sheet === 'verified' && (
          <div className="v8-sheet" id="sh-verified">
            <div className="grab" />
            <div className="sh-head">
              <h3>{L("What “✓ verified” means")}</h3>
              <button
                type="button"
                className="xbtn"
                onClick={() => setSheet(null)}
              >
                ✕
              </button>
            </div>
            <p
              style={{
                margin: '0 0 12px',
                fontSize: 13,
                color: 'rgba(255,247,236,0.82)',
                lineHeight: 1.55,
              }}
            >
              {L('A green “✓ verified” badge means this member did a live face check on their phone (look at the camera, turn left, turn right, blink) and a Kring team member compared it with their profile photo. It is not an ID check. The selfie is deleted 30 days after the review.')}
            </p>
            <p
              style={{
                margin: 0,
                fontSize: 12,
                color: 'rgba(255,247,236,0.65)',
                lineHeight: 1.5,
              }}
            >
              {L("Public places · In groups · Chats translated. Pick public cafés, BTS skywalks or lively food spots, and use the green shield in any chat for 1-tap help.")}
            </p>
          </div>
        )}

        {termsDlg && live && signedIn && v5Card && !termsAgreed && !adminView && (
          <div className="kterms-dim" id="termsDlg" role="dialog" aria-modal="true" aria-labelledby="termsDlgH">
            <div className="kterms">
              <h3 id="termsDlgH">{L('We updated our Terms')}</h3>
              <ul>
                <li>{L('Kring may feature your posts and Reels on its own Instagram, TikTok, YouTube, LINE, website and ads, with your first name and area.')}</li>
                <li>{L('Never your surname, contact details or exact location.')}</li>
                </ul>
              <p className="kterms-agree"><TermsAgreeText L={L} /></p>
              <button type="button" className="kterms-yes" id="termsAgree" disabled={promoBusy} onClick={() => void agreeTerms('update')}>{promoBusy ? L('Saving…') : L('Agree')}</button>
              <button type="button" className="kterms-no" id="termsLater" disabled={promoBusy} onClick={termsLater}>{L('Not now')}</button>
            </div>
          </div>
        )}
        {sheet === 'settings' && live && signedIn && v5Card && (
          <div className="v8-sheet kme-sheet" id="sh-settings" data-v="me-locked">
            <div className="grab" />
            <div className="sh-head">
              <h3>{t.settings}</h3>
              <button type="button" className="xbtn" aria-label={L('Close')} onClick={() => setSheet(null)}>✕</button>
            </div>
            <div className="kme-grp">
              <div className="srow" role="button" tabIndex={0} id="setEditCard" onClick={() => setSheet('v5card')}>
                <span>{L('Edit profile')}</span><em>{L('photo, name, bio')} ›</em>
              </div>
              <div className="srow" role="button" tabIndex={0} id="setLangs" onClick={() => setSheet('v5card')}>
                <span>{L('Languages I speak')}</span><em>{(v5Card.langs || []).join(' · ')} ›</em>
              </div>
              <div className="srow" role="button" tabIndex={0} id="setWho" onClick={() => setSheet('v5card')}>
                <span>{L('I live here / Visiting')}</span><em>{v5Card.who === 'local' ? L('🏠 I live here') : L('✈ Visiting Bangkok')} ›</em>
              </div>
              <div className="srow" role="button" tabIndex={0} id="setInterests" onClick={() => setSheet('interests')}>
                <span>{L('Interests')}</span><em>{(v5Card.interests || []).length ? (v5Card.interests || []).slice(0, 2).map((k) => (INTEREST[k] ? L(INTEREST[k][1]) : k)).join(' · ') + ((v5Card.interests || []).length > 2 ? ' …' : '') : L('Add interests')} ›</em>
              </div>
            </div>
            <div className="kme-grp">
              {pushConfigured() ? (
                <div className="srow" role="button" tabIndex={0} id="setNotif" data-push={pushSt} aria-busy={pushBusy} onClick={() => void togglePush()}>
                  <span>{L('Notifications')}<small className="kpa-sub" id="setNotifSub">{L(pushSubLine(pushSt))}</small></span>
                  <span className={`sw-ctrl ${pushSt === 'on' ? 'on' : ''}`} />
                </div>
              ) : (
                <div className="srow" role="button" tabIndex={0} id="setNotif" onClick={() => {
                  const next = !morningNotif;
                  setMorningNotif(next);
                  try { localStorage.setItem('kr8_morning_notif', next ? '1' : '0'); } catch { /* ignore */ }
                }}>
                  <span>{L('Notifications')}<small style={{ display: 'block', fontSize: 11.5, color: '#8E8AC0' }}>{t.morningNotif}</small></span>
                  <span className={`sw-ctrl ${morningNotif ? 'on' : ''}`} />
                </div>
              )}
              {reelRepliesOn !== null ? (
                <div className="srow" role="switch" tabIndex={0} id="setReelReplies" aria-checked={reelRepliesOn} aria-busy={reelRepliesBusy} onClick={toggleReelReplies}
                  onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleReelReplies(); } }}>
                  <span>{rrT.toggle}</span><span className={`sw-ctrl ${reelRepliesOn ? 'on' : ''}`} />
                </div>
              ) : null}
              {live && signedIn && onb2.msgfrom ? <MsgFromRow lang={lang} toast={showToast} /> : null}
              <div className="srow" role="button" tabIndex={0} id="setAppLang" onClick={() => setLangOpen((v) => !v)}>
                <span>{L('App language')}</span><em>{({ en: 'English', th: 'ไทย', zh: '中文', hi: 'हिन्दी', ja: '日本語', ko: '한국어' } as Record<string, string>)[lang]} ›</em>
              </div>
              {langOpen && (
                <div className="sub fchips lang-grid">
                  {([['en', 'English'], ['th', 'ไทย'], ['zh', '中文'], ['hi', 'हिन्दी'], ['ja', '日本語'], ['ko', '한국어']] as const).map(([code, label]) => (
                    <button type="button" key={code} data-app-lang={code} className={`fchip ${lang === code ? 'on' : ''}`} onClick={() => setLang(code)}>{label}</button>
                  ))}
                </div>
              )}
              <div className="srow" role="button" tabIndex={0} id="setCalm" onClick={() => setCalmMode((v) => !v)}>
                <span>{t.calmColours}</span><span className={`sw-ctrl ${calmMode ? 'on' : ''}`} />
              </div>
              {/* 3 Dec (founder): "Kring may feature my posts in promotion" switch removed; promotion use is in the Terms (§4), a member asks in Help to keep posts out */}
              <div className="srow" role="switch" tabIndex={0} id="setAnalytics" aria-checked={analyticsOn} onClick={toggleAnalytics}>
                <span>{lang === 'th' ? 'การวิเคราะห์และรายงานข้อผิดพลาด' : tx8('Analytics & error reports')}</span>
                <span className={`sw-ctrl ${analyticsOn ? 'on' : ''}`} />
              </div>
            </div>
            <div className="kme-grp">
              {/* 0184 (founder): followers / following lists — Everyone (default) or Only me; the counts always stay */}
              <div className="srow" role="button" tabIndex={0} id="setListsPrivacy" aria-expanded={listsOpen} onClick={() => setListsOpen((v) => !v)}>
                <span>{L('Who can see my followers & following')}</span><em>{meProfile?.lists_private ? L('Only me') : L('Everyone')} {listsOpen ? '⌄' : '›'}</em>
              </div>
              {listsOpen && (
                <div className="sub" id="setListsChoice">
                  <div className="fchips">
                    <button type="button" data-lists="everyone" className={`fchip ${meProfile?.lists_private ? '' : 'on'}`} disabled={listsBusy} onClick={() => void setListsPrivate(false)}>{L('Everyone')}</button>
                    <button type="button" data-lists="me" className={`fchip ${meProfile?.lists_private ? 'on' : ''}`} disabled={listsBusy} onClick={() => void setListsPrivate(true)}>{L('Only me')}</button>
                  </div>
                  <small className="kpa-sub">{L('The numbers stay on your profile. Only you see who is in the lists.')}</small>
                </div>
              )}
              <div className="srow" role="button" tabIndex={0} id="setPdpa" onClick={() => setSheet('pdpa')}>
                <span>{L('Privacy and your data')}</span><em>›</em>
              </div>
              <div className="srow" role="button" tabIndex={0} id="setBlocked" onClick={() => setSheet('blocked')}>
                <span>{L('Blocked people')}</span><em>›</em>
              </div>
              <div className="srow" role="button" tabIndex={0} id="setSafety" onClick={() => { setSafetyFromChat(false); setSheet('safety'); }}>
                <span>{L('Safety and emergency')}</span><em>1155 ›</em>
              </div>
            </div>
            <div className="kme-grp">
              {/* 10 Dec (Play testers): share the app with my invite link; rate it on Google Play (Android app only, opens the Play Store page) */}
              <div className="srow" role="button" tabIndex={0} id="setShareApp" onClick={() => { setSheet(null); shareKringApp(); }}>
                <span>{L('Share Kring')}<small className="kpa-sub">{L('Invite friends with your link')}</small></span><em>›</em>
              </div>
              {isTwa() ? (
                <div className="srow" role="button" tabIndex={0} id="setRate" onClick={rateNow}>
                  <span>{L('Rate Kring')}<small className="kpa-sub">{L('On Google Play')}</small></span><em>↗</em>
                </div>
              ) : null}
            </div>
            <div className="kme-grp">
              {/* 18 Nov (0097): Help opens Kring Helper (the email is a small line inside it) */}
              <div className="srow" role="button" tabIndex={0} id="setContact" onClick={() => setSheet('help')}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSheet('help'); } }}>
                <span>{L('Help and contact')}</span><em>{lang === 'th' ? HELP_UI.title[0] : tx8(HELP_UI.title[1])} ›</em>
              </div>
              <div className="srow" role="button" tabIndex={0} id="setLegal" onClick={() => setLegalOpen((v) => !v)}>
                <span>{L('Legal & privacy')}</span><em>{legalOpen ? '⌄' : '›'}</em>
              </div>
              {legalOpen && (
                <>
                  <a className="srow" id="setTerms" href="/terms.html" target="_blank" rel="noopener"><span>{L('Terms')}</span><em>↗</em></a>
                  <a className="srow" id="setPrivacy" href="/privacy.html" target="_blank" rel="noopener"><span>{L('Privacy notice')}</span><em>↗</em></a>
                  <a className="srow" id="setPartnerTerms" href="/partner-terms.html" target="_blank" rel="noopener"><span>{L('Partner terms')}</span><em>↗</em></a>
                </>
              )}
              {live && v5Card ? (
                <div className="srow" role="button" tabIndex={0} id="setForgetFace" onClick={() => {
                  if (!forgetArm) { setForgetArm(true); setTimeout(() => setForgetArm(false), 5000); return; }
                  setForgetArm(false);
                  void v5ForgetMyFace().then(() => { showToast(L('Face data deleted. Your ✓ is off until you verify again.')); void loadMe(); })
                    .catch((e) => showToast(v5Msg(e)));
                }}>
                  <span>{L('Delete my face data')}{forgetArm ? <small className="kpa-sub">{L('Tap again to confirm')}</small> : null}</span>
                </div>
              ) : null}
              <div className="srow bad" role="button" tabIndex={0} id="setSignOut" onClick={() => {
                void pushDisable().catch(() => undefined).finally(() => v5SignOut());   // this phone stops dinging for the member signing out
                setSignedIn(false);
                try { localStorage.removeItem('kr8_signed_in'); } catch { /* ignore */ }
                setSheet(null);
                showToast(L('Signed out'));
              }}>
                <span>{t.signOut}</span>
              </div>
              <div className="srow bad" role="button" tabIndex={0} id="setDelete" onClick={() => { setSheet('pdpa'); setConfirmDelete(true); }}>
                <span>{L('Delete account')}</span>
              </div>
            </div>
          </div>
        )}
        {sheet === 'settings' && !(live && signedIn && v5Card) && (
          <div className="v8-sheet" id="sh-settings">
            <div className="grab" />
            <div className="sh-head">
              <h3>{t.settings}</h3>
              <button
                type="button"
                className="xbtn"
                onClick={() => setSheet(null)}
              >
                ✕
              </button>
            </div>
            <div className="safe-list">
              <div className="srow" style={{ flexDirection: 'column', alignItems: 'flex-start', gap: 8 }}>
                <span style={{ fontWeight: 700 }}>{t.language}</span>
                <div className="fchips lang-grid">
                  {(
                    [
                      ['en', 'English'],
                      ['th', 'ไทย'],
                      ['zh', '中文'],
                      ['hi', 'हिन्दी'],
                      ['ja', '日本語'],
                      ['ko', '한국어'],
                    ] as const
                  ).map(([code, label]) => (
                    <button
                      type="button"
                      key={code}
                      className={`fchip ${lang === code ? 'on' : ''}`}
                      onClick={() => setLang(code)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div
                className="srow"
                role="button"
                tabIndex={0}
                onClick={() => {
                  const next = !morningNotif;
                  setMorningNotif(next);
                  try {
                    localStorage.setItem('kr8_morning_notif', next ? '1' : '0');
                  } catch {
                    // ignore
                  }
                }}
              >
                <span>{t.morningNotif}</span>
                <span className={`sw-ctrl ${morningNotif ? 'on' : ''}`} />
              </div>

              <div
                className="srow"
                role="button"
                tabIndex={0}
                onClick={() => setCalmMode((v) => !v)}
              >
                <span>{t.calmColours}</span>
                <span className={`sw-ctrl ${calmMode ? 'on' : ''}`} />
              </div>

              <div
                className="srow"
                role="button"
                tabIndex={0}
                onClick={() => { setSafetyFromChat(false); setSheet('safety'); }}
              >
                <span>{t.safety}</span>
                <span>›</span>
              </div>

              <div
                className="srow"
                role="button"
                tabIndex={0}
                onClick={() => setSheet('pdpa')}
              >
                <span>{t.privacyPdpa}</span>
                <span>›</span>
              </div>

              {live && signedIn && v5Card && (
                <div className="srow" role="button" tabIndex={0} id="setEditCard" onClick={() => setSheet('v5card')}>
                  <span>{L('Edit my card')}</span>
                  <span>›</span>
                </div>
              )}
              {live && signedIn && (
                <div className="srow" role="button" tabIndex={0} id="setBlocked" onClick={() => setSheet('blocked')}>
                  <span>{L('Blocked people')}</span>
                  <span>›</span>
                </div>
              )}
              {/* polish #14: Terms / Privacy / Partner terms in one "Legal & privacy" row */}
              <div className="srow" role="button" tabIndex={0} id="setLegal" onClick={() => setLegalOpen((v) => !v)}>
                <span>{L('Legal & privacy')}</span>
                <span>{legalOpen ? '⌄' : '›'}</span>
              </div>
              {legalOpen && (
                <>
                  <a className="srow sub-row" id="setTerms" href="/terms.html" target="_blank" rel="noopener" style={{ color: 'inherit', textDecoration: 'none' }}><span>{L('Terms')}</span><span>↗</span></a>
                  <a className="srow sub-row" id="setPrivacy" href="/privacy.html" target="_blank" rel="noopener" style={{ color: 'inherit', textDecoration: 'none' }}><span>{L('Privacy notice')}</span><span>↗</span></a>
                  <a className="srow sub-row" id="setPartnerTerms" href="/partner-terms.html" target="_blank" rel="noopener" style={{ color: 'inherit', textDecoration: 'none' }}><span>{L('Partner terms')}</span><span>↗</span></a>
                </>
              )}
              <div className="srow" role="button" tabIndex={0} id="setShareApp" onClick={() => { setSheet(null); shareKringApp(); }}>
                <span>{L('Share Kring')}</span>
                <span>›</span>
              </div>
              {isTwa() ? (
                <div className="srow" role="button" tabIndex={0} id="setRate" onClick={rateNow}>
                  <span>{L('Rate Kring')}</span>
                  <span>↗</span>
                </div>
              ) : null}
              <div className="srow" role="switch" tabIndex={0} id="setAnalytics" aria-checked={analyticsOn} onClick={toggleAnalytics}>
                <span>{lang === 'th' ? 'การวิเคราะห์และรายงานข้อผิดพลาด' : tx8('Analytics & error reports')}</span>
                <span className={`sw-ctrl ${analyticsOn ? 'on' : ''}`} />
              </div>
              <div className="srow" role="button" tabIndex={0} id="setContact" onClick={() => setSheet('help')}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSheet('help'); } }}>
                <span>{L('Help and contact')}</span>
                <span>›</span>
              </div>

{signedIn && (
              <div
                className="srow"
                role="button"
                tabIndex={0}
                onClick={() => {
                  if (live) void v5SignOut();
                  setSignedIn(false);
                  try {
                    localStorage.removeItem('kr8_signed_in');
                  } catch {
                    // ignore
                  }
                  setSheet(null);
                  showToast(L("Signed out"));
                }}
                style={{ color: '#FF5A6B' }}
              >
                <span>{t.signOut}</span>
                <span>›</span>
              </div>
              )}
            </div>
          </div>
        )}

        {sheet === 'pdpa' && (
          <div className="v8-sheet" id="sh-pdpa">
            <div className="grab" />
            <div className="sh-head">
              <h3>{t.privacyPdpa}</h3>
              <button
                type="button"
                className="xbtn"
                onClick={() => setSheet('settings')}
              >
                ✕
              </button>
            </div>
            <p
              style={{
                margin: '0 0 12px',
                fontSize: 12,
                color: 'rgba(255,247,236,0.75)',
                lineHeight: 1.5,
              }}
            >
              {qx('pdpaIntro')}
            </p>
            <div className="safe-list">
              <div
                className="srow"
                role="button"
                tabIndex={0}
                onClick={handleDownloadPdpaJson}
              >
                <span>{qx('download')}</span>
                <span>⬇</span>
              </div>
              <div
                className="srow"
                role="button"
                tabIndex={0}
                onClick={() => setConfirmDelete(true)}
                style={{ color: '#FF5A6B' }}
              >
                <span>{qx('deleteRow')}</span>
                <span>✕</span>
              </div>
            </div>
            {confirmDelete && (
              <div className="del-confirm" role="alertdialog" aria-label={qx('deleteRow')}>
                <div style={{ fontWeight: 800, marginBottom: 4 }}>{qx('deleteQ')}</div>
                <div>{live ? L('This permanently deletes your Kring account, card, posts, chats and claimed treats from our servers. It can’t be undone.') : qx('deleteBody')}</div>
                <div className="row">
                  <button type="button" className="no" onClick={() => setConfirmDelete(false)}>
                    {qx('cancel')}
                  </button>
                  <button type="button" className="yes" onClick={handleDeleteAccount}>
                    {qx('deleteYes')}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {sheet === 'mycode' && (
          <div className="v8-sheet" id="sh-mycode">
            <div className="grab" />
            <div className="sh-head">
              <h3>{live ? L('Share card') : tx8("{0} · Connect in person", t.myCode)}</h3>
              <button
                type="button"
                className="xbtn"
                aria-label={L('Close')}
                onClick={() => { const back = qrBackRef.current; qrBackRef.current = null; setSheet(back); }}
              >
                ✕
              </button>
            </div>
            {live && v5Uid ? (
              /* 17 Nov: a clean member pass: name + member no. + white QR, then Save image / Share */
              <V5ShareCard L={L}
                p={{ name: meProfile?.first_name || user.name, no: kxMe?.member_no ?? (v5Card as { member_no?: number | null } | null)?.member_no ?? null,   /* same number as the card on Me */ photo: meProfile?.photo || null, who: meProfile?.who === 'local' ? 'local' : 'traveller', link: withRef(v5ProfileLink(v5Uid), getMyRef()) }}
                onShare={() => { if (meProfile) void shareProfile(meProfile); }}
                onSaved={(ok) => showToast(ok ? L('Card saved') : L('Could not save the image. Take a screenshot instead.'))} />
            ) : (
              <div className="ticket-box">
                <div style={{ fontSize: 15, fontWeight: 800, color: '#0B0A12' }}>
                  {user.name} · {user.langs}
                </div>
                <div className="qr" aria-label={L('Personal Kring QR code')}>
                  {renderQrCells(5)}
                </div>
                <div className="timer">
                  {L("Scan at a café to connect &amp; log your Bangkok passport stamp")}
                </div>
              </div>
            )}
          </div>
        )}

        {sheet === 'comments' && commentsPost && (
          <CommentsSheet L={L} Lf={Lf} postId={commentsPost} readOnly={adminView || mirrorActive()} onClose={() => setSheet(null)} toast={showToast}
            onCount={(id, n, off) => setCommentInfo((prev) => ({ ...prev, [id]: { n, off } }))}
            onVerify={() => { setSheet(null); setFaceIntro('chat'); }}
            onSignIn={() => { gateWhy('comment'); requireSignInForAction(() => openComments(commentsPost)); }}
            onCard={() => setSheet('v5card')}
            onPerson={(id) => void openProfile(id)} />
        )}
        {sheet === 'reelmore' && activeReel && (
          <div className="v8-sheet" id="sh-reelmore">
            <div className="grab" />
            <div className="sh-head">
              <h3>{reportStep ? L('Report this Reel') : L('More')}</h3>
              <button type="button" className="xbtn" aria-label={L('Close')} onClick={() => setSheet(null)}>✕</button>
            </div>
            {!reportStep ? (
              /* polish extra: "…" opens a short menu first; the report reasons are a second step */
              <div className="reel-share-list" id="reelMoreMenu">
                <button type="button" className="reel-share" id="reelMoreShare" onPointerDown={() => prefetchReelLink(activeReel.id)} onClick={() => void shareReel(activeReel)}><span className="ic">↗</span>{L('Share')}</button>
                <button type="button" className="reel-share" id="reelMoreSave" onClick={() => { handleToggleSave(activeReel.id); setSheet(null); }}><span className="ic">🔖</span>{activeReel.id && savedIds[activeReel.id] ? t.saved : t.save}</button>
                <button type="button" className="reel-share" id="reelNotInterested" onClick={() => handleNotInterested(activeReel)}><span className="ic">🙈</span>{L('Not interested')}</button>
                <button type="button" className="reel-share danger" id="reelMoreReport" onClick={() => setReportStep(true)}><span className="ic">⚑</span>{L('Report')}</button>
                {(activeReel as V5FeedItem).mine && activeReel.id ? (
                  <button type="button" className="reel-share danger" id="reelMoreDelete" onClick={() => { setSheet(null); openDelPost({ id: activeReel.id as string, kind: 'reel', step: 'confirm' }); }}><span className="ic">🗑</span>{delTx(lang).del}</button>
                ) : null}
              </div>
            ) : (
              <>
                <p className="reel-report-q">{L('Why are you reporting it?')}</p>
                <div className="reel-share-list">
                  {([
                    ['spam', 'Spam or scam'],
                    ['unsafe', 'Unsafe, adult or harassment'],
                    ['stolen', 'Stolen clip or pretending to be someone'],
                    ['wrong_place', 'Wrong place or the place is closed'],
                    ['block', 'Block this Local'],
                  ] as [V5ReportReason, string][]).map(([reason, label]) => (
                    <button type="button" key={reason} className={`reel-share${reason === 'block' ? ' danger' : ''}`} data-reason={reason}
                      onClick={() => (reason === 'block' ? askBlock((activeReel as { name?: string }).name || '', () => handleReportReel(activeReel, reason)) : handleReportReel(activeReel, reason))}>
                      {L(label)}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        )}
        {live && (!sheet || installAsking) && <A2HSBanner L={L} blocked={ctaQuiet || ['preparing', 'uploading', 'saving'].includes(reelStage) || pushOptOpen} onClose={installAskDone} />}
        {live && <EscapeScreen L={L} lang={lang} liff={isLiffOpen(typeof location === 'undefined' ? '' : location.search, typeof navigator === 'undefined' ? '' : navigator.userAgent)} signedIn={signedIn} authReady={v5AuthReady} />}
        {import.meta.env.VITE_RV_DEMO !== '1' && live && signedIn && !!v5Card && !isGenderV(v5Card.gender) && !pplAsk && !sheet && !goPlayer && !installAsking && !pushOptOpen && !buildOpen && !photoOpen
          && !(onb2.signup && (firstRun || fhOpen || genderSkipped() || genderLater || onbSignupTab())) && !['preparing', 'uploading', 'saving'].includes(reelStage)
          && takeOpenSlot('genderAsk') && (   /* 15 Dec: one tip or sheet per app open */
          <GenderAskSheet L={L} toast={showToast} v2={onb2.signup ? { lang, women: onb2.msgfrom, onSkip: () => setGenderLater(true) } : undefined}
            onSaved={(g, sh) => setV5Card((c) => (c ? { ...c, gender: g, show_gender: sh } : c))} />
        )}
        {live && signedIn && !!v5Card && photoIntro && !ctaQuiet && !firstRun && !!(meProfile?.verified || v5Card?.verified) && isGenderV(v5Card.gender) && tab === 'feed' && !sheet && !goPlayer
          && !installAsking && !pushOptOpen && !buildOpen && !photoOpen && !ivMode && !['preparing', 'uploading', 'saving'].includes(reelStage)
          && takeOpenSlot('photoIntro') && (   /* 15 Dec: one tip or sheet per app open; when another one showed, this waits (not marked seen) */
          <PhotoIntroSheet lang={lang} onClose={() => setPhotoIntro(false)} onGo={() => { setPhotoIntro(false); openPhotoSheet(); }} />
        )}
        {rv7 && live && signedIn && !!v5Card ? <AlertsSheetHost lang={lang} uid={v5Uid || null} toast={showToast} /> : null}
        {live && signedIn && !!v5Card && (
          <WinShare lang={lang} blocked={!!sheet || !!goPlayer || installAsking || pushOptOpen || buildOpen || photoOpen || shareWin || !!kxCeleb}
            onSend={(txt, k) => { funnel(v5LogClient, 'share_tap', 'win_' + k); const u = lineOut(lineInviteUrl(shareWinUrl(), shareLang)); openOut(lineShareUrl(txt, u)); }} />
        )}
        {/* 10 Dec (Play testers): Rate Kring strip after a happy moment, Android app only (RateStrip.tsx) */}
        {((live && signedIn && !!v5Card) || isDemo) && (
          <RateStrip lang={lang} blocked={!!sheet || !!goPlayer || installAsking || pushOptOpen || buildOpen || photoOpen || shareWin || !!kxCeleb || connInvite} />
        )}
        {live && signedIn && !!v5Card && (
          <PushOptInHost lang={lang} toast={showToast} onOpenChange={setPushOptOpen}
            blocked={ctaQuiet || !!sheet || !!goPlayer || installAsking || buildOpen || photoOpen || !isGenderV(v5Card.gender) || (photoIntro && !!(meProfile?.verified || v5Card?.verified) && tab === 'feed') || ['preparing', 'uploading', 'saving'].includes(reelStage)} />
        )}
        {live && signedIn && !!v5Card && isGenderV(v5Card.gender) && !sheet && !goPlayer && !installAsking && !pushOptOpen && (
          <PushAskCard L={L} lang={lang} toast={showToast} onInstallHelp={openInstallSheet} blocked={ctaQuiet || ['preparing', 'uploading', 'saving'].includes(reelStage)} />
        )}
        {updateReady && (signedIn || !!v5Uid) ? <button type="button" className="kr-upd" id="appUpdate" onClick={() => location.reload()}>{rv7Tx(lang)('updPill')}</button> : null}
        <SafeHost lang={lang} />
        {sheet === 'standhow' && standHowDeal && (
          <StandHowSheet L={L} venue={dealVenue(standHowDeal)} area={standHowDeal.area} treat={dealMain(standHowDeal)} mapsUrl={standHowDeal.mapsUrl}
            busy={hereBusy} onHere={() => openHerePass(standHowDeal)} onClose={() => setSheet(null)} />
        )}
        {sheet === 'ticket' && live && standOpen && (
          <V5TicketSheet L={L} lang={lang} slug={standOpen.slug} src={standOpen.src} lat={standOpen.lat} lng={standOpen.lng} signedIn={signedIn && !!v5Card} authReady={v5AuthReady} signInLabel={cardDue ? g.finishBtn : undefined}
            onSignIn={() => { pendingActionRef.current = () => { setSheet('ticket'); }; setSignInNotice(''); setSheet(v5Uid && !v5Card ? 'v5card' : 'signin'); }}
            onClose={closeTicket}
            onSettled={() => { standRef.current = null; try { sessionStorage.removeItem('kr8_stand'); } catch { /* ignore */ } }}
            onDeals={() => { closeTicket(); setTab('deals'); }} />
        )}
        {sheet === 'verify' && live && v5Card && (
          <V5VerifySheet L={L} photo={v5Card.photo_wait || v5Card.photo} errText={(e) => v5Msg(e)} mode={verifyMode === 'claim' ? 'me' : verifyMode}
            invited={verifyMode === 'signup' && invitedByMember(v5StoredRef(), getMyRef())}
            onClose={() => closeVerifyRef.current()}
            onSent={() => setVerifyPending(true)}
            onVerified={() => { setVerifyPending(false); setFaceOkNow(true); markFacePassed(v5Uid); setMeProfile((p) => (p ? { ...p, verified: true } : p)); void flushHello(); if (v5Card.photo_wait) void refreshCard(); }}
            onFeed={() => { setSheet(null); setVerifyMode('me'); void loadMe(); if (afterVerifyRef.current) { afterVerifyRef.current = false; markReelNudgeSeen(v5LastUid.current || v5Uid); } setTab('feed'); }}
            selfieOffer={selfieOffer}
            onAddPhoto={() => { photoAskedRef.current = true; void refreshCard().finally(() => setSheet('v5card')); }} />
        )}
        {sheet === 'follow' && followFor && (
          <FollowSheet L={L} Lf={Lf} who={followFor.name} counts={followFor.counts} initial={followFor.initial}
            load={(k) => v5FollowList(followFor.user, k)}
            onToggle={(r: V5FollowRow) => toggleFollow(r.user_id, r.i_follow)}
            onPerson={(id) => void openProfile(id)}
            onClose={() => { setSheet(null); void loadMe(); }} />
        )}
        {sheet === 'activity' && (
          <ActivitySheet L={L} Lf={Lf} lang={lang} rows={activityRows} posters={mePosters} onClose={() => setSheet(null)} seenAt={activitySeenAt}
            onMarkRead={() => { setActivityUnread(false); try { seenMark(activityRows?.[0]?.at || new Date().toISOString()); } catch { /* ignore */ } }}
            onFollowBack={async (id) => { await toggleFollow(id, false); void loadMe(); }}
            onPerson={(id) => void openProfile(id)} onReel={openReelFromProfile} onComments={openComments}
            topRow={(agoFn) => <><DuoActivityRows lang={lang} onPerson={(id) => void openProfile(id)} /><ConnActivityRow lang={lang} d={connMe} onPerson={(id) => void openProfile(id)} ago={agoFn} /></>}
            onAsk={(q) => { setSheet(null); setTab('feed'); setAskOpenThread(q); pickFeedMode('ask'); }} />
        )}
        {sheet === 'v5card' && cardInterests && (
          <InterestsSheet L={L} Lf={Lf} value={v5Card?.interests || []} all={V5_INTERESTS} onClose={() => setCardInterests(false)}
            onSave={async (v) => {
              try {
                const saved = await v5SetInterests(v);
                setV5Card((c) => (c ? { ...c, interests: saved } : c));
                showToast(L('Saved'));
                setCardInterests(false);
              } catch (e) {
                showToast(v5Msg(e));
              }
            }} />
        )}
        {sheet === 'interests' && (
          <InterestsSheet L={L} Lf={Lf} value={v5Card?.interests || []} all={V5_INTERESTS} onClose={() => setSheet('settings')}
            onSave={async (v) => {
              try {
                const saved = await v5SetInterests(v);
                setV5Card((c) => (c ? { ...c, interests: saved } : c));
                showToast(L('Saved'));
                setSheet('settings');
              } catch (e) {
                showToast(v5Msg(e));
              }
            }} />
        )}
        {sheet === 'profile' && otherProfile && (
          <GoProfilePage L={L} Lf={Lf} lang={lang} p={otherProfile} reels={goOtherReels} busy={followBusy} gender={goOtherGender}
            slot={r10On && !otherProfile.mine ? (
              <>
                <ProfileQCard lang={lang} user={otherProfile.user_id} name={otherProfile.first_name}
                  onAnswer={() => openSayHi(otherProfile.first_name, otherProfile.photo || initialAvatar(otherProfile.first_name), Lf('Speaks {0}', (otherProfile.langs || []).join(' · ')), otherProfile.user_id)} />
                <ProfileBestie lang={lang} user={otherProfile.user_id} mine={false} mutual={!!(otherProfile.i_follow && otherProfile.follows_me)} />
              </>
            ) : null}
            onBack={() => setSheet(null)}
            onList={(k) => openFollowList(otherProfile, k)}
            adminSees={adminViewActive()}
            onFollow={() => void handleProfileFollow()}
            onHi={() => openSayHi(otherProfile.first_name, otherProfile.photo || initialAvatar(otherProfile.first_name), Lf('Speaks {0}', (otherProfile.langs || []).join(' · ')), otherProfile.user_id)}
            onReport={() => requireSignInForAction(() => { const u = otherProfile.user_id; askReport(otherProfile.first_name, u, 'profile-sheet', () => blockProfile(u)); })}
            onBlock={() => requireSignInForAction(() => { const u = otherProfile.user_id; askBlock(otherProfile.first_name, () => blockProfile(u)); })}
            onShare={() => void shareProfile(otherProfile)}
            onQr={live && v5Uid && otherProfile.mine ? () => { if (!meProfile) setMeProfile(otherProfile); qrBackRef.current = 'profile'; setSheet('mycode'); } : undefined}
            onMath={() => setKxMathFor(otherProfile.user_id)}
            onRanking={() => setSheet('ranking')} top={kxWeek?.prizes?.[0] || kxRewards?.ladder?.[0] || 0}
            onOpen={(i) => goOpenPlayer((goOtherReels?.reels || []).map((r) => gridToGo(r, { id: otherProfile.user_id, name: otherProfile.first_name, photo: otherProfile.photo, handle: kxOther?.ig_handle || otherProfile.ig_handle }, false)), i)}
            kx={kxOther} />
        )}
        {sheet === 'post' && live && placeSearchOpen && (
          <PlaceSearchPage L={L} Lf={Lf} lang={lang} picked={postPlaces} toast={showToast} onBack={() => setPlaceSearchOpen(false)}
            onDone={(list) => { setPostPlaces(list); if (list[0] && !postArea) setPostArea(list[0].kr_area || 'Bangkok'); setPlaceSearchOpen(false); }} />
        )}
        {sheet === 'rewards' && live && (
          <RewardsPage L={L} Lf={Lf} lang={lang} data={kxRewards} fallbackWeek={kxMe?.week ?? 0} myId={v5Card ? v5Uid || null : null}
            onBack={() => setSheet(null)} onClaim={(p) => { setKxPrizeSel(p); setSheet('claim'); }}
            onCode={(id) => { setKxClaimFocus({ id, fresh: false }); setSheet('claimed'); }}
            onHistory={() => { setKxClaimFocus({ id: null, fresh: false }); setSheet('claimed'); }}
            onRanking={() => setSheet('ranking')} onMath={() => setKxMathFor(v5Uid || null)} />
        )}
        {sheet === 'claim' && live && (
          <ClaimPage L={L} Lf={Lf} lang={lang} data={kxRewards} prize={kxPrizeSel} toast={showToast} onBack={() => setSheet('rewards')}
            verified={!!(meProfile?.verified || v5Card?.verified || faceOkNow)}
            skipFace={skipClaimFace({ verified: !!(meProfile?.verified || v5Card?.verified || faceOkNow), passedHere: faceOkNow || facePassedHere(v5Uid), approved: !!(meProfile?.verified || v5Card?.verified) })}
            verifyPending={verifyPending} onVerify={() => setClaimVerify(true)}
            onDone={(r: KxClaimResult) => {
              a2hsMoment('claim');   // J: install nudge after a claim (shows once the claim screen is closed)
              void kxLoadRewards();
              setKxReady(false);
              setKxClaimFocus({ id: r.claim_id, fresh: r.status === 'assigned' });
              setKxFly(true);
              if (r.status === 'assigned') triggerRingBurst();
              else showToast(L('Your prize is saved 🎉 Coupons arrive at weekly rewards time'));   // 4 Dec (founder 21:26)
              setSheet('claimed');
            }} />
        )}
        {/* 0111: the face check is the claim's required step; it opens on top and the claim goes on once it passes */}
        {sheet === 'claim' && claimVerify && live && v5Card && (
          <V5VerifySheet L={L} photo={v5Card.photo_wait || v5Card.photo} errText={(e) => v5Msg(e)} mode="claim"
            onClose={() => { setClaimVerify(false); void loadMe(); }}
            onSent={() => setVerifyPending(true)}
            onVerified={() => { setVerifyPending(false); setFaceOkNow(true); markFacePassed(v5Uid); setMeProfile((p) => (p ? { ...p, verified: true } : p)); void flushHello(); if (v5Card.photo_wait) void refreshCard(); }}
            selfieOffer={selfieOffer}
            onAddPhoto={() => { photoAskedRef.current = true; void refreshCard().finally(() => { setClaimVerify(false); setSheet('v5card'); }); }} />
        )}
        {sheet === 'claimed' && live && (
          <ClaimedPage key={kxClaimFocus.id || 'h'} L={L} Lf={Lf} lang={lang} data={kxRewards} focus={kxClaimFocus.id} fresh={kxClaimFocus.fresh} toast={showToast}
            onClose={() => setSheet('rewards')} onChanged={() => void kxLoadRewards()}
            needsVerify={!!meProfile && !(meProfile.verified || v5Card?.verified || faceOkNow) && !v5Ghost && !verifyPending} onVerify={() => faceAt('prize')} />
        )}
        {goPlayer && live && (
          <GoReelPlayer L={L} Lf={Lf} lang={lang} reels={goPlayer.reels} start={goPlayer.start} title={goPlayer.title} viewProfile={goPlayer.viewProfile}
            onClose={() => setGoPlayer(null)}
            onPostNew={() => { setGoPlayer(null); kxPostAt(); }}
            onProfile={(id) => { setGoPlayer(null); void openProfile(id); }}
            onPlace={(id) => kxOpenPlace(id, null, true)}
            onMath={(id) => setKxMathFor(id)}
            onHi={live && signedIn && !adminView ? (r, poster) => openReelReply({ postId: r.id, name: r.author?.name || 'Member', photo: r.author?.photo || null, poster: poster || null,
              caption: rrCaption(r.body), place: r.place ? goPlaceName(lang, L, r.place.name_en, r.place.name_th) : null }, r.author?.id || undefined) : undefined}
            onComments={live ? openComments : undefined} comments={commentInfo}
            onLike={goLike} onSave={goSave} onShareDown={prefetchReelLink} onShare={(id) => { const g = goPlayer.reels.find((x) => x.id === id); void kxShareReelId(id, !g?.author || g.author.id === v5Uid ? 'my_reel' : 'reel', g?.author?.name || ''); }}
            onStats={live && v5Uid ? async (id) => {
              // 17 Nov "My Reel stats": likes/saves = the same counters as the feed heart; opens + Rings from this week's ranking math (same numbers as "See the math", T301-003)
              const r = goPlayer.reels.find((x) => x.id === id);
              const b = await kxBreakdown(v5Uid).catch(() => null);
              const m = b?.reels.find((x) => x.post_id === id) || null;
              const f = feedItems.find((x) => x.id === id) as { views?: number } | undefined;
              const unv = await kxReelUnvLikes(id);   // 0182: friend-verify line
              return { views: typeof f?.views === 'number' ? f.views : null, likes: r?.likes || 0, saves: r?.saves || 0, opens: m ? m.opens : null, rings: m ? m.score : r?.rings ?? null, travellers: m ? m.l_trav + m.s_trav : 0, unv };
            } : undefined}
            onActive={(r, el) => {
              if (!r.mine || r.status !== 'approved') return;
              setTimeout(() => coachTry((r.rings || 0) > 0 ? ['score', 'share'] : ['share'], (k) => (k === 'score'
                ? { el: el.querySelector('[data-go="score"]'), text: L('Tap to see where your Rings came from') }
                : { el: el.querySelector('[data-go="share"] .go-rbi'), text: L('Share to IG, TikTok or Facebook.') })), 700);
            }} />
        )}
        {/* 4 Dec (audit): a coach tip never sits on top of an open sheet (Comments, Share…) or the full-screen player */}
        {coachSpot && live && !sheet && !goPlayer && <GoCoach L={L} spot={coachSpot} onDone={() => { coachMark(coachRef.current, coachSpot.key as CoachKey, !!v5Uid && !!v5Card); setCoachSpot(null); }} />}
        {meTasks && live && v5Card && !sheet && (
          <TasksFromMe lang={lang} onClose={() => setMeTasks(false)}
            onAsk={(q) => { setMeTasks(false); setTab('feed'); setAskOpenThread(q); pickFeedMode('ask'); }}
            onVerify={() => { setMeTasks(false); if (OPEN_JOIN && unvRef.current) { setFaceIntro('task'); return; } setVerifyMode('me'); setSheet('verify'); }} />
        )}
        {shareWin && live && v5Uid && (
          <ShareWinSheet lang={shareLang} hasReel={!!shareWinReel} openJoin={OPEN_JOIN ? openInviteLine(shareLang) : ''}
            {...(() => { const end = (kxWeek?.ends_at ? Date.parse(kxWeek.ends_at) : 0) || weekEnd(Date.now());
              return shareWinHead(shareLang, kxWeek ? kxWeekHook(kxWeek, 0) : null, kxWeek?.me?.rings ?? 0, closesWhen(end, shareLang)); })()}
            onPost={() => { setShareWin(false); requireSignInForAction(() => kxPostAt()); }}
            onClose={() => setShareWin(false)}
            onShare={() => { void shareNow(shareWinUrl(), shareWinText(shareLang)); }}
            onLine={() => { const u = lineOut(lineInviteUrl(shareWinUrl(), shareLang)); openOut(lineShareUrl(shareWinText(shareLang), u)); }}
            onFacebook={() => openOut(facebookShareUrl(shareWinUrl()))}
            onCopy={() => { void copyText(shareWinUrl()).then((ok) => showToast(ok ? L('Link copied') : shareWinUrl())).catch(() => showToast(shareWinUrl())); }}
            onReel={() => { if (shareWinReel) void kxShareReelId(shareWinReel); }}
            onReelDown={() => prefetchReelLink(shareWinReel)} />
        )}
        {connInvite && live && v5Uid && (
          <ConnInviteSheet lang={lang} d={connMe} onClose={() => setConnInvite(false)}
            onShare={() => { void shareNow(shareWinUrl(), shareText(shareLang, 'invite')); }}
            onLine={() => { const u = lineOut(lineInviteUrl(shareWinUrl(), shareLang)); openOut(lineShareUrl(shareText(shareLang, 'invite'), u)); }}
            onFacebook={() => openOut(facebookShareUrl(shareWinUrl()))}
            onCopy={() => { void copyText(shareWinUrl()).then((ok) => showToast(ok ? L('Link copied') : shareWinUrl())).catch(() => showToast(shareWinUrl())); }}
            onReel={() => { if (shareWinReel) void kxShareReelId(shareWinReel); else { setConnInvite(false); requireSignInForAction(() => kxPostAt()); } }}
            onStory={() => { void shareNow(shareWinUrl(), shareText(shareLang, 'invite')); }} />
        )}
        {lastWeekOpen && live && <LastWeekSheet lang={lang} onClose={() => setLastWeekOpen(false)} />}
        {connHowOpen && live && <ConnHowSheet lang={lang} d={connMe} onClose={() => setConnHowOpen(false)} onWeekly={() => { setConnHowOpen(false); if (r10On) openHtw('board'); }} />}
        {rrOpen ? (
          <ReelReplySheet lang={lang} target={rrOpen.t} info={rrOpen.info} onClose={() => setRrOpen(null)} onSend={sendReelReply}
            onProfileHi={rrOpen.authorId ? () => { const id = rrOpen.authorId as string; setRrOpen(null); setGoPlayer(null); void openProfile(id); } : undefined} />
        ) : null}
        {sheet === 'ranking' && live && (
          <RankingPage L={L} Lf={Lf} lang={lang} myArea={v5Card?.area || null} myPhoto={v5Card?.photo || null} myName={v5Card?.first_name || ''} myId={v5Card ? v5Uid || null : null}
            onBack={() => setSheet(null)} onPerson={(id) => void goOpenBest(id)} onPost={() => requireSignInForAction(() => kxPostAt())}
            onShare={(reel) => void kxShareReelId(reel)} onShareDown={prefetchReelLink} onShareWin={openShareWin}
            onShareKind={(k, rank) => {
              const tx7 = rv7Tx(shareLang); const base7 = `${location.origin}${import.meta.env.BASE_URL || '/app/'}`;
              if (k === 'luck') void shareNow(withRef(`${base7}?feed=soi`, getMyRef()), tx7('shLuckT'));
              else if (k === 'answer') void shareNow(withRef(`${base7}?feed=ask`, getMyRef()), tx7('shAnswerT'));
              else if (k === 'rank') void shareNow(withRef(kxInviteLink(null), getMyRef()), tx7('shRankT', rank ?? ''));
              else if (v5Uid) void kxMemberReels(v5Uid).then((m) => { const id = (m?.reels || []).find((r) => r.status === 'approved')?.id; if (id) void kxShareReelId(id); else showToast(tx7('shNone')); }).catch(() => showToast(tx7('shNone')));
            }}
            onInviteFriend={() => window.dispatchEvent(new Event('kr8:conninvite'))}
            onHtw={r10On ? () => openHtw('board') : undefined} prizesSlot={null /* 30 Nov (sheet 02): no 🎁 next to Last week's winners */}
            needsVerify={!!meProfile && !(meProfile.verified || v5Card?.verified || faceOkNow) && !v5Ghost && !verifyPending} onVerify={() => faceAt('board')} ghost={v5Ghost} />
        )}
        {kxCeleb && live && (
          <Celebrate lang={lang} mode={kxCeleb.mode} week={kxCeleb.week} rank={kxResult?.rank ?? null} rings={kxResult?.rings ?? null}
            name={v5Card?.first_name || ''} photo={v5Card?.photo || null} top3={kxCeleb.top3} inviteCode={getMyRef() || undefined} shareLink={withRef(kxInviteLink(null), getMyRef())}
            onClose={() => { const w = kxCeleb.mode === 'winner'; setKxCeleb(null); if (w && kxResult) setSheet('result'); }}
            makeStory={() => cardBlob({ lang, moment: 'proof', look: 'B3', rank: kxResult?.rank ?? 1, daysLeft: 0, won: kxResult?.prize?.amount ?? 0,
              paidN: weeklyLadder(kxRewards?.rules ? ringsRules(kxRewards.rules) : undefined).length || 8, pool: weeklyTotal(kxRewards?.rules ? ringsRules(kxRewards.rules) : undefined), code: displayCode(null, getMyRef() || ''), hero: v5Card?.photo || null })}
            onShare={() => { setKxCeleb(null); openShareWin(); }}
            onPrize={() => {
              setKxCeleb(null);
              if (!kxResult?.prize) return;
              if (kxResult.prize.status !== 'won') { setSheet('result'); return; }
              setKxPrizeSel({ id: kxResult.prize.id, kind: 'weekly', week: kxResult.week, rank: kxResult.rank, founding_no: null, amount: kxResult.prize.amount, rings: kxResult.rings, status: 'won', claim_id: null, created_at: '' });
              void kxLoadRewards();
              setSheet('claim');
            }} />
        )}
        {kxFly && <RingFly lang={lang} onEnd={() => setKxFly(false)} />}
        {sheet === 'result' && live && kxResult && (
          <ResultPage L={L} Lf={Lf} lang={lang} r={kxResult} photo={v5Card?.photo || null} name={v5Card?.first_name || ''} level={kxMe?.level ?? 1} no={kxMe?.member_no ?? (v5Card as { member_no?: number } | null)?.member_no ?? null}
            onClose={() => setSheet(null)} onPost={() => kxPostAt()} onShare={(reel) => void kxShareReelId(reel)}
            onClaim={(id) => {
              const amount = kxResult.prize?.amount ?? 0;
              setKxPrizeSel({ id, kind: 'weekly', week: kxResult.week, rank: kxResult.rank, founding_no: null, amount, rings: kxResult.rings, status: 'won', claim_id: null, created_at: '' });
              void kxLoadRewards();
              setSheet('claim');
            }} />
        )}
        {sheet === 'savedreels' && live && (
          <SavedReelsPage L={L} Lf={Lf} rows={kxSaved} onBack={() => setSheet(null)} onBrowse={() => { setSheet(null); setTab('feed'); }} />
        )}
        {kxMathFor && live && (sheet === 'rewards' || sheet === 'profile' || !!goPlayer) && (
          <MathSheet L={L} Lf={Lf} lang={lang} user={kxMathFor} onClose={() => setKxMathFor(null)} onHow={() => { setKxMathFor(null); setKxHow(true); }}
            onShare={(reel) => { setKxMathFor(null); if (reel) void kxShareReelId(reel); else kxPostAt(); }} />
        )}
        {kxHow && live && (sheet === 'rewards' || sheet === 'profile' || !!goPlayer) && <HowSheet L={L} onClose={() => setKxHow(false)} />}
        {/* Retention 10 sheets (V5Ret10.tsx) */}
        {b5Open && r10On ? <B5Sheet lang={lang} onClose={() => setB5Open(false)} /> : null}
        {photoOpen && r10On ? <PhotoSheet lang={lang} area={v5Card?.area || null} toast={showToast} onClose={() => setPhotoOpen(false)}
          onPosted={() => { void tasksRefresh(); if (v5Uid) void photoStoreOf(v5Uid).refresh(); pushOptInAsk('photo'); }} /> : null}
        {r10On ? <PhotoViewer lang={lang} toast={(c) => showToast(v5Msg(new Error(c)))} onComment={(id) => openComments(id)} /> : null}
        {/* 29 Nov (member Otop): delete my own Reel / photo — the in-page menu + confirm, then every list drops it */}
        <DeletePostHost lang={lang} toast={showToast} onDeleted={(id: string, kind: DelKind) => {
          setGoMine((cur) => (cur ? cur.filter((x) => x.id !== id) : cur));
          setGoOtherReels((cur) => (cur ? { ...cur, reels: cur.reels.filter((x) => x.id !== id) } : cur));
          setGoPlayer((cur) => (cur && cur.reels.some((r) => r.id === id) ? null : cur));
          dropReelLocally(id);
          if (sheet === 'reelmore') setSheet(null);
          if (kind === 'photo' && v5Uid) void photoStoreOf(v5Uid).refresh();
          if (kind === 'reel') { void poStore.refresh(); goLoadMine(); }
          void tasksRefresh();
        }} />
        {r10On ? <HowItWorksHost lang={lang} onWin={() => openHtw('how')} /> : live && !signedIn ? <HowItWorksHost lang={lang} /> : null}
        {r10On ? <HowToWinHost lang={lang} uid={v5Uid || null} onOpen={() => { if (!goMine) goLoadMine(); }} onAct={htwAct}
          latestReel={[...(goMine || [])].filter((r) => r.status !== 'hidden').sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))[0]?.id || null} /> : null}
        {f3Open && r10On ? <Follow3Sheet lang={lang} onClose={() => { setF3Open(false); void onbRefreshNow(); }} onFollow={(id) => toggleFollow(id, false)} /> : null}
        {r10On && tab === 'me' && !sheet && !goPlayer ? (
          <ProfileOnlyWatcher lang={lang} active onPost={() => kxPostAt()}
            onWatch={(id) => { const i = (goMine || []).findIndex((x) => x.id === id); if (i >= 0) goOpenPlayer((goMine || []).map((x) => gridToGo(x, { id: v5Uid, name: v5Card?.first_name || '', photo: v5Card?.photo || null, handle: kxMe?.ig_handle }, true)), i); }} />
        ) : null}
        {sheet === 'place' && live && kxPlaceId && (
          <PlacePage key={kxPlaceId} L={L} Lf={Lf} lang={lang} id={kxPlaceId} toast={showToast} onBack={() => setSheet(null)} half={kxPlaceHalf.half} preview={kxPlaceHalf.preview}
            shareUrl={(id) => withRef(`${location.origin}${import.meta.env.BASE_URL}?place=${encodeURIComponent(id)}`, getMyRef())}
            shareLink={(url, name) => void shareNow(url, shareText(shareLang, 'place', name))}
            signedIn={signedIn || !!v5Uid} onJoin={() => { guestJoin(); }}
            onPost={(p) => requireSignInForAction(() => kxPostAt(p))} />
        )}
        <FairPlayHost lang={lang} onAsk={() => setSheet('help')} />
        {sheet === 'help' && (
          // 18 Nov (0097): Kring Helper. "Talk to the team" opens the member's Kring Team chat (works before the face check)
          <HelpSheet lang={lang} name={v5Card?.first_name || user.name || ''} onClose={() => setSheet(null)}
            rules={kxRewards?.rules ?? null} loadRules={live ? kxRules : undefined} onGo={(a) => { setSheet(null); window.setTimeout(() => htwAct(a), 0); }}
            onEvent={(k, faq, q) => { if (live && signedIn) void v5HelpEvent(k, faq, q, lang); }}
            onTeam={async (q) => {
              if (!live) { window.location.href = 'mailto:ops@kringapp.com?subject=Kring%20help'; return; }
              if (!signedIn || !v5Card) { requireSignInForAction(() => setSheet('help')); return; }
              try {
                const tid = await v5HelpOpen(q);
                await v5RefreshInbox();
                activeThreadIdRef.current = tid;
                setActiveThreadId(tid);
                setSheet('thread');
                if (tid) void v5LoadMessages(tid);
              } catch (e) { showToast(v5Msg(e)); }
            }} />
        )}
        {sheet === 'official' && (
          // 0073: minimal official card for the Kring Team account (no Say hi, no Follow, no Report-a-member flow)
          <div className="v8-sheet" id="sh-official">
            <div className="grab" />
            <div className="sh-head">
              <h3>{tx8("Kring Team")}</h3>
              <button type="button" className="xbtn" aria-label={L('Close')} onClick={() => setSheet(activeThreadId ? 'thread' : null)}>✕</button>
            </div>
            <div className="kt-card">
              <img src={kringTeamLogo()} alt="" className="kt-logo big" />
              <div>
                <b>{tx8("Kring Team")}</b> <span className="kt-official" data-official="1">{lang === 'th' ? 'ทางการ' : tx8('Official')}</span>
                {/* round 14 (phone audit): one language per mode */}
                {lang === 'th' ? <p lang="th">บัญชีทางการของ กริ๊ง! สำหรับส่งข่าวและตอบแชท</p>
                  : <p lang="en" className="en">{tx8("Kring’s official account for news and chat replies.")}</p>}
              </div>
            </div>
          </div>
        )}
        {sheet === 'blocked' && (
          <div className="v8-sheet" id="sh-blocked">
            <div className="grab" />
            <div className="sh-head">
              <h3>{L('Blocked people')}</h3>
              <button type="button" className="xbtn" aria-label={L('Close')} onClick={() => setSheet('settings')}>✕</button>
            </div>
            {blockList === null ? (
              <p className="reel-report-q">…</p>
            ) : blockList.length === 0 ? (
              <p className="reel-report-q" id="blockedEmpty">{L('No one blocked')}</p>
            ) : (
              <div className="safe-list">
                {blockList.map((b) => (
                  <div className="srow" key={b.user_id} data-blocked={b.user_id}>
                    <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <img src={b.photo || NEUTRAL_IMG} alt="" style={{ width: 32, height: 32, borderRadius: 10, objectFit: 'cover' }} />
                      {b.first_name}
                    </span>
                    <button type="button" className="fchip" data-unblock={b.user_id} onClick={() => handleUnblock(b)}>{L('Unblock')}</button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
        {sheet === 'saved' && (
          <div className="v8-sheet" id="sh-saved">
            <div className="grab" />
            <div className="sh-head">
              <h3>{t.savedPlacesPosts}</h3>
              <button
                type="button"
                className="xbtn"
                onClick={() => setSheet(null)}
              >
                ✕
              </button>
            </div>
            {savedFeedItems.length === 0 ? (
              <div
                style={{
                  padding: '28px 18px',
                  textAlign: 'center',
                  background: 'rgba(23,21,32,0.55)',
                  borderRadius: 16,
                  border: '1px solid rgba(255,247,236,0.1)',
                }}
              >
                <div style={{ fontSize: 15, fontWeight: 800, marginBottom: 4 }}>
                  {t.emptySavedTitle}
                </div>
                <div style={{ fontSize: 12, color: 'rgba(255,247,236,0.68)' }}>
                  {t.emptySavedSub}
                </div>
              </div>
            ) : (
              <div className="safe-list">
                {savedFeedItems.map((item) => (
                  <div className="srow" key={item.id}>
                    <div>
                      <div style={{ fontWeight: 800 }}>
                        {item.name} · {item.area || tx8("Bangkok")}
                      </div>
                      <div
                        style={{
                          fontSize: 11,
                          color: 'rgba(255,247,236,0.68)',
                          marginTop: 2,
                        }}
                      >
                        {item.cap}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleToggleSave(item.id)}
                      style={{
                        background: 'none',
                        border: 0,
                        color: '#FF4FA3',
                        fontWeight: 800,
                        cursor: 'pointer',
                      }}
                    >
                      {L("Remove")}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {sheet === 'passport' && (
          <div className="v8-sheet" id="sh-passport">
            <div className="grab" />
            <div className="sh-head">
              <h3>{t.rewardsPassport}</h3>
              <button
                type="button"
                className="xbtn"
                onClick={() => setSheet(null)}
              >
                ✕
              </button>
            </div>
            <div className="trip-opts" style={{ marginBottom: 12 }}>
              <button
                type="button"
                className={user.role === 'traveller' ? 'on' : ''}
                onClick={() => setUser((u) => ({ ...u, role: 'traveller' }))}
              >
                {L("Traveller Passport")}
              </button>
              <button
                type="button"
                className={user.role === 'local' ? 'on' : ''}
                onClick={() => setUser((u) => ({ ...u, role: 'local' }))}
              >
                {L("Thai Local Streak")}
              </button>
            </div>
            {user.role === 'traveller' ? (
              <div className="wx-card">
                <div className="wx-top">
                  <div style={{ fontSize: 18, fontWeight: 800 }}>
                    {user.tripTotalDays > 0 ? tx8("Day {0} of {1} in Bangkok", user.tripDay, user.tripTotalDays) : L('Your Bangkok trip')}
                  </div>
                  <span className="wx-day">{L("Trip Collection")}</span>
                </div>
                <div className="safe-list">
                  <div className="srow">
                    <span>{L("🎟 Venue deals claimed")}</span>
                    <b>{Object.keys(claimedDeals).length}</b>
                  </div>
                  <div className="srow">
                    <span>{L("👋 New friends over coffee")}</span>
                    <b>{isDemo ? 2 : 0}</b>
                  </div>
                </div>
              </div>
            ) : (
              <div className="wx-card">
                <div className="wx-top">
                  <div style={{ fontSize: 18, fontWeight: 800 }}>
                    🔥 {user.streakDays}{tx8("-day Bangkok Streak")}</div>
                  <span className="wx-day">
                    {user.freeSkipsLeft} {tx8("free skips left")}</span>
                </div>
                <div className="wx-pick">
                  <div className="k">{L("Daily helper reward")}</div>
                  <div style={{ fontSize: 13, fontWeight: 700 }}>
                    {tx8("Answer 3 traveller questions a day (")}{user.questionsAnsweredToday}
                    {tx8("/3 today)")}{isDemo ? tx8(" to unlock a coffee treat at partner cafés.") : '.'}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {sheet === 'editprofile' && (
          <div className="v8-sheet" id="sh-editprofile">
            <div className="grab" />
            <div className="sh-head">
              <h3>{t.editProfile}</h3>
              <button
                type="button"
                className="xbtn"
                onClick={() => setSheet(null)}
              >
                ✕
              </button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <input
                className="hi-box"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                placeholder={L("Your name")}
              />
              <input
                className="hi-box"
                value={editLangs}
                onChange={(e) => setEditLangs(e.target.value)}
                placeholder={L("Languages (e.g. EN · HI)")}
              />
              <input
                className="hi-box"
                value={editHook}
                onChange={(e) => setEditHook(e.target.value)}
                placeholder={L("One-line interest hook")}
              />
              <button
                type="button"
                className="primary-cta"
                onClick={() => {
                  const updated = {
                    ...user,
                    name: editName.trim() || user.name,
                    langs: editLangs.trim() || user.langs,
                    hook: editHook.trim() || user.hook,
                  };
                  setUser(updated);
                  try {
                    localStorage.setItem('kr8_user', JSON.stringify(updated));
                  } catch {
                    // ignore
                  }
                  setSheet(null);
                  showToast(L("Profile updated"));
                }}
              >
                {L("Save profile")}
              </button>
            </div>
          </div>
        )}

        {/* Inline <1s Kring Colliding Rings Burst (only mounted during burst) */}
        {burstActive && (
          <div className="ring-burst" id="ringBurst">
            <div className="pair">
              <span className="a" />
              <span className="b" />
            </div>
          </div>
        )}

        {/* invite-1: post-success (every member) and "Your Reel is live" (approved later): one tap to share + the one quiet hint line */}
        {postedShare && tab === 'feed' && (
          <div className="v8-posted" id="postedShare" data-mode={postedShare.mode}>
            <button type="button" className="v8-posted-btn" id="postedShareBtn" onPointerDown={() => { if (postedShare.mode !== 'pending') prefetchReelLink(postedShare.id); }} onClick={() => sharePosted(postedShare)}>
              {postedShare.mode === 'live' ? <>{L('Your Reel is live')}<i className="v8-posted-dot" aria-hidden="true">·</i>{L('Share')}<span aria-hidden="true">↗</span></>
                : <><span aria-hidden="true">↗</span>{L('Share my Reel')}</>}
            </button>
            {postedShare.mode !== 'pending' ? <p className="v8-posted-push" id="postedPush">{L('Friends who open this push you up 🚀')}</p> : null}
            <InviteHint lang={shareLang} id="postedHint" />
          </div>
        )}
        {/* ── Six-step profile builder (variant B, 25 Nov). Full screen, above the dock, only when a card exists. ── */}
        {buildOpen && live && v5Card && (
          <V5Build
            feedAfter={OPEN_JOIN && (joinBuildRef.current || unvRef.current)}
            L={L}
            Lf={Lf}
            card={v5Card}
            qaInit={meProfile?.qa_q === QA_KEY ? meProfile?.qa_answer : ''}
            startAt={buildStart}
            onQa={(r) => setMeProfile((p) => (p ? { ...p, qa_q: r.qa_q, qa_answer: r.qa_answer } : p))}
            done={buildDone || []}
            errText={(e) => v5Msg(e)}
            areaL={(a) => kxArea(lang, a, L)}
            onCard={(me) => { if (me && me.card) setV5Card((p) => ({ ...(p as V5Card), ...me.card } as V5Card)); }}
            onStepDone={markBuildStep}
            onClose={(done) => {
              setBuildOpen(false); setBuildStart(null);
              const fromJoin = joinBuildRef.current; joinBuildRef.current = false;
              if (fromJoin || (OPEN_JOIN && unvRef.current)) { setTab('feed'); if (done) void v5Me().then(v5ApplyMe).catch(() => undefined); return; }
              if (done) { setTab('people'); void v5Me().then(v5ApplyMe).catch(() => undefined); }
            }}
          />
        )}
        {/* People tab Variant B: one-time prompt on opening People or tapping Say hi (replaces the old full-card sheet) */}
        {/* Toast Notification (only mounted when active) */}
        <KringNotices lang={lang} />
        {toastMsg && (
          <div className={`v8-toast${toastMsg === L('Press Back again to exit') ? ' v8-toast-exit' : ''}`} id="toast">
            {toastMsg}
          </div>
        )}
      </div>
    </div>
  );
};

export const KringAppV8: React.FC<{ initialTab?: V8Tab }> = (props) => (
  <V8ErrorBoundary>
    <KringAppV8Inner {...props} />
  </V8ErrorBoundary>
);

export default KringAppV8;
