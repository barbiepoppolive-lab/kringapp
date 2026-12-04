/**
 * Admin Growth tab (m300, founder 4 Dec 2026): tracking and analysis only — no decisions, no to-dos, no buttons that change anything.
 * Headline (Today / 7 days / Week before) · quality strip · funnel with its biggest leak · 30-day members trend ·
 * where people come from (with conversion) · day-1 / day-7 return · activity per day. Every number opens the list behind it.
 */
import { el } from './shared';
import { openSheet, xrow, xsec, type SheetWho } from './adminSheet';
import { countryName, flag } from './growthLogic';
import {
  ACT_NAME, HOSTS, biggestLeak, deltaWords, fmtN, funnelSteps, inWindow, leakSentence, niceMax, pct, retentionAvg, shortDay, sourceName, sourceRate,
  type FunnelStep, type GrowthTrack, type TrackCohort, type TrackDay, type TrackSource,
} from './growthTrackLogic';
import './growthTrack.css';

const SVG = 'http://www.w3.org/2000/svg';
const BLUE = '#737BFF';        // Kring ring blue: new members, every single-series bar
const GOLD = '#BE8B35';        // Kring gold, one step deeper so the line holds on the night surface (validated with dataviz)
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

// ───────── 1 · headline ─────────
function visitorsSheet(g: GrowthTrack) {
  openSheet({ kind: 'gt', id: `${g.view}:visitors`, title: `${fmtN(g.head.visitors)} real visitors`,
    why: `${fmtN(g.head.visitors)} new people opened Kring ${periodWords(g)}. Left out: ${fmtN(g.head.robots)} likely robots, members opening the app, our own phones and test links.`,
    evidence: [xsec('Countries'), ...(g.countries.length ? g.countries.map((c) => xrow(`${flag(c.c) || ''} ${countryName(c.c)}`.trim(), undefined, { right: num(c.n) }))
      : ['No visitors in this period yet.']),
    xsec('Robots hidden'), ...g.robots_by.map((r) => xrow(r.k, undefined, { right: num(r.n) })),
    'Robot rule: opened exactly 1 page on a desktop browser. Kring is a phone app, so real people use a phone and open more than one page.'] });
}
function membersSheet(g: GrowthTrack) {
  const c = g.cohort;
  openSheet({ kind: 'gt', id: `${g.view}:members`, title: `${fmtN(c.length)} new member${c.length === 1 ? '' : 's'}`,
    why: c.length ? `Real people who made a card ${periodWords(g)} (one per phone; test, team and extra accounts left out). Tap a person to open them.`
      : `Nobody made a card ${periodWords(g)} yet.`,
    evidence: people(c.map((p) => who(p, `${p.at} · ${sourceName({ key: p.src, owner: null })} · ${p.face ? 'face check passed' : 'no face check yet'}${p.act ? ` · ${ACT_NAME[p.act]}` : ''}`))) });
}
function faceSheet(g: GrowthTrack) {
  openSheet({ kind: 'gt', id: `${g.view}:face`, title: `${fmtN(g.face_list.length)} face check${g.face_list.length === 1 ? '' : 's'} passed`,
    why: g.face_list.length ? `Real members whose face check passed ${periodWords(g)}.` : `No face check passed ${periodWords(g)} yet.`,
    evidence: people(g.face_list.map((p) => who(p, `passed ${p.at}`))) });
}
function actSheet(g: GrowthTrack) {
  openSheet({ kind: 'gt', id: `${g.view}:act`, title: `${fmtN(g.act_list.length)} first action${g.act_list.length === 1 ? '' : 's'}`,
    why: g.act_list.length ? `Members whose very first vote, Reel or hello happened ${periodWords(g)}.` : `No member made their first vote, Reel or hello ${periodWords(g)} yet.`,
    evidence: people(g.act_list.map((p) => who(p, `${ACT_NAME[p.kind]} · ${p.at}`))) });
}
function headline(g: GrowthTrack): HTMLElement {
  const k = (id: string, n: number, before: number, label: string, open: () => void) => {
    const d = deltaWords(n, before, g.view);
    return tap(el('button', { type: 'button', class: 'gt-kpi', id, 'aria-label': `${label}: ${n}. ${d.text}` },
      el('b', {}, fmtN(n)), el('span', {}, label), el('small', { class: `gt-d ${d.tone}` }, d.text)), open);
  };
  return el('section', { class: 'gt-kpis', id: 'gtHead' },
    k('gtVisitors', g.head.visitors, g.prev.visitors, 'Real visitors', () => visitorsSheet(g)),
    k('gtMembers', g.head.members, g.prev.members, 'New members', () => membersSheet(g)),
    k('gtFace', g.head.face_ok, g.prev.face_ok, 'Face checks passed', () => faceSheet(g)),
    k('gtFirst', g.head.first_act, g.prev.first_act, 'First vote, Reel or hello', () => actSheet(g)));
}

