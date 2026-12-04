import { describe, expect, it, vi, afterEach } from 'vitest';
import { CONN_RULE_V2_FROM, connRuleV2 } from './connRule';
import { connOf, connTx } from './V5Conn';
import { faqById } from './helpFaq';
import type { KxConnMe } from './v5Kx';

// m305 (founder 5 Dec): the new Connectors friend rule shows only from Mon 7 Dec 00:00 Bangkok
const BEFORE = Date.parse('2026-12-06T16:59:59Z');
const AFTER = Date.parse('2026-12-06T17:00:00Z');

describe('m305 Connectors rule switch', () => {
  afterEach(() => vi.useRealTimers());
  it('switches exactly at Mon 7 Dec 00:00 Bangkok', () => {
    expect(CONN_RULE_V2_FROM).toBe(AFTER);
    expect(connRuleV2(BEFORE)).toBe(false);
    expect(connRuleV2(AFTER)).toBe(true);
    expect(connRuleV2(BEFORE, '2026-12-01T00:00:00Z')).toBe(true);   // the server date wins when it is sent
    expect(connRuleV2(AFTER, 'not a date')).toBe(true);
  });
  it('old copy until then (+ the one-line note), new copy after, one language at a time', () => {
    const en1 = connTx('en', false), en2 = connTx('en', true), th1 = connTx('th', false), th2 = connTx('th', true);
    expect(en1.def(3)).toContain('daily tasks on 3 days');
    expect(en1.news).toBe('New from Monday 7 Dec: a friend counts when they pass the face check and come back on another day.');
    expect(en2.def(3)).toContain('came back on another day');
    expect(en2.def(3)).not.toContain('tasks');
    expect(en2.news).toBe('');
    expect(en2.steps(3, 3, 25, 10, 10, 5)[1]).toContain('come back on another day');
    expect(en2.connNote(3, 3, 25)).toContain('came back on another day');
    expect(th1.def(3)).toContain('ทำภารกิจรายวันครบ 3 วัน');
    expect(th1.news).toContain('ใหม่ตั้งแต่วันจันทร์ 7 ธ.ค.');
    expect(th2.def(3)).toContain('กลับมาเปิดกริ๊ง!อีกวัน');
    expect(th2.news).toBe('');
    for (const s of [th1.news, th2.def(3), th2.steps(3, 3, 25, 10, 10, 5)[1], th2.connNote(3, 3, 25)]) expect(s).not.toMatch(/[A-Za-z]/);
  });
  it('pending friend goal: 3 task days before, 2 open days after', () => {
    const d = { task_days: 3, return_days: 2 } as KxConnMe;
    expect(connOf(d, false)).toBe(3);
    expect(connOf(d, true)).toBe(2);
    expect(connOf(null, true)).toBe(2);
  });
  it('Help FAQ answer follows the clock', () => {
    vi.useFakeTimers(); vi.setSystemTime(BEFORE);
    const f = faqById('connectors')!;
    expect(f.aEn).toContain('daily tasks on 3 days');
    expect(f.aEn).toContain('New from Monday 7 Dec');
    vi.setSystemTime(AFTER);
    expect(f.aEn).toContain('come back on another day');
    expect(f.aEn).not.toContain('daily tasks');
    expect(f.aTh).toContain('กลับมาเปิดกริ๊ง!อีกวัน');
  });
});
