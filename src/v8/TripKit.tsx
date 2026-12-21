/**
 * Deals → Trip Kit (3 Dec 2026). A four-stage timeline (before you fly · landing day · in the city · last day) with real prices only,
 * "Copy code" chips from kr8_coupons, tick-when-opened progress, "Ask a local" (one tap, 4 Dec: the question goes straight to 3 Thai locals, see askLocal.ts; People is only the fallback),
 * trip dates (optional), safety strip, share. One language at a time: every visible string is picked by `lang`.
 */
import { tx as tx8, dateLoc } from './tx';
import { treasureTap } from './treasureTap';
import { useEffect, useMemo, useState } from 'react';
import './tripKit.css';
import { KIT, LOCAL_TILES, couponLine, STAGES, demoDates, demoHasDates, kitDemo, stageNow, testHost, validDates, type KitCard, type Lt, type Stage, type TripDates } from './tripKit';
import { STAY_DAYS, stayInfo } from './dealsLocals';
import { subIdFor, withSubId } from './affiliateSubId';
import { v5Coupons, v5TripDatesClear, v5TripDatesGet, v5TripDatesSet, type V5Coupon } from './v5Live';
import demoCoupons from './tripKitCoupons.json';
import { ASK_TX, askSentText, type AskState } from './askLocal';

const U = {
  when: { en: 'When are you in Bangkok?', th: 'คุณอยู่กรุงเทพฯ ช่วงไหน?' },
  arrive: { en: 'Arrive', th: 'มาถึง' }, leave: { en: 'Leave', th: 'กลับ' },
  save: { en: 'Save', th: 'บันทึก' }, skip: { en: 'Skip', th: 'ข้าม' }, change: { en: 'Change', th: 'เปลี่ยน' },
  kit: { en: 'Trip kit', th: 'ชุดทริป' }, ready: { en: 'ready', th: 'พร้อมแล้ว' }, of: { en: 'of', th: 'จาก' },
  paid: { en: 'Paid out once confirmed', th: 'จ่ายให้เมื่อยืนยันแล้ว' },
  copy: { en: 'Copy', th: 'คัดลอก' }, copied: { en: 'Copied', th: 'คัดลอกแล้ว' }, free: { en: 'Free codes', th: 'โค้ดฟรี' },
  gotit: { en: 'Got it', th: 'รับทราบ' }, soon: { en: 'Coming soon', th: 'เร็ว ๆ นี้' }, done: { en: 'Done', th: 'เสร็จแล้ว' },
  ask: { en: 'Is this a fair price? Ask a local', th: 'ราคานี้แฟร์ไหม? ถามคนไทย' },
  now: { en: 'Now', th: 'ตอนนี้' }, bkk: { en: 'Bangkok treasure', th: 'สมบัติในกรุงเทพฯ' }, pick: { en: 'Pick a date', th: 'เลือกวัน' },
  share: { en: 'Send this kit to your travel buddy', th: 'ส่งชุดนี้ให้เพื่อนร่วมทริป' },
  disc: { en: 'Kring may earn a commission. It never changes your price.', th: 'กริ๊ง! อาจได้ค่าคอมมิชชัน ราคาของคุณไม่เปลี่ยน' },
  sos: { en: 'Tourist police 1155 · Ambulance 1669', th: 'ตำรวจท่องเที่ยว 1155 · รถพยาบาล 1669' },
  title: { en: 'Your Bangkok trip kit', th: 'ชุดทริปกรุงเทพฯ ของคุณ' }, copyCode: { en: 'Copy code', th: 'คัดลอกโค้ด' },
} satisfies Record<string, Lt>;

