/**
 * 17 Dec 2026 (founder yes 23:05, m461). Screens for "A · Plan chip" and "#4 Today near you" (approved mockups plan_A, today_1..3):
 *  · PlanChipRow   New Reel composer: a small "📍 Plan" chip under the caption -> When / Spots / Women only (place = the Add place row)
 *  · PlanLine      ONE slim line above the name row on a Reel in the Feed: "📍 <place> · <day time>", joined faces, Join
 *  · TodayBubble   first bubble in the People stories row (Kaew, ☀️ badge)
 *  · TodayCard     story-card style: 3 picks near her area + the 4th "Got your own plan tonight?" slide
 *                   21 Dec (founder lock): opens on the Today board (todayBoard.tsx): On today, Mask, Slang, Wish all at once; a tile opens this list
 * Joining a plan = the go-together group (kr8_go_join + group screen). One language at a time (th).
 */
import { useBackLayer, useBackLayerOver } from './backStack';
import { tx, txLang } from './tx';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { initialAvatar } from './v8Data';
import {
  SPOTS_MAX, SPOTS_MIN, areaLabel, clampSpots, dayChipLabel, draftFromPick, fromLocalInput, mapsDir, pickPlanText, planErr, planJoin, planLineText,
  planWhenLabel, spotsLeft, toLocalInput, todaySub, whenAt, type PlanCard, type PlanDraft, type PlanWhen, type TodayList, type TodayPick,
} from './planTodayLogic';
import { PageSay, SlangSection, TB_BG, TodayBoard, WishSection, ownPlanPhoto, photoPos, pickPhoto, useAir, type WishKind } from './todayBoard';
import { ToolView, ToolsBoard, toolName, type ToolId } from './todayTools';
import { featureOpen } from './featureLog';
import './planToday.css';

const base = () => (import.meta.env.BASE_URL || '/app/');
const kaewSrc = () => `${base()}media/parrots/twins/kaew.webp`;
/** the Today bubble's parrot picture (People row + Feed row) */
export const TODAY_BUBBLE_IMG = () => kaewSrc();
const mangoSrc = () => `${base()}media/parrots/twins/mango.webp`;
const Pin = () => <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d="M12 2.5a6.5 6.5 0 0 0-6.5 6.5c0 4.8 6.5 12.5 6.5 12.5s6.5-7.7 6.5-12.5A6.5 6.5 0 0 0 12 2.5zm0 9a2.5 2.5 0 1 1 0-5 2.5 2.5 0 0 1 0 5z" /></svg>;

