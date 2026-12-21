/**
 * m305 (founder 5 Dec 2026, decision 180): the Kring Connectors friend rule changes ONLY from Mon 7 Dec 2026 00:00 Bangkok
 * (= conn_rule_v2_from in kr8_rings_config, 2026-12-06 17:00 UTC). Until then the old rule (daily tasks on 3 days) shows everywhere;
 * from then: a friend counts when they pass the face check and come back on another day (within their first 7 days).
 * The server's kr8_rules_v3_me sends rule_v2_from (m305); this constant is the fallback and the date for screens without that data.
 */
import { tx } from './tx';
export const CONN_RULE_V2_FROM = Date.parse('2026-12-06T17:00:00Z');

/** true once the new Connectors rule is in force (server date first, this constant otherwise) */
export function connRuleV2(now: number = Date.now(), serverFrom?: string | null): boolean {
  const t = serverFrom ? Date.parse(serverFrom) : NaN;
  return now >= (Number.isFinite(t) ? t : CONN_RULE_V2_FROM);
}

/** One language at a time: Thai mode Thai, every other mode English. */
export const CONN_V2 = {
  en: { line: 'A friend counts when they pass the face check and come back on another day.',
    news: 'New from Monday 7 Dec: a friend counts when they pass the face check and come back on another day.' },
  th: { line: 'เพื่อนจะนับเมื่อสแกนหน้าผ่าน และกลับมาเปิดกริ๊ง!อีกวัน',
    news: 'ใหม่ตั้งแต่วันจันทร์ 7 ธ.ค.: เพื่อนจะนับเมื่อสแกนหน้าผ่าน และกลับมาเปิดกริ๊ง!อีกวัน' },
} as const;
export const connV2Tx = (lang: string) => (lang === 'th' ? CONN_V2.th : tx(CONN_V2.en));
