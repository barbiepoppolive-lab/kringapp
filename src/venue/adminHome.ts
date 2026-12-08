/**
 * Admin HOME (8 Dec 2026, founder: "when I open admin, what I need to look at first"): ONE read-only screen, top to bottom
 * Visitors (From + Country) -> New members -> Activity -> Rings earned -> Face checks. Period: Today / 7 days / 30 days.
 * One RPC (kr8_admin_home, m329) for every number. English only. Every bar, row and card is tappable.
 */
import { el, rpc } from './shared';
import { openSheet } from './adminSheet';
import { chart } from './adminV3Charts';
import { sign } from './memberExtras';
import { visitorSource, countryLabel } from './visitorSource';
import { whenBkk } from './adminV3Logic';
import { mountPhoneFlags } from './adminPhoneFlags';
import { pillText } from './adminPhoneLogic';
import {
  PERIODS, periodWord, isHome, toSeries, tallySources, tallyCountries, filterVisitors, barPct, ringBars, faceState, faceCardTitle, codeLabel, delta,
  type HomeData, type Period, type Bar, type FaceCard, type NewMember,
} from './adminHomeLogic';

type Kid = Node | string | null | undefined | false;
export interface HomeCtx {
  screen: (...kids: Kid[]) => HTMLElement;
  head: (title: string, sub?: Kid, right?: Kid) => HTMLElement;
  loading: () => HTMLElement;
  failBox: (e: unknown, retry: () => void) => HTMLElement;
  ago: (iso: string | null | undefined) => string;
  chevron: () => SVGSVGElement;
  toast?: (text: string, opts?: { undo?: () => void | Promise<void>; ms?: number }) => void;
}
const PINK = '#ff4fa3'; const BLUE = '#5b6cff';
let period: Period = (() => { try { const v = Number(localStorage.getItem('kr8-home-days')); return (v === 1 || v === 7 || v === 30 ? v : 7) as Period; } catch { return 7; } })();
const cache = new Map<number, { at: number; d: HomeData }>();

const avatar = (photo: string | null | undefined, name: string | null | undefined, cls = 'a3-mav sm') =>
  photo ? el('img', { class: cls, src: photo, alt: '' }) : el('span', { class: `${cls} none` }, (name || '?').slice(0, 1).toUpperCase());
const who = (no: number | null, name: string | null) => `${no != null ? `#${no} ` : ''}${name || 'Member'}`;

/** a section card with a title row that can be tapped for the full list */
function sec(id: string, title: string, ...kids: Kid[]): HTMLElement { return el('section', { class: 'h-card', id }, el('h2', {}, title), ...kids); }
function big(n: number | string, label: string, chip?: Kid): HTMLElement {
  return el('div', { class: 'h-big' }, el('b', {}, String(n)), el('span', {}, label), chip || null);
}
function chipDelta(n: number, prev: number): HTMLElement { const d = delta(n, prev); return el('em', { class: `a3-chip2 ${d.dir}` }, d.text); }

/** tappable horizontal bars */
function barList(id: string, bars: Bar[], color: 'pink' | 'blue', onTap: (b: Bar) => void, empty: string): HTMLElement {
  if (!bars.length) return el('p', { class: 'a3-sub', id }, empty);
  const max = Math.max(...bars.map((b) => b.n));
  return el('div', { class: `h-bars ${color}`, id }, ...bars.map((b) => {
    const row = el('button', { type: 'button', class: 'h-bar', 'data-key': b.key }, el('span', { class: 'h-bl' }, b.label), el('span', { class: 'h-bt' }, el('i', { style: `width:${barPct(b.n, max)}%` })), el('span', { class: 'h-bn' }, String(b.n)));
    row.onclick = () => onTap(b); return row;
  }));
}