// ───────── 7 · quality / safety strip (counts only) ─────────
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

// ───────── 2 · funnel ─────────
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
  const rows = steps.map((s, i) => {
    const isLeak = !!leak && leak.to.key === s.key;
    const go = s.n !== null && s.of ? `${Math.min(999, pct(s.n, s.of))}%` : '';
    return tap(el('button', { type: 'button', class: `gt-step${isLeak ? ' leak' : ''}`, id: `gtStep-${s.key}`, 'data-step': s.key },
      el('span', { class: 'gt-sl' }, el('b', {}, s.label), el('small', {}, s.note)),
      el('span', { class: 'gt-sbar', 'aria-hidden': 'true' }, el('i', { style: `width:${s.n ? Math.max(2, Math.round((s.n / top) * 100)) : 0}%` })),
      el('span', { class: 'gt-sn' }, el('b', {}, s.n === null ? '—' : fmtN(s.n)), el('small', {}, i === 0 ? 'start' : s.n === null ? 'tomorrow' : s.of ? `${go} go on` : 'nobody yet'))),
    () => stepSheet(g, s, i ? steps[i - 1] : null));
  });
  const leakEl = tap(el('button', { type: 'button', class: `gt-leak${leak ? '' : ' none'}`, id: 'gtLeak' }, el('i', { 'aria-hidden': 'true' }, '!'), el('span', {}, leakSentence(leak))),
    () => (leak ? stepSheet(g, leak.to, leak.from) : openSheet({ kind: 'gt', id: `${g.view}:leak`, title: 'Biggest leak', why: leakSentence(null) })));
  return [sec('From visit to habit', `Each step counts the people who also passed the step before · ${periodWords(g)}`, 'gtFunnelHd'), leakEl,
    el('div', { class: 'gt-funnel', id: 'gtFunnel' }, ...rows)];
}

