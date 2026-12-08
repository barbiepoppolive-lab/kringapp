/**
 * Admin v4 MEMBERS (8 Dec 2026): who joined on the dates chosen at the top (shared with Home and Visitors).
 * Joined per day as bars split by face-check state (blue passed, grey not yet, pink refused); tap a bar to list that day's joiners;
 * who invited them; then a search box and the list (joined in these dates / stuck / everyone). Real members only.
 */
import { el, rpc } from './shared';
import { avatar, rememberPhoto, fetchPhotos, paintPhotos, photoOf, plural, num, type Ctx4 } from './adminKit';
import { loadSeries, dropData } from './adminData';
import { bkkDay, dayWord, invitedBy } from './adminOverview';
import { faceState } from './adminHomeLogic';
import { fmt, change, joinStacks, membersInBucket, stuckMembers, vsWords, type SeriesData, type SMember } from './adminSeries';
import { stackChart, legend, BLUE, PINK, GREY } from './adminCharts4';
import { rangeBar } from './adminRangeBar';
import { getRange, setRange, bucketLabel, dayShort, type Range } from './adminRange';

interface MRow { user_id: string; no: number | null; name: string | null; photo?: string | null; kind: string; joined_at: string; last_active_at: string | null; face?: string | null }
interface MList { counts: { real: number; total: number }; n: number; rows: MRow[] }
const isMList = (x: unknown): x is MList => { const l = x as MList | null; return !!l && !!l.counts && Array.isArray(l.rows); };
type Mode = 'range' | 'stuck' | 'all';
let mode: Mode = 'range'; let query = ''; let pickedBucket: number | null = null;
const PAGE = 15;

