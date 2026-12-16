import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
vi.mock('./v5Live', () => ({ v5Client: () => new Promise(() => undefined) }));   // the translation never answers in this test
import { AskText } from './askTr';

// 30 Nov post-deploy audit (build 4c)
describe('hotfix 4c', () => {
  it('EN reader: a Thai Ask text shows a quiet skeleton while its translation is on the way, never the Thai', () => {
    localStorage.setItem('kr8_lang', 'en');
    const { container } = render(<AskText L={(s) => s} kind="a" id="x1" text="ไม่รู้เลยแต่พอถามพ่อแม่เขาก็บอกว่ามีความหมาย" toggle />);
    expect(container.querySelector('.at-skel')).not.toBeNull();
    expect(container.textContent).not.toMatch(/[ก-ฺเ-๛]/);
  });
  it('a text already in the reader language shows at once', () => {
    localStorage.setItem('kr8_lang', 'en');
    const { container } = render(<AskText L={(s) => s} kind="a" id="x2" text="I had no idea, but my parents said it has a meaning." />);
    expect(container.querySelector('.at-skel')).toBeNull();
    expect(container.textContent).toContain('my parents');
  });
});