function visitorSheet(d: HomeData, title: string, f: { source?: string; country?: string }, shown: { sources: string[]; countries: string[] }) {
  const list = filterVisitors(d.visitors.rows, f, shown);
  const sources = tallySources(list, 5); const countries = tallyCountries(list, 5);
  openSheet({
    kind: 'visitors', id: `${f.source || ''}|${f.country || ''}|${d.days}`, title,
    why: `${list.length} new visitor${list.length === 1 ? '' : 's'} ${periodWord(d.days)}. Not counted: your own devices, test traffic, robots and people who are already members.`,
    evidence: [
      el('div', { class: 'h-mini' }, ...sources.map((b) => el('span', {}, `${b.label} · ${b.n}`)), ...countries.map((b) => el('span', {}, `${b.label} · ${b.n}`))),
      ...list.slice(0, 150).map((r) => {
        const s = visitorSource(r.ref, r.referrer);
        return el('div', { class: 'h-visit' }, el('b', {}, countryLabel(r.country)), el('span', {}, `${s.label}${s.via ? ` · via ${s.via}` : ''}`), el('small', {}, `${whenBkk(r.at)} · ${r.pages} page${r.pages === 1 ? '' : 's'}${r.path ? ` · opened ${r.path}` : ''}`));
      }),
      list.length > 150 ? `Showing the latest 150 of ${list.length}.` : null,
    ],
  });
}

function paintVisitors(d: HomeData): HTMLElement {
  const rows = d.visitors.rows;
  const src = tallySources(rows); const cty = tallyCountries(rows);
  const shown = { sources: src.filter((b) => b.key !== '*other').map((b) => b.key), countries: cty.filter((b) => b.key !== '*other').map((b) => b.key) };
  const total = el('button', { type: 'button', class: 'h-bigbtn', id: 'visTotal' }, big(d.visitors.total, `new visitor${d.visitors.total === 1 ? '' : 's'} ${periodWord(d.days)}`));
  total.onclick = () => visitorSheet(d, 'All new visitors', {}, shown);
  return sec('h-visitors', 'Visitors', total,
    chart({ id: 'h-c-vis', series: toSeries(d.visitors.daily, d.unit), kind: 'bars', layers: [{ key: 'signups', color: PINK, unit: ['visitor', 'visitors'] }] }),
    el('h3', { class: 'h-sub' }, 'From'),
    barList('h-from', src, 'pink', (b) => visitorSheet(d, `From: ${b.label}`, { source: b.key }, shown), 'No visitors yet.'),
    el('h3', { class: 'h-sub' }, 'Country'),
    barList('h-country', cty, 'blue', (b) => visitorSheet(d, `Country: ${b.label}`, { country: b.key }, shown), 'No visitors yet.'),
    d.visitors.truncated ? el('p', { class: 'a3-sub' }, 'Bars and lists use the latest 1,500 visitors; the big number is the full count.') : null);
}

function memberRow(m: NewMember, ago: HomeCtx['ago']): HTMLElement {
  const f = faceState(m.face);
  return el('a', { class: 'h-mrow', href: `#m/${m.user_id}`, 'data-no': String(m.no ?? '') }, avatar(m.photo, m.name, 'a3-mav sm'),
    el('span', { class: 'grow' }, el('b', {}, who(m.no, m.name)), el('small', {}, `${ago(m.joined_at)} · from ${codeLabel(m.code)}`)),
    el('span', { class: `a3-chip ${f.cls === 'on' ? 'on' : f.cls === 'off' ? 'off' : ''}` }, f.text));
}
function paintMembers(d: HomeData, c: HomeCtx): HTMLElement {
  const m = d.members;
  return sec('h-members', 'New members', big(m.new, `new member${m.new === 1 ? '' : 's'} ${periodWord(d.days)}`, chipDelta(m.new, m.prev)),
    chart({ id: 'h-c-mem', series: toSeries(m.daily, d.unit), kind: 'bars', layers: [{ key: 'signups', color: PINK, unit: ['new member', 'new members'] }] }),
    el('h3', { class: 'h-sub' }, 'Latest to join'), ...(m.latest.length ? m.latest.map((x) => memberRow(x, c.ago)) : [el('p', { class: 'a3-sub' }, 'No one yet.')]),
    el('a', { class: 'h-more', href: '#members', id: 'h-allmembers' }, `Open People (${m.total} real members)`, c.chevron()));
}

