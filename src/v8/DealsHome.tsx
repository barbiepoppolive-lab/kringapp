/**
 * Treasure tab (was "Deals"; renamed 4 Dec 2026, the id stays 'deals' in code). Treasure 3D (5 Dec 2026): money first.
 * Order: Bangkok-night header → set switch (Bangkok life / Visiting) → the 3D wallet (4 bookable cards with exact prices) → today chips
 * (air · day X of 30 · trip kit) → with someone special (Bangkok life) → Locals' picks (real Ask BKK answers, each with a bookable item)
 * → this week / weekend in Bangkok (each event with a different bookable item) → indoor picks (hazy days) → footer.
 * One language at a time; gold = prices, blue = actions. No drinks clock: Kring never promotes alcohol (5 Dec).
 * Facts and sources: dealsLocals.ts, tripKit.ts, dealsHome.ts. Sample rows (who's going, price checks, scam reports, locals online) show ONLY on
 * the test site, marked "Sample", until m295 is applied; production hides those three tools until then.
 */
import { tx as tx8 } from './tx';
import { useRv7 } from './revamp7';
import { rv7Tx } from './rv7Strings';
import { IconRail } from './IconRail';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import './dealsHome.css';
import { TripKit, type TripKitProps } from './TripKit';
import { KIT, demoDates, demoHasDates, kitDemo, testHost, validDates, type KitCard, type Lt } from './tripKit';
import { ESIM_OPTS, HEROES, INDOOR_PLACES, PHOTO_CREDITS, TILES, card } from './dealsHome';
import {
  ARRIVAL_QS, NUDGE_FROM, QUOTE_KINDS, SAMPLE_CHECKS, SAMPLE_GOING, SAMPLE_ONLINE, SAMPLE_SCAMS, STAY_DAYS, agoTxt, airBad, airBand, arrivalWindow,
  eventsAhead, fetchAir, liveScams, scamFade, stayInfo, verdict, type Air, type Going, type PriceCheck, type QuoteKind, type ScamReport,
} from './dealsLocals';
import { subIdFor, withSubId } from './affiliateSubId';
import { v5Coupons, v5EventGoing, v5EventGoingSet, v5TreasurePicks, type V5Coupon } from './v5Live';
import demoCoupons from './tripKitCoupons.json';
import { ASK_TX, askDemo, askSentText } from './askLocal';
import { TreasureWallet } from './TreasureWallet';
import { treasureTap } from './treasureTap';
/** partner name for a deal link: its site (klook.com) */
const hostOf = (u: string) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };
import { TripFeature } from './V5Trip';
import { KX_L, V5_L } from './v5Strings';
import { useBackLayer } from './backStack';
import { BUILT, defaultMode, loadCatalog, okProduct, priceTxt, walletOf, type Catalog, type Product, type TreasureMode } from './treasureData';
/** revamp 7 Dec: Treasure set icons (line, white) for the round rail */
const TR7_LIFE = <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20V9l8-5 8 5v11" /><path d="M9 20v-6h6v6" /></svg>;
const TR7_VISIT = <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 14l18-7-5 13-4-5-4 2z" /><path d="M12 15l4-5" /></svg>;

