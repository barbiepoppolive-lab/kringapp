/**
 * Go-together countdown (17 Dec 2026 fix): compares BANGKOK calendar dates, never hours rounded up.
 * Same Bangkok day -> "Today · 18:00", next day -> "Tomorrow · 18:00", later -> "In 3 days · Sat 20 Dec". One language at a time.
 */
import { tx, dateLoc } from './tx';
const BKK = 'Asia/Bangkok';
const ymd = (d: Date) => { try { return new Intl.DateTimeFormat('en-CA', { timeZone: BKK, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d); } catch { return d.toISOString().slice(0, 10); } };
const dayNo = (s: string) => { const [y, m, d] = s.split('-').map(Number); return Math.round(Date.UTC(y, (m || 1) - 1, d || 1) / 86400_000); };
/** whole Bangkok calendar days from now until iso (0 = today, 1 = tomorrow, negative = past) */
export function bkkDaysUntil(iso: string, now: Date = new Date()): number {
  const t = new Date(iso);
  if (Number.isNaN(t.getTime())) return 0;
  return dayNo(ymd(t)) - dayNo(ymd(now));
}
const timeStr = (iso: string) => { try { return new Intl.DateTimeFormat('en-GB', { timeZone: BKK, hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(iso)); } catch { return ''; } };
export const goDayStr = (iso: string, th: boolean) => { try { return new Intl.DateTimeFormat((th ? 'th-TH' : dateLoc()), { timeZone: BKK, weekday: 'short', day: 'numeric', month: 'short' }).format(new Date(iso)); } catch { return ''; } };
/** "Today · 18:00" / "Tomorrow · 18:00" / "In 5 days · Mon 22 Dec" (date-only events: "Today" / "Tomorrow · Fri 18 Dec") */
export function goWhen(th: boolean, iso: string, dateOnly = false, now: Date = new Date()): string {
  const d = bkkDaysUntil(iso, now);
  const tm = dateOnly ? '' : timeStr(iso);
  if (d <= 0) return tm ? `${th ? 'วันนี้' : tx('Today')} · ${th ? `${tm} น.` : tm}` : (th ? 'วันนี้' : tx('Today'));
  if (d === 1) return `${th ? 'พรุ่งนี้' : tx('Tomorrow')} · ${tm ? (th ? `${tm} น.` : tm) : goDayStr(iso, th)}`;
  return `${th ? `อีก ${d} วัน` : tx("In {0} days", d)} · ${goDayStr(iso, th)}`;
}
