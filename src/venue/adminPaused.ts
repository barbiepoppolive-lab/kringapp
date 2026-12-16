/**
 * Admin "Paused" tab (8 Dec 2026, founder: "all their profiles in a single tab where I can one tap remove them from Kring, or give them a warning to use this account on another phone").
 * One read RPC (kr8_admin_paused_accounts, m331). Three one-tap actions behind a 5-second undo (the call is only sent when the 5 seconds pass): Remove from Kring, Warn, Restore.
 * Every action is logged server-side in kr8_admin_actions_log. English only (the warning text shows its Thai with the English beside it).
 */
import { el, rpc, v5Client } from './shared';
import { isPausedList, kindLabel, phoneText, reasonText, sortPaused, actionsFor, actionToast, actionRpc, isHandled, doneToast, WARN_TH, WARN_EN, type PausedAccount, type PausedAction, type PausedList } from './adminPausedLogic';

export interface PausedCtx {
  screen: (...kids: (Node | null)[]) => HTMLElement; head: (title: string, sub?: string) => HTMLElement;
  loading: () => HTMLElement; failBox: (e: unknown, retry: () => void) => HTMLElement;
  toast: (text: string, opts?: { undo?: () => void | Promise<void>; ms?: number }) => void;
  ago: (iso: string | null | undefined) => string;
}
const WAIT = 5000;
export const pending = new Set<string>();

async function signSelfies(paths: (string | null)[]): Promise<Record<string, string>> {
  const p = [...new Set(paths.filter((x): x is string => !!x))]; if (!p.length) return {};
  try {
    const { data } = await (await v5Client()).storage.from('kr8-verify').createSignedUrls(p, 600);
    return Object.fromEntries((data || []).filter((d) => d.path && d.signedUrl).map((d) => [d.path as string, d.signedUrl as string]));
  } catch { return {}; }
}

const why = (a: PausedAccount): HTMLElement | null => {   // the reason line, unless it only repeats the phone line above it
  const r = a.reasons.filter((x) => x.trim().toLowerCase() !== phoneText(a).toLowerCase());
  return r.length ? el('p', { class: 'pz-why' }, reasonText({ reasons: r })) : null;
};

