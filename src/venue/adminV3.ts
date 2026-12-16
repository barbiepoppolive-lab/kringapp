/**
 * Kring admin v3 (7 Dec 2026): three tabs, English only, phone-first.
 *   Review  = ONE queue (Reels, photos, Ask BKK answers, copy flags) with Hide / Keep, plus "Hidden by robots today".
 *   Numbers = Today / 7 days / 30 days, two small RPCs (headline numbers + chart series).
 *   Members = search, member page, Help chats.
 * Same sign-in and the same server-side admin check (kr8_is_admin) as before. Every screen loads its own small RPC when it opens
 * and again when the app comes back to the front (no 30-second snapshot polling).
 * Writes: kr8_admin_hide / kr8_admin_keep / kr8_admin_restore (m329). Undo = restore, 5 seconds.
 */
import { el, rpc, v5Client } from './shared';
import { v5VerifyCode } from '../v8/v5Live';
import { signReelPaths } from '../v8/v5Reel';
import { faceTop, chatTop } from './memberExtras';
import { loadPhoneFlags } from './adminPhoneFlags';
import { samePhoneLine } from './adminPhoneLogic';
import { homeView4 } from './adminHome4';
import { inboxView4 } from './adminInbox';
import { visitorsView4 } from './adminVisitors4';
import { membersView4 } from './adminMembers4';
import { moreView4 } from './adminMore4';
import { dropData } from './adminData';
import { sheetRoute } from './adminSheet';
import { pausedView } from './adminPaused';
import { mountPhoneFlags } from './adminPhoneFlags';
import { faceState } from './adminHomeLogic';
import { helpPanelLeave, helpPanelView } from './helpPanel';
import { glossThai, hasThai, ago, errText, kindLabel, whenBkk, newAdminAsked } from './adminV3Logic';
import { chart, boardChart, isSeries, type Series } from './adminV3Charts';
import './admin2.css';
import './adminV2.css';
import './adminV3.css';
import './adminV4.css';

type Kid = Node | string | null | undefined | false;
type Tab = 'home' | 'inbox' | 'visitors' | 'members' | 'more' | 'review' | 'numbers' | 'prizes' | 'robots' | 'paused' | 'tools';
/** the five bottom tabs; every older screen (Review, Numbers, Prizes, Robots, Paused, All tools) lives under More */
const BOTTOM = (t: Tab): 'home' | 'inbox' | 'visitors' | 'members' | 'more' => (t === 'home' || t === 'inbox' || t === 'visitors' || t === 'members' ? t : 'more');

const app = () => document.getElementById('app')!;
const HIDE_NOTE = 'รีลนี้ถูกซ่อนจากฟีด\nThis Reel was hidden from the feed.';

// ───────── icons ─────────
const P: Record<string, string> = {
  home: '<path d="M4 11.5L12 4l8 7.5V20H4z"/><path d="M10 20v-5h4v5"/>',
  inbox: '<path d="M4 13l2.5-7.5h11L20 13v6H4z"/><path d="M4 13h4.5a3.5 3.5 0 0 0 7 0H20"/>',
  visitors: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.6 2.4 3.8 5.2 3.8 8.5s-1.200 6.100-3.800 8.500c-2.600-2.400-3.800-5.200-3.800-8.500S9.400 5.900 12 3.500z"/>',
  more: '<circle cx="5.500" cy="12" r="1.600"/><circle cx="12" cy="12" r="1.600"/><circle cx="18.500" cy="12" r="1.600"/>',
  review: '<rect x="4" y="3.5" width="16" height="17" rx="3.5"/><path d="M8 9h8M8 13h5"/>',
  prizes: '<path d="M12 3l2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 16.4 6.8 19.2l1-5.9L3.5 9.2l5.9-.8z"/>',
  paused: '<circle cx="12" cy="12" r="8.5"/><path d="M10 9v6M14 9v6"/>',
  robots: '<rect x="5" y="8" width="14" height="11" rx="3.5"/><path d="M12 4v4M9 13.5h.01M15 13.5h.01M9.5 16.5h5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  tools: '<rect x="4" y="4" width="7" height="7" rx="2"/><rect x="13" y="4" width="7" height="7" rx="2"/><rect x="4" y="13" width="7" height="7" rx="2"/><rect x="13" y="13" width="7" height="7" rx="2"/>',
  numbers: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  members: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.6 3.3-5.5 6.5-5.5s5.9 1.9 6.5 5.5"/><circle cx="17" cy="9" r="2.6"/><path d="M17 14.5c2.4.2 4 1.8 4.5 4.5"/>',
  play: '<path d="M8 5l11 7-11 7z"/>', back: '<path d="M15 5l-7 7 7 7"/>', chev: '<path d="M9 5l7 7-7 7"/>',
  eyeoff: '<path d="M3 3l18 18M10.6 6.2A9 9 0 0 1 12 6c5 0 8.5 4 9.5 6a14 14 0 0 1-3 3.8M6.5 7.6A14 14 0 0 0 2.5 12C3.5 14 7 18 12 18c1.4 0 2.700-.3 3.800-.8"/>',
  check: '<path d="M4.5 12.5l5 5 10-11"/>', help: '<path d="M4 5h16v11H9l-5 4z"/>', search: '<circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.2-4.2"/>',
};
function ic(name: string): SVGSVGElement {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); s.innerHTML = P[name] || ''; return s;
}

// ───────── tiny shared UI ─────────
let toastEl: HTMLElement | null = null; let toastTimer = 0;
function toast(text: string, opts: { undo?: () => void | Promise<void>; ms?: number } = {}) {
  toastEl?.remove(); clearTimeout(toastTimer);
  const ms = opts.ms ?? 5000;
  const t = el('div', { class: 'a3-toast', role: 'status', id: 'toast' }, el('span', { class: 'grow' }, text));
  if (opts.undo) { const u = el('button', { type: 'button', id: 'toastUndo' }, 'Undo'); u.onclick = () => { t.remove(); void opts.undo!(); }; t.append(u); }
  const bar = el('i', {}); bar.style.animationDuration = `${ms}ms`; t.append(bar);
  document.body.append(t); toastEl = t;
  toastTimer = window.setTimeout(() => { t.remove(); if (toastEl === t) toastEl = null; }, ms);
}
const loading = () => el('div', { class: 'a3-load' }, 'Loading…');
const failBox = (e: unknown, retry: () => void) => {
  const b = el('button', { type: 'button', class: 'a3-btn keep' }, 'Try again'); b.onclick = retry;
  return el('div', { class: 'a3-empty' }, el('b', {}, 'Could not load'), el('span', {}, errText(e)), b);
};

// ───────── shell ─────────
let reviewBadge = 0;
let lastTab: Tab = 'home';
function tabbar(active: Tab): HTMLElement {
  const cur = BOTTOM(active);
  const item = (t: ReturnType<typeof BOTTOM>, label: string) => el('a', { class: `a3-tab${cur === t ? ' on' : ''}`, href: `#${t}`, id: `tab-${t}`, 'aria-current': cur === t ? 'page' : undefined },
    ic(t), el('span', {}, label), t === 'inbox' ? el('em', { class: 'a3-badge', id: 'reviewBadge', hidden: reviewBadge <= 0 }, String(reviewBadge)) : null);
  return el('nav', { class: 'a3-tabbar a4', 'aria-label': 'Admin' }, item('home', 'Home'), item('inbox', 'Inbox'), item('visitors', 'Visitors'), item('members', 'Members'), item('more', 'More'));
}
function setBadge(n: number) {
  reviewBadge = n;
  const b = document.getElementById('reviewBadge');
  if (b) { b.textContent = String(n); (b as HTMLElement).hidden = n <= 0; }
}
function screen(active: Tab, ...kids: Kid[]): HTMLElement {
  lastTab = active;
  const s = el('div', { class: 'scr a3-scr' }, ...kids);
  app().replaceChildren(s, tabbar(active));
  window.scrollTo(0, 0);
  return s;
}
function head(title: string, sub?: Kid, right?: Kid): HTMLElement {
  return el('header', { class: 'a3-hd' }, el('div', { class: 'grow' }, el('h1', {}, title), sub ? el('div', { class: 'a3-sub', id: 'a3sub' }, sub) : null), right || null);
}

