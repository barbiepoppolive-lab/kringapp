/**
 * Admin v4 HOME (8 Dec 2026): "How is Kring doing today". One phone screen:
 *   Worth knowing (2-4 plain lines, one tap each) -> Funnel today vs yesterday -> four tappable tiles with a 7-day line.
 * Data: kr8_admin_overview (m333) + kr8_admin_home(7). Every number is said once. English only.
 */
import { el, rpc } from './shared';
import { openSheet, closeSheet } from './adminSheet';
import { avatar, spark, num, plural, type Ctx4, type Kid } from './adminKit';
import { loadHome7, loadHome1, loadOverview, loadPaused, loadPhone, loadQueue, loadHeldClaims, dropData } from './adminData';
import { funnelSteps, worthKnowing, type Alert, type Overview, type DraftSpec } from './adminOverview';
import { ringBars, reasonLabel, type HomeData } from './adminHomeLogic';
import { inboxCount } from './adminInboxLogic';
import { errText } from './adminV3Logic';

const PINK = '#ff6be1'; const BLUE = '#6f8cff';

// ───────── thank-you draft: a pre-written Kring Team message he must confirm; never auto-sent ─────────
export function draftSheet(d: DraftSpec, ctx: Pick<Ctx4, 'toast'>) {
  const send = el('button', { type: 'button', class: 'k4-btn pink', id: 'draftSend' }, 'Send as Kring Team');
  const later = el('button', { type: 'button', class: 'k4-btn quiet', id: 'draftCancel' }, 'Not now');
  later.onclick = () => closeSheet();
  send.onclick = async () => {
    send.disabled = true; send.textContent = 'Sending…';
    try {
      await rpc('kr8_admin_team_reply_en', { p_member: d.member.user_id, p_body: d.th, p_body_en: d.en });
      closeSheet(); ctx.toast(`Sent to #${d.member.no ?? '?'}`, { ms: 4000 });
    } catch (e) { send.disabled = false; send.textContent = 'Send as Kring Team'; ctx.toast(errText(e), { ms: 6000 }); }
  };
  openSheet({
    kind: 'draft', id: `thanks-${d.member.user_id}`, title: `Thank-you to #${d.member.no ?? '?'} ${d.member.name || ''}`.trim(),
    who: [{ user_id: d.member.user_id, no: d.member.no, name: d.member.name }],
    why: 'This is a draft. Nothing is sent until you tap Send. The member reads the Thai; the English is for you.',
    evidence: [el('p', { class: 'k4-draft th', lang: 'th' }, d.th), el('p', { class: 'k4-draft en' }, d.en)],
    actions: [send, later],
  });
}

// ───────── Worth knowing ─────────
function alertRow(a: Alert, ctx: Ctx4): HTMLElement {
  const go = a.action.href
    ? el('a', { class: 'k4-act', href: a.action.href }, a.action.label)
    : (() => { const b = el('button', { type: 'button', class: 'k4-act' }, a.action.label); b.onclick = () => draftSheet(a.action.draft!, ctx); return b; })();
  return el('div', { class: 'k4-alert', 'data-alert': a.id }, el('p', {}, a.text), go);
}
function paintAlerts(host: HTMLElement, list: Alert[], ctx: Ctx4) {
  host.replaceChildren(el('h2', { class: 'k4-h' }, 'Worth knowing'),
    ...(list.length ? list.map((a) => alertRow(a, ctx)) : [el('p', { class: 'k4-quiet', id: 'noAlerts' }, 'Nothing stands out today.')]));
}

// ───────── Funnel ─────────
function paintFunnel(host: HTMLElement, ov: Overview) {
  const steps = funnelSteps(ov.funnel);
  const max = Math.max(1, ...steps.flatMap((s) => [s.today, s.yesterday]));
  const w = (n: number) => `${n <= 0 ? 0 : Math.max(2.5, (n / max) * 100)}%`;
  host.replaceChildren(
    el('h2', { class: 'k4-h' }, 'Today vs yesterday', el('span', { class: 'k4-key' }, el('i', { class: 'p' }), 'today so far', el('i', { class: 'b' }), 'yesterday')),
    ...steps.map((s) => el('div', { class: 'k4-step', 'data-step': s.key },
      el('div', { class: 'k4-sl' }, el('span', { class: 'grow' }, el('b', {}, s.label), el('small', {}, s.caption)), el('strong', {}, num(s.today)), el('em', {}, `was ${num(s.yesterday)}`)),
      el('div', { class: 'k4-bars' }, el('i', { class: 'p', style: `width:${w(s.today)}` }), el('i', { class: 'b', style: `width:${w(s.yesterday)}` })))));
}

