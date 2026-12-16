import { describe, it, expect } from 'vitest';
import { isPausedList, kindLabel, phoneText, reasonText, pausedPill, sortPaused, actionsFor, actionToast, actionRpc, WARN_TH, WARN_EN, type PausedAccount } from './adminPausedLogic';

const acc = (no: number, o: Partial<PausedAccount> = {}): PausedAccount => ({ user_id: `u${no}`, no, name: `N${no}`, joined_at: '2026-12-01T00:00:00Z', ghost: false, kinds: ['ban'], reasons: ['Paused from prizes'],
  rings_week: 0, rings_total: 0, prizes: 0, selfie_path: null, phone: [], warned_at: null, ...o });

describe('paused list', () => {
  it('accepts the RPC shape and rejects junk', () => {
    expect(isPausedList({ at: 'x', accounts: [acc(1)] })).toBe(true);
    expect(isPausedList({ accounts: [{ user_id: 1 }] })).toBe(false);
    expect(isPausedList(null)).toBe(false);
  });
  it('sorts newest first and sinks the ones already warned', () => {
    expect(sortPaused([acc(5, { warned_at: '2026-12-08T00:00:00Z' }), acc(3), acc(9)]).map((a) => a.no)).toEqual([9, 3, 5]);
  });
  it('plain English lines', () => {
    expect(phoneText(acc(1, { phone: [{ user_id: 'u2', no: 90 }, { user_id: 'u3', no: 91 }] }))).toBe('Same phone as #90, #91');
    expect(phoneText(acc(1))).toBe('No other account on this phone');
    expect(reasonText(acc(1, { reasons: ['a', 'b'] }))).toBe('a · b');
    expect(kindLabel('phone')).toBe('No prize spot (shared phone)');
    expect(pausedPill(1)).toBe('1 paused account'); expect(pausedPill(37)).toBe('37 paused accounts');
  });
  it('a removed (hidden) account can only be restored', () => {
    expect(actionsFor(acc(1, { ghost: true }))).toEqual(['restore']);
    // 8 Dec: the shared-phone warning only for shared-phone cases, and only once
    expect(actionsFor(acc(1))).toEqual(['remove', 'restore']);
    expect(actionsFor(acc(1, { kinds: ['phone'] }))).toEqual(['warn', 'remove', 'restore']);
    expect(actionsFor(acc(1, { kinds: ['phone'], warned_at: '2026-12-08T00:00:00Z' }))).toEqual(['remove', 'restore']);
  });
  it('every action maps to its RPC and has a toast', () => {
    expect(actionRpc('remove')).toBe('kr8_admin_paused_remove'); expect(actionRpc('warn')).toBe('kr8_admin_paused_warn'); expect(actionRpc('restore')).toBe('kr8_admin_paused_restore');
    expect(actionToast('warn', 12)).toContain('#12');
  });
  it('the warning is Thai (polite ครับ, no ลุ้น) with the English beside it and links the rules page', () => {
    expect(WARN_TH).toMatch(/[ก-๙]/); expect(WARN_TH).toContain('ครับ'); expect(WARN_TH).not.toContain('ลุ้น');
    expect(WARN_EN).not.toMatch(/[ก-๙]/);
    expect(WARN_TH).toContain('https://kringapp.com/app/?page=fairplay'); expect(WARN_EN).toContain('https://kringapp.com/app/?page=fairplay');
  });
  it('the client text equals the text the SQL sends', async () => {
    const { readFileSync } = await import('node:fs');
    const sql = readFileSync('supabase/migrations/m331_antifarm.sql', 'utf8');
    for (const line of [WARN_TH, WARN_EN]) for (const part of line.split('\n\n')) expect(sql).toContain(part);
  });
});
