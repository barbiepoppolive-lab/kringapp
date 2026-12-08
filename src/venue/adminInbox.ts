/**
 * Admin v4 INBOX (8 Dec 2026): "Does anything need me". ONE queue, one decision per card:
 * held prize claims, Reels / photos a robot is unsure about, same-phone cases, paused accounts. Chips by kind with counts.
 * Handled items fold into "Already handled" with what was done. Every write keeps the 5-second Undo of the old screens.
 */
import { el, rpc } from './shared';
import { v5Client } from './shared';
import { avatar, num, paintPhotos, type Ctx4 } from './adminKit';
import { loadPaused, loadPhone, loadQueue, loadHeldClaims, dropData } from './adminData';
import { buildInbox, KINDS, KIND_LABEL, claimTitle, type InboxItem, type InboxKind } from './adminInboxLogic';
import { pausedCard, pending as pausedPending, type PausedCtx } from './adminPaused';
import { pending as phonePending, dropPhoneFlags } from './adminPhoneFlags';
import { keepOldest, whyRed, cardTitle, openedNote, type PhoneGroup, type PhoneAccount } from './adminPhoneLogic';
import { faceState } from './adminHomeLogic';
import type { QItem } from './adminV3';
import type { Claim } from './adminV2Logic';

export interface InboxExtra {
  reviewCard: (it: QItem, onChange: () => void) => HTMLElement;
  hydrateMedia: (root: HTMLElement, items: QItem[]) => Promise<void>;
  setBadge: (n: number) => void;
}
let filter: InboxKind | 'all' = (() => { try { const v = localStorage.getItem('kr8-a4-inbox'); return (v === 'money' || v === 'paused' || v === 'phone' || v === 'review' ? v : 'all'); } catch { return 'all'; } })();
const WAIT = 5000;
const moneyPending = new Set<string>();
const reviewDone = new Set<string>();

async function signSelfies(paths: (string | null)[]): Promise<Record<string, string>> {
  const p = [...new Set(paths.filter((x): x is string => !!x))]; if (!p.length) return {};
  try {
    const { data } = await (await v5Client()).storage.from('kr8-verify').createSignedUrls(p, 600);
    return Object.fromEntries((data || []).filter((d) => d.path && d.signedUrl).map((d) => [d.path as string, d.signedUrl as string]));
  } catch { return {}; }
}

function moneyCard(c: Claim, ctx: Ctx4, redraw: () => void, reload: () => void): HTMLElement {
  const run = (label: string, done: string, fn: () => Promise<unknown>) => {
    moneyPending.add(c.id); redraw(); let undone = false;
    const t = window.setTimeout(() => { if (undone) return; void fn().then(() => { moneyPending.delete(c.id); ctx.toast(done, { ms: 3500 }); reload(); }).catch((e) => { moneyPending.delete(c.id); ctx.toast(`Did not save: ${(e as Error).message}`, { ms: 6000 }); redraw(); }); }, WAIT);
    ctx.toast(label, { ms: WAIT, undo: () => { undone = true; clearTimeout(t); moneyPending.delete(c.id); redraw(); } });
  };
  const pay = el('button', { type: 'button', class: 'k4-btn pink', 'data-act': 'pay' }, `Pay ฿${c.amount}`);
  pay.onclick = () => run(`Paying ฿${c.amount} to #${c.no ?? '?'}`, `Paid ฿${c.amount} to #${c.no ?? '?'} ✓`, () => rpc('kr8_admin_release_claim', { p_claim: c.id }));
  const refuse = el('button', { type: 'button', class: 'k4-text', 'data-act': 'refuse' }, 'Refuse');
  refuse.onclick = () => run(`Refusing #${c.no ?? '?'}'s claim`, `Refused #${c.no ?? '?'}'s claim ✓`, () => rpc('kr8_admin_refuse_claim', { p_claim: c.id, p_reason: 'One person, one account', p_return: false }));
  return el('article', { class: 'k4-case', 'data-kind': 'money', 'data-id': c.id },
    el('div', { class: 'k4-ct' }, avatar(c.user_id || c.id, c.name, c.no, null), el('a', { class: 'grow', href: c.user_id ? `#m/${c.user_id}` : undefined }, el('b', {}, claimTitle(c)), el('small', {}, `Claimed ${ctx.ago(c.created_at)}`)), el('span', { class: 'k4-tag' }, 'Prize')),
    c.hold_reason ? el('p', { class: 'k4-why' }, c.hold_reason) : null,
    el('div', { class: 'k4-acts' }, pay, refuse));
}

