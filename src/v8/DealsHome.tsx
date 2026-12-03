/**
 * Deals tab, premium pass (3 Dec 2026, TEST SITE first).
 * Order: Bangkok-night header → "This week in Bangkok" (the one hero) → arrival-day "Ask a local now" (first day only) → Today strip
 * (air · drinks clock · day X of 30) → extension nudge (day 23+) → trip kit → indoor picks (hazy days) → locals' pick → deal rows by trip
 * stage → Ask Bangkok locals (is this price fair? · scam radar) → footer. One language at a time; no pink; gold = time and savings, blue = actions.
 * Facts and sources: dealsLocals.ts, tripKit.ts, dealsHome.ts. Sample rows (who's going, price checks, scam reports, locals online) show ONLY on
 * the test site, marked "Sample", until m295 is applied; production hides those three tools until then.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import './dealsHome.css';
import { TripKit, type TripKitProps } from './TripKit';
import { KIT, demoDates, demoHasDates, kitDemo, testHost, validDates, type KitCard, type Lt } from './tripKit';
import { CATS, ESIM_OPTS, HEROES, INDOOR_RE, PHOTO_CREDITS, PICK_FOR, SAMPLE_INDOOR, TILES, card, cleanCaption, cleanName, type Pick } from './dealsHome';
import {
  ARRIVAL_QS, NUDGE_FROM, QUOTE_KINDS, SAMPLE_CHECKS, SAMPLE_GOING, SAMPLE_ONLINE, SAMPLE_SCAMS, STAY_DAYS, agoTxt, airBad, airBand, arrivalWindow,
  drinksNow, eventsAhead, fetchAir, liveScams, scamFade, stayInfo, verdict, type Air, type Going, type PriceCheck, type QuoteKind, type ScamReport,
} from './dealsLocals';
import { FIXTURE_PICKS } from './dealsHomeFixture';
import { subIdFor, withSubId } from './affiliateSubId';
import { v5Coupons, v5EventGoing, v5EventGoingSet, v5LocalsPicks, type V5Coupon } from './v5Live';
import { signReelPaths } from './v5Reel';
import demoCoupons from './tripKitCoupons.json';

const U = {
  week: { en: 'This week in Bangkok', th: 'สัปดาห์นี้ในกรุงเทพฯ' },
  kit: { en: 'Your trip kit', th: 'ชุดทริปของคุณ' }, ready: { en: 'ready', th: 'พร้อมแล้ว' }, of: { en: 'of', th: 'จาก' },
  picks: { en: 'Locals’ pick', th: 'คนท้องถิ่นแนะนำ' },
  copy: { en: 'Copy', th: 'คัดลอก' }, copied: { en: 'Code copied', th: 'คัดลอกโค้ดแล้ว' }, code: { en: 'Code', th: 'โค้ด' },
  ask: { en: 'Ask a local if the price is fair', th: 'ถามคนไทยว่าราคานี้แฟร์ไหม' },
  gotit: { en: 'Got it', th: 'รับทราบ' }, soon: { en: 'Coming soon', th: 'เร็ว ๆ นี้' }, close: { en: 'Close', th: 'ปิด' },
  disc: { en: 'Kring may earn a commission. It never changes your price.', th: 'กริ๊ง! อาจได้ค่าคอมมิชชัน ราคาของคุณไม่เปลี่ยน' },
  reel: { en: 'Open the Reel', th: 'เปิดรีล' },
  sample: { en: 'Sample', th: 'ตัวอย่าง' },
  // this week
  onNow: { en: 'On now', th: 'กำลังจัด' }, going: { en: 'I’m going', th: 'ฉันจะไป' }, goingOn: { en: 'You’re going', th: 'คุณจะไป' },
  details: { en: 'See the details', th: 'ดูรายละเอียด' },
  // today
  airL: { en: 'Air today', th: 'อากาศวันนี้' }, drinkL: { en: 'Drinks', th: 'เวลาดื่ม' }, stayL: { en: 'Your stay', th: 'วันพัก' },
  // tools
  tools: { en: 'Ask Bangkok locals', th: 'ถามคนกรุงเทพฯ' },
  fair: { en: 'Is this price fair?', th: 'ราคานี้แฟร์ไหม?' },
  fairSub: { en: 'Snap a taxi, tuk-tuk or tailor quote. Bangkok locals tell you if it’s fair or too high.', th: 'ถ่ายรูปราคาแท็กซี่ ตุ๊กตุ๊ก หรือร้านตัดสูท ให้คนกรุงเทพฯ ช่วยดูว่าแฟร์หรือแพงไป' },
  scam: { en: 'Scam radar', th: 'เรดาร์กลโกง' }, scamSub: { en: 'Reported by members · gone after 48 hours', th: 'สมาชิกแจ้งเข้ามา · หายไปเองใน 48 ชั่วโมง' },
  report: { en: 'Report a scam', th: 'แจ้งกลโกง' }, sawToo: { en: 'I saw this too', th: 'ฉันเจอเหมือนกัน' },
  none48: { en: 'No reports in the last 48 hours.', th: 'ไม่มีรายงานใน 48 ชั่วโมงที่ผ่านมา' },
  // arrival
  arrT: { en: 'Just landed? Ask a local now', th: 'เพิ่งถึง? ถามคนท้องถิ่นได้เลย' },
  arrS: { en: 'Verified Bangkok members online', th: 'สมาชิกกรุงเทพฯ ที่ยืนยันตัวตนแล้ว ออนไลน์อยู่' },
  indoor: { en: 'Hazy today: indoor picks', th: 'ฝุ่นเยอะวันนี้: ที่เที่ยวในร่ม' },
} satisfies Record<string, Lt>;

export interface DealsHomeProps extends TripKitProps { onOpenPost: (id: string) => void }
const fmtD = (s: string, th: boolean) => { try { return new Date(s + 'T00:00:00Z').toLocaleDateString(th ? 'th-TH' : 'en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }); } catch { return s; } };
const lsGet = (k: string): string | null => { try { return localStorage.getItem(k); } catch { return null; } };
const lsSet = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } };
const baht = (n: number) => `฿${n.toLocaleString('en-US')}`;

const Ico = ({ d }: { d: JSX.Element }) => <svg viewBox="0 0 24 24" aria-hidden="true">{d}</svg>;
const I = {
  cam: <><path d="M4 8.5A1.5 1.5 0 0 1 5.5 7h2l1.4-2h6.2L16.5 7h2A1.5 1.5 0 0 1 20 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 17.5Z" /><circle cx="12" cy="13" r="3.5" /></>,
  radar: <><circle cx="12" cy="12" r="8.5" /><circle cx="12" cy="12" r="4.5" /><path d="M12 12l5-5" /></>,
  chat: <><path d="M5 5.5h14a1.5 1.5 0 0 1 1.5 1.5v8a1.5 1.5 0 0 1-1.5 1.5H10l-4.5 3v-3H5A1.5 1.5 0 0 1 3.5 15V7A1.5 1.5 0 0 1 5 5.5Z" /></>,
  chev: <path d="M9.5 6l6 6-6 6" />,
  check: <path d="M5 12.5l4.5 4.5L19 7.5" />,
};

export function DealsHome(props: DealsHomeProps) {
  const th = props.lang === 'th';
  const tx = (x: Lt) => (th ? x.th : x.en);
  const L = th ? 'th' : undefined;
  const demo = kitDemo();
  const test = testHost();
  const base = (import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL || '/app/';
  const img = (p: string) => `${base}${p}`;
  const sub = subIdFor(props.memberNo);
  const [coupons, setCoupons] = useState<V5Coupon[]>([]);
  const [picks, setPicks] = useState<Pick[]>([]);
  const [avatar, setAvatar] = useState<Record<string, string>>({});
  const [sel, setSel] = useState('');            // deal id, or ev:<id> · air · drinks · stay · price · scam · local · kit
  const [badAv, setBadAv] = useState(false);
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
  const toolsOn = test;   // until m295 is applied: price check, scam radar and who's-going are test-site only

  useEffect(() => { const t = setInterval(() => setNow(new Date()), 60e3); return () => clearInterval(t); }, []);
  useEffect(() => {
    let on = true;
    const ac = typeof AbortController !== 'undefined' ? new AbortController() : undefined;
    const kair = test ? Number(new URLSearchParams(location.search).get('kair')) : NaN;   // test switch: force a PM2.5 value
    if (Number.isFinite(kair) && kair > 0) setAir({ pm: kair, src: 'model', at: '' });
    else void fetchAir(ac?.signal).then((a) => { if (on) setAir(a); });
    void v5Coupons().then((r) => { if (on) setCoupons(r.length || !test ? r : (demoCoupons as unknown as Partial<V5Coupon>[]).map((c, i) => ({ id: 'd' + i, source_url: null, verified_at: null, expires_on: null, conditions_en: '', ...c }) as V5Coupon)); });
    void (props.signedIn ? v5LocalsPicks() : Promise.resolve([] as Pick[])).then(async (r) => {
      const rows = r.length ? r : test ? FIXTURE_PICKS : [];
      if (!on) return; setPicks(rows);
      const paths = rows.map((p) => p.poster_path || '').filter(Boolean);
      if (paths.length) { try { const s = await signReelPaths(paths); if (on) setAvatar(s); } catch { /* no face: the initial shows instead */ } }
    });
    if (props.signedIn) void v5EventGoing(eventsAhead().map((e) => e.id)).then((r) => { if (on && r.length) { setGoing(r); setMine(r.filter((g) => g.me).map((g) => g.event_id)); } });
    return () => { on = false; ac?.abort(); };
  }, [props.signedIn, demo, test]);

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
  const drinks = drinksNow(now);
  const arriving = arrivalWindow(dates, now);
  const hazy = airBad(air?.pm ?? null);
  const evs = eventsAhead(now);

  const codeOf = (c: KitCard): string => { const k = (c.codes || [])[0]; if (!k?.code) return ''; return coupons.some((r) => r.provider === k.provider && r.service_key === k.service_key && r.code === k.code) ? k.code : ''; };
  const flash = (m: string) => { setToast(m); if (tt.current) clearTimeout(tt.current); tt.current = setTimeout(() => setToast(''), 2000); };
  const copy = (code: string) => { try { void navigator.clipboard?.writeText(code); } catch { /* shown on screen anyway */ } flash(tx(U.copied)); };
  const closeSheet = () => { if (sel === 'kit') setTick((n) => n + 1); setSel(''); };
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
    flash(on ? (th ? 'บันทึกแล้ว เจอกันที่งาน' : 'Saved. See you there') : (th ? 'ยกเลิกแล้ว' : 'Removed'));
  };
  const whoTxt = (id: string) => {
    const g = goingOf(id); const n = (g?.n || 0) + (mine.includes(id) && !g?.me ? 1 : 0);
    if (!n) return '';
    return th ? `จากกริ๊ง! ไป ${n} คน` : `${n} from Kring going`;
  };
  const Faces = ({ names, ring }: { names: string[]; ring?: boolean }) => (
    <span className={`dh-faces${ring ? ' ring' : ''}`} aria-hidden="true">{names.slice(0, 3).map((n, i) => <i key={i}>{n}</i>)}</span>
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
          {code ? <button type="button" className="dh-code" onClick={() => copy(code)}><b>{code}</b><span>{tx(U.copy)}</span></button> : null}
          {cur.id === 'esim' ? (
            <div className="dh-opts">
              {ESIM_OPTS.map((o) => (
                <div key={o.name} className="dh-opt">
                  <span><b>{o.name}</b><small>{tx(o.sub)}</small></span>
                  <a className="dh-go sm" href={withSubId(o.url, sub)} target="_blank" rel="noopener noreferrer sponsored">{tx(o.label)}</a>
                </div>
              ))}
            </div>
          ) : null}
          <div className="dh-ctas">
            {cur.soon ? <span className="dh-soon">{tx(U.soon)}</span>
              : cur.id === 'esim' ? null
              : cur.cta ? <a className="dh-go" href={link} target="_blank" rel={cur.cta.affiliate ? 'noopener noreferrer sponsored' : 'noopener noreferrer'}>{tx(cur.cta.label)}</a>
              : <button type="button" className="dh-go ghost" onClick={closeSheet}>{tx(U.gotit)}</button>}
            {cur.ask ? <button type="button" className="dh-ask" onClick={() => { closeSheet(); props.onAsk(tx(cur.ask!)); }}>{tx(U.ask)}</button> : null}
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
          <h3 className="dh-serif">{tx(e.title)}</h3>
          <p className="dh-l dh-l2">{tx(e.where)}</p>
          {toolsOn && (g || isMine) ? <p className="dh-who"><Faces names={g?.names || []} ring /><span>{whoTxt(e.id)}</span><Sample /></p> : null}
          <div className="dh-ctas">
            {toolsOn ? <button type="button" className={`dh-go${isMine ? ' gold' : ''}`} aria-pressed={isMine} onClick={() => toggleGoing(e.id)}>{isMine ? <>{tx(U.goingOn)} <Ico d={I.check} /></> : tx(U.going)}</button> : null}
            <a className="dh-ask" href={e.src} target="_blank" rel="noopener noreferrer">{tx(U.details)}</a>
          </div>
        </div>
      </>
    );
  };

  const src = (href: string, label: string) => <a className="dh-src" href={href} target="_blank" rel="noopener noreferrer">{th ? `ที่มา: ${label}` : `Source: ${label}`}</a>;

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
          <p className="dh-big"><i className={`dh-dot ${band}`} />PM2.5 {air.pm}<small> µg/m³</small></p>
          <p className="dh-l">{tx(bandTxt[band!])}</p>
          <p className="dh-l dh-l2">{th ? 'ค่ามาตรฐานของไทยคือ 37.5 µg/m³ เฉลี่ย 24 ชั่วโมง' : 'Thailand’s limit is 37.5 µg/m³ over 24 hours.'}</p>
          <p className="dh-l dh-l2">{air.src === 'air4thai' ? (th ? 'จากสถานีตรวจวัด Air4Thai' : 'From an Air4Thai station.') : (th ? 'ค่าประมาณจากแบบจำลองสำหรับใจกลางกรุงเทพฯ (Open-Meteo, CAMS)' : 'A model estimate for central Bangkok (Open-Meteo, CAMS).')}</p>
        </> : <>
          <p className="dh-big">{th ? 'เช็กก่อนออกไป' : 'Check before you go'}</p>
          <p className="dh-l">{th ? 'ธันวาคมถึงมกราคมเป็นช่วงฝุ่น PM2.5 ในกรุงเทพฯ บางวันเกินค่ามาตรฐาน ดูค่าล่าสุดใน Air4Thai ก่อนเดินไกล' : 'December to January is haze season in Bangkok, and some days go over the safe limit. Check Air4Thai before a long walk.'}</p>
          <a className="dh-go ghost" href="https://air4thai.pcd.go.th/webV3/" target="_blank" rel="noopener noreferrer">{th ? 'เปิด Air4Thai' : 'Open Air4Thai'}</a>
        </>}
        {hazy ? indoorRow(true) : null}
        {src('https://www.nationthailand.com/news/general/40074128', 'Nation Thailand')}
      </div>
    );
  };

  const drinksSheet = () => (
    <div className="dh-spb pad" lang={L}>
      <p className="dh-when">{tx(U.drinkL)}</p>
      <p className="dh-big"><i className={`dh-dot ${drinks.ok ? 'good' : 'moderate'}`} />{drinks.ok ? (th ? `ดื่มได้ถึง ${drinks.until === '00:00' ? 'เที่ยงคืน' : drinks.until}` : `Drinks OK until ${drinks.until === '00:00' ? 'midnight' : drinks.until}`) : (th ? `ดื่มได้ตั้งแต่ ${drinks.from}` : `Drinks from ${drinks.from}`)}</p>
      <p className="dh-l">{th ? 'กฎหมายไทย: ห้ามดื่มในร้านอาหารและสถานประกอบการช่วงเที่ยงคืนถึง 11:00 และ 14:00 ถึง 17:00 ลูกค้าอาจถูกปรับสูงสุด ฿10,000' : 'Thai law: no drinking in restaurants and other shops from midnight to 11:00 and from 14:00 to 17:00. Customers can be fined up to ฿10,000.'}</p>
      <p className="dh-l dh-l2">{th ? 'เวลาตามเวลากรุงเทพฯ' : 'Times are Bangkok time.'}</p>
      {src('https://www.nationthailand.com/news/general/40058091', 'Nation Thailand')}
    </div>
  );

  const staySheet = () => (
    <div className="dh-spb pad" lang={L}>
      <p className="dh-when">{tx(U.stayL)}</p>
      {stay.kind === 'in' ? <p className="dh-big dh-serif">{th ? `วันที่ ${stay.day} จาก ${STAY_DAYS}` : `Day ${stay.day} of ${STAY_DAYS}`}</p>
        : stay.kind === 'before' ? <p className="dh-big dh-serif">{th ? `อีก ${stay.days} วันถึงกรุงเทพฯ` : `Bangkok in ${stay.days} days`}</p>
        : <p className="dh-big dh-serif">{th ? 'ใส่วันเดินทาง' : 'Add your dates'}</p>}
      <p className="dh-l">{th ? 'ตั้งแต่ 15 ก.ย. 2026 ผู้มาเยือนส่วนใหญ่อยู่ไทยได้ 30 วันโดยไม่ต้องใช้วีซ่า' : 'Since 15 Sep 2026 most visitors get 30 days in Thailand without a visa.'}</p>
      <p className="dh-l dh-l2">{th ? 'อยากอยู่ต่อ? ขอขยายได้อีก 30 วันหนึ่งครั้งที่ตรวจคนเข้าเมือง ค่าธรรมเนียม ฿1,900 ใช้แบบฟอร์ม ตม.7 พาสปอร์ต และรูปถ่าย 1 ใบ เช็กกฎของพาสปอร์ตคุณก่อน' : 'Want more time? One 30-day extension at immigration: ฿1,900, form TM.7, your passport and 1 photo. Check the rules for your passport first.'}</p>
      <button type="button" className="dh-go ghost" onClick={() => setSel('kit')}>{stay.kind === 'none' ? (th ? 'ใส่วันเดินทาง' : 'Add trip dates') : (th ? 'เปลี่ยนวันเดินทาง' : 'Change trip dates')}</button>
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
      flash(th ? 'ส่งให้คนกรุงเทพฯ แล้ว' : 'Sent to Bangkok locals');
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
          <span>{qPhoto ? (th ? 'เปลี่ยนรูป' : 'Change photo') : (th ? 'ถ่ายรูปป้ายราคาหรือใบเสนอราคา' : 'Snap the price or the quote')}</span>
          <input type="file" accept="image/*" capture="environment" onChange={(e) => { const f = e.target.files?.[0]; if (f) { try { setQPhoto(URL.createObjectURL(f)); } catch { /* no preview */ } } }} />
        </label>
        <input className="dh-in" value={qWhat} maxLength={120} onChange={(e) => setQWhat(e.target.value)} placeholder={th ? 'เช่น ตุ๊กตุ๊ก ข้าวสาร ไป ไอคอนสยาม' : 'e.g. Tuk-tuk, Khao San to Iconsiam'} aria-label={th ? 'ราคานี้สำหรับอะไร' : 'What is the quote for'} />
        <div className="dh-thb"><span>฿</span><input className="dh-in" inputMode="numeric" value={qThb} maxLength={7} onChange={(e) => setQThb(e.target.value)} placeholder={th ? 'ราคาที่เขาบอก' : 'Price they asked'} aria-label={th ? 'ราคา' : 'Price in baht'} /></div>
        <button type="button" className="dh-go" disabled={!ok} onClick={send}>{th ? 'ถามคนกรุงเทพฯ' : 'Ask Bangkok locals'}</button>
        <p className="dh-fine">{th ? 'อย่าใส่เบอร์โทรหรือชื่อร้านในรูป' : 'Leave phone numbers and faces out of the photo.'}</p>
      </div>
    );
  };

  const scamSheet = () => {
    const ok = sWhat.trim().length >= 5 && sWhere.trim().length >= 2;
    const send = () => {
      if (!ok) return;
      setScams((r) => [{ id: 'm' + Date.now(), what: { en: sWhat.trim(), th: sWhat.trim() }, where: { en: sWhere.trim(), th: sWhere.trim() }, at: Date.now(), confirms: 0 }, ...r]);
      setSWhat(''); setSWhere(''); setSel('');
      flash(th ? 'ขึ้นเรดาร์แล้ว รอคนท้องถิ่นยืนยัน' : 'On the radar. Locals will confirm it');
    };
    return (
      <div className="dh-spb pad" lang={L}>
        <h3>{tx(U.report)}</h3>
        <p className="dh-l dh-l2">{th ? 'บอกสั้น ๆ ว่าเกิดอะไรขึ้นและที่ไหน รายงานจะหายไปเองใน 48 ชั่วโมง' : 'Say what happened and where. Reports disappear after 48 hours.'}</p>
        <textarea className="dh-in" rows={3} maxLength={160} value={sWhat} onChange={(e) => setSWhat(e.target.value)} placeholder={th ? 'เช่น มีคนบอกว่าวังปิดวันนี้ แล้วชวนขึ้นตุ๊กตุ๊ก' : 'e.g. A man said the palace is closed and waved over a tuk-tuk'} aria-label={th ? 'เกิดอะไรขึ้น' : 'What happened'} />
        <input className="dh-in" maxLength={80} value={sWhere} onChange={(e) => setSWhere(e.target.value)} placeholder={th ? 'ที่ไหน เช่น ท่าช้าง' : 'Where? e.g. Tha Chang pier'} aria-label={th ? 'ที่ไหน' : 'Where'} />
        <button type="button" className="dh-go" disabled={!ok} onClick={send}>{th ? 'ขึ้นเรดาร์' : 'Post to the radar'}</button>
        <p className="dh-fine">{th ? 'ห้ามใส่ชื่อ เบอร์โทร หรือรูปหน้าคน' : 'No names, phone numbers or faces.'}</p>
      </div>
    );
  };

  const localSheet = () => (
    <div className="dh-spb pad" lang={L}>
      <h3>{tx(U.arrT)}</h3>
      <p className="dh-who"><Faces names={SAMPLE_ONLINE} ring /><span>{th ? `ออนไลน์ ${SAMPLE_ONLINE.length} คน` : `${SAMPLE_ONLINE.length} online`}</span><Sample /></p>
      <p className="dh-l dh-l2">{th ? 'ถามคำถามสั้น ๆ สมาชิกกรุงเทพฯ ที่ยืนยันตัวตนแล้วจะตอบในแชต' : 'Ask a quick question. A verified Bangkok member answers in chat.'}</p>
      <div className="dh-qs">{ARRIVAL_QS.map((q, i) => <button key={i} type="button" className="dh-kind" onClick={() => setAsk(tx(q))}>{tx(q)}</button>)}</div>
      <textarea className="dh-in" rows={2} maxLength={200} value={ask} onChange={(e) => setAsk(e.target.value)} placeholder={th ? 'พิมพ์คำถามของคุณ' : 'Type your question'} aria-label={th ? 'คำถาม' : 'Your question'} />
      <button type="button" className="dh-go" disabled={ask.trim().length < 3} onClick={() => { const q = ask.trim(); setSel(''); setAsk(''); props.onAsk(q); }}>{th ? 'ส่งถึงคนท้องถิ่น' : 'Send to a local'}</button>
    </div>
  );

  /* ---------- page pieces ---------- */
  const indoorPicks = picks.filter((p) => INDOOR_RE.test(p.place_en));
  const indoorRow = (inSheet = false) => {
    const real = indoorPicks.slice(0, 4);
    if (!real.length && !test) return null;
    return (
      <section className={`dh-indoor${inSheet ? ' in' : ''}`} aria-label={tx(U.indoor)}>
        <h3 lang={L}>{tx(U.indoor)} {real.length ? null : <Sample />}</h3>
        <div className="dh-row">
          {real.length ? real.map((p) => (
            <button key={p.post_id} type="button" className="dh-tile" onClick={() => props.onOpenPost(p.post_id)}>
              <span className="dh-tph" style={{ backgroundImage: p.poster_path && avatar[p.poster_path] ? `url('${avatar[p.poster_path]}')` : undefined }} />
              <span className="dh-tt">{p.place_en}</span><span className="dh-tm">{th ? `รีลของ ${cleanName(p.first_name)}` : `${cleanName(p.first_name)}’s Reel`}</span>
            </button>
          )) : SAMPLE_INDOOR.map((p) => (
            <div key={p.id} className="dh-tile"><span className="dh-tph" style={{ backgroundImage: `url('${img(p.photo)}')` }} /><span className="dh-tt" lang={L}>{tx(p.name)}</span></div>
          ))}
        </div>
      </section>
    );
  };

  const pick = picks.find((p) => PICK_FOR.some((m) => m.re.test(p.place_en)));
  const pickTile = pick ? PICK_FOR.find((m) => m.re.test(pick.place_en))?.tile || '' : '';
  const pickCard = pickTile ? card(pickTile) : undefined;
  const nowTxt = (() => { try { const o = { timeZone: 'Asia/Bangkok' } as const; return `${now.toLocaleDateString(th ? 'th-TH' : 'en-GB', { ...o, weekday: 'long', day: 'numeric', month: 'long' })} · ${now.toLocaleTimeString('en-GB', { ...o, hour: '2-digit', minute: '2-digit', hour12: false })}`; } catch { return ''; } })();
  const band = air ? airBand(air.pm) : null;
  const airTxt: Record<string, Lt> = { good: { en: 'Clear', th: 'อากาศดี' }, moderate: { en: 'Okay', th: 'พอใช้' }, high: { en: 'Hazy, go indoors', th: 'ฝุ่นสูง อยู่ในร่ม' }, veryhigh: { en: 'Very hazy', th: 'ฝุ่นสูงมาก' } };
  const live = liveScams(scams, now.getTime());

  const sheetBody = sel === 'kit' ? <div className="dh-kitin"><TripKit {...props} sheet /></div>
    : sel.startsWith('ev:') ? evSheet(sel.slice(3))
    : sel === 'air' ? airSheet() : sel === 'drinks' ? drinksSheet() : sel === 'stay' ? staySheet()
    : sel === 'price' ? priceSheet() : sel === 'scam' ? scamSheet() : sel === 'local' ? localSheet()
    : dealSheet();

  return (
    <div className="dh" id="dealsHome">
      <div className="dh-sky" aria-hidden="true" style={{ backgroundImage: `url('${img('media/trip/bkk-night.webp')}')` }} />
      <header className="dh-head" lang={L}>
        <p className="dh-now">{nowTxt}</p>
        <h2 className="dh-serif">{tx(U.week)}</h2>
      </header>

      <div className="dh-ev" role="list" aria-label={tx(U.week)}>
        {evs.map((e) => {
          const isMine = mine.includes(e.id); const g = goingOf(e.id);
          return (
            <div key={e.id} role="listitem" className="dh-ec" style={{ backgroundImage: `linear-gradient(180deg, rgba(11,10,18,0) 34%, rgba(11,10,18,.55) 62%, rgba(11,10,18,.94) 100%), url('${img(e.photo)}')` }}>
              <button type="button" className="dh-open" aria-label={tx(e.title)} onClick={() => setSel('ev:' + e.id)} />
              <span className="dh-when" lang={L}>{e.on ? `${tx(U.onNow)} · ` : ''}{tx(e.when)}</span>
              <span className="dh-et dh-serif" lang={L}>{tx(e.title)}</span>
              <span className="dh-ew" lang={L}>{tx(e.where)}</span>
              {toolsOn ? (
                <span className="dh-ef">
                  <span className="dh-who" lang={L}>{g ? <Faces names={g.names} /> : null}<span>{whoTxt(e.id)}</span></span>
                  <button type="button" className={`dh-gb${isMine ? ' on' : ''}`} aria-pressed={isMine} onClick={() => toggleGoing(e.id)} lang={L}>{isMine ? <>{tx(U.goingOn)} <Ico d={I.check} /></> : tx(U.going)}</button>
                </span>
              ) : null}
            </div>
          );
        })}
      </div>

      {arriving ? (
        <button type="button" className="dh-arr" onClick={() => setSel('local')} lang={L}>
          <Faces names={SAMPLE_ONLINE} ring />
          <span className="dh-arrt"><b>{tx(U.arrT)}</b><span>{tx(U.arrS)} · {SAMPLE_ONLINE.length}</span></span>
          <span className="dh-chev"><Ico d={I.chev} /></span>
        </button>
      ) : null}

      <div className="dh-today" lang={L}>
        <button type="button" className="dh-tc" onClick={() => setSel('air')}>
          <span className="dh-tl">{tx(U.airL)}</span>
          {air ? <><b><i className={`dh-dot ${band}`} />PM2.5 {air.pm}</b><span className="dh-ts">{tx(airTxt[band!])}</span></>
            : <><b>{air === undefined ? '…' : (th ? 'เช็กก่อนออก' : 'Check first')}</b><span className="dh-ts">{th ? 'ช่วงฝุ่น PM2.5' : 'Haze season'}</span></>}
        </button>
        <button type="button" className="dh-tc" onClick={() => setSel('drinks')}>
          <span className="dh-tl">{tx(U.drinkL)}</span>
          <b><i className={`dh-dot ${drinks.ok ? 'good' : 'moderate'}`} />{drinks.ok ? (th ? 'ดื่มได้' : 'OK now') : (th ? `ตั้งแต่ ${drinks.from}` : `From ${drinks.from}`)}</b>
          <span className="dh-ts">{drinks.ok ? (th ? `ถึง ${drinks.until === '00:00' ? 'เที่ยงคืน' : drinks.until}` : `until ${drinks.until === '00:00' ? 'midnight' : drinks.until}`) : (th ? 'ตามกฎหมาย' : 'by Thai law')}</span>
        </button>
        <button type="button" className="dh-tc" onClick={() => setSel(stay.kind === 'none' || stay.kind === 'past' ? 'kit' : 'stay')}>
          <span className="dh-tl">{tx(U.stayL)}</span>
          {stay.kind === 'in' ? <><b className="gold">{th ? `วันที่ ${stay.day}/${STAY_DAYS}` : `Day ${stay.day} of ${STAY_DAYS}`}</b><span className="dh-ts">{th ? 'ฟรีวีซ่า 30 วัน' : 'visa-free days'}</span></>
            : stay.kind === 'before' ? <><b>{th ? `อีก ${stay.days} วัน` : `In ${stay.days} days`}</b><span className="dh-ts">{dates ? `${fmtD(dates.arrive, th)} – ${fmtD(dates.depart, th)}` : ''}</span></>
            : <><b>{th ? 'ใส่วันที่' : 'Add dates'}</b><span className="dh-ts">{th ? 'นับวันพักให้' : 'we count the days'}</span></>}
        </button>
      </div>

      {stay.kind === 'in' && stay.day >= NUDGE_FROM ? (
        <button type="button" className="dh-nudge" onClick={() => setSel('stay')} lang={L}>
          <b>{th ? 'อยากอยู่ต่อ?' : 'Want more time?'}</b> {th ? 'ขอขยายอีก 30 วันได้หนึ่งครั้งที่ตรวจคนเข้าเมือง · ฿1,900 · แบบฟอร์ม ตม.7 พาสปอร์ต รูปถ่าย 1 ใบ' : 'One 30-day extension at immigration · ฿1,900 · form TM.7, passport, 1 photo'}
          <small>{th ? 'สำหรับผู้มาเยือนส่วนใหญ่ เช็กกฎของพาสปอร์ตคุณ' : 'For most visitors. Check the rules for your passport.'}</small>
        </button>
      ) : null}

      <button type="button" className="dh-kit" onClick={() => setSel('kit')} lang={L}>
        <span className="dh-kt"><b>{tx(U.kit)}</b><span>{nDone} {tx(U.of)} {actionable.length} {tx(U.ready)}{dates ? ` · ${fmtD(dates.arrive, th)} – ${fmtD(dates.depart, th)}` : ''}</span></span>
        <span className="dh-chev"><Ico d={I.chev} /></span>
        <i className="dh-kbar" aria-hidden="true"><u style={{ width: `${Math.round((nDone / actionable.length) * 100)}%` }} /></i>
      </button>

      {hazy ? indoorRow() : null}

      {pick && pickCard ? (
        <section className="dh-pick" aria-label={tx(U.picks)}>
          <h3 lang={L}>{tx(U.picks)}</h3>
          <div className="dh-pk" lang={L}>
            <button type="button" className="dh-av" aria-label={tx(U.reel)} onClick={() => props.onOpenPost(pick.post_id)}>
              {pick.poster_path && avatar[pick.poster_path] && !badAv ? <img src={avatar[pick.poster_path]} alt="" onError={() => setBadAv(true)} /> : <span>{(cleanName(pick.first_name) || 'K').slice(0, 1).toUpperCase()}</span>}
            </button>
            <button type="button" className="dh-pt" onClick={() => setSel(pickCard.id)}>
              <b>{tx(pickCard.title)}</b>
              <span>{th ? (cleanCaption(pick.caption) || `เห็นในรีลของ ${cleanName(pick.first_name)}`) : `Seen in ${cleanName(pick.first_name)}’s Reel at ${pick.place_en}`}</span>
            </button>
          </div>
        </section>
      ) : null}

      {CATS.map((c) => (
        <section key={c.id} className="dh-cat" data-cat={c.id}>
          <h3 lang={L}>{tx(c.title)}</h3>
          <div className="dh-row">
            {TILES.filter((t) => t.cat === c.id).map((t) => {
              const k = card(t.id); if (!k) return null; const code = codeOf(k); const h = heroOf(t.id);
              return (
                <div key={t.id} className="dh-tile">
                  <button type="button" className="dh-open" aria-label={tx(k.title)} onClick={() => setSel(t.id)} />
                  <span className="dh-tph" style={{ backgroundImage: `url('${img(t.photo)}')` }} />
                  <span className="dh-tt" lang={L}>{tx(t.title || k.title)}</span>
                  <span className="dh-tm" lang={L}>{h?.old ? <><b>{tx(h.now)}</b> <s>{tx(h.old)}</s></> : tx(t.chip)}</span>
                  {code ? <button type="button" className="dh-tcode" onClick={() => copy(code)} aria-label={`${tx(U.copy)} ${code}`}>{tx(U.code)} {code}</button> : null}
                </div>
              );
            })}
          </div>
        </section>
      ))}

      {toolsOn ? (
        <section className="dh-tools" aria-label={tx(U.tools)}>
          <h3 lang={L}>{tx(U.tools)}</h3>
          <div className="dh-card" lang={L}>
            <button type="button" className="dh-ch" onClick={() => setSel('price')}>
              <span className="dh-ic"><Ico d={I.cam} /></span>
              <span className="dh-cht"><b>{tx(U.fair)}</b><span>{tx(U.fairSub)}</span></span>
              <span className="dh-chev"><Ico d={I.chev} /></span>
            </button>
            {checks.slice(0, 3).map((c) => {
              const v = verdict(c); const n = v === 'fair' ? c.fair : c.high;
              return (
                <div key={c.id} className="dh-crow">
                  <span className="dh-crw"><b>{tx(c.what)}</b><span>{baht(c.thb)} · {agoTxt(c.at, th, now.getTime())}</span></span>
                  <span className={`dh-v ${v}`}>{v === 'wait' ? (th ? 'รอคนตอบ' : 'Waiting') : v === 'fair' ? (th ? `แฟร์ · ${n} คน` : `Fair · ${n} locals`) : (th ? `แพงไป · ${n} คน` : `Too high · ${n} locals`)}</span>
                </div>
              );
            })}
            {checks.length ? <p className="dh-cfoot"><Sample /></p> : null}
          </div>

          <div className="dh-card" lang={L}>
            <div className="dh-ch static">
              <span className="dh-ic"><Ico d={I.radar} /></span>
              <span className="dh-cht"><b>{tx(U.scam)}</b><span>{tx(U.scamSub)}</span></span>
            </div>
            {live.length ? live.slice(0, 4).map((r) => (
              <div key={r.id} className="dh-crow scam" style={{ opacity: 0.45 + 0.55 * scamFade(r.at, now.getTime()) }}>
                <span className="dh-crw"><b>{tx(r.what)}</b><span>{tx(r.where)} · {agoTxt(r.at, th, now.getTime())}{r.confirms ? ` · ${th ? `คนท้องถิ่นยืนยัน ${r.confirms + (seen.includes(r.id) ? 1 : 0)} คน` : `${r.confirms + (seen.includes(r.id) ? 1 : 0)} locals confirm`}` : ''}</span></span>
                {(props.isLocal || demo === 'local') && !seen.includes(r.id) ? <button type="button" className="dh-saw" onClick={() => setSeen((s) => [...s, r.id])}>{tx(U.sawToo)}</button> : null}
              </div>
            )) : <p className="dh-l dh-l2 dh-empty">{tx(U.none48)}</p>}
            <p className="dh-cfoot"><button type="button" className="dh-ask inline" onClick={() => setSel('scam')}>{tx(U.report)}</button><Sample /></p>
          </div>
        </section>
      ) : null}

      <p className="dh-foot" lang={L}>
        <span className="dh-sos"><a href="tel:1155">{th ? 'ตำรวจท่องเที่ยว 1155' : 'Tourist police 1155'}</a> · <a href="tel:1669">{th ? 'รถพยาบาล 1669' : 'Ambulance 1669'}</a></span>
        <span id="tripDisclosure">{tx(U.disc)}</span>
      </p>
      <details className="dh-credits"><summary>{th ? 'เครดิตภาพ' : 'Photo credits'}</summary>
        {PHOTO_CREDITS.map((c) => <a key={c.id} href={c.url} target="_blank" rel="noopener noreferrer">{c.who} · {c.lic}</a>)}
      </details>

      {sel ? (
        <div className="dh-bg" onClick={closeSheet}>
          <div className={`dh-sheet${sel === 'kit' ? ' dh-kitsheet' : ''}`} role="dialog" aria-modal="true" aria-label={sel === 'kit' ? tx(U.kit) : cur ? tx(cur.title) : tx(U.week)} onClick={(e) => e.stopPropagation()}>
            <span className="dh-grab" aria-hidden="true" />
            <button type="button" className="dh-x" aria-label={tx(U.close)} onClick={closeSheet}>×</button>
            {sheetBody}
          </div>
        </div>
      ) : null}
      {toast ? <div className="dh-toast" role="status">{toast}</div> : null}
    </div>
  );
}