// ───────── 3 · trend chart (new vs active members, 30 days) ─────────
function daySheet(d: TrackDay, cohorts: TrackCohort[]) {
  const c = cohorts.find((x) => x.day === d.day);
  const row = (t: string, n: number) => xrow(t, undefined, { right: num(n) });
  openSheet({ kind: 'gt', id: `day:${d.day}`, title: shortDay(d.day),
    why: `${fmtN(d.members)} new member${d.members === 1 ? '' : 's'} and ${fmtN(d.active)} active member${d.active === 1 ? '' : 's'} on ${shortDay(d.day)} (Bangkok day).`,
    evidence: [xsec('That day'), row('Real visitors', d.visitors), row('New members', d.members), row('Active members', d.active), row('Reels posted', d.reels), row('Reels approved', d.reels_ok),
      row('Votes', d.votes), row('Ask BKK answers', d.answers), row('Hellos (new chats)', d.hellos), row('Chat messages', d.messages), row('Rings earned', d.rings),
      ...people(c ? c.who.map((p) => who(p, `joined ${shortDay(d.day)}`)) : [], 'Joined that day')] });
}
function trend(g: GrowthTrack): HTMLElement[] {
  const ds = g.daily;
  const W = 358, H = 168, L = 26, R = 72, T = 12, B = 22;
  const pw = W - L - R, ph = H - T - B;
  const top = niceMax(Math.max(1, ...ds.map((d) => Math.max(d.members, d.active))));
  const x = (i: number) => L + (ds.length < 2 ? pw / 2 : (i / (ds.length - 1)) * pw);
  const y = (v: number) => T + ph - (v / top) * ph;
  const line = (k: 'members' | 'active') => ds.map((d, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(d[k]).toFixed(1)}`).join('');
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.setAttribute('class', 'gt-chart'); svg.setAttribute('role', 'img');
  const last = ds[ds.length - 1];
  svg.setAttribute('aria-label', `New and active members per day for 30 days. Latest day: ${last?.members ?? 0} new, ${last?.active ?? 0} active.`);
  const grid = [0, top / 2, top].map((v) => `<line x1="${L}" x2="${L + pw}" y1="${y(v)}" y2="${y(v)}" class="gt-grid"/><text x="${L - 6}" y="${y(v) + 3.5}" class="gt-ax" text-anchor="end">${fmtN(Math.round(v))}</text>`).join('');
  const xi = [0, Math.floor((ds.length - 1) / 2), ds.length - 1];
  const xl = xi.map((i, k) => `<text x="${x(i)}" y="${H - 6}" class="gt-ax" text-anchor="${k === 0 ? 'start' : k === 2 ? 'end' : 'middle'}">${ds[i] ? shortDay(ds[i].day) : ''}</text>`).join('');
  // the selected window, as a faint band behind the lines
  const wi = ds.map((d, i) => (inWindow(d.day, g) ? i : -1)).filter((i) => i >= 0);
  const band = wi.length ? `<rect x="${x(wi[0]) - (wi.length === 1 ? 4 : 0)}" y="${T}" width="${Math.max(8, x(wi[wi.length - 1]) - x(wi[0]) + (wi.length === 1 ? 8 : 0))}" height="${ph}" class="gt-band"/>` : '';
  // direct labels at the line ends, pushed apart when they would touch
  let ya = y(last?.active ?? 0), ym = y(last?.members ?? 0);
  if (Math.abs(ya - ym) < 13) { if (ya <= ym) ya = Math.min(ya, ym - 13); else ym = Math.min(ym, ya - 13); }
  const ex = x(ds.length - 1);
  svg.innerHTML = band + grid + xl
    + `<path d="${line('active')}" class="gt-ln" stroke="${GOLD}"/><path d="${line('members')}" class="gt-ln" stroke="${BLUE}"/>`
    + `<circle cx="${ex}" cy="${y(last?.active ?? 0)}" r="4" fill="${GOLD}" class="gt-dot"/><circle cx="${ex}" cy="${y(last?.members ?? 0)}" r="4" fill="${BLUE}" class="gt-dot"/>`
    + `<text x="${ex + 8}" y="${ya + 4}" class="gt-end">Active ${fmtN(last?.active ?? 0)}</text><text x="${ex + 8}" y="${ym + 4}" class="gt-end">New ${fmtN(last?.members ?? 0)}</text>`
    + `<line class="gt-cross" x1="0" x2="0" y1="${T}" y2="${T + ph}" visibility="hidden"/>`
    + `<circle class="gt-hd a" r="4" fill="${GOLD}" visibility="hidden"/><circle class="gt-hd m" r="4" fill="${BLUE}" visibility="hidden"/>`;
  const tip = el('div', { class: 'gt-tip', id: 'gtTip', hidden: true });
  const wrap = el('div', { class: 'gt-chartwrap', id: 'gtTrend' }, svg, tip);
  const pick = (ev: PointerEvent | MouseEvent): number => {
    const r = svg.getBoundingClientRect();
    const px = ((ev.clientX - r.left) / Math.max(1, r.width)) * W;
    return Math.max(0, Math.min(ds.length - 1, Math.round(((px - L) / pw) * (ds.length - 1))));
  };
  const show = (i: number) => {
    const d = ds[i]; if (!d) return;
    const cx = x(i);
    const cross = svg.querySelector('.gt-cross')!; cross.setAttribute('x1', String(cx)); cross.setAttribute('x2', String(cx)); cross.setAttribute('visibility', 'visible');
    const a = svg.querySelector('.gt-hd.a')!, m = svg.querySelector('.gt-hd.m')!;
    a.setAttribute('cx', String(cx)); a.setAttribute('cy', String(y(d.active))); a.setAttribute('visibility', 'visible');
    m.setAttribute('cx', String(cx)); m.setAttribute('cy', String(y(d.members))); m.setAttribute('visibility', 'visible');
    tip.replaceChildren(el('b', {}, shortDay(d.day)), el('span', {}, el('i', { class: 'gt-sw b' }), `New ${fmtN(d.members)}`), el('span', {}, el('i', { class: 'gt-sw g' }), `Active ${fmtN(d.active)}`), el('small', {}, 'Tap for that day'));
    tip.hidden = false;
    tip.style.left = `${Math.min(62, Math.max(2, (cx / W) * 100 - 15))}%`;
  };
  svg.addEventListener('pointermove', (e) => show(pick(e)));
  svg.addEventListener('pointerleave', () => { tip.hidden = true; svg.querySelectorAll('.gt-cross, .gt-hd').forEach((n) => n.setAttribute('visibility', 'hidden')); });
  svg.addEventListener('click', (e) => { const d = ds[pick(e)]; if (d) daySheet(d, g.cohorts); });
  const legend = el('div', { class: 'gt-legend' }, el('span', {}, el('i', { class: 'gt-sw b' }), 'New members'), el('span', {}, el('i', { class: 'gt-sw g' }), 'Active members'),
    el('span', {}, el('i', { class: 'gt-sw band' }), 'Selected period'));
  return [sec('Members, last 30 days', 'New = made a card that day · Active = opened the app, voted, posted or chatted · tap a day', 'gtTrendHd'), legend, wrap];
}

// ───────── 4 · where people come from ─────────
function sourceSheet(g: GrowthTrack, s: TrackSource) {
  const rate = sourceRate(s);
  const ev: (HTMLElement | string)[] = [];
  if (s.key === 'nolink') ev.push(xsec('Where these visits came from'), ...(g.hosts.length ? g.hosts.map((h) => xrow(HOSTS[h.k] || h.k, undefined, { right: num(h.n) })) : ['No visits without a link.']));
  if (s.members && s.visitors < s.members) ev.push('More people joined than visited in this period: some first visited earlier, or opened the link inside an app that does not report visits.');
  openSheet({ kind: 'gt', id: `${g.view}:src:${s.key}`, title: sourceName(s),
    why: `${fmtN(s.visitors)} new visit${s.visitors === 1 ? '' : 's'} and ${fmtN(s.members)} new member${s.members === 1 ? '' : 's'}${rate !== null ? ` (${rate}% joined)` : ''} ${periodWords(g)}. Of those members, ${fmtN(s.face)} passed the face check and ${fmtN(s.act)} voted, posted or said hello.`,
    evidence: [...people(s.who.map((p) => who(p)), 'Joined'), ...ev] });
}
function sources(g: GrowthTrack): HTMLElement[] {
  const list = g.sources.filter((s) => s.visitors || s.members);
  const vMax = Math.max(1, ...list.map((s) => s.visitors));
  const row = (s: TrackSource) => {
    const rate = sourceRate(s);
    return tap(el('div', { class: 'v2li gt-src', 'data-src': s.key },
      el('div', { class: 'grow' }, el('b', {}, sourceName(s)), el('i', { class: 'gt-srcbar', 'aria-hidden': 'true' }, el('u', { style: `width:${Math.max(2, Math.round((s.visitors / vMax) * 100))}%` }))),
      el('span', { class: 'gt-c' }, fmtN(s.visitors)), el('span', { class: 'gt-c' }, el('b', {}, fmtN(s.members))),
      el('span', { class: `gt-c gt-rate${rate !== null && rate >= 20 ? ' hi' : ''}` }, rate === null ? '—' : `${rate}%`)), () => sourceSheet(g, s));
  };
  const head = el('div', { class: 'gt-srch', 'aria-hidden': 'true' }, el('span', { class: 'grow' }, 'Source'), el('span', { class: 'gt-c' }, 'Visits'), el('span', { class: 'gt-c' }, 'Joined'), el('span', { class: 'gt-c' }, 'Rate'));
  const first = list.slice(0, 6), rest = list.slice(6);
  const more = rest.length ? el('details', { class: 'gt-more', id: 'gtSrcMore' }, el('summary', {}, `${rest.length} more source${rest.length === 1 ? '' : 's'}`), ...rest.map(row)) : null;
  const cMax = g.countries.reduce((a, c) => a + c.n, 0);
  const countries = tap(el('div', { class: 'v2li gt-cty', id: 'gtCountries' },
    el('div', { class: 'grow' }, el('b', {}, 'Visitor countries'),
      el('span', { class: 'gt-chips' }, ...(g.countries.length ? g.countries.slice(0, 6).map((c) => el('span', { class: 'gt-chip' }, `${flag(c.c) || '🌐'} ${c.c === '??' ? '?' : c.c} `, el('b', {}, fmtN(c.n)))) : [el('small', {}, 'No visitors yet')]))),
    el('span', { class: 'gt-go', 'aria-hidden': 'true' }, '›')), () => openSheet({ kind: 'gt', id: `${g.view}:countries`, title: 'Visitor countries',
      why: `Where this period's ${fmtN(cMax)} real visitors opened Kring from. Members do not share a country, so joining is shown by source above.`,
      evidence: g.countries.map((c) => xrow(`${flag(c.c) || '🌐'} ${countryName(c.c)}`, `${pct(c.n, cMax)}% of visitors`, { right: num(c.n) })) }));
  return [sec('Where people come from', `New visits and new members by the link they came with · ${periodWords(g)}`, 'gtSrcHd'),
    el('div', { class: 'gt-card gt-srcs', id: 'gtSources' }, head, ...(first.length ? first.map(row) : [el('div', { class: 'gt-none' }, 'No visits or new members in this period yet.')]), more, countries)];
}

