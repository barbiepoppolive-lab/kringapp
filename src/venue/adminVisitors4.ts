/** Admin v4 VISITORS (8 Dec 2026): where new visitors came from. Today / 7 days; by source (with how many joined), by country, then every visitor. */
import { el } from './shared';
import { visitorSource, countryLabel, type VisitorRow } from './visitorSource';
import { tallyCountries, countryCode, barPct } from './adminHomeLogic';
import { loadHome7, loadOverview, dropData } from './adminData';
import { bkkDay, sourceConversion, pct, type RecentMember } from './adminOverview';
import { whenBkk } from './adminV3Logic';
import { num, plural, type Ctx4 } from './adminKit';

type Span = 1 | 7;
let span: Span = (() => { try { return localStorage.getItem('kr8-a4-vspan') === '7' ? 7 : 1; } catch { return 1; } })();
let fSource: string | null = null; let fCountry: string | null = null;
const PAGE = 25;

function paint(host: HTMLElement, rows: VisitorRow[], joined: RecentMember[], today: string, redraw: () => void) {
  const since = span === 1 ? today : bkkDay(Date.parse(`${today}T12:00:00Z`) - 6 * 86400e3);
  const inSpan = rows.filter((r) => bkkDay(r.at) >= since);
  const joinedIn = joined.filter((j) => bkkDay(j.joined_at) >= since);
  const conv = sourceConversion(inSpan, joinedIn, since);
  const live = conv.filter((c) => c.visitors > 0 || c.joined > 0);
  const topSrc = live.slice(0, 8);
  const maxS = Math.max(1, ...topSrc.map((c) => c.visitors));
  const cty = tallyCountries(inSpan, 8); const maxC = Math.max(1, ...cty.map((c) => c.n));
  const shownSources = topSrc.map((c) => c.label); const shownCountries = cty.filter((c) => c.key !== '*other').map((c) => c.key);
  const list = inSpan.filter((r) => (!fSource || (fSource === '*other' ? !shownSources.includes(visitorSource(r.ref, r.referrer).label) : visitorSource(r.ref, r.referrer).label === fSource))
    && (!fCountry || (fCountry === '*other' ? !shownCountries.includes(countryCode(r.country)) : countryCode(r.country) === fCountry)));
  const rest = live.slice(8);
  const otherV = rest.reduce((a, b) => a + b.visitors, 0); const otherJ = rest.reduce((a, b) => a + b.joined, 0);
  const srcRow = (label: string, key: string, v: number, j: number) => {
    const b = el('button', { type: 'button', class: `k4-src${fSource === key ? ' on' : ''}`, 'data-src': key },
      el('span', { class: 'k4-sn' }, label), el('span', { class: 'k4-st' }, el('i', { style: `width:${barPct(v, maxS)}%` })), el('b', {}, num(v)), j ? el('small', {}, v > 0 ? `${j} joined · ${pct(j, v)} of these visitors` : `${j} joined with this link, no visit counted today`) : null);
    b.onclick = () => { fSource = fSource === key ? null : key; redraw(); }; return b;
  };
  const ctyRow = (c: { key: string; label: string; n: number }) => {
    const b = el('button', { type: 'button', class: `k4-cty${fCountry === c.key ? ' on' : ''}`, 'data-cty': c.key }, el('span', { class: 'k4-sn' }, c.label), el('span', { class: 'k4-st b' }, el('i', { style: `width:${barPct(c.n, maxC)}%` })), el('b', {}, num(c.n)));
    b.onclick = () => { fCountry = fCountry === c.key ? null : c.key; redraw(); }; return b;
  };
  let shown = PAGE;
  const listBox = el('div', { class: 'k4-vlist', id: 'visitorList' });
  const drawList = () => {
    const more = list.length > shown ? el('button', { type: 'button', class: 'k4-btn quiet', id: 'moreVisitors' }, `Show more (${list.length - shown} left)`) : null;
    if (more) more.onclick = () => { shown += PAGE; drawList(); };
    listBox.replaceChildren(...(list.length ? list.slice(0, shown).map((r) => { const s = visitorSource(r.ref, r.referrer);
      return el('div', { class: 'k4-v' }, el('span', { class: 'k4-vt' }, whenBkk(r.at)), el('span', { class: 'grow' }, el('b', {}, s.label), el('small', {}, `${countryLabel(r.country)}${s.via ? ` · via ${s.via}` : ''}`)), el('small', { class: 'k4-vp' }, plural(r.pages, 'page'))); })
      : [el('p', { class: 'k4-quiet' }, 'No visitors match.')]), ...(more ? [more] : []));
  };
  const chipsOn = [fSource ? `Source: ${fSource === '*other' ? 'Other' : fSource}` : null, fCountry ? `Country: ${cty.find((c) => c.key === fCountry)?.label || fCountry}` : null].filter(Boolean) as string[];
  const clear = chipsOn.length ? (() => { const b = el('button', { type: 'button', class: 'k4-clear', id: 'clearFilter' }, `Showing ${chipsOn.join(' · ')}  ×`); b.onclick = () => { fSource = fCountry = null; redraw(); }; return b; })() : null;
  host.replaceChildren(
    el('div', { class: 'k4-hero' }, el('b', { id: 'visHero' }, num(inSpan.length)), el('span', {}, `new visitor${inSpan.length === 1 ? '' : 's'} ${span === 1 ? 'today' : 'in 7 days'}, ${num(joinedIn.length)} of them joined`)),
    el('section', { class: 'k4-sec' }, el('h2', { class: 'k4-h' }, 'Where they came from'),
      ...topSrc.map((c) => srcRow(c.label, c.label, c.visitors, c.joined)), otherV ? srcRow('Other sources', '*other', otherV, otherJ) : null,
      el('p', { class: 'k4-fine' }, 'Joined = signed up with that link. Tap a source to see only those visitors.')),
    el('section', { class: 'k4-sec' }, el('h2', { class: 'k4-h' }, 'Countries'), ...cty.map(ctyRow)),
    el('section', { class: 'k4-sec' }, el('h2', { class: 'k4-h' }, 'Every visitor'), clear, listBox),
    el('p', { class: 'k4-fine' }, 'Not counted: your own devices, test traffic, robots and people who are already members. Times are Bangkok time.'));
  drawList();
}

