// 25 Dec: "You + <name>" is only for a real friend's link; a visitor who was given a host of the week sees no stranger's name.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { readFileSync } from 'node:fs';

const duo = { inviter: 'x', inviter_name: 'Lena', inviter_photo: 'data:image/png;base64,AA', days: 0, today_done: false, done: false, rings: 10, open: true };
let row: Record<string, unknown> = duo;
vi.mock('./v5Live', () => ({ v5DuoMine: async () => row, v5DuoTouch: async () => null, v5DuoAsInviter: async () => [] }));
vi.mock('./v5Kx', () => ({ kxRefCard: async () => null }));
vi.mock('./V5Tasks', () => ({ TasksSheet: () => null, useTasks: () => ({ data: null }) }));
import { DuoCard } from './DuoCard';

const show = async (lang: string) => {
  render(<DuoCard lang={lang} signedIn myName="Bee" onAsk={() => undefined} onVerify={() => undefined} />);
  await waitFor(() => expect(document.getElementById('duoCard')).toBeTruthy());
  fireEvent.click(screen.getByRole('button'));
  return document.getElementById('duoCard')!;
};
afterEach(cleanup);

describe('3-day pill', () => {
  it('a friend’s link: names the friend and shows both faces', async () => {
    row = { ...duo, friend: true };
    const el = await show('en');
    expect(el.textContent).toContain('You + Lena · day 1 of 3'); expect(el.querySelectorAll('.duo-f > *')).toHaveLength(2);
  });
  it('an older server (no mark) keeps the old text', async () => { row = duo; expect((await show('en')).textContent).toContain('You + Lena'); });
  it('no link: no name and no face of a stranger, in both languages', async () => {
    row = { ...duo, friend: false };
    const en = await show('en');
    expect(en.textContent).toContain('First 3 days · day 1 of 3'); expect(en.textContent).not.toContain('Lena'); expect(en.textContent).not.toContain('duo');
    expect(en.querySelectorAll('.duo-f > *')).toHaveLength(1);
    cleanup();
    const th = await show('th');
    expect(th.textContent).toContain('3 วันแรก · วันที่ 1 จาก 3'); expect(th.textContent).not.toContain('Lena'); expect(th.textContent).not.toContain('คู่');
  });
  it('never drawn on top of the first-steps line', () => { expect(readFileSync('src/v8/duoCard.css', 'utf8')).toContain(':has(#onbStrip) .duo { display: none; }'); });
});
