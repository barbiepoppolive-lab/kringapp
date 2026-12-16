/**
 * 15 Dec 2026 fix 9: ปลดล็อก ("unlock") and ลุ้น ("try your luck") never appear in a member-facing string anywhere in src/.
 * Allowed: the banned-word guard lists themselves and code comments that name the rule.
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = path.resolve(__dirname, '..');
const BAD = /ปลดล็อก|ลุ้น/;
const ZH_UNLOCK = /解锁/;
function* walk(d: string): Generator<string> {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) { if (e.name !== 'node_modules' && e.name !== '__fixtures__') yield* walk(p); }
    else if (/\.(ts|tsx|json|js)$/.test(e.name) && !/\.test\./.test(e.name)) yield p;
  }
}
/** a guard list or a comment that names the rule */
const allowed = (line: string) => /^\s*(\*|\/\/|\/\*)/.test(line) || /BANNED|'ลุ้น', '(ทัวร์|ไกด์)'|'temples', 'ลุ้น'/.test(line);

describe('fix 9: banned Thai words', () => {
  it('no ปลดล็อก / ลุ้น in any string under src/', () => {
    const hits: string[] = [];
    for (const f of walk(ROOT)) {
      fs.readFileSync(f, 'utf8').split('\n').forEach((l, i) => { if (BAD.test(l) && !allowed(l)) hits.push(`${path.relative(ROOT, f)}:${i + 1}`); });
    }
    expect(hits).toEqual([]);
  });
  it('the Kring v8 app has no Chinese "unlock" (解锁) left', () => {
    const hits: string[] = [];
    for (const f of walk(path.join(ROOT, 'v8'))) fs.readFileSync(f, 'utf8').split('\n').forEach((l, i) => { if (ZH_UNLOCK.test(l) && !allowed(l)) hits.push(`${path.relative(ROOT, f)}:${i + 1}`); });
    expect(hits).toEqual([]);
  });
});
