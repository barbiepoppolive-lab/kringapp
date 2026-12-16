import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { hasYearNumbers, recapYear, YearCard, YearRecapLine, yearTx } from './yearRecap';

const THAI = /[฀-๿]/;
const y = { year: 2026, reels: 7, rings: 312, friends: 2 };
const dec20 = new Date('2026-12-20T05:00:00Z');

describe('My Kring 2026 (15 Dec)', () => {
  it('window: 15 Dec to 15 Jan, Bangkok time', () => {
    expect(recapYear(new Date('2026-12-14T16:59:00Z'))).toBeNull();   // 14 Dec 23:59 Bangkok
    expect(recapYear(new Date('2026-12-14T17:00:00Z'))).toBe(2026);   // 15 Dec 00:00 Bangkok
    expect(recapYear(new Date('2027-01-15T10:00:00Z'))).toBe(2026);
    expect(recapYear(new Date('2027-01-16T10:00:00Z'))).toBeNull();
    expect(recapYear(new Date('2026-07-01T00:00:00Z'))).toBeNull();
  });
  it('only her own three numbers, no rank, no member totals', () => {
    const { container } = render(<YearCard lang="en" y={y} name="Ploy" />);
    expect(container.textContent).toContain('My Kring 2026');
    expect(container.textContent).toContain('312');
    expect(container.textContent).not.toMatch(/#\d|rank|members|top \d/i);
    expect((container.textContent || '').replace('Kring · กริ๊ง!', '')).not.toMatch(THAI);   // English mode: no Thai (the brand mark is the same in every language, like the member pass)
  });
  it('Thai mode: Thai labels only, never ปลดล็อก / ลุ้น', () => {
    const { container } = render(<YearCard lang="th" y={y} name="พลอย" />);
    expect(screen.getByText('กริ๊ง! ปี 2026 ของฉัน')).toBeTruthy();
    expect(container.textContent).not.toMatch(/Reels posted|Rings earned|Friends invited/);
    expect(JSON.stringify(yearTx('th')) + JSON.stringify(yearTx('en'))).not.toMatch(/ปลดล็อก|ลุ้น/);
  });
  it('hidden when everything is 0, when the RPC is missing, or outside the window', async () => {
    expect(hasYearNumbers({ year: 2026, reels: 0, rings: 0, friends: 0 })).toBe(false);
    const a = render(<YearRecapLine lang="en" name="" now={dec20} onShare={() => undefined} load={async () => null} />);
    await new Promise((r) => setTimeout(r, 0));
    expect(a.container.querySelector('#meYear')).toBeNull();
    a.unmount();
    const load = vi.fn(async () => y);
    const b = render(<YearRecapLine lang="en" name="" now={new Date('2026-06-01T00:00:00Z')} onShare={() => undefined} load={load} />);
    expect(load).not.toHaveBeenCalled();
    expect(b.container.querySelector('#meYear')).toBeNull();
  });
  it('row opens the card; Share hands the one-language line', async () => {
    const share = vi.fn();
    render(<YearRecapLine lang="en" name="Ploy" now={dec20} onShare={share} load={async () => y} />);
    await waitFor(() => expect(document.getElementById('meYear')).toBeTruthy());
    fireEvent.click(document.getElementById('meYear') as HTMLElement);
    expect(document.getElementById('yearCard')).toBeTruthy();
    fireEvent.click(document.getElementById('yearShare') as HTMLElement);
    expect(share).toHaveBeenCalledWith('My 2026 on Kring. Come make friends in Bangkok with me');
  });
});

describe('patch15: the year card inside Me’s icon-row panel (live fault 15 Dec)', () => {
  const panel = () => {
    const root = document.createElement('div'); root.className = 'v8-app-root'; document.body.appendChild(root);
    const pan = document.createElement('div'); pan.className = 'm15-pan-in'; pan.style.overflow = 'hidden'; pan.style.height = '77px'; root.appendChild(pan);
    return { root, pan };
  };
  it('opens the full card (stats, Save image, Share) outside the clipped panel, on the app root', async () => {
    const { root, pan } = panel();
    const r = render(<YearRecapLine row lang="en" name="Mint" now={dec20} onShare={() => undefined} load={async () => y} />, { container: pan });
    await waitFor(() => expect(pan.querySelector('#meYear')).toBeTruthy());
    fireEvent.click(pan.querySelector('#meYear')!);
    const sheet = document.getElementById('sh-year')!;
    expect(sheet).toBeTruthy();
    expect(pan.contains(sheet)).toBe(false);          // old build: the sheet sat inside the 77 px overflow:hidden panel
    expect(root.contains(sheet)).toBe(true);
    expect(sheet.textContent).toContain('312');
    expect(document.getElementById('yearSave')).toBeTruthy();
    expect(document.getElementById('yearShare')).toBeTruthy();
    r.unmount(); root.remove();
  });
  it('row mode is never blank: a loading row, then an empty-state line when there are no numbers yet', async () => {
    let done: (v: null) => void = () => undefined;
    const r = render(<YearRecapLine row lang="en" name="" now={dec20} onShare={() => undefined} load={() => new Promise((ok) => { done = ok; })} />);
    expect(r.container.querySelector('#meYearWait')).toBeTruthy();
    done(null);
    await waitFor(() => expect(r.container.querySelector('#meYearEmpty')).toBeTruthy());
    expect(r.container.textContent).toContain('Post your first Reel to start your year card');
    expect(r.container.querySelector('#meYear')).toBeNull();
  });
});
