/**
 * Go-together group screen add-ons (17 Dec 2026, founder "Pls make 2,3 and 4", m460):
 *  2. "My plan" chips (transport, day, time, seat or zone-type options per event kind, taxi buddy) + each member's plan as small chips, matching chips highlighted.
 *  3. "Still going?" (day before / event morning) + "📍 I'm here" on the event day + "Who's here" (only the group).
 *  4. "Say hi in one tap": 3 event-specific ready questions with one-tap answers; answers show as chips under her name for the group.
 * What can be picked comes from the server (kr8_go_choices); the server only accepts those values. One language at a time.
 */
import { tx, dateLoc } from './tx';
import { useState } from 'react';

export type Plan = { tr?: string; day?: string; tm?: string; seat?: string; arr?: string; taxi?: boolean };
export type Answers = Record<string, string>;
export interface Choices { plan: { tr?: string[]; day?: string[]; tm?: boolean; seat?: string[]; arr?: string[]; taxi?: boolean }; qs: { k: string; o: string[] }[] }
export interface Phase { day?: string; at?: string | null; days?: number | null; st?: 'yes' | 'no' | 'here' | null; here_at?: string | null; ask?: boolean; here_open?: boolean }
export interface PlanPerson { user_id: string; first_name: string; photo: string | null; plan?: Plan; answers?: Answers; st?: 'yes' | 'no' | 'here' | null; here_at?: string | null; same_day?: boolean }

const BKK = 'Asia/Bangkok';
const L = (th: boolean, en: string, t: string) => (th ? t : en);
const hm = (iso: string | null | undefined, th: boolean) => {
  if (!iso) return '';
  try { const s = new Intl.DateTimeFormat('en-GB', { timeZone: BKK, hour: 'numeric', minute: '2-digit', hour12: false }).format(new Date(iso)).replace(/^0(\d)/, '$1'); return th ? `${s} น.` : s; } catch { return ''; }
};
const tmStr = (tm: string, th: boolean) => { const s = tm.replace(/^0(\d)/, '$1'); return th ? `${s} น.` : s; };

/** "Sun 27" / "อา. 27" from day_27 (month/year of the event) or 2027-01-16 */
export function dayLabel(code: string, th: boolean, eventIso?: string): string {
  let y = 0; let m = 0; let d = 0;
  const a = /^day_(\d{2})$/.exec(code); const b = /^(\d{4})-(\d{2})-(\d{2})$/.exec(code);
  if (b) { y = +b[1]; m = +b[2]; d = +b[3]; } else if (a && eventIso) {
    try { const p = new Intl.DateTimeFormat('en-CA', { timeZone: BKK, year: 'numeric', month: '2-digit' }).format(new Date(eventIso)).split('-'); y = +p[0]; m = +p[1]; d = +a[1]; } catch { return code; }
  } else return a ? a[1] : code;
  try { const wd = new Intl.DateTimeFormat((th ? 'th-TH' : dateLoc()), { timeZone: 'UTC', weekday: 'short' }).format(new Date(Date.UTC(y, m - 1, d, 5))); return `${wd} ${d}`; } catch { return String(d); }
}

const TR: Record<string, [string, string, string]> = {   // emoji, en, th
  bus: ['🚌', 'Bus', 'รถทัวร์'], train: ['🚆', 'Train', 'รถไฟ'], van: ['🚐', 'Van', 'รถตู้'], car: ['🚗', 'Car', 'รถยนต์'],
  bts: ['🚇', 'BTS/MRT', 'รถไฟฟ้า'], taxi: ['🚕', 'Taxi', 'แท็กซี่'], walk: ['🚶', 'Walk', 'เดินไป'],
};
const trLabel = (k: string, th: boolean, kind?: string) => { const x = TR[k]; if (!x) return k; if (k === 'car' && kind === 'trip_home') return `${x[0]} ${th ? 'รถยนต์/แท็กซี่' : tx('Car or taxi')}`; return `${x[0]} ${th ? x[2] : tx(x[1])}`; };
const SEAT: Record<string, [string, string]> = { front: ['Front seats', 'นั่งหน้า'], middle: ['Middle seats', 'นั่งกลาง'], back: ['Back seats', 'นั่งหลัง'] };
const ARR: Record<string, [string, string]> = { early: ['Arrive early', 'ไปถึงก่อนเวลา'], ontime: ['On time', 'ไปตรงเวลา'] };
const TIMES: string[] = Array.from({ length: 38 }, (_, i) => { const mins = 5 * 60 + i * 30; return `${String(Math.floor(mins / 60)).padStart(2, '0')}:${mins % 60 ? '30' : '00'}`; });

