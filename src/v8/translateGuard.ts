/**
 * 1 Dec: browser page-translate (Chrome / Chrome iOS / Edge) swaps React's text nodes for <font> tags. React then calls
 * removeChild / insertBefore on nodes that are no longer where it left them and throws NotFoundError ("Something went wrong").
 * index.html already says translate="no" + <meta name="google" content="notranslate">; this is the safety net for a browser
 * that translates anyway (react#11538): when the node is not a child of this parent, skip quietly instead of crashing.
 */
export function installTranslateGuard(): void {
  if (typeof Node !== 'function' || !Node.prototype) return;
  const p = Node.prototype as Node & { __kringTG?: boolean };
  if (p.__kringTG) return;
  p.__kringTG = true;
  const origRemove = p.removeChild;
  p.removeChild = function <T extends Node>(this: Node, child: T): T {
    if (child.parentNode !== this) return child;
    return origRemove.call(this, child) as T;
  };
  const origInsert = p.insertBefore;
  p.insertBefore = function <T extends Node>(this: Node, node: T, ref: Node | null): T {
    if (ref && ref.parentNode !== this) return origInsert.call(this, node, null) as T;
    return origInsert.call(this, node, ref) as T;
  };
  // 8 Dec waves: 30 "The object can not be found here" events came after the first guard: replaceChild had the same hole
  const origReplace = p.replaceChild;
  p.replaceChild = function <T extends Node>(this: Node, node: Node, old: T): T {
    if (old.parentNode !== this) return old;
    return origReplace.call(this, node, old) as T;
  };
  // and every element React mounts text into says translate="no" (some Chrome / Safari builds ignore the <html> flag)
  try {
    for (const el of [document.body, document.getElementById('root')]) if (el) { el.setAttribute('translate', 'no'); el.classList.add('notranslate'); }
  } catch { /* no DOM */ }
}
