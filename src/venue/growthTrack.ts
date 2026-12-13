/**
 * Admin Growth tab (m300, founder 4 Dec 2026): tracking and analysis only.
 * v2 (founder 4 Dec 16:02 "isn't looking good to eyes. Put customised charts for me, where I can tap and see the values"): chart-led —
 * sparkline tiles, step funnel with % between steps, toggleable trend with a touch crosshair, paired source bars, a retention heat grid
 * and activity small multiples. Every mark can be tapped for its exact value; every value still opens the list behind it.
 * Tracking only — no decisions, no to-dos, no buttons that change anything.
 * Headline (Today / 7 days / Week before) · quality strip · funnel with its biggest leak · 30-day members trend ·
 * where people come from (with conversion) · day-1 / day-7 return · activity per day. Every number opens the list behind it.
 */
import { el, rpc } from './shared';
import { countryLabel, summarizeVisitors, visitorSource, type VisitorRow } from './visitorSource';
import { openSheet, xrow, xsec, type SheetWho } from './adminSheet';
import { countryName, flag } from './growthLogic';
import {
  ACT_NAME, HOSTS, RANGES, SERIES, STEP_SHORT, areaPath, biggestLeak, deltaWords, fmtN, funnelSteps, hasSeries, heatAlpha, inWindow, lastDays, leakSentence, linePath,
  mergeSources, pct, pickIndex, retentionAvg, shortDay, sourceName, sourceRate, stepRate, val, yTop,
  type FunnelStep, type GrowthTrack, type Range, type SeriesKey, type TrackCohort, type TrackDay, type TrackSource,
} from './growthTrackLogic';
import './growthTrack.css';

const SVG = 'http://www.w3.org/2000/svg';
/** one colour per entity, the same in every chart on the page (dataviz checker, night surface #15131f: all pairs pass) */
const COL: Record<SeriesKey | 'first', string> = { ...Object.fromEntries(SERIES.map((s) => [s.key, s.color])) as Record<SeriesKey, string>, first: '#00A888' };
const LS = (k: string, v?: string): string | null => { try { if (v !== undefined) localStorage.setItem(k, v); return localStorage.getItem(k); } catch { return null; } };
const svgEl = (w: number, h: number, cls: string, label?: string): SVGSVGElement => {
  const s = document.createElementNS(SVG, 'svg');
  s.setAttribute('viewBox', `0 0 ${w} ${h}`); s.setAttribute('class', cls);
  if (label) { s.setAttribute('role', 'img'); s.setAttribute('aria-label', label); } else s.setAttribute('aria-hidden', 'true');
  return s;
};
type Cp = GrowthTrack['cohort'][number];

function tap<T extends HTMLElement>(node: T, fn: () => void): T {
  node.onclick = fn;
  if (node.tagName !== 'BUTTON' && node.tagName !== 'A') { node.setAttribute('role', 'button'); node.tabIndex = 0; node.onkeydown = (e) => { if (e.key === 'Enter') fn(); }; }
  return node;
}
const sec = (title: string, sub: string, id: string) => el('div', { class: 'gt-sec', id }, el('h2', {}, title), el('small', {}, sub));
const who = (p: { uid: string; no: number | null; name: string | null }, sub?: string): SheetWho => ({ user_id: p.uid, no: p.no, name: p.name, sub: sub || null });
const nameOf = (p: { no: number | null; name: string | null }) => `${p.name || 'No card yet'}${p.no != null ? ` #${p.no}` : ''}`;
/** people as rows under the sentence (tap → member page), so the plain sentence always comes first in a sheet */
const people = (list: SheetWho[], title?: string, tone: '' | 'g' | 'a' | 'r' = 'g'): HTMLElement[] => list.length
  ? [...(title ? [xsec(`${title} · ${list.length}`)] : []), ...list.map((w) => xrow(nameOf(w), w.sub || undefined, { href: w.user_id ? `#m/${w.user_id}` : undefined, tone }))] : [];
const num = (n: number) => el('b', { class: 'xs-n' }, fmtN(n));

function periodWords(g: GrowthTrack): string {
  if (g.view === 'today') return `today so far (to ${g.now})`;
  return g.from.slice(0, 7) === g.to.slice(0, 7) ? `${shortDay(g.from).split(' ')[0]}–${shortDay(g.to)}` : `${shortDay(g.from)} – ${shortDay(g.to)}`;
}

// ───────── shared: exact per-day values in a sheet ─────────
/** the last 14 days of one daily series as rows (newest first), each with its exact value; the selected period is marked */
function perDay(g: GrowthTrack, k: keyof TrackDay, title = 'Per day, last 14 days'): HTMLElement[] {
  const ds = lastDays(g.daily, 14);
  if (!hasSeries(ds, k)) return [];
  const top = Math.max(1, ...ds.map((d) => val(d, k) ?? 0));
  return [xsec(title), ...[...ds].reverse().map((d) => {
    const v = val(d, k) ?? 0;
    const bar = el('i', { class: 'gt-pdbar', 'aria-hidden': 'true' }, el('u', { style: `width:${v ? Math.max(3, Math.round((v / top) * 100)) : 0}%` }));
    return xrow(shortDay(d.day), d.day === g.today ? 'today so far' : inWindow(d.day, g) ? 'in this period' : undefined,
      { right: el('span', { class: 'gt-pdr' }, bar, num(v)), tone: inWindow(d.day, g) ? 'g' : '' });
  })];
}

