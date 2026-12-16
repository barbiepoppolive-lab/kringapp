/**
 * 15 Dec 2026 fix 7: the pink "Win up to ฿150 every day · 14 prizes daily" line on Me opens the race.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { MeV2, type MeV2Props } from './MeV2';
import { setRv7ForTest } from './revamp7';
import { setD2ForTest } from './d2Switch';
import type { V5Profile } from './v5Live';

const p = { user_id: 'u1', first_name: 'Mint', photo: null, langs: ['TH'], bio: '', area: 'Bangkok', who: 'local', verified: true, ig_handle: null, interests: [],
  member_no: '00737', online: true, here: false, mine: true, level: null, followers: 3, following: 2, likes: 0, gifts: 0, i_follow: false, follows_me: false, reels: [] } as unknown as V5Profile;
const props = (o: Partial<MeV2Props> = {}): MeV2Props => ({
  lang: 'en', L: (s) => s, p, kx: null, week: null, tasks: null, reelsSlot: null,
  onPost: vi.fn(), onRanking: vi.fn(), onTasks: vi.fn(), onEdit: vi.fn(), onShare: vi.fn(), onCode: vi.fn(), onSettings: vi.fn(),
  onActivity: vi.fn(), onHelp: vi.fn(), onTraveller: vi.fn(), onFriends: vi.fn(), onSaved: vi.fn(), ...o,
});
afterEach(() => { cleanup(); setRv7ForTest(null); setD2ForTest(null); });

describe('fix 7: Me prize line opens the daily race', () => {
  it('EN: the line is a button with the daily wording; a tap opens the race (onRanking)', () => {
    setRv7ForTest(true); setD2ForTest(true);
    const pr = props();
    const { container } = render(<MeV2 {...pr} />);
    const b = container.querySelector<HTMLButtonElement>('#mePrizeLine')!;
    expect(b.tagName).toBe('BUTTON');
    expect(b.textContent).toContain('Win up to ฿150 every day · 14 prizes daily');
    fireEvent.click(b);
    expect(pr.onRanking).toHaveBeenCalledTimes(1);
    expect(pr.onPost).not.toHaveBeenCalled();
  });
  it('TH: same line in Thai only', () => {
    setRv7ForTest(true); setD2ForTest(true);
    const { container } = render(<MeV2 {...props({ lang: 'th' })} />);
    expect(container.querySelector('#mePrizeLine')!.textContent).toContain('รับสูงสุด ฿150 ทุกวัน · 14 รางวัลทุกวัน');
  });
});