/** round 6: the Treasure lines also in zh · hi · ja · ko (product and event titles come from the catalog in English and Thai) */
type LtX = Lt & Partial<Record<'zh' | 'hi' | 'ja' | 'ko', string>>;
const U = {
  week: { en: 'This week in Bangkok', th: 'สัปดาห์นี้ในกรุงเทพฯ', zh: '本周曼谷', hi: 'इस हफ़्ते बैंकॉक में', ja: '今週のバンコク', ko: '이번 주 방콕' },
  kit: { en: 'Your trip kit', th: 'ชุดทริปของคุณ', zh: '你的旅行工具包', hi: 'आपकी ट्रिप किट', ja: 'あなたの旅キット', ko: '나의 여행 키트' }, ready: { en: 'ready', th: 'พร้อมแล้ว', zh: '已就绪', hi: 'तैयार', ja: '準備OK', ko: '준비 완료' }, of: { en: 'of', th: 'จาก', zh: '/', hi: 'में से', ja: '/', ko: '/' },
  picks: { en: 'Locals’ picks', th: 'คนท้องถิ่นแนะนำ', zh: '本地人推荐', hi: 'लोकल्स की पसंद', ja: '地元の人のおすすめ', ko: '현지인 추천' },
  copy: { en: 'Copy', th: 'คัดลอก', zh: '复制', hi: 'कॉपी', ja: 'コピー', ko: '복사' }, copied: { en: 'Code copied', th: 'คัดลอกโค้ดแล้ว', zh: '已复制代码', hi: 'कोड कॉपी हो गया', ja: 'コードをコピーしました', ko: '코드 복사됨' }, code: { en: 'Code', th: 'โค้ด', zh: '代码', hi: 'कोड', ja: 'コード', ko: '코드' },
  ask: { en: 'Ask a local if the price is fair', th: 'ถามคนไทยว่าราคานี้แฟร์ไหม', zh: '问问本地人价格公不公道', hi: 'लोकल से पूछें कि दाम सही है या नहीं', ja: 'この値段が適正か地元の人に聞く', ko: '현지인에게 적정 가격인지 물어보기' },
  gotit: { en: 'Got it', th: 'รับทราบ', zh: '知道了', hi: 'समझ गया', ja: '了解', ko: '알겠어요' }, soon: { en: 'Coming soon', th: 'เร็ว ๆ นี้', zh: '即将推出', hi: 'जल्द आ रहा है', ja: '近日公開', ko: '곧 나와요' }, close: { en: 'Close', th: 'ปิด', zh: '关闭', hi: 'बंद करें', ja: '閉じる', ko: '닫기' },
  disc: { en: 'Kring may earn a commission. It never changes your price.', th: 'กริ๊ง! อาจได้ค่าคอมมิชชัน ราคาของคุณไม่เปลี่ยน', zh: 'Kring 可能获得佣金，但绝不影响你的价格。', hi: 'Kring को कमीशन मिल सकता है। आपकी कीमत कभी नहीं बदलती।', ja: 'Kringが手数料を受け取ることがありますが、あなたの価格は変わりません。', ko: 'Kring이 수수료를 받을 수 있지만 가격은 절대 바뀌지 않아요.' },
  reel: { en: 'Open the Reel', th: 'เปิดรีล', zh: '打开 Reel', hi: 'Reel खोलें', ja: 'Reelを開く', ko: 'Reel 열기' },
  sample: { en: 'Sample', th: 'ตัวอย่าง', zh: '示例', hi: 'नमूना', ja: 'サンプル', ko: '예시' },
  // this week
  onNow: { en: 'On now', th: 'กำลังจัด', zh: '进行中', hi: 'अभी चल रहा', ja: '開催中', ko: '진행 중' }, going: { en: 'I’m going', th: 'ฉันจะไป', zh: '我要去', hi: 'मैं जा रहा हूँ', ja: '行く', ko: '갈래요' }, goingOn: { en: 'You’re going', th: 'คุณจะไป', zh: '你会去', hi: 'आप जा रहे हैं', ja: '行く予定', ko: '갈 예정' },
  details: { en: 'See the details', th: 'ดูรายละเอียด', zh: '查看详情', hi: 'डिटेल देखें', ja: '詳細を見る', ko: '자세히 보기' }, cal: { en: 'Add to calendar', th: 'เพิ่มในปฏิทิน', zh: '加入日历', hi: 'कैलेंडर में जोड़ें', ja: 'カレンダーに追加', ko: '캘린더에 추가' },
  maps: { en: 'Open in Maps', th: 'เปิดในแผนที่', zh: '在地图中打开', hi: 'मैप में खोलें', ja: 'マップで開く', ko: '지도에서 열기' },
  // today
  airL: { en: 'Air today', th: 'อากาศวันนี้', zh: '今日空气', hi: 'आज की हवा', ja: '今日の空気', ko: '오늘의 공기' }, stayL: { en: 'Your stay', th: 'วันพัก', zh: '你的停留', hi: 'आपका ठहराव', ja: '滞在', ko: '나의 체류' },
  life: { en: 'Bangkok life', th: 'ชีวิตในกรุงเทพฯ', zh: '曼谷生活', hi: 'बैंकॉक लाइफ़', ja: 'バンコク暮らし', ko: '방콕 라이프' }, visit: { en: 'Visiting', th: 'มาเที่ยว', zh: '来旅游', hi: 'घूमने आए', ja: '旅行中', ko: '여행 중' },
  weekend: { en: 'Weekend in Bangkok', th: 'เสาร์อาทิตย์ในกรุงเทพฯ', zh: '曼谷周末', hi: 'बैंकॉक में वीकेंड', ja: 'バンコクの週末', ko: '방콕의 주말' }, translated: { en: 'translated from Thai', th: '', zh: '译自泰语', hi: 'थाई से अनुवाद', ja: 'タイ語から翻訳', ko: '태국어에서 번역' },
  // tools
  tools: { en: 'Ask a local', th: 'ถามคนไทย', zh: '问本地人', hi: 'लोकल से पूछें', ja: '地元の人に聞く', ko: '현지인에게 묻기' },
  fair: { en: 'Is this price fair?', th: 'ราคานี้แฟร์ไหม?', zh: '这个价格公道吗？', hi: 'क्या यह दाम सही है?', ja: 'この値段は適正？', ko: '이 가격 적정할까요?' },
  fairSub: { en: 'Snap a taxi, tuk-tuk or tailor quote. Locals tell you if it’s fair or too high.', th: 'ถ่ายรูปราคาแท็กซี่ ตุ๊กตุ๊ก หรือร้านตัดสูท ให้คนไทยช่วยดูว่าแฟร์หรือแพงไป', zh: '拍下出租车、嘟嘟车或裁缝店的报价，本地人告诉你公道还是太贵。', hi: 'टैक्सी, टुक-टुक या दर्ज़ी का रेट फ़ोटो में लें। लोकल बताएँगे कि सही है या ज़्यादा।', ja: 'タクシー、トゥクトゥク、仕立て屋の見積もりを撮影。適正か高すぎるか地元の人が教えてくれます。', ko: '택시, 툭툭, 맞춤 양복 견적을 찍어 보세요. 적정한지 비싼지 현지인이 알려 줘요.' },
  scam: { en: 'Scam radar', th: 'เรดาร์กลโกง', zh: '防骗雷达', hi: 'स्कैम रडार', ja: '詐欺レーダー', ko: '사기 레이더' }, scamSub: { en: 'Reported by members · gone after 48 hours', th: 'สมาชิกแจ้งเข้ามา · หายไปเองใน 48 ชั่วโมง', zh: '成员报告 · 48 小时后消失', hi: 'मेंबर्स ने बताया · 48 घंटे बाद हट जाता है', ja: 'メンバーの報告 · 48時間で消えます', ko: '멤버 신고 · 48시간 후 사라져요' },
  report: { en: 'Report a scam', th: 'แจ้งกลโกง', zh: '举报骗局', hi: 'स्कैम बताएँ', ja: '詐欺を報告', ko: '사기 신고' }, sawToo: { en: 'I saw this too', th: 'ฉันเจอเหมือนกัน', zh: '我也遇到了', hi: 'मैंने भी देखा', ja: '私も見た', ko: '나도 봤어요' },
  none48: { en: 'No reports in the last 48 hours.', th: 'ไม่มีรายงานใน 48 ชั่วโมงที่ผ่านมา', zh: '过去 48 小时没有报告。', hi: 'पिछले 48 घंटों में कोई रिपोर्ट नहीं।', ja: '過去48時間の報告はありません。', ko: '최근 48시간 동안 신고가 없어요.' },
  // arrival
  arrT: { en: 'Just landed? Ask a local now', th: 'เพิ่งถึง? ถามคนท้องถิ่นได้เลย', zh: '刚落地？现在就问本地人', hi: 'अभी पहुँचे? अभी लोकल से पूछें', ja: '着いたばかり？地元の人に聞いてみよう', ko: '방금 도착? 지금 현지인에게 물어보세요' },
  arrS: { en: 'Verified Bangkok members online', th: 'สมาชิกกรุงเทพฯ ที่ยืนยันตัวตนแล้ว ออนไลน์อยู่', zh: '已验证的曼谷成员在线', hi: 'वेरिफ़ाइड बैंकॉक मेंबर्स ऑनलाइन', ja: '認証済みのバンコクのメンバーがオンライン', ko: '인증된 방콕 멤버가 온라인' },
  indoor: { en: 'Hazy today: indoor picks', th: 'ฝุ่นเยอะวันนี้: ที่เที่ยวในร่ม', zh: '今天雾霾：室内推荐', hi: 'आज धुंध है: इनडोर जगहें', ja: '今日はかすみ：屋内のおすすめ', ko: '오늘은 미세먼지: 실내 추천' },
  top: { en: 'Treasure', th: 'สมบัติ', zh: '宝藏', hi: 'ख़ज़ाना', ja: 'お宝', ko: '보물' },
  askLocal: { en: 'Ask a local', th: 'ถามคนท้องถิ่น', zh: '问本地人', hi: 'लोकल से पूछें', ja: '地元の人に聞く', ko: '현지인에게 묻기' }, fairChip: { en: 'Fair price?', th: 'ราคาแฟร์ไหม?', zh: '价格公道吗？', hi: 'सही दाम?', ja: '適正価格？', ko: '적정 가격?' },
  recent: { en: 'Recent checks', th: 'เช็กล่าสุด', zh: '最近的查询', hi: 'हाल की जाँचें', ja: '最近のチェック', ko: '최근 확인' },
} satisfies Record<string, LtX>;

export interface DealsHomeProps extends TripKitProps { onOpenPost: (id: string) => void; /** the member's card says traveller (5 Dec: they see trip essentials first) */ isTraveller?: boolean }
const lsGet = (k: string): string | null => { try { return localStorage.getItem(k); } catch { return null; } };
const lsSet = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } };
const baht = (n: number) => `฿${n.toLocaleString('en-US')}`;

