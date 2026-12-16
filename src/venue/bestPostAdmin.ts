/**
 * Admin Home (13 Dec, daily rules v2 / m400): "Best post today" — the Kaew & Mango pick. Today's candidates (Ask BKK answers and
 * questions, Soi thread posts, This or That reasons) with their member votes; one tap picks, one tap removes the pick. Score = 50%
 * member votes + 50% this pick; the winner's author gets +10 Rings at the 20:00 Bangkok close (key daily2_close_hour). English only (Thai posts show as written,
 * with a note that they are member text).
 */
import { el, rpc } from './shared';
import type { Ctx4 } from './adminKit';
import { errText } from './adminV3Logic';

export interface BpRow { kind: 'answer' | 'question' | 'soi' | 'reason'; id: string; body: string | null; votes: number; picked: boolean; score: number; at: string;
  member: { id: string; name: string | null; no: number | null } }
export interface BpAdmin { day: string; on: boolean; open: boolean; closes_at: string; rings: number; pick: { kind: string; ref_id: string } | null;
  leader: { kind: string; ref_id: string; votes: number; picked: boolean } | null; rows: BpRow[] }

export const BP_KIND: Record<BpRow['kind'], string> = { answer: 'Ask BKK answer', question: 'Ask BKK question', soi: 'Soi thread post', reason: 'This or That reason' };
/** the line under the heading: who wins right now and why, in plain words */
/** the close in words: "8 pm" (closes_at is 20:00 Bangkok since m401; "midnight" when daily2_close_hour = 24) */
export function bpClose(d: Pick<BpAdmin, 'closes_at'>): string {
  const t = Date.parse(d.closes_at || ''); if (!t) return '8 pm';
  const h = new Date(t + 1000 + 7 * 3600e3).getUTCHours();
  return h === 0 ? 'midnight' : h === 12 ? 'noon' : h < 12 ? `${h} am` : `${h - 12} pm`;
}
export function bpStatus(d: BpAdmin): string {
  if (!d.rows.length) return 'No posts today yet.';
  const lead = d.leader ? d.rows.find((r) => r.kind === d.leader!.kind && r.id === d.leader!.ref_id) : null;
  const who = lead ? `${lead.member.name || 'Member'} (${BP_KIND[lead.kind]}, ${lead.votes} vote${lead.votes === 1 ? '' : 's'})` : 'nobody yet (no votes and no pick)';
  return `${d.pick ? 'Your pick is set.' : 'No pick yet.'} Winning right now: ${who}. Gets +${d.rings} Rings at ${bpClose(d)}.`;
}

export function bestPostSection(ctx: Pick<Ctx4, 'toast' | 'loading' | 'failBox'>): HTMLElement {
  const box = el('section', { class: 'k4-sec k4-bp', id: 'bestPost' });
  const paint = (d: BpAdmin) => {
    const head = el('h2', { class: 'k4-h' }, 'Best post today', el('span', { class: 'k4-hs' }, d.on ? 'Kaew & Mango pick' : 'Kaew & Mango pick · daily rules not switched on yet'));
    const status = el('p', { class: 'k4-fine top', id: 'bpStatus' }, `${bpStatus(d)} Half the score is member votes, half is your pick. Pick before ${bpClose(d)} Bangkok.`);
    const list = el('div', { class: 'k4-bpl' }, ...d.rows.slice(0, 20).map((r) => {
      const btn = el('button', { type: 'button', class: `k4-btn${r.picked ? ' on' : ''}`, id: `bpPick-${r.id}`, disabled: d.open ? undefined : 'true' }, r.picked ? 'Picked ✓' : 'Pick');
      btn.onclick = async () => {
        btn.setAttribute('disabled', 'true');
        try {
          if (r.picked) await rpc('kr8_best_post_unpick'); else await rpc('kr8_best_post_pick', { p_kind: r.kind, p_id: r.id });
          ctx.toast(r.picked ? 'Pick removed' : `Picked: ${r.member.name || 'member'}'s ${BP_KIND[r.kind]}`);
          await load();
        } catch (e) { ctx.toast(`Could not save: ${errText(e)}`); btn.removeAttribute('disabled'); }
      };
      return el('div', { class: `k4-bpr${r.picked ? ' on' : ''}`, 'data-kind': r.kind },
        el('div', { class: 'k4-bpm' }, el('b', {}, `${r.member.name || 'Member'}${r.member.no ? ` #${r.member.no}` : ''}`),
          el('small', {}, `${BP_KIND[r.kind]} · ${r.votes} vote${r.votes === 1 ? '' : 's'}`), el('q', {}, r.body || '')),
        btn);
    }));
    box.replaceChildren(head, status, d.rows.length ? list : el('p', { class: 'k4-fine' }, 'Posts from today show here as members write them.'),
      el('p', { class: 'k4-fine' }, 'Member posts are shown as written (often Thai).'));
  };
  const load = async () => {
    try { paint(await rpc<BpAdmin>('kr8_best_post_admin', { p_day: null })); }
    catch (e) { const m = errText(e); if (/kr8_best_post_admin|does not exist|PGRST202/i.test(m)) { box.remove(); return; } box.replaceChildren(el('h2', { class: 'k4-h' }, 'Best post today'), ctx.failBox(e, () => void load())); }
  };
  box.append(el('h2', { class: 'k4-h' }, 'Best post today'), ctx.loading());
  void load();
  return box;
}