/** one same-phone case: who is on the phone (one line each), then the two decisions (the same two calls as the old red-flag card, behind the same 5-second Undo) */
function phoneCase(g: PhoneGroup, ctx: Ctx4, redraw: () => void, reload: () => void): HTMLElement {
  const k = keepOldest(g);
  const acc = (a: PhoneAccount) => { const f = faceState(a.face);
    return el('a', { class: `k4-pa${a.ghost ? ' off' : ''}`, href: `#m/${a.user_id}`, 'data-no': String(a.no ?? '') }, avatar(a.user_id, a.name, a.no, a.photo, 'sm'),
      el('span', { class: 'grow' }, el('b', {}, `#${a.no ?? '?'} ${a.name || 'Member'}`, k?.keep.no === a.no ? el('em', {}, 'Oldest') : null),
        el('small', {}, [`Joined ${ctx.ago(a.joined_at)}`, a.rings_week ? `${a.rings_week} Ring${a.rings_week === 1 ? '' : 's'} this week` : '', a.prizes > 0 ? (a.prizes_claimed > 0 ? 'prize claimed' : 'prize won') : a.in_places ? 'in prize places' : ''].filter(Boolean).join(' · '))),
      el('span', { class: `k4-chip ${a.ghost ? 'off' : f.cls}` }, a.ghost ? 'Hidden' : f.text)); };
  const run = (action: 'hide' | 'not_same', label: string) => {
    const keep = k?.keep ?? g.accounts[0]; const others = action === 'hide' && k ? k.others : g.accounts.filter((a) => a.user_id !== keep.user_id);
    phonePending.add(g.key); redraw(); let undone = false;
    const t = window.setTimeout(() => { if (undone) return; void rpc('kr8_admin_dup_resolve', { p_keep: keep.user_id, p_others: others.map((a) => a.user_id), p_action: action })
      .then(() => { phonePending.delete(g.key); ctx.toast('Saved ✓', { ms: 3000 }); reload(); }).catch((e) => { phonePending.delete(g.key); ctx.toast(`Did not save: ${(e as Error).message}`, { ms: 6000 }); redraw(); }); }, WAIT);
    ctx.toast(label, { ms: WAIT, undo: () => { undone = true; clearTimeout(t); phonePending.delete(g.key); redraw(); } });
  };
  const hide = el('button', { type: 'button', class: 'k4-btn pink', 'data-act': 'hide', disabled: !k }, 'Same person: keep oldest, hide the rest');
  hide.onclick = () => run('hide', `Hiding ${k ? k.others.length : 0} account${k && k.others.length === 1 ? '' : 's'} · kept #${k?.keep.no ?? '?'}`);
  const diff = el('button', { type: 'button', class: 'k4-text', 'data-act': 'not_same' }, 'Different people (family or shared phone)');
  diff.onclick = () => run('not_same', 'Marked as different people');
  const shown = g.accounts.slice(0, 3); const more = g.accounts.slice(3);
  return el('article', { class: 'k4-case', 'data-kind': 'phone', 'data-key': g.key },
    el('div', { class: 'k4-ct' }, el('span', { class: 'grow' }, el('b', {}, cardTitle(g))), el('span', { class: 'k4-tag' }, 'Same phone')),
    el('p', { class: 'k4-why' }, [whyRed(g), openedNote(g)].filter(Boolean).join(' · ')),
    el('div', { class: 'k4-pas' }, ...shown.map(acc), ...(more.length ? [el('details', { class: 'k4-more-acc' }, el('summary', {}, `${more.length} more account${more.length === 1 ? '' : 's'}`), ...more.map(acc))] : [])),
    el('div', { class: 'k4-acts' }, hide, diff));
}