const Ico = ({ d }: { d: JSX.Element }) => <svg viewBox="0 0 24 24" aria-hidden="true">{tx8(d)}</svg>;
const I = {
  cam: <><path d="M4 8.5A1.5 1.5 0 0 1 5.5 7h2l1.4-2h6.2L16.5 7h2A1.5 1.5 0 0 1 20 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 17.5Z" /><circle cx="12" cy="13" r="3.5" /></>,
  radar: <><circle cx="12" cy="12" r="8.5" /><circle cx="12" cy="12" r="4.5" /><path d="M12 12l5-5" /></>,
  chat: <><path d="M5 5.5h14a1.5 1.5 0 0 1 1.5 1.5v8a1.5 1.5 0 0 1-1.5 1.5H10l-4.5 3v-3H5A1.5 1.5 0 0 1 3.5 15V7A1.5 1.5 0 0 1 5 5.5Z" /></>,
  chev: <path d="M9.5 6l6 6-6 6" />,
  check: <path d="M5 12.5l4.5 4.5L19 7.5" />,
};

/** Tips with no price to judge get a plain "Ask a local" (audit A9). */
const NO_PRICE_ASK = ['touts', 'money', 'bolt'];
/** Google Calendar "add event" link for a This-week event (all-day, Bangkok dates). */
const calUrl = (e: { title: Lt; where: Lt; start: string; end: string; src: string }, tx: (x: Lt) => string) => {
  const d = (s: string, add = 0) => { const t = new Date(s + 'T00:00:00Z'); t.setUTCDate(t.getUTCDate() + add); return t.toISOString().slice(0, 10).replace(/-/g, ''); };
  const q = new URLSearchParams({ action: 'TEMPLATE', text: tx(e.title), dates: `${d(e.start)}/${d(e.end, 1)}`, location: tx(e.where), details: e.src });
  return `https://calendar.google.com/calendar/render?${q.toString()}`;
};

