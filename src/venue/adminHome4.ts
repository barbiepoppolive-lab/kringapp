/**
 * Admin v4 HOME (8 Dec 2026): date control -> Worth knowing (always today / yesterday) -> four summary tiles (each sets the trend chart) -> trend chart -> funnel.
 * Data: kr8_admin_series(from, to) for everything that follows the dates; kr8_admin_overview + kr8_admin_home(7) only for the alerts. Every number is said once. English only.
 */
import { el, rpc } from './shared';
import { openSheet, closeSheet } from './adminSheet';
import { type Ctx4, photoOf, fetchPhotos } from './adminKit';
import { loadHome7, loadOverview, loadPaused, loadPhone, loadQueue, loadHeldClaims, loadSeries, dropData } from './adminData';
import { worthKnowing, invitedBy, bkkDay, type Alert, type DraftSpec } from './adminOverview';
import { rangeBar } from './adminRangeBar';
import { getRange, setRange, rangeWords, bucketLabel, bucketStartIso, dayShort, type Range } from './adminRange';
import { lineChart, stackChart, funnelChart, legend, PINK as CPINK, BLUE as CBLUE, GREY } from './adminCharts4';
import { METRICS, metricInfo, points, totalOf, change, changeShort, fmt, funnelSteps, peopleBehind, reasonRanking, ringStacks, vsWords, membersInBucket, type Metric, type SeriesData, type FunnelStep, type SMember } from './adminSeries';
import { inboxCount } from './adminInboxLogic';
import { errText } from './adminV3Logic';
import { bestPostSection } from './bestPostAdmin';


// ───────── thank-you draft: a pre-written Kring Team message he must confirm; never auto-sent ─────────
export function draftSheet(d: DraftSpec, ctx: Pick<Ctx4, 'toast'>) {
  const send = el('button', { type: 'button', class: 'k4-btn pink', id: 'draftSend' }, 'Send as Kring Team');
  const later = el('button', { type: 'button', class: 'k4-btn quiet', id: 'draftCancel' }, 'Not now');
  later.onclick = () => closeSheet();
  send.onclick = async () => {
    send.disabled = true; send.textContent = 'Sending…';
    try {
      await rpc('kr8_admin_team_reply_en', { p_member: d.member.user_id, p_body: d.th, p_body_en: d.en });
      closeSheet(); ctx.toast(`Sent to #${d.member.no ?? '?'}`, { ms: 4000 });
    } catch (e) { send.disabled = false; send.textContent = 'Send as Kring Team'; ctx.toast(errText(e), { ms: 6000 }); }
  };
  openSheet({
    kind: 'draft', id: `thanks-${d.member.user_id}`, title: `Thank-you to #${d.member.no ?? '?'} ${d.member.name || ''}`.trim(),
    who: [{ user_id: d.member.user_id, no: d.member.no, name: d.member.name }],
    why: 'This is a draft. Nothing is sent until you tap Send. The member reads the Thai; the English is for you.',
    evidence: [el('p', { class: 'k4-draft th', lang: 'th' }, d.th), el('p', { class: 'k4-draft en' }, d.en)],
    actions: [send, later],
  });
}

// ───────── Worth knowing ─────────
function alertRow(a: Alert, ctx: Ctx4): HTMLElement {
  const go = a.action.href
    ? el('a', { class: 'k4-act', href: a.action.href }, a.action.label)
    : (() => { const b = el('button', { type: 'button', class: 'k4-act' }, a.action.label); b.onclick = () => draftSheet(a.action.draft!, ctx); return b; })();
  return el('div', { class: 'k4-alert', 'data-alert': a.id }, el('p', {}, a.text), go);
}
function paintAlerts(host: HTMLElement, list: Alert[], ctx: Ctx4) {
  host.replaceChildren(el('h2', { class: 'k4-h' }, 'Worth knowing'),
    ...(list.length ? list.map((a) => alertRow(a, ctx)) : [el('p', { class: 'k4-quiet', id: 'noAlerts' }, 'Nothing stands out today.')]));
}