// ───────── 5 · retention ─────────
function addDay(d: string, n: number): string { const t = new Date(`${d}T00:00:00Z`); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); }
function retention(g: GrowthTrack): HTMLElement[] {
  const cs = g.cohorts;
  const d1 = retentionAvg(cs, 'd1'), d7 = retentionAvg(cs, 'd7');
  const cell = (n: number | null, size: number, open: boolean) => {
    if (!size) return el('span', { class: 'gt-rc none' }, '');
    if (n === null) return el('span', { class: 'gt-rc wait' }, 'not yet');
    const p = pct(n, size);
    return el('span', { class: 'gt-rc', style: `--p:${(0.1 + (p / 100) * 0.62).toFixed(2)}` }, el('b', {}, `${p}%`), el('small', {}, `${n}/${size}${open ? ' so far' : ''}`));
  };
  const back = (v: boolean | null) => (v === null ? 'not yet' : v ? 'came back' : 'no');
  const row = (c: TrackCohort) => tap(el('div', { class: `v2li gt-ret${c.size ? '' : ' zero'}`, 'data-day': c.day },
    el('span', { class: 'gt-rd' }, el('b', {}, shortDay(c.day)), el('small', {}, c.day === g.today ? ' today' : '')),
    el('span', { class: 'gt-rn' }, fmtN(c.size)),
    cell(c.d1, c.size, c.day === addDay(g.today, -1)), cell(c.d7, c.size, c.day === addDay(g.today, -7))),
  () => openSheet({ kind: 'gt', id: `cohort:${c.day}`, title: `Joined ${shortDay(c.day)}`,
    why: c.size ? `${fmtN(c.size)} real ${c.size === 1 ? 'person' : 'people'} made a card on ${shortDay(c.day)}. ${c.d1 === null ? 'Day 1 has not come yet.' : `${c.d1} came back the next day.`} ${c.d7 === null ? 'Day 7 has not come yet.' : `${c.d7} came back on day 7.`}`
      : `Nobody made a card on ${shortDay(c.day)}.`,
    evidence: people(c.who.map((p) => who(p, `day 1: ${back(p.d1)} · day 7: ${back(p.d7)}`)), 'Who joined') }));
  const head = el('div', { class: 'gt-reth', 'aria-hidden': 'true' }, el('span', {}, 'Joined'), el('span', { class: 'r' }, 'People'), el('span', { class: 'r' }, 'Day 1'), el('span', { class: 'r' }, 'Day 7'));
  const sum = el('div', { class: 'gt-retsum', id: 'gtRetSum' },
    el('div', {}, el('b', {}, d1.of ? `${pct(d1.back, d1.of)}%` : '—'), el('span', {}, 'came back on day 1'), el('small', {}, `${d1.back} of ${d1.of} people`)),
    el('div', {}, el('b', {}, d7.of ? `${pct(d7.back, d7.of)}%` : '—'), el('span', {}, 'came back on day 7'), el('small', {}, `${d7.back} of ${d7.of} people`)));
  const first = cs.slice(0, 7), rest = cs.slice(7);
  return [sec('Do they come back?', 'Each sign-up day of the last 14 · day 1 = opened Kring the next day, day 7 = a week later', 'gtRetHd'),
    el('div', { class: 'gt-card', id: 'gtRetention' }, sum, head, ...first.map(row),
      rest.length ? el('details', { class: 'gt-more', id: 'gtRetMore' }, el('summary', {}, `${rest.length} earlier days`), ...rest.map(row)) : null)];
}

