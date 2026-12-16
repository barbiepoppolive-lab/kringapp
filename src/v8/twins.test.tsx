import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, fireEvent, screen } from '@testing-library/react';
const twinsResp = {
  ok: true, voted: true, need_gender: false, can_chat: true, day: '2026-12-02', pick: 'a', choice_en: 'Café-hopping in Ari', choice_th: 'คาเฟ่ย่านอารีย์', total: 14,
  twins: [
    { k: 'aaaaaaaaaaaaaaaaaaaa', gender: 'female', area: 'Phaya Thai', who: 'local', interests: ['coffee', 'film_photos'], online: true, chat: false, thumb: 'data:image/jpeg;base64,AAAA' },
    { k: 'bbbbbbbbbbbbbbbbbbbb', gender: 'male', area: 'Ari', who: 'local', interests: ['music'], online: false, chat: false, thumb: null },
    { k: 'cccccccccccccccccccc', gender: 'kathoey', area: null, who: 'traveller', interests: [], online: false, chat: false, thumb: null },
  ],
};
vi.mock('./v5Live', () => ({
  v5VoteTwins: vi.fn(async () => twinsResp),
  v5MyAura: vi.fn(async () => ({ face: true, photo: true, bio: false, vote: false, reel: false, away: 0, level: 2 })),
}));
vi.mock('./v5Kx', () => ({ kxSetGender: vi.fn(async (g: string, s: boolean) => ({ gender: g, show_gender: s })) }));
import { v5VoteTwins } from './v5Live';
import { kxSetGender } from './v5Kx';
import { AuraCard, TwinProgress, TwinReveal, VoteTwinsRow } from './VoteTwins';
import type { TwinThread } from './v5Live';

const tw = (o: Partial<TwinThread> = {}): TwinThread => ({ thread_id: 't1', revealed: false, reveal_new: false, day: '2026-12-02', opened_by_me: true, started: '2026-12-02T11:02:00Z',
  choice_en: 'Café-hopping in Ari', choice_th: 'คาเฟ่ย่านอารีย์', gender: 'female', who: 'local', area: 'Phaya Thai', thumb: null, mine: 5, theirs: 4,
  name: null, other_id: null, photo: null, my_photo: null, ...o });
const thai = /[฀-๿]/;

