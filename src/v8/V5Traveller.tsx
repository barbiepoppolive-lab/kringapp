/**
 * m296 (3 Dec 2026, founder): the traveller tag costs nothing and is mostly automatic. The passport photo is gone.
 *   (a) boarding pass: the barcode is read ON THE PHONE (BarcodeDetector or zxing-wasm, lazy). Thai arrival airport, flight in the
 *       last 30 days / next 3, passenger name = card name → the server re-parses it and approves at once. Only the airport, the date
 *       and a one-way hash are kept.
 *   (b) TDAC screenshot: its QR is tried on the phone; a clear read with the name and a future departure date passes at once,
 *       anything else goes to the team (admin case card). The tag ends on the departure date.
 *   Anyone who can't or won't: "Not visiting? Join as a Bangkok local" (LINE / Google). ×2 only after (a) or (b) passes (server).
 * Two ways in: TravellerPage (a member, from the card / Me) and TravellerJoin (a visitor before the account exists: the proof is
 * read now, kept on this phone for an hour, and sent right after the card is made). One language at a time.
 */
import { useBackLayerOver, useBackLayer } from './backStack';
import { useEffect, useRef, useState } from 'react';
import './travCheck.css';
import { checkBcbp, departOk, parseTdacQr, travellerView, type TravellerReason2, type TravellerState, type TravellerState2, type TravellerView } from './travellerLogic';
import { tcF, tcTx } from './travStrings';
import { v5ErrCode, v5PassportJpeg, v5TravellerBcbp, v5TravellerTdac } from './v5Live';

type Tx = (en: string) => string;
type Dict = ReturnType<typeof tcTx>;
const langOf = (L: Tx, lang?: string) => lang || (L('Close') === 'ปิด' ? 'th' : 'en');
const ROW: Record<TravellerView, 'row' | 'rowPend' | 'rowOk' | 'rowNo'> = { none: 'row', pending: 'rowPend', approved: 'rowOk', refused: 'rowNo' };

/** The row on the card edit screen. */
export function TravellerRow(props: { L: Tx; lang?: string; state: TravellerState | TravellerState2 | null; cardWho?: string | null; onOpen: () => void }) {
  const t = tcTx(langOf(props.L, props.lang));
  const v = travellerView(props.state as TravellerState, props.cardWho);
  return (
    <button type="button" className={`kx-lr kt-row${v === 'approved' ? ' on' : ''}`} id="kxTravRow" data-state={v} onClick={props.onOpen}>
      <span className="kt-plane" aria-hidden="true">✈</span>
      <span>{t.title}<em className={v === 'refused' ? 'bad' : v === 'pending' ? 'wait' : undefined}>{t[ROW[v]]}</em></span>
      <b className="kt-chev" aria-hidden="true">›</b>
    </button>
  );
}

// ───────── proof kept on the phone while a visitor signs in (an hour at most; removed once sent) ─────────
const STASH = 'kr8_trav_proof';
export type TravProof = { kind: 'bcbp'; raw: string; t: number } | { kind: 'tdac'; img: string; depart: string; qr: string | null; t: number };
export function stashTravellerProof(p: TravProof): void { try { localStorage.setItem(STASH, JSON.stringify(p)); } catch { /* full / private */ } }
export function peekTravellerProof(): TravProof | null {
  try { const p = JSON.parse(localStorage.getItem(STASH) || 'null') as TravProof | null; if (!p || Date.now() - p.t > 3600_000) { localStorage.removeItem(STASH); return null; } return p; } catch { return null; }
}
export function dropTravellerProof(): void { try { localStorage.removeItem(STASH); } catch { /* ignore */ } }
/** After a new card: send the kept proof. Returns the new state, or null when there was nothing to send. Never throws. */
export async function submitTravellerProof(send?: { bcbp?: typeof v5TravellerBcbp; tdac?: typeof v5TravellerTdac }): Promise<TravellerState2 | null> {
  const p = peekTravellerProof(); if (!p) return null;
  try {
    if (p.kind === 'bcbp') { const s = await (send?.bcbp || v5TravellerBcbp)(p.raw); dropTravellerProof(); return s; }
    const blob = await (await fetch(p.img)).blob();
    const s = await (send?.tdac || v5TravellerTdac)(blob, p.depart, p.qr); dropTravellerProof(); return s;
  } catch { return null; }
}

