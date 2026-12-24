/**
 * 24 Dec: Block and Report never fire on one tap. One small sheet for the whole app:
 * block: "Block <name>? You won't see each other." [Block] [Cancel]
 * report: a reason the server already takes + an optional line, then thank you, with Block as a second choice.
 * The caller keeps doing the real work (and its own toasts); this only asks first. A second tap does nothing.
 */
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useBackLayerOver } from './backStack';
import { tx } from './tx';
import './revamp7.css';

export type SafeReason = 'spam' | 'unsafe' | 'stolen';
export interface SafeReq {
  name: string;
  /** block right away after the confirm (the caller shows the result) */
  block?: () => unknown;
  /** given = the sheet starts with the reasons; must throw when the report did not reach the server */
  report?: (reason: SafeReason, note: string) => Promise<unknown>;
}
const EVT = 'kr8:safe';
export const openSafe = (r: SafeReq) => { window.dispatchEvent(new CustomEvent<SafeReq>(EVT, { detail: r })); };

export const safeTx = (lang: string) => (lang === 'th'
  ? { q: (n: string) => `บล็อก ${n || 'คนนี้'} ไหม จะไม่เห็นกันอีกนะ`, block: 'บล็อก', cancel: 'ยกเลิก', why: 'ทำไมถึงรายงาน', spam: 'สแปมหรือหลอกลวง', unsafe: 'ไม่ปลอดภัย อนาจาร หรือคุกคาม', stolen: 'ใช้คลิปคนอื่นหรือแอบอ้างเป็นคนอื่น', note: 'บอกเพิ่มได้ (ไม่บังคับ)', send: 'ส่ง', thanks: 'ขอบคุณนะ ทีมงานดูทุกรายงาน', too: 'บล็อกด้วยไหม', close: 'ปิด', done: 'บล็อกแล้ว เลิกบล็อกได้ในการตั้งค่านะ' }
  : { q: (n: string) => tx('Block {0}? You won’t see each other.', n || tx('this person')), block: tx('Block'), cancel: tx('Cancel'), why: tx('Why are you reporting it?'), spam: tx('Spam or scam'), unsafe: tx('Unsafe, adult or harassment'), stolen: tx('Stolen clip or pretending to be someone'), note: tx('Add a note (optional)'), send: tx('Send'), thanks: tx('Thank you, our team reviews every report'), too: tx('Block too?'), close: tx('Close'), done: tx('Blocked. You can undo it in Settings.') });

type Step = 'block' | 'why' | 'note' | 'thanks';
export function SafeHost({ lang }: { lang: string }) {
  const [req, setReq] = useState<SafeReq | null>(null);
  const [step, setStep] = useState<Step>('block');
  const [reason, setReason] = useState<SafeReason>('spam');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  useEffect(() => {
    const on = (e: Event) => { const r = (e as CustomEvent<SafeReq>).detail; busyRef.current = false; setBusy(false); setNote(''); setStep(r.report ? 'why' : 'block'); setReq(r); };
    window.addEventListener(EVT, on);
    return () => window.removeEventListener(EVT, on);
  }, []);
  const close = () => setReq(null);
  useBackLayerOver(!!req, close);
  if (!req) return null;
  const w = safeTx(lang);
  const doBlock = () => { if (busyRef.current) return; busyRef.current = true; close(); void req.block?.(); };
  const send = () => {
    if (busyRef.current || !req.report) return; busyRef.current = true; setBusy(true);
    req.report(reason, note.trim()).then(() => setStep('thanks')).catch(close).finally(() => { busyRef.current = false; setBusy(false); });
  };
  return createPortal(
    <div className="soi-layer" lang={lang}><div className="soi-shade" onClick={close} />
      <div className="soi-sheet soi-menu" id="safeSheet" role="dialog" aria-label={step === 'block' ? w.block : w.why}>
        {step === 'block' ? <><h3>{w.q(req.name)}</h3><button type="button" className="soi-row danger" id="safeBlock" onClick={doBlock}>{w.block}</button></> : null}
        {step === 'why' ? <><h3>{w.why}</h3>{(['spam', 'unsafe', 'stolen'] as SafeReason[]).map((r) => <button type="button" key={r} className="soi-row" data-reason={r} onClick={() => { setReason(r); setStep('note'); }}>{w[r]}</button>)}</> : null}
        {step === 'note' ? <><h3>{w[reason]}</h3><textarea id="safeNote" rows={1} maxLength={160} style={{ minHeight: 52, margin: '8px 0' }} placeholder={w.note} aria-label={w.note} value={note} onChange={(e) => setNote(e.target.value.replace(/\n/g, ' '))} />
          <button type="button" className="soi-row danger" id="safeSend" disabled={busy} onClick={send}>{w.send}</button></> : null}
        {step === 'thanks' ? <><h3>{w.thanks}</h3>{req.block ? <button type="button" className="soi-row danger" id="safeToo" onClick={() => setStep('block')}>{w.too}</button> : null}</> : null}
        <button type="button" className="soi-row x" onClick={close}>{step === 'thanks' ? w.close : w.cancel}</button>
      </div>
    </div>, document.body);
}