const IC: Record<string, JSX.Element> = {
  esim: <><path d="M8 3h6l4 4v13a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Z" /><path d="M9.5 17v-2.5M12 17v-4.5M14.5 17v-6.5" /></>,
  form: <><rect x="5" y="3.5" width="14" height="17" rx="2" /><path d="M8.5 9h7M8.5 12.5h7M8.5 16h4" /></>,
  car: <><path d="M5 16V12l1.6-4.2A2 2 0 0 1 8.5 6.5h7a2 2 0 0 1 1.9 1.3L19 12v4" /><path d="M4 16h16v2a1 1 0 0 1-1 1h-1.5a1 1 0 0 1-1-1v-1h-9v1a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1Z" /></>,
  shield: <><path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6Z" /><path d="M9 12l2 2 4-4" /></>,
  sim: <><path d="M8 3h6l4 4v13a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Z" /><rect x="9" y="11" width="6" height="6" rx="1" /></>,
  baht: <><circle cx="12" cy="12" r="8.5" /><path d="M10 7.5v9M10 8.5h3a1.8 1.8 0 0 1 0 3.5h-3 3.3a1.9 1.9 0 0 1 0 3.8H10" /></>,
  ticket: <><path d="M3.5 8.5A1.5 1.5 0 0 1 5 7h14a1.5 1.5 0 0 1 1.5 1.5v1.8a2 2 0 0 0 0 3.400v1.8A1.5 1.5 0 0 1 19 17H5a1.5 1.5 0 0 1-1.5-1.5v-1.8a2 2 0 0 0 0-3.400Z" /><path d="M14.500 7.5v1.5M14.500 11.25v1.5M14.500 15v1.5" /></>,
  fork: <><path d="M7 4v6a2 2 0 0 0 2 2v8M9 4v5M5 4v5M16 20V4c-2 1.5-3 4-3 7h3" /></>,
  spa: <><path d="M12 20c-4 0-7-3-7-7 4 0 7 3 7 7Zm0 0c4 0 7-3 7-7-4 0-7 3-7 7Zm0-3c-2.5-1.5-3-5-0-10 3 5 2.5 8.5 0 10Z" /></>,
  bag: <><rect x="5" y="7.5" width="14" height="12" rx="2.500" /><path d="M9 7.5V5.5A1.5 1.5 0 0 1 10.500 4h3A1.5 1.5 0 0 1 15 5.5v2M9 11v5M15 11v5" /></>,
};
const fmtD = (s: string, th: boolean) => { try { return new Date(s + 'T00:00:00Z').toLocaleDateString((th ? 'th-TH' : dateLoc()), { day: 'numeric', month: 'short', timeZone: 'UTC' }); } catch { return s; } };
const fmtY = (s: string, th: boolean) => { try { return new Date(s + 'T00:00:00Z').toLocaleDateString(th ? 'th-TH-u-ca-gregory' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }); } catch { return s; } };
const lsGet = (k: string): string | null => { try { return localStorage.getItem(k); } catch { return null; } };
const lsSet = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } };

export interface TripKitProps { lang: string; memberNo?: number | null; signedIn: boolean; isLocal: boolean; onAsk: (hello: string) => void; onShare: () => void; sheet?: boolean;
  /** one tap: send this deal's question to 3 locals (4 Dec). Without it the old People hand-off is used. */ onAskDeal?: (deal: string, text: string) => void; asked?: Record<string, AskState>;
  /** funnel revamp (4 Dec): a Bangkok-deal tile opens that deal's full sheet (long package text lives there, not on the tile) */ onOpenDeal?: (id: string) => void }

