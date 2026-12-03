import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { InviteWelcome, inviterShort } from './V5InviteWelcome';

const inv = { name: '$Jasmines$🌟', photo: null };
describe('host-of-the-week landing (3 Dec)', () => {
  it('cleans symbols from a display name', () => { expect(inviterShort('$Jasmines$🌟')).toBe('Jasmines'); });
  it('EN: headline, prize line and duo line; no face-scan talk', () => {
    const { container } = render(<InviteWelcome lang="en" inviter={inv} faces={[]} onLook={() => undefined} onFallback={() => undefined} host={{ video: null, poster: null }} />);
    const t = container.textContent || '';
    expect(t).toContain('Jasmines invites you to Kring'); expect(t).toContain('Weekly prizes up to ฿1,200 · free');
    expect(t).toContain('You + Jasmines: 3-day duo streak. Both of you earn Rings.'); expect(t.toLowerCase()).not.toContain('face');
  });
  it('TH: headline, prize line and duo line', () => {
    const { container } = render(<InviteWelcome lang="th" inviter={inv} faces={[]} onLook={() => undefined} onFallback={() => undefined} host={{ video: null, poster: null }} />);
    const t = container.textContent || '';
    expect(t).toContain('Jasmines ชวนคุณมาเล่นกริ๊ง!'); expect(t).toContain('ลุ้นรางวัลทุกสัปดาห์ สูงสุด ฿1,200 · ฟรี'); expect(t).toContain('คุณกับ Jasmines: สตรีคคู่ 3 วัน ได้ Rings ทั้งคู่'); expect(t).not.toContain('สแกนหน้า');
  });
});