function paintActivity(d: HomeData): HTMLElement {
  const a = d.activity;
  const stat = (id: string, n: number, label: string, why: string) => {
    const b = el('button', { type: 'button', class: 'h-stat', id }, el('b', {}, String(n)), el('span', {}, label));
    b.onclick = () => openSheet({ kind: 'stat', id, title: label, why, evidence: [`${n} ${periodWord(d.days)}.`] });
    return b;
  };
  const act = el('div', { class: 'h-three' }, ...[['Today', a.active_today], ['7 days', a.active_7d], ['30 days', a.active_30d]].map(([l, n]) => el('div', { class: 'h-ac' }, el('b', {}, String(n)), el('span', {}, `active ${String(l).toLowerCase()}`))));
  return sec('h-activity', 'Activity', big(a.active, `active member${a.active === 1 ? '' : 's'} ${periodWord(d.days)}`), act,
    chart({ id: 'h-c-act', series: toSeries(d.activity.daily, d.unit), kind: 'line', layers: [{ key: 'signups', color: BLUE, unit: ['member active', 'members active'] }] }),
    el('p', { class: 'a3-sub' }, 'Active = opened the app or did a daily task that day. Real members only.'),
    el('div', { class: 'h-stats' },
      stat('h-posts', a.posts, 'Posts', 'Reels, photos and Soi posts members published (deleted posts not counted).'),
      stat('h-votes', a.votes, 'Votes', 'Daily This-or-That votes cast by members.'),
      stat('h-answers', a.answers, 'Ask BKK answers', 'Answers and replies members wrote under Ask BKK questions.'),
      stat('h-chats', a.chats, 'Chats sent', 'Chat messages sent by members (including Help chats to the Kring Team).')));
}

function paintRings(d: HomeData, c: HomeCtx): HTMLElement {
  const r = d.rings; const bars = ringBars(r.by_reason);
  return sec('h-rings', 'Rings earned', big(r.total.toLocaleString('en-US'), `Rings earned ${periodWord(d.days)} by ${r.earners} member${r.earners === 1 ? '' : 's'}`),
    barList('h-rbars', bars, 'pink', (b) => {
      const parts = b.key === '*other' ? r.by_reason : r.by_reason.filter((x) => ringBars([x], 99)[0].key === b.key);
      openSheet({ kind: 'rings', id: `${b.key}|${d.days}`, title: `Rings: ${b.label}`, why: `${b.n.toLocaleString('en-US')} Rings ${periodWord(d.days)}${b.key === '*other' ? ' (all the small reasons together)' : ''}.`,
        evidence: parts.map((x) => `${x.reason.replace(/_/g, ' ')}: ${x.rings} Rings in ${x.n} award${x.n === 1 ? '' : 's'}`) });
    }, 'No Rings earned yet.'),
    el('h3', { class: 'h-sub' }, 'Top 5 earners'),
    ...(r.top.length ? r.top.map((t, i) => el('a', { class: 'h-mrow', href: `#m/${t.user_id}` }, el('span', { class: 'h-rank' }, String(i + 1)), el('span', { class: 'grow' }, el('b', {}, who(t.no, t.name))), el('b', { class: 'h-ring' }, `${t.rings} Rings`), c.chevron())) : [el('p', { class: 'a3-sub' }, 'No one yet.')]));
}

/** one face-check card: two photos side by side, tap = the member */
function faceCard(f: FaceCard, urls: Record<string, string>): HTMLElement {
  const selfie = f.selfie_path && urls[f.selfie_path] ? el('img', { class: 'h-ph', src: urls[f.selfie_path], alt: 'Face-check selfie', loading: 'lazy' }) : el('span', { class: 'h-ph none' }, f.selfie_path ? 'Selfie could not open' : 'Selfie removed');
  const right = f.kind === 'same_face' ? f.other_photo : f.profile_photo;
  const rightLabel = f.kind === 'same_face' ? `#${f.other_no ?? '?'} ${f.other_name || ''}`.trim() : 'Profile photo';
  const other = right ? el('img', { class: 'h-ph', src: right, alt: rightLabel }) : el('span', { class: 'h-ph none' }, 'No photo');
  const st = faceState(f.status);
  const a = el('a', { class: 'h-face', href: `#m/${f.user_id}`, 'data-id': f.id },
    el('div', { class: 'h-pair' }, el('figure', {}, selfie, el('figcaption', {}, 'Selfie')), el('figure', {}, other, el('figcaption', {}, rightLabel))),
    el('div', { class: 'h-fhead' }, el('span', { class: 'grow' }, el('b', {}, who(f.no, f.name)), el('small', {}, `${faceCardTitle(f)} · ${whenBkk(f.at)}${f.sim != null ? ` · ${f.sim}% match` : ''}`)), el('span', { class: `a3-chip ${st.cls === 'on' ? 'on' : st.cls === 'off' ? 'off' : ''}` }, st.text)));
  return a;
}
function paintFaces(d: HomeData): HTMLElement {
  const f = d.faces; const box = el('div', { class: 'h-faces', id: 'h-facelist' });
  const sums = el('div', { class: 'h-three' }, el('div', { class: 'h-ac' }, el('b', {}, String(f.pending)), el('span', {}, 'waiting for you')), el('div', { class: 'h-ac' }, el('b', {}, String(f.passed)), el('span', {}, 'passed')), el('div', { class: 'h-ac' }, el('b', {}, String(f.refused)), el('span', {}, 'refused')));
  const s = sec('h-faces', 'Face checks', sums, el('p', { class: 'a3-sub' }, `Passed and refused are counted ${periodWord(d.days)}. ` + (f.cards.length ? 'Waiting checks and same-face refusals from the last 7 days. Photos open for 2 minutes. Tap a card for the member.' : 'Nothing is waiting. Robots check every selfie.')), box);
  if (f.cards.length) {
    const paths = f.cards.map((c) => c.selfie_path).filter((x): x is string => !!x);
    box.replaceChildren(...f.cards.map((c) => faceCard(c, {})));
    void sign(paths).then((urls) => { if (box.isConnected) box.replaceChildren(...f.cards.map((c) => faceCard(c, urls))); }).catch(() => undefined);
  }
  return s;
}

