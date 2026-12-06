import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { mergeRules } from './revamp7';

describe('round 9: outside growth rules from the server (m317)', () => {
  it('reach rows stay off until the server says so', () => {
    expect(mergeRules(null).reach.on).toBe(false);
    expect(mergeRules({ reach: { on: true, r1: 4, r5: 6, n5: 5, cap: 0, top: [12, 7, 4], friends3_n: 3, friends3: 30 } }).reach).toEqual(
      { on: true, r1: 4, r5: 6, n5: 5, cap: 0, top: [12, 7, 4], friends3_n: 3, friends3: 30 });
  });
  it('m317: every number is a config key, no daily cap by default, a spike flag instead', () => {
    const sql = readFileSync('supabase/migrations/m317_outside_growth.sql', 'utf8');
    for (const k of ['rv4_on', 'rv4_reach1', 'rv4_reach5', 'rv4_reach5_n', 'rv4_outside_day_cap', 'rv4_outside_spike', 'rv4_range_day_cap',
      'rv4_reach_top1', 'rv4_reach_top2', 'rv4_reach_top3', 'rv4_friends3_n', 'rv4_friends3_bonus']) expect(sql).toContain(`('${k}',`);
    expect(sql).toContain("('rv4_outside_day_cap', 0,");
    expect(sql).toContain("'reach_spike'");
  });
});

describe('round 10: reach wins it (m318)', () => {
  it('reach points come from config keys; LINE opens count in rv5 weeks; UNDO restores the old race', () => {
    const sql = readFileSync('supabase/migrations/m318_reach_wins.sql', 'utf8');
    for (const k of ['rv5_on', 'rv5_from', 'rv5_pts_view', 'rv5_pts_vheart', 'rv5_pts_friend']) expect(sql).toContain(`('${k}',`);
    expect(sql).toContain("if v_src = 'line' and not public.kr8_rv5_on()");
    const undo = readFileSync('supabase/migrations/m318_reach_wins_UNDO.sql', 'utf8');
    expect(undo).toContain('create or replace function public.kr8_rv_race(p_day date');
  });
  it('the rules feed turns the reach board on', () => {
    expect(mergeRules(null).rv5.on).toBe(false);
    expect(mergeRules({ rv5: { on: true, view: 1, vheart: 2, friend: 25 } }).rv5).toEqual({ on: true, view: 1, vheart: 2, friend: 25 });
  });
});

describe('round 12: Rings back, no "prize ticket" term', () => {
  it('the weekly Rings fill toward the gate and turn full at it', async () => {
    const { ringsOf } = await import('./V7Earn');
    expect(ringsOf(33, 50)).toEqual({ have: 33, need: 50, full: false, pct: 66 });
    expect(ringsOf(72, 50)).toMatchObject({ have: 50, full: true, pct: 100 });
    expect(ringsOf(null, 50)).toMatchObject({ have: 0, full: false });
  });
  it('member wording: Rings by name, never ticket / reach / views / visitor / outside', async () => {
    const { RV7_EN, RV7_TH, RV7_ZH, RV7_HI, RV7_JA, RV7_KO, rv7Tx } = await import('./rv7Strings');
    const keys = (Object.keys(RV7_EN) as (keyof typeof RV7_EN)[]).filter((k) => /^tk|^vhMe|^bd/.test(k) && k !== 'bdMeNext');
    expect(keys.filter((k) => /\b(reach|views?|visitors?|outside|bonus|tickets?)\b|unlock prizes/i.test(RV7_EN[k]))).toEqual([]);
    for (const d of [RV7_TH, RV7_ZH, RV7_HI, RV7_JA, RV7_KO]) expect(keys.filter((k) => /ตั๋ว|ลุ้น|票|टिकट|チケット|티켓/.test(d[k]))).toEqual([]);
    const t = rv7Tx('en');
    expect(t('tkBar', 33, 50)).toBe('33/50 Rings this week');
    expect(t('tkFull', 50, 50)).toBe('50/50 Rings ✓ you can win prizes');
    expect(rv7Tx('th')('tkBar', 33, 50)).toContain('ริง');
    const r = mergeRules({ rv5: { on: true, view: 1, vheart: 2, friend: 25 } }).rv5;
    expect(t('tkLine', r.view, r.vheart, r.friend)).toBe('Friend opens your link = 1 · hearts it = 2 · joins Kring = 25');
  });
});
