/** The one date control at the top of Home, Visitors and Members (8 Dec 2026): quick chips, "Pick dates", and the active range said in words. The choice is shared by the three tabs (adminRange.ts). */
import { el } from './shared';
import { CHIPS, MAX_DAYS, bkkToday, addDays, checkCustom, getRange, setRange, rangeFor, rangeWords, prevWords, type Range } from './adminRange';

let pickOpen = false;

/** `onChange` runs after the range changed; the bar repaints itself. */
export function rangeBar(onChange: (r: Range) => void): HTMLElement {
  const host = el('section', { class: 'k4-range', id: 'rangeBar' });
  const paint = () => {
    const now = Date.now(); const r = getRange(now); const t = bkkToday(now);
    const chips = el('div', { class: 'k4-rchips', role: 'tablist', 'aria-label': 'Dates' },
      ...CHIPS.map(([k, label]) => {
        const b = el('button', { type: 'button', role: 'tab', class: r.kind === k ? 'on' : '', 'data-range': k, 'aria-selected': String(r.kind === k) }, label);
        b.onclick = () => { pickOpen = false; setRange(rangeFor(k, Date.now())); paint(); onChange(getRange(Date.now())); };
        return b;
      }),
      (() => {
        const b = el('button', { type: 'button', role: 'tab', class: r.kind === 'custom' || pickOpen ? 'on' : '', 'data-range': 'custom', 'aria-expanded': String(pickOpen), 'aria-selected': String(r.kind === 'custom') }, 'Pick dates');
        b.onclick = () => { pickOpen = !pickOpen; paint(); };
        return b;
      })());
    const words = el('p', { class: 'k4-rwords', id: 'rangeWords' }, el('b', {}, rangeWords(r, now)), ` · compared with ${prevWords(r)}`);
    const kids: (HTMLElement | null)[] = [chips, words];
    if (pickOpen) {
      const from = el('input', { type: 'date', id: 'rangeFrom', value: r.from, max: t, min: addDays(t, -400), 'aria-label': 'From date' });
      const to = el('input', { type: 'date', id: 'rangeTo', value: r.kind === 'week' ? t : r.to, max: t, 'aria-label': 'To date' });
      const note = el('p', { class: 'k4-rnote', id: 'rangeNote' }, `Up to ${MAX_DAYS} days at a time. Times are Bangkok time.`);
      const go = el('button', { type: 'button', class: 'k4-btn pink', id: 'rangeGo' }, 'Show these dates');
      go.onclick = () => {
        const c = checkCustom(from.value, to.value, Date.now());
        if (!c) { note.textContent = 'Pick both dates first.'; return; }
        setRange(c.range); pickOpen = false; paint(); onChange(c.range);
        if (c.note) { const n = host.querySelector('#rangeWords'); n?.after(el('p', { class: 'k4-rnote', id: 'rangeNote' }, c.note)); }
      };
      kids.push(el('div', { class: 'k4-rpick' }, el('label', {}, el('span', {}, 'From'), from), el('label', {}, el('span', {}, 'To'), to), go, note));
    }
    host.replaceChildren(...(kids.filter(Boolean) as HTMLElement[]));
  };
  paint();
  return host;
}