const why = (t: Dict, c: TravellerReason2 | string | null | undefined) => (c && c in t ? t[c as keyof Dict] : c === 'other' || c ? t.noH : '');
const fmtDay = (d: string | null | undefined, lang: string) => {
  if (!d) return '';
  try { return new Date(d.length === 10 ? d + 'T12:00:00+07:00' : d).toLocaleDateString(lang === 'th' ? 'th-TH' : lang, { day: 'numeric', month: 'short', timeZone: 'Asia/Bangkok' }); } catch { return d.slice(0, 10); }
};
const Pick = (p: { id: string; label: string; capture?: boolean; primary?: boolean; onFile: (f: File) => void }) => (
  <label className={`tc-btn${p.primary ? '' : ' ghost'}`} id={p.id}>{p.label}
    <input type="file" accept="image/*" capture={p.capture ? 'environment' : undefined} onChange={(e) => { const f = e.target.files?.[0]; e.currentTarget.value = ''; if (f) p.onFile(f); }} />
  </label>
);
function Ticket(p: { id: string; icon: 'bp' | 'td'; title: string; sub: string; onClick: () => void }) {
  return (
    <button type="button" className="tc-tix" id={p.id} onClick={p.onClick}>
      <span className="tc-ic" aria-hidden="true">{p.icon === 'bp'
        ? <svg viewBox="0 0 32 32" width="30" height="30"><path d="M4 9h24v14H4z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" /><path d="M8 13v6M11 13v6M13 13v6M16 13v6M19 13v6M21 13v6M24 13v6" stroke="currentColor" strokeWidth="1.6" /></svg>
        : <svg viewBox="0 0 32 32" width="30" height="30"><rect x="7" y="4" width="18" height="24" rx="3" fill="none" stroke="currentColor" strokeWidth="2" /><path d="M11 10h10M11 14h10M11 18h6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>}</span>
      <span className="tc-tt"><b>{p.title}</b><small>{p.sub}</small></span>
      <span className="tc-x2" aria-hidden="true">×2</span>
    </button>
  );
}

type Step = 'choose' | 'bcbp' | 'tdac';
type Hooks = { read?: (f: Blob) => Promise<string[]>; sendBcbp?: typeof v5TravellerBcbp; sendTdac?: typeof v5TravellerTdac; today?: Date };
const readTexts = (f: Blob, h?: Hooks) => (h?.read ? h.read(f) : import('./barcodeRead').then((m) => m.readBarcodeTexts(f)));

/** The shared body: choose → boarding pass / TDAC. `pre`: a visitor without an account (the proof is kept, then sign-in). */
function CheckBody(p: { lang: string; t: Dict; pre: boolean; cardName: string; step: Step; setStep: (s: Step) => void; refused?: string;
  onDone: (s: TravellerState2) => void; onReadyPre?: () => void; hooks?: Hooks; onLocal: () => void; initialErr?: string }) {
  const { t } = p;
  const [img, setImg] = useState<string | null>(null);
  const [busy, setBusy] = useState<'' | 'read' | 'send'>('');
  const [err, setErr] = useState(p.initialErr || '');
  const [ok, setOk] = useState<{ airport: string; date: string } | null>(null);
  const [blob, setBlob] = useState<Blob | null>(null);
  const [qr, setQr] = useState<string | null>(null);
  const [depart, setDepart] = useState('');
  const busyRef = useRef(false);
  useEffect(() => { setErr(''); setOk(null); setImg((o) => { if (o) URL.revokeObjectURL(o); return null; }); setBlob(null); setQr(null); }, [p.step]);
  const fail = (c: string) => { setErr(why(t, c)); };
  const sendErr = (e: unknown) => { const c = v5ErrCode(e); setErr(c === 'SLOW_DOWN' ? t.slow : c === 'UPLOAD' || c === 'BAD_FILE' ? t.upload : why(t, String(c || '').toLowerCase()) || t.noH); };

  const onBoarding = async (f: File) => {
    if (busyRef.current) return; busyRef.current = true; setBusy('read'); setErr(''); setOk(null);
    setImg((o) => { if (o) URL.revokeObjectURL(o); return URL.createObjectURL(f); });
    try {
      const texts = await readTexts(f, p.hooks);
      const raw = texts.find((x) => /^M[1-4]/.test(x)) || '';
      const v = checkBcbp(raw, p.pre ? '' : p.cardName, p.hooks?.today);
      if (!v.ok) { fail(v.why); return; }
      setOk({ airport: v.airport, date: v.date });
      if (p.pre) { stashTravellerProof({ kind: 'bcbp', raw, t: Date.now() }); p.onReadyPre?.(); return; }
      setBusy('send');
      try { p.onDone(await (p.hooks?.sendBcbp || v5TravellerBcbp)(raw)); } catch (e) { setOk(null); sendErr(e); }
    } finally { busyRef.current = false; setBusy(''); }
  };
  const onTdac = async (f: File) => {
    if (busyRef.current) return; busyRef.current = true; setBusy('read'); setErr('');
    try {
      const b = await v5PassportJpeg(f);
      setBlob(b); setImg((o) => { if (o) URL.revokeObjectURL(o); return URL.createObjectURL(b); });
      const texts = await readTexts(f, p.hooks).catch(() => [] as string[]);
      const q = texts.find((x) => parseTdacQr(x)) || texts[0] || null;
      setQr(q);
      const r = q ? parseTdacQr(q) : null;
      if (r && departOk(r.depart, p.hooks?.today)) setDepart(r.depart);
    } catch { setErr(t.upload); } finally { busyRef.current = false; setBusy(''); }
  };
  const sendTdac = async () => {
    if (!blob || busyRef.current) return;
    if (!departOk(depart, p.hooks?.today)) { setErr(t.dateNeed); return; }
    if (p.pre) {
      const img64 = await new Promise<string>((res) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.readAsDataURL(blob); });
      stashTravellerProof({ kind: 'tdac', img: img64, depart, qr, t: Date.now() }); setOk({ airport: '', date: depart }); p.onReadyPre?.(); return;
    }
    busyRef.current = true; setBusy('send'); setErr('');
    try { p.onDone(await (p.hooks?.sendTdac || v5TravellerTdac)(blob, depart, qr)); } catch (e) { sendErr(e); } finally { busyRef.current = false; setBusy(''); }
  };

  if (p.step === 'choose') return (
    <div className="tc-body" id="tcChoose">
      {p.refused ? <p className="tc-no" id="ktRefused" role="status"><b>{t.noH}</b><span>{p.refused}</span></p> : null}
      <h2 className="tc-h">{t.h}</h2>
      <p className="tc-lead">{t.lead}</p>
      <Ticket id="tcBp" icon="bp" title={t.bp} sub={t.bpSub} onClick={() => p.setStep('bcbp')} />
      <Ticket id="tcTd" icon="td" title={t.td} sub={t.tdSub} onClick={() => p.setStep('tdac')} />
      <p className="tc-priv" id="tcPriv"><span aria-hidden="true">🔒</span>{t.priv}</p>
      <button type="button" className="tc-local" id="tcLocal" onClick={p.onLocal}>{p.pre ? t.local : t.localStay}</button>
    </div>
  );
  if (p.step === 'bcbp') return (
    <div className="tc-body" id="tcBcbp">
      <h2 className="tc-h sm">{t.bpH}</h2>
      <p className="tc-lead">{t.bpHint}</p>
      <div className={`tc-frame${img ? ' has' : ''}${ok ? ' ok' : ''}`} id="tcFrame">
        {img ? <img src={img} alt="" /> : <span className="tc-scan" aria-hidden="true"><i /></span>}
        {busy ? <span className="tc-busy" role="status">{busy === 'read' ? t.reading : t.sending}</span> : null}
      </div>
      {ok ? <p className="tc-ok" id="tcOk" role="status">✓ {tcF(t.okBp, ok.airport, fmtDay(ok.date, p.lang))}</p> : null}
      {err ? <p className="tc-err" id="tcErr" role="alert">{err}</p> : null}
      {!ok ? (
        <div className="tc-two">
          <Pick id="tcCam" label={err ? t.another : t.photo} capture primary onFile={(f) => void onBoarding(f)} />
          <Pick id="tcShot" label={t.shot} onFile={(f) => void onBoarding(f)} />
        </div>
      ) : null}
      {err ? <button type="button" className="tc-link" id="tcToTdac" onClick={() => p.setStep('tdac')}>{t.useTdac}</button> : null}
    </div>
  );
  return (
    <div className="tc-body" id="tcTdac">
      <h2 className="tc-h sm">{t.tdH}</h2>
      <p className="tc-lead">{t.tdHint}</p>
      <label className={`tc-frame tall${img ? ' has' : ''}`} id="tcTdFrame">
        {img ? <img src={img} alt="" /> : <span className="tc-doc" aria-hidden="true">+</span>}
        {busy === 'read' ? <span className="tc-busy" role="status">{t.reading}</span> : null}
        <input type="file" accept="image/*" onChange={(e) => { const f = e.target.files?.[0]; e.currentTarget.value = ''; if (f) void onTdac(f); }} />
      </label>
      <label className="tc-date" id="tcDate"><span>{t.leave}</span>
        <input type="date" value={depart} onChange={(e) => { setDepart(e.target.value); setErr(''); }} />
      </label>
      <p className="tc-priv">{t.tdNote}</p>
      {ok && p.pre ? <p className="tc-ok" role="status">✓ {fmtDay(ok.date, p.lang)}</p> : null}
      {err ? <p className="tc-err" id="tcErr" role="alert">{err}</p> : null}
      {!(ok && p.pre) ? (
        <button type="button" className="tc-btn" id="tcSend" disabled={!blob || !!busy} onClick={() => void sendTdac()}>{busy === 'send' ? t.sending : p.pre ? t.okSave : t.send}</button>
      ) : null}
      <button type="button" className="tc-link" id="tcToBp" onClick={() => p.setStep('bcbp')}>{t.useBp}</button>
    </div>
  );
}