// ───────── 1 · headline tiles, each with a 14-day sparkline ─────────
function visitorsSheet(g: GrowthTrack) {
  openSheet({ kind: 'gt', id: `${g.view}:visitors`, title: `${fmtN(g.head.visitors)} real visitors`,
    why: `${fmtN(g.head.visitors)} new people opened Kring ${periodWords(g)}. Left out: ${fmtN(g.head.robots)} likely robots, members opening the app, our own phones and test links.`,
    evidence: [...perDay(g, 'visitors'), xsec('Countries'), ...(g.countries.length ? g.countries.map((c) => xrow(`${flag(c.c) || ''} ${countryName(c.c)}`.trim(), undefined, { right: num(c.n) }))
      : ['No visitors in this period yet.']),
    xsec('Robots hidden'), ...g.robots_by.map((r) => xrow(r.k, undefined, { right: num(r.n) })),
    'Robot rule: opened exactly 1 page on a desktop browser. Kring is a phone app, so real people use a phone and open more than one page.'],
    load: (box) => loadVisitors(box, g) });
}
const hhmm = (iso: string) => new Date(iso).toLocaleTimeString('en-GB', { timeZone: 'Asia/Bangkok', hour: '2-digit', minute: '2-digit', hour12: false });
const dayhhmm = (iso: string) => new Date(iso).toLocaleString('en-GB', { timeZone: 'Asia/Bangkok', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false });
/** 8 Dec: who came in, with source and country. Same people as the headline (kr8_gt_visits: new, not members, not test, robots out). */
async function loadVisitors(box: HTMLElement, g: GrowthTrack): Promise<void> {
  const slot = el('div', { id: 'gtVisitorList' }, el('small', { class: 'xs-line' }, 'Loading who came in…'));
  const why = box.querySelector('#xSheetWhy');
  if (why) why.after(slot); else box.prepend(slot);
  let rows: VisitorRow[];
  try { const r = await rpc<{ visitors?: VisitorRow[] }>('kr8_admin_visitors', { p_view: g.view }); rows = Array.isArray(r?.visitors) ? r.visitors : []; }
  catch { slot.replaceChildren(el('small', { class: 'xs-line' }, 'Could not load the visitor list. Pull down and try again.')); return; }
  if (!rows.length) { slot.replaceChildren(el('small', { class: 'xs-line' }, 'No visitors in this period yet.')); return; }
  const { bySource, byCountry } = summarizeVisitors(rows);
  const per = (title: string, t: { label: string; n: number }[], id: string) => [xsec(title), ...t.slice(0, 12).map((x) => xrow(x.label, undefined, { right: num(x.n), id: `${id}-${x.label}` }))];
  const detail = (r: VisitorRow) => {
    const src = visitorSource(r.ref, r.referrer);
    openSheet({ kind: 'gt', id: `visitor:${r.sid}`, title: `Visitor from ${src.label}`, why: `One new person who opened Kring ${dayhhmm(r.at)} (Bangkok time) from ${countryLabel(r.country).replace(/^\S+\s/, '')}.`,
      evidence: [xrow('Country', countryLabel(r.country)), xrow('Source', src.label, { tone: 'g' }), src.via ? xrow('Came through', src.via) : null,
        xrow('Pages opened', String(r.pages)), xrow('First page', r.path || '/'),
        xrow('Link code', r.ref || 'none'), xrow('Sent from site', r.referrer || 'none (typed, app or hidden)')].filter(Boolean) as HTMLElement[],
      faint: `Visit ${r.sid}` });
  };
  const rowOf = (r: VisitorRow) => { const src = visitorSource(r.ref, r.referrer);
    return xrow(countryLabel(r.country), `${src.label}${src.via ? ` · via ${src.via}` : ''} · ${g.view === 'today' ? hhmm(r.at) : dayhhmm(r.at)} · ${r.pages} page${r.pages === 1 ? '' : 's'}`, { onTap: () => detail(r), id: `gtv-${r.sid}` }); };
  const list = el('div', { class: 'gt-vlist' }, ...rows.slice(0, 40).map(rowOf));
  const more = rows.length > 40 ? el('button', { type: 'button', class: 'v2btn', id: 'gtVisMore' }, `Show all ${rows.length}`) : null;
  if (more) more.onclick = () => { list.replaceChildren(...rows.map(rowOf)); more.remove(); };
  slot.replaceChildren(...per(`${g.view === 'today' ? "Today's" : 'These'} visitors by source`, bySource, 'gtvs'), ...per('By country', byCountry, 'gtvc'),
    xsec(`Every visitor (${fmtN(rows.length)})`), list, ...(more ? [more] : []));
}
function membersSheet(g: GrowthTrack) {
  const c = g.cohort;
  openSheet({ kind: 'gt', id: `${g.view}:members`, title: `${fmtN(c.length)} new member${c.length === 1 ? '' : 's'}`,
    why: c.length ? `Real people who made a card ${periodWords(g)} (one per phone; test, team and extra accounts left out). Tap a person to open them.`
      : `Nobody made a card ${periodWords(g)} yet.`,
    evidence: [...perDay(g, 'members'), ...people(c.map((p) => who(p, `${p.at} · ${sourceName({ key: p.src, owner: null })} · ${p.face ? 'face check passed' : 'no face check yet'}${p.act ? ` · ${ACT_NAME[p.act]}` : ''}`)), 'Who joined')] });
}
function faceSheet(g: GrowthTrack) {
  openSheet({ kind: 'gt', id: `${g.view}:face`, title: `${fmtN(g.face_list.length)} face check${g.face_list.length === 1 ? '' : 's'} passed`,
    why: g.face_list.length ? `Real members whose face check passed ${periodWords(g)}.` : `No face check passed ${periodWords(g)} yet.`,
    evidence: [...perDay(g, 'face'), ...people(g.face_list.map((p) => who(p, `passed ${p.at}`)), 'Who passed')] });
}
function actSheet(g: GrowthTrack) {
  openSheet({ kind: 'gt', id: `${g.view}:act`, title: `${fmtN(g.act_list.length)} first action${g.act_list.length === 1 ? '' : 's'}`,
    why: g.act_list.length ? `Members whose very first vote, Reel or hello happened ${periodWords(g)}.` : `No member made their first vote, Reel or hello ${periodWords(g)} yet.`,
    evidence: [...perDay(g, 'first'), ...people(g.act_list.map((p) => who(p, `${ACT_NAME[p.kind]} · ${p.at}`)), 'Who acted')] });
}
/** a 14-day sparkline: soft area + 2px line in the entity's colour, the selected period as a faint band, a dot on the newest day */
function spark(g: GrowthTrack, k: keyof TrackDay, color: string): SVGSVGElement | null {
  const ds = lastDays(g.daily, 14);
  if (ds.length < 2 || !hasSeries(ds, k)) return null;
  const W = 150, H = 38, P = 3;
  const vals = ds.map((d) => val(d, k));
  const top = Math.max(1, ...vals.map((v) => v ?? 0));
  const x = (i: number) => P + (i / (ds.length - 1)) * (W - 2 * P);
  const y = (v: number) => H - P - (v / top) * (H - 2 * P - 2);
  const s = svgEl(W, H, 'gt-spark');
  const wi = ds.map((d, i) => (inWindow(d.day, g) ? i : -1)).filter((i) => i >= 0);
  const band = wi.length > 1 && wi.length < ds.length ? `<rect x="${x(wi[0]) - 3}" y="0" width="${x(wi[wi.length - 1]) - x(wi[0]) + 6}" height="${H}" rx="3" class="gt-sband"/>` : '';
  const li = vals.length - 1;
  s.innerHTML = band + `<path d="${areaPath(vals, x, y, H - P)}" fill="${color}" opacity=".14"/>`
    + `<path d="${linePath(vals, x, y)}" fill="none" stroke="${color}" stroke-width="1.75" stroke-linejoin="round" stroke-linecap="round"/>`
    + (vals[li] !== null ? `<circle cx="${x(li)}" cy="${y(vals[li] as number)}" r="2.6" fill="${color}" class="gt-sdot"/>` : '');
  return s;
}
function headline(g: GrowthTrack): HTMLElement {
  const k = (id: string, n: number, before: number, label: string, series: keyof TrackDay, color: string, open: () => void) => {
    const d = deltaWords(n, before, g.view);
    const sp = spark(g, series, color);
    return tap(el('button', { type: 'button', class: 'gt-kpi', id, 'aria-label': `${label}: ${n}. ${d.text}. Tap for each day's number.` },
      el('span', { class: 'gt-kl' }, el('i', { class: 'gt-kc', style: `background:${color}`, 'aria-hidden': 'true' }), label),
      el('b', {}, fmtN(n)), el('small', { class: `gt-d ${d.tone}` }, d.text),
      sp || el('span', { class: 'gt-nospark' }, 'Per-day line after database update m302')), open);
  };
  return el('section', { class: 'gt-kpis', id: 'gtHead' },
    k('gtVisitors', g.head.visitors, g.prev.visitors, 'Real visitors', 'visitors', COL.visitors, () => visitorsSheet(g)),
    k('gtMembers', g.head.members, g.prev.members, 'New members', 'members', COL.members, () => membersSheet(g)),
    k('gtFace', g.head.face_ok, g.prev.face_ok, 'Face checks passed', 'face', COL.face, () => faceSheet(g)),
    k('gtFirst', g.head.first_act, g.prev.first_act, 'First vote, Reel or hello', 'first', COL.first, () => actSheet(g)));
}

