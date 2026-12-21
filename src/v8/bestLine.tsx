/**
 * Daily rules v2 (founder 13 Dec): one small pitch line on Ask BKK, Soi, This or That and the Post screen:
 * "Best post of the day wins +10 Rings". Only while kr8_rings_config.daily_rules_v2 is on (d2Switch); nothing at all before.
 * One language at a time: Thai in Thai mode, English for every other language (same rule as the daily race strings).
 */
import { tx } from './tx';
import { useD2 } from './d2Switch';
import './bestLine.css';

export const BEST_LINE: Record<'en' | 'th', string> = {
  en: 'Best post of the day wins +10 Rings',
  th: 'โพสต์ที่ดีที่สุดของวันได้ +10 ริง',
};
export const bestLineText = (lang: string) => (lang === 'th' ? BEST_LINE.th : tx(BEST_LINE.en));

export function BestPostLine(props: { lang: string; id: string; cls?: string }) {
  const on = useD2();
  if (!on) return null;
  const th = props.lang === 'th';
  return (
    <p className={`bpl${props.cls ? ' ' + props.cls : ''}`} id={props.id} lang={th ? 'th' : 'en'} data-best-line="1">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 4h8v5a4 4 0 0 1-8 0z" /><path d="M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8.5 20h7M9.5 17h5" /></svg>
      <span>{bestLineText(props.lang)}</span>
    </p>
  );
}
