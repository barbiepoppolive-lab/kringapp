import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { installTranslateGuard } from './translateGuard';

describe('page translate cannot crash the app (1 Dec)', () => {
  it('index.html opts out of browser translate', () => {
    const html = readFileSync('index.html', 'utf8');
    expect(html).toMatch(/<html lang="en" translate="no" class="notranslate">/);
    expect(html).toMatch(/<meta name="google" content="notranslate" \/>/);
  });
  it('removeChild / insertBefore on a node moved by translate do not throw', () => {
    installTranslateGuard();
    const a = document.createElement('div'); const b = document.createElement('div');
    const t = document.createTextNode('hi'); b.appendChild(t);   // translate moved the text into a <font>
    expect(() => a.removeChild(t)).not.toThrow();
    expect(t.parentNode).toBe(b);
    const n = document.createElement('span');
    expect(() => a.insertBefore(n, t)).not.toThrow();
    expect(n.parentNode).toBe(a);
    const c = document.createElement('i'); a.appendChild(c); a.removeChild(c);
    expect(c.parentNode).toBeNull();   // normal removes still work
  });
  it('replaceChild on a moved node does not throw (8 Dec) and body says translate=no', () => {
    installTranslateGuard();
    const a = document.createElement('div'); const b = document.createElement('div');
    const old = document.createElement('i'); b.appendChild(old);
    expect(() => a.replaceChild(document.createElement('p'), old)).not.toThrow();
    expect(old.parentNode).toBe(b);
    expect(document.body.getAttribute('translate')).toBe('no');
  });
});
