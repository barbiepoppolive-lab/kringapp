/**
 * Admin v4 VISITORS (8 Dec 2026): where new visitors came from, for the dates chosen at the top (shared with Home and Members).
 * Visitors over time (line), sources (bars with how many joined and the share), countries (bars), then every visitor. Tap a bar to filter the list below.
 * Data: kr8_admin_series(from, to). Test traffic, robots, members and the founder's own devices are left out by the database.
 */
import { el } from './shared';
import { visitorSource, countryLabel } from './visitorSource';
import { barPct } from './adminHomeLogic';
import { loadSeries, dropData } from './adminData';
import { whenBkk } from './adminV3Logic';
import { fmt, change, points, metricInfo, sourceBars, countryBars, visitorList, vsWords, type SeriesData } from './adminSeries';
import { lineChart, legend, BLUE } from './adminCharts4';
import { rangeBar } from './adminRangeBar';
import { getRange, setRange, bucketDay, type Range } from './adminRange';
import type { Ctx4 } from './adminKit';

let fSource: string | null = null; let fCountry: string | null = null;
const PAGE = 25;

function paint(host: HTMLElement, s: SeriesData, r: Range, redraw: () => void, again: () => void) {
  const sb = sourceBars(s); const cb = countryBars(s);
  const maxS = Math.max(1, ...sb.bars.map((b) => b.visitors)); const maxC = Math.max(1, ...cb.bars.map((b) => b.n));
  const list = visitorList(s, { source: fSource, country: fCountry }, sb.shown, cb.shown.filter((k) => k !== '*other'));
  const tot = s.totals.cur; const ch = change(tot.visitors, s.totals.prev.visitors); const vs = vsWords(r);
  const srcRow = (b: { key: string; label: string; visitors: number; joined: number; conv: number | null }) => {
    const share = b.visitors > 0 ? Math.min(100, (b.joined / b.visitors) * 100) : 0;
    const small = b.joined > 0 ? (b.visitors > 0 ? `${fmt(b.joined)} joined · ${b.conv}% of these visitors` : `${fmt(b.joined)} joined with this link, no visitors on these dates`) : null;
    const x = el('button', { type: 'button', class: `k4-src${fSource === b.key ? ' on' : ''}`, 'data-src': b.key, 'aria-pressed': String(fSource === b.key) },
      el('span', { class: 'k4-sn' }, b.label), el('b', {}, fmt(b.visitors)),
      el('span', { class: 'k4-st' }, el('i', { style: `width:${barPct(b.visitors, maxS)}%` }, share > 0 ? el('u', { style: `width:${Math.max(6, share)}%` }) : null)),
      small ? el('small', {}, small) : null);
    x.onclick = () => { fSource = fSource === b.key ? null : b.key; redraw(); }; return x;
  };
  const ctyRow = (c: { key: string; label: string; n: number }) => {
    const x = el('button', { type: 'button', class: `k4-cty${fCountry === c.key ? ' on' : ''}`, 'data-cty': c.key, 'aria-pressed': String(fCountry === c.key) },
      el('span', { class: 'k4-sn' }, c.label), el('b', {}, fmt(c.n)), el('span', { class: 'k4-st b' }, el('i', { style: `width:${barPct(c.n, maxC)}%` })));
    x.onclick = () => { fCountry = fCountry === c.key ? null : c.key; redraw(); }; return x;
  };
  let shown = PAGE;
  const listBox = el('div', { class: 'k4-vlist', id: 'visitorList' });
  const drawList = () => {
    const more = list.length > shown ? el('button', { type: 'button', class: 'k4-btn quiet', id: 'moreVisitors' }, `Show more (${fmt(list.length - shown)} left)`) : null;
    if (more) more.onclick = () => { shown += PAGE; drawList(); };
    listBox.replaceChildren(...(list.length ? list.slice(0, shown).map((v) => {
      const src = visitorSource(v.ref, v.referrer);
      return el('div', { class: 'k4-v' }, el('span', { class: 'k4-vt' }, whenBkk(v.at)), el('span', { class: 'grow' }, el('b', {}, src.label), el('small', {}, `${countryLabel(v.country)}${src.via ? ` · via ${src.via}` : ''}`)));
    }) : [el('p', { class: 'k4-quiet' }, tot.visitors === 0 ? 'No visitors on these dates.' : 'No visitors match.')]), ...(more ? [more] : []));
  };
  const chipsOn = [fSource ? `Source: ${fSource === '*other' ? 'Other sources' : fSource}` : null, fCountry ? `Country: ${cb.bars.find((c) => c.key === fCountry)?.label || fCountry}` : null].filter(Boolean) as string[];
  const clear = chipsOn.length ? (() => { const b = el('button', { type: 'button', class: 'k4-clear', id: 'clearFilter' }, `Showing ${chipsOn.join(' · ')}  ×  Clear filter`); b.onclick = () => { fSource = fCountry = null; redraw(); }; return b; })() : null;
  const info = metricInfo('visitors');
  const truncated = tot.visitors > s.visitor_rows.length;
  host.replaceChildren(
    el('div', { class: 'k4-hero' }, el('b', { id: 'visHero' }, fmt(tot.visitors)),
      el('span', {}, `new visitor${tot.visitors === 1 ? '' : 's'}`, el('small', {}, `${fmt(tot.joined)} of them joined${tot.visitors === 0 && s.totals.prev.visitors === 0 ? '' : ` · ${ch.text} on ${vs}`}`))),
    el('section', { class: 'k4-sec' }, el('h2', { class: 'k4-h' }, 'Visitors over time'),
      lineChart({ pts: points(s, 'visitors', r), range: r, color: BLUE, unitWord: info.short, vsWord: vs, zero: info.zero, metricShort: 'Visitors', openLabel: r.from === r.to ? 'Back to all dates' : 'Look at this day only',
        onOpen: (i) => { if (r.from === r.to) return; const d = bucketDay(r, i); setRange({ kind: 'custom', from: d, to: d }); again(); } }),
      legend([{ name: 'these dates', color: BLUE }, ...(s.prev.visitors.some((v) => v > 0) ? [{ name: `before (${vs})`, color: `${BLUE}66` }] : [{ name: `nothing to compare with before (${vs})`, color: 'rgba(247,243,238,.2)' }])])),
    el('section', { class: 'k4-sec' }, el('h2', { class: 'k4-h' }, 'Where they came from', el('span', { class: 'k4-key' }, el('i', { class: 'b' }), 'visitors', el('i', { class: 'p' }), 'joined')),
      ...(sb.bars.length ? sb.bars.map(srcRow) : [el('p', { class: 'k4-quiet' }, 'No visitors on these dates.')]),
      el('p', { class: 'k4-fine' }, 'Joined = signed up with that link. Tap a source to see only those visitors.')),
    el('section', { class: 'k4-sec' }, el('h2', { class: 'k4-h' }, 'Countries'), ...(cb.bars.length ? cb.bars.map(ctyRow) : [el('p', { class: 'k4-quiet' }, 'No visitors on these dates.')])),
    el('section', { class: 'k4-sec' }, el('h2', { class: 'k4-h' }, 'Every visitor'), ...(clear ? [clear] : []), listBox,
      truncated ? el('p', { class: 'k4-fine' }, `The list shows the newest ${fmt(s.visitor_rows.length)} of ${fmt(tot.visitors)} visitors; the bars above count all of them.`) : null),
    el('p', { class: 'k4-fine' }, 'Not counted: your own devices, test traffic, robots and people who are already members. Times are Bangkok time.'));
  drawList();
}

export async function visitorsView4(ctx: Ctx4) {
  const sub = el('span', {}, 'Loading…');
  const body = el('div', { id: 'visitors' }, ctx.loading());
  let gen = 0;
  const again = () => { fSource = fCountry = null; void visitorsView4(ctx); };
  const bar = rangeBar(() => { fSource = fCountry = null; void load(); });
  ctx.screen(ctx.head('Visitors', sub), bar, body);
  const load = async () => {
    const my = ++gen; const r = getRange(Date.now());
    body.replaceChildren(ctx.loading());
    try {
      const s = await loadSeries(r.from, r.to); if (my !== gen) return;
      sub.textContent = `Updated ${ctx.ago(s.at)}`;
      const redraw = () => paint(body, s, r, redraw, again);
      redraw();
    } catch (e) { if (my === gen) body.replaceChildren(ctx.failBox(e, () => { dropData(); void load(); })); }
  };
  void load();
}
