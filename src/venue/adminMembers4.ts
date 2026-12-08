/** Admin v4 MEMBERS (8 Dec 2026): who joined + lookup. New this week as compact rows (face, #no name, who invited them, face-check state), a search box, tap = the member page. */
import { el, rpc } from './shared';
import { avatar, rememberPhoto, plural, num, type Ctx4 } from './adminKit';
import { loadOverview, dropData } from './adminData';
import { bkkDay, dayWord, invitedBy, isStuck, type RecentMember } from './adminOverview';
import { faceState } from './adminHomeLogic';

interface MRow { user_id: string; no: number | null; name: string | null; photo?: string | null; kind: string; joined_at: string; last_active_at: string | null; face?: string | null }
interface MList { counts: { real: number; total: number }; n: number; rows: MRow[] }
const isMList = (x: unknown): x is MList => { const l = x as MList | null; return !!l && !!l.counts && Array.isArray(l.rows); };
type Mode = 'week' | 'stuck' | 'all';
let mode: Mode = 'week'; let query = '';
const PAGE = 15;

export async function membersView4(ctx: Ctx4, start?: string) {
  if (start === 'stuck') mode = 'stuck';
  const sub = el('span', {}, 'Loading…');
  const search = el('input', { type: 'search', id: 'memberSearch', placeholder: 'Search a name, #number or @instagram', autocomplete: 'off', value: query, 'aria-label': 'Search members' });
  const chips = el('div', { class: 'k4-chips', role: 'tablist', id: 'memberChips' });
  const list = el('div', { class: 'k4-mlist', id: 'memberList' }, ctx.loading());
  ctx.screen(ctx.head('Members', sub), el('label', { class: 'k4-search' }, search), chips, list);
  let ov: { today: string; rows: Map<string, RecentMember>; all: RecentMember[] } | null = null;
  let offset = 0; let timer = 0; let gen = 0;
  const counts = { week: 0, stuck: 0 };
  const row = (r: { user_id: string; no: number | null; name: string | null; photo?: string | null; face?: string | null; joined_at: string }, today: string) => {
    const o = ov?.rows.get(r.user_id); const f = faceState(r.face ?? o?.face ?? null);
    rememberPhoto(r.user_id, r.photo);
    const meta = [o ? invitedBy(o) : null, ctx.ago(r.joined_at)].filter(Boolean).join(' · ');
    return el('a', { class: 'k4-m', href: `#m/${r.user_id}`, 'data-no': String(r.no ?? '') }, avatar(r.user_id, r.name, r.no, r.photo),
      el('span', { class: 'grow' }, el('b', {}, `#${r.no ?? '?'} ${r.name || 'Member'}`), el('small', {}, meta)),
      el('span', { class: `k4-chip ${f.cls}` }, f.text));
    void today;
  };
  const group = (rows: HTMLElement[], rs: MRow[], today: string) => {
    let last = '';
    rs.forEach((r, i) => { const d = bkkDay(r.joined_at); if (d !== last) { last = d; const w = dayWord(d, today); rows.push(el('h3', { class: 'k4-day' }, w === 'today' ? 'Today' : w === 'yesterday' ? 'Yesterday' : w.replace('on ', ''))); } rows.push(row(rs[i], today)); });
  };
  const drawChips = () => chips.replaceChildren(...([['week', 'New this week', counts.week], ['stuck', 'Stuck', counts.stuck], ['all', 'Everyone', null]] as const).map(([k, l, n]) => {
    const b = el('button', { type: 'button', role: 'tab', class: mode === k && !query ? 'on' : '', 'data-f': k, 'aria-selected': String(mode === k) }, l, n != null ? el('em', {}, String(n)) : null);
    b.onclick = () => { mode = k; query = ''; search.value = ''; drawChips(); void load(true); }; return b;
  }));
  const load = async (reset: boolean) => {
    const my = ++gen;
    if (reset) { offset = 0; list.replaceChildren(ctx.loading()); }
    try {
      if (!ov) { const o = await loadOverview(); ov = { today: o.today, rows: new Map(o.recent_members.map((m) => [m.user_id, m])), all: o.recent_members }; sub.textContent = `Updated ${ctx.ago(o.at)}`; }
      const weekFrom = bkkDay(Date.parse(`${ov.today}T12:00:00Z`) - 6 * 86400e3);
      counts.week = ov.all.length; counts.stuck = ov.all.filter((m) => isStuck(m) && bkkDay(m.joined_at) >= bkkDay(Date.parse(`${ov!.today}T12:00:00Z`) - 2 * 86400e3)).length; drawChips();
      if (mode === 'stuck' && !query) {
        const rs = ov.all.filter((m) => isStuck(m) && bkkDay(m.joined_at) >= bkkDay(Date.parse(`${ov!.today}T12:00:00Z`) - 2 * 86400e3));
        list.replaceChildren(el('p', { class: 'k4-fine top' }, 'Joined in the last 3 days and have not passed the face check.'), ...(rs.length ? rs.map((m) => row({ ...m, face: m.face }, ov!.today)) : [el('div', { class: 'k4-empty' }, el('b', {}, 'No one is stuck'), el('span', {}, 'Everyone who joined has passed.'))]));
        return;
      }
      const r = await rpc<unknown>('kr8_admin_people', { p_q: query || null, p_limit: PAGE, p_offset: offset, p_kind: 'real' });
      if (!isMList(r)) throw new Error('BAD_REPLY'); if (my !== gen) return;
      sub.textContent = `${num(r.counts.real)} real members`;
      const rs = mode === 'week' && !query ? r.rows.filter((x) => bkkDay(x.joined_at) >= weekFrom) : r.rows;
      const more = offset + r.rows.length < r.n && (mode !== 'week' || query || rs.length === r.rows.length);
      if (reset) list.replaceChildren();
      list.querySelector('.k4-more')?.remove();
      if (!rs.length && offset === 0) list.append(el('div', { class: 'k4-empty' }, el('b', {}, 'No one found'), el('span', {}, 'Try another name or number.')));
      const kids: HTMLElement[] = []; if (mode === 'week' && !query) group(kids, rs, ov.today); else rs.forEach((x) => kids.push(row(x, ov!.today)));
      list.append(...kids); offset += r.rows.length;
      if (more) { const b = el('button', { type: 'button', class: 'k4-btn quiet k4-more', id: 'moreMembers' }, mode === 'week' && !query ? 'Show more' : `Show more (${plural(r.n - offset, 'member')} left)`); b.onclick = () => void load(false); list.append(b); }
    } catch (e) { list.replaceChildren(ctx.failBox(e, () => { dropData(); void load(true); })); }
  };
  search.oninput = () => { clearTimeout(timer); timer = window.setTimeout(() => { query = search.value.trim(); drawChips(); void load(true); }, 300); };
  drawChips(); await load(true);
}