/** the 3 ready questions, per event kind; option text (card) and chip text (under a name, '' = no chip) */
function qText(k: string, th: boolean, kind: string | undefined, who: string): string {
  if (k === 'first') {
    if (kind === 'trip_home') return L(th, 'First time going home by bus?', 'กลับบ้านด้วยรถทัวร์ครั้งแรกไหม?');
    if (kind === 'concert') return who ? L(th, `First ${who} concert?`, `ดูคอนเสิร์ต ${who} ครั้งแรกไหม?`) : L(th, 'First time at this concert?', 'ดูคอนเสิร์ตนี้ครั้งแรกไหม?');
    return L(th, 'First time joining?', 'มาครั้งแรกไหม?');
  }
  const m: Record<string, [string, string]> = { day: ['Which day?', 'ไปวันไหน?'], early: ['Meet at the terminal early?', 'เจอกันที่สถานีก่อนไหม?'], zone: ['Which zone?', 'อยู่โซนไหน?'],
    meet: ['Meet before or after?', 'เจอกันก่อนหรือหลังงาน?'], with: ['Coming solo?', 'มาคนเดียวไหม?'], after: ['Hang out after?', 'ไปต่อหลังจบไหม?'] };
  return m[k] ? (th ? m[k][1] : m[k][0]) : k;
}
const OPT: Record<string, Record<string, [string, string, string, string]>> = {   // option: en, th, chip en, chip th
  first: { yes: ['Yes, first time!', 'ครั้งแรกเลย!', 'First time', 'ครั้งแรก'], no: ['Been before', 'เคยแล้ว', 'Been before', 'เคยแล้ว'] },
  early: { yes: ['Yes, let’s', 'เจอกันเลย', 'Meet early', 'เจอกันก่อน'], no: ['No need', 'ไม่เป็นไร', '', ''] },
  zone: { vip: ['VIP', 'VIP', 'VIP', 'VIP'], a: ['Zone A', 'โซน A', 'Zone A', 'โซน A'], b: ['Zone B', 'โซน B', 'Zone B', 'โซน B'], stand: ['Standing', 'บัตรยืน', 'Standing', 'บัตรยืน'] },
  meet: { before: ['Before', 'ก่อนงาน', 'Before', 'ก่อนงาน'], after: ['After', 'หลังงาน', 'After', 'หลังงาน'], both: ['Both', 'ทั้งคู่', 'Before & after', 'ก่อนและหลังงาน'] },
  with: { solo: ['Solo', 'มาคนเดียว', 'Solo', 'มาคนเดียว'], friend: ['With a friend', 'มากับเพื่อน', 'With a friend', 'มากับเพื่อน'] },
  after: { yes: ['Yes!', 'ไปสิ', 'Up for after', 'ไปต่อได้'], maybe: ['Maybe', 'อาจจะ', 'Maybe after', 'อาจไปต่อ'], no: ['Not this time', 'รอบหน้านะ', '', ''] },
};
const optText = (k: string, o: string, th: boolean, ev?: string) => (k === 'day' ? dayLabel(o, th, ev) : OPT[k]?.[o] ? OPT[k][o][th ? 1 : 0] : o);
const chipText = (k: string, o: string, th: boolean, _ev?: string) => (k === 'day' ? '' : OPT[k]?.[o] ? OPT[k][o][th ? 3 : 2] : '');
/** "IU" from "IU 16 Jan" / "IU 16 ม.ค." */
export const artistOf = (tag: string) => tag.replace(/\s*\d{1,2}\s*[A-Za-z\u0E00-\u0E7F.]+\s*$/, '').trim();

