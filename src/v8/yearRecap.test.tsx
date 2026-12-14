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
