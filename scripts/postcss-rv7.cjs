/**
 * Revamp 7 Dec (SPEC §1): colours ONLY night black/navy, Kring blue #6d6cff, Kring pink #e25aa8, white; no gold, yellow, orange or
 * green UI (LINE green stays); no borders or outlines on boxes. The app has ~400 hand-picked gold/amber/green colours across its v8
 * stylesheets, so instead of editing each one, this build step copies every v8 rule that uses such a colour (or draws a box border /
 * outline) into an extra rule scoped under `html.rv7` with the colour mapped to the Kring palette (border → transparent, so nothing
 * moves). With the switch off (no .rv7 class) the extra rules never match: the app looks exactly as before.
 * Pure function `mapColours` is unit-tested in src/v8/postcssRv7.test.ts.
 */
const LINE_GREENS = new Set(['06c755', '00b900', '00c300', '06c655', '00b300']);
const PINK = [226, 90, 168], PINK_L = [255, 122, 192], BLUE = [109, 108, 255], BLUE_L = [156, 155, 255];

function classify(r, g, b) {
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  if (max - min < 40) return null;                                  // greys / white / black
  // gold, yellow, amber, orange: red high, blue low
  // (audit 6 Dec: pale golds such as #F0D7A4 / #ffe9b0 on Me and Rewards slipped through at r-b >= 80; 60 catches them, peach/skin stays)
  if (r >= 170 && g >= 90 && b <= 185 && r - b >= 60 && g - b >= 25 && r >= g) return 'warm';
  // green: green clearly highest
  if (g >= 120 && g - r >= 50 && g - b >= 30) return 'green';
  return null;
}
function pick(kind, r, g, b) {
  const light = (r + g + b) / 3 > 150;
  if (kind === 'warm') return light ? PINK_L : PINK;
  return light ? BLUE_L : BLUE;
}
const hex2 = (n) => n.toString(16).padStart(2, '0');
/** split a CSS list at top-level commas */
function splitTop(v) { const out = []; let d = 0, cur = ''; for (const c of v) { if (c === '(') d++; if (c === ')') d--; if (c === ',' && d === 0) { out.push(cur); cur = ''; } else cur += c; } if (cur.trim()) out.push(cur); return out; }
/** box-shadow without its hairline rings (`inset 0 0 0 1px …` / `0 0 0 2px …` = an outline drawn with a shadow); null when none */
function dropRings(value) {
  const parts = splitTop(String(value));
  const keep = parts.filter((l) => !/^\s*(inset\s+)?0(px)?\s+0(px)?\s+0(px)?\s+[\d.]+px\b/i.test(l.trim()));
  if (keep.length === parts.length) return null;
  return keep.length ? keep.map((x) => x.trim()).join(', ') : 'none';
}
/** replace every gold/amber/orange/green colour token in a CSS value; returns null when nothing changed */
function mapColours(value) {
  let hit = false;
  let out = value.replace(/#([0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})\b/g, (m, h) => {
    let s = h.toLowerCase();
    if (LINE_GREENS.has(s.slice(0, 6))) return m;
    if (s.length <= 4) s = s.split('').map((c) => c + c).join('');
    const r = parseInt(s.slice(0, 2), 16), g = parseInt(s.slice(2, 4), 16), b = parseInt(s.slice(4, 6), 16);
    const k = classify(r, g, b); if (!k) return m;
    hit = true; const [R, G, B] = pick(k, r, g, b);
    return '#' + hex2(R) + hex2(G) + hex2(B) + (s.length === 8 ? s.slice(6, 8) : '');
  });
  // audit 6 Dec: colours inside url-encoded SVG data URIs (%23rrggbb), e.g. the gold ring of the Rewards "33" mark
  out = out.replace(/%23([0-9a-fA-F]{6}|[0-9a-fA-F]{3})(?![0-9a-fA-F])/g, (m, h) => {
    let s = h.toLowerCase();
    if (LINE_GREENS.has(s)) return m;
    if (s.length === 3) s = s.split('').map((c) => c + c).join('');
    const r = parseInt(s.slice(0, 2), 16), g = parseInt(s.slice(2, 4), 16), b = parseInt(s.slice(4, 6), 16);
    const k = classify(r, g, b); if (!k) return m;
    hit = true; const [R, G, B] = pick(k, r, g, b);
    return '%23' + hex2(R) + hex2(G) + hex2(B);
  });
  out = out.replace(/rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)\s*(?:[,/]\s*([\d.]+%?))?\s*\)/g, (m, r, g, b, a) => {
    const k = classify(+r, +g, +b); if (!k) return m;
    if (LINE_GREENS.has(hex2(+r) + hex2(+g) + hex2(+b))) return m;
    hit = true; const [R, G, B] = pick(k, +r, +g, +b);
    return a !== undefined ? `rgba(${R}, ${G}, ${B}, ${a})` : `rgb(${R}, ${G}, ${B})`;
  });
  return hit ? out : null;
}
const COLOUR_PROPS = /^(color|background|background-color|background-image|border(-top|-right|-bottom|-left)?(-color)?|outline(-color)?|box-shadow|text-shadow|fill|stroke|caret-color|text-decoration-color|filter|-webkit-text-fill-color|--.*)$/i;
const BORDER_PROPS = /^(border(-top|-right|-bottom|-left)?|border(-top|-right|-bottom|-left)?-color|border-color|outline|outline-color)$/i;
// never hide borders that draw something (spinners, rings, arrows, progress) or form fields
const KEEP_BORDER = /spin|load|ring|arrow|caret|tri|prog|wait|sk\b|sk-|input|textarea|select|kp-plus|play|dot|check|tick|radio|toggle|switch|knob|slider|range/i;

