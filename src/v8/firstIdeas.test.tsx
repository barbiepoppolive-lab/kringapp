import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { FIRST_IDEAS, FIRST_IDEAS_HEAD, FirstIdeas, firstIdeaText } from './firstIdeas';
import { ReelNudgeSheet } from './V5ReelNudge';

const THAI = /[฀-๿]/;

describe('first-Reel ideas (15 Dec)', () => {
  it('has exactly the four founder ideas, Thai and English', () => {
    expect(FIRST_IDEAS.map((i) => i.th)).toEqual(['วิวจากหน้าต่างฉันตอนนี้', 'แก้วกาแฟวันนี้ + 1 คำ', 'OOTD จากคอลงมา', 'สีมงคลวันนี้ของฉัน']);
    expect(FIRST_IDEAS.map((i) => i.en)).toEqual(['The view from my window right now', 'Today’s coffee + one word', 'Outfit from the neck down', 'My lucky colour today']);
  });
  it('never uses ปลดล็อก or ลุ้น', () => {
    const all = JSON.stringify(FIRST_IDEAS) + JSON.stringify(FIRST_IDEAS_HEAD);
    expect(all).not.toMatch(/ปลดล็อก|ลุ้น/);
  });
  it('Thai mode shows Thai only', () => {
    const { container } = render(<FirstIdeas lang="th" onPick={() => undefined} />);
    expect(screen.getByText('ไม่ต้องโชว์หน้า · ไอเดีย 1 นาที')).toBeTruthy();
    expect(container.textContent).not.toMatch(/window|coffee|neck|colour|No face/i);
    expect(container.querySelectorAll('.fi-c').length).toBe(4);
  });
  it('English mode (and any other language) shows English only', () => {
    for (const lang of ['en', 'ja', undefined]) {
      const { container, unmount } = render(<FirstIdeas lang={lang} onPick={() => undefined} />);
      expect(container.textContent).not.toMatch(THAI);
      expect(container.textContent).toContain('Outfit from the neck down');
      unmount();
    }
  });
  it('a tap hands the caption text in the screen language', () => {
    const pick = vi.fn();
    render(<FirstIdeas lang="th" onPick={pick} />);
    fireEvent.click(screen.getByText('แก้วกาแฟวันนี้ + 1 คำ'));
    expect(pick).toHaveBeenCalledWith('แก้วกาแฟวันนี้ + 1 คำ', 'coffee');
    expect(firstIdeaText('ootd', 'en')).toBe('Outfit from the neck down');
    expect(firstIdeaText('ootd', 'th')).toBe('OOTD จากคอลงมา');
  });
  it('the first-Reel sheet shows the ideas only when wired, one language', () => {
    const idea = vi.fn();
    const { container, unmount } = render(<ReelNudgeSheet poster="x.jpg" onPost={() => undefined} onLater={() => undefined} lang="en" rules={{}} onIdea={idea} />);
    expect(container.querySelector('#firstIdeas')).toBeTruthy();
    expect(container.querySelector('#firstIdeas')?.textContent).not.toMatch(THAI);
    fireEvent.click(screen.getByText('My lucky colour today'));
    expect(idea).toHaveBeenCalledWith('My lucky colour today', 'colour');
    unmount();
    const r2 = render(<ReelNudgeSheet poster="x.jpg" onPost={() => undefined} onLater={() => undefined} lang="en" rules={{}} />);
    expect(r2.container.querySelector('#firstIdeas')).toBeNull();
  });
});