// ───────── quality / safety strip (counts only) ─────────
function quality(g: GrowthTrack): HTMLElement {
  const extra = g.extras.length + g.face_dups.length;
  const item = (id: string, n: number, label: string, open: () => void) =>
    tap(el('button', { type: 'button', class: 'gt-q', id }, el('b', {}, fmtN(n)), el('span', {}, label)), open);
  return el('section', { class: 'gt-qual', id: 'gtQuality', 'aria-label': 'Quality and safety' },
    item('gtRobots', g.head.robots, 'robots hidden', () => visitorsSheet(g)),
    item('gtExtra', extra, `extra account${extra === 1 ? '' : 's'} caught`, () => openSheet({ kind: 'gt', id: `${g.view}:extra`, title: `${fmtN(extra)} extra account${extra === 1 ? '' : 's'} caught`,
      why: `Accounts ${periodWords(g)} that belong to someone already on Kring. None of them count as new members anywhere on this page.`,
      evidence: [xsec(`Same phone as an earlier account · ${g.extras.length}`), ...(g.extras.length ? g.extras.map((x) => xrow(nameOf(x), x.at)) : ['None.']),
        xsec(`Same face as another member · ${g.face_dups.length}`), ...(g.face_dups.length ? g.face_dups.map((x) => xrow(nameOf(x), `same face as ${nameOf({ no: x.other_no, name: x.other_name })} · ${x.at}`)) : ['None.'])] })),
    item('gtBans', g.bans7.length, 'bans this week', () => openSheet({ kind: 'gt', id: 'bans7', title: `${fmtN(g.bans7.length)} ban${g.bans7.length === 1 ? '' : 's'} in the last 7 days`,
      why: 'Members stopped from prizes in the last 7 days, with the reason recorded at the time.',
      evidence: g.bans7.length ? g.bans7.map((b) => xrow(nameOf(b), `${b.at} · ${b.reason || 'no reason recorded'}${b.scope && b.scope !== 'all' ? ` · ${b.scope} prizes only` : ''}`, { tone: 'r' })) : ['No bans this week.'] })));
}

// ───────── 2 · funnel: step bars, % between steps, the biggest leak in pink ─────────
function stepSheet(g: GrowthTrack, s: FunnelStep, prev: FunnelStep | null) {
  const c = g.cohort;
  const rate = s.of ? ` (${pct(s.n || 0, s.of)}% of ${fmtN(s.of)})` : '';
  const base = { kind: 'gt', id: `${g.view}:step:${s.key}`, title: s.label };
  if (s.key === 'visits') return visitorsSheet(g);
  if (s.key === 'join') return openSheet({ ...base, why: `${fmtN(g.join_sheet)} phones${rate}: ${fmtN(g.join_shown)} saw the join sheet while signed out, and ${fmtN(g.join_direct)} new member${g.join_direct === 1 ? '' : 's'} went straight to sign-in from a link (that screen is not counted on its own).`,
    evidence: ['Join sheet and visit are counted on different ids (app phone id vs website visit id), so this step can move a little on its own.'] });
  if (s.key === 'card') return openSheet({ ...base, why: `${fmtN(s.n || 0)} made a card${rate}. The ${fmtN(Math.max(0, (s.of || 0) - (s.n || 0)))} who stopped here were still signed out, so they have no name or card to show.`,
    evidence: people(c.map((p) => who(p, `${p.at} · ${sourceName({ key: p.src, owner: null })}`)), 'Made a card') });
  const lists: Record<'face' | 'act' | 'back', [string, (p: Cp) => boolean, (p: Cp) => boolean, (p: Cp) => string]> = {
    face: ['Stopped before the face check', (p) => p.face, () => true, (p) => `card ${p.at}`],
    act: ['Passed the face check, no vote, Reel or hello yet', (p) => !!p.act, (p) => p.face, (p) => (p.act ? `${ACT_NAME[p.act]} ${p.act_at}` : `card ${p.at}`)],
    back: ['Did not come back the next day', (p) => !!p.back, (p) => p.face && !!p.act && p.back !== null, (p) => `card ${p.at}`],
  };
  const [stopWord, passed, inStep, sub] = lists[s.key];
  const pool = c.filter(inStep);
  const went = pool.filter(passed), stopped = pool.filter((p) => !passed(p));
  openSheet({ ...base,
    why: s.n === null ? 'This step shows from tomorrow: nobody who joined today can have come back the next day yet.'
      : `${fmtN(s.n)} people${rate}${prev ? ` went on from “${prev.label.toLowerCase()}”` : ''}. ${fmtN(stopped.length)} stopped here.`,
    evidence: [...people(stopped.map((p) => who(p, sub(p))), stopWord, 'r'), ...people(went.map((p) => who(p, sub(p))), 'Went on', 'g')] });
}
function funnel(g: GrowthTrack): HTMLElement[] {
  const steps = funnelSteps(g);
  const leak = biggestLeak(steps);
  const top = Math.max(1, ...steps.map((s) => s.n || 0));
  const kids: HTMLElement[] = [];
  steps.forEach((s, i) => {
    const isLeak = !!leak && leak.to.key === s.key;
    if (i > 0) {
      // the connector between two steps: how many of the step above go on
      const r = stepRate(s);
      kids.push(el('div', { class: `gt-fgo${isLeak ? ' leak' : ''}`, 'aria-hidden': 'true' },
        el('span', {}, isLeak ? el('i', {}, '!') : null, s.n === null ? 'shows tomorrow' : r ? `${r} go on` : 'nobody yet', isLeak ? ' · biggest leak' : '')));
    }
    const w = s.n ? Math.max(1.5, (s.n / top) * 100) : 0;
    kids.push(tap(el('button', { type: 'button', class: `gt-step${isLeak ? ' leak' : ''}${s.n === null ? ' wait' : ''}`, id: `gtStep-${s.key}`, 'data-step': s.key,
      'aria-label': `${s.label}: ${s.n === null ? 'shows tomorrow' : fmtN(s.n)}${i && s.n !== null && s.of ? `, ${stepRate(s)} of the step before` : ''}. Tap for the people.` },
    el('span', { class: 'gt-sl' }, el('b', {}, STEP_SHORT[s.key]), el('small', {}, s.note)),
    el('span', { class: 'gt-sn' }, s.n === null ? '—' : fmtN(s.n)),
    el('span', { class: 'gt-strack', 'aria-hidden': 'true' }, el('i', { style: `width:${w.toFixed(1)}%` }))), () => stepSheet(g, s, i ? steps[i - 1] : null)));
  });
  const leakEl = tap(el('button', { type: 'button', class: `gt-leak${leak ? '' : ' none'}`, id: 'gtLeak' }, el('i', { 'aria-hidden': 'true' }, '!'), el('span', {}, leakSentence(leak))),
    () => (leak ? stepSheet(g, leak.to, leak.from) : openSheet({ kind: 'gt', id: `${g.view}:leak`, title: 'Biggest leak', why: leakSentence(null) })));
  return [sec('From visit to habit', 'People who passed each step · tap a bar', 'gtFunnelHd'), leakEl,
    el('div', { class: 'gt-funnel', id: 'gtFunnel' }, ...kids)];
}