// ───────── who is behind a number ─────────
const faceWord = (m: SMember): string => (m.face === 'passed' ? 'passed face check' : m.face === 'refused' ? 'face check refused' : 'face check not done');
async function peopleSheet(title: string, why: string, list: SMember[], extra: (HTMLElement | null)[] = []) {
  const shown = list.slice(0, 40);
  await Promise.race([fetchPhotos(shown.map((m) => m.user_id)), new Promise((r) => setTimeout(r, 1500))]);
  openSheet({
    kind: 'people', id: `${title}-${list.length}`, title, why,
    who: shown.map((m) => ({ user_id: m.user_id, no: m.no, name: m.name, photo: photoOf(m.user_id), sub: `${invitedBy(m)} · ${faceWord(m)} · ${dayShort(bkkDay(m.joined_at))}` })),
    evidence: [list.length > shown.length ? `Showing the newest ${shown.length} of ${fmt(list.length)}.` : list.length ? null : 'Nobody on these dates.', ...extra],
  });
}
function stepSheet(s: SeriesData, st: FunnelStep) {
  const lines: Record<FunnelStep['key'], string> = {
    visited: 'New visitors who are not members yet. They have no names, so see where they came from instead.',
    joined: 'Members who joined on these dates.', face: 'Of those who joined on these dates, the ones who passed the face check.', post: 'Of those who joined on these dates, the ones who have made a first post.',
  };
  if (st.key === 'visited') {
    const go = el('a', { class: 'k4-btn pink', href: '#visitors', id: 'stepGo' }, 'See where they came from');
    openSheet({ kind: 'people', id: 'visited', title: `Visited: ${fmt(st.n)}`, why: lines.visited, actions: [go] });
    return;
  }
  void peopleSheet(`${st.label}: ${fmt(st.n)}`, lines[st.key], peopleBehind(s, st.key));
}
function daySheet(s: SeriesData, r: Range, i: number, redo: () => void) {
  const long = bucketLabel(r, i, true); const vs = vsWords(r);
  const rows = METRICS.map((m) => {
    const cur = s.cur[m.key][i] ?? 0; const prev = s.prev[m.key][i] ?? 0; const c = change(cur, prev);
    return el('div', { class: 'k4-dr', 'data-metric': m.key }, el('span', {}, m.label), el('b', {}, fmt(cur)), el('small', {}, cur === 0 && prev === 0 ? `none ${vs} either` : `${c.text} · was ${fmt(prev)}`));
  });
  const joiners = membersInBucket(s, i);
  const acts: HTMLElement[] = [];
  if (r.from !== r.to) {
    const day = bucketStartIso(r, i).slice(0, 10);
    const only = el('button', { type: 'button', class: 'k4-btn pink', id: 'dayOnly' }, 'Look at this day only');
    only.onclick = () => { setRange({ kind: 'custom', from: day, to: day }); closeSheet(); setTimeout(redo, 60); }; acts.push(only);
  }
  void (async () => {
    await Promise.race([fetchPhotos(joiners.slice(0, 40).map((m) => m.user_id)), new Promise((x) => setTimeout(x, 1200))]);
    openSheet({
      kind: 'day', id: `${r.from}-${r.to}-${i}`, title: long, why: `The numbers for ${r.from === r.to ? 'this hour' : 'this day'}, next to ${vs}.`,
      who: joiners.slice(0, 40).map((m) => ({ user_id: m.user_id, no: m.no, name: m.name, photo: photoOf(m.user_id), sub: `joined · ${invitedBy(m)}` })),
      evidence: rows,
      actions: acts,
    });
  })();
}
const RING_COLORS = [CPINK, CBLUE, '#ffb3f1', '#a9b9ff', GREY];
function ringsSheet(s: SeriesData, r: Range) {
  const rank = reasonRanking(s); const st = ringStacks(s, 4); const max = Math.max(1, ...rank.map((x) => x.rings));
  const total = s.totals.cur.rings; const ch = change(total, s.totals.prev.rings);
  const chart = stackChart({
    n: s.buckets, stacks: st.perBucket, colors: RING_COLORS.slice(0, st.names.length), names: st.names, range: r, selected: null, unitWord: 'Rings', zero: 'No Rings were earned on these dates',
    onPick: () => undefined, titleOf: (i) => bucketLabel(r, i, true),
  });
  const list = rank.map((x) => {
    const c = change(x.rings, x.prev);
    return el('div', { class: 'k4-rk' }, el('span', { class: 'k4-rkn' }, el('i', { style: `background:${st.names.includes(x.label) ? RING_COLORS[st.names.indexOf(x.label)] : GREY}` }), x.label), el('b', {}, fmt(x.rings)), el('i', { class: 'k4-rkbar', style: `width:${Math.max(2, (x.rings / max) * 100)}%` }), el('small', {}, `${fmt(x.events)} times · ${x.prev === 0 ? 'none before' : c.text}`));
  });
  openSheet({
    kind: 'rings', id: `rings-${r.from}-${r.to}`, title: `Rings earned, ${rangeWords(r, Date.now())}`, why: `Rings members earned on these dates, by reason: ${total === 0 ? 'none yet' : `${fmt(total)} by ${fmt(s.totals.cur.earners)} members, ${ch.text} on ${vsWords(r)}`}. Real members only.`,
    evidence: [chart, legend(st.names.map((n, k) => ({ name: n, color: RING_COLORS[k] }))), el('h3', { class: 'k4-sh' }, 'By reason'), ...(list.length ? list : [el('p', { class: 'k4-quiet' }, 'No Rings earned on these dates.')]),
      ...(s.rings_top.length ? [el('h3', { class: 'k4-sh' }, 'Top earners'), ...s.rings_top.map((t) => el('a', { class: 'k4-line', href: `#m/${t.user_id}` }, el('span', { class: 'grow' }, `#${t.no ?? '?'} ${t.name || 'Member'}`), el('b', {}, `${fmt(t.rings)} Rings`)))] : [])],
  });
}