/** A member's traveller page (card edit / Me / a ding). */
export function TravellerPage(props: {
  L: Tx; lang?: string; state: TravellerState | TravellerState2 | null; cardWho?: string | null; cardName?: string;
  onClose: () => void; onSent: (s: TravellerState2) => void; hooks?: Hooks;
}) {
  const lang = langOf(props.L, props.lang); const t = tcTx(lang);
  const st = props.state as TravellerState2 | null;
  const view = travellerView(st as TravellerState, props.cardWho);
  const [step, setStep] = useState<Step>('choose');
  // the tag ends at the end of the departure day (Bangkok): show that day, not the next midnight
  const exp = st?.until || st?.request?.expires_at || null;
  const until = st?.request?.depart_on || (exp ? new Date(Date.parse(exp) - 60_000).toISOString() : null);
  const head = (
    <div className="kx-hd tc-hd">
      <button type="button" className="kx-x" aria-label={t.close} onClick={step === 'choose' || view !== 'none' && view !== 'refused' ? props.onClose : () => setStep('choose')}>{step === 'choose' ? '✕' : '‹'}</button>
      <h1>{t.title}</h1><span className="kx-st" />
    </div>
  );
  if (view === 'pending' || view === 'approved') {
    return (
      <div className="kx-page tc" id="kxTraveller" data-state={view} lang={lang}>
        {head}
        <div className="tc-state" id={view === 'pending' ? 'ktPending' : 'ktApproved'} role="status">
          <span className={`tc-big ${view}`} aria-hidden="true">{view === 'pending' ? '✈' : '×2'}</span>
          <h2>{view === 'pending' ? t.pendH : t.okH}</h2>
          <p>{view === 'pending' ? t.pendP : tcF(t.okP, fmtDay(until, lang) || '–')}</p>
        </div>
        <div className="kx-cta"><button type="button" className="tc-btn ghost" id="ktDone" onClick={props.onClose}>{t.done}</button></div>
      </div>
    );
  }
  const refused = view === 'refused' ? why(t, st?.request?.reason_code) : '';
  return (
    <div className="kx-page tc" id="kxTraveller" data-state={view} data-step={step} lang={lang}>
      {head}
      <CheckBody lang={lang} t={t} pre={false} cardName={props.cardName || ''} step={step} setStep={setStep} refused={refused || undefined}
        hooks={props.hooks} onDone={props.onSent} onLocal={props.onClose} />
    </div>
  );
}