// ───────── Tiles ─────────
function faces(h: HomeData, ov: Overview, today: string): HTMLElement {
  const lat = h.members.latest.slice(0, 5);
  const rest = Math.max(0, h.members.new - lat.length);
  void ov; void today;
  return el('span', { class: 'k4-faces' }, ...lat.map((m) => avatar(m.user_id, m.name, m.no, m.photo, 'sm')), rest > 0 ? el('em', {}, `+${rest}`) : null);
}
function tile(id: string, href: string | null, label: string, big: string, sub: Kid, extra: Kid, line: SVGElement): HTMLElement {
  const body: Kid[] = [el('span', { class: 'k4-tl' }, label), el('div', { class: 'k4-tb' }, el('b', {}, big), extra || null), sub ? el('small', {}, sub) : null, line];
  return href ? el('a', { class: 'k4-tile', id, href }, ...body) : el('button', { type: 'button', class: 'k4-tile', id }, ...body);
}
function ringsSheet(ov: Overview, ctx: Ctx4) {
  openSheet({
    kind: 'rings', id: 'rings-today', title: 'Rings earned today', why: 'Rings members earned today, by reason. Real members only.',
    load: async (box) => {
      box.replaceChildren(ctx.loading());
      try {
        const h1 = await loadHome1(); const bars = ringBars(h1.rings.by_reason, 9); const max = Math.max(1, ...bars.map((b) => b.n));
        box.replaceChildren(el('p', { class: 'k4-sheetsum' }, `${num(h1.rings.total)} Rings by ${plural(h1.rings.earners, 'member')}`),
          ...(bars.length ? bars.map((b) => el('div', { class: 'k4-rb' }, el('span', {}, b.label), el('i', { style: `width:${Math.max(3, (b.n / max) * 100)}%` }), el('b', {}, num(b.n)))) : [el('p', { class: 'k4-quiet' }, 'No Rings earned yet today.')]),
          ...(h1.rings.top.length ? [el('h3', { class: 'k4-sh' }, 'Top earners today'), ...h1.rings.top.map((t) => el('a', { class: 'k4-line', href: `#m/${t.user_id}` }, el('span', { class: 'grow' }, `#${t.no ?? '?'} ${t.name || 'Member'}`), el('b', {}, `${t.rings} Rings`)))] : []));
      } catch (e) { box.replaceChildren(ctx.failBox(e, () => ringsSheet(ov, ctx))); }
    },
  });
  void reasonLabel;
}
function activeSheet(h: HomeData) {
  const a = h.activity;
  openSheet({ kind: 'active', id: 'active', title: 'Active members', why: 'A member is active on a day when they open the app or do a daily task. Real members only.',
    evidence: [`Today: ${num(a.active_today)}`, `Last 7 days: ${num(a.active_7d)}`, `Last 30 days: ${num(a.active_30d)}`] });
}
function paintTiles(host: HTMLElement, h: HomeData, ov: Overview, ctx: Ctx4) {
  const visitors = h.visitors.daily.map((d) => d.n);
  const members = h.members.daily.map((d) => d.n);
  const active = h.activity.daily.map((d) => d.n);
  const rings = ov.rings_daily.map((d) => d.n);
  const ringsToday = rings[rings.length - 1] || 0;
  const t4 = tile('t-rings', null, 'Rings earned today', num(ringsToday), `${num(rings.reduce((a, b) => a + b, 0))} in 7 days`, null, spark(rings, PINK, 'sp-rings'));
  t4.onclick = () => ringsSheet(ov, ctx);
  const t3 = tile('t-active', null, 'Active today', num(h.activity.active_today), `${num(h.activity.active_7d)} in 7 days · ${num(h.activity.active_30d)} in 30 days`, null, spark(active, BLUE, 'sp-active'));
  t3.onclick = () => activeSheet(h);
  host.replaceChildren(
    tile('t-visitors', '#visitors', 'Visitors, 7 days', num(h.visitors.total), null, null, spark(visitors, BLUE, 'sp-visitors')),
    tile('t-members', '#members', 'New members, 7 days', num(h.members.new), null, faces(h, ov, ov.today), spark(members, PINK, 'sp-members')),
    t3, t4);
}

// ───────── screen ─────────
export async function homeView4(ctx: Ctx4) {
  const sub = el('span', {}, 'Loading…');
  const alerts = el('section', { class: 'k4-sec k4-alerts', id: 'worth' });
  const funnel = el('section', { class: 'k4-sec k4-funnel', id: 'funnel' });
  const tiles = el('section', { class: 'k4-tiles', id: 'tiles' });
  alerts.append(el('h2', { class: 'k4-h' }, 'Worth knowing'), ctx.loading());
  ctx.screen(ctx.head('Home', sub), alerts, funnel, tiles);
  let ov: Overview; let h: HomeData;
  try { [ov, h] = await Promise.all([loadOverview(), loadHome7()]); }
  catch (e) { alerts.replaceChildren(ctx.failBox(e, () => { dropData(); void homeView4(ctx); })); return; }
  sub.textContent = `Updated ${ctx.ago(ov.at)}`;
  const now = Date.now();
  const lines = (open: number | null) => worthKnowing({ ov, visitorRows: h.visitors.rows, inboxOpen: open, now });
  paintAlerts(alerts, lines(null), ctx);
  paintFunnel(funnel, ov); paintTiles(tiles, h, ov, ctx);
  // the Inbox line arrives once the four inbox sources have answered
  void Promise.all([loadPaused(), loadPhone(), loadQueue(), loadHeldClaims()]).then(([p, f, q, c]) => {
    if (!alerts.isConnected) return;
    const open = inboxCount(p, f, q, c).open; ctx.badge?.(open); paintAlerts(alerts, lines(open), ctx);
  }).catch(() => undefined);
}