// ───────── sign in (unchanged flow: email code, server checks kr8_is_admin) ─────────
function signIn(msg?: string) {
  const email = el('input', { id: 'adminEmail', type: 'email', autocomplete: 'email', inputmode: 'email', placeholder: 'you@example.com' });
  const send = el('button', { type: 'button', class: 'a3-btn keep big full', id: 'adminSend' }, 'Send code');
  const out = el('div', {}, msg ? el('p', { class: 'err' }, msg) : null);
  const form = el('div', { class: 'stack' }, el('label', { class: 'f' }, 'Admin email', email), send, out);
  send.onclick = async () => {
    send.disabled = true;
    try {
      const { error } = await (await v5Client()).auth.signInWithOtp({ email: email.value.trim().toLowerCase(), options: { shouldCreateUser: false } });
      if (error) throw error;
    } catch (e) { send.disabled = false; out.replaceChildren(el('p', { class: 'err' }, String((e as Error).message))); return; }
    const code = el('input', { id: 'adminCode', inputmode: 'numeric', maxlength: '6', autocomplete: 'one-time-code', 'aria-label': '6-digit code' });
    const boxes = el('div', { class: 'boxes' }, ...Array.from({ length: 6 }, () => el('span', {})));
    const paint = () => { const v = code.value.replace(/\D/g, '').slice(0, 6); if (v !== code.value) code.value = v; [...boxes.children].forEach((b, i) => { b.textContent = v[i] || ''; b.className = i === v.length && document.activeElement === code ? 'cur' : ''; }); };
    code.oninput = paint; code.onfocus = paint; code.onblur = paint;
    const ver = el('button', { type: 'button', class: 'a3-btn keep big full', id: 'adminVerify' }, 'Sign in');
    const again = el('button', { type: 'button', class: 'skip' }, 'Send the code again');
    again.onclick = () => signIn();
    const out2 = el('div', {});
    ver.onclick = async () => {
      ver.disabled = true;
      try { await v5VerifyCode(email.value, code.value); void boot(); } catch (e) { ver.disabled = false; out2.replaceChildren(el('p', { class: 'err' }, (e as Error).message === 'BAD_CODE' ? 'Wrong or old code' : String((e as Error).message))); }
    };
    form.replaceChildren(el('label', { class: 'f' }, `6-digit code sent to ${email.value.trim()}`, el('div', { class: 'otp' }, code, boxes)), ver, out2, again);
    code.focus(); paint();
  };
  app().replaceChildren(el('div', { class: 'login' }, el('div', { class: 'logo' }, 'K'), el('h1', {}, 'Kring admin'),
    el('p', { class: 'dim', style: 'margin:6px 0 26px' }, 'Sign in with your admin email.'), form));
}

// ───────────────────────────── REVIEW ─────────────────────────────
export interface QItem {
  kind: 'reel' | 'photo' | 'ask_answer'; id: string; risk: number; why: string; at: string;
  author: { id: string; no: number | null; name: string | null; ghost?: boolean };
  body: string | null; en: string | null; q: string | null; qen?: string | null; video_path: string | null; poster_path: string | null; status: string; hidden: boolean; dur: number | null;
}
interface RobotItem { kind: string; id: string; at: string; author: { id: string; no: number | null; name: string | null }; why: string; poster_path: string | null; body: string | null }
interface Queue { badge: number; total: number; items: QItem[]; robots: { n: number; items: RobotItem[] } }
let queue: Queue | null = null; let queueAt = 0;
const photoCache = new Map<string, string>();

function isQueue(x: unknown): x is Queue {
  const q = x as Queue | null;
  return !!q && Array.isArray(q.items) && typeof q.badge === 'number' && !!q.robots && Array.isArray(q.robots.items);
}

async function reviewView() {
  const sub = el('span', {}, 'Loading…');
  const body = el('div', { class: 'a3-list', id: 'reviewList' }, loading());
  const needs = el('section', { class: 'a3-embed a3-needs', id: 'needsYou' });
  const flags = el('div', { id: 'r-flags', class: 'pf-host' });
  screen('review', head('Review', sub), flags, needs, body);
  void mountPhoneFlags(flags, { toast, ago: (iso) => ago(iso), chevron: () => ic('chev') }, 'review');
  fab();
  void embedNeeds(needs);
  const load = async () => {
    try {
      const r = await rpc<unknown>('kr8_admin_review_queue', { p_limit: 40 });
      if (!isQueue(r)) throw new Error('BAD_REPLY');
      queue = r; queueAt = Date.now(); paintReview(sub, body, r);
    } catch (e) { body.replaceChildren(failBox(e, () => void reviewView())); sub.textContent = ''; }
  };
  if (queue && Date.now() - queueAt < 20_000) { paintReview(sub, body, queue); }
  await load();
}

function paintReview(sub: HTMLElement, body: HTMLElement, q: Queue) {
  const left = () => body.querySelectorAll('.a3-card:not([hidden])').length;
  const upd = () => {
    const n = left(); sub.textContent = n ? `${n} to look at${q.badge ? ` · ${q.badge} need you` : ''}` : 'Nothing waiting';
    const empty = body.querySelector('.a3-done'); if (n === 0 && !empty) body.prepend(el('div', { class: 'a3-empty a3-done' }, el('b', {}, 'All clear'), el('span', {}, 'Robots handle the rest. New items show here by themselves.')));
    if (n > 0 && empty) empty.remove();
    let b = 0; void b;
  };
  const cards = q.items.map((it) => reviewCard(it, upd));
  const rob = robotsRow(q.robots, () => void reviewView());
  body.replaceChildren(...cards, rob);
  upd();
  void hydrateMedia(body, q.items);
}

function textBlock(body: string | null, en: string | null): HTMLElement | null {
  if (!body) return null;
  const th = hasThai(body);
  const eng = th ? (en || glossThai(body)) : null;
  return el('div', { class: 'a3-text' }, el('p', { class: th ? 'a3-th' : 'a3-en0', lang: th ? 'th' : 'en' }, body),
    th ? el('p', { class: 'a3-en', lang: 'en' }, eng || 'English not ready yet') : null);
}

