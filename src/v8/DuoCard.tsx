/**
 * Duo streak (3 Dec 2026, m291). After sign-up through a friend's link or a host-of-the-week invite: a slim card for 3 days with both faces,
 * three day dots and one line. Tapping it opens the existing daily tasks. The inviter sees "<Name> is on day 2 of 3 with you" in the activity list (in-app only).
 * Everything is decided on the server (kr8_duo_touch counts a day only when the invitee finishes a daily task that Bangkok date). One language at a time.
 */
import { tx as tx8 } from './tx';
import { useEffect, useRef, useState } from 'react';
import './duoCard.css';
import { TasksSheet, useTasks } from './V5Tasks';
import { v5DuoAsInviter, v5DuoMine, v5DuoTouch, type V5Duo, type V5DuoRow } from './v5Live';
import { kxRefCard } from './v5Kx';

const testHost = (): boolean => { try { return !/(^|\.)kringapp\.com$/.test(location.hostname); } catch { return false; } };
const demoMode = (): string => { try { return testHost() ? new URLSearchParams(location.search).get('kd') || '' : ''; } catch { return ''; } };
const T = {
  en: { line: 'Do today’s task to keep your duo streak', solo: 'First 3 days', soloLine: 'Do today’s task to keep your streak', done: 'Today is done. Come back tomorrow.', today: 'Today', tom: 'Tomorrow', after: 'Day after', with: (n: string) => `You + ${n}`, dayOf: (n: number) => `day ${n} of 3`, close: 'Duo streak' },
  th: { line: 'ทำภารกิจวันนี้เพื่อรักษาสตรีคคู่ของคุณ', solo: '3 วันแรก', soloLine: 'ทำภารกิจวันนี้เพื่อรักษาสตรีคของคุณ', done: 'วันนี้ครบแล้ว พรุ่งนี้มาต่อนะ', today: 'วันนี้', tom: 'พรุ่งนี้', after: 'มะรืน', with: (n: string) => `คุณ + ${n}`, dayOf: (n: number) => `วันที่ ${n} จาก 3`, close: 'สตรีคคู่' },
} as const;
const first = (n: string) => (String(n || '').replace(/\p{Extended_Pictographic}|️|‍/gu, '').replace(/[^\p{L}\p{N}\p{M} .'-]/gu, '').trim().split(/\s+/)[0] || '').slice(0, 18);

export function DuoCard(props: { lang: string; signedIn: boolean; myName?: string; myPhoto?: string | null; onAsk: (q: string | null) => void; onVerify: () => void }) {
  const tx = props.lang === 'th' ? T.th : tx8(T.en);
  const demo = demoMode();
  const [d, setD] = useState<V5Duo | null>(null);
  const [open, setOpen] = useState(false);
  const [exp, setExp] = useState(false);
  const { data } = useTasks();
  const last = useRef('');
  useEffect(() => {
    let on = true;
    if (demo === 'duo') {
      void kxRefCard('k00074').then((c) => { if (on) setD({ inviter: 'x', inviter_name: c?.name || 'Jasmines', inviter_photo: c?.photo || null, days: 0, today_done: false, done: false, rings: 10, open: true }); }).catch(() => undefined);
      return () => { on = false; };
    }
    if (!props.signedIn) return undefined;
    void v5DuoMine().then((m) => { if (on) setD(m); });
    return () => { on = false; };
  }, [props.signedIn, demo]);
  // a finished daily task is what counts: ask the server again whenever the tasks change
  useEffect(() => {
    if (!props.signedIn || demo) return;
    const sig = JSON.stringify((data?.tasks || []).map((x) => [x.id, (x as { claimed?: boolean }).claimed]));
    if (sig === last.current) return; last.current = sig;
    void v5DuoTouch().then((m) => { if (m) setD(m); });
  }, [data, props.signedIn, demo]);
  if (!d || !d.open || d.done) return null;
  const name = first(d.inviter_name);
  const solo = d.friend === false;   // 25 Dec (founder): no link = a host of the week they never met; no name, no face
  const dots = [tx.today, tx.tom, tx.after];
  const dayN = Math.max(1, Math.min(3, d.days + (d.today_done ? 0 : 1)));
  return (
    <>
      <div className={`duo${exp ? ' exp' : ''}`} id="duoCard" lang={props.lang}>
        <button type="button" className="duo-p" aria-expanded={exp} onClick={() => setExp(!exp)}>
          <span className="duo-pt">{solo ? tx.solo : tx.with(name)} · {tx.dayOf(dayN)}</span>
          <span className="duo-pd" aria-hidden="true">{[0, 1, 2].map((i) => <i key={i} className={i < d.days ? 'on' : i === d.days && !d.today_done ? 'now' : ''} />)}</span>
        </button>
        {exp ? (
          <button type="button" className="duo-x" onClick={() => setOpen(true)}>
            <span className="duo-f" aria-hidden="true">
              {props.myPhoto ? <img src={props.myPhoto} alt="" /> : <i>{(first(props.myName || '') || 'K').slice(0, 1).toUpperCase()}</i>}
              {solo ? null : d.inviter_photo ? <img src={d.inviter_photo} alt="" /> : <i>{name.slice(0, 1).toUpperCase()}</i>}
            </span>
            <span className="duo-t"><small>{d.today_done ? tx.done : solo ? tx.soloLine : tx.line}</small>
              <span className="duo-d" aria-hidden="true">{dots.map((l, i) => <em key={l} className={i < d.days ? 'on' : i === d.days && !d.today_done ? 'now' : ''}><i />{l}</em>)}</span></span>
          </button>
        ) : null}
      </div>
      {open ? <TasksSheet lang={props.lang} onClose={() => setOpen(false)} onAsk={(q) => { setOpen(false); props.onAsk(q); }} onFace={() => { setOpen(false); props.onVerify(); }} /> : null}
    </>
  );
}

/** Rows for the inviter's activity list: "<Name> is on day 2 of 3 with you". */
export function DuoActivityRows(props: { lang: string; onPerson: (id: string) => void }) {
  const th = props.lang === 'th';
  const [rows, setRows] = useState<V5DuoRow[]>([]);
  useEffect(() => { let on = true; void v5DuoAsInviter().then((r) => { if (on) setRows(r); }); return () => { on = false; }; }, []);
  if (!rows.length) return null;
  return (
    <>
      {rows.slice(0, 5).map((r) => {
        const n = first(r.name);
        const line = r.done ? (th ? `${n} ทำสตรีคคู่ 3 วันกับคุณครบแล้ว` : tx8("{0} finished the 3-day duo streak with you", n))
          : (th ? `${n} อยู่วันที่ ${Math.max(1, Math.min(3, r.days + 1))} จาก 3 กับคุณ` : tx8("{0} is on day {1} of 3 with you", n, Math.max(1, Math.min(3, r.days + 1))));
        return (
          <div key={r.user_id} className="li new cn-act" data-activity="duo">
            <button type="button" className="av" aria-label={n} onClick={() => props.onPerson(r.user_id)}><i className="kx-av" style={{ width: 44, height: 44 }} aria-hidden="true">{n.slice(0, 1).toUpperCase()}</i></button>
            <button type="button" className="who" onClick={() => props.onPerson(r.user_id)}><span className="n">{line}</span></button>
          </div>
        );
      })}
    </>
  );
}
