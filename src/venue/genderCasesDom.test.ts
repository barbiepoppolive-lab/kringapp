// m280: the Pick gender cards in Needs you — one member per card, photo, 4 buttons, a tap saves and the card leaves.
import { describe, expect, it, vi } from 'vitest';
const calls: { fn: string; args: Record<string, unknown> }[] = [];
vi.mock('./shared', async () => {
  const actual = await vi.importActual<typeof import('./shared')>('./shared');
  return {
    ...actual,
    rpc: vi.fn(async (fn: string, args: Record<string, unknown> = {}) => {
      calls.push({ fn, args });
      if (fn === 'kr8_admin_gender_cases') return [
        { user_id: 'u1', member_no: 639, first_name: 'A', why: 'low_conf', guess: 'male', conf: '76.26', faces: 1, verified: true, checked_at: '2026-12-02T07:40:00Z' },
        { user_id: 'u2', member_no: 44, first_name: 'B', why: 'no_photo', guess: null, conf: null, faces: null, verified: true, checked_at: '2026-12-02T07:40:00Z' },
      ];
      if (fn === 'kr8_admin_v2_photos') return { u1: 'data:image/jpeg;base64,/9j/x' };
      if (fn === 'kr8_admin_gender_pick') return args.p_pick;
      return null;
    }),
  };
});
import { genderCaseSection } from './genderCases';
const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));

describe('Pick gender for People search cards (m280)', () => {
  it('renders one card per member with photo and Female · Male · Kathoey · Skip; a tap saves and removes the card', async () => {
    const counts: number[] = [];
    const box = genderCaseSection((n) => counts.push(n));
    document.body.append(box);
    await tick(); await tick();
    expect(box.hidden).toBe(false);
    expect(box.querySelector('#gcTitle')?.textContent).toBe('Pick gender for People search (2)');
    expect(box.querySelectorAll('.gc-card')).toHaveLength(2);
    expect(box.querySelector('#gcPhoto-u1')).not.toBeNull();
    expect(box.querySelector('#gcCase-u2')?.textContent).toContain('No card photo');
    expect([...box.querySelectorAll('#gcCase-u1 .v2acts button')].map((b) => b.textContent)).toEqual(['Female', 'Male', 'Kathoey', 'Skip']);
    (box.querySelector('#gc-male-u1') as HTMLButtonElement).click();
    await tick();
    expect(calls.find((c) => c.fn === 'kr8_admin_gender_pick')?.args).toEqual({ p_user: 'u1', p_pick: 'male' });
    expect(box.querySelector('#gcStatus-u1')?.textContent).toBe('Saved ✓ Male');
    await tick(800);
    expect(box.querySelectorAll('.gc-card')).toHaveLength(1);
    expect(box.querySelector('#gcTitle')?.textContent).toBe('Pick gender for People search (1)');
    expect(counts[counts.length - 1]).toBe(1);
  });
});