export function reviewCard(it: QItem, onChange: () => void): HTMLElement {
  const who = el('a', { class: 'a3-who', href: it.author.id ? `#m/${it.author.id}` : undefined }, el('b', {}, `#${it.author.no ?? '?'}`), ' ', it.author.name || 'Member');
  const top = el('div', { class: 'a3-top' }, who, el('span', { class: `a3-kind k-${it.kind}` }, kindLabel(it.kind)), el('small', {}, ago(it.at)));
  let media: Kid = null;
  if (it.kind === 'reel') {
    const poster = el('div', { class: 'a3-poster', 'data-poster': it.poster_path || '', 'data-video': it.video_path || '' },
      el('button', { type: 'button', class: 'a3-play', 'aria-label': 'Play', id: `play-${it.id}` }, ic('play')), it.dur ? el('small', { class: 'a3-dur' }, `${Math.round(it.dur / 1000)} s`) : null);
    (poster.querySelector('button') as HTMLButtonElement).onclick = async () => {
      const urls = await signReelPaths([it.video_path || '']).catch(() => ({} as Record<string, string>));
      const u = urls[it.video_path || ''];
      if (!u) { toast('Could not open this video', { ms: 3000 }); return; }
      const v = el('video', { controls: true, playsinline: true, autoplay: true, src: u, class: 'a3-video', preload: 'metadata' });
      poster.replaceChildren(v);
    };
    media = poster;
  } else if (it.kind === 'photo') media = el('div', { class: 'a3-photo', 'data-photo': it.id });
  const q = it.kind === 'ask_answer' && it.q ? el('div', { class: 'a3-q' }, el('p', { lang: hasThai(it.q) ? 'th' : 'en' }, `Q: ${it.q}`), hasThai(it.q) ? el('p', { class: 'a3-qen', lang: 'en' }, it.qen || 'English not ready yet') : null) : null;
  const text = textBlock(it.body, it.en);
  const why = el('p', { class: `a3-why${it.risk >= 100 ? ' hot' : it.risk >= 60 ? ' warm' : ''}` }, it.why);
  const hide = el('button', { type: 'button', class: 'a3-btn hide big', id: `hide-${it.id}` }, ic('eyeoff'), 'Hide');
  const keep = el('button', { type: 'button', class: 'a3-btn keep big', id: `keep-${it.id}` }, ic('check'), 'Keep');
  const card = el('article', { class: 'a3-card', 'data-id': it.id, 'data-kind': it.kind, 'data-risk': String(it.risk) }, top, media, q, text, why, el('div', { class: 'a3-two' }, hide, keep));
  const busy = (on: boolean) => { hide.disabled = on; keep.disabled = on; };
  hide.onclick = async () => {
    busy(true);
    try {
      const r = await rpc<{ ids?: string[]; prior?: unknown; reports?: string[] }>('kr8_admin_hide', { p_kind: it.kind, p_id: it.id, p_reason: 'review', p_note: it.kind === 'reel' ? HIDE_NOTE : null });
      card.hidden = true; onChange(); queue = null;
      const extra = (r.ids?.length || 1) - 1;
      toast(extra > 0 ? `Hidden · ${extra} copy${extra > 1 ? 'ies' : ''} too` : 'Hidden', { undo: async () => {
        try { await rpc('kr8_admin_restore', { p_kind: it.kind, p_id: it.id, p_prior: r.prior ?? null, p_reports: r.reports?.length ? r.reports : null, p_had_seen: false }); card.hidden = false; busy(false); onChange(); queue = null; }
        catch (e) { toast(errText(e), { ms: 6000 }); } } });
    } catch (e) { busy(false); toast(errText(e), { ms: 6000 }); }
  };
  keep.onclick = async () => {
    busy(true);
    try {
      const r = await rpc<{ prior?: unknown; reports?: string[]; had_seen?: boolean }>('kr8_admin_keep', { p_kind: it.kind, p_id: it.id });
      card.hidden = true; onChange(); queue = null;
      toast(it.kind === 'reel' && it.status === 'pending' ? 'Kept · live in the feed' : 'Kept', { undo: async () => {
        try { await rpc('kr8_admin_restore', { p_kind: it.kind, p_id: it.id, p_prior: r.prior ?? null, p_reports: r.reports?.length ? r.reports : null, p_had_seen: !!r.had_seen }); card.hidden = false; busy(false); onChange(); queue = null; }
        catch (e) { toast(errText(e), { ms: 6000 }); } } });
    } catch (e) { busy(false); toast(errText(e), { ms: 6000 }); }
  };
  return card;
}

function robotsRow(r: Queue['robots'], refresh: () => void): HTMLElement {
  const list = el('div', { class: 'a3-rob-list' });
  const d = el('details', { class: 'a3-robots', id: 'robots' }, el('summary', {}, `Hidden by robots today (${r.n})`), list);
  for (const x of r.items) {
    const btn = el('button', { type: 'button', class: 'a3-btn keep sm', 'data-restore': x.id }, 'Restore');
    const row = el('div', { class: 'a3-rob' },
      el('div', { class: 'a3-rob-thumb', 'data-poster': x.poster_path || '' }),
      el('div', { class: 'grow' }, el('b', {}, `#${x.author.no ?? '?'} ${x.author.name || ''}`), el('small', {}, `${kindLabel(x.kind)} · ${ago(x.at)}`), el('p', {}, x.why)), btn);
    btn.onclick = async () => {
      btn.disabled = true;
      try {
        await rpc('kr8_admin_restore', { p_kind: x.kind, p_id: x.id });
        row.hidden = true; queue = null;
        toast('Restored', { undo: async () => { try { await rpc('kr8_admin_hide', { p_kind: x.kind, p_id: x.id, p_reason: 'undo restore' }); row.hidden = false; btn.disabled = false; queue = null; } catch (e) { toast(errText(e), { ms: 6000 }); } } });
        void refresh;
      } catch (e) { btn.disabled = false; toast(errText(e), { ms: 6000 }); }
    };
    list.append(row);
  }
  if (!r.items.length) list.append(el('p', { class: 'a3-sub' }, 'Nothing hidden by robots today.'));
  return d;
}

/** posters and photos are fetched per card (never inside the queue JSON) */
export async function hydrateMedia(root: HTMLElement, items: QItem[]) {
  const paths = [...root.querySelectorAll<HTMLElement>('[data-poster]')].map((n) => n.dataset.poster || '').filter(Boolean);
  if (paths.length) {
    const urls = await signReelPaths(paths).catch(() => ({} as Record<string, string>));
    root.querySelectorAll<HTMLElement>('[data-poster]').forEach((n) => { const u = urls[n.dataset.poster || '']; if (u) n.style.backgroundImage = `url('${u}')`; });
  }
  const photos = root.querySelectorAll<HTMLElement>('[data-photo]');
  if (!photos.length) return;
  const load = async (n: HTMLElement) => {
    const id = n.dataset.photo!; let src = photoCache.get(id);
    if (!src) { try { const r = await rpc<{ photo?: string }>('kr8_admin_post_media', { p_id: id }); src = r?.photo || ''; photoCache.set(id, src); } catch { src = ''; } }
    if (src) n.replaceChildren(el('img', { src, alt: 'Photo to review', loading: 'lazy' }));
  };
  if (typeof IntersectionObserver === 'undefined') { photos.forEach((n) => void load(n)); return; }
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { io.unobserve(e.target); void load(e.target as HTMLElement); } }), { rootMargin: '400px' });
  photos.forEach((n) => io.observe(n));
  void items;
}

// ───────────────────────────── NUMBERS ─────────────────────────────
interface Numbers {
  days: number; since: string; at: string;
  members: { total: number; real: number; ghost: number; team: number; test: number; admin: number };
  signups: { n: number; prev: number }; active: { n: number }; reels: { n: number; prev: number; live: number; waiting: number; hidden: number };
  photos: { n: number; prev: number; hidden: number }; friends: { n: number; stayed: number; prev: number };
  daily: { day?: string; state?: string; top: { rank: number; rings: number; bonus: number; no: number; name: string }[] };
  week: { start: string; top: { rank: number; rings: number; no: number; name: string }[] };
}
const numCache = new Map<number, { at: number; d: Numbers }>();
const numSeries = new Map<number, Series>();
let numDays = (() => { try { const v = localStorage.getItem('kr8-a3-days'); return v === '30' ? 30 : v === '7' ? 7 : 1; } catch { return 1; } })();
const isNumbers = (x: unknown): x is Numbers => { const n = x as Numbers | null; return !!n && !!n.members && !!n.signups && !!n.reels && !!n.daily && !!n.week; };