export function pausedCard(a: PausedAccount, selfies: Record<string, string>, ctx: PausedCtx, redraw: () => void, reload: () => void): HTMLElement {
  const photo = a.photo ? el('img', { class: 'pz-ph', src: a.photo, alt: '' }) : el('span', { class: 'pz-ph none' }, (a.name || '?').slice(0, 1).toUpperCase());
  const none = (): HTMLElement => {   // neutral dark circle with a small person icon (never a word)
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('aria-hidden', 'true'); svg.innerHTML = '<circle cx="12" cy="9" r="3.6"/><path d="M5 20c.8-3.6 3.6-5.4 7-5.4s6.2 1.8 7 5.4"/>';
    return el('span', { class: 'pz-ph self none', role: 'img', 'aria-label': 'No selfie yet' }, svg);
  };
  const selfie = a.selfie_path && selfies[a.selfie_path] ? el('img', { class: 'pz-ph self', src: selfies[a.selfie_path], alt: 'Selfie' }) : none();
  const run = (act: PausedAction) => {
    const key = `${a.user_id}:${act}`; pending.add(a.user_id); redraw();
    let undone = false;
    const timer = window.setTimeout(() => {
      if (undone) return;
      void rpc(actionRpc(act), { p_user: a.user_id }).then(() => { pending.delete(a.user_id); ctx.toast(doneToast(act, a.no), { ms: 3500 }); reload(); })
        .catch((e) => { pending.delete(a.user_id); ctx.toast(`Did not save: ${(e as Error).message}`, { ms: 6000 }); redraw(); });
    }, WAIT);
    void key;
    ctx.toast(actionToast(act, a.no), { ms: WAIT, undo: () => { undone = true; clearTimeout(timer); pending.delete(a.user_id); redraw(); } });
  };
  const btn = (act: PausedAction) => {
    const b = el('button', { type: 'button', class: act === 'warn' ? 'a3-btn hide pz-primary' : act === 'remove' ? 'pz-text pz-remove' : 'pz-text pz-restore', 'data-act': act },
      act === 'remove' ? 'Remove from Kring' : act === 'warn' ? 'Warn: use this account on another phone' : 'Restore');
    b.onclick = () => run(act); return b;
  };
  const msg = el('details', { class: 'pz-msg' }, el('summary', {}, 'The warning we send'),
    el('p', { class: 'pz-th', lang: 'th' }, WARN_TH), el('p', { class: 'pz-en' }, WARN_EN));
  return el('article', { class: `pz-card${a.ghost ? ' off' : ''}`, 'data-no': String(a.no ?? ''), id: `pz-${a.user_id}` },
    el('div', { class: 'pz-top' }, photo, selfie,
      el('div', { class: 'pz-id' }, el('a', { href: `#m/${a.user_id}` }, el('b', {}, `#${a.no ?? '?'} ${a.name || 'Member'}`)),
        el('small', {}, `Joined ${ctx.ago(a.joined_at)}`),
        a.ghost ? el('em', { class: 'pz-warned done' }, 'Removed from Kring ✓') : a.warned_at ? el('em', { class: 'pz-warned done' }, `Warning sent ${ctx.ago(a.warned_at)} ✓`) : null)),
    el('div', { class: 'pz-tags' }, ...a.kinds.map((k) => el('span', { class: `pz-tag ${k}` }, kindLabel(k)))),
    el('p', { class: 'pz-phone' }, phoneText(a)),
    el('div', { class: 'pz-nums' }, el('span', {}, el('b', {}, String(a.rings_week)), ' Rings this week'), el('span', {}, el('b', {}, String(a.rings_total)), ' Rings total'),
      el('span', {}, el('b', {}, String(a.prizes)), ` prize${a.prizes === 1 ? '' : 's'}`)),
    why(a),
    el('div', { class: 'pz-acts' }, ...actionsFor(a).map(btn)),
    a.ghost || a.warned_at || !actionsFor(a).includes('warn') ? null : msg);
}

export async function pausedView(ctx: PausedCtx) {
  const host = el('div', { class: 'pz-host' }, ctx.loading());
  ctx.screen(ctx.head('Paused', 'Accounts held back from prizes'), host);
  let list: PausedList | null = null; let selfies: Record<string, string> = {};
  const draw = () => {
    if (!list) return;
    const shown = sortPaused(list.accounts).filter((a) => !pending.has(a.user_id));
    const todo = shown.filter((a) => !isHandled(a)); const done = shown.filter(isHandled);
    const card = (a: PausedAccount) => pausedCard(a, selfies, ctx, draw, () => void load(true));
    const doneBox = done.length ? el('details', { class: 'pz-done', id: 'pzDone' }, el('summary', {}, `Already handled · ${done.length}`), ...done.map(card)) : null;
    host.replaceChildren(el('p', { class: 'a3-sub pz-count', id: 'pzCount' }, todo.length ? `${todo.length} waiting for you` : 'Nothing waiting for you'),
      ...(todo.length ? todo.map(card) : [el('div', { class: 'a3-empty' }, el('b', {}, 'All done'), el('span', {}, 'Every paused account has been handled.'))]),
      ...(doneBox ? [doneBox] : []));
  };
  const load = async (quiet = false) => {
    try {
      if (!quiet) host.replaceChildren(ctx.loading());
      const r = await rpc<unknown>('kr8_admin_paused_accounts'); if (!isPausedList(r)) throw new Error('BAD_REPLY');
      list = r; selfies = await signSelfies(r.accounts.map((a) => a.selfie_path)); draw();
    } catch (e) { host.replaceChildren(ctx.failBox(e, () => void load())); }
  };
  await load();
}