/** the travel chip text: "🚌 Bus · Sun 27 · 8:00" */
function planMain(p: Plan | undefined, th: boolean, kind: string | undefined, ev?: string): string {
  if (!p) return '';
  const bits: string[] = [];
  if (p.tr) bits.push(trLabel(p.tr, th, kind));
  if (p.day) bits.push(dayLabel(p.day, th, ev));
  if (p.tm) bits.push(tmStr(p.tm, th));
  return bits.join(' · ');
}

/** small chips under a member's name: plan + answers; a chip that matches HER plan/answer is highlighted */
export function MemberChips(p: { x: PlanPerson; mine: Plan; myAns: Answers; th: boolean; kind?: string; ev?: string }) {
  const { x, mine, myAns, th, kind, ev } = p;
  const pl = x.plan || {};
  const chips: { t: string; on: boolean; k: string }[] = [];
  const main = planMain(pl, th, kind, ev);
  if (main) {
    // same bus = same transport and day, and the same time when both set one
    const same = !!pl.tr && pl.tr === mine.tr && pl.day === mine.day && (!pl.tm || !mine.tm || pl.tm === mine.tm);
    chips.push({ k: 'm', t: main, on: same });
  }
  if (pl.seat && SEAT[pl.seat]) chips.push({ k: 's', t: th ? SEAT[pl.seat][1] : SEAT[pl.seat][0], on: pl.seat === mine.seat });
  if (pl.arr && ARR[pl.arr]) chips.push({ k: 'a', t: th ? ARR[pl.arr][1] : ARR[pl.arr][0], on: pl.arr === mine.arr });
  if (pl.taxi) chips.push({ k: 't', t: th ? '🚕 แชร์แท็กซี่' : tx('🚕 Taxi buddy'), on: !!mine.taxi });
  for (const [k, o] of Object.entries(x.answers || {})) { const t = chipText(k, o, th, ev); if (t) chips.push({ k: 'q' + k, t, on: myAns[k] === o }); }
  if (!chips.length) return null;
  return <span className="gp-chips">{chips.map((c) => <span key={c.k} className={`gp-c${c.on ? ' on' : ''}`}>{c.t}</span>)}</span>;
}