async function numbersView() {
  const sub = el('span', {}, 'Loading…');
  const seg = el('div', { class: 'a3-seg', role: 'tablist' });
  const body = el('div', { id: 'numbers' }, loading());
  const draw = () => {
    seg.replaceChildren(...[[1, 'Today'], [7, '7 days'], [30, '30 days']].map(([d, l]) => {
      const b = el('button', { type: 'button', role: 'tab', class: numDays === d ? 'on' : '', id: `days-${d}`, 'aria-selected': String(numDays === d) }, String(l));
      b.onclick = () => { numDays = d as number; try { localStorage.setItem('kr8-a3-days', String(d)); } catch { /* private mode */ } draw(); void load(); };
      return b;
    }));
  };
  let gen = 0;
  const load = async () => {
    const my = ++gen; const days = numDays;
    const c = numCache.get(days);
    if (c) { paintNumbers(body, c.d, numSeries.get(days) || null); sub.textContent = `Updated ${ago(c.d.at)}`; }
    const sp = rpc<unknown>('kr8_admin_numbers_series', { p_days: days }).then((x) => (isSeries(x) ? x : null), () => null);
    try {
      const r = await rpc<unknown>('kr8_admin_numbers', { p_days: days });
      if (!isNumbers(r)) throw new Error('BAD_REPLY');
      numCache.set(days, { at: Date.now(), d: r }); if (my !== gen) return;
      paintNumbers(body, r, numSeries.get(days) || null, true); sub.textContent = `Updated ${ago(r.at)}`;
      const ser = await sp; if (ser) numSeries.set(days, ser);
      if (my === gen) paintNumbers(body, r, ser, false);
    } catch (e) { if (!c && my === gen) body.replaceChildren(failBox(e, () => void load())); }
  };
  screen('numbers', head('Numbers', sub), seg, body);
  fab();
  draw(); await load();
}

const PINK = '#ff4fa3'; const BLUE = '#5b6cff';
const grown = new Set<string>();
function deltaEl(n: number, prev: number, label: string): HTMLElement {
  const d = n - prev;
  const e = el('em', { class: `a3-chip2 ${d > 0 ? 'up' : d < 0 ? 'down' : 'flat'}`, title: `vs ${label}` }, d === 0 ? 'same' : `${d > 0 ? '▲ +' : '▼ −'}${Math.abs(d)}`);
  return e;
}
function legend(...items: [string, string][]): HTMLElement {
  return el('div', { class: 'a3-lg' }, ...items.map(([c, t]) => el('span', {}, el('i', { style: `background:${c}` }), t)));
}
function card(id: string, label: string, n: number | string, line: string | undefined, chip: Kid, plot: Kid, lg?: HTMLElement | null, note?: string): HTMLElement {
  return el('div', { class: 'a3-tile', id }, el('small', {}, label), el('div', { class: 'a3-fig' }, el('b', {}, String(n)), chip || null), line ? el('span', {}, line) : null, lg || null, plot || null, note ? el('p', { class: 'a3-note' }, note) : null);
}
function paintNumbers(body: HTMLElement, d: Numbers, ser: Series | null, pending = false) {
  const lab = d.days === 1 ? 'yesterday' : `previous ${d.days} days`;
  const per = d.days === 1 ? 'today' : `last ${d.days} days`;
  const m = d.members;
  const real = el('div', { class: 'a3-big', id: 'realMembers' }, el('small', {}, 'Real members'), el('b', {}, String(m.real)),
    el('span', {}, `of ${m.total} cards · ${m.ghost} hidden/ghost (incl. your admin) · ${m.test} test · ${m.team} Kring Team`));
  const none = (id: string) => el('p', { class: 'a3-chnone', id: `${id}-na` }, pending ? 'Loading chart…' : 'Chart not available right now');
  const S = ser as Series;
  const anim = (id: string) => { const k = `${d.days}:${id}`; if (grown.has(k)) return false; grown.add(k); return true; };
  const p = (id: string, mk: (animate: boolean) => HTMLElement) => ser ? mk(anim(id)) : none(id);
  const stayedAny = ser ? ser.buckets.some((b) => b.stayed > 0) : true;
  const grid = el('div', { class: 'a3-grid' },
    card('t-signups', `Sign-ups · ${per}`, d.signups.n, undefined, deltaEl(d.signups.n, d.signups.prev, lab),
      p('c-signups', (a) => chart({ id: 'c-signups', series: S, kind: 'bars', animate: a, layers: [{ key: 'signups', color: PINK, unit: ['sign-up', 'sign-ups'] }] }))),
    card('t-active', `Active members · ${per}`, d.active.n, d.days === 1 ? 'opened the app today' : 'members who opened the app each day', null,
      p('c-active', (a) => chart({ id: 'c-active', series: S, kind: 'line', animate: a, layers: [{ key: 'active', color: BLUE, unit: ['member active', 'members active'] }] }))),
    card('t-reels', `Reels posted · ${per}`, d.reels.n, `${d.reels.live} live · ${d.reels.waiting} waiting · ${d.reels.hidden} hidden`, deltaEl(d.reels.n, d.reels.prev, lab),
      p('c-reels', (a) => chart({ id: 'c-reels', series: S, kind: 'bars', mode: 'stacked', animate: a, layers: [{ key: 'reels', color: PINK, unit: ['live or waiting', 'live or waiting'] }, { key: 'reels_hidden', color: PINK, opacity: 0.3, unit: ['hidden', 'hidden'] }] })),
      legend([PINK, 'live or waiting'], ['rgba(255,79,163,0.3)', 'hidden'])),
    card('t-photos', `Photos posted · ${per}`, d.photos.n, `${d.photos.hidden} hidden`, deltaEl(d.photos.n, d.photos.prev, lab),
      p('c-photos', (a) => chart({ id: 'c-photos', series: S, kind: 'bars', animate: a, layers: [{ key: 'photos', color: BLUE, unit: ['photo', 'photos'] }] }))),
    card('t-friends', `New friends who stayed · ${per}`, d.friends.stayed, `of ${d.friends.n} invited friends`, deltaEl(d.friends.n, d.friends.prev, lab),
      p('c-friends', (a) => chart({ id: 'c-friends', series: S, kind: 'bars', mode: 'overlay', animate: a, layers: [{ key: 'friends', color: BLUE, unit: ['invited', 'invited'] }, { key: 'stayed', color: PINK, unit: ['stayed', 'stayed'] }] })),
      stayedAny ? legend([BLUE, 'invited'], [PINK, 'stayed']) : legend([BLUE, 'invited']), stayedAny ? undefined : 'Stayed counts after 3 active days'));
  const board = (list: { rank: number; rings: number; no: number; name: string }[], id: string, empty: string) => list.length ? boardChart(id, list) : el('p', { class: 'a3-sub' }, empty);
  const day = el('section', { class: 'a3-sec', id: 'dailyBoard' }, el('h2', {}, 'Daily board · top 3', el('small', {}, d.daily.day ? `${d.daily.day}${d.daily.state === 'won' ? ' · final' : ' · live'}` : '')), board(d.daily.top || [], 'c-daily', 'No daily board yet.'));
  const wk = el('section', { class: 'a3-sec', id: 'weekBoard' }, el('h2', {}, 'Weekly board · top 8', el('small', {}, 'Rings')), board(d.week.top || [], 'c-weekly', 'No weekly board yet.'));
  body.replaceChildren(real, grid, day, wk);
}