export async function visitorsView4(ctx: Ctx4) {
  const sub = el('span', {}, 'Loading…');
  const seg = el('div', { class: 'k4-seg', role: 'tablist', id: 'visSeg' });
  const body = el('div', { id: 'visitors' }, ctx.loading());
  ctx.screen(ctx.head('Visitors', sub), seg, body);
  let data: { rows: VisitorRow[]; joined: RecentMember[]; today: string } | null = null;
  const draw = () => {
    seg.replaceChildren(...([[1, 'Today'], [7, '7 days']] as const).map(([d, l]) => {
      const b = el('button', { type: 'button', role: 'tab', class: span === d ? 'on' : '', id: `vspan-${d}`, 'aria-selected': String(span === d) }, l);
      b.onclick = () => { span = d; fSource = fCountry = null; try { localStorage.setItem('kr8-a4-vspan', String(d)); } catch { /* private mode */ } draw(); if (data) paint(body, data.rows, data.joined, data.today, draw); }; return b;
    }));
    if (data) paint(body, data.rows, data.joined, data.today, draw);
  };
  try {
    const [h, ov] = await Promise.all([loadHome7(), loadOverview()]);
    data = { rows: h.visitors.rows, joined: ov.recent_members, today: ov.today };
    sub.textContent = `Updated ${ctx.ago(ov.at)}`; draw();
  } catch (e) { body.replaceChildren(ctx.failBox(e, () => { dropData(); void visitorsView4(ctx); })); }
}
