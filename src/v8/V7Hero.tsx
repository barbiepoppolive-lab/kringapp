/**
 * 8 Dec board v4: the prize hero. The big prize money, the split as small chips, the live countdown (d/h, then h/m under a day, then m/s
 * under an hour). A slow ring shimmer is the only motion (none when the browser asks for reduced motion).
 */
import { rv7Tx } from './rv7Strings';
import { Tip } from './V9Info';
import { RingsMark } from './IconRail';

/** "5d 12h" · "5h 12m" (under 24 h) · "12m 05s" (under 1 h) · "0m 00s" once over. units = the language's d|h|m|s (may carry spaces). */
export function fmtLeft(ms: number, units: string[] = ['d', 'h', 'm', 's']): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  const d = Math.floor(s / 86400), h = Math.floor(s / 3600) % 24, m = Math.floor(s / 60) % 60, sec = s % 60;
  const [ud, uh, um, us] = units;
  if (s >= 86400) return `${d}${ud} ${h}${uh}`;
  if (s >= 3600) return `${h}${uh} ${m}${um}`;
  return `${m}${um} ${String(sec).padStart(2, '0')}${us}`;
}
/** "2d 11:24:36" (a day or more) · "10:24:36" (under a day). units = the language's d|h|m|s (only the day unit is printed). */
export function fmtClock(ms: number, units: string[] = ['d', 'h', 'm', 's']): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  const d = Math.floor(s / 86400), h = Math.floor(s / 3600) % 24, m = Math.floor(s / 60) % 60, sec = s % 60;
  const p2 = (n: number) => String(n).padStart(2, '0');
  return `${d > 0 ? `${d}${units[0]} ` : ''}${p2(h)}:${p2(m)}:${p2(sec)}`;
}
export const unitsOf = (lang: string): string[] => { const u = rv7Tx(lang)('cvUnits').split('|'); return u.length === 4 ? u : ['d', 'h', 'm', 's']; };

const baht = (n: number) => `฿${Math.round(n).toLocaleString('en-US')}`;
const SHOWN = 3;

export function PrizeHero(props: { lang: string; kind: 'week' | 'day'; prizes: number[]; end: number; now: number; info?: string }) {
  const t = rv7Tx(props.lang);
  const list = props.prizes.filter((x) => x > 0);
  const total = list.reduce((a, b) => a + b, 0);
  if (!total) return null;
  const left = fmtLeft(props.end - props.now, unitsOf(props.lang));
  return (
    <section className="hr7" id="bv7Hero" data-kind={props.kind}>
      <span className="hr7-ring" aria-hidden="true"><i /><RingsMark /></span>
      <div className="hr7-t">
        <b className="hr7-amt">{t(props.kind === 'week' ? 'heroWeek' : 'heroDay', baht(total))}{props.info ? <Tip lang={props.lang} text={props.info} /> : null}</b>
        <div className="hr7-sub">
          <span className="hr7-chips">{list.slice(0, SHOWN).map((x, i) => <em key={i}>{baht(x)}</em>)}{list.length > SHOWN ? <em className="more">{t('cvMore', list.length - SHOWN)}</em> : null}</span>
          <span className="hr7-left" id="bv7HeroLeft" role="timer" aria-label={t('heroLeft', left)}><i className="hr7-dot" aria-hidden="true" /><span className="hr7-cl">{t('heroCloses')}</span><b>{fmtClock(props.end - props.now, unitsOf(props.lang))}</b></span>
        </div>
      </div>
    </section>
  );
}