// ───────────────────────────── MEMBERS ─────────────────────────────
interface MRow { user_id: string; no: number | null; name: string | null; photo?: string | null; kind: string; verified: boolean; admin: boolean; who: string | null; area: string | null; joined_at: string; last_active_at: string | null; face?: string | null; chats?: number; msgs7?: number }
interface MList { counts: { total: number; real: number; ghost: number; team: number; test: number; admin?: number; verified?: number; unverified: number }; n: number; rows: MRow[] }
const isMList = (x: unknown): x is MList => { const l = x as MList | null; return !!l && !!l.counts && Array.isArray(l.rows); };
let mFilter: 'real' | 'unverified' | 'ghost' | 'all' = 'real'; let mQuery = '';

export async function membersView() {   // the pre-v4 People list; the Members tab now uses adminMembers4.ts
  const sub = el('span', {}, 'Loading…');
  const search = el('input', { type: 'search', id: 'memberSearch', placeholder: 'Search name, #number or @instagram', autocomplete: 'off', value: mQuery, 'aria-label': 'Search members' });
  const chips = el('div', { class: 'a3-chips', role: 'tablist' });
  const list = el('div', { class: 'a3-mlist', id: 'memberList' }, loading());
  const help = el('a', { class: 'a3-row help', href: '#help', id: 'helpRow' }, ic('help'), el('span', { class: 'grow' }, el('b', {}, 'Help chats'), el('small', {}, 'Members writing to Kring Team')), ic('chev'));
  screen('members', head('People', sub), el('label', { class: 'a3-search' }, ic('search'), search), chips, list, help);
  let offset = 0; let timer = 0; let counts: MList['counts'] | null = null;
  const drawChips = () => {
    const c = counts;
    const defs: [typeof mFilter, string, number | undefined][] = [['real', 'Real', c?.real], ['unverified', 'Not verified', c?.unverified], ['ghost', 'Hidden', c?.ghost], ['all', 'All', c?.total]];
    chips.replaceChildren(...defs.map(([k, l, n]) => {
      const b = el('button', { type: 'button', role: 'tab', class: mFilter === k ? 'on' : '', 'data-f': k, 'aria-selected': String(mFilter === k) }, l, n != null ? el('em', {}, String(n)) : null);
      b.onclick = () => { mFilter = k; void load(true); }; return b;
    }));
  };
  const row = (r: MRow) => {
    const f = faceState(r.face);
    return el('a', { class: 'a3-row a3-prow', href: `#m/${r.user_id}`, 'data-no': String(r.no ?? '') },
      r.photo ? el('img', { class: `a3-av k-${r.kind} img`, src: r.photo, alt: '' }) : el('span', { class: `a3-av k-${r.kind}` }, (r.name || '?').slice(0, 1).toUpperCase()),
      el('span', { class: 'grow' }, el('b', {}, `#${r.no ?? '?'} ${r.name || 'Member'}`),
        el('small', {}, [r.kind === 'ghost' ? 'Hidden' : r.kind === 'team' ? 'Kring Team' : r.kind === 'test' ? 'Test' : '', r.admin ? 'admin' : '', r.area || '', r.last_active_at ? `seen ${ago(r.last_active_at)}` : 'never opened'].filter(Boolean).join(' · ')),
        el('small', { class: 'a3-pstat' }, `${r.chats ?? 0} chat${r.chats === 1 ? '' : 's'} · ${r.msgs7 ?? 0} message${r.msgs7 === 1 ? '' : 's'} in 7 days`)),
      el('span', { class: `a3-chip ${f.cls === 'on' ? 'on' : f.cls === 'off' ? 'off' : ''}` }, f.text));
  };
  const load = async (reset: boolean) => {
    if (reset) { offset = 0; list.replaceChildren(loading()); }
    try {
      const r = await rpc<unknown>('kr8_admin_people', { p_q: mQuery || null, p_limit: 20, p_offset: offset, p_kind: mFilter });
      if (!isMList(r)) throw new Error('BAD_REPLY');
      counts = r.counts; drawChips();
      sub.textContent = `${r.counts.real} real members · ${r.counts.total} cards in all`;
      if (reset) list.replaceChildren();
      list.querySelector('.a3-more')?.remove();
      if (!r.rows.length && offset === 0) list.append(el('div', { class: 'a3-empty' }, el('b', {}, 'No one found'), el('span', {}, 'Try another name or number.')));
      list.append(...r.rows.map(row));
      offset += r.rows.length;
      if (offset < r.n) { const more = el('button', { type: 'button', class: 'a3-btn ghost full a3-more', id: 'moreMembers' }, `Show more (${r.n - offset} left)`); more.onclick = () => void load(false); list.append(more); }
    } catch (e) { list.replaceChildren(failBox(e, () => void load(true))); }
  };
  search.oninput = () => { clearTimeout(timer); timer = window.setTimeout(() => { mQuery = search.value.trim(); void load(true); }, 300); };
  drawChips(); await load(true);
}