/** Feature 2: "My plan" card */
export function MyPlanCard(p: { th: boolean; kind?: string; ev?: string; choices: Choices['plan']; plan: Plan; onSave: (next: Plan) => void }) {
  const { th, kind, ev, choices: c, plan } = p;
  const set = (patch: Plan) => { const n: Plan = { ...plan, ...patch }; (Object.keys(n) as (keyof Plan)[]).forEach((k) => { if (n[k] === undefined || n[k] === '' || n[k] === false) delete n[k]; }); p.onSave(n); };
  const sel = (id: string, label: string, val: string | undefined, opts: [string, string][], onPick: (v: string | undefined) => void) => (
    <label className={`gp-chip gp-sel${val ? ' on' : ''}`} htmlFor={id}>
      <span>{label}</span>
      <select id={id} value={val || ''} onChange={(e) => onPick(e.target.value || undefined)} aria-label={label}>
        <option value="">{'—'}</option>
        {opts.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
      </select>
    </label>
  );
  return (
    <section className="gp-card" aria-label={th ? 'แผนของฉัน' : tx('My plan')} id="ggPlan">
      <div className="gp-hd"><h3>{th ? 'แผนของฉัน' : tx('My plan')}</h3><span className="gp-pill">{th ? 'เห็นเฉพาะในกลุ่ม' : tx('Only the group sees it')}</span></div>
      <div className="gp-row">
        {(c.tr || []).map((k) => <button key={k} type="button" className={`gp-chip${plan.tr === k ? ' on' : ''}`} aria-pressed={plan.tr === k} onClick={() => set({ tr: plan.tr === k ? undefined : k })}>{trLabel(k, th, kind)}</button>)}
        {c.day && c.day.length ? sel('gpDay', plan.day ? dayLabel(plan.day, th, ev) : (th ? 'วันไหน ▾' : tx('Day ▾')), plan.day, c.day.map((d) => [d, dayLabel(d, th, ev)]), (v) => set({ day: v })) : null}
        {c.tm ? sel('gpTm', plan.tm ? tmStr(plan.tm, th) : (th ? 'เวลา ▾' : tx('Time ▾')), plan.tm, TIMES.map((t) => [t, tmStr(t, th)]), (v) => set({ tm: v })) : null}
        {c.seat && c.seat.length ? sel('gpSeat', plan.seat && SEAT[plan.seat] ? SEAT[plan.seat][th ? 1 : 0] : (th ? 'ที่นั่ง ▾' : tx('Seat ▾')), plan.seat, c.seat.map((s) => [s, SEAT[s] ? SEAT[s][th ? 1 : 0] : s]), (v) => set({ seat: v })) : null}
        {(c.arr || []).map((k) => <button key={k} type="button" className={`gp-chip${plan.arr === k ? ' on' : ''}`} aria-pressed={plan.arr === k} onClick={() => set({ arr: plan.arr === k ? undefined : k })}>{ARR[k] ? ARR[k][th ? 1 : 0] : k}</button>)}
        {c.taxi ? <button type="button" className={`gp-chip gp-taxi${plan.taxi ? ' on' : ''}`} aria-pressed={!!plan.taxi} onClick={() => set({ taxi: !plan.taxi })}>{th ? '🚕 หาเพื่อนแชร์แท็กซี่' : tx('🚕 Need a taxi buddy')}</button> : null}
      </div>
    </section>
  );
}

/** Feature 4: "Say hi in one tap" (3 ready questions). Shown on joining and until all are answered; then one quiet line with Edit. */
export function ReadyQuestions(p: { th: boolean; kind?: string; ev?: string; tag: string; qs: Choices['qs']; ans: Answers; plan: Plan; onAnswer: (k: string, o: string) => void }) {
  const { th, kind, ev, qs, ans, plan } = p;
  const val = (k: string) => (k === 'day' ? plan.day : ans[k]);
  const done = qs.length > 0 && qs.every((q) => !!val(q.k));
  const [edit, setEdit] = useState(false);
  if (!qs.length) return null;
  if (done && !edit) {
    const mine = qs.map((q) => { const v = val(q.k) || ''; return q.k === 'day' ? dayLabel(v, th, ev) : (chipText(q.k, v, th, ev) || optText(q.k, v, th, ev)); }).filter(Boolean);
    return (
      <p className="gp-mine" id="ggMyAnswers"><span>{th ? 'คำตอบของคุณ' : tx('Your answers')}</span>{mine.map((t) => <span key={t} className="gp-c">{t}</span>)}
        <button type="button" className="gp-edit" onClick={() => setEdit(true)}>{th ? 'แก้ไข' : tx('Edit')}</button></p>
    );
  }
  const who = artistOf(p.tag);
  return (
    <section className="gp-card" aria-label={th ? 'ทักทายแบบแตะเดียว' : tx('Say hi in one tap')} id="ggQs">
      <div className="gp-hd"><h3>{th ? 'ทักทายแบบแตะเดียว' : tx('Say hi in one tap')}</h3>{done ? <button type="button" className="gp-edit" onClick={() => setEdit(false)}>{th ? 'เสร็จแล้ว' : tx('Done')}</button> : null}</div>
      {qs.map((q) => (
        <div key={q.k} className="gp-q" role="group" aria-label={qText(q.k, th, kind, who)}>
          <p>{qText(q.k, th, kind, who)}</p>
          <div className="gp-row">
            {q.o.map((o) => <button key={o} type="button" className={`gp-chip${val(q.k) === o ? ' on' : ''}`} aria-pressed={val(q.k) === o} onClick={() => p.onAnswer(q.k, o)}>{optText(q.k, o, th, ev)}</button>)}
          </div>
        </div>
      ))}
    </section>
  );
}

/** Feature 3: "Still going?" card, "📍 I'm here" button and "Who's here" (only the group) */
export function StillGoing(p: { th: boolean; phase: Phase; busy: boolean; onStatus: (s: 'yes' | 'no' | 'here') => void; people: PlanPerson[] }) {
  const { th, phase, busy } = p;
  const st = phase.st || null;
  const showWho = phase.days === 0;
  const who = p.people.filter((x) => x.same_day);
  const rank = (x: PlanPerson) => (x.st === 'here' ? 0 : x.st === 'yes' ? 1 : x.st === 'no' ? 3 : 2);
  return (
    <>
      {phase.ask && st !== 'here' ? (
        <section className="gp-card" aria-label={th ? 'ยังไปอยู่ไหม?' : tx('Still going?')} id="ggStill">
          <h3>{th ? 'ยังไปอยู่ไหม?' : tx('Still going?')}</h3>
          <div className="gp-two">
            <button type="button" className={`gp-yes${st === 'yes' ? ' on' : ''}`} aria-pressed={st === 'yes'} disabled={busy} onClick={() => p.onStatus('yes')}>{th ? '✓ ไปแน่นอน' : tx('✓ Yes, I’m going')}</button>
            <button type="button" className={`gp-no${st === 'no' ? ' on' : ''}`} aria-pressed={st === 'no'} disabled={busy} onClick={() => p.onStatus('no')}>{th ? 'ไปไม่ได้แล้ว' : tx('Can’t make it')}</button>
          </div>
        </section>
      ) : null}
      {phase.here_open ? (
        st === 'here'
          ? <p className="gp-herebtn done" id="ggHereDone">{th ? `📍 คุณถึงแล้ว · ${hm(phase.here_at, true)}` : tx("📍 You’re here · {0}", hm(phase.here_at, false))}</p>
          : <button type="button" className="gp-herebtn" id="ggHere" disabled={busy} onClick={() => p.onStatus('here')}>{th ? '📍 ฉันถึงแล้ว' : tx('📍 I’m here')}</button>
      ) : null}
      {showWho && who.length ? (
        <section className="gp-card" aria-label={th ? 'ใครถึงแล้วบ้าง' : tx('Who’s here')} id="ggWho">
          <div className="gp-hd"><h3>{th ? 'ใครถึงแล้วบ้าง' : tx('Who’s here')}</h3><span className="gp-pill">{th ? '🔒 เห็นเฉพาะในกลุ่ม' : tx('🔒 Only the group')}</span></div>
          <ul className="gp-who">
            {[...who].sort((a, b) => rank(a) - rank(b)).map((x) => {
              const ch = (Array.from((x.first_name || '?').trim())[0] || '?').toUpperCase();
              return (
                <li key={x.user_id}>
                  {x.photo ? <img src={x.photo} alt="" loading="lazy" decoding="async" /> : <span className="gg-ini" aria-hidden="true">{ch}</span>}
                  <b>{x.first_name}</b>
                  {x.st === 'here' ? <span className="gp-s here">{th ? `📍 ถึงแล้ว · ${hm(x.here_at, true)}` : tx("📍 Here · {0}", hm(x.here_at, false))}</span>
                    : x.st === 'yes' ? <span className="gp-s way">{th ? 'กำลังไป' : tx('On the way')}</span>
                      : x.st === 'no' ? <span className="gp-s no">{th ? 'ไปไม่ได้' : tx('Can’t make it')}</span>
                        : <span className="gp-s no">{th ? 'ยังไม่ตอบ' : tx('No reply yet')}</span>}
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}
    </>
  );
}