export function paintHome(body: HTMLElement, d: HomeData, c: HomeCtx) {
  body.replaceChildren(paintVisitors(d), paintMembers(d, c), paintActivity(d), paintRings(d, c), paintFaces(d),
    el('a', { class: 'h-more', href: '#numbers', id: 'h-morenumbers' }, 'More numbers: Reels, photos, boards', c.chevron()));
}

export async function homeView(c: HomeCtx) {
  const sub = el('span', {}, 'Loading…');
  const seg = el('div', { class: 'a3-seg', role: 'tablist' });
  const body = el('div', { id: 'home' }, c.loading());
  const jump = el('a', { class: 'h-jump', href: '#h-faces', id: 'h-jump', hidden: '' });
  const flagPill = el('a', { class: 'h-jump red', href: '#pf-red', id: 'h-flagpill', hidden: '' });
  flagPill.onclick = (e) => { e.preventDefault(); document.getElementById('pf-red')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
  const flagsHost = el('div', { id: 'h-flags', class: 'pf-host' });
  void mountPhoneFlags(flagsHost, { toast: c.toast || (() => undefined), ago: c.ago, chevron: c.chevron }, 'home', (n) => { flagPill.hidden = n === 0; flagPill.textContent = pillText(n); });
  const draw = () => seg.replaceChildren(...PERIODS.map(([d, l]) => {
    const b = el('button', { type: 'button', role: 'tab', class: period === d ? 'on' : '', id: `hdays-${d}`, 'aria-selected': String(period === d) }, l);
    b.onclick = () => { period = d; try { localStorage.setItem('kr8-home-days', String(d)); } catch { /* private mode */ } draw(); void load(); };
    return b;
  }));
  let gen = 0;
  const load = async () => {
    const my = ++gen; const days = period; const hit = cache.get(days);
    if (hit) { paintHome(body, hit.d, c); sub.textContent = `Updated ${c.ago(hit.d.at)}`; wire(hit.d); }
    try {
      const r = await rpc<unknown>('kr8_admin_home', { p_days: days });
      if (!isHome(r)) throw new Error('BAD_REPLY');
      cache.set(days, { at: Date.now(), d: r }); if (my !== gen) return;
      paintHome(body, r, c); sub.textContent = `Updated ${c.ago(r.at)}`; wire(r);
    } catch (e) { if (!hit && my === gen) body.replaceChildren(c.failBox(e, () => void load())); }
  };
  const wire = (d: HomeData) => {
    const n = d.faces.cards.length;
    jump.hidden = n === 0; jump.textContent = `${n} face check${n === 1 ? '' : 's'} to look at`;
    jump.onclick = (e) => { e.preventDefault(); document.getElementById('h-faces')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
  };
  c.screen(c.head('Home', sub, el('span', { class: 'h-pills' }, flagPill, jump)), flagsHost, seg, body);
  draw(); await load();
}