// member page ----------------------------------------------------------------
interface MemberDetail {
  user_id: string; kind: string;
  card: null | { no: number; name: string; photo: string | null; who: string | null; area: string | null; bio: string | null; verified: boolean; photo_check: string | null; ref: string | null; joined_at: string; last_active_at: string | null; ghost: boolean };
  email_hint: string | null; last_sign_in_at: string | null;
  reels: { id: string; status: string; hidden: boolean; deleted_at: string | null; likes: number | null; saves: number | null; views: number | null; at: string; note: string | null }[];
  board: { rank: number; rings: number } | null; rings_week: { score: number | null } | null;
  rings_ledger: { at: string; delta: number; reason: string }[];
  claims: { brand: string; amount: number; status: string; created_at: string }[];
  links: { user_id: string; no: number | null; name: string | null; reason: string; dismissed: boolean }[];
  checks: { status: string; reason: string | null; at: string }[];
}
async function memberView(uid: string) {
  const body = el('div', { id: 'memberPage' }, loading());
  screen('members', el('header', { class: 'a3-hd' }, el('a', { class: 'a3-back', href: '#members', 'aria-label': 'Back' }, ic('back')), el('div', { class: 'grow' }, el('h1', {}, 'Member'))), body);
  if (!/^[0-9a-f-]{36}$/i.test(uid)) { body.replaceChildren(el('p', { class: 'err' }, 'This link has no member in it.')); return; }
  try {
    const d = await rpc<MemberDetail>('kr8_admin_v2_member', { p_user: uid });
    if (!d || !d.user_id) throw new Error('NOT_FOUND');
    paintMember(body, d);
  } catch (e) { body.replaceChildren(failBox(e, () => void memberView(uid))); }
}
function reelState(r: MemberDetail['reels'][number]): { text: string; cls: string } {
  if (r.deleted_at) return { text: 'Deleted by member', cls: 'off' };
  if (r.hidden || r.status === 'hidden') return { text: 'Hidden', cls: 'off' };
  if (r.status === 'pending') return { text: 'Waiting', cls: 'wait' };
  return { text: 'Live', cls: 'on' };
}
function paintMember(body: HTMLElement, d: MemberDetail) {
  const c = d.card;
  const protectedKind = d.kind === 'admin' || d.kind === 'team';
  const ghost = !!c?.ghost;
  const head0 = el('div', { class: 'a3-mhead' },
    c?.photo ? el('img', { class: 'a3-mav', src: c.photo, alt: '' }) : el('span', { class: 'a3-mav none' }, (c?.name || '?').slice(0, 1).toUpperCase()),
    el('div', { class: 'grow' }, el('h2', {}, `#${c?.no ?? '?'} ${c?.name || 'Member'}`),
      el('small', {}, [kindLabel(d.kind), c?.who === 'local' ? 'lives here' : c?.who === 'traveller' ? 'visiting' : '', c?.area || ''].filter(Boolean).join(' · ')),
      el('small', {}, `Joined ${whenBkk(c?.joined_at)} · last seen ${c?.last_active_at ? ago(c.last_active_at) : 'never'}${c?.verified ? ' · face verified' : ' · not verified'}`)));
  const helpBtn = el('a', { class: 'a3-btn keep', href: `#help/${d.user_id}`, id: 'memberHelp' }, ic('help'), 'Help chat');
  const hideBtn = el('button', { type: 'button', class: `a3-btn ${ghost ? 'keep' : 'hide'}`, id: 'memberHide', disabled: protectedKind }, ic(ghost ? 'check' : 'eyeoff'), ghost ? 'Bring back' : 'Hide member');
  hideBtn.onclick = async () => {
    if (!ghost && !confirm(`Hide #${c?.no} ${c?.name || ''} everywhere? They will vanish from lists, boards and chats.`)) return;
    hideBtn.disabled = true;
    try {
      if (ghost) await rpc('kr8_admin_restore', { p_kind: 'member', p_id: d.user_id });
      else await rpc('kr8_admin_hide', { p_kind: 'member', p_id: d.user_id, p_reason: 'member page' });
      toast(ghost ? 'Member is back' : 'Member hidden', { undo: async () => { try { if (ghost) await rpc('kr8_admin_hide', { p_kind: 'member', p_id: d.user_id, p_reason: 'undo' }); else await rpc('kr8_admin_restore', { p_kind: 'member', p_id: d.user_id }); void memberView(d.user_id); } catch (e) { toast(errText(e), { ms: 6000 }); } } });
      void memberView(d.user_id);
    } catch (e) { hideBtn.disabled = false; toast(errText(e), { ms: 6000 }); }
  };
  const facts = el('div', { class: 'a3-facts' },
    d.board ? el('span', {}, `Board #${d.board.rank} · ${d.board.rings} Rings`) : el('span', {}, 'Not on the board'),
    c?.ref ? el('span', {}, `Invite code ${c.ref}`) : null, d.email_hint ? el('span', {}, d.email_hint) : null, c?.bio ? el('span', { class: 'bio' }, c.bio) : null);
  const reels = el('section', { class: 'a3-sec' }, el('h2', {}, `Reels (${d.reels.length})`),
    ...(d.reels.length ? d.reels.slice(0, 12).map((r) => {
      const st = reelState(r);
      const btn = el('button', { type: 'button', class: `a3-btn sm ${st.cls === 'on' || st.cls === 'wait' ? 'hide' : 'keep'}`, disabled: !!r.deleted_at }, st.cls === 'off' ? 'Restore' : 'Hide');
      btn.onclick = async () => {
        btn.disabled = true;
        try {
          if (st.cls === 'off') await rpc('kr8_admin_restore', { p_kind: 'reel', p_id: r.id });
          else await rpc('kr8_admin_hide', { p_kind: 'reel', p_id: r.id, p_reason: 'member page', p_note: HIDE_NOTE });
          queue = null; void memberView(d.user_id);
        } catch (e) { btn.disabled = false; toast(errText(e), { ms: 6000 }); }
      };
      return el('div', { class: 'a3-line' }, el('span', { class: 'grow' }, el('b', {}, whenBkk(r.at)), el('small', {}, `${r.views ?? 0} views · ${r.likes ?? 0} likes`, r.note ? ` · ${r.note.split('\n').pop()}` : '')), el('span', { class: `a3-chip ${st.cls}` }, st.text), btn);
    }) : [el('p', { class: 'a3-sub' }, 'No Reels.')]));
  const more = (title: string, rows: Kid[]) => rows.length ? el('details', { class: 'a3-fold' }, el('summary', {}, title), ...rows) : null;
  const ledger = more(`Rings history (${d.rings_ledger.length})`, d.rings_ledger.slice(0, 40).map((l) => el('div', { class: 'a3-line' }, el('span', { class: 'grow' }, `${l.reason.replace(/_/g, ' ')} · ${whenBkk(l.at)}`), el('b', {}, `${l.delta > 0 ? '+' : ''}${l.delta}`))));
  const claims = more(`Prize claims (${d.claims.length})`, d.claims.map((x) => el('div', { class: 'a3-line' }, el('span', { class: 'grow' }, `${x.brand} · ${x.amount}`), el('small', {}, `${x.status} · ${whenBkk(x.created_at)}`))));
  const links = more(`Linked accounts (${d.links.length})`, d.links.map((x) => el('a', { class: 'a3-line', href: `#m/${x.user_id}` }, el('span', { class: 'grow' }, `#${x.no ?? '?'} ${x.name || ''}`), el('small', {}, `${x.reason}${x.dismissed ? ' · dismissed' : ''}`))));
  const checks = more(`Face checks (${d.checks.length})`, d.checks.map((x) => el('div', { class: 'a3-line' }, el('span', { class: 'grow' }, x.status), el('small', {}, `${x.reason || ''} ${whenBkk(x.at)}`))));
  const phoneLine = el('p', { class: 'pf-line', id: 'memberPhone', hidden: '' });
  void loadPhoneFlags().then((f) => {
    const l = samePhoneLine(f.groups, d.user_id); if (!l || !phoneLine.isConnected) return;
    phoneLine.hidden = false; phoneLine.classList.toggle('amber', l.severity === 'amber');
    phoneLine.replaceChildren('Same phone as ', ...l.others.flatMap((o, i) => [i ? ', ' : '', el('a', { href: `#m/${o.user_id}` }, `#${o.no ?? '?'}`)]));
  }).catch(() => undefined);
  body.replaceChildren(...[head0, phoneLine, el('div', { class: 'a3-two' }, helpBtn, hideBtn), faceTop(d.user_id), chatTop(d.user_id), facts, reels, ledger, claims, links, checks].filter((x): x is HTMLElement => !!x));
}

// ───────────────────────────── founder links: #hide/<post> (the one-tap Hide in the new-Reel ding) ─────────────────────────────
async function hideLinkView(id: string) {
  const body = el('div', { class: 'a3-card' }, el('p', {}, 'Hiding this Reel…'));
  screen('review', head('Hide Reel'), body);
  if (!/^[0-9a-f-]{36}$/i.test(id)) { body.replaceChildren(el('p', { class: 'err' }, 'This link has no Reel in it.')); return; }
  try {
    const r = await rpc<{ ids?: string[]; prior?: unknown; reports?: string[] }>('kr8_admin_hide', { p_kind: 'reel', p_id: id, p_reason: 'ding link', p_note: HIDE_NOTE });
    queue = null;
    const undo = el('button', { class: 'a3-btn keep', type: 'button' }, 'Undo · put it back');
    undo.onclick = async () => { try { await rpc('kr8_admin_restore', { p_kind: 'reel', p_id: id, p_prior: r.prior ?? null, p_reports: r.reports?.length ? r.reports : null }); body.replaceChildren(el('p', {}, 'Back in the feed.')); } catch (e) { toast(errText(e), { ms: 6000 }); } };
    body.replaceChildren(el('p', { class: 'a3-big-ok' }, 'Hidden'), el('p', { class: 'a3-sub' }, 'Copies of the same clip by this member are hidden too.'), undo);
  } catch (e) { body.replaceChildren(el('p', { class: 'err' }, errText(e))); }
}


