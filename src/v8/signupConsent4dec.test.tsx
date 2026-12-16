/** Founder 4 Dec 17:27: (1) ONE consent line in sign-up ("I agree to Kring's rules and policies", rules → /rules/, policies → /privacy.html)
 *  instead of the face-check and say-hi ticks, still required; (2) card step: photo first — the line says so, Add photo pulses, Create waits. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/react';
import fs from 'node:fs';
import path from 'node:path';

const liveMock = vi.hoisted(() => ({ v5SaveCard: vi.fn(), v5AcceptTerms: vi.fn(), v5SetIgHandle: vi.fn(), v5CompressImage: vi.fn(async () => 'data:image/jpeg;base64,xx') }));
vi.mock('./v5Face', async (orig) => ({ ...(await orig<typeof import('./v5Face')>()), checkProfilePhoto: vi.fn(async () => 'ok') }));
vi.mock('./v5Live', async (orig) => ({ ...(await orig<typeof import('./v5Live')>()), ...liveMock }));
import { V5MintSheet } from './V5KxCard';
import { FirstHelloSheet } from './onbV2';
import { RulesPolicyText, cardLine } from './onbFun';
import { KX_L, V5_L } from './v5Strings';

const L = (en: string) => en;
const Lf = (en: string, a: string, b = '') => en.replace('{0}', a).replace('{1}', b);
const TH = (en: string) => V5_L.th[en] || KX_L.th[en] || en;
beforeEach(() => { for (const k of Object.values(liveMock)) k.mockReset(); liveMock.v5CompressImage.mockResolvedValue('data:image/jpeg;base64,xx'); });
afterEach(() => cleanup());

describe('one consent line', () => {
  it('EN / TH wording and links', () => {
    const en = render(<RulesPolicyText lang="en" />);
    expect(en.container.textContent).toBe('I agree to Kring’s rules and policies');
    expect(en.container.querySelector('#rpRules')!.getAttribute('href')).toBe('/rules/');
    expect(en.container.querySelector('#rpPolicies')!.getAttribute('href')).toBe('/privacy.html');
    en.unmount();
    const th = render(<RulesPolicyText lang="th" />);
    expect(th.container.textContent).toBe('ฉันยอมรับกติกาและนโยบายของกริ๊ง!');
    expect(th.container.querySelector('#rpRules')!.textContent).toBe('กติกา');
    expect(th.container.querySelector('#rpPolicies')!.textContent).toBe('นโยบาย');
  });
  it('say-hi sheet: the old selfie line is gone, the new line is there and still required', () => {
    for (const lang of ['en', 'th']) {
      const go = vi.fn();
      const { container, unmount } = render(<FirstHelloSheet lang={lang} L={lang === 'th' ? TH : L} name="Jaaaa" photo={null} body="Hi" verified={false} aws onGo={go} onLater={() => {}} />);
      const txt = container.textContent || '';
      expect(txt).not.toMatch(/Use my selfie|ยินยอมให้กริ๊งใช้เซลฟี่/);
      expect(txt).toContain(lang === 'th' ? 'ฉันยอมรับกติกาและนโยบายของกริ๊ง!' : 'I agree to Kring’s rules and policies');
      expect((container.querySelector('#fhGo') as HTMLButtonElement).disabled).toBe(true);
      fireEvent.click(container.querySelector('#fhAgree')!);
      expect((container.querySelector('#fhGo') as HTMLButtonElement).disabled).toBe(false);
      unmount();
    }
  });
  it('face check screens use the new line, never "I agree that Kring uses my face this way"', () => {
    for (const f of ['V5VerifyAws.tsx', 'V5Verify.tsx', 'onbV2.tsx']) {
      const s = fs.readFileSync(path.join(__dirname, f), 'utf8');
      expect(s, f).not.toMatch(/L\('I agree that Kring uses my face this way'\)|\{p\.t\.hiTick\}/);
      expect(s, f).toMatch(/<RulesPolicyText /);
    }
  });
});

describe('card step: photo first', () => {
  it('the line after the name asks for the photo first (EN / TH)', () => {
    expect(cardLine('en', 'Mali', false)).toBe('Nice to meet you, Mali 👋 Now add your photo first');
    expect(cardLine('th', 'มะลิ', false)).toBe('ยินดีที่ได้รู้จัก มะลิ 👋 เพิ่มรูปของคุณก่อนเลย');
  });
  it('Create waits greyed ("Add your photo first") and Add photo pulses until a photo is in', async () => {
    render(<V5MintSheet L={L} Lf={Lf} card={null} uiLang="en" greet onSaved={() => undefined} onClose={() => undefined} toast={() => undefined} onAfter={() => undefined} />);
    const btn = () => document.getElementById('v5SaveCard') as HTMLButtonElement;
    expect(btn().getAttribute('aria-disabled')).toBe('true');   // 4 Dec (audit bug 11): greyed, but a tap nudges the photo spot
    expect(btn().textContent).toBe('Add your photo first');
    fireEvent.click(btn());
    expect(document.getElementById('kxPhotoNudge')!.textContent).toBe('Add a photo where your face is clearly visible.');
    expect(document.getElementById('kxAddPhoto')!.className).not.toContain('jf-pulse');
    fireEvent.change(document.getElementById('v5Name')!, { target: { value: 'Mali' } });
    expect(document.getElementById('cardFun')!.textContent).toBe('Nice to meet you, Mali 👋 Now add your photo first');
    expect(document.getElementById('kxAddPhoto')!.className).toContain('jf-pulse');
    const input = document.querySelector('#kxAddPhoto input[type=file]') as HTMLInputElement;
    fireEvent.change(input, { target: { files: [new File(['x'], 'me.jpg', { type: 'image/jpeg' })] } });
    await vi.waitFor(() => expect(btn().getAttribute('aria-disabled')).toBeNull());
    expect(btn().textContent).not.toBe('Add your photo first');
    expect(document.getElementById('kxAddPhoto')).toBeNull();
  });
  it('Thai: the waiting button says เพิ่มรูปของคุณก่อน', () => {
    render(<V5MintSheet L={TH} Lf={Lf} card={null} uiLang="th" greet onSaved={() => undefined} onClose={() => undefined} toast={() => undefined} onAfter={() => undefined} />);
    expect((document.getElementById('v5SaveCard') as HTMLButtonElement).textContent).toBe('เพิ่มรูปของคุณก่อน');
  });
});
