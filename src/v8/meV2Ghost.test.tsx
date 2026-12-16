// Ghost-mode leaderboard regression (founder 4 Dec 16:02: "The ghost account link seems to have died down. I can't see the leaderboard via that
// using Kring as ghost account mode."). Me v2 (merged into release-4dec today) sent every member who is not on this week's board to "Post a Reel".
// A ghost account (#117 via kringapp.com/ghost) is never on the board (the server leaves ghosts out, so week.me is null) and ghost mode refuses
// posting — so the board line led nowhere and the leaderboard could not be opened. A ghost must always land on the leaderboard.
import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { MeV2, meBoardAction, type MeV2Props } from './MeV2';
import type { V5Profile } from './v5Live';

const p = { user_id: 'g117', first_name: 'Barbie', photo: null, langs: ['EN'], bio: '', area: 'Bangkok', who: 'local', verified: true, ig_handle: null, interests: [],
  member_no: '00117', online: true, here: false, mine: true, level: null, followers: 3, following: 2, likes: 0, gifts: 0, i_follow: false, follows_me: false, reels: [] } as unknown as V5Profile;
const props = (o: Partial<MeV2Props> = {}): MeV2Props => ({
  lang: 'en', L: (s) => s, p, kx: null, week: null, tasks: null, reelsSlot: null,
  onPost: vi.fn(), onRanking: vi.fn(), onTasks: vi.fn(), onEdit: vi.fn(), onShare: vi.fn(), onCode: vi.fn(), onSettings: vi.fn(),
  onActivity: vi.fn(), onHelp: vi.fn(), onTraveller: vi.fn(), onFriends: vi.fn(), onSaved: vi.fn(), ...o,
});
afterEach(cleanup);

describe('Me v2 · ghost account reaches the leaderboard', () => {
  it('meBoardAction: on the board → ranking; ghost (never on the board) → ranking; ordinary member off the board → post', () => {
    expect(meBoardAction(true, false)).toBe('ranking');
    expect(meBoardAction(false, true)).toBe('ranking');
    expect(meBoardAction(true, true)).toBe('ranking');
    expect(meBoardAction(false, false)).toBe('post');
  });

  it('ghost with no row on the board: the board line says ghost mode and opens the leaderboard, never Post a Reel', () => {
    const pr = props({ ghost: true, week: null });
    const { container } = render(<MeV2 {...pr} />);
    const board = container.querySelector<HTMLButtonElement>('#meBoard')!;
    expect(board.textContent).toContain('Ghost mode · nobody can see you');
    expect(board.textContent).toContain('See this week’s leaderboard');
    expect(board.textContent).not.toContain('Post a Reel to get on this week’s board');
    fireEvent.click(board);
    expect(pr.onRanking).toHaveBeenCalledTimes(1);
    expect(pr.onPost).not.toHaveBeenCalled();
  });

  it('the bug as it was: the same ghost without the flag fell through to Post (kept to show what the flag fixes)', () => {
    const pr = props({ week: null });
    const { container } = render(<MeV2 {...pr} />);
    fireEvent.click(container.querySelector('#meBoard')!);
    expect(pr.onPost).toHaveBeenCalledTimes(1);
    expect(pr.onRanking).not.toHaveBeenCalled();
  });

  it('a ranked member keeps the normal line and opens the leaderboard', () => {
    const pr = props({ week: { me: { rank: 3, all_rank: 3, rings: 40, prize: 600 } } as unknown as MeV2Props['week'] });
    const { container } = render(<MeV2 {...pr} />);
    const board = container.querySelector('#meBoard')!;
    expect(board.textContent).toContain('You’re #3 this week');
    fireEvent.click(board);
    expect(pr.onRanking).toHaveBeenCalledTimes(1);
  });

  it('the app passes ghost mode into Me v2 (a merge that drops the prop brings the bug back)', () => {
    const app = readFileSync('src/v8/KringAppV8.tsx', 'utf8');
    const meV2 = app.slice(app.indexOf('<MeV2 '), app.indexOf('<MeV2 ') + 1500);
    expect(meV2).toMatch(/ghost=\{v5Ghost\}/);
  });
});