export function TripKit(props: TripKitProps) {
  const th = props.lang === 'th';
  const tx = (x: Lt) => (th ? x.th : tx8(x.en));
  const demo = kitDemo();
  const base = (import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL || '/app/';
  const sub = subIdFor(props.memberNo);
  const [dates, setDates] = useState<TripDates | null>(() => {
    if (demo) return demoDates(demo);
    try { const d = JSON.parse(lsGet('kr8_trip_dates') || 'null'); return validDates(d) ? d : null; } catch { return null; }
  });
  const [askDates, setAskDates] = useState<boolean>(() => !demo || demo === 'nodates' ? lsGet('kr8_trip_dates_skip') !== '1' : false);
  const [a, setA] = useState(''); const [z, setZ] = useState('');
  const [done, setDone] = useState<string[]>(() => { try { const d = JSON.parse(lsGet('kr8_kit_done') || '[]'); return Array.isArray(d) && !demo ? d.filter((x) => typeof x === 'string') : demoHasDates(demo) ? ['esim', 'tdac'] : []; } catch { return []; } });
  const [coupons, setCoupons] = useState<V5Coupon[]>([]);
  const [copied, setCopied] = useState('');
  const [exp, setExp] = useState<string>(demo === 'open' ? 'esim' : '');
  const [open, setOpen] = useState<Partial<Record<Stage | 'local', boolean>>>({});
  useEffect(() => {
    let on = true;
    void v5Coupons().then((r) => { if (on) setCoupons(r.length || !testHost() ? r : (demoCoupons as unknown as Partial<V5Coupon>[]).map((c, i) => ({ id: 'd' + i, source_url: null, verified_at: null, expires_on: null, conditions_en: '', ...c }) as V5Coupon)); });
    if (props.signedIn && !demo) {
      void v5TripDatesGet().then((r) => { if (on && validDates(r)) { setDates(r); lsSet('kr8_trip_dates', JSON.stringify(r)); } });
    }
    return () => { on = false; };
  }, [props.signedIn, demo]);

  const actionable = useMemo(() => KIT.filter((c) => !c.soon), []);
  const nDone = actionable.filter((c) => done.includes(c.id)).length;
  const cur = dates ? stageNow(dates) : null;
  const markDone = (id: string) => setDone((d) => { if (d.includes(id)) return d; const n = [...d, id]; if (!demo) lsSet('kr8_kit_done', JSON.stringify(n)); return n; });
  const saveDates = () => {
    const d = { arrive: a, depart: z };
    if (!validDates(d)) return;
    setDates(d); setAskDates(false);
    if (!demo) { lsSet('kr8_trip_dates', JSON.stringify(d)); if (props.signedIn) void v5TripDatesSet(a, z); }
  };
  const skip = () => { setAskDates(false); lsSet('kr8_trip_dates_skip', '1'); };
  const change = () => { setA(dates?.arrive || ''); setZ(dates?.depart || ''); setAskDates(true); if (!demo) { lsSet('kr8_trip_dates_skip', '0'); } };
  const copy = (code: string) => { try { void navigator.clipboard?.writeText(code); } catch { /* shown on screen anyway */ } setCopied(code); setTimeout(() => setCopied((c) => (c === code ? '' : c)), 1600); };
  const rowsFor = (k: { service_key: string; provider: string }) => coupons.filter((c) => c.service_key === k.service_key && c.provider === k.provider);
  const chip = (r: V5Coupon) => r.code ? (
    <button key={r.id} type="button" className="tk-chip" onClick={() => copy(r.code!)} aria-label={`${tx(U.copy)} ${r.code}`}>
      <b>{tx8(r.code)}</b><span lang={th ? 'th' : undefined}>{copied === r.code ? tx(U.copied) : couponLine(r, th)}</span>
    </button>
  ) : null;

  const stageDone = (st: Stage) => { const cs = KIT.filter((c) => c.stage === st && !c.soon); return { n: cs.filter((c) => done.includes(c.id)).length, of: cs.length }; };
  const curStage: Stage = (cur && cur !== 'past' ? cur : cur === 'past' ? 'last' : STAGES.find((s) => { const d = stageDone(s.id); return d.n < d.of; })?.id) || 'before';
  const isOpen = (st: Stage) => open[st] ?? st === curStage;
  const toggleDone = (id: string) => setDone((d) => { const n = d.includes(id) ? d.filter((x) => x !== id) : [...d, id]; if (!demo) lsSet('kr8_kit_done', JSON.stringify(n)); return n; });

  const askBtn = (c: KitCard) => {
    const st = props.asked?.[c.id];
    if (st?.s === 'sent') return <span className="tk-ask sent" role="status" lang={th ? 'th' : undefined}><i aria-hidden="true">✓</i>{askSentText(st.n, th)}</span>;
    if (st?.s === 'limit') return <span className="tk-ask sent off" role="status" lang={th ? 'th' : undefined}>{tx(ASK_TX.limit)}</span>;
    const busy = st?.s === 'sending';
    return (
      <button type="button" className="tk-ask" disabled={busy} aria-busy={busy} lang={th ? 'th' : undefined}
        onClick={() => (props.onAskDeal ? props.onAskDeal(c.id, tx(c.ask!)) : props.onAsk(tx(c.ask!)))}>
        {busy ? tx(ASK_TX.sending) : `${tx(U.ask)}\u00a0›`}
      </button>
    );
  };
  const row = (c: KitCard) => {
    const isDone = done.includes(c.id);
    const isExp = exp === c.id;
    const link = c.cta ? (c.cta.affiliate ? withSubId(c.cta.url, sub) : c.cta.url) : '';
    const codes = (c.codes || []).flatMap((k) => rowsFor(k).filter((r) => !k.code || r.code === k.code)).filter((r) => r.code);
    return (
      <div key={c.id} className={`tk-row${isDone ? ' done' : ''}${isExp ? ' open' : ''}`} data-kit={c.id}>
        <div className="tk-rh">
          <button type="button" className="tk-rm" aria-expanded={isExp} onClick={() => setExp(isExp ? '' : c.id)}>
            {c.photo ? <span className="tk-ph" aria-hidden="true" style={{ backgroundImage: `url('${base}media/trip/${c.photo}.webp')` }} />
              : <span className="tk-ic" aria-hidden="true"><svg viewBox="0 0 24 24">{IC[c.icon]}</svg></span>}
            <span className="tk-t" lang={th ? 'th' : undefined}>{tx(c.title)}</span>
            <span className="tk-chipv" lang={th ? 'th' : undefined}>{tx(c.chip)}</span>
          </button>
          <button type="button" className={`tk-tk${isDone ? ' on' : ''}`} aria-pressed={isDone} aria-label={tx(U.done)} disabled={!!c.soon} onClick={() => toggleDone(c.id)}>{isDone ? '✓' : ''}</button>
        </div>
        {isExp ? (
          <div className="tk-dt">
            <p className="tk-w" lang={th ? 'th' : undefined}>{tx(c.what)}</p>
            {c.price ? <p className="tk-p" lang={th ? 'th' : undefined}>{tx(c.price)}</p> : null}
            {c.note ? <p className="tk-n" lang={th ? 'th' : undefined}>{tx(c.note)}</p> : null}
            {codes.length ? <div className="tk-codes">{codes.map(chip)}</div> : null}
            <div className="tk-act">
              {c.ask ? askBtn(c) : <span />}
              {c.soon ? <span className="tk-soon">{tx(U.soon)}</span>
                : c.cta ? <a className="tk-go" href={link} target="_blank" rel={c.cta.affiliate ? 'noopener noreferrer sponsored' : 'noopener noreferrer'} onClick={() => { treasureTap(c.id, (() => { try { return new URL(c.cta!.url).hostname.replace(/^www\./, ''); } catch { return ''; } })(), 'kit'); markDone(c.id); }}>{tx(c.cta.label)} ↗</a>
                : <button type="button" className="tk-go ghost" onClick={() => markDone(c.id)} disabled={isDone}>{isDone ? tx(U.done) : tx(U.gotit)}</button>}
            </div>
          </div>
        ) : null}
      </div>
    );
  };

  const tiles = LOCAL_TILES.flatMap((t) => { const r = rowsFor(t).find((x) => !t.code || x.code === t.code); return r ? [{ t, r }] : []; });
  const stay = stayInfo(dates);
  const daysTo = dates ? Math.round((Date.parse(dates.arrive + 'T00:00:00Z') - Date.now()) / 864e5) : 0;
  return (
    <section className="tk" id="tripKit" aria-label={tx(U.title)}>
      <div className="tk-strip">
        <h3 className="tk-title" lang={th ? 'th' : undefined}>{tx(U.title)}</h3>
        <span className="tk-prog" lang={th ? 'th' : undefined}><b>{tx8(nDone)}/{tx8(actionable.length)}</b> {tx(U.ready)}</span>
      </div>
      <div className="tk-bar" aria-hidden="true"><i style={{ width: `${Math.round((nDone / actionable.length) * 100)}%` }} /></div>

      {tiles.length ? (
        <section className="tk-deals" aria-label={tx(U.bkk)}>
          <h4 className="tk-dh" lang={th ? 'th' : undefined}>{tx(U.bkk)}</h4>
          <div className="tk-rail" role="list">
            {tiles.map(({ t, r }) => {
              const tap = () => { if (t.open && props.onOpenDeal) props.onOpenDeal(t.open); else if (r.code) copy(r.code); else if (r.source_url) { try { window.open(r.source_url, '_blank', 'noopener'); } catch { /* blocked */ } } };
              return (
                <div key={r.id} role="listitem" className="tk-tile" style={{ backgroundImage: `url('${base}media/trip/${t.photo}.webp')` }}>
                  <button type="button" className="tk-open" aria-label={tx(t.line)} onClick={tap} />
                  <span className="tk-price" lang={th ? 'th' : undefined}>{tx(t.chip)}</span>
                  <span className="tk-tl1" lang={th ? 'th' : undefined}>{tx(t.line)}</span>
                  {r.code ? <button type="button" className={`tk-cc${copied === r.code ? ' ok' : ''}`} onClick={() => copy(r.code!)} aria-label={`${tx(U.copy)} ${r.code}`}>
                    <b>{copied === r.code ? tx(U.copied) : r.code.length > 10 ? tx(U.copyCode) : r.code}</b><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2.5" /><path d="M16 8V5.5A1.5 1.5 0 0 0 14.5 4h-9A1.5 1.5 0 0 0 4 5.5v9A1.5 1.5 0 0 0 5.5 16H8" /></svg></button> : null}
                </div>
              );
            })}
          </div>
        </section>
      ) : null}

      {askDates ? (
        <div className="tk-dates">
          <span className="tk-dq" lang={th ? 'th' : undefined}>{tx(U.when)}</span>
          <div className="tk-drow">
            {/* 4 Dec (audit A17): the date shows in the app's language ("5 ธ.ค. 2026" / "5 Dec 2026"), not the phone's mm/dd/yyyy;
                the real date input lies invisibly on top, so a tap still opens the phone's own date picker */}
            <label><span>{tx(U.arrive)}</span><span className={`tk-dv${a ? '' : ' ph'}`} lang={th ? 'th' : undefined}>{a ? fmtY(a, th) : tx(U.pick)}</span>
              <input type="date" value={a} aria-label={tx(U.arrive)} onChange={(e) => setA(e.target.value)} /></label>
            <label><span>{tx(U.leave)}</span><span className={`tk-dv${z ? '' : ' ph'}`} lang={th ? 'th' : undefined}>{z ? fmtY(z, th) : tx(U.pick)}</span>
              <input type="date" value={z} min={a || undefined} aria-label={tx(U.leave)} onChange={(e) => setZ(e.target.value)} /></label>
          </div>
          <div className="tk-dbtn">
            <button type="button" className="tk-go" disabled={!validDates({ arrive: a, depart: z })} onClick={saveDates}>{tx(U.save)}</button>
            <button type="button" className="tk-skip" onClick={skip}>{tx(U.skip)}</button>
          </div>
        </div>
      ) : dates ? (
        <p className="tk-dline"><span>{fmtD(dates.arrive, th)} → {fmtD(dates.depart, th)}{daysTo > 0 ? ` · ${th ? `อีก ${daysTo} วัน` : tx8("in {0} days", daysTo)}` : ''}{stay.kind === 'in' ? <b className="tk-stay"> · {th ? `วันที่ ${stay.day} จาก ${STAY_DAYS}` : tx8("Day {0} of {1}", stay.day, STAY_DAYS)}</b> : null}</span>
          <button type="button" className="tk-skip" onClick={change}>{tx(U.change)}</button></p>
      ) : null}

      <div className="tk-tl">
        {STAGES.map((s) => {
          const d = stageDone(s.id); const o = isOpen(s.id);
          return (
            <div key={s.id} className={`tk-stage${cur === s.id ? ' now' : ''}`}>
              <button type="button" className="tk-sh" aria-expanded={o} onClick={() => setOpen((x) => ({ ...x, [s.id]: !o }))}>
                <i className="tk-dot" /><span className="tk-sn" lang={th ? 'th' : undefined}>{tx(s.title)}</span>
                <span className="tk-sc2" lang={th ? 'th' : undefined}>{tx8(d.n)} {tx(U.of)} {tx8(d.of)} {tx(U.ready)}</span><span className="tk-sc">{o ? '⌃' : '⌄'}</span>
              </button>
              {o ? KIT.filter((c) => c.stage === s.id).map(row) : null}
            </div>
          );
        })}
      </div>

      <button type="button" className="tk-share" onClick={props.onShare}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V3M7.5 7.5 12 3l4.5 4.5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6" /></svg>{tx(U.share)}</button>
      {props.sheet ? null : <>
      <p className="tk-foot" lang={th ? 'th' : undefined}>
        <a href="tel:1155">{th ? 'ตำรวจท่องเที่ยว 1155' : tx8('Tourist police 1155')}</a> · <a href="tel:1669">{th ? 'รถพยาบาล 1669' : tx8('Ambulance 1669')}</a>
      </p>
      <p className="tk-disc" id="tripDisclosure" lang={th ? 'th' : undefined}>{tx(U.disc)}</p></>}
    </section>
  );
}
export { v5TripDatesClear };
