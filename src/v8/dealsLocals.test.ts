import { describe, it, expect } from 'vitest';
import { airBand, airBad, arrivalWindow, drinksNow, eventsAhead, liveScams, scamFade, stayInfo, verdict, SAMPLE_SCAMS } from './dealsLocals';
import { demoDates } from './tripKit';

const at = (bkkIso: string) => new Date(bkkIso + '+07:00');   // a Bangkok wall-clock time

describe('Deals traveller tools (3 Dec 2026)', () => {
  it('stay counter: day X of 30, nudge from day 23, before and after the trip', () => {
    const d = { arrive: '2026-12-01', depart: '2026-12-30' };
    expect(stayInfo(d, at('2026-11-28T10:00:00'))).toEqual({ kind: 'before', days: 3 });
    expect(stayInfo(d, at('2026-12-01T00:30:00'))).toMatchObject({ kind: 'in', day: 1, nudge: false });
    expect(stayInfo(d, at('2026-12-22T23:59:00'))).toMatchObject({ kind: 'in', day: 22, nudge: false });
    expect(stayInfo(d, at('2026-12-23T08:00:00'))).toMatchObject({ kind: 'in', day: 23, nudge: true, left: 7 });
    expect(stayInfo(d, at('2026-12-31T08:00:00'))).toEqual({ kind: 'past' });
    expect(stayInfo(null)).toEqual({ kind: 'none' });
  });
  it('uses the Bangkok date, not UTC (01:00 in Bangkok is still the previous day in UTC)', () => {
    expect(stayInfo({ arrive: '2026-12-05', depart: '2026-12-09' }, at('2026-12-05T01:00:00'))).toMatchObject({ kind: 'in', day: 1 });
  });
  it('drinks clock follows the law: 11:00–14:00 and 17:00–24:00 only', () => {
    expect(drinksNow(at('2026-12-03T10:59:00'))).toEqual({ ok: false, from: '11:00' });
    expect(drinksNow(at('2026-12-03T11:00:00'))).toEqual({ ok: true, until: '14:00' });
    expect(drinksNow(at('2026-12-03T14:00:00'))).toEqual({ ok: false, from: '17:00' });
    expect(drinksNow(at('2026-12-03T17:00:00'))).toEqual({ ok: true, until: '00:00' });
    expect(drinksNow(at('2026-12-03T23:59:00'))).toEqual({ ok: true, until: '00:00' });
    expect(drinksNow(at('2026-12-04T00:00:00'))).toEqual({ ok: false, from: '11:00' });
  });
  it('air bands use the Thai 37.5 µg/m³ limit', () => {
    expect(airBand(20)).toBe('good'); expect(airBand(37.5)).toBe('moderate'); expect(airBand(38)).toBe('high'); expect(airBand(90)).toBe('veryhigh');
    expect(airBad(37.5)).toBe(false); expect(airBad(40)).toBe(true); expect(airBad(null)).toBe(false);
  });
  it('arrival-day local shows from the arrival date for its first day and night only', () => {
    const d = { arrive: '2026-12-12', depart: '2026-12-19' };
    expect(arrivalWindow(d, at('2026-12-11T23:00:00'))).toBe(false);
    expect(arrivalWindow(d, at('2026-12-12T08:00:00'))).toBe(true);
    expect(arrivalWindow(d, at('2026-12-13T09:00:00'))).toBe(true);
    expect(arrivalWindow(d, at('2026-12-13T12:30:00'))).toBe(false);
  });
  it('events: past ones drop off, an event already on is marked on', () => {
    const e = eventsAhead(at('2026-12-06T12:00:00'));
    expect(e.find((x) => x.id === 'danish-bazaar')).toBeUndefined();
    expect(e.find((x) => x.id === 'onebkk-market')?.on).toBe(true);
    expect(e[e.length - 1].id).toBe('river-countdown');
  });
  it('scam reports fade and disappear after 48 hours', () => {
    const now = Date.parse('2026-12-03T12:00:00Z');
    expect(scamFade(now, now)).toBe(1);
    expect(scamFade(now - 24 * 3600e3, now)).toBeCloseTo(0.5);
    expect(liveScams([...SAMPLE_SCAMS(now), { id: 'old', what: { en: 'x', th: 'x' }, where: { en: 'y', th: 'y' }, at: now - 49 * 3600e3, confirms: 1 }], now).map((r) => r.id)).not.toContain('old');
  });
  it('price verdict needs two answers, then the majority', () => {
    expect(verdict({ fair: 1, high: 0 })).toBe('wait'); expect(verdict({ fair: 1, high: 5 })).toBe('high'); expect(verdict({ fair: 3, high: 1 })).toBe('fair');
  });
  it('test switches give the right trip dates', () => {
    const now = at('2026-12-03T20:00:00');
    expect(demoDates('landed', now)?.arrive).toBe('2026-12-03');
    expect(stayInfo(demoDates('day24', now), now)).toMatchObject({ kind: 'in', day: 24, nudge: true });
    expect(demoDates('', now)).toBeNull();
  });
});
