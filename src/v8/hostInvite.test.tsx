import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { InviteWelcome, inviterShort } from './V5InviteWelcome';

const inv = { name: '$Jasmines$🌟', photo: null };
describe('host-of-the-week landing (3 Dec)', () => {
  it('cleans symbols from a display name', () => { expect(inviterShort('$Jasmines$🌟')).toBe('Jasmines'); });
  it('EN: headline, prize line and duo line; no face-scan talk', () => {
    const { container } = render(<InviteWelcome lang="en" inviter={inv} faces={[]} onLook={() => undefined} onFallback={() => undefined} host={{ video: null, poster: null }} />);
    const t = container.textContent || '';
    expect(t).toContain('Jasmines invited you'); expect(t).toContain('Find your Bangkok twin'); expect(t).toContain('Win up to ฿1,600 every week · free');
    expect(t.toLowerCase()).not.toContain('face');
  });
  it('TH: headline, prize line and duo line', () => {
    const { container } = render(<InviteWelcome lang="th" inviter={inv} faces={[]} onLook={() => undefined} onFallback={() => undefined} host={{ video: null, poster: null }} />);
    const t = container.textContent || '';
    expect(t).toContain('Jasmines ชวนคุณมา'); expect(t).toContain('หาแฝดกรุงเทพฯ ของคุณ'); expect(t).toContain('ลุ้นรางวัลสูงสุด ฿1,600 ทุกสัปดาห์ · ฟรี'); expect(t).not.toContain('สแกนหน้า');
  });
});