describe('m282 vote twins', () => {
  beforeEach(() => { vi.mocked(v5VoteTwins).mockClear(); });
  it('cards show gender, area, who, online and Say hi — no name, photo or id', async () => {
    const onHi = vi.fn();
    render(<VoteTwinsRow lang="en" L={(s) => s} area={(a) => a} onHi={onHi} toast={() => {}} />);
    await screen.findByText('Today’s vote twins');
    expect(screen.getByText('See all 14 ›')).toBeTruthy();
    // This or That v2: the reveal promise + one big Say hi (never a face before both sent 5)
    expect(document.querySelector('#twinPromise')!.textContent).toMatch(/Your twin picked .+ too\. Say hi, faces show after 5 messages each/);
    fireEvent.click(document.querySelector('#twinHiBig')!);
    expect(onHi).toHaveBeenCalledTimes(1);
    onHi.mockClear();
    const cards = document.querySelectorAll('.tw-card');
    expect(cards.length).toBe(3);
    expect(cards[0].textContent).toContain('Woman');
    expect(cards[0].textContent).toContain('Online now');
    expect(cards[0].textContent).toContain('Bangkok local');
    expect(cards[1].textContent).toContain('Man');
    expect(cards[2].textContent).toContain('LGBTQ+');
    expect(cards[2].textContent).toContain('Traveller');
    expect(document.querySelectorAll('.tw-card img').length).toBe(0);
    expect(document.body.textContent).not.toMatch(thai);
    fireEvent.click(cards[0].querySelector('.tw-hi')!);
    expect(onHi).toHaveBeenCalledWith(twinsResp.twins[0], twinsResp);
  });
  it('Thai mode is Thai only (plus the area name and Rings brand word)', async () => {
    render(<VoteTwinsRow lang="th" L={(s) => s} area={(a) => (a === 'Phaya Thai' ? 'พญาไท' : 'อารีย์')} onHi={() => {}} toast={() => {}} />);
    await screen.findByText('แฝดโหวตวันนี้');
    expect(screen.getByText('ดูทั้ง 14 คน ›')).toBeTruthy();
    expect(screen.getAllByText('ทักทาย').length).toBe(3);
    expect(document.querySelector('.tw-card')!.textContent).toContain('ผู้หญิง');
    expect(document.querySelector('.tw-card')!.textContent).toContain('ออนไลน์อยู่');
  });
  it('no own gender: one tap picks it (kr8_set_gender, show off) and reloads', async () => {
    vi.mocked(v5VoteTwins).mockResolvedValueOnce({ ...twinsResp, need_gender: true, twins: [], total: 0 });
    render(<VoteTwinsRow lang="en" L={(s) => s} area={(a) => a} onHi={() => {}} toast={() => {}} />);
    await screen.findByText('One quick thing for your card');
    fireEvent.click(document.querySelector('.tw-gpick [data-gender="female"]')!);
    await vi.waitFor(() => expect(kxSetGender).toHaveBeenCalledWith('female', false));
    await vi.waitFor(() => expect(document.querySelectorAll('.tw-card').length).toBe(3));
  });
  it('progress box: teaser only when I am at 5 and my twin is not', () => {
    const { rerender } = render(<TwinProgress lang="en" tw={tw()} />);
    expect(screen.getByText('Just 1 more message from your twin and faces show 👀')).toBeTruthy();
    expect(screen.getByText('5/5')).toBeTruthy();
    expect(screen.getByText('4/5')).toBeTruthy();
    rerender(<TwinProgress lang="en" tw={tw({ mine: 5, theirs: 2 })} />);
    expect(screen.getByText('Just 3 more messages from your twin and faces show 👀')).toBeTruthy();
    rerender(<TwinProgress lang="th" tw={tw({ mine: 3, theirs: 1 })} />);
    expect(document.querySelector('.tw-hint')).toBeNull();
    expect(screen.getByText('แชทลับ · ครบ 5 เปิดหน้า')).toBeTruthy();
  });
  it('reveal card names the twin with both buttons', () => {
    const onCard = vi.fn(), onKeep = vi.fn();
    render(<TwinReveal lang="th" tw={tw({ revealed: true, reveal_new: true, name: 'Min', photo: 'data:image/jpeg;base64,AAAA' })} myPhoto={null} onCard={onCard} onKeep={onKeep} />);
    expect(screen.getByText('เปิดหน้าแล้ว! 🎉')).toBeTruthy();
    fireEvent.click(screen.getByText('ดูการ์ดของ Min'));
    fireEvent.click(screen.getByText('คุยต่อ'));
    expect(onCard).toHaveBeenCalled(); expect(onKeep).toHaveBeenCalled();
  });
});

describe('m282 aura (variant B)', () => {
  it('folded by default: bar + only the best next step; opens to the explainer, done line and all to-dos, remembered per member', async () => {
    try { localStorage.clear(); } catch { /* jsdom */ }
    const onStep = vi.fn();
    const { unmount } = render(<AuraCard lang="en" uid="u1" onStep={onStep} />);
    await screen.findByText('Your aura ✨');
    const head = document.querySelector('.tw-au-top') as HTMLButtonElement;
    expect(head.getAttribute('aria-expanded')).toBe('false');
    expect(screen.getByText('Level 2/5')).toBeTruthy();
    expect((document.querySelector('.tw-bar b') as HTMLElement).style.width).toBe('40%');
    expect(Array.from(document.querySelectorAll('.tw-st')).map((b) => b.getAttribute('data-aura'))).toEqual(['vote']);
    expect(document.querySelector('.tw-donel')).toBeNull();
    fireEvent.click(head);
    expect(head.getAttribute('aria-expanded')).toBe('true');
    expect(document.querySelector('.tw-donel')!.textContent).toBe('✓ Face check · ✓ Card photo');
    expect(Array.from(document.querySelectorAll('.tw-st')).map((b) => b.getAttribute('data-aura'))).toEqual(['vote', 'bio', 'reel']);
    fireEvent.click(document.querySelector('[data-aura="bio"]')!);
    expect(onStep).toHaveBeenCalledWith('bio');
    unmount();
    render(<AuraCard lang="th" uid="u1" onStep={onStep} />);
    await screen.findByText('ออร่าของคุณ ✨');
    expect(document.querySelector('.tw-au-top')!.getAttribute('aria-expanded')).toBe('true');
    expect(document.querySelector('.tw-donel')!.textContent).toBe('✓ สแกนหน้า · ✓ รูปการ์ด');
  });
});
