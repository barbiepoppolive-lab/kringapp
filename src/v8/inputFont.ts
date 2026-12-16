/**
 * 5 Dec (overnight iPhone QA #2, #3, #6): iPhone Safari zooms the whole page in when a member taps a text box whose text is
 * smaller than 16 px (email, chat, Help, People search, opening question …). Every typing box gets at least 16 px on touch
 * phones, and the box keeps its old height (the padding / height take up the difference), so the screen looks the same and
 * never zooms. No maximum-scale=1 trick: members can still pinch-zoom the app.
 *  - runs once for every box on screen and for every box added later (sheets, lazy parts), and again on the first touch
 *  - boxes already at 16 px or more (the code box, the caption box) are left exactly as they are
 */
const TEXTLIKE = /^(text|email|search|tel|url|password|number|date|datetime-local|month|time|week|)$/;
export const MIN_INPUT_PX = 16;

type Box = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;
function isBox(el: Element | null): el is Box {
  if (!el) return false;
  const t = el.tagName;
  if (t === 'TEXTAREA' || t === 'SELECT') return true;
  return t === 'INPUT' && TEXTLIKE.test(((el as HTMLInputElement).getAttribute('type') || '').toLowerCase());
}
const px = (v: string) => parseFloat(v) || 0;

/** raise one box to 16 px; returns true when it changed */
export function fixInputFont(el: Element, win: Window = window, hidden?: (el: Element) => void): boolean {
  if (!isBox(el) || (el as HTMLElement).dataset.kfs === '1') return false;
  const cs = win.getComputedStyle(el);
  const fs = px(cs.fontSize);
  if (!fs || fs >= MIN_INPUT_PX - 0.01) return false;
  const h0 = (el as HTMLElement).getBoundingClientRect().height;
  if (!(h0 > 0) && el.tagName !== 'TEXTAREA') { hidden?.(el); return false; }   // not laid out yet (closed sheet): fixed once it shows
  (el as HTMLElement).dataset.kfs = '1';
  el.style.setProperty('font-size', `${MIN_INPUT_PX}px`, 'important');
  if (el.tagName === 'TEXTAREA') return true;   // textareas grow with their text anyway
  const h1 = (el as HTMLElement).getBoundingClientRect().height;
  if (h1 <= h0 + 0.5) return true;
  // keep the box the same height: border-box → the old height; content-box → the old content height
  const pad = px(cs.paddingTop) + px(cs.paddingBottom) + px(cs.borderTopWidth) + px(cs.borderBottomWidth);
  const h = cs.boxSizing === 'border-box' ? h0 : Math.max(0, h0 - pad);
  el.style.setProperty('height', `${h}px`, 'important');
  el.style.setProperty('line-height', 'normal');
  return true;
}

export function installInputFont(win: Window = window): () => void {
  const doc = win.document;
  const touch = (win.navigator?.maxTouchPoints || 0) > 0 || !!win.matchMedia?.('(pointer: coarse)').matches;
  if (!touch || typeof MutationObserver === 'undefined') return () => undefined;
  const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver((es) => { for (const e of es) if (e.contentRect.height > 0 || (e.target as HTMLElement).offsetHeight > 0) { ro?.unobserve(e.target); fixInputFont(e.target, win); } }) : null;
  const later = (el: Element) => ro?.observe(el);
  const scan = (root: ParentNode) => {
    if ((root as Element).tagName && isBox(root as Element)) fixInputFont(root as Element, win, later);
    root.querySelectorAll?.('input, textarea, select').forEach((e) => { fixInputFont(e, win, later); });
  };
  let queued = false;
  const pending = new Set<ParentNode>();
  const flush = () => { queued = false; pending.forEach((n) => { if ((n as Node).isConnected) scan(n); }); pending.clear(); };
  const mo = new MutationObserver((list) => {
    for (const m of list) m.addedNodes.forEach((n) => { if (n.nodeType === 1) pending.add(n as Element); });
    if (pending.size && !queued) { queued = true; win.requestAnimationFrame(flush); }
  });
  mo.observe(doc.body, { childList: true, subtree: true });
  scan(doc);
  // safety net: the touch that focuses a box comes before the focus, so a box styled later is fixed before Safari decides to zoom
  const onTouch = (e: Event) => { const t = e.target as Element | null; if (isBox(t)) fixInputFont(t, win); };
  win.addEventListener('touchstart', onTouch, { capture: true, passive: true });
  win.addEventListener('focusin', onTouch, { capture: true });
  return () => { mo.disconnect(); ro?.disconnect(); win.removeEventListener('touchstart', onTouch, { capture: true }); win.removeEventListener('focusin', onTouch, { capture: true }); };
}