function plugin() {
  return {
    postcssPlugin: 'kring-rv7',
    Once(root, { result }) {
      const file = (root.source && root.source.input && root.source.input.file) || (result.opts && result.opts.from) || '';
      if (!/src[\\/]v8[\\/]/.test(file) || /(revamp7|balanced9)\.css$/.test(file)) return;
      const add = [];
      root.walkRules((rule) => {
        if (rule.parent && rule.parent.type === 'atrule' && /keyframes/i.test(rule.parent.name)) return;
        if (!rule.selector || /^\s*(html|:root)\b/.test(rule.selector) && !/\s/.test(rule.selector.trim())) { /* :root vars handled below */ }
        const decls = [];
        rule.each((d) => {
          if (d.type !== 'decl') return;
          const p = d.prop;
          if (/^box-shadow$/i.test(p) && !KEEP_BORDER.test(rule.selector)) {
            const r0 = dropRings(d.value);
            if (r0 !== null) { decls.push([p, r0 === 'none' ? 'none' : (mapColours(r0) || r0), d.important]); return; }
          }
          if (COLOUR_PROPS.test(p)) { const v = mapColours(d.value); if (v) { decls.push([p, v, d.important]); return; } }
          if (BORDER_PROPS.test(p) && !KEEP_BORDER.test(rule.selector)) {
            const v = String(d.value).trim();
            if (/^(none|0|0px|transparent|inherit|initial|unset)$/i.test(v) || /\b0px?\s+(solid|dashed)/.test(v)) return;
            if (/^outline/i.test(p)) decls.push(['outline', 'none', true]);
            else if (/-color$/i.test(p) || /^border-color$/i.test(p)) decls.push([p, 'transparent', true]);
            else decls.push([p + '-color', 'transparent', true]);
          }
        });
        if (!decls.length) return;
        const sel = rule.selectors.map((s) => {
          const t = s.trim();
          if (/^(:root|html)$/.test(t)) return 'html.rv7';
          if (/^html[.:\[]/.test(t)) return t.replace(/^html/, 'html.rv7');
          if (/^:root/.test(t)) return t.replace(/^:root/, 'html.rv7');
          return 'html.rv7 ' + t;
        }).join(', ');
        const nr = rule.clone({ selector: sel, nodes: [] });
        for (const [p, v, imp] of decls) nr.append({ prop: p, value: v, important: !!imp });
        add.push([rule, nr]);
      });
      for (const [r, nr] of add) r.after(nr);
    },
  };
}
plugin.postcss = true;
module.exports = plugin;
module.exports.mapColours = mapColours;
module.exports.classify = classify;
module.exports.dropRings = dropRings;