// ───────────────────────────── old screens inside the new shell (Needs you / Prizes / Robots) ─────────────────────────────
type V2Mod = typeof import('./adminV2');
let v2Mod: V2Mod | null = null;
/** Run an old screen inside `box`: its own header and tab bar are hidden, its 30 s polling stays off (these tabs refresh on focus). */
async function embedOld(box: HTMLElement, run: (v2: V2Mod) => unknown, skip?: string[]): Promise<void> {
  box.append(el('p', { class: 'a3-sub', id: `${box.id || 'emb'}-wait` }, 'Loading…'));
  try {
    const v2 = v2Mod || (v2Mod = await import('./adminV2'));
    v2.embed.sink = (sc) => { if (box.isConnected) box.replaceChildren(sc); };
    v2.embed.skip = skip ? new Set(skip) : null; v2.embed.poll = false;
    await run(v2);
  } catch (e) { box.replaceChildren(failBox(e, () => void embedOld(box, run, skip))); }
}
function embedOff() {
  if (!v2Mod) return;
  v2Mod.embed.sink = null; v2Mod.embed.skip = null;
  try { v2Mod.v2Flush(); v2Mod.stopV2(); } catch { /* nothing open */ }
}
/** Needs-you cards at the top of Review: face checks with both photos, prize claims, look-alikes, held items, Help chats. Reels are the queue below. */
async function embedNeeds(box: HTMLElement) { await embedOld(box, (v2) => v2.inboxView(), ['reel']); }

// Prizes: claims & money, the weekly board, and reward codes
let prizeSub: 'money' | 'board' | 'codes' = 'money';
async function prizesView(sub?: string) {
  if (sub === 'money' || sub === 'board' || sub === 'codes') prizeSub = sub;
  const box = el('div', { class: 'a3-embed', id: 'prizeBox' });
  const seg = el('div', { class: 'a3-seg a3', role: 'tablist' }, ...([['money', 'Claims'], ['board', 'Weekly board'], ['codes', 'Reward codes']] as const).map(([k, l]) => {
    const b = el('button', { type: 'button', role: 'tab', class: prizeSub === k ? 'on' : '', id: `prize-${k}`, 'aria-selected': String(prizeSub === k) }, l);
    b.onclick = () => { prizeSub = k; void prizesView(); }; return b;
  }));
  seg.style.gridTemplateColumns = 'repeat(3, 1fr)';
  screen('prizes', head('Prizes', 'Winners, pay or hold, code stock'), seg, box);
  fab();
  if (prizeSub === 'codes') { const m = await import('./adminApp'); await embedOld(box, () => m.codesView()); }
  else await embedOld(box, (v2) => (prizeSub === 'board' ? v2.boardView() : v2.moneyView()));
}

// Robots: alerts grouped by title (count + latest), then the old Autopilot (mode, last run, pause-all, log)
interface BriefAlert { id: string; title: string; body?: string; severity?: string; robot?: string; at: string }
async function robotsTabView() {
  const groups = el('section', { class: 'a3-sec', id: 'alertGroups' }, el('h2', {}, 'Open alerts'), loading());
  const box = el('div', { class: 'a3-embed', id: 'robotBox' });
  screen('robots', head('Robots', 'Modes, last runs, alerts'), groups, box);
  fab();
  void (async () => {
    try {
      const r = await rpc<{ alerts?: BriefAlert[] }>('kr8_admin_morning_brief', { p_include_test: false });
      const list = (Array.isArray(r?.alerts) ? r.alerts : []).filter((a) => a && a.title);
      const by = new Map<string, { n: number; last: BriefAlert; sev: string }>();
      for (const a of list) {
        const g = by.get(a.title); const sev = a.severity || 'grey';
        if (!g) by.set(a.title, { n: 1, last: a, sev });
        else { g.n++; if (Date.parse(a.at) > Date.parse(g.last.at)) g.last = a; if (sev === 'red') g.sev = 'red'; }
      }
      const rows = [...by.entries()].sort((x, y) => (y[1].sev === 'red' ? 1 : 0) - (x[1].sev === 'red' ? 1 : 0) || Date.parse(y[1].last.at) - Date.parse(x[1].last.at));
      groups.replaceChildren(el('h2', {}, 'Open alerts', el('small', {}, `${list.length} alerts · ${rows.length} kinds`)),
        rows.length ? el('div', { class: 'a3-rank a3-alerts' }, ...rows.map(([t, g]) => el('div', { class: 'a3-alert' },
          el('span', { class: `a3-dot ${g.sev}` }), el('span', { class: 'grow' }, el('b', {}, t), el('small', {}, `${g.last.robot ? `${g.last.robot.replace(/_/g, ' ')} · ` : ''}latest ${ago(g.last.at)}`)), el('strong', {}, `${g.n}×`))))
          : el('div', { class: 'a3-empty' }, el('b', {}, 'No open alerts'), el('span', {}, 'All robots are fine.')));
    } catch (e) { groups.replaceChildren(el('h2', {}, 'Open alerts'), failBox(e, () => void robotsTabView())); }
  })();
  await embedOld(box, (v2) => v2.autopilotView());
}

// ───────────────────────────── + Post as Kring ─────────────────────────────
function fab() {
  document.getElementById('a3-fab')?.remove();
  const b = el('button', { type: 'button', class: 'a3-fab', id: 'a3-fab', 'aria-label': 'Post as Kring' }, ic('plus'));
  b.onclick = postSheet; document.body.append(b);
}
function postSheet() {
  document.getElementById('a3-sheet')?.remove();
  const close = () => { sc.remove(); sh.remove(); };
  const sc = el('div', { class: 'a3-scrim', id: 'a3-scrim' }); sc.onclick = close;
  const q = el('textarea', { id: 'askQ', rows: '3', maxlength: '200', placeholder: 'Ask BKK question (English or Thai, max 200)' }) as HTMLTextAreaElement;
  const det = el('textarea', { id: 'askD', rows: '2', maxlength: '1000', placeholder: 'More detail (optional)' }) as HTMLTextAreaElement;
  const go = el('button', { type: 'button', class: 'a3-btn keep big full', id: 'askGo' }, 'Post question');
  go.onclick = async () => {
    const body = q.value.trim(); if (body.length < 3) { toast('Write the question first', { ms: 3000 }); return; }
    go.disabled = true;
    try { await rpc('kr8_ask_create', { p_body: body, p_details: det.value.trim() || null, p_area: 'Bangkok', p_media_path: null, p_media_kind: null }); close(); toast('Question posted as Kring', { ms: 4000 }); }
    catch (e) { go.disabled = false; toast(String((e as Error)?.message || '').includes('KR8_ASK_TEAM_ONLY') ? 'Only the Kring team account can post questions' : errText(e), { ms: 6000 }); }
  };
  const reel = el('a', { class: 'a3-row', href: '#post', id: 'postReel' }, el('span', { class: 'grow' }, el('b', {}, 'Post a Reel to Instagram, TikTok, LINE'), el('small', {}, 'Pick the video, caption ready')), ic('chev'));
  reel.onclick = () => close();
  const na = (t: string, d: string) => el('div', { class: 'a3-row dim' }, el('span', { class: 'grow' }, el('b', {}, t), el('small', {}, d)));
  const sh = el('div', { class: 'a3-sheet', id: 'a3-sheet', role: 'dialog', 'aria-label': 'Post as Kring' },
    el('h2', {}, 'Post as Kring'),
    el('label', { class: 'a3-lbl' }, 'Ask BKK question'), q, det, go,
    el('label', { class: 'a3-lbl' }, 'Reels'), reel,
    na('Reel or photo inside the app', 'Needs a new database function · not built yet'),
    na('This or That with A/B images', 'Needs a new database function · not built yet'));
  document.body.append(sc, sh); q.focus();
}