// ───────── 3 · trend: toggleable series, 7 / 14 / 30 days, touch crosshair with exact values ─────────
function daySheet(d: TrackDay, cohorts: TrackCohort[]) {
  const c = cohorts.find((x) => x.day === d.day);
  const row = (t: string, n: number | null) => (n === null ? null : xrow(t, undefined, { right: num(n) }));
  openSheet({ kind: 'gt', id: `day:${d.day}`, title: shortDay(d.day),
    why: `${fmtN(d.visitors)} real visitor${d.visitors === 1 ? '' : 's'}, ${fmtN(d.members)} new member${d.members === 1 ? '' : 's'} and ${fmtN(d.active)} active member${d.active === 1 ? '' : 's'} on ${shortDay(d.day)} (Bangkok day).`,
    evidence: [xsec('That day'), row('Real visitors', d.visitors), row('New members', d.members), row('Face checks passed', val(d, 'face')), row('First vote, Reel or hello', val(d, 'first')),
      row('Active members', d.active), row('Reels posted', d.reels), row('Reels approved', d.reels_ok),
      row('Votes', d.votes), row('Ask BKK answers', d.answers), row('Hellos (new chats)', d.hellos), row('Chat messages', d.messages), row('Rings earned', d.rings),
      ...people(c ? c.who.map((p) => who(p, `joined ${shortDay(d.day)}`)) : [], 'Joined that day')] });
}
/** end-label inks (lighter steps of the line colours so the small text holds on the night surface) and the one-word names */
const LABEL_INK: Record<SeriesKey, string> = { visitors: '#7DBDFF', members: '#A3A9FF', face: '#F274A9', active: '#DDAA55' };
const SHORT: Record<SeriesKey, string> = { visitors: 'visitors', members: 'new', face: 'face', active: 'active' };
/** one chart: `group` = the series drawn on it (own scale); the tooltip always lists every series that is switched on */
function trendChart(g: GrowthTrack, on: Set<SeriesKey>, range: Range, width: number, group: SeriesKey[], o: { id: string; H: number; xlabels: boolean }): HTMLElement {
  const ds = lastDays(g.daily, range);
  const allKeys = SERIES.filter((s) => on.has(s.key) && hasSeries(ds, s.key));
  const keys = allKeys.filter((s) => group.includes(s.key));
  // drawn 1:1 in CSS pixels (the box width), so labels are a true 12px on every phone and lines stay crisp
  const W = Math.max(300, Math.round(width)), H = o.H, L = 34, R = 78, T = 12, B = o.xlabels ? 28 : 8;
  const pw = W - L - R, ph = H - T - B, base = T + ph;
  const top = yTop(ds, keys.map((s) => s.key));
  const x = (i: number) => L + (ds.length < 2 ? pw / 2 : (i / (ds.length - 1)) * pw);
  const y = (v: number) => T + ph - (v / top) * ph;
  const last = ds[ds.length - 1];
  const svg = svgEl(W, H, 'gt-chart', `${keys.map((s) => s.label).join(', ')} per day for the last ${range} days. Latest day ${last ? shortDay(last.day) : ''}: `
    + keys.map((s) => `${s.label} ${last ? val(last, s.key) ?? 0 : 0}`).join(', ') + '.');
  svg.setAttribute('width', String(W)); svg.setAttribute('height', String(H));
  const ticks = Number.isInteger(top / 2) ? [0, top / 2, top] : [0, top];
  const grid = ticks.map((v) => `<line x1="${L}" x2="${L + pw}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}" class="gt-grid${v === 0 ? ' base' : ''}"/><text x="${L - 8}" y="${(y(v) + 4).toFixed(1)}" class="gt-ax" text-anchor="end">${fmtN(Math.round(v))}</text>`).join('');
  const xi = [...new Set([0, Math.floor((ds.length - 1) / 2), ds.length - 1])];
  const xl = !o.xlabels ? '' : xi.map((i, k) => `<text x="${x(i).toFixed(1)}" y="${H - 6}" class="gt-ax" text-anchor="${k === 0 ? 'start' : k === xi.length - 1 ? 'end' : 'middle'}">${ds[i] ? shortDay(ds[i].day) : ''}</text>`).join('');
  // the period picked at the top: a gentle tinted band behind the data (no outline)
  const wi = ds.map((d, i) => (inWindow(d.day, g) ? i : -1)).filter((i) => i >= 0);
  let band = '';
  if (wi.length && wi.length < ds.length) {
    const step = ds.length > 1 ? pw / (ds.length - 1) : pw;
    const bx0 = Math.max(L, x(wi[0]) - step / 2), bx1 = Math.min(L + pw + 6, x(wi[wi.length - 1]) + step / 2);
    band = `<rect x="${bx0.toFixed(1)}" y="${T}" width="${Math.max(8, bx1 - bx0).toFixed(1)}" height="${ph}" rx="6" fill="url(#gtBandG${o.id})"/>`;
  }
  const defs = `<defs><linearGradient id="gtAreaG${o.id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${COL.visitors}" stop-opacity="0.42"/><stop offset="1" stop-color="${COL.visitors}" stop-opacity="0"/></linearGradient>`
    + `<linearGradient id="gtBandG${o.id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#737BFF" stop-opacity="0.20"/><stop offset="1" stop-color="#737BFF" stop-opacity="0.04"/></linearGradient></defs>`;
  // draw the thin lines over the area; the visitors area goes first
  const ordered = [...keys].sort((a, b) => (a.key === 'visitors' ? -1 : 0) - (b.key === 'visitors' ? -1 : 0));
  const lines = ordered.map((s) => {
    const vals = ds.map((d) => val(d, s.key));
    return s.key === 'visitors'
      ? `<path d="${areaPath(vals, x, y, base)}" fill="url(#gtAreaG${o.id})" class="gt-area"/><path d="${linePath(vals, x, y)}" class="gt-ln vis" stroke="${s.color}"/>`
      : `<path d="${linePath(vals, x, y)}" class="gt-ln" stroke="${s.color}"/>`;
  }).join('');
  // direct labels at the line ends: stacked with a 15px gap so they never touch, each tied to its dot by a hairline
  const ends = keys.map((s) => ({ s, v: last ? val(last, s.key) : null })).filter((e) => e.v !== null)
    .map((e) => ({ ...e, y: y(e.v as number), ly: y(e.v as number) })).sort((a, b) => a.y - b.y);
  const GAP = 16, lo = T + 6, hi = base - 2;
  for (let i = 0; i < ends.length; i++) ends[i].ly = Math.max(ends[i].ly, i ? ends[i - 1].ly + GAP : lo);
  for (let i = ends.length - 1; i >= 0; i--) ends[i].ly = Math.min(ends[i].ly, i < ends.length - 1 ? ends[i + 1].ly - GAP : hi);
  const ex = x(ds.length - 1);
  const endMarks = ends.map((e) => (Math.abs(e.ly - e.y) > 3 ? `<path d="M${ex + 4},${e.y.toFixed(1)}L${ex + 11},${e.ly.toFixed(1)}" class="gt-lead" stroke="${e.s.color}"/>` : '')
    + `<circle cx="${ex.toFixed(1)}" cy="${e.y.toFixed(1)}" r="3.5" fill="${e.s.color}" class="gt-dot"/>`
    + `<text x="${ex + 14}" y="${(e.ly + 4.2).toFixed(1)}" class="gt-end" fill="${LABEL_INK[e.s.key]}">${fmtN(e.v as number)}<tspan class="gt-endn" dx="4">${SHORT[e.s.key]}</tspan></text>`).join('');
  svg.innerHTML = defs + band + grid + xl + lines + endMarks
    + `<line class="gt-cross" x1="0" x2="0" y1="${T}" y2="${base}" visibility="hidden"/>`
    + keys.map((s) => `<circle class="gt-hd" data-k="${s.key}" r="4.5" fill="${s.color}" visibility="hidden"/>`).join('')
    + `<rect class="gt-hit" x="${L - 10}" y="0" width="${pw + 20}" height="${H}" fill="transparent"/>`;
  const tip = el('div', { class: 'gt-tip', id: `gtTip${o.id}`, hidden: true, role: 'status' });
  const wrap = el('div', { class: 'gt-chartwrap', id: o.id ? `gtTrend${o.id}` : 'gtTrend' }, svg, tip);
  let at = -1;
  const show = (i: number) => {
    const d = ds[i]; if (!d) return;
    at = i;
    const cx = x(i);
    const cross = svg.querySelector('.gt-cross')!; cross.setAttribute('x1', String(cx)); cross.setAttribute('x2', String(cx)); cross.setAttribute('visibility', 'visible');
    svg.querySelectorAll<SVGCircleElement>('.gt-hd').forEach((c) => {
      const v = val(d, c.dataset.k as SeriesKey);
      if (v === null) { c.setAttribute('visibility', 'hidden'); return; }
      c.setAttribute('cx', String(cx)); c.setAttribute('cy', String(y(v))); c.setAttribute('visibility', 'visible');
    });
    const open = el('button', { type: 'button', class: 'gt-tipgo', id: 'gtTipOpen' }, 'Open the day ›');
    open.onclick = (e) => { e.stopPropagation(); daySheet(d, g.cohorts); };
    tip.replaceChildren(el('b', {}, `${shortDay(d.day)}${d.day === g.today ? ' · so far' : ''}`),
      ...allKeys.map((s) => el('span', {}, el('i', { class: `gt-sw ${s.key}`, style: `background:${s.color}` }), el('em', {}, s.label), el('strong', {}, fmtN(val(d, s.key) ?? 0)))), open);
    tip.hidden = false;
    // keep the box inside the chart, on the side away from the finger
    if (cx > W / 2) { tip.style.left = ''; tip.style.right = `${Math.max(4, W - cx + 12)}px`; } else { tip.style.right = ''; tip.style.left = `${Math.max(4, cx + 12)}px`; }
  };
  const hide = () => { at = -1; tip.hidden = true; svg.querySelectorAll('.gt-cross, .gt-hd').forEach((n) => n.setAttribute('visibility', 'hidden')); };
  const pick = (ev: PointerEvent): number => {
    const r = svg.getBoundingClientRect();
    return pickIndex(((ev.clientX - r.left) / Math.max(1, r.width)) * W, L, pw, ds.length);
  };
  svg.addEventListener('pointerdown', (e) => show(pick(e)));
  svg.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' || e.buttons) show(pick(e)); });
  svg.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') hide(); });
  // keyboard: arrows walk the days, Enter opens one
  svg.tabIndex = 0;
  svg.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); show(Math.max(0, Math.min(ds.length - 1, (at < 0 ? ds.length - 1 : at) + (e.key === 'ArrowLeft' ? -1 : 1)))); }
    else if (e.key === 'Enter' && at >= 0) daySheet(ds[at], g.cohorts);
    else if (e.key === 'Escape') hide();
  });
  (wrap as HTMLElement & { __show?: (i: number) => void }).__show = show;
  return wrap;
}
let trendOn: Set<SeriesKey> | null = null;
export function trend(g: GrowthTrack): HTMLElement[] {
  if (!trendOn) {
    const saved = (LS('kr8-gt-lines') || '').split(',').filter((k) => SERIES.some((s) => s.key === k)) as SeriesKey[];
    trendOn = new Set(saved.length ? saved : SERIES.map((s) => s.key));
  }
  const on = trendOn;
  let range = (Number(LS('kr8-gt-range')) || 14) as Range;
  if (!RANGES.includes(range)) range = 14;
  const box = el('div', { class: 'gt-trendbox' });
  let bw = 0;
  const paint = () => {
    bw = box.clientWidth || bw || 358;
    const ds = lastDays(g.daily, range);
    const live = (ks: SeriesKey[]) => SERIES.some((s) => ks.includes(s.key) && on.has(s.key) && hasSeries(ds, s.key));
    const parts: HTMLElement[] = [];
    if (live(['visitors'])) parts.push(el('div', { class: 'gt-ctitle' }, 'Real visitors'), trendChart(g, on, range, bw, ['visitors'], { id: '', H: 156, xlabels: false }));
    if (live(['members', 'face', 'active'])) parts.push(el('div', { class: 'gt-ctitle' }, 'Members'), trendChart(g, on, range, bw, ['members', 'face', 'active'], { id: '2', H: 164, xlabels: true }));
    if (!parts.length) parts.push(el('div', { class: 'gt-empty' }, 'Switch on a line above.'));
    box.replaceChildren(...parts);
  };
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(() => { const w = box.clientWidth; if (w && Math.abs(w - bw) > 1) paint(); }).observe(box);
  const chips = el('div', { class: 'gt-chips2', id: 'gtLines', role: 'group', 'aria-label': 'Lines on the chart' }, ...SERIES.map((s) => {
    const off = !hasSeries(g.daily, s.key);
    const b = el('button', { type: 'button', class: `gt-tog${on.has(s.key) ? ' on' : ''}`, id: `gtLine-${s.key}`, 'aria-pressed': String(on.has(s.key)), disabled: off },
      el('i', { class: `gt-sw ${s.key}`, style: `background:${s.color}`, 'aria-hidden': 'true' }), s.label);
    b.style.setProperty('--c', s.color);
    b.onclick = () => {
      if (on.has(s.key)) on.delete(s.key); else on.add(s.key);
      b.classList.toggle('on', on.has(s.key)); b.setAttribute('aria-pressed', String(on.has(s.key)));
      LS('kr8-gt-lines', [...on].join(',')); paint();
    };
    return b;
  }));
  const seg = el('div', { class: 'gt-rng', id: 'gtRange', role: 'tablist', 'aria-label': 'Days shown' }, ...RANGES.map((r) => {
    const b = el('button', { type: 'button', role: 'tab', class: r === range ? 'on' : '', 'aria-selected': String(r === range), id: `gtR${r}` }, `${r} days`);
    b.onclick = () => { range = r; LS('kr8-gt-range', String(r)); seg.querySelectorAll('button').forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-selected', String(x === b)); }); paint(); };
    return b;
  }));
  paint();
  return [sec('Day by day', 'Tap a day for exact numbers', 'gtTrendHd'),
    el('div', { class: 'gt-trendctl' }, chips, seg), box];
}

// ───────── 4 · where people come from: visits vs joined, paired bars ─────────
function sourceSheet(g: GrowthTrack, s: TrackSource) {
  const rate = sourceRate(s);
  const ev: (HTMLElement | string)[] = [];
  if (s.key === 'nolink') ev.push(xsec('Where these visits came from'), ...(g.hosts.length ? g.hosts.map((h) => xrow(HOSTS[h.k] || h.k, undefined, { right: num(h.n) })) : ['No visits without a link.']));
  if (s.members && s.visitors < s.members) ev.push('More people joined than visited in this period: some first visited earlier, or opened the link inside an app that does not report visits.');
  openSheet({ kind: 'gt', id: `${g.view}:src:${s.key}`, title: sourceName(s),
    why: `${fmtN(s.visitors)} new visit${s.visitors === 1 ? '' : 's'} and ${fmtN(s.members)} new member${s.members === 1 ? '' : 's'}${rate !== null ? ` (${rate}% joined)` : ''} ${periodWords(g)}. Of those members, ${fmtN(s.face)} passed the face check and ${fmtN(s.act)} voted, posted or said hello.`,
    evidence: [xsec('In numbers'), xrow('Visits', undefined, { right: num(s.visitors) }), xrow('Joined', undefined, { right: num(s.members) }),
      xrow('Passed the face check', undefined, { right: num(s.face) }), xrow('Voted, posted or said hello', undefined, { right: num(s.act) }),
      ...people(s.who.map((p) => who(p)), 'Joined'), ...ev] });
}
/** 13 Dec (founder): an empty period says plainly what happened and offers the last 7 days, never a bare "no visits" */
function emptySources(g: GrowthTrack): HTMLElement {
  if (g.view !== 'today') return el('div', { class: 'gt-none' }, 'No new visitors or members in these days.');
  const b = el('button', { type: 'button', class: 'v2btn', id: 'gtSrc7d', style: 'margin-top:10px' }, 'See the last 7 days');
  b.onclick = () => { const t = document.getElementById('gtV-7d'); if (t) (t as HTMLElement).click(); };
  return el('div', { class: 'gt-none' }, 'No new visitors or members yet today. Repeat visits and members opening the app are not counted here.', el('br'), b);
}
export function sources(g: GrowthTrack): HTMLElement[] {
  const list = mergeSources(g.sources.filter((s) => s.visitors || s.members));
  // 13 Dec (founder): "Real visitors" also counts new phones that opened the app directly (a shared Reel link, the installed app);
  // the website logger never sees them, so list them here too, or the count and the sources disagree
  const hd = g.head as { visitors_app?: number; visitors_web?: number };
  const appOnly = Math.max(0, (hd.visitors_app || 0) - (hd.visitors_web ?? list.reduce((a, s) => a + s.visitors, 0)));
  if (appOnly > 0) list.push({ key: 'appdirect', visitors: appOnly, members: 0, face: 0, act: 0, who: [], owner: null });
  const vMax = Math.max(1, ...list.map((s) => Math.max(s.visitors, s.members)));
  const row = (s: TrackSource) => {
    const rate = sourceRate(s);
    const vw = s.visitors ? Math.max(2, (s.visitors / vMax) * 100) : 0, mw = s.members ? Math.max(2, (s.members / vMax) * 100) : 0;
    return tap(el('div', { class: 'v2li gt-src', 'data-src': s.key, 'aria-label': `${sourceName(s)}: ${s.visitors} visits, ${s.members} joined${rate !== null ? `, ${rate}%` : ''}` },
      el('div', { class: 'gt-srct' }, el('b', {}, sourceName(s)), s.visitors > 0 && rate !== null ? el('span', { class: `gt-rate${rate >= 20 ? ' hi' : ''}` }, `${rate}% joined`) : null),
      el('div', { class: 'gt-srcb' },
        el('span', { class: 'gt-track' }, el('i', { class: 'v', style: `width:${vw.toFixed(1)}%` }), el('i', { class: 'm', style: `width:${mw.toFixed(1)}%` })),
        el('span', { class: 'gt-srcn' }, el('em', { class: 'v' }, `${fmtN(s.visitors)} visit${s.visitors === 1 ? '' : 's'}`), ' · ', el('em', { class: 'm' }, `${fmtN(s.members)} joined`)))), () => sourceSheet(g, s));
  };
  const legend = el('div', { class: 'gt-legend' }, el('span', {}, el('i', { class: 'gt-sw vbar' }), 'Visits'), el('span', {}, el('i', { class: 'gt-sw jbar' }), 'Joined'));
  const first = list.slice(0, 6), rest = list.slice(6);
  const more = rest.length ? el('details', { class: 'gt-more', id: 'gtSrcMore' }, el('summary', {}, `${rest.length} more source${rest.length === 1 ? '' : 's'}`), ...rest.map(row)) : null;
  const cMax = g.countries.reduce((a, c) => a + c.n, 0);
  const countries = tap(el('div', { class: 'v2li gt-cty', id: 'gtCountries' },
    el('div', { class: 'grow' }, el('b', {}, 'Visitor countries'),
      el('span', { class: 'gt-chips' }, ...(g.countries.length ? g.countries.slice(0, 6).map((c) => el('span', { class: 'gt-chip' }, `${flag(c.c) || '🌐'} ${c.c === '??' ? '?' : c.c} `, el('b', {}, fmtN(c.n)))) : [el('small', {}, appOnly > 0 ? 'Not known for people who opened the app directly' : g.view === 'today' ? 'No new visitors yet today' : 'No new visitors in these days')]))),
    el('span', { class: 'gt-go', 'aria-hidden': 'true' }, '›')), () => openSheet({ kind: 'gt', id: `${g.view}:countries`, title: 'Visitor countries',
      why: `Where this period's ${fmtN(cMax)} real visitors opened Kring from. Members do not share a country, so joining is shown by source above.`,
      evidence: g.countries.map((c) => xrow(`${flag(c.c) || '🌐'} ${countryName(c.c)}`, `${pct(c.n, cMax)}% of visitors`, { right: num(c.n) })) }));
  return [sec('Where people come from', 'Visits and joins by link · tap a source', 'gtSrcHd'),
    el('div', { class: 'gt-card gt-srcs', id: 'gtSources' }, legend, ...(first.length ? first.map(row) : [emptySources(g)]), more, countries)];
}

// ───────── 5 · retention heat grid ─────────
function addDay(d: string, n: number): string { const t = new Date(`${d}T00:00:00Z`); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); }
export function retention(g: GrowthTrack): HTMLElement[] {
  const cs = g.cohorts;
  const d1 = retentionAvg(cs, 'd1'), d7 = retentionAvg(cs, 'd7');
  const cell = (n: number | null, size: number, open: boolean, label: string) => {
    if (!size) return el('span', { class: 'gt-rc none', 'aria-label': `${label}: nobody joined` }, '–');
    if (n === null) return el('span', { class: 'gt-rc wait', 'aria-label': `${label}: not yet` }, '–');
    // 13 Dec (founder): a day that is still running is not a 0% failure: show "so far" without a colour until the day closes
    if (open) return el('span', { class: 'gt-rc wait', 'aria-label': `${label}: ${n} of ${size} so far, day not over` }, el('b', {}, `${n}/${size}`), el('small', {}, 'so far'));
    const p = pct(n, size); const a = heatAlpha(p);
    return el('span', { class: 'gt-rc hot', style: `--a:${a};--p:${p}`, 'aria-label': `${label}: ${p}%, ${n} of ${size}` }, el('b', {}, `${p}%`), el('small', {}, `${n}/${size}`));
  };
  const back = (v: boolean | null) => (v === null ? 'not yet' : v ? 'came back' : 'no');
  const row = (c: TrackCohort) => tap(el('div', { class: `v2li gt-ret${c.size ? '' : ' zero'}`, 'data-day': c.day },
    el('span', { class: 'gt-rd' }, el('b', {}, shortDay(c.day)), c.day === g.today ? el('small', {}, 'today') : null),
    el('span', { class: 'gt-rn' }, fmtN(c.size)),
    cell(c.d1, c.size, c.day === addDay(g.today, -1), 'Day 1'), cell(c.d7, c.size, c.day === addDay(g.today, -7), 'Day 7')),
  () => openSheet({ kind: 'gt', id: `cohort:${c.day}`, title: `Joined ${shortDay(c.day)}`,
    why: c.size ? `${fmtN(c.size)} real ${c.size === 1 ? 'person' : 'people'} made a card on ${shortDay(c.day)}. ${c.d1 === null ? 'Day 1 has not come yet.' : `${c.d1} came back the next day (${pct(c.d1, c.size)}%).`} ${c.d7 === null ? 'Day 7 has not come yet.' : `${c.d7} came back on day 7 (${pct(c.d7, c.size)}%).`}`
      : `Nobody made a card on ${shortDay(c.day)}.`,
    evidence: people(c.who.map((p) => who(p, `day 1: ${back(p.d1)} · day 7: ${back(p.d7)}`)), 'Who joined') }));
  const big = (r: { back: number; of: number }, label: string, id: string) => {
    const p = r.of ? pct(r.back, r.of) : null;
    return el('div', { id }, el('b', {}, p === null ? '—' : `${p}%`), el('span', {}, label),
      el('i', { class: 'gt-retbar', 'aria-hidden': 'true' }, el('u', { style: `width:${p ?? 0}%` })), el('small', {}, `${r.back} of ${r.of} people`));
  };
  const head = el('div', { class: 'gt-reth', 'aria-hidden': 'true' }, el('span', {}, 'Joined'), el('span', { class: 'r' }, 'People'), el('span', { class: 'c' }, 'Day 1'), el('span', { class: 'c' }, 'Day 7'));
  const scale = el('div', { class: 'gt-heatkey', 'aria-hidden': 'true' }, el('span', {}, '0%'), el('i', {}), el('span', {}, '100% came back'));
  const first = cs.slice(0, 7), rest = cs.slice(7);
  return [sec('Do they come back?', 'Came back the next day, and a week later', 'gtRetHd'),
    el('div', { class: 'gt-card', id: 'gtRetention' }, el('div', { class: 'gt-retsum', id: 'gtRetSum' }, big(d1, 'came back on day 1', 'gtRet1'), big(d7, 'came back on day 7', 'gtRet7')),
      head, ...first.map(row),
      rest.length ? el('details', { class: 'gt-more', id: 'gtRetMore' }, el('summary', {}, `${rest.length} earlier days`), ...rest.map(row)) : null, scale)];
}