/** Before the account exists (landing → "Visiting Bangkok?"). The proof is read here and sent right after the card is made. */
export function TravellerJoin(props: { lang: string; onClose: () => void; onJoin: (via: 'line' | 'google' | 'email', traveller: boolean) => void; lineOn: boolean; googleOn: boolean; hooks?: Hooks }) {
  useBackLayerOver(true, props.onClose);
  const t = tcTx(props.lang);
  const [step, setStep] = useState<Step>('choose');
  const [ready, setReady] = useState(false);
  const [local, setLocal] = useState(false);
  useBackLayer(step !== 'choose' || local, () => { setLocal(false); setReady(false); setStep('choose'); });
  const join = (trav: boolean) => (
    <div className="tc-join" id={trav ? 'tcJoin' : 'tcLocalJoin'}>
      {trav ? <p className="tc-jh">{t.join}</p> : null}
      {props.lineOn ? <button type="button" className="tc-btn line" id={trav ? 'tcLine' : 'tcLocalLine'} onClick={() => props.onJoin('line', trav)}>{t.line}</button> : null}
      {props.googleOn ? <button type="button" className="tc-btn white" id={trav ? 'tcGoogle' : 'tcLocalGoogle'} onClick={() => props.onJoin('google', trav)}>{t.google}</button> : null}
      <button type="button" className="tc-link" id={trav ? 'tcEmail' : 'tcLocalEmail'} onClick={() => props.onJoin('email', trav)}>{t.email}</button>
    </div>
  );
  return (
    <div className="kx-page tc tc-pre" id="tcJoinPage" data-step={local ? 'local' : step} lang={props.lang} role="dialog" aria-modal="true">
      <div className="kx-hd tc-hd">
        <button type="button" className="kx-x" aria-label={t.close} onClick={step === 'choose' && !local ? props.onClose : () => { setLocal(false); setReady(false); setStep('choose'); }}>{step === 'choose' && !local ? '✕' : '‹'}</button>
        <h1>{local ? 'กริ๊ง! Kring' : t.title}</h1><span className="kx-st" />
      </div>
      {local ? (
        <div className="tc-body" id="tcLocalBody">
          <h2 className="tc-h">{t.localH}</h2>
          <p className="tc-lead gold">{t.localP}</p>
          {join(false)}
        </div>
      ) : (
        <>
          <CheckBody lang={props.lang} t={t} pre cardName="" step={step} setStep={(s) => { setReady(false); setStep(s); }} hooks={props.hooks}
            onDone={() => undefined} onReadyPre={() => setReady(true)} onLocal={() => { dropTravellerProof(); setLocal(true); }} />
          {ready ? join(true) : null}
        </>
      )}
    </div>
  );
}
