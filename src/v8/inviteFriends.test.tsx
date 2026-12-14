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
    // invite landing v3 (4 Dec): friends' faces sit under the inviter's name; 4 Dec 19:40 (founder): no "+N joined" count on a public page
    expect(container.querySelectorAll('#iwJoined img').length).toBe(2);
    expect(container.querySelector('#iwJoined')?.textContent).toBe('');
    expect(container.textContent).not.toMatch(/joined|\+4/);
  });
  it('exactly 2 / 1 friend: shorter lines', () => {
    expect(joinedLine('en', inv(2, 2))).toBe('Meaw and Ari joined through Nut.');
    expect(joinedLine('en', inv(1))).toBe('Meaw joined through Nut.');
    const { container } = render(<InviteWelcome lang="en" inviter={inv(1)} faces={[P]} onLook={() => undefined} onFallback={() => undefined} />);
    expect(container.querySelectorAll('#iwJoined img').length).toBe(1);
    expect(container.querySelector('#iwJoined')?.textContent).toBe('');
  });
  it('no friends yet: just the inviter, no joined line', () => {
    expect(joinedLine('en', inv(0))).toBe('');
    const { container } = render(<InviteWelcome lang="th" inviter={inv(0)} faces={[]} onLook={() => undefined} onFallback={() => undefined} />);
    expect(container.querySelector('#iwJoined')).toBeNull();
    expect(container.querySelectorAll('#iwJoined img').length).toBe(0);
    expect(container.textContent).toContain('Nut ชวนคุณมา');   // 9 Dec landing: '<name> ชวนคุณมา' over the twin headline
  });
});

// 4 Dec 19:40 (founder): the This or That teaser on the invite page shows the tap line, never the live vote count; one language at a time
describe('invite landing This or That: no public vote count', () => {
  const tot = { day: 'd', q_en: 'Q?', q_th: 'คำถาม?', a_en: 'A', a_th: 'ก', b_en: 'B', b_th: 'ข', a_img: null, b_img: null, n: 13, a_blur: [], b_blur: [] };
  it('English', () => {
    const { container } = render(<InviteWelcome lang="en" inviter={inv(2, 46)} faces={[P]} tot={tot} onTotPick={() => undefined} onLook={() => undefined} onFallback={() => undefined} />);
    expect(container.querySelector('.iw4-tn')?.textContent).toBe('Tap one. See who in Bangkok voted like you');
    expect(container.textContent).not.toMatch(/votes? today|13|46|joined/);
  });
  it('Thai only in Thai mode', () => {
    const { container } = render(<InviteWelcome lang="th" inviter={inv(2, 46)} faces={[P]} tot={tot} onTotPick={() => undefined} onLook={() => undefined} onFallback={() => undefined} />);
    expect(container.querySelector('.iw4-tn')?.textContent).toBe('แตะเลือกหนึ่งข้อ แล้วดูว่าใครในกรุงเทพฯ เลือกเหมือนคุณ');
    expect(container.querySelector('.iw4-tn')?.textContent).not.toMatch(/[A-Za-z]/);
    expect(container.textContent).not.toMatch(/โหวตแล้ว|13|46|คนเข้าร่วมแล้ว/);
  });
});
