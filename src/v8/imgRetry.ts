/**
 * Landing photos that come back (public fixes, 4 Dec 2026, visual audit bug 1).
 * On a flaky connection the landing's photos (hero skyline, This or That cards, the faces / Reels strip, the host's face) used to fail
 * once and stay broken for good: a broken-image icon, or a black hero. This helper, installed once at start:
 *  · hides a failed <img> inside the landing / This or That / say-hi screens (class kr-img-wait: the soft Bangkok gradient behind it
 *    shows instead, never the browser's broken-image icon) and tries it again with a growing wait (1.5 s, 3 s, 6 s … 30 s, 8 tries);
 *  · tries every waiting photo again at once when the phone comes back online, or the tab becomes visible again;
 *  · does the same for CSS background photos marked data-bg-src (the hero skyline, the strip tiles): it checks the photo loads and
 *    re-applies it when it does. Their inline style keeps a gradient layer under the photo, so a failed one is never black.
 * Nothing here changes what a tap does. data: URLs are never retried (they cannot fail on the network).
 */
import './imgRetry.css';

const SCOPE = '#inviteWelcome, #twinJoin, #totLand, #totTease, #totCard, #firstHello, .iw4, .t2, .toth, [data-img-retry]';
const MAX_TRIES = 8;
const waitMs = (n: number) => Math.min(30_000, 1500 * 2 ** Math.max(0, n - 1));

type Job = { tries: number; timer: number | null; base: string };
const imgJobs = new WeakMap<HTMLImageElement, Job>();
const waiting = new Set<HTMLImageElement>();
const bgJobs = new Map<string, { tries: number; timer: number | null; ok: boolean; els: Set<HTMLElement> }>();

/** the URL with a retry marker (so the browser does not hand back the cached failure) */
export function bustUrl(u: string, n: number): string {
  if (!u || /^(data|blob):/i.test(u)) return u;
  const clean = u.replace(/([?&])kr_r=\d+(&|$)/, (_m, a: string, b: string) => (b ? a : '')).replace(/[?&]$/, '');
  return `${clean}${clean.includes('?') ? '&' : '?'}kr_r=${n}`;
}

function inScope(el: Element): boolean { try { return !!el.closest(SCOPE); } catch { return false; } }

function retryImg(img: HTMLImageElement, now = false): void {
  const job = imgJobs.get(img);
  if (!job || !img.isConnected) { waiting.delete(img); return; }
  if (job.timer != null) { clearTimeout(job.timer); job.timer = null; }
  if (job.tries >= MAX_TRIES && !now) return;
  const go = () => { job.timer = null; job.tries++; img.src = bustUrl(job.base, job.tries); };
  if (now) go(); else job.timer = window.setTimeout(go, waitMs(job.tries + 1));
}

function onImgError(img: HTMLImageElement): void {
  const src = img.currentSrc || img.src || '';
  if (!src || /^(data|blob):/i.test(src)) { img.classList.add('kr-img-wait'); return; }
  let job = imgJobs.get(img);
  if (!job) { job = { tries: 0, timer: null, base: src }; imgJobs.set(img, job); }
  else if (!/[?&]kr_r=\d+/.test(src)) { job.base = src; job.tries = 0; }   // the component swapped in a different photo
  img.classList.add('kr-img-wait');
  waiting.add(img);
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return;   // waits for 'online'
  retryImg(img);
}

function onImgLoad(img: HTMLImageElement): void {
  if (!img.classList.contains('kr-img-wait')) return;
  img.classList.remove('kr-img-wait');
  waiting.delete(img);
  const job = imgJobs.get(img); if (job && job.timer != null) clearTimeout(job.timer);
  imgJobs.delete(img);
}

/** background photos: <el data-bg-src="url" style="background-image: url(url), <gradient>"> */
function bgCheck(url: string, now = false): void {
  const job = bgJobs.get(url);
  if (!job || job.ok) return;
  if (job.timer != null) { clearTimeout(job.timer); job.timer = null; }
  if (job.tries >= MAX_TRIES && !now) return;
  const run = () => {
    job.timer = null; job.tries++;
    const test = new Image();
    const u = job.tries === 1 ? url : bustUrl(url, job.tries);
    test.onload = () => {
      job.ok = true;
      if (u !== url) for (const el of job.els) {
        if (!el.isConnected) continue;
        const bi = el.style.backgroundImage || '';
        el.style.backgroundImage = bi.includes(url) ? bi.split(url).join(u) : `url('${u}')`;
      }
      for (const el of job.els) el.classList.remove('kr-bg-wait');
    };
    test.onerror = () => {
      for (const el of job.els) el.classList.add('kr-bg-wait');
      if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
      bgCheck(url);
    };
    test.src = u;
  };
  if (now || job.tries === 0) run(); else job.timer = window.setTimeout(run, waitMs(job.tries));
}

function scanBg(root: ParentNode = document): void {
  let els: NodeListOf<HTMLElement>;
  try { els = root.querySelectorAll<HTMLElement>('[data-bg-src]'); } catch { return; }
  els.forEach((el) => {
    const url = el.getAttribute('data-bg-src') || '';
    if (!url || /^(data|blob):/i.test(url)) return;
    let job = bgJobs.get(url);
    if (!job) { job = { tries: 0, timer: null, ok: false, els: new Set() }; bgJobs.set(url, job); }
    job.els.add(el);
    if (job.tries === 0) bgCheck(url);
  });
}

/** Broken photos that failed before this helper saw them (or while the tab slept) */
function scanBroken(): void {
  try {
    document.querySelectorAll<HTMLImageElement>('img').forEach((img) => {
      if (!img.complete || img.naturalWidth > 0 || !img.getAttribute('src') || !inScope(img)) return;
      onImgError(img);
    });
  } catch { /* ignore */ }
}

function retryAll(): void {
  scanBroken();
  for (const img of [...waiting]) retryImg(img, true);
  for (const [url, job] of bgJobs) if (!job.ok) bgCheck(url, true);
}

let installed = false;
export function installImgRetry(): void {
  if (installed || typeof document === 'undefined') return;
  installed = true;
  document.addEventListener('error', (e) => {
    const t = e.target as Element | null;
    if (t && t.tagName === 'IMG' && inScope(t)) onImgError(t as HTMLImageElement);
  }, true);
  document.addEventListener('load', (e) => {
    const t = e.target as Element | null;
    if (t && t.tagName === 'IMG') onImgLoad(t as HTMLImageElement);
  }, true);
  window.addEventListener('online', retryAll);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') retryAll(); });
  // new landing photos (data-bg-src) as React renders them
  try {
    const mo = new MutationObserver((list) => {
      for (const m of list) for (const n of m.addedNodes) if (n.nodeType === 1) {
        const el = n as HTMLElement;
        if (el.hasAttribute('data-bg-src')) scanBg(el.parentNode || document); else if (el.querySelector?.('[data-bg-src]')) scanBg(el);
      }
    });
    mo.observe(document.documentElement, { childList: true, subtree: true });
  } catch { /* old browser: the 'online' retry still works for <img> */ }
}

/** the offline banner's Retry: every waiting photo now */
export function retryImagesNow(): void { retryAll(); }

/** test hook */
export const __imgRetry = { retryAll, scanBg, waiting, bgJobs };
