import { describe, expect, it } from 'vitest';
import postcss from 'postcss';
// eslint-disable-next-line @typescript-eslint/no-var-requires
import rv7 from '../../scripts/postcss-rv7.cjs';

const run = (css: string, from = '/x/src/v8/kx.css') => postcss([(rv7 as unknown as () => postcss.Plugin)()]).process(css, { from }).css;

describe('postcss-rv7: no gold / yellow / green / borders under html.rv7', () => {
  const { mapColours, dropRings } = rv7 as unknown as { mapColours: (v: string) => string | null; dropRings: (v: string) => string | null };
  it('gold, amber, orange → Kring pink; green → Kring blue; LINE green, greys, blue and pink stay', () => {
    expect(mapColours('#D8B477')).toBe('#ff7ac0');
    expect(mapColours('#c98b1e')).toBe('#e25aa8');
    expect(mapColours('rgba(255,211,107,.6)')).toBe('rgba(255, 122, 192, .6)');
    expect(mapColours('#22c55e')).toBe('#6d6cff');
    expect(mapColours('#F0D7A4')).toBe('#ff7ac0');   // pale gold (Me "Win up to")
    expect(mapColours('#ffe9b0')).toBe('#ff7ac0');
    expect(mapColours('#ffd6c0')).toBeNull();          // peach stays
    expect(mapColours('#fff7ec')).toBeNull();          // cream stays
    expect(mapColours("url(\"data:image/svg+xml,%3Ccircle stroke='%23ffd36b'/%3E\")")).toBe("url(\"data:image/svg+xml,%3Ccircle stroke='%23ff7ac0'/%3E\")");   // SVG data URI gold
    expect(mapColours("url(data:image/svg+xml,%3Csvg fill='%23ffffff'/%3E)")).toBeNull();
    expect(mapColours('#06C755')).toBeNull();
    expect(mapColours('#ffffff')).toBeNull();
    expect(mapColours('#6d6cff')).toBeNull();
    expect(mapColours('#e25aa8')).toBeNull();
    expect(mapColours('rgba(0,0,0,.4)')).toBeNull();
  });
  it('hairline ring shadows go, real shadows stay', () => {
    expect(dropRings('inset 0 0 0 1px var(--kx-ln)')).toBe('none');
    expect(dropRings('inset 0 0 0 2px #fff, 0 0 16px rgba(255,79,216,.4)')).toBe('0 0 16px rgba(255,79,216,.4)');
    expect(dropRings('0 8px 20px rgba(0,0,0,.4)')).toBeNull();
  });
  it('adds a scoped copy after the rule, never changes the original', () => {
    const out = run('.a .b { color: #D8B477; border: 1px solid rgba(255,255,255,.1); padding: 4px }');
    expect(out).toContain('.a .b { color: #D8B477; border: 1px solid rgba(255,255,255,.1); padding: 4px }');
    expect(out).toMatch(/html\.rv7 \.a \.b \{\s*color: #ff7ac0;\s*border-color: transparent !important\s*\}/);
  });
  it(':root variables move to html.rv7; spinners keep their border; other folders and revamp7.css are left alone', () => {
    expect(run(':root { --gold: #D8B477 }')).toContain('html.rv7 { --gold: #ff7ac0 }');
    expect(run('.spin { border: 3px solid #fff; border-top-color: #e25aa8 }')).not.toContain('html.rv7');
    expect(run('.x { color: #D8B477 }', '/x/src/v6/a.css')).not.toContain('html.rv7');
    expect(run('.x { color: #D8B477 }', '/x/src/v8/revamp7.css')).not.toContain('html.rv7 .x');
  });
});