// ───────────── composer ─────────────
export function PlanChipRow(p: { th: boolean; draft: PlanDraft; onDraft: (d: PlanDraft) => void; canWomen: boolean; disabled?: boolean }) {
  const { th, draft: d } = p;
  const [open, setOpen] = useState(d.on);
  useEffect(() => { if (d.on) setOpen(true); }, [d.on]);
  const pickRef = useRef<HTMLInputElement>(null);
  const set = (x: Partial<PlanDraft>) => p.onDraft({ ...d, ...x });
  const when = (w: PlanWhen) => {
    if (w === 'pick') { set({ when: 'pick' }); setTimeout(() => { try { pickRef.current?.showPicker?.(); } catch { pickRef.current?.focus(); } }, 0); return; }
    set({ when: w, at: whenAt(w) });
  };
  const toggle = () => { if (d.on) { p.onDraft({ ...d, on: false }); setOpen(false); } else { p.onDraft({ ...d, on: true }); setOpen(true); } };
  const W: [PlanWhen, string][] = [['tonight', th ? 'คืนนี้' : tx('Tonight')], ['tomorrow', th ? 'พรุ่งนี้' : tx('Tomorrow')], ['day', dayChipLabel(th)], ['pick', th ? 'เลือกเวลา' : tx('Pick')]];
  const label = planWhenLabel(th, d.at);
  return (
    <div className="pl-cmp" id="goPlanBox">
      <div className="pl-chips">
        <button type="button" className={`pl-chip main${d.on ? ' on' : ''}`} id="goPlanChip" aria-pressed={d.on} disabled={p.disabled} onClick={toggle}><Pin />{th ? 'แผน' : tx('Plan')}</button>
        {d.on ? <>
          <button type="button" className="pl-chip" id="goPlanWhenChip" disabled={p.disabled} onClick={() => setOpen(!open)}>{label}</button>
          <button type="button" className="pl-chip" id="goPlanSpotsChip" disabled={p.disabled} onClick={() => setOpen(!open)}>{th ? `${d.spots} คน` : tx("{0} spots", d.spots)}</button>
          {d.women ? <span className="pl-chip wo">{th ? 'ผู้หญิงเท่านั้น' : tx('Women only')}</span> : null}
        </> : <span className="pl-hint">{th ? 'ชวนคนมาด้วยกัน' : tx('Let others join you')}</span>}
      </div>
      {d.on && open ? (
        <div className="pl-panel" id="goPlanPanel">
          <div className="pl-lbl">{th ? 'เมื่อไหร่' : tx('When')}</div>
          <div className="pl-when" role="radiogroup" aria-label={th ? 'เมื่อไหร่' : tx('When')}>
            {W.map(([k, t]) => (
              <button type="button" role="radio" aria-checked={d.when === k} key={k} data-when={k} className={d.when === k ? 'on' : ''} disabled={p.disabled} onClick={() => when(k)}>
                {t}
              </button>
            ))}
            <input ref={pickRef} type="datetime-local" className="pl-dt" id="goPlanPick" aria-label={th ? 'เลือกเวลา' : tx('Pick a time')} value={toLocalInput(d.at)}
              onChange={(e) => { const iso = fromLocalInput(e.target.value); if (iso) set({ when: 'pick', at: iso }); }} />
          </div>
          <div className="pl-row">
            <span>{th ? 'จำนวนคน' : tx('Spots')}</span>
            <div className="pl-step">
              <button type="button" aria-label={th ? 'ลด' : tx('Fewer')} id="goPlanMinus" disabled={p.disabled || d.spots <= SPOTS_MIN} onClick={() => set({ spots: clampSpots(d.spots - 1) })}>−</button>
              <b id="goPlanSpots" aria-live="polite">{d.spots}</b>
              <button type="button" aria-label={th ? 'เพิ่ม' : tx('More')} id="goPlanPlus" disabled={p.disabled || d.spots >= SPOTS_MAX} onClick={() => set({ spots: clampSpots(d.spots + 1) })}>+</button>
            </div>
          </div>
          <label className={`pl-row pl-wo${p.canWomen ? '' : ' na'}`}>
            <span>🔒 {th ? 'ผู้หญิงเท่านั้น' : tx('Women only')}</span>
            <input type="checkbox" role="switch" id="goPlanWomen" checked={d.women} disabled={p.disabled || !p.canWomen} onChange={(e) => set({ women: e.target.checked })} />
            <i aria-hidden="true" />
          </label>
        </div>
      ) : null}
    </div>
  );
}

// ───────────── Feed: one slim line ─────────────
export function PlanLine(p: { th: boolean; plan: PlanCard; onJoin: (c: PlanCard) => void; onOpen: (c: PlanCard) => void }) {
  const { th, plan: c } = p;
  const faces = [c.host, ...c.faces].filter(Boolean).slice(0, 2) as NonNullable<PlanCard['host']>[];
  const full = !c.joined && !c.mine && spotsLeft(c) <= 0;
  const inIt = c.joined || c.mine;
  return (
    <div className="pl-line" data-plan={c.slug} onClick={(e) => e.stopPropagation()}>
      <button type="button" className="pl-what" onClick={() => (inIt ? p.onOpen(c) : p.onJoin(c))} aria-label={planLineText(th, c)}>
        <Pin /><span className="pl-pl">{th ? c.place_th || c.place_en : c.place_en}</span><span className="pl-t">· {planWhenLabel(th, c.at)}</span>
      </button>
      <span className="pl-faces" aria-hidden="true">
        {faces.map((f, i) => <i key={f.user_id} className={i > 0 && !inIt && !f.clear ? 'blur' : ''} style={{ backgroundImage: `url("${f.photo || initialAvatar(f.first_name)}")` }} />)}
      </span>
      <button type="button" className={`pl-join${inIt ? ' in' : ''}`} data-act="plan-join" disabled={full} onClick={() => (inIt ? p.onOpen(c) : p.onJoin(c))}>
        {c.mine ? (th ? 'แผนของคุณ' : tx('Your plan')) : c.joined ? (th ? 'ไปด้วย ✓' : tx('Joined ✓')) : full ? (th ? 'เต็มแล้ว' : tx('Full')) : (th ? 'ไปด้วย' : tx('Join'))}
      </button>
    </div>
  );
}

