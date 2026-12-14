/**
 * Admin Growth, 15 Dec (m423): "Partner taps (7 days)" — how often members and visitors opened a Treasure partner link.
 * Reads kr8_admin_treasure_taps(7). Minimal, English only. Until m423 is applied the call fails and the section stays hidden.
 */
import { el, rpc } from './shared';

export interface TreasureTaps {
  days: number; total: number; people: number; members: number;
  by_partner: { partner: string; taps: number }[];
  by_product: { product: string; partner: string; taps: number }[];
}

/** top rows for the list: partners first (max 8), then the top 5 products */
export function tapsLines(t: TreasureTaps | null | undefined): { head: string; partners: [string, number][]; products: [string, number][] } | null {
  if (!t || typeof t.total !== 'number') return null;
  const head = t.total === 0 ? 'No partner taps yet' : `${t.total} tap${t.total === 1 ? '' : 's'} · ${t.people} ${t.people === 1 ? 'person' : 'people'} · ${t.members} by members`;
  return {
    head,
    partners: (t.by_partner || []).slice(0, 8).map((p) => [p.partner || '?', p.taps]),
    products: (t.by_product || []).slice(0, 5).map((p) => [`${p.product} (${p.partner || '?'})`, p.taps]),
  };
}

const row = (k: string, n: number) => el('div', { class: 'ttp-r', style: 'display:flex;justify-content:space-between;gap:12px;padding:6px 0;border-top:1px solid rgba(255,255,255,.08)' },
  el('span', { style: 'min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap' }, k), el('b', {}, String(n)));

/** the section; fills itself when the numbers arrive, removes itself if they cannot be read */
export function treasureTapsSection(load: () => Promise<TreasureTaps> = () => rpc<TreasureTaps>('kr8_admin_treasure_taps', { p_days: 7 })): HTMLElement {
  const box = el('section', { id: 'gtTaps', class: 'gt-taps', style: 'margin:18px 0 8px' }, el('h2', { class: 'gt-h' }, 'Partner taps (7 days)'));
  void load().then((t) => {
    const L = tapsLines(t);
    if (!L) { box.remove(); return; }
    box.append(el('p', { class: 'v2sub', id: 'gtTapsHead' }, L.head));
    if (L.partners.length) box.append(el('div', { id: 'gtTapsPartners' }, ...L.partners.map(([k, n]) => row(k, n))));
    if (L.products.length) box.append(el('p', { class: 'v2sub', style: 'margin-top:10px' }, 'Top products'), el('div', { id: 'gtTapsProducts' }, ...L.products.map(([k, n]) => row(k, n))));
  }).catch(() => box.remove());
  return box;
}
