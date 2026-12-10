import { describe, expect, it } from 'vitest';
import postcss from 'postcss';
import tf from '../../scripts/postcss-touchfit.cjs';

const run = (css: string) => postcss([(tf as unknown as () => postcss.Plugin)()]).process(css, { from: '/x/src/v8/a.css' }).css;
const { fixUnits, isWideQuery, smallQueryClass } = tf as unknown as {
  fixUnits: (v: string) => string | null; isWideQuery: (p: string) => boolean; smallQueryClass: (p: string) => string | null;
};

describe('postcss-touchfit: phones in "Desktop site" mode get the full-width app', () => {
  it('viewport units are divided by --krz (unset = 1, so nothing changes elsewhere)', () => {
    expect(fixUnits('100dvh')).toBe('calc(100dvh / var(--krz, 1))');
    expect(fixUnits('calc(100vh - 20px)')).toBe('calc(calc(100vh / var(--krz, 1)) - 20px)');
    expect(fixUnits('min(50vw,210px)')).toBe('min(calc(50vw / var(--krz, 1)),210px)');
    expect(fixUnits('translateY(-.5vh)')).toBe('translateY(calc(-.5vh / var(--krz, 1)))');
    expect(fixUnits('12px')).toBeNull();
    expect(fixUnits('url(/a/100vh.png)')).toBeNull();
    expect(fixUnits('var(--kx-vh)')).toBeNull();
  });
  it('computer-size rules only fire without kr-touchfit, with no extra specificity', () => {
    expect(isWideQuery('(min-width: 600px)')).toBe(true);
    expect(isWideQuery('(min-width: 360px)')).toBe(false);
    const out = run('@media (min-width:600px){.a{color:red}html.rv7 .b{color:blue}}');
    expect(out).toContain(':where(html:not(.kr-touchfit)) .a');
    expect(out).toContain('html:where(:not(.kr-touchfit)).rv7 .b');
  });
  it('small-phone rules are copied under the size classes index.html sets', () => {
    expect(smallQueryClass('(max-width: 360px)')).toBe('kr-mw-360');
    expect(smallQueryClass('(max-height: 700px)')).toBe('kr-mh-700');
    expect(smallQueryClass('(max-width: 361px)')).toBeNull();
    expect(smallQueryClass('(orientation: landscape) and (max-height: 500px)')).toBeNull();
    const out = run('.a{top:1px}@media (max-width: 360px){.a{top:2px}}');
    expect(out).toMatch(/@media \(max-width: 360px\)\{\.a\{top:2px\}\}\s*:where\(html\.kr-mw-360\) \.a\{top:2px\}/);
  });
});
