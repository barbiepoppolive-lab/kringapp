import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { InviteWelcome, inviterShort } from './V5InviteWelcome';

const inv = { name: '$Jasmines$🌟', photo: null };
describe('host-of-the-week landing (3 Dec)', () => {
  it('cleans symbols from a display name', () => { expect(inviterShort('$Jasmines$🌟')).toBe('Jasmines'); });
  it('EN: headline, prize line and duo line; no face-scan talk', () => {
    const { container } = render(<InviteWelcome lang="en" inviter={inv} faces={[]} onLook={() => undefined} onFallback={() => undefined} host={{ video: null, poster: null }} />);
    const t = container.textContent || '';
    expect(t).toContain('Jasmines invited you'); expect(t).toContain('Find your Kring twin'); expect(t).toContain('Win up to ฿150 every day · free');   // 15 Dec: a first visit already speaks the daily race
    expect(t.toLowerCase()).not.toContain('face');
  });
  it('TH: headline, prize line and duo line', () => {
    const { container } = render(<InviteWelcome lang="th" inviter={inv} faces={[]} onLook={() => undefined} onFallback={() => undefined} host={{ video: null, poster: null }} />);
    const t = container.textContent || '';
    expect(t).toContain('Jasmines ชวนคุณมา'); expect(t).toContain('หาแฝดกริ๊งของคุณ'); expect(t).toContain('รับสูงสุด ฿150 ทุกวัน · ฟรี'); expect(t).not.toContain('สแกนหน้า');
  });
});
