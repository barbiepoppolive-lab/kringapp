/**
 * Deals tab (3 Dec 2026): a photo-first page built around what a traveller wants.
 * Hero carousel → trip-kit strip → a locals' pick (a real Reel) → category rows of photo tiles → footer. A tile opens a bottom sheet; the checklist opens as a sheet too.
 * One language at a time. Every number comes from tripKit.ts / dealsHome.ts (RESEARCH.md, coupons.json).
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import './dealsHome.css';
import { TripKit, type TripKitProps } from './TripKit';
import { KIT, kitDemo, testHost, validDates, type KitCard, type Lt } from './tripKit';
import { CATS, ESIM_OPTS, HEROES, PICK_FOR, TILES, card, cleanCaption, cleanName, type Pick } from './dealsHome';
import { FIXTURE_PICKS } from './dealsHomeFixture';
import { subIdFor, withSubId } from './affiliateSubId';
import { v5Coupons, v5LocalsPicks, v5MyCashback, type V5Coupon } from './v5Live';
import { signReelPaths } from './v5Reel';
import demoCoupons from './tripKitCoupons.json';

const U = {
  week: { en: 'This week in Bangkok', th: 'สัปดาห์นี้ในกรุงเทพฯ' },
  cash: { en: 'Cashback', th: 'เงินคืน' }, pending: { en: 'pending', th: 'รอยืนยัน' },
  kit: { en: 'Your trip kit', th: 'ชุดทริปของคุณ' }, ready: { en: 'ready', th: 'พร้อมแล้ว' }, of: { en: 'of', th: 'จาก' },
  picks: { en: 'Locals’ pick', th: 'คนท้องถิ่นแนะนำ' },
  copy: { en: 'Copy code', th: 'คัดลอกโค้ด' }, copied: { en: 'Code copied', th: 'คัดลอกโค้ดแล้ว' },
  ask: { en: 'Ask a local if the price is fair', th: 'ถามคนไทยว่าราคานี้แฟร์ไหม' },
  gotit: { en: 'Got it', th: 'รับทราบ' }, soon: { en: 'Coming soon', th: 'เร็ว ๆ นี้' }, close: { en: 'Close', th: 'ปิด' },
  was: { en: 'was', th: 'ปกติ' },
  disc: { en: 'Kring may earn a commission. It never changes your price.', th: 'กริ๊ง! อาจได้ค่าคอมมิชชัน ราคาของคุณไม่เปลี่ยน' },
  reel: { en: 'Open the Reel', th: 'เปิดรีล' },
  cb: { en: 'Cashback ⅓ of our commission', th: 'เงินคืน ⅓ ของค่าคอมของเรา' },
  cbNote: { en: 'Paid only after the partner confirms your booking.', th: 'จ่ายเมื่อพาร์ทเนอร์ยืนยันการจองของคุณแล้วเท่านั้น' },
} satisfies Record<string, Lt>;

export interface DealsHomeProps extends TripKitProps { onOpenPost: (id: string) => void }
const fmtD = (s: string, th: boolean) => { try { return new Date(s + 'T00:00:00Z').toLocaleDateString(th ? 'th-TH' : 'en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }); } catch { return s; } };
const lsGet = (k: string): string | null => { try { return localStorage.getItem(k); } catch { return null; } };

export function DealsHome(props: DealsHomeProps) {
  const th = props.lang === 'th';
  const tx = (x: Lt) => (th ? x.th : x.en);
  const demo = kitDemo();
  const base = (import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL || '/app/';
  const img = (p: string) => `${base}${p}`;
  const sub = subIdFor(props.memberNo);
  const [coupons, setCoupons] = useState<V5Coupon[]>([]);
  const [pend, setPend] = useState(0);
  const [picks, setPicks] = useState<Pick[]>([]);
  const [avatar, setAvatar] = useState<Record<string, string>>({});
  const [sel, setSel] = useState('');
  const [badAv, setBadAv] = useState(false);
  const [kitOpen, setKitOpen] = useState(false);
  const [toast, setToast] = useState('');
  const [tick, setTick] = useState(0);   // re-read the kit progress when its sheet closes
  const tt = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    let on = true;
    void v5Coupons().then((r) => { if (on) setCoupons(r.length || !testHost() ? r : (demoCoupons as unknown as Partial<V5Coupon>[]).map((c, i) => ({ id: 'd' + i, source_url: null, verified_at: null, expires_on: null, conditions_en: '', ...c }) as V5Coupon)); });
    if (props.signedIn && !demo) void v5MyCashback().then((r) => { if (on && r) setPend(r.pending_thb); });
    void (props.signedIn ? v5LocalsPicks() : Promise.resolve([] as Pick[])).then(async (r) => {
      const rows = (r.length ? r : testHost() ? FIXTURE_PICKS : []).filter((p) => PICK_FOR.some((m) => m.re.test(p.place_en)));
      if (!on) return; setPicks(rows);
      const paths = rows.map((p) => p.poster_path || '').filter(Boolean);
      if (paths.length) { try { const s = await signReelPaths(paths); if (on) setAvatar(s); } catch { /* no face: the initial shows instead */ } }
    });
    return () => { on = false; };
  }, [props.signedIn, demo]);

  const done: string[] = useMemo(() => {
    void tick;
    if (demo === 'dates' || demo === 'open') return ['esim', 'tdac'];
    if (demo) return [];
    try { const d = JSON.parse(lsGet('kr8_kit_done') || '[]'); return Array.isArray(d) ? d : []; } catch { return []; }
  }, [tick, demo]);
  const dates = useMemo(() => {
    void tick;
    if (demo === 'dates' || demo === 'open') return { arrive: '2026-12-12', depart: '2026-12-19' };
    if (demo) return null;
    try { const d = JSON.parse(lsGet('kr8_trip_dates') || 'null'); return validDates(d) ? d : null; } catch { return null; }
  }, [tick, demo]);
  const actionable = KIT.filter((c) => !c.soon);
  const nDone = actionable.filter((c) => done.includes(c.id)).length;

  const codeOf = (c: KitCard): string => { const k = (c.codes || [])[0]; if (!k?.code) return ''; return coupons.some((r) => r.provider === k.provider && r.service_key === k.service_key && r.code === k.code) ? k.code : ''; };
  const flash = (m: string) => { setToast(m); if (tt.current) clearTimeout(tt.current); tt.current = setTimeout(() => setToast(''), 1800); };
  const copy = (code: string) => { try { void navigator.clipboard?.writeText(code); } catch { /* shown on screen anyway */ } flash(tx(U.copied)); };
  const closeSheet = () => setSel('');
  useEffect(() => {
    if (!sel && !kitOpen) return;
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') { setSel(''); if (kitOpen) { setKitOpen(false); setTick((n) => n + 1); } } };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  }, [sel, kitOpen]);

  const cur = sel ? card(sel) : undefined;
  const curTile = TILES.find((t) => t.id === sel); const curHero = HEROES.find((h) => h.id === sel);
  const curPhoto = curTile?.photo || curHero?.photo || '';
  const heroOf = (id: string) => HEROES.find((h) => h.id === id);

  const sheet = () => {
    if (!cur) return null;
    const code = codeOf(cur);
    const link = cur.cta ? (cur.cta.affiliate ? withSubId(cur.cta.url, sub) : cur.cta.url) : '';
    const h = heroOf(cur.id);
    return (
      <div className="dh-bg" onClick={closeSheet}>
        <div className="dh-sheet" role="dialog" aria-modal="true" aria-label={tx(cur.title)} onClick={(e) => e.stopPropagation()}>
          <div className="dh-sph" style={{ backgroundImage: `url('${img(curPhoto)}')` }}>
            <button type="button" className="dh-x" aria-label={tx(U.close)} onClick={closeSheet}>×</button>
            <span className="dh-badge">{h ? tx(h.badge) : tx(cur.chip)}</span>
          </div>
          <div className="dh-spb" lang={th ? 'th' : undefined}>
            <h3>{tx(cur.title)}</h3>
            {h ? <p className="dh-price">{h.old ? <s>{tx(h.old)}</s> : null}<b>{tx(h.now)}</b></p> : null}
            <p className="dh-l">{tx(cur.what)}</p>
            {(cur.id === 'spa' ? cur.note : cur.price) ? <p className="dh-l dh-l2">{tx((cur.id === 'spa' ? cur.note : cur.price)!)}</p> : null}
            {cur.cashback ? <p className="dh-l dh-cbn"><span className="dh-cb">{tx(U.cb)}</span> {tx(U.cbNote)}</p> : null}
            {code ? <button type="button" className="dh-code" onClick={() => copy(code)}><b>{code}</b><span>{tx(U.copy)}</span></button> : null}
            {cur.id === 'esim' ? (
              <div className="dh-opts">
                {ESIM_OPTS.map((o) => (
                  <div key={o.name} className="dh-opt">
                    <span><b>{o.name}</b><small>{tx(o.sub)}</small></span>
                    <a className="dh-go" href={withSubId(o.url, sub)} target="_blank" rel="noopener noreferrer sponsored">{tx(o.label)}</a>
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
        </div>
      </div>
    );
  };

  const pickFor = (tile: string) => picks.find((p) => PICK_FOR.some((m) => m.tile === tile && m.re.test(p.place_en)));
  const pick = picks[0];
  const pickTile = pick ? PICK_FOR.find((m) => m.re.test(pick.place_en))?.tile || '' : '';
  const pickCard = pickTile ? card(pickTile) : undefined;
  void pickFor;

  return (
    <div className="dh" id="dealsHome">
      <div className="dh-head">
        <h2 lang={th ? 'th' : undefined}>{tx(U.week)}</h2>
        <span className="dh-cash">{tx(U.cash)} ฿{Math.round(pend).toLocaleString('en-US')}</span>
      </div>
      <div className="dh-hero" role="list">
        {HEROES.map((h) => (
          <button key={h.id} type="button" role="listitem" className="dh-hc" style={{ backgroundImage: `linear-gradient(180deg, rgba(8,8,16,.0) 38%, rgba(8,8,16,.82) 100%), url('${img(h.photo)}')` }} onClick={() => setSel(h.id)} lang={th ? 'th' : undefined}>
            <span className="dh-badge">{tx(h.badge)}</span>
            <span className="dh-ht">{tx(h.title)}</span>
            <span className="dh-price">{h.old ? <s>{tx(h.old)}</s> : null}<b>{tx(h.now)}</b></span>
            <span className="dh-src">{tx(h.src)}</span>
          </button>
        ))}
      </div>

      <button type="button" className="dh-kit" onClick={() => setKitOpen(true)} lang={th ? 'th' : undefined}>
        <span className="dh-kt"><b>{tx(U.kit)}</b> · {nDone} {tx(U.of)} {actionable.length} {tx(U.ready)}{dates ? ` · ${fmtD(dates.arrive, th)} → ${fmtD(dates.depart, th)}` : ''}</span>
        <span className="dh-kc" aria-hidden="true">›</span>
        <i className="dh-kbar" aria-hidden="true"><u style={{ width: `${Math.round((nDone / actionable.length) * 100)}%` }} /></i>
      </button>

      {pick && pickCard ? (
        <section className="dh-pick" aria-label={tx(U.picks)}>
          <h3 lang={th ? 'th' : undefined}>{tx(U.picks)}</h3>
          <div className="dh-pk" lang={th ? 'th' : undefined}>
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
          <h3 lang={th ? 'th' : undefined}>{tx(c.title)}</h3>
          <div className="dh-row">
            {TILES.filter((t) => t.cat === c.id).map((t) => {
              const k = card(t.id); if (!k) return null; const code = codeOf(k);
              return (
                <div key={t.id} className="dh-tile" style={{ backgroundImage: `linear-gradient(180deg, rgba(8,8,16,.0) 45%, rgba(8,8,16,.85) 100%), url('${img(t.photo)}')` }}>
                  <button type="button" className="dh-open" aria-label={tx(k.title)} onClick={() => setSel(t.id)} />
                  <span className="dh-chip" lang={th ? 'th' : undefined}>{tx(t.chip)}</span>
                  {k.cashback ? <span className="dh-cb on" lang={th ? 'th' : undefined}>{tx(U.cb)}</span> : null}
                  <span className="dh-tt" lang={th ? 'th' : undefined}>{tx(t.title || k.title)}</span>
                  {code ? <button type="button" className="dh-pill" onClick={() => copy(code)} aria-label={`${tx(U.copy)} ${code}`}>{code} · {tx(U.copy)}</button> : null}
                </div>
              );
            })}
          </div>
        </section>
      ))}

      <p className="dh-foot" lang={th ? 'th' : undefined}>
        <a href="tel:1155">{th ? 'ตำรวจท่องเที่ยว 1155' : 'Tourist police 1155'}</a> · <a href="tel:1669">{th ? 'รถพยาบาล 1669' : 'Ambulance 1669'}</a>
        <span id="tripDisclosure">{tx(U.disc)}</span>
      </p>

      {sheet()}
      {kitOpen ? (
        <div className="dh-bg" onClick={() => { setKitOpen(false); setTick((n) => n + 1); }}>
          <div className="dh-sheet dh-kitsheet" role="dialog" aria-modal="true" aria-label={tx(U.kit)} onClick={(e) => e.stopPropagation()}>
            <button type="button" className="dh-x dark" aria-label={tx(U.close)} onClick={() => { setKitOpen(false); setTick((n) => n + 1); }}>×</button>
            <div className="dh-kitin"><TripKit {...props} sheet /></div>
          </div>
        </div>
      ) : null}
      {toast ? <div className="dh-toast" role="status">{toast}</div> : null}
    </div>
  );
}