// ───────── screen ─────────
let metric: Metric = 'visitors';
export async function homeView4(ctx: Ctx4) {
  const sub = el('span', {}, 'Loading…');
  const alerts = el('section', { class: 'k4-sec k4-alerts', id: 'worth' });
  const tiles = el('section', { class: 'k4-tiles4', id: 'tiles', 'aria-label': 'Summary numbers' });
  const trend = el('section', { class: 'k4-sec k4-trend', id: 'trend' });
  const funnel = el('section', { class: 'k4-sec k4-funnelc', id: 'funnel' });
  let data: SeriesData | null = null; let rng: Range = getRange(Date.now()); let gen = 0;
  const redo = () => void homeView4(ctx);
  const paintTrend = () => {
    if (!data) return;
    const s = data; const info = metricInfo(metric); const vs = vsWords(rng);
    const color = info.color === 'blue' ? CBLUE : CPINK;
    const link = metric === 'visitors' ? el('a', { class: 'k4-more4', href: '#visitors' }, 'Where visitors came from', el('span', { 'aria-hidden': 'true' }, '›'))
      : metric === 'joined' ? el('a', { class: 'k4-more4', href: '#members' }, 'Who joined', el('span', { 'aria-hidden': 'true' }, '›'))
      : metric === 'rings' ? (() => { const b = el('button', { type: 'button', class: 'k4-more4', id: 'ringsMore' }, 'Rings by reason', el('span', { 'aria-hidden': 'true' }, '›')); b.onclick = () => ringsSheet(s, rng); return b; })() : null;
    trend.replaceChildren(
      el('h2', { class: 'k4-h' }, info.label, el('span', { class: 'k4-hs' }, rangeWords(rng, Date.now()))),
      lineChart({ pts: points(s, metric, rng), range: rng, color, unitWord: info.short, vsWord: vs, zero: info.zero, metricShort: info.label, onOpen: (i) => daySheet(s, rng, i, redo), openLabel: rng.from === rng.to ? 'See this hour' : 'See this day' }),
      legend([{ name: rng.from === rng.to ? 'this day' : 'these dates', color }, ...(s.prev[metric].some((v) => v > 0) ? [{ name: `before (${vs})`, color: `${color}66` }] : [{ name: `nothing to compare with before (${vs})`, color: 'rgba(247,243,238,.2)' }])]),
      ...(link ? [link] : []));
  };
  const paintTiles = () => {
    if (!data) return;
    const s = data;
    tiles.replaceChildren(...METRICS.map((m) => {
      const t = totalOf(s, m.key); const c = change(t.cur, t.prev);
      const b = el('button', { type: 'button', class: `k4-tile4${metric === m.key ? ' on' : ''}`, id: `t-${m.key}`, 'aria-pressed': String(metric === m.key) },
        el('span', { class: 'k4-tl' }, m.label), el('b', { class: m.color }, fmt(t.cur)), el('small', {}, t.cur === 0 && t.prev === 0 ? 'none' : changeShort(c)));
      b.onclick = () => { metric = m.key; paintTiles(); paintTrend(); if (m.key === 'rings') ringsSheet(s, rng); };
      return b;
    }));
  };
  const paintFunnel = () => {
    if (!data) return;
    const s = data;
    funnel.replaceChildren(el('h2', { class: 'k4-h' }, 'From visit to first post'),
      el('p', { class: 'k4-fine top' }, `Tap a step to see who. The blue tick marks ${vsWords(rng)}.`),
      funnelChart(funnelSteps(s.funnel), (st) => stepSheet(s, st)));
  };
  const bar = rangeBar(() => { rng = getRange(Date.now()); void loadAll(); });
  alerts.append(el('h2', { class: 'k4-h' }, 'Worth knowing'), ctx.loading());
  ctx.screen(ctx.head('Home', sub), bar, alerts, bestPostSection(ctx), tiles, trend, funnel);   // 13 Dec m400: the Kaew & Mango best-post pick
  const loadAll = async () => {
    const my = ++gen;
    tiles.replaceChildren(); trend.replaceChildren(el('h2', { class: 'k4-h' }, metricInfo(metric).label), ctx.loading()); funnel.replaceChildren();
    try { data = await loadSeries(rng.from, rng.to); } catch (e) { if (my === gen) trend.replaceChildren(ctx.failBox(e, () => { dropData(); void loadAll(); })); return; }
    if (my !== gen) return;
    sub.textContent = `Updated ${ctx.ago(data.at)}`;
    paintTiles(); paintTrend(); paintFunnel();
  };
  void loadAll();
  void (async () => {
    let ov, h;
    try { [ov, h] = await Promise.all([loadOverview(), loadHome7()]); }
    catch (e) { alerts.replaceChildren(ctx.failBox(e, () => { dropData(); redo(); })); return; }
    let byKind: Record<string, number> | undefined;
    const lines = (open: number | null) => worthKnowing({ ov, visitorRows: h.visitors.rows, inboxOpen: open, inboxByKind: byKind, now: Date.now() });
    const fine = el('p', { class: 'k4-fine', id: 'worthFine' }, 'Worth knowing is always about today and yesterday, whatever dates you pick above.');
    const draw = (open: number | null) => { paintAlerts(alerts, lines(open), ctx); alerts.append(fine); };
    draw(null);
    void Promise.all([loadPaused(), loadPhone(), loadQueue(), loadHeldClaims()]).then(([p, f, q, c]) => {
      if (!alerts.isConnected) return;
      const ic = inboxCount(p, f, q, c); byKind = ic.byKind; ctx.badge?.(ic.open); draw(ic.open);
    }).catch(() => undefined);
  })();
}