// ───────────── People: the Today bubble + card ─────────────
export function TodayBubble(p: { th: boolean; seen: boolean; onOpen: () => void }) {
  return (
    <button type="button" className={`pst-b today${p.seen ? ' seen' : ''}`} id="pplTodayBubble" aria-label={p.th ? 'วันนี้ใกล้คุณ' : tx('Today near you')} onClick={p.onOpen}>
      <span className="pst-ring"><span className="pst-img kaew" style={{ backgroundImage: `url("${kaewSrc()}")` }} /><span className="pst-gi" aria-hidden="true">☀️</span></span>
      <span className="pst-n">{p.th ? 'วันนี้' : tx('Today')}</span>
    </button>
  );
}

/** 23 Dec: the Soi street's Today and Tools signs open this card on the People tab, as soon as today's list is there */
let want: 'today' | 'tools' | null = null; let wantAt = 0;
export const askTodayCard = (w: 'today' | 'tools') => { want = w; wantAt = Date.now(); window.dispatchEvent(new Event('kr8:today')); };
export const takeTodayCard = (): 'today' | 'tools' | null => { const w = Date.now() - wantAt < 8000 ? want : null; want = null; return w; };
export function TodayCard(p: { th: boolean; data: TodayList; onClose: () => void; onMakePlan: (d: PlanDraft | null) => void;
  onOpenGroup: (slug: string, fresh: boolean) => void; needFace: () => boolean; openVerify: () => void; onChanged: () => void; toast: (t: string) => void; start?: 'today' | 'tools' }) {
  useBackLayerOver(true, p.onClose);
  const { th, data } = p;
  const picks = data.picks.slice(0, 3);
  const n = picks.length + 3;   // picks + slang + wish + own plan
  const [act, setAct] = useState(0);
  const [view, setView] = useState<'board' | 'list'>('board');
  const [tab, setTab] = useState<'today' | 'tools'>(p.start || 'today');
  const [tool, setTool] = useState<ToolId | null>(null);
  const openTool = (t: ToolId) => { featureOpen(`tool_${t}`); setTool(t); };
  useEffect(() => { featureOpen('today_board'); }, []);
  const [kind, setKind] = useState<WishKind>('love');
  const jump = useRef<'pick' | 'slang' | 'wish' | null>(null);
  const air = useAir();
  // the tapped tile grows into its card (and the list folds back into the board) where the phone supports it; otherwise it simply switches
  const [vt, setVt] = useState<'pick' | 'slang' | 'wish' | null>(null);
  const morph = (to: 'board' | 'list', sec: 'pick' | 'slang' | 'wish' | null) => {
    const d = document as Document & { startViewTransition?: (cb: () => void) => { finished: Promise<void> } };
    const still = typeof window !== 'undefined' && !!window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!d.startViewTransition || still) { setVt(null); setView(to); return; }
    flushSync(() => setVt(sec));
    try { void d.startViewTransition(() => { flushSync(() => setView(to)); }).finished.finally(() => setVt(null)); } catch { setVt(null); setView(to); }
  };
  const [joined, setJoined] = useState<Record<string, boolean>>({});
  const [busy, setBusy] = useState('');
  const sc = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = sc.current; if (!el) return;
    const on = () => {
      const kids = [...el.querySelectorAll<HTMLElement>('[data-slide]')];
      const top = el.getBoundingClientRect().top + 40;
      let i = 0; kids.forEach((k, j) => { if (k.getBoundingClientRect().top <= top + 120) i = j; });
      if (el.scrollTop + el.clientHeight >= el.scrollHeight - 8) i = kids.length - 1;
      setAct(i);
    };
    const to = jump.current; jump.current = null;
    const target = to && to !== 'pick' ? el.querySelector<HTMLElement>(`[data-sec="${to}"]`) : null;
    el.scrollTop = target ? Math.max(0, target.offsetTop) : 0; on();
    el.addEventListener('scroll', on, { passive: true }); return () => el.removeEventListener('scroll', on);
  }, [view]);
  useBackLayer(view === 'list' || !!tool, () => (tool ? setTool(null) : morph('board', null)));
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === 'Escape') p.onClose(); }; window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); });
  const join = async (c: PlanCard) => {
    if (busy) return;
    if (p.needFace()) { p.onClose(); p.openVerify(); return; }
    setBusy(c.slug);
    try { await planJoin(c); setJoined((j) => ({ ...j, [c.slug]: true })); p.onChanged(); p.onOpenGroup(c.slug, true); }
    catch (e) { if (/KR8_NEED_FACE/.test(String((e as { message?: string })?.message || ''))) { p.onClose(); p.openVerify(); } else p.toast(planErr(th, e)); }
    finally { setBusy(''); }
  };
  const area = areaLabel(th, data.area);
  const tipBy = (k: TodayPick['tip_by']) => (k === 'mango' ? { src: mangoSrc(), nm: th ? 'มะม่วง' : tx('Mango') } : { src: kaewSrc(), nm: th ? 'แก้ว' : tx('Kaew') });
  const plans = data.plans && data.plans.n > 0 ? data.plans : null;
  return (
    <div className="pst-v td-v" id="pplTodayCard" data-view={view} onScroll={(e) => { const el = e.currentTarget; if (el.scrollTop || el.scrollLeft) el.scrollTo(0, 0); }} role="dialog" aria-modal="true" aria-label={th ? `วันนี้ใกล้${area}` : tx("Today near {0}", area)}
      style={{ ['--tb-bg' as string]: `url("${picks[0] ? pickPhoto(picks[0]) : TB_BG()}")` }}>
      {view === 'board' ? <div className="tb-bg" aria-hidden="true" /> : <div className="pst-bars td-bars" aria-hidden="true">{Array.from({ length: n }, (_, i) => <i key={i} className={i < act ? 'done' : i === act ? 'on' : ''} />)}</div>}
      <div className="td-top">
        {view === 'list' || tool ? <button type="button" className="td-back" id="pplTodayBack" aria-label={th ? 'กลับ' : tx('Back')} onClick={() => (tool ? setTool(null) : morph('board', null))}>‹</button> : null}
        {tool ? <><span className="pst-av" style={{ backgroundImage: `url("${mangoSrc()}")` }} /><b>{toolName(th, tool)}<small>{th ? 'ตัวช่วย' : tx('Tools')}</small></b></> : view === 'board' ? (
          <div className="td-seg" role="tablist" data-on={tab}>
            <button type="button" role="tab" id="pplTabToday" aria-selected={tab === 'today'} onClick={() => setTab('today')}>{th ? 'วันนี้' : tx('Today')}</button>
            <button type="button" role="tab" id="pplTabTools" aria-selected={tab === 'tools'} onClick={() => setTab('tools')}>{th ? 'ตัวช่วย' : tx('Tools')}</button>
          </div>
        ) : <><span className="pst-av" style={{ backgroundImage: `url("${kaewSrc()}")` }} /><b>{th ? `วันนี้ใกล้${area}` : tx("Today near {0}", area)}<small>{todaySub(th, data.day, picks.length)}</small></b></>}
        <button type="button" className="pst-x" id="pplTodayClose" aria-label={th ? 'ปิด' : tx('Close')} onClick={p.onClose}>✕</button>
      </div>
      {view === 'board' && tab === 'tools' ? (
        tool ? <ToolView th={th} tool={tool} /> : <ToolsBoard th={th} onOpen={openTool} />
      ) : view === 'board' ? (
        <TodayBoard th={th} day={data.day} picks={picks} air={air} kind={kind} onKind={setKind} onOpen={(sec) => { jump.current = sec; morph('list', sec); }} vt={vt} />
      ) : (
      <div className="td-scroll td-pages" ref={sc}>
        {picks.map((k, i) => {
          const t = tipBy(k.tip_by); const c = k.plan; const isIn = !!c && (c.joined || c.mine || joined[c.slug]);
          const meta = [th ? k.time_th : tx(k.time_en), th ? k.venue_th : tx(k.venue_en)].filter(Boolean).join(' · ');
          const price = th ? k.price_th : tx(k.price_en);
          const ph = pickPhoto(k);
          return (
            <section className="td-pick pg" key={k.id} data-slide={i} data-pick={k.id} style={i === 0 && vt === 'pick' ? { viewTransitionName: 'tb-morph' } : undefined}>
              <span className="pg-ph" aria-hidden="true" style={{ backgroundImage: `url("${ph}")`, backgroundPosition: photoPos(ph) }} />
              <span className="pg-scrim" aria-hidden="true" />
              <span className="tb-cap"><i className="tb-live pink" aria-hidden="true" />{th ? 'วันนี้มีอะไร' : tx('On today')}</span>
              {picks.length > 1 ? <span className="tb-cap dk-n">{i + 1}/{picks.length}</span> : null}
              <div className="pg-body">
                <h3>{th ? k.title_th : tx(k.title_en)}</h3>
                <p className="pg-meta">{meta}{price ? <em>{price}</em> : null}</p>
              </div>
              <PageSay by={k.tip_by} name={t.nm} line={th ? k.tip_th : tx(k.tip_en)} />
              {c ? <p className="td-going" data-plan={c.slug}>
                <span className="pl-faces">{[c.host, ...c.faces].filter(Boolean).slice(0, 3).map((f, j) => <i key={f!.user_id} className={j > 0 && !isIn && !f!.clear ? 'blur' : ''} style={{ backgroundImage: `url("${f!.photo || initialAvatar(f!.first_name)}")` }} />)}</span>
                {pickPlanText(th, c)}</p> : null}
              <div className="td-btns">
                <a className="td-go" href={mapsDir(k)} target="_blank" rel="noopener noreferrer" data-act="go">{th ? 'ไป' : tx('Go')}</a>
                {c ? (
                  <button type="button" className={`td-plan${isIn ? ' in' : ''}`} data-act="join" disabled={busy === c.slug || (!isIn && spotsLeft(c) <= 0)}
                    onClick={() => (isIn ? p.onOpenGroup(c.slug, false) : void join(c))}>
                    {isIn ? (th ? 'เข้ากลุ่มแล้ว ✓ ›' : tx('Joined ✓ ›')) : spotsLeft(c) <= 0 ? (th ? 'เต็มแล้ว' : tx('Full')) : (th ? 'ไปด้วย' : tx('Join'))}</button>
                ) : (
                  <button type="button" className="td-plan" data-act="make" onClick={() => p.onMakePlan(draftFromPick(k))}>{th ? 'ชวนคนไปด้วย' : tx('Make it a plan')}</button>
                )}
              </div>
            </section>
          );
        })}
        <SlangSection th={th} day={data.day} slide={picks.length} morph={vt === 'slang'} />
        <WishSection th={th} day={data.day} kind={kind} onKind={setKind} slide={picks.length + 1} onMakePlan={() => p.onMakePlan(null)} morph={vt === 'wish'} />
        <section className="td-pick td-own pg" data-slide={picks.length + 2} id="pplTodayOwn">
          <span className="pg-ph" aria-hidden="true" style={{ backgroundImage: `url("${ownPlanPhoto()}")` }} />
          <span className="pg-scrim" aria-hidden="true" />
          <span className="tb-cap td-badge">{th ? 'แผนของคุณ' : tx('Your plan')}</span>
          <div className="pg-body">
            <h3>{th ? 'คืนนี้มีแผนของตัวเองไหม?' : tx('Got your own plan tonight?')}</h3>
            <p className="pg-meta">{th ? 'ลงไว้เลย ให้คนอื่นมาด้วยได้' : tx('List it. Others can join.')}</p>
          </div>
          <PageSay by="mango" name={th ? 'มะม่วง' : tx('Mango')} line={th ? 'นัดเล็กๆ ก็พอครับ นัดใหญ่ๆ มักจบอยู่ในแชต' : txLang() === 'en' ? 'Pick a small plan. Small plans actually happen.' : tx('Running, café hopping, a concert... post it, see who’s in.')} />
          {plans ? <p className="td-going" id="pplTodayPlansN"><span className="pl-faces">{plans.faces.map((f, j) => <i key={j} style={{ backgroundImage: `url("${f.photo || initialAvatar(f.first_name)}")` }} />)}</span>
            {th ? <><b>{plans.n} แผน</b> ลงไว้แถว{area}วันนี้</> : <><b>{plans.n} {tx("plan")}{plans.n === 1 ? '' : 's'}</b> {tx("posted near")}{" "}{area} {tx("today")}</>}</p> : null}
          <button type="button" className="td-make" id="pplTodayMake" onClick={() => p.onMakePlan(null)}><Pin />{th ? 'ลงแผน' : tx('Make a plan')}</button>
        </section>
      </div>
      )}
    </div>
  );
}