// ───────── 6 · activity health ─────────
type Metric = { key: keyof TrackDay; label: string; sub?: (sum: (k: keyof TrackDay) => number) => string };
const METRICS: Metric[] = [
  { key: 'reels', label: 'Reels posted', sub: (s) => `${fmtN(s('reels_ok'))} approved` },
  { key: 'votes', label: 'Votes' },
  { key: 'answers', label: 'Ask BKK answers' },
  { key: 'hellos', label: 'Hellos (new chats)', sub: (s) => `${fmtN(s('messages'))} chat messages` },
  { key: 'active', label: 'Active members', sub: () => 'busiest day in the period' },
  { key: 'rings', label: 'Rings earned' },
];
function bars(vals: number[], on: boolean[]): SVGSVGElement {
  const W = 150, H = 34, n = vals.length, gap = 2;
  const bw = Math.min(24, (W - gap * (n - 1)) / n);
  const top = Math.max(1, ...vals);
  const s = document.createElementNS(SVG, 'svg');
  s.setAttribute('viewBox', `0 0 ${W} ${H}`); s.setAttribute('preserveAspectRatio', 'none'); s.setAttribute('class', 'gt-bars'); s.setAttribute('aria-hidden', 'true');
  s.innerHTML = vals.map((v, i) => {
    const h = v ? Math.max(2, (v / top) * (H - 1)) : 1; const x = i * (bw + gap); const yy = H - h; const r = Math.min(2, bw / 2, h);
    return `<path d="M${x},${H}V${yy + r}Q${x},${yy} ${x + r},${yy}H${x + bw - r}Q${x + bw},${yy} ${x + bw},${yy + r}V${H}Z" class="${v ? (on[i] ? 'on' : 'off') : 'zero'}"/>`;
  }).join('');
  return s;
}
function activity(g: GrowthTrack): HTMLElement[] {
  const last14 = g.daily.slice(-14);
  const win = g.daily.filter((d) => inWindow(d.day, g));
  const sum = (k: keyof TrackDay) => win.reduce((a, d) => a + Number(d[k] || 0), 0);
  const cards = METRICS.map((m) => {
    const vals = last14.map((d) => Number(d[m.key] || 0));
    const total = m.key === 'active' ? Math.max(0, ...win.map((d) => d.active)) : sum(m.key);
    const dayRow = (d: TrackDay) => xrow(shortDay(d.day), d.day === g.today ? 'today so far' : inWindow(d.day, g) ? 'in the selected period' : undefined,
      { right: num(Number(d[m.key] || 0)), tone: inWindow(d.day, g) ? 'g' : '' });
    const why = `${m.label}, real members only, per Bangkok day for the last 14 days. `
      + (m.key === 'active' ? `Busiest day in the selected period: ${fmtN(total)}.` : `Selected period: ${fmtN(total)}.`);
    const open = () => openSheet({ kind: 'gt', id: `act:${m.key}`, title: m.label, why, evidence: [...last14].reverse().map(dayRow) });
    const card = el('button', { type: 'button', class: 'gt-mini', id: `gtAct-${m.key}` },
      el('span', { class: 'gt-ml' }, m.label), el('b', {}, fmtN(total)), el('small', {}, m.sub ? m.sub(sum) : periodWords(g)),
      bars(vals, last14.map((d) => inWindow(d.day, g))));
    return tap(card, open);
  });
  return [sec('Activity, per day', `Bars = last 14 days, brighter = the selected period · numbers = ${periodWords(g)}`, 'gtActHd'), el('div', { class: 'gt-minis', id: 'gtActivity' }, ...cards)];
}

/** the whole tab body for one payload */
export function trackBody(g: GrowthTrack): HTMLElement[] {
  return [headline(g), quality(g), ...funnel(g), ...trend(g), ...sources(g), ...retention(g), ...activity(g),
    el('p', { class: 'gt-foot' }, `Bangkok time · ${periodWords(g)} · compared with ${g.view === 'today' ? 'yesterday up to the same time' : 'the 7 days just before'} · real people only: robots, test traffic, our own phones and extra accounts are left out of every number.`)];
}