// ───────────────────────────── router ─────────────────────────────
let toolsOn = false; let toolsMod: typeof import('./adminApp') | null = null;
/** 8 Dec: true only after the "New admin" button in this visit; never stored, so the next visit opens the earlier admin again */
let newAdminChosen = false;
/** 4th tab: the old admin, loaded as its own chunk only now. Every old screen, route and RPC is unchanged; polling runs only while it is open. */
async function openTools(h: string) {
  helpPanelLeave(); toastEl?.remove(); toastEl = null; lastTab = 'tools';
  app().replaceChildren(el('div', { class: 'scr a3-scr' }, head('All tools', 'Loading…'), loading()));
  try {
    toolsMod = await import('./adminApp');
    toolsOn = true;
    if (!h || h === 'tools') history.replaceState(null, '', '#tools');
    await toolsMod.mountTools();
    if (!document.getElementById('a3-newadmin')) {
      const pill = el('a', { id: 'a3-newadmin', class: 'a3-newadmin', href: '#home' }, 'New admin');
      pill.onclick = (e) => { e.preventDefault(); newAdminChosen = true; leaveTools(); };
      const bar = el('div', { id: 'a3-topbar', class: 'a3-topbar' }, pill);   // 9 Dec: a slim top bar of its own, so the pill never sits on content
      document.body.append(bar); document.body.classList.add('a3-hastop');
    }
  } catch (e) { toolsOn = false; app().replaceChildren(el('div', { class: 'scr a3-scr' }, head('All tools'), failBox(e, () => void openTools(h)))); }
}
function leaveTools() {
  toolsMod?.unmountTools(); toolsOn = false;
  document.getElementById('a3-topbar')?.remove(); document.body.classList.remove('a3-hastop');
  window.onhashchange = route;
  if (location.hash !== '#home') location.hash = '#home'; else route();
}
const V3_ROUTES = new Set(['', 'home', 'review', 'prizes', 'robots', 'paused', 'inbox', 'visitors', 'more', 'today', 'numbers', 'growth', 'members', 'people', 'm', 'help', 'hide']);

const ctx4 = {
  screen: (...kids: Kid[]) => screen('home', ...kids), head, loading, failBox, ago: (iso: string | null | undefined) => ago(iso), chevron: () => ic('chev'), toast, badge: (n: number) => setBadge(n),
};
const withTab = (t: Tab) => ({ ...ctx4, screen: (...kids: Kid[]) => screen(t, ...kids) });
const MORE_ROWS = () => [
  { id: 'review', title: 'Review', sub: 'Every Reel and photo: hide or keep', href: '#review', icon: ic('review') },
  { id: 'prizes', title: 'Prizes', sub: 'Claims, weekly board, reward codes', href: '#prizes', icon: ic('prizes') },
  { id: 'robots', title: 'Robots', sub: 'Modes, last runs, open alerts', href: '#robots', icon: ic('robots') },
  { id: 'numbers', title: 'More numbers', sub: 'Reels, photos, friends, boards', href: '#numbers', icon: ic('numbers') },
  { id: 'paused', title: 'Paused accounts', sub: 'Held back from prizes, handled ones too', href: '#paused', icon: ic('paused') },
  { id: 'help', title: 'Help chats', sub: 'Members writing to Kring Team', href: '#help', icon: ic('help') },
  { id: 'tools', title: 'All tools', sub: 'The full old admin', href: '#tools', icon: ic('tools') },
];

function route() {
  if (toolsOn) return;
  // 8 Dec: the who-and-why sheets (adminSheet.ts) close with the back button; without this the sheet stayed on screen over the page
  const sr = sheetRoute();
  if (sr?.act === 'stay') return;
  if (sr?.act === 'missing') { try { history.replaceState(null, '', '#home'); } catch { /* ignore */ } return routeTo('#home'); }
  if (sr?.act === 'reopen') { routeTo(sr.base); sr.again(); return; }
  routeTo(location.hash);
}
function routeTo(hash: string) {
  embedOff(); document.getElementById('a3-fab')?.remove(); document.getElementById('a3-sheet')?.remove(); document.getElementById('a3-scrim')?.remove();
  helpPanelLeave();
  toastEl?.remove(); toastEl = null;
  const h = decodeURIComponent(hash.replace(/^#/, ''));
  const [a, b] = h.split('/');
  // 8 Dec: the earlier admin is the default; the 5-tab admin only when asked for (button, ?v=3, #m/ and #hide/ ding links)
  if (!toolsOn && !newAdminAsked(location.search, newAdminChosen, a)) return void openTools(a);
  if (a === 'numbers' || a === 'growth') return void numbersView();
  if (a === 'members' || a === 'people') return void membersView4(withTab('members'), b);
  if (a === 'm' && b) return void memberView(b);
  if (a === 'help') return void helpPanelView((...kids) => screen('more', ...kids), b || undefined);
  if (a === 'hide' && b) return void hideLinkView(b);
  if (a === 'prizes') return void prizesView(b);
  if (a === 'robots') return void robotsTabView();
  if (a === 'paused') return void pausedView({ screen: (...kids) => screen('paused', ...kids), head, loading, failBox, toast, ago: (iso) => ago(iso) });
  if (a === 'tools' || !V3_ROUTES.has(a)) return void openTools(a);   // #tools, and every old-admin link (#listings, #codes, #q/reels, #history …)
  if (a === '' || a === 'home') return void homeView4(withTab('home'));   // the first screen
  if (a === 'inbox') return void inboxView4(withTab('inbox'), b, { reviewCard, hydrateMedia, setBadge });
  if (a === 'visitors') return void visitorsView4(withTab('visitors'));
  if (a === 'more') { moreView4(withTab('more'), MORE_ROWS()); fab(); return; }
  return void reviewView();   // #review, #today
}

/** coming back to the front: refetch the screen that is open (replaces the old 30 s polling) */
let hiddenAt = 0;
function onFocus() {
  if (toolsOn) return;
  if (document.visibilityState === 'hidden') { hiddenAt = Date.now(); return; }
  if (!hiddenAt || Date.now() - hiddenAt < 20_000) return;
  hiddenAt = 0;
  if (lastTab === 'review' && /^#(review|today)$/.test(location.hash)) { queue = null; void reviewView(); }
  else if (/^#numbers/.test(location.hash)) void numbersView();
  else if (/^(|#home|#inbox|#visitors)$/.test(location.hash)) { dropData(); route(); }
}

async function boot() {
  const c = await v5Client();
  const { data } = await c.auth.getSession();
  if (!data.session) return signIn();
  const isAdmin = await rpc<boolean>('kr8_is_admin').catch(() => false);
  if (!isAdmin) return signIn('This account is not an admin');
  try {   // 0194: this phone belongs to an admin, so its visits never count in Growth
    let vid = localStorage.getItem('kr_vid');
    if (!vid || !/^[a-z0-9]{4,40}$/.test(vid)) { vid = (Math.random().toString(36).slice(2, 12) + Math.random().toString(36).slice(2, 8)) || 'x'; localStorage.setItem('kr_vid', vid); }
    void rpc('kr8_staff_device', { p_vid: vid }).catch(() => undefined);
  } catch { /* private mode: nothing to mark */ }
  window.onhashchange = route;
  document.addEventListener('visibilitychange', onFocus);
  window.addEventListener('focus', () => { if (hiddenAt) onFocus(); });
  route();
}

export function start() { void boot(); }