// ───────── 6 · activity small multiples ─────────
type Metric = { key: keyof TrackDay; label: string; sub?: (sum: (k: keyof TrackDay) => number) => string };
const METRICS: Metric[] = [
  { key: 'reels', label: 'Reels posted', sub: (s) => `${fmtN(s('reels_ok'))} approved` },
  { key: 'votes', label: 'Votes' },
  { key: 'answers', label: 'Ask BKK answers' },
  { key: 'hellos', label: 'Hellos (new chats)', sub: (s) => `${fmtN(s('messages'))} chat messages` },
  { key: 'rings', label: 'Rings earned' },
];
function miniBars(g: GrowthTrack, ds: TrackDay[], k: keyof TrackDay, cap: HTMLElement, capDefault: string, wide = false): SVGSVGElement {
  const W = wide ? 340 : 160, H = 54, n = ds.length, gap = 2, LBL = 15;
  const bw = (W - gap * (n - 1)) / n;
  const vals = ds.map((d) => val(d, k) ?? 0);
  const top = Math.max(1, ...vals);
  const s = svgEl(W, H, 'gt-bars', undefined);
  s.setAttribute('role', 'img');
  s.setAttribute('aria-label', `Per day, last ${n} days: ${ds.map((d, i) => `${shortDay(d.day)} ${vals[i]}`).join(', ')}`);
  s.removeAttribute('aria-hidden');
  const draw = (sel: number) => {
    s.innerHTML = vals.map((v, i) => {
      const h = v ? Math.max(2, (v / top) * (H - LBL - 1)) : 1; const x = i * (bw + gap); const yy = H - h; const r = Math.min(3, bw / 2, h);
      const cls = i === sel ? 'sel' : ds[i].day === g.today ? 'today' : v ? 'on' : 'zero';
      return `<path d="M${x},${H}V${yy + r}Q${x},${yy} ${x + r},${yy}H${x + bw - r}Q${x + bw},${yy} ${x + bw},${yy + r}V${H}Z" class="${cls}"/>`;
    }).join('') + (sel >= 0 ? `<text x="${Math.min(W - 2, Math.max(2, sel * (bw + gap) + bw / 2))}" y="${Math.max(8, H - Math.max(2, (vals[sel] / top) * (H - LBL - 1)) - 3)}" text-anchor="${sel < 2 ? 'start' : sel > n - 3 ? 'end' : 'middle'}" class="gt-bv">${fmtN(vals[sel])}</text>` : '');
  };
  draw(-1);
  let sel = -1;
  const pickBar = (e: PointerEvent) => {
    const r = s.getBoundingClientRect();
    const i = Math.max(0, Math.min(n - 1, Math.floor(((e.clientX - r.left) / Math.max(1, r.width)) * n)));
    sel = sel === i && e.type === 'pointerdown' ? -1 : i;
    draw(sel);
    cap.textContent = sel < 0 ? capDefault : `${shortDay(ds[sel].day)}${ds[sel].day === g.today ? ' so far' : ''}: ${fmtN(vals[sel])}`;
    cap.classList.toggle('pick', sel >= 0);
  };
  s.addEventListener('pointerdown', (e) => { e.stopPropagation(); pickBar(e); });
  s.addEventListener('click', (e) => e.stopPropagation());
  return s;
}
export function activity(g: GrowthTrack): HTMLElement[] {
  const last14 = lastDays(g.daily, 14);
  const win = g.daily.filter((d) => inWindow(d.day, g));
  const sum = (k: keyof TrackDay) => win.reduce((a, d) => a + Number(d[k] || 0), 0);
  const cards = METRICS.map((m, mi) => {
    const wide = mi === METRICS.length - 1 && METRICS.length % 2 === 1;   // the odd last card spans both columns
    const total = sum(m.key);
    const why = `${m.label}, real members only, per Bangkok day for the last 14 days. Selected period: ${fmtN(total)}.`;
    const open = () => openSheet({ kind: 'gt', id: `act:${m.key}`, title: m.label, why, evidence: perDay(g, m.key) });
    const capDefault = m.sub ? m.sub(sum) : periodWords(g);
    const cap = el('small', { class: 'gt-mcap' }, capDefault);
    const headBtn = el('button', { type: 'button', class: 'gt-mh', id: `gtAct-${m.key}`, 'aria-label': `${m.label}: ${total}. Open each day` },
      el('span', { class: 'gt-ml' }, m.label), el('b', {}, fmtN(total)), el('span', { class: 'gt-go', 'aria-hidden': 'true' }, '›'));
    headBtn.onclick = open;
    return el('div', { class: 'gt-mini', 'data-k': String(m.key) }, headBtn, cap, miniBars(g, last14, m.key, cap, capDefault, wide));
  });
  return [sec('Activity, per day', 'Last 14 days · tap a bar for its number', 'gtActHd'), el('div', { class: 'gt-minis', id: 'gtActivity' }, ...cards)];
}

/** the whole tab body for one payload */
export function trackBody(g: GrowthTrack): HTMLElement[] {
  return [headline(g), quality(g), ...funnel(g), ...trend(g), ...sources(g), ...retention(g), ...activity(g),
    el('p', { class: 'gt-foot' }, `Bangkok time · ${periodWords(g)} · compared with ${g.view === 'today' ? 'yesterday up to the same time' : 'the 7 days just before'} · real people only: robots, test traffic, our own phones and extra accounts are left out of every number.`)];
}