export function DealsHome(props: DealsHomeProps) {
  const th = props.lang === 'th';
  const tx = (x: LtX) => (th ? x.th : (x as Record<string, string | undefined>)[props.lang] ?? tx8(x.en));
  const r7 = rv7Tx(props.lang);   // round 6: the revamp lines here read in all six languages
  // round 7: the big set icons collapse into a sticky pill once they leave the screen
  const trRailBox = useRef<HTMLDivElement>(null);
  const [trMini, setTrMini] = useState(false);
  useEffect(() => {
    const el = trRailBox.current; if (!el || typeof IntersectionObserver === 'undefined') return undefined;
    const io = new IntersectionObserver(([e]) => setTrMini(!e.isIntersecting && e.boundingClientRect.top < 0), { threshold: 0 });
    io.observe(el); return () => io.disconnect();
  }, [props.lang]);   // eslint-disable-line react-hooks/exhaustive-deps
  const L = th ? 'th' : undefined;
  const demo = kitDemo();
  const test = testHost();
  const base = (import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL || '/app/';
  const img = (p: string) => `${base}${p}`;
  const sub = subIdFor(props.memberNo);
  const [coupons, setCoupons] = useState<V5Coupon[]>([]);
  const [sel, setSel] = useState('');            // deal id, or ev:<id> · air · stay · price · scam · local · kit
  const [toast, setToast] = useState('');
  const [tick, setTick] = useState(0);
  const [now, setNow] = useState(() => new Date());
  const [air, setAir] = useState<Air | null | undefined>(undefined);
  const [going, setGoing] = useState<Going[]>([]);
  const [mine, setMine] = useState<string[]>(() => { try { const v = JSON.parse(lsGet('kr8_ev_going') || '[]'); return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : []; } catch { return []; } });
  const [checks, setChecks] = useState<PriceCheck[]>(() => (test ? SAMPLE_CHECKS() : []));
  const [scams, setScams] = useState<ScamReport[]>(() => (test ? SAMPLE_SCAMS() : []));
  const [seen, setSeen] = useState<string[]>([]);
  const [qKind, setQKind] = useState<QuoteKind>('taxi'); const [qWhat, setQWhat] = useState(''); const [qThb, setQThb] = useState(''); const [qPhoto, setQPhoto] = useState('');
  const [sWhat, setSWhat] = useState(''); const [sWhere, setSWhere] = useState('');
  const [ask, setAsk] = useState('');
  const tt = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [evI, setEvI] = useState(0);
  /** Locals' picks (m310): answer id → the answerer's card photo (face-checked, promo-ok members only) or null; null map = not checked yet */
  const [pickLive, setPickLive] = useState<Record<string, string | null> | null>(null);
  /** which set opens first (5 Dec): traveller-tagged → Visiting, other members → Bangkok life, signed out → by language; a tap is remembered */
  const [mode, setModeS] = useState<TreasureMode>(() => {
    const q = test ? new URLSearchParams(location.search).get('tset') : null;
    if (q === 'life' || q === 'visit') return q;
    const v = lsGet('kr8_treasure_set'); if (v === 'life' || v === 'visit') return v;
    return defaultMode({ isTraveller: !!props.isTraveller, signedIn: props.signedIn, th });
  });
  const setMode = (m: TreasureMode) => { setModeS(m); lsSet('kr8_treasure_set', m); };
  const rv7 = useRv7();
  const trTap = useRef(false);
  /** the catalogue (5 Dec): built-in copy first, then public/treasure/catalog.json when it is valid, so cards change without a code change */
  const [cat, setCat] = useState<Catalog>(BUILT);
  const PRODUCTS = cat.products; const LOCAL_PICKS = cat.picks;
  const railIdx = (el: HTMLElement) => { const c = el.firstElementChild as HTMLElement | null; const w = c ? c.offsetWidth + 10 : el.clientWidth; return Math.max(0, Math.round(el.scrollLeft / Math.max(1, w))); };
  const Dots = ({ n, i }: { n: number; i: number }) => <span className="dh-dots" aria-hidden="true">{Array.from({ length: n }, (_, k) => <i key={k} className={k === Math.min(i, n - 1) ? 'on' : ''} />)}</span>;
  const toolsOn = test;   // until m295 is applied: price check, scam radar and who's-going are test-site only

  useEffect(() => { const t = setInterval(() => setNow(new Date()), 60e3); return () => clearInterval(t); }, []);
  useEffect(() => {
    let on = true;
    const ac = typeof AbortController !== 'undefined' ? new AbortController() : undefined;
    const kair = test ? Number(new URLSearchParams(location.search).get('kair')) : NaN;   // test switch: force a PM2.5 value
    if (Number.isFinite(kair) && kair > 0) setAir({ pm: kair, src: 'model', at: '' });
    else void fetchAir(ac?.signal).then((a) => { if (on) setAir(a); });
    void v5Coupons().then((r) => { if (on) setCoupons(r.length || !test ? r : (demoCoupons as unknown as Partial<V5Coupon>[]).map((c, i) => ({ id: 'd' + i, source_url: null, verified_at: null, expires_on: null, conditions_en: '', ...c }) as V5Coupon)); });
    void loadCatalog(img('treasure/catalog.json')).then((c) => { if (!on) return; setCat(c); void v5TreasurePicks(c.picks.map((p) => p.answerId)).then((r) => { if (on) setPickLive(r); }); });
    if (props.signedIn && toolsOn) void v5EventGoing(eventsAhead().map((e) => e.id)).then((r) => { if (on && r.length) { setGoing(r); setMine(r.filter((g) => g.me).map((g) => g.event_id)); } });
    return () => { on = false; ac?.abort(); };
  }, [props.signedIn, demo, test, toolsOn]);

  const done: string[] = useMemo(() => {
    void tick;
    if (demoHasDates(demo)) return ['esim', 'tdac'];
    if (demo) return [];
    try { const d = JSON.parse(lsGet('kr8_kit_done') || '[]'); return Array.isArray(d) ? d : []; } catch { return []; }
  }, [tick, demo]);
  const dates = useMemo(() => {
    void tick;
    if (demo) return demoDates(demo);
    try { const d = JSON.parse(lsGet('kr8_trip_dates') || 'null'); return validDates(d) ? d : null; } catch { return null; }
  }, [tick, demo]);
  const actionable = KIT.filter((c) => !c.soon);
  const nDone = actionable.filter((c) => done.includes(c.id)).length;
  const stay = stayInfo(dates, now);
  const arriving = arrivalWindow(dates, now);
  const hazy = airBad(air?.pm ?? null);
  const evs = eventsAhead(now).filter((e) => !cat.events.skip.includes(e.id));
  const live = liveScams(scams, now.getTime());

  const codeOf = (c: KitCard): string => { const k = (c.codes || [])[0]; if (!k?.code) return ''; return coupons.some((r) => r.provider === k.provider && r.service_key === k.service_key && r.code === k.code) ? k.code : ''; };
  const flash = (m: string) => { setToast(m); if (tt.current) clearTimeout(tt.current); tt.current = setTimeout(() => setToast(''), 2000); };
  const copy = (code: string) => { try { void navigator.clipboard?.writeText(code); } catch { /* shown on screen anyway */ } flash(tx(U.copied)); };
  /** one-tap Ask a local: signed out → close this sheet so the sign-in sheet (under it) shows; the question goes out after sign-in */
  const askDeal = (deal: string, text: string) => { if (!props.signedIn && !askDemo()) closeSheet(); props.onAskDeal?.(deal, text); };
  const closeSheet = () => { if (sel === 'kit') setTick((n) => n + 1); setSel(''); };
  // 5 Dec (Android tester): phone Back closes an open Treasure sheet and leaves the member on Treasure (one history step per sheet)
  useBackLayer(!!sel, closeSheet);
  useEffect(() => {
    if (!sel) return;
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') closeSheet(); };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  });

  const goingOf = (id: string): Going | undefined => going.find((g) => g.event_id === id) || (test ? SAMPLE_GOING.find((g) => g.event_id === id) : undefined);
  const toggleGoing = (id: string) => {
    const on = !mine.includes(id);
    const next = on ? [...mine, id] : mine.filter((x) => x !== id);
    setMine(next); lsSet('kr8_ev_going', JSON.stringify(next));
    if (props.signedIn && !test) void v5EventGoingSet(id, on);
    flash(on ? (th ? 'บันทึกแล้ว เจอกันที่งาน' : tx8('Saved. See you there')) : (th ? 'ยกเลิกแล้ว' : tx8('Removed')));
  };
  const whoTxt = (id: string) => {
    const g = goingOf(id); const n = (g?.n || 0) + (mine.includes(id) && !g?.me ? 1 : 0);
    if (!n) return '';
    return th ? `จากกริ๊ง! ไป ${n} คน` : tx8("{0} from Kring going", n);
  };
  const Faces = ({ names, ring }: { names: string[]; ring?: boolean }) => (
    <span className={`dh-faces${ring ? ' ring' : ''}`} aria-hidden="true">{names.slice(0, 3).map((n, i) => <i key={i}>{tx8(n)}</i>)}</span>
  );
  const Sample = () => (test ? <span className="dh-sample">{tx(U.sample)}</span> : null);

  /* ---------- sheets ---------- */
  const cur = sel && !sel.includes(':') ? card(sel) : undefined;
  const curTile = TILES.find((t) => t.id === sel);
  const heroOf = (id: string) => HEROES.find((h) => h.id === id);

  const dealSheet = () => {
    if (!cur) return null;
    const code = codeOf(cur);
    const link = cur.cta ? (cur.cta.affiliate ? withSubId(cur.cta.url, sub) : cur.cta.url) : '';
    const h = heroOf(cur.id);
    const photo = curTile?.photo || h?.photo || '';
    return (
      <>
        {photo ? <div className="dh-sph" style={{ backgroundImage: `url('${img(photo)}')` }} /> : null}
        <div className="dh-spb" lang={L}>
          <h3>{tx(cur.title)}</h3>
          {h ? <p className="dh-price">{h.old ? <s>{tx(h.old)}</s> : null}<b>{tx(h.now)}</b>{h.badge && cur.id === 'spa' ? <em>{tx(h.badge)}</em> : null}</p> : null}
          <p className="dh-l">{tx(cur.what)}</p>
          {(cur.id === 'spa' ? cur.note : cur.price) ? <p className="dh-l dh-l2">{tx((cur.id === 'spa' ? cur.note : cur.price)!)}</p> : null}
          {cur.id === 'mrt' && cur.note ? <p className="dh-l dh-l2">{tx(cur.note)}</p> : null}
          {code ? <button type="button" className="dh-code" onClick={() => copy(code)}><b>{tx8(code)}</b><span>{tx(U.copy)}</span></button> : null}
          {cur.id === 'esim' ? (
            <div className="dh-opts">
              {ESIM_OPTS.map((o) => (
                <div key={o.name} className="dh-opt">
                  <span><b>{tx8(o.name)}</b><small>{tx(o.sub)}</small></span>
                  <a className="dh-go sm" href={withSubId(o.url, sub)} target="_blank" rel="noopener noreferrer sponsored" onClick={() => treasureTap(`esim:${o.name}`, o.name, 'deal')}>{tx(o.label)}</a>
                </div>
              ))}
            </div>
          ) : null}
          <div className="dh-ctas">
            {cur.soon ? <span className="dh-soon">{tx(U.soon)}</span>
              : cur.id === 'esim' ? null
              : cur.cta ? <a className="dh-go" href={link} target="_blank" rel={cur.cta.affiliate ? 'noopener noreferrer sponsored' : 'noopener noreferrer'} onClick={() => treasureTap(cur.id, hostOf(cur.cta!.url), 'deal')}>{tx(cur.cta.label)}</a>
              : <button type="button" className="dh-go ghost" onClick={closeSheet}>{tx(U.gotit)}</button>}
            {cur.ask ? (() => {   // one tap (4 Dec): the question goes straight to 3 locals; the answer shows here, the sheet stays open
              const st = props.asked?.[cur.id];
              if (st?.s === 'sent') return <p className="dh-ask sent" role="status"><i aria-hidden="true">✓</i>{askSentText(st.n, th)}</p>;
              if (st?.s === 'limit') return <p className="dh-ask sent off" role="status">{tx(ASK_TX.limit)}</p>;
              const busy = st?.s === 'sending';
              return <button type="button" className="dh-ask" disabled={busy} aria-busy={busy}
                onClick={() => { if (props.onAskDeal) askDeal(cur.id, tx(cur.ask!)); else { closeSheet(); props.onAsk(tx(cur.ask!)); } }}>{busy ? tx(ASK_TX.sending) : tx(NO_PRICE_ASK.includes(cur.id) ? U.askLocal : U.ask)}</button>;
            })() : null}
          </div>
        </div>
      </>
    );
  };

  const evSheet = (id: string) => {
    const e = evs.find((x) => x.id === id); if (!e) return null;
    const g = goingOf(e.id); const isMine = mine.includes(e.id);
    return (
      <>
        <div className="dh-sph tall" style={{ backgroundImage: `url('${img(e.photo)}')` }} />
        <div className="dh-spb" lang={L}>
          <p className="dh-when">{e.on ? `${tx(U.onNow)} · ` : ''}{tx(e.when)}</p>
          <h3>{tx(e.title)}</h3>
          <p className="dh-l dh-l2">{tx(e.where)}</p>
          {toolsOn && (g || isMine) ? <p className="dh-who"><Faces names={g?.names || []} ring /><span>{whoTxt(e.id)}</span><Sample /></p> : null}
          <div className="dh-ctas">
            {toolsOn ? <button type="button" className={`dh-go${isMine ? ' gold' : ''}`} aria-pressed={isMine} onClick={() => toggleGoing(e.id)}>{isMine ? <>{tx(U.goingOn)} <Ico d={I.check} /></> : tx(U.going)}</button>
              : <a className="dh-go" href={e.src} target="_blank" rel="noopener noreferrer">{tx(U.details)}</a>}
            {toolsOn ? <a className="dh-ask" href={e.src} target="_blank" rel="noopener noreferrer">{tx(U.details)}</a>
              : <a className="dh-ask" href={calUrl(e, tx)} target="_blank" rel="noopener noreferrer">{tx(U.cal)}</a>}
          </div>
        </div>
      </>
    );
  };

  const src = (href: string, label: string) => <a className="dh-src" href={href} target="_blank" rel="noopener noreferrer">{th ? `ที่มา: ${label}` : tx8("Source: {0}", label)}</a>;

  const airSheet = () => {
    const band = air ? airBand(air.pm) : null;
    const bandTxt: Record<string, Lt> = {
      good: { en: 'Clear air. A good day to be outside.', th: 'อากาศดี เหมาะกับเที่ยวข้างนอก' },
      moderate: { en: 'Okay air. Fine for most people.', th: 'อากาศพอใช้ คนส่วนใหญ่ออกไปข้างนอกได้' },
      high: { en: 'Over Thailand’s safe limit. Plan indoor time and wear a mask outside.', th: 'เกินค่ามาตรฐานของไทย วางแผนเที่ยวในร่ม และใส่หน้ากากเมื่ออยู่ข้างนอก' },
      veryhigh: { en: 'Well over the limit. Stay indoors when you can.', th: 'เกินค่ามาตรฐานมาก อยู่ในร่มให้มากที่สุด' },
    };
    return (
      <div className="dh-spb pad" lang={L}>
        <p className="dh-when">{tx(U.airL)}</p>
        {air ? <>
          <p className="dh-big"><i className={`dh-dot ${band}`} />{tx8("PM2.5")}{" "}{tx8(air.pm)}<small> µg/m³</small></p>
          <p className="dh-l">{tx(bandTxt[band!])}</p>
          <p className="dh-l dh-l2">{th ? 'ค่ามาตรฐานของไทยคือ 37.5 µg/m³ เฉลี่ย 24 ชั่วโมง' : tx8('Thailand’s limit is 37.5 µg/m³ over 24 hours.')}</p>
          <p className="dh-l dh-l2">{air.src === 'air4thai' ? (th ? 'จากสถานีตรวจวัด Air4Thai' : tx8('From an Air4Thai station.')) : (th ? 'ค่าประมาณจากแบบจำลองสำหรับใจกลางกรุงเทพฯ (Open-Meteo, CAMS)' : tx8('A model estimate for central Bangkok (Open-Meteo, CAMS).'))}</p>
        </> : <>
          <p className="dh-big">{th ? 'เช็กก่อนออกไป' : tx8('Check before you go')}</p>
          <p className="dh-l">{th ? 'ธันวาคมถึงมกราคมเป็นช่วงฝุ่น PM2.5 ในกรุงเทพฯ บางวันเกินค่ามาตรฐาน ดูค่าล่าสุดใน Air4Thai ก่อนเดินไกล' : tx8('December to January is haze season in Bangkok, and some days go over the safe limit. Check Air4Thai before a long walk.')}</p>
          <a className="dh-go ghost" href="https://air4thai.pcd.go.th/webV3/" target="_blank" rel="noopener noreferrer">{th ? 'เปิด Air4Thai' : tx8('Open Air4Thai')}</a>
        </>}
        {air?.src === 'model' ? src('https://open-meteo.com/en/docs/air-quality-api', 'Open-Meteo (CAMS)') : src('https://air4thai.pcd.go.th/webV3/', 'Air4Thai')}
      </div>
    );
  };

  const staySheet = () => (
    <div className="dh-spb pad" lang={L}>
      <p className="dh-when">{tx(U.stayL)}</p>
      {stay.kind === 'in' ? <p className="dh-big">{th ? `วันที่ ${stay.day} จาก ${STAY_DAYS}` : tx8("Day {0} of {1}", stay.day, STAY_DAYS)}</p>
        : stay.kind === 'before' ? <p className="dh-big">{th ? `อีก ${stay.days} วันถึงกรุงเทพฯ` : tx8("Bangkok in {0} days", stay.days)}</p>
        : <p className="dh-big">{th ? 'ใส่วันเดินทาง' : tx8('Add your dates')}</p>}
      <p className="dh-l">{th ? 'ตั้งแต่ 15 ก.ย. 2026 ผู้มาเยือนส่วนใหญ่อยู่ไทยได้ 30 วันโดยไม่ต้องใช้วีซ่า' : tx8('Since 15 Sep 2026 most visitors get 30 days in Thailand without a visa.')}</p>
      <p className="dh-l dh-l2">{th ? 'อยากอยู่ต่อ? ขอขยายได้อีก 30 วันหนึ่งครั้งที่ตรวจคนเข้าเมือง ค่าธรรมเนียม ฿1,900 ใช้แบบฟอร์ม ตม.7 พาสปอร์ต และรูปถ่าย 1 ใบ เช็กกฎของพาสปอร์ตคุณก่อน' : tx8("Want more time? One 30-day extension at immigration: ฿1,900, form TM.7, your passport and 1 photo. Check the rules for your passport first.")}</p>
      <button type="button" className="dh-go ghost" onClick={() => setSel('kit')}>{stay.kind === 'none' ? (th ? 'ใส่วันเดินทาง' : tx8('Add trip dates')) : (th ? 'เปลี่ยนวันเดินทาง' : tx8('Change trip dates'))}</button>
      {src('https://www.khaosodenglish.com/politics/2026/09/01/thailand-reduces-visa-free-stay-from-60-to-30-days/', 'Khaosod English')}
      {src('https://visasnews.com/en/thailand-30-day-visa-free-stay-can-be-extended-by-another-30-days/', 'Visas News')}
    </div>
  );

  const priceSheet = () => {
    const thb = Math.round(Number(qThb.replace(/[^\d]/g, '')));
    const ok = qWhat.trim().length >= 3 && thb > 0 && thb <= 500000;
    const send = () => {
      if (!ok) return;
      setChecks((c) => [{ id: 'm' + Date.now(), kind: qKind, what: { en: qWhat.trim(), th: qWhat.trim() }, thb, fair: 0, high: 0, at: Date.now() }, ...c]);
      setQWhat(''); setQThb(''); setQPhoto(''); setSel('');
      flash(th ? 'ส่งให้คนไทยดูแล้ว' : tx8('Sent to locals'));
    };
    return (
      <div className="dh-spb pad" lang={L}>
        <h3>{tx(U.fair)}</h3>
        <p className="dh-l dh-l2">{tx(U.fairSub)}</p>
        <div className="dh-kinds" role="radiogroup">
          {QUOTE_KINDS.map((k) => <button key={k.id} type="button" role="radio" aria-checked={qKind === k.id} className={`dh-kind${qKind === k.id ? ' on' : ''}`} onClick={() => setQKind(k.id)}>{tx(k.t)}</button>)}
        </div>
        <label className="dh-photo">
          {qPhoto ? <img src={qPhoto} alt="" /> : <span className="dh-ic"><Ico d={I.cam} /></span>}
          <span>{qPhoto ? (th ? 'เปลี่ยนรูป' : tx8('Change photo')) : (th ? 'ถ่ายรูปป้ายราคาหรือใบเสนอราคา' : tx8('Snap the price or the quote'))}</span>
          <input type="file" accept="image/*" capture="environment" onChange={(e) => { const f = e.target.files?.[0]; if (f) { try { setQPhoto(URL.createObjectURL(f)); } catch { /* no preview */ } } }} />
        </label>
        <input className="dh-in" value={qWhat} maxLength={120} onChange={(e) => setQWhat(e.target.value)} placeholder={th ? 'เช่น ตุ๊กตุ๊ก ข้าวสาร ไป ไอคอนสยาม' : tx8('e.g. Tuk-tuk, Khao San to Iconsiam')} aria-label={th ? 'ราคานี้สำหรับอะไร' : tx8('What is the quote for')} />
        <div className="dh-thb"><span>฿</span><input className="dh-in" inputMode="numeric" value={qThb} maxLength={7} onChange={(e) => setQThb(e.target.value)} placeholder={th ? 'ราคาที่เขาบอก' : tx8('Price they asked')} aria-label={th ? 'ราคา' : tx8('Price in baht')} /></div>
        <button type="button" className="dh-go" disabled={!ok} onClick={send}>{th ? 'ถามคนไทย' : tx8('Ask locals')}</button>
        <p className="dh-fine">{th ? 'อย่าใส่เบอร์โทรหรือชื่อร้านในรูป' : tx8('Leave phone numbers and faces out of the photo.')}</p>
        {checks.length ? <div className="dh-list"><p className="dh-when">{tx(U.recent)} <Sample /></p>{checks.slice(0, 4).map((c) => {
          const v = verdict(c); const n = v === 'fair' ? c.fair : c.high;
          return (
            <div key={c.id} className="dh-crow">
              <span className="dh-crw"><b>{tx(c.what)}</b><span>{baht(c.thb)} · {agoTxt(c.at, th, now.getTime())}</span></span>
              <span className={`dh-v ${v}`}>{v === 'wait' ? (th ? 'รอคนตอบ' : tx8('Waiting')) : v === 'fair' ? (th ? `แฟร์ · ${n} คน` : tx8("Fair · {0} locals", n)) : (th ? `แพงไป · ${n} คน` : tx8("Too high · {0} locals", n))}</span>
            </div>
          );
        })}</div> : null}
      </div>
    );
  };

  const scamSheet = () => {
    const ok = sWhat.trim().length >= 5 && sWhere.trim().length >= 2;
    const send = () => {
      if (!ok) return;
      setScams((r) => [{ id: 'm' + Date.now(), what: { en: sWhat.trim(), th: sWhat.trim() }, where: { en: sWhere.trim(), th: sWhere.trim() }, at: Date.now(), confirms: 0 }, ...r]);
      setSWhat(''); setSWhere(''); setSel('');
      flash(th ? 'ขึ้นเรดาร์แล้ว รอคนท้องถิ่นยืนยัน' : tx8('On the radar. Locals will confirm it'));
    };
    return (
      <div className="dh-spb pad" lang={L}>
        <h3>{tx(U.scam)} <Sample /></h3>
        <p className="dh-l dh-l2">{tx(U.scamSub)}</p>
        <div className="dh-list">{live.length ? live.slice(0, 5).map((r) => (
          <div key={r.id} className="dh-crow scam" style={{ opacity: 0.45 + 0.55 * scamFade(r.at, now.getTime()) }}>
            <span className="dh-crw"><b>{tx(r.what)}</b><span>{tx(r.where)} · {agoTxt(r.at, th, now.getTime())}{r.confirms ? ` · ${th ? `คนท้องถิ่นยืนยัน ${r.confirms + (seen.includes(r.id) ? 1 : 0)} คน` : tx8("{0} locals confirm", r.confirms + (seen.includes(r.id) ? 1 : 0))}` : ''}</span></span>
            {(props.isLocal || demo === 'local') && !seen.includes(r.id) ? <button type="button" className="dh-saw" onClick={() => setSeen((x) => [...x, r.id])}>{tx(U.sawToo)}</button> : null}
          </div>
        )) : <p className="dh-l dh-l2">{tx(U.none48)}</p>}</div>
        <p className="dh-when dh-gap">{tx(U.report)}</p>
        <p className="dh-l dh-l2">{th ? 'บอกสั้น ๆ ว่าเกิดอะไรขึ้นและที่ไหน รายงานจะหายไปเองใน 48 ชั่วโมง' : tx8('Say what happened and where. Reports disappear after 48 hours.')}</p>
        <textarea className="dh-in" rows={3} maxLength={160} value={sWhat} onChange={(e) => setSWhat(e.target.value)} placeholder={th ? 'เช่น มีคนบอกว่าวังปิดวันนี้ แล้วชวนขึ้นตุ๊กตุ๊ก' : tx8('e.g. A man said the palace is closed and waved over a tuk-tuk')} aria-label={th ? 'เกิดอะไรขึ้น' : tx8('What happened')} />
        <input className="dh-in" maxLength={80} value={sWhere} onChange={(e) => setSWhere(e.target.value)} placeholder={th ? 'ที่ไหน เช่น ท่าช้าง' : tx8('Where? e.g. Tha Chang pier')} aria-label={th ? 'ที่ไหน' : tx8('Where')} />
        <button type="button" className="dh-go" disabled={!ok} onClick={send}>{th ? 'ขึ้นเรดาร์' : tx8('Post to the radar')}</button>
        <p className="dh-fine">{th ? 'ห้ามใส่ชื่อ เบอร์โทร หรือรูปหน้าคน' : tx8('No names, phone numbers or faces.')}</p>
      </div>
    );
  };

  const localSheet = () => (
    <div className="dh-spb pad" lang={L}>
      <h3>{arriving ? tx(U.arrT) : tx(U.askLocal)}</h3>
      {test ? <p className="dh-who"><Faces names={SAMPLE_ONLINE} ring /><span>{th ? `ออนไลน์ ${SAMPLE_ONLINE.length} คน` : tx8("{0} online", SAMPLE_ONLINE.length)}</span><Sample /></p> : null}
      <p className="dh-l dh-l2">{th ? 'ถามคำถามสั้น ๆ สมาชิกกรุงเทพฯ ที่ยืนยันตัวตนแล้วจะตอบในแชต' : tx8('Ask a quick question. A verified Bangkok member answers in chat.')}</p>
      <div className="dh-qs">{ARRIVAL_QS.map((q, i) => <button key={i} type="button" className="dh-kind" onClick={() => setAsk(tx(q))}>{tx(q)}</button>)}</div>
      <textarea className="dh-in" rows={2} maxLength={200} value={ask} onChange={(e) => setAsk(e.target.value)} placeholder={th ? 'พิมพ์คำถามของคุณ' : tx8('Type your question')} aria-label={th ? 'คำถาม' : tx8('Your question')} />
      <button type="button" className="dh-go" disabled={ask.trim().length < 3} onClick={() => { const q = ask.trim(); setSel(''); setAsk(''); props.onAsk(q); }}>{th ? 'ส่งถึงคนท้องถิ่น' : tx8('Send to a local')}</button>
    </div>
  );

  /* ---------- page pieces (v2: full bleed, text on the picture, one line + one chip) ---------- */
  /** hazy days: three real indoor places (the app's own place photos), a full row; each opens Maps. Never a member's Reel poster. */
  const indoorRow = () => (
    <section className="dh-indoor" aria-label={tx(U.indoor)}>
      <h3 lang={L}>{tx(U.indoor)}</h3>
      <div className="dh-grid three">
        {INDOOR_PLACES.map((p) => (
          <a key={p.id} className="dh-tile dh-itile" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(p.maps)}`} target="_blank" rel="noopener noreferrer"
            aria-label={`${tx(p.name)} · ${tx(U.maps)}`} style={{ backgroundImage: `url('${img(p.photo)}')` }}>
            <span className="dh-tt" lang={L}>{tx(p.name)}</span>
          </a>
        ))}
      </div>
    </section>
  );

  const band = air ? airBand(air.pm) : null;
  const scamN = live.length;

  const sheetBody = sel === 'kit' ? <div className="dh-kitin"><TripKit {...props} onAskDeal={props.onAskDeal ? askDeal : undefined} onOpenDeal={(id) => setSel(id)} sheet /></div>
    : sel.startsWith('ev:') ? evSheet(sel.slice(3))
    : sel === 'air' ? airSheet() : sel === 'stay' ? staySheet()
    : sel === 'price' ? priceSheet() : sel === 'scam' ? scamSheet() : sel === 'local' ? localSheet()
    : dealSheet();

  const chip = (key: string, icon: JSX.Element | null, label: ReactNode, cls = '', rk = key) => (
    <button key={rk} type="button" data-k={key} className={`dh-chip ${cls}`} onClick={() => setSel(key)} lang={L}>{icon}{tx8(label)}</button>
  );

  /** one bookable row: title + exact price (+ tangible line) + Book; the link keeps the member's sub_id */
  const buyRow = (pr: Product, lead?: string) => (
    <div className="tp-buy" lang={L}>
      <span>{lead ? <small className="tp-lead">{tx8(lead)}</small> : null}{pr.tag ? <small className="tp-partner">{tx8(pr.tag)}</small> : null}<b>{tx(pr.title)}</b><em>{priceTxt(pr.price, th)}{pr.badges[0] && /below the|ถูกกว่า/.test(pr.badges[0].en + pr.badges[0].th) ? <small className="tp-save">{tx(pr.badges[0])}</small> : null}</em></span>
      <a className="tp-go" href={withSubId(pr.url, sub)} target="_blank" rel={pr.noCommission ? 'noopener noreferrer' : 'noopener noreferrer sponsored'} onClick={() => treasureTap(pr.id, pr.partner, 'buy')}>{tx(pr.book)}</a>
    </div>
  );
  const life = mode === 'life';
  const special = cat.special.ids.map((id) => PRODUCTS[id]).filter((p) => okProduct(p));
  const wallet = walletOf(cat, mode);
  /** m310 says which answers are still public; a pick whose item is already on screen above (wallet / special rail) goes last */
  const above = [...wallet.flatMap((w) => (w.items ? w.items.map((x) => x.id) : [w.id])), ...(life ? special.map((p) => p.id) : [])];
  const picksOk = LOCAL_PICKS.filter((p) => (!pickLive || p.answerId in pickLive) && okProduct(PRODUCTS[p.product]))
    .map((p, i) => ({ p, k: (above.includes(p.product) ? 100 : 0) + i })).sort((a, b) => a.k - b.k).map((x) => x.p);
  return (
    <div className="dh" id="dealsHome">
      <div className="dh-sky" aria-hidden="true" style={{ backgroundImage: `url('${img('media/trip/bkk-night.webp')}')` }} />
      <div className="dh-head">
        <h2 className="dh-top" lang={L}>{tx(U.top)}</h2>
        <button type="button" className="dh-sic" aria-label={tx(U.askLocal)} onClick={() => setSel('local')}><Ico d={I.chat} /></button>
      </div>
      {rv7 ? (
        /* revamp 7 Dec: the two sets as the round icon rail (the wallet grows from the tapped icon) */
        <>
        <div ref={trRailBox}>
        <IconRail id="trRail" cls="tr7" cur={mode} onPick={(m) => { trTap.current = true; setMode(m as TreasureMode); }}
          items={[{ id: 'life', label: r7('trLife'), icon: TR7_LIFE }, { id: 'visit', label: r7('trVisit'), icon: TR7_VISIT }]} />
        </div>
        {/* round 7 (founder): once the big icons scroll away, a compact pill switch sticks at the top (small icon + label); tap still switches */}
        <div className={tx8("tr7-pill{0}", trMini ? ' on' : '')} id="trPill" role="tablist" aria-hidden={!trMini}>
          {([['life', r7('trLife'), TR7_LIFE], ['visit', r7('trVisit'), TR7_VISIT]] as const).map(([k, lb, ic]) => (
            <button key={k} type="button" role="tab" tabIndex={trMini ? 0 : -1} aria-selected={mode === k} className={mode === k ? 'on' : ''} data-s={k}
              onClick={() => { trTap.current = true; setMode(k as TreasureMode); }}><i>{tx8(ic)}</i>{tx8(lb)}</button>
          ))}
        </div>
        </>
      ) : (
      <div className="tr-seg" role="group" aria-label={th ? 'เลือกชุด' : tx8('Choose a set')}>
        <button type="button" aria-pressed={life} onClick={() => setMode('life')} lang={L}>{tx(U.life)}</button>
        <button type="button" aria-pressed={!life} onClick={() => setMode('visit')} lang={L}>{tx(U.visit)}</button>
      </div>
      )}

      <div key={`g-${mode}`} className={rv7 && trTap.current ? 'rv7-grow' : ''} style={rv7 ? { ['--rv-o' as string]: mode === 'life' ? '50px' : '130px' } : undefined}>
      <TreasureWallet lang={props.lang} key={`w-${mode}`} th={th} sub={sub} img={img} cards={wallet} head={cat.sets[mode].head} />
      </div>

      <div className="dh-chips" role="list">
        {arriving && !life ? chip('local', <Ico d={I.chat} />, tx(U.askLocal), 'hot') : null}
        {air ? chip('air', <i className={`dh-dot ${band || 'moderate'}`} />, `PM2.5 ${air.pm}`) : null /* 5 Dec iPhone QA #36: no chip without a number */}
        {/* 4 Dec: without dates, "Add dates" opened the same Trip kit sheet as the Trip kit chip next to it: one chip now, so the row fits on a phone */}
        {!life && (stay.kind === 'in' || stay.kind === 'before') ? chip('stay', null,
          stay.kind === 'in' ? (th ? `วันที่ ${stay.day}/${STAY_DAYS}` : tx8("Day {0}/{1}", stay.day, STAY_DAYS)) : (th ? `อีก ${stay.days} วัน` : tx8("In {0} days", stay.days)),
          stay.kind === 'in' && stay.day >= NUDGE_FROM ? 'hot' : '', 'dates') : null}
        {!life ? chip('kit', null, r7('tripKit', nDone, actionable.length)) : null}
        {/* round 5 (Thai user test): under the switch each tool chip says what it does in a short second line */}
        {toolsOn ? chip('price', <Ico d={I.cam} />, rv7 ? <span className="dh-cl"><b>{r7('chFair')}</b><small>{r7('chFairS')}</small></span> : tx(U.fairChip), rv7 ? 'two' : '') : null}
        {toolsOn ? chip('scam', <Ico d={I.radar} />, rv7 ? <span className="dh-cl"><b>{r7('chScam')}</b><small>{scamN ? r7('chScamS', scamN) : r7('chScamS0')}</small></span>
          : scamN ? `${tx(U.scam)} · ${scamN}` : tx(U.scam), rv7 ? 'two' : '') : null}
      </div>

      {life && special.length ? (
        <section className="dh-sec" aria-label={tx(cat.special.head)}>
          <h3 lang={L}>{tx(cat.special.head)}</h3>
          <div className="dh-row">
            {special.map((pr) => (
              <div key={pr.id} className="tp-prod">
                <span className="tp-ph" style={{ backgroundImage: `url('${img(pr.photo)}')`, backgroundPosition: pr.pos || 'center' }} aria-hidden="true" />
                <p className="tp-sub" lang={L}>{tx(pr.unit)}</p>
                {buyRow(pr)}
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {picksOk.length ? (
        <section key={`p-${mode}`} className="dh-sec" aria-label={tx(U.picks)}>   {/* key: a fresh rail per set (scroll-snap would keep the old first card) */}
          <h3 lang={L}>{tx(U.picks)}</h3>
          <div className="dh-row">
            {picksOk.map((p) => {
              const pr = PRODUCTS[p.product]; if (!pr) return null;
              const face = pickLive?.[p.answerId] || '';
              return (
                <div key={p.answerId} className="tp-pick">
                  <span className="tp-ph" style={{ backgroundImage: `url('${img(p.photo || pr.photo)}')`, backgroundPosition: pr.pos || 'center' }} aria-hidden="true" />
                  <div className="tp-q" lang={L}>
                    <span className="tp-av" style={face ? { backgroundImage: `url('${face}')` } : undefined} aria-hidden="true">{face ? null : tx(p.name).slice(0, 1).toUpperCase()}</span>
                    <span><p>“{tx(p.quote)}”</p><small>{tx(p.name)}{!th && p.translated ? ` · ${tx(U.translated)}` : ''}</small></span>
                  </div>
                  {buyRow(pr)}
                </div>
              );
            })}
          </div>
        </section>
      ) : null}

      <section className="dh-sec" aria-label={life ? tx(U.weekend) : tx(U.week)}>
        <h3 lang={L}>{life ? tx(U.weekend) : tx(U.week)}</h3>
        <div className="dh-row ev" onScroll={(e) => setEvI(railIdx(e.currentTarget))}>
          {evs.map((e) => {
            const pair = cat.events.pair[e.id]; const pr = pair && okProduct(PRODUCTS[pair.product], false) ? PRODUCTS[pair.product] : undefined;   // a row, no photo needed
            return (
              <div key={e.id} className="tp-ev">
                <div className="dh-tile ev" style={{ backgroundImage: `url('${img(e.photo)}')` }}>
                  <button type="button" className="dh-open" aria-label={tx(e.title)} onClick={() => setSel('ev:' + e.id)} />
                  <span className="dh-pill" lang={L}>{e.on ? tx(U.onNow) : tx(e.when)}</span>
                  <span className="dh-tt" lang={L}>{tx(e.title)}</span>
                </div>
                {pr && pair ? buyRow(pr, tx(pair.lead)) : null}
              </div>
            );
          })}
        </div>
        <Dots n={evs.length} i={evI} />
      </section>

      {hazy ? indoorRow() : null}

      {/* round 13c (founder): the TAGTHAi Bangkok Pass (look a, full-width cinematic) right under the last curated rail, above the footer */}
      <section className="dh-sec dh-tag" id="trTagthai" aria-label={tx8("TAGTHAi")}>
        <TripFeature L={(en: string) => (V5_L[props.lang]?.[en] || KX_L[props.lang]?.[en] || en)} base={img('')} />
      </section>

      <p className="dh-foot" lang={L}>
        <span className="dh-sos"><a href="tel:1155">{th ? 'ตำรวจท่องเที่ยว 1155' : tx8('Tourist police 1155')}</a> · <a href="tel:1669">{th ? 'รถพยาบาล 1669' : tx8('Ambulance 1669')}</a></span>
        <span id="tripDisclosure">{tx(U.disc)}</span>
      </p>
      <details className="dh-credits"><summary>{th ? 'เครดิตภาพ' : tx8('Photo credits')}</summary>
        {PHOTO_CREDITS.map((c) => <a key={c.id} href={c.url} target="_blank" rel="noopener noreferrer">{tx8(c.who)} · {tx8(c.lic)}</a>)}
      </details>

      {sel ? (
        <div className="dh-bg" onClick={closeSheet}>
          <div className={`dh-sheet${sel === 'kit' ? ' dh-kitsheet' : ''}`} role="dialog" aria-modal="true" aria-label={sel === 'kit' ? tx(U.kit) : cur ? tx(cur.title) : tx(U.week)} onClick={(e) => e.stopPropagation()}>
            <span className="dh-grab" aria-hidden="true" />
            <button type="button" className="dh-x" aria-label={tx(U.close)} onClick={closeSheet}>×</button>
            {tx8(sheetBody)}
          </div>
        </div>
      ) : null}
      {toast ? <div className="dh-toast" role="status">{tx8(toast)}</div> : null}
    </div>
  );
}
