/** 13 Dec (m400): admin Best post today — plain-English status line, rows and pick buttons. */
import { describe, expect, it, vi } from 'vitest';
const rpc = vi.hoisted(() => vi.fn());
vi.mock('./shared', async (o) => ({ ...(await o<typeof import('./shared')>()), rpc }));
import { bestPostSection, bpClose, bpStatus, type BpAdmin } from './bestPostAdmin';

const D: BpAdmin = { day: '2026-12-14', on: true, open: true, closes_at: '2026-12-14T13:00:00Z', rings: 10, pick: null, leader: { kind: 'soi', ref_id: 'p1', votes: 3, picked: false },
  rows: [{ kind: 'soi', id: 'p1', body: 'ดอกไม้', votes: 3, picked: false, score: 0.5, at: '', member: { id: 'u1', name: 'Jasmines', no: 12 } },
         { kind: 'answer', id: 'a1', body: 'Boat from Sathorn', votes: 1, picked: false, score: 0.17, at: '', member: { id: 'u2', name: 'Nut', no: 7 } }] };

describe('best post admin', () => {
  it('status line says who wins now and why', () => {
    expect(bpStatus(D)).toBe('No pick yet. Winning right now: Jasmines (Soi thread post, 3 votes). Gets +10 Rings at 8 pm.');
    expect(bpClose({ closes_at: '2026-12-14T16:59:59Z' })).toBe('midnight');   // daily2_close_hour = 24 (m401 undo)
    expect(bpStatus({ ...D, rows: [] })).toBe('No posts today yet.');
    expect(bpStatus({ ...D, leader: null })).toContain('nobody yet');
  });
  it('renders rows and a tap picks through kr8_best_post_pick', async () => {
    rpc.mockResolvedValueOnce(D).mockResolvedValueOnce({}).mockResolvedValueOnce({ ...D, pick: { kind: 'answer', ref_id: 'a1' } });
    const toast = vi.fn();
    const box = bestPostSection({ toast, loading: () => document.createElement('i'), failBox: () => document.createElement('i') });
    await vi.waitFor(() => expect(box.querySelectorAll('.k4-bpr')).toHaveLength(2));
    (box.querySelector('#bpPick-a1') as HTMLButtonElement).click();
    await vi.waitFor(() => expect(rpc).toHaveBeenCalledWith('kr8_best_post_pick', { p_kind: 'answer', p_id: 'a1' }));
    await vi.waitFor(() => expect(toast).toHaveBeenCalledWith("Picked: Nut's Ask BKK answer"));
  });
});
