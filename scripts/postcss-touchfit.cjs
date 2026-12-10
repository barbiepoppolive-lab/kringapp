/**
 * 10 Dec "Desktop site" fix (touch-fit). Chrome on Android with "Desktop site" ticked (and iPhone Safari "Request Desktop
 * Website") ignores <meta name="viewport"> and lays the page out 980px wide, so the app's 480px column sat thin and tiny in the
 * middle of the phone. index.html then zooms the page (html.kr-touchfit, `zoom: Z`, --krz = Z) so the app fills the phone again.
 * Under CSS zoom three things need help, done here at build time:
 *  1. viewport units (vh, dvh, vw, ...) are multiplied by the zoom → every one becomes calc(<n><unit> / var(--krz, 1)).
 *     --krz is unset (= 1) for everyone else, so nothing changes for normal phones and computers.
 *  2. "computer screen" rules (@media (min-width >= 480px)) must not fire on that phone → their selectors are put under
 *     :where(html:not(.kr-touchfit)) (zero specificity, so on computers they win and lose exactly as before).
 *  3. small-phone rules (@media (max-width: Npx) / (max-height: Npx)) are copied as `:where(html.kr-mw-N) …` / `kr-mh-N` rules;
 *     index.html sets those classes from the phone's real size, only in touch-fit mode.
 * Pure helpers are unit-tested in src/v8/postcssTouchfit.test.ts.
 */
const UNIT_RE = /(^|[^\w.#-])(-?(?:\d+\.?\d*|\.\d+))(dvh|svh|lvh|vh|dvw|svw|lvw|vw|dvmin|dvmax|svmin|svmax|lvmin|lvmax|vmin|vmax|vi|vb)(?![\w-])/g;
/** widths / heights index.html sets classes for (keep in step with KR_TF_W / KR_TF_H there) */
const TF_W = [320, 330, 340, 350, 359, 360, 370, 374, 375, 379, 380, 390, 400, 414, 420, 430, 480, 520];
const TF_H = [480, 500, 520, 560, 600, 640, 660, 680, 700, 720, 740, 760, 780, 800, 820];

/** viewport units → divided by the touch-fit zoom; null when the value has none */
function fixUnits(v) {
  if (!v || /url\(/i.test(v) || !/v(h|w|min|max|i|b)\b/.test(v)) return null;
  let hit = false;
  const out = v.replace(UNIT_RE, (m, pre, n, u) => { hit = true; return `${pre}calc(${n}${u} / var(--krz, 1))`; });
  return hit ? out : null;
}
/** a desktop-size rule: any (min-width: N) with N >= 480 */
function isWideQuery(params) {
  const m = String(params).match(/min-width\s*:\s*(\d+(?:\.\d+)?)px/i);
  return !!m && Number(m[1]) >= 480;
}
/** `(max-width: Npx)` or `(max-height: Npx)` alone (screen/all allowed) → class name, else null */
function smallQueryClass(params) {
  const p = String(params).trim().replace(/^(only\s+)?(screen|all)\s+and\s+/i, '');
  const m = p.match(/^\(\s*max-(width|height)\s*:\s*(\d+(?:\.\d+)?)px\s*\)$/i);
  if (!m) return null;
  const n = Number(m[2]), w = /width/i.test(m[1]);
  if (!(w ? TF_W : TF_H).includes(n)) return null;
  return `kr-m${w ? 'w' : 'h'}-${n}`;
}
/** put each selector under the html condition `cond` (e.g. ':not(.kr-touchfit)' or '.kr-mw-360') without adding specificity */
const scopeSel = (sel, cond) => sel.map((s) => {
  const t = s.trim();
  if (/^(:root|html)$/.test(t)) return `${t}:where(${cond})`;
  if (/^(html|:root)[.:\[\s>~+]/.test(t)) return t.replace(/^(html|:root)/, (h) => `${h}:where(${cond})`);
  return `:where(html${cond}) ${t}`;
}).join(', ');

function plugin() {
  return {
    postcssPlugin: 'kring-touchfit',
    OnceExit(root) {
      root.walkDecls((d) => { const v = fixUnits(d.value); if (v) d.value = v; });
      const copies = [];
      root.walkAtRules('media', (at) => {
        if (isWideQuery(at.params)) {
          at.walkRules((r) => {
            if (r.parent && r.parent.type === 'atrule' && /keyframes/i.test(r.parent.name)) return;
            r.selector = scopeSel(r.selectors, ':not(.kr-touchfit)');
          });
          return;
        }
        const cls = smallQueryClass(at.params);
        if (!cls || at.parent.type !== 'root') return;
        const rules = [];
        at.each((n) => { if (n.type === 'rule') rules.push(n.clone({ selector: scopeSel(n.selectors, `.${cls}`) })); });
        if (rules.length) copies.push([at, rules]);
      });
      for (const [at, rules] of copies) { let after = at; for (const r of rules) { after.after(r); after = r; } }
    },
  };
}
plugin.postcss = true;
module.exports = plugin;
module.exports.fixUnits = fixUnits;
module.exports.isWideQuery = isWideQuery;
module.exports.smallQueryClass = smallQueryClass;
module.exports.scopeSel = scopeSel;
module.exports.TF_W = TF_W;
module.exports.TF_H = TF_H;
