// 15 Dec v2 (founder): the This or That wall sits ON the chosen option's own photo; real parrot art; prompt on that side; no emoji.
// Also: the prize line says 14 prizes in every language.
import fs from 'fs';
import { describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render } from '@testing-library/react';
import { PARROT_ART, parrotLines, TotSides } from './totSides';
import { TotHero, TOT_WALL_MS } from './totHero';
import { TotReasons } from './totReasons';
import { d2PrizeLine } from './d2Switch';
import { TX } from './v5Tasks';
import type { VoteReason } from './v5Tasks';

const lab = (k: 'a' | 'b') => (k === 'a' ? 'Rooftop bar' : 'River walk');
const R = (id: string, pick: 'a' | 'b', ups: number, extra: Partial<VoteReason> = {}): VoteReason =>
  ({ id, pick, key: null, th: 'เหตุผล ' + id, en: 'Reason ' + id, own_words: true, ups, mine: false, upvoted: false, name: 'N' + id, photo: 'https://x/' + id + '.jpg', ...extra });
const EMOJI = /\p{Extended_Pictographic}/u;

describe('This or That wall v2: notes on the chosen photo', () => {
  it('the parrot note uses the real app art (Kaew / Mango head crops), never an emoji', () => {
    for (const w of ['kaew', 'mango'] as const) expect(fs.existsSync(`${process.cwd()}/public/${PARROT_ART[w]}`), w).toBe(true);
    for (const mine of ['a', 'b'] as const) {
      const { container, unmount } = render(<TotSides th={false} day="2026-12-15" lab={lab} imgs={{ a: 'a.jpg', b: 'b.jpg' }} reasons={[R('1', mine, 2)]} mine={mine} you="You" />);
      const bird = container.querySelector('[data-parrot]')!;
      const w = bird.getAttribute('data-parrot') as 'kaew' | 'mango';
      expect(parrotLines('2026-12-15', lab)[w].pick).toBe(mine);
      expect(bird.querySelector('img')!.getAttribute('src')).toContain(PARROT_ART[w]);
      expect(container.textContent).not.toMatch(EMOJI);
      unmount();
    }
  });
  it('own side only, others blurred, my note kept even when five others are ahead', () => {
    const reasons = [R('1', 'a', 9), R('2', 'a', 8), R('3', 'a', 7), R('4', 'a', 6), R('5', 'a', 5), R('6', 'a', 4), R('m', 'a', 0, { mine: true }), R('x', 'b', 20)];
    const { container } = render(<TotSides th={false} day="2026-12-15" lab={lab} imgs={{ a: 'a.jpg', b: 'b.jpg' }} reasons={reasons} mine="a" you="You" />);
    const ids = [...container.querySelectorAll('[data-reason]')].map((e) => e.getAttribute('data-reason'));
    expect(ids).toHaveLength(5);
    expect(ids).toContain('m');
    expect(ids).not.toContain('x');
    expect(container.querySelector('[data-reason="m"] .tos-av')!.classList.contains('blur')).toBe(false);
    for (const id of ids.filter((i) => i !== 'm')) expect(container.querySelector(`[data-reason="${id}"] .tos-av`)!.classList.contains('blur')).toBe(true);
  });
  it('the Why? prompt shows on the wall until I have a reason; the line-icon pencil on my note opens it again', () => {
    const prompt = <div id="pp">prompt</div>;
    const none = render(<TotSides th={false} day="2026-12-15" lab={lab} imgs={{ a: 'a.jpg', b: 'b.jpg' }} reasons={[R('1', 'a', 1)]} mine="a" you="You" prompt={prompt} />);
    expect(none.container.querySelector('.tos-ask #pp')).toBeTruthy();
    none.unmount();
    const mine = render(<TotSides th={false} day="2026-12-15" lab={lab} imgs={{ a: 'a.jpg', b: 'b.jpg' }} reasons={[R('m', 'a', 0, { mine: true })]} mine="a" you="You" prompt={prompt} editLabel="Edit" />);
    expect(mine.container.querySelector('#pp')).toBeNull();
    const ed = mine.container.querySelector('.tos-ed') as HTMLButtonElement;
    expect(ed.querySelector('svg.tos-pen')).toBeTruthy();
    fireEvent.click(ed);
    expect(mine.container.querySelector('.tos-ask #pp')).toBeTruthy();
  });
  it('the own-words chip is the line pencil, not the ✏️ emoji', () => {
    const { container } = render(<TotReasons th={false} tx={TX.en} presets={[{ k: 'a1', en: 'The city lights', th: 'ไฟเมือง' }]} mineKey={null} mineOwn={false} top={null} mine={null}
      busy={null} upBusy={false} onPick={() => undefined} onUp={() => undefined} onText={async () => null} rowsOff />);
    expect(container.querySelector('.tor-chip.own svg.tos-pen')).toBeTruthy();
    expect(container.textContent).not.toContain('✏');
  });
});

describe('TotHero with a wall', () => {
  const base = { th: false, q: 'Tonight: rooftop bar or river walk?', imgs: { a: 'a.jpg', b: 'b.jpg' }, lab, pct: () => 50, busy: null, grow: true,
    onPick: () => undefined, summary: '', counted: 'Vote counted', locked: 'Locked', ringChip: null, cap: 'This or That', nums: true, countLine: '', who: null,
    guessQ: 'Which one did everyone else pick?', picked: 'You picked' } as const;
  it('nothing of the wall before the vote', () => {
    const { container } = render(<TotHero {...base} pick={null} shown={false} fresh={false} wall={<div id="ww">wall</div>} />);
    expect(container.querySelector('#ww')).toBeNull();
    expect(container.querySelector('.toth-wall')).toBeNull();
    expect(container.querySelector('.toth.walled')).toBeNull();
  });
  it('a later visit: my side carries the wall at once (no fold), on my side only', () => {
    for (const k of ['a', 'b'] as const) {
      const { container, unmount } = render(<TotHero {...base} pick={k} shown fresh={false} wall={<div id="ww">wall</div>} />);
      const card = container.querySelector('#totCard')!;
      expect(card.classList.contains('walled')).toBe(true);
      expect(card.classList.contains('folded')).toBe(false);
      expect(card.getAttribute('data-mine')).toBe(k);
      expect(container.querySelector(`.toth-wall[data-side="${k}"] #ww`)).toBeTruthy();
      unmount();
    }
  });
  it('right after the tap: the reveal plays, then the wall opens on my photo', () => {
    vi.useFakeTimers();
    const { container } = render(<TotHero {...base} pick="b" shown fresh wall={<div id="ww">wall</div>} />);
    expect(container.querySelector('#ww')).toBeNull();
    act(() => { vi.advanceTimersByTime(TOT_WALL_MS + 10); });
    expect(container.querySelector('.toth-wall[data-side="b"] #ww')).toBeTruthy();
    vi.useRealTimers();
  });
  it('without a wall it still folds into the slim strip as before', () => {
    const { container } = render(<TotHero {...base} pick="a" shown fresh={false} />);
    expect(container.querySelector('#totCard')!.classList.contains('folded')).toBe(true);
  });
});

describe('prize line', () => {
  it('14 prizes in every language', () => {
    for (const l of ['en', 'th', 'zh', 'ja', 'ko', 'hi']) {
      expect(d2PrizeLine(l)).toContain('14');
      expect(d2PrizeLine(l)).not.toContain('12');
    }
  });
});
