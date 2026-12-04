import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
vi.mock('./v5Live', () => ({ v5LogClient: vi.fn(), v5LineOn: () => true, v5SignInLine: vi.fn(async () => 'redirect'), v5SignInGoogle: vi.fn(async () => 'redirect'), v5StoredRef: () => 'k00019' }));
import { InviteWelcome, joinedLine } from './V5InviteWelcome';

// re-audit build 4, screen 12 C: the inviter between two friends who already joined through the link
const P = 'data:image/png;base64,iVBORw0KGgo=';
const inv = (n: number, total = n) => ({ name: 'Nut', photo: P, friends: [{ name: 'Meaw 🐱', photo: P }, { name: 'Ari', photo: P }].slice(0, n), friendsN: total });
describe('invite landing friends (12 C)', () => {
  it('2 friends + more: faces either side and the joined line', () => {
    expect(joinedLine('en', inv(2, 4))).toBe('Meaw, Ari and 2 more friends joined through Nut.');
    expect(joinedLine('th', inv(2, 4))).toBe('Meaw, Ari และเพื่อนอีก 2 คน สมัครผ่าน Nut แล้ว');
    const { container } = render(<InviteWelcome lang="en" inviter={inv(2, 4)} faces={[P, P]} onLook={() => undefined} onFallback={() => undefined} />);
    // invite landing v3 (founder-approved sign-up fix, 4 Dec): friends' faces sit on the inviter's photo with a "+N joined" count
    expect(container.querySelectorAll('#iwJoined img').length).toBe(2);
    expect(container.querySelector('#iwJoined b')?.textContent).toBe('+4 joined');
  });
  it('exactly 2 / 1 friend: shorter lines', () => {
    expect(joinedLine('en', inv(2, 2))).toBe('Meaw and Ari joined through Nut.');
    expect(joinedLine('en', inv(1))).toBe('Meaw joined through Nut.');
    const { container } = render(<InviteWelcome lang="en" inviter={inv(1)} faces={[P]} onLook={() => undefined} onFallback={() => undefined} />);
    expect(container.querySelectorAll('#iwJoined img').length).toBe(1);
    expect(container.querySelector('#iwJoined b')?.textContent).toBe('+1 joined');
  });
  it('no friends yet: just the inviter, no joined line', () => {
    expect(joinedLine('en', inv(0))).toBe('');
    const { container } = render(<InviteWelcome lang="th" inviter={inv(0)} faces={[]} onLook={() => undefined} onFallback={() => undefined} />);
    expect(container.querySelector('#iwJoined')).toBeNull();
    expect(container.querySelectorAll('#iwJoined img').length).toBe(0);
    expect(container.textContent).toContain('Nut ชวนคุณมาเล่นกริ๊ง!');
  });
});
