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
