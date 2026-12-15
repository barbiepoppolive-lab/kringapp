import { describe, expect, it, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { FirstReelChip, ReelNudgeSheet, markReelNudgeSeen, setReelNudgeLater, shouldShowReelNudge, showFirstReelChip } from './V5ReelNudge';

describe('first-Reel nudge after the card is saved', () => {
  beforeEach(() => localStorage.clear());

  it('shows once per member, never to a member who already has a Reel', () => {
    expect(shouldShowReelNudge('u1', false)).toBe(true);
    markReelNudgeSeen('u1');
    expect(shouldShowReelNudge('u1', false)).toBe(false);
    expect(shouldShowReelNudge('u2', false)).toBe(true);   // per member
    expect(shouldShowReelNudge('u3', true)).toBe(false);
    expect(shouldShowReelNudge('', false)).toBe(false);
  });

  it('Later turns on the Me-tab chip until the member posts', () => {
    expect(showFirstReelChip('u1', false)).toBe(false);
    setReelNudgeLater('u1', true);
    expect(showFirstReelChip('u1', false)).toBe(true);
    expect(showFirstReelChip('u1', true)).toBe(false);     // posted: chip gone for good
    expect(showFirstReelChip('u1', false)).toBe(false);
  });

  it('has Post / Later / Rules, merit wording only, and calls back', () => {
    const onPost = vi.fn(); const onLater = vi.fn();
    render(<ReelNudgeSheet poster="/p.jpg" onPost={onPost} onLater={onLater} rules={{}} />);
    const txt = document.body.textContent || '';
    expect(txt).toContain('โพสต์รีลแรกไว้ก่อนเลย');
    expect(txt).toContain('ท็อป 8 แบ่งกัน ฿3,000');                  // audit P1-3: same ladder the server pays
    // 24 Nov audit: a Thai phone sees Thai ONLY — the English line under every Thai one is gone
    expect(txt).not.toMatch(/Top 8 share|Post a Reel|Later|Rules|Bang Pu/);
    expect(txt).not.toMatch(/Top 5|฿4,000|1 Dec|฿30/);
    expect(txt).not.toMatch(/lucky|draw|chance|ลุ้น|จับรางวัล|โชค/i);
    expect(screen.getByText('กติกา').getAttribute('href')).toBe('/rules/');
    fireEvent.click(screen.getByText('โพสต์รีล')); expect(onPost).toHaveBeenCalled();
    fireEvent.click(screen.getByText('ไว้ทีหลัง')); expect(onLater).toHaveBeenCalled();
  });

  it('an English phone sees English only, no Thai (audit P3-15)', () => {
    render(<ReelNudgeSheet poster="/p.jpg" onPost={() => {}} onLater={() => {}} rules={{}} lang="en" />);
    const txt = document.getElementById('sh-reelnudge')?.textContent || '';
    expect(txt).toContain('Post your first Reel now');
    expect(txt).toContain('Every week the Top 8 share ฿3,000');
    expect(txt).not.toMatch(/[\u0E01-\u0E3E\u0E40-\u0E7F]/);  // Thai letters (฿ U+0E3F is fine)
  });

  it('chip opens the post flow', () => {
    const onPost = vi.fn();
    render(<FirstReelChip onPost={onPost} />);
    fireEvent.click(screen.getByRole('button')); expect(onPost).toHaveBeenCalled();
  });
});

// 15 Dec: weekly prizes ended — under daily rules v2 the first-Reel sheet speaks the daily race (line + prize tile)
import { setD2ForTest as setD2Nudge } from './d2Switch';
import { render as renderNudge, act as actNudge } from '@testing-library/react';
import { ReelNudgeSheet as Nudge } from './V5ReelNudge';
describe('first-Reel sheet under daily rules v2', () => {
  it('shows the daily prize line and no weekly wording, one language', () => {
    actNudge(() => setD2Nudge(true));
    const en = renderNudge(<Nudge poster="p.jpg" onPost={() => {}} onLater={() => {}} lang="en" rules={{}} />);
    expect(en.container.querySelector('#rnPrize')!.textContent).toBe('Win up to ฿150 every day · 14 prizes daily');
    expect(en.container.textContent).not.toMatch(/week/i);
    expect(en.container.textContent).toContain('฿150 a day');
    en.unmount();
    const th = renderNudge(<Nudge poster="p.jpg" onPost={() => {}} onLater={() => {}} lang="th" rules={{}} />);
    expect(th.container.querySelector('#rnPrize')!.textContent).toBe('รับสูงสุด ฿150 ทุกวัน · 14 รางวัลทุกวัน');
    expect(th.container.textContent).not.toContain('สัปดาห์');
    th.unmount();
    actNudge(() => setD2Nudge(null));
  });
});
