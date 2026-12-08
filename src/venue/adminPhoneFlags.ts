/**
 * "One phone, many accounts" RED FLAG (8 Dec 2026, founder: "Put one phone using many accounts as red flag. It should pop up for my perusal in admin tab").
 * One read-only RPC (kr8_admin_phone_flags, m330). RED cards sit at the top of Home and at the top of Review; AMBER (2 plain accounts) are listed collapsed under them.
 * Actions reuse kr8_admin_dup_resolve ('hide' / 'not_same') behind a 5-second undo. English only.
 */
import { el, rpc } from './shared';
import { faceState } from './adminHomeLogic';
import { splitGroups, isPhoneFlags, keepOldest, cardTitle, whyRed, amberText, pillText, type PhoneFlags, type PhoneGroup, type PhoneAccount } from './adminPhoneLogic';

export interface FlagsCtx {
  toast: (text: string, opts?: { undo?: () => void | Promise<void>; ms?: number }) => void;
  ago: (iso: string | null | undefined) => string;
  chevron: () => SVGSVGElement;
}
let cache: { at: number; f: PhoneFlags } | null = null;
export const dropPhoneFlags = () => { cache = null; };
export async function loadPhoneFlags(force = false): Promise<PhoneFlags> {
  if (!force && cache && Date.now() - cache.at < 20_000) return cache.f;
  const r = await rpc<unknown>('kr8_admin_phone_flags');
  if (!isPhoneFlags(r)) throw new Error('BAD_REPLY');
  cache = { at: Date.now(), f: r }; return r;
}

const WAIT = 5000;
const pending = new Set<string>();   // group keys waiting in the undo window

function tile(a: PhoneAccount, ctx: FlagsCtx, keepNo?: number | null): HTMLElement {
  const f = faceState(a.face);
  const photo = a.photo ? el('img', { class: 'pf-ph', src: a.photo, alt: '' }) : el('span', { class: 'pf-ph none' }, (a.name || '?').slice(0, 1).toUpperCase());
  return el('a', { class: `pf-acc${a.ghost ? ' off' : ''}`, href: `#m/${a.user_id}`, 'data-no': String(a.no ?? '') }, photo,
    el('b', {}, `#${a.no ?? '?'} ${a.name || 'Member'}`),
    el('small', {}, `Joined ${ctx.ago(a.joined_at)}`),
    el('span', { class: `a3-chip ${f.cls === 'on' ? 'on' : f.cls === 'off' ? 'off' : ''}` }, a.ghost ? 'Hidden' : f.text),
    el('small', { class: 'pf-r' }, `${a.rings_week} Rings this week`),
    a.prizes > 0 ? el('span', { class: 'pf-prize' }, a.prizes_claimed > 0 ? 'Prize claimed' : 'Prize won') : a.in_places ? el('span', { class: 'pf-prize' }, 'In prize places') : null,
    keepNo === a.no ? el('em', { class: 'pf-keep' }, 'Oldest') : null);
}

function card(g: PhoneGroup, ctx: FlagsCtx, redraw: () => void): HTMLElement {
  const k = keepOldest(g);
  const hideBtn = el('button', { type: 'button', class: 'a3-btn hide', 'data-act': 'hide', disabled: !k }, 'Same person: keep oldest, hide the rest');
  const diffBtn = el('button', { type: 'button', class: 'a3-btn keep', 'data-act': 'not_same' }, 'Different people (family/shared phone)');
  const run = (action: 'hide' | 'not_same', label: string) => {
    const keep = (k?.keep ?? g.accounts[0]); const others = action === 'hide' && k ? k.others : g.accounts.filter((a) => a.user_id !== keep.user_id);
    pending.add(g.key); redraw();
    let undone = false;
    const timer = window.setTimeout(() => {
      if (undone) return;
      void rpc('kr8_admin_dup_resolve', { p_keep: keep.user_id, p_others: others.map((a) => a.user_id), p_action: action })
        .then(() => { pending.delete(g.key); dropPhoneFlags(); redraw(); })
        .catch((e) => { pending.delete(g.key); ctx.toast(`Did not save: ${(e as Error).message}`, { ms: 6000 }); redraw(); });
    }, WAIT);
    window.addEventListener('pagehide', () => { /* the write is already queued; a fast close just leaves it as it was */ }, { once: true });
    ctx.toast(label, { ms: WAIT, undo: () => { undone = true; clearTimeout(timer); pending.delete(g.key); redraw(); } });
  };
  hideBtn.onclick = () => run('hide', `Hiding ${k ? k.others.length : 0} account${k && k.others.length === 1 ? '' : 's'} · kept #${k?.keep.no ?? '?'}`);
  diffBtn.onclick = () => run('not_same', 'Marked as different people');
  return el('article', { class: `pf-card ${g.severity}`, 'data-key': g.key },
    el('div', { class: 'pf-head' }, el('b', {}, cardTitle(g)), el('em', { class: 'pf-tag' }, g.severity === 'red' ? 'Red flag' : 'Check')),
    g.severity === 'red' ? el('p', { class: 'pf-why' }, whyRed(g)) : null,
    el('div', { class: 'pf-row' }, ...g.accounts.map((a) => tile(a, ctx, k?.keep.no))),
    el('div', { class: 'pf-acts' }, hideBtn, diffBtn));
}

/** fills `host` with the flags; mode 'home' = red + collapsed amber, 'review' = red only. onCount gets the number of open RED phones (for the header pill). */
export function mountPhoneFlags(host: HTMLElement, ctx: FlagsCtx, mode: 'home' | 'review', onCount?: (red: number) => void): () => Promise<void> {
  let flags: PhoneFlags | null = null;
  const draw = () => {
    if (!flags) return;
    const s = splitGroups(flags.groups, pending);
    onCount?.(s.red.length);
    const kids: HTMLElement[] = [];
    if (s.red.length) kids.push(el('section', { class: 'pf-block', id: 'pf-red' },
      el('h2', {}, `Red flags · ${pillText(s.red.length)}`),
      el('p', { class: 'a3-sub' }, 'The same phone was used to sign in to more than one account. Look at the faces, then decide.'),
      ...s.red.map((g) => card(g, ctx, draw))));
    if (mode === 'home' && s.amber.length) {
      const d = el('details', { class: 'pf-amber', id: 'pf-amber' }, el('summary', {}, `${amberText(s.amber.length, 2)} `, ctx.chevron()), ...s.amber.map((g) => card(g, ctx, draw)));
      kids.push(d);
    }
    host.replaceChildren(...kids);
  };
  const refresh = async () => { try { flags = await loadPhoneFlags(true); draw(); } catch { /* the flag block is optional; the screen still works without it */ } };
  void (async () => { try { flags = await loadPhoneFlags(); draw(); } catch { /* ignore */ } })();
  return refresh;
}