export async function membersView4(ctx: Ctx4, start?: string) {
  if (start === 'stuck') { mode = 'stuck'; const t = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10); setRange({ kind: 'custom', from: new Date(Date.parse(`${t}T00:00:00Z`) - 2 * 86400e3).toISOString().slice(0, 10), to: t }); }
  const sub = el('span', {}, 'Loading…');
  const hero = el('div', { class: 'k4-hero', id: 'memHero' });
  const chartBox = el('section', { class: 'k4-sec', id: 'joinChart' });
  const inviteBox = el('section', { class: 'k4-sec', id: 'inviters' });
  const search = el('input', { type: 'search', id: 'memberSearch', placeholder: 'Search a name, #number or @instagram', autocomplete: 'off', value: query, 'aria-label': 'Search members' });
  const chips = el('div', { class: 'k4-chips', role: 'tablist', id: 'memberChips' });
  const list = el('div', { class: 'k4-mlist', id: 'memberList' }, ctx.loading());
  let s: SeriesData | null = null; let rng: Range = getRange(Date.now()); let gen = 0; let sgen = 0;
  let offset = 0; let shown = PAGE; let timer = 0;
  const bar = rangeBar(() => { rng = getRange(Date.now()); pickedBucket = null; void loadSeriesAll(); });
  ctx.screen(ctx.head('Members', sub), bar, hero, chartBox, inviteBox, el('label', { class: 'k4-search' }, search), chips, list);

  const inRange = (): SMember[] => (!s ? [] : pickedBucket !== null ? membersInBucket(s, pickedBucket) : mode === 'stuck' ? stuckMembers(s) : s.members);
  const rowOf = (r: { user_id: string; no: number | null; name: string | null; photo?: string | null; joined_at: string }, face: { text: string; cls: string }, meta: string) => {
    rememberPhoto(r.user_id, r.photo);
    return el('a', { class: 'k4-m', href: `#m/${r.user_id}`, 'data-no': String(r.no ?? '') }, avatar(r.user_id, r.name, r.no, r.photo || photoOf(r.user_id)),
      el('span', { class: 'grow' }, el('b', {}, `#${r.no ?? '?'} ${r.name || 'Member'}`), el('small', {}, meta)), el('span', { class: `k4-chip ${face.cls}` }, face.text));
  };
  const faceOf = (m: SMember) => faceState(m.face === 'passed' ? 'approved' : m.fstatus);
  const drawChips = () => {
    const stuckN = s ? stuckMembers(s).length : 0;
    chips.replaceChildren(...([['range', 'Joined in these dates', s ? s.totals.cur.joined : null], ['stuck', 'Stuck', stuckN], ['all', 'Everyone', null]] as const).map(([k, l, n]) => {
      const b = el('button', { type: 'button', role: 'tab', class: mode === k && !query ? 'on' : '', 'data-f': k, 'aria-selected': String(mode === k) }, l, n != null ? el('em', {}, fmt(n)) : null);
      b.onclick = () => { mode = k; query = ''; search.value = ''; pickedBucket = null; paintChart(); drawChips(); void loadList(true); }; return b;
    }));
  };
  const paintHero = () => {
    if (!s) return; const t = s.totals.cur; const ch = change(t.joined, s.totals.prev.joined);
    const passed = s.funnel.cur.face_passed;
    hero.replaceChildren(el('b', { id: 'memHeroN' }, fmt(t.joined)), el('span', {}, t.joined === 1 ? 'new member' : 'new members',
      el('small', {}, t.joined === 0 && s.totals.prev.joined === 0 ? 'Nobody joined on these dates.' : `${fmt(passed)} passed the face check · ${ch.text} on ${vsWords(rng)}`)));
  };
  const paintChart = () => {
    if (!s) return; const d = s;
    const stacks = joinStacks(d); const rows = stacks.map((x) => (x ? [x.passed, x.wait, x.refused] : [0, 0, 0]));
    const picked = pickedBucket;
    const clear = picked !== null ? (() => { const b = el('button', { type: 'button', class: 'k4-clear', id: 'clearDay' }, `Showing ${bucketLabel(rng, picked, true)}  ×  Clear`); b.onclick = () => { pickedBucket = null; paintChart(); void loadList(true); }; return b; })() : null;
    chartBox.replaceChildren(el('h2', { class: 'k4-h' }, rng.from === rng.to ? 'Joined per hour' : 'Joined per day'),
      stackChart({ n: d.buckets, stacks: rows, colors: [BLUE, GREY, PINK], names: ['passed the face check', 'not done yet', 'refused'], range: rng, selected: picked, unitWord: 'joined', zero: 'Nobody joined on these dates',
        titleOf: (i) => bucketLabel(rng, i, true), onPick: (i) => { pickedBucket = i; mode = 'range'; paintChart(); drawChips(); void loadList(true); } }),
      legend([{ name: 'passed the face check', color: BLUE }, { name: 'not done yet', color: GREY }, { name: 'refused', color: PINK }]),
      el('p', { class: 'k4-fine' }, rng.from === rng.to ? 'Touch a bar to list who joined in that hour.' : 'Touch a bar to list who joined that day; drag along the bars to read each day.'),
      ...(clear ? [clear] : []));
  };
  const paintInviters = () => {
    if (!s) return; const d = s;
    const top = d.inviters.slice(0, 5);
    void fetchPhotos(top.map((x) => x.user_id)).then(() => { if (inviteBox.isConnected && top.length) draw(); });
    const draw = () => inviteBox.replaceChildren(el('h2', { class: 'k4-h' }, 'Who invited them'),
      ...(top.length ? top.map((x) => el('a', { class: 'k4-m', href: `#m/${x.user_id}`, 'data-inviter': String(x.no ?? '') }, avatar(x.user_id, x.name, x.no, photoOf(x.user_id)),
        el('span', { class: 'grow' }, el('b', {}, `#${x.no ?? '?'} ${x.name || 'Member'}`), el('small', {}, `${fmt(x.passed)} of ${fmt(x.n)} passed the face check`)), el('span', { class: 'k4-chip on' }, `${fmt(x.n)} invited`)))
        : [el('p', { class: 'k4-quiet' }, 'Nobody joined through a member invite on these dates.')]));
    draw();
  };
  const loadSeriesAll = async () => {
    const my = ++sgen;
    chartBox.replaceChildren(el('h2', { class: 'k4-h' }, 'Joined per day'), ctx.loading()); inviteBox.replaceChildren(); hero.replaceChildren(); list.replaceChildren(ctx.loading());
    try { s = await loadSeries(rng.from, rng.to); } catch (e) { if (my === sgen) chartBox.replaceChildren(ctx.failBox(e, () => { dropData(); void loadSeriesAll(); })); return; }
    if (my !== sgen) return;
    sub.textContent = `Updated ${ctx.ago(s.at)}`;
    paintHero(); paintChart(); paintInviters(); drawChips(); await loadList(true);
  };
  const loadList = async (reset: boolean) => {
    const my = ++gen; if (!s) return;
    try {
      if (query || mode === 'all') {
        if (reset) { offset = 0; list.replaceChildren(ctx.loading()); }
        const r = await rpc<unknown>('kr8_admin_people', { p_q: query || null, p_limit: PAGE, p_offset: offset, p_kind: 'real' });
        if (!isMList(r)) throw new Error('BAD_REPLY'); if (my !== gen) return;
        sub.textContent = `${num(r.counts.real)} real members`;
        if (reset) list.replaceChildren();
        list.querySelector('.k4-more')?.remove();
        if (!r.rows.length && offset === 0) list.append(el('div', { class: 'k4-empty' }, el('b', {}, 'No one found'), el('span', {}, 'Try another name or number.')));
        list.append(...r.rows.map((x) => { const f = faceState(x.face ?? null); return rowOf(x, f, [ctx.ago(x.joined_at)].join('')); }));
        offset += r.rows.length; void paintPhotos(list);
        if (offset < r.n) { const b = el('button', { type: 'button', class: 'k4-btn quiet k4-more', id: 'moreMembers' }, `Show more (${plural(r.n - offset, 'member')} left)`); b.onclick = () => void loadList(false); list.append(b); }
        return;
      }
      if (reset) shown = PAGE;
      const all = inRange(); const page = all.slice(0, shown);
      await Promise.race([fetchPhotos(page.map((m) => m.user_id)), new Promise((x) => setTimeout(x, 1200))]); if (my !== gen) return;
      const today = s.today; const kids: HTMLElement[] = [];
      if (mode === 'stuck') kids.push(el('p', { class: 'k4-fine top' }, 'Joined on these dates and have not passed the face check.'));
      let last = '';
      for (const m of page) {
        const d = bkkDay(m.joined_at);
        if (rng.from !== rng.to && d !== last) { last = d; const w = dayWord(d, today); kids.push(el('h3', { class: 'k4-day' }, w === 'today' ? 'Today' : w === 'yesterday' ? 'Yesterday' : `${w.replace('on ', '')} ${dayShort(d)}`)); }
        kids.push(rowOf({ ...m, photo: photoOf(m.user_id) }, faceOf(m), [invitedBy(m), ctx.ago(m.joined_at)].join(' · ')));
      }
      if (!all.length) kids.push(el('div', { class: 'k4-empty' }, el('b', {}, mode === 'stuck' ? 'No one is stuck' : 'Nobody joined'), el('span', {}, mode === 'stuck' ? 'Everyone who joined on these dates passed the face check.' : 'No new members on these dates.')));
      if (all.length > shown) { const b = el('button', { type: 'button', class: 'k4-btn quiet k4-more', id: 'moreMembers' }, `Show more (${fmt(all.length - shown)} left)`); b.onclick = () => { shown += PAGE; void loadList(false); }; kids.push(b); }
      if (s.totals.cur.joined > s.members.length && mode === 'range') kids.push(el('p', { class: 'k4-fine' }, `The list shows the newest ${fmt(s.members.length)} of ${fmt(s.totals.cur.joined)} who joined; the bars count all of them.`));
      list.replaceChildren(...kids); void paintPhotos(list);
    } catch (e) { list.replaceChildren(ctx.failBox(e, () => { dropData(); void loadList(true); })); }
  };
  search.oninput = () => { clearTimeout(timer); timer = window.setTimeout(() => { query = search.value.trim(); pickedBucket = null; drawChips(); void loadList(true); }, 300); };
  await loadSeriesAll();
}