export async function inboxView4(ctx: Ctx4, sub0: string | undefined, x: InboxExtra) {
  if (sub0 === 'money' || sub0 === 'paused' || sub0 === 'phone' || sub0 === 'review') filter = sub0;
  const sub = el('span', {}, 'Loading…');
  const chips = el('div', { class: 'k4-chips', role: 'tablist', id: 'inboxChips' });
  const list = el('div', { class: 'k4-list', id: 'inboxList' }, ctx.loading());
  const done = el('div', { id: 'inboxDone' });
  const faceLink = el('a', { class: 'k4-mrow', id: 'inboxFaces', href: '#review' }, el('span', { class: 'grow' }, el('b', {}, 'Face checks, look-alikes, Help chats'), el('small', {}, 'Both photos side by side, and every Reel or photo to hide or keep')), ctx.chevron());
  ctx.screen(ctx.head('Inbox', sub), chips, list, done, faceLink);
  let limit = 6; let data: Awaited<ReturnType<typeof loadAll>> | null = null; let selfies: Record<string, string> = {};
  const loadAll = async (force: boolean) => { const [p, f, q, c] = await Promise.all([loadPaused(force), loadPhone(force), loadQueue(force), loadHeldClaims(force).catch(() => [] as Claim[])]); return { p, f, q, c }; };
  const pausedCtx: PausedCtx = { screen: () => list, head: () => list, loading: ctx.loading, failBox: ctx.failBox, toast: ctx.toast, ago: ctx.ago };
  const draw = () => {
    if (!data) return;
    const skip = new Set<string>([...pausedPending].map((u) => `p:${u}`).concat([...phonePending].map((k) => `f:${k}`), [...moneyPending].map((i) => `m:${i}`), [...reviewDone].map((i) => `r:${i}`)));
    const { open, handled } = buildInbox(data.p, data.f, data.q as never, data.c, skip);
    const count = (k: InboxKind | 'all') => (k === 'all' ? open.length : open.filter((i) => i.kind === k).length);
    if (filter !== 'all' && !count(filter)) filter = 'all';
    x.setBadge(open.length);
    sub.textContent = open.length ? `${open.length} waiting for you` : 'Nothing needs you';
    chips.replaceChildren(...(['all', ...KINDS] as const).filter((k) => k === 'all' || count(k) > 0).map((k) => {
      const n = count(k);
      const b = el('button', { type: 'button', role: 'tab', class: `${filter === k ? 'on' : ''}${n ? '' : ' zero'}`, 'data-f': k, 'aria-selected': String(filter === k) }, k === 'all' ? 'All' : KIND_LABEL[k], el('em', {}, String(n)));
      b.onclick = () => { filter = k; limit = 6; try { localStorage.setItem('kr8-a4-inbox', k); } catch { /* private mode */ } draw(); }; return b;
    }));
    const shownAll = open.filter((i) => filter === 'all' || i.kind === filter); const shown = shownAll.slice(0, limit);
    const reload = () => { dropData(); dropPhoneFlags(); void load(true); };
    const card = (i: InboxItem): HTMLElement => {
      if (i.kind === 'paused') return pausedCard(i.account, selfies, pausedCtx, draw, reload);
      if (i.kind === 'phone') return phoneCase(i.group, ctx, draw, reload);
      if (i.kind === 'money') return moneyCard(i.claim, ctx, draw, reload);
      const q = data!.q.items.find((z) => z.id === i.item.id)!;
      return x.reviewCard(q, () => { reviewDone.add(q.id); draw(); });
    };
    const moreBtn = shownAll.length > limit ? el('button', { type: 'button', class: 'k4-btn quiet', id: 'moreCases' }, `Show ${shownAll.length - limit} more`) : null;
    if (moreBtn) moreBtn.onclick = () => { limit += 6; draw(); };
    list.replaceChildren(...(shown.length ? [...shown.map(card), ...(moreBtn ? [moreBtn] : [])] : [el('div', { class: 'k4-empty', id: 'inboxZero' }, el('b', {}, 'Nothing needs you'), el('span', {}, 'Robots handled everything else.'))]));
    void x.hydrateMedia(list, data.q.items); void paintPhotos(list);
    const hs = filter === 'all' || filter === 'paused' || filter === 'phone' ? handled.filter((h) => filter === 'all' || (filter === 'paused' ? h.key.startsWith('p:') : h.key.startsWith('f:'))) : [];
    done.replaceChildren(...(hs.length ? [el('details', { class: 'k4-fold', id: 'inboxHandled' }, el('summary', {}, `Already handled`, el('em', {}, String(hs.length)), ctx.chevron()),
      ...hs.slice(0, 40).map((h) => el('a', { class: 'k4-hrow', href: h.user_id ? `#m/${h.user_id}` : undefined }, avatar(h.user_id || h.key, h.name, h.no), el('span', { class: 'grow' }, el('b', {}, h.name ? `#${h.no ?? '?'} ${h.name}` : h.no != null ? `#${h.no} and others` : 'Several accounts'), el('small', {}, `${h.text}${h.at ? ` · ${ctx.ago(h.at)}` : ''} ✓`)))))] : []));
  };
  const load = async (force: boolean) => {
    try {
      data = await loadAll(force);
      selfies = await signSelfies(data.p.accounts.filter((a) => !a.ghost && !a.warned_at).map((a) => a.selfie_path));
      draw();
    } catch (e) { list.replaceChildren(ctx.failBox(e, () => void load(true))); }
  };
  await load(false);
  void num;
}
