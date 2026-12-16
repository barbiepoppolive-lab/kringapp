/**
 * 10 Dec fix: the Daily board's podium went blank ("—" and grey circles) whenever kr8_race_today failed.
 * kr8_race_today is slow (p50 ~4.7 s) and about 1 call in 17 hits the 8 s statement timeout (PostgREST 500, error 57014);
 * soiApi.read() turns that into null and the board drew an empty race. kr8_daily_top (the 5-minute cache, ~2 ms) carries the
 * same top places with names and photos in its `who` map, so the board falls back to it instead of showing an empty podium.
 */
import type { DailyTop } from './ret10';
import type { RaceToday } from './soiApi';

/** today's race built from the kr8_daily_top cache; null when the cache is off, not a revamp day, or has no named rows */
export function raceFromDailyTop(d: DailyTop | null | undefined): RaceToday | null {
  if (!d || !d.on || !d.rv || !Array.isArray(d.top)) return null;
  const who = d.who || {};
  const rows = d.top
    .filter((p) => p && typeof p.rank === 'number' && who[p.member_id])
    .map((p) => {
      const w = who[p.member_id];
      const points = typeof p.points === 'number' ? p.points : p.rings;
      return { rank: p.rank as number, member: { id: p.member_id, name: w.first_name, photo: w.photo ?? null }, points,
        member_hearts: 0, visitor_hearts: 0, rings: p.bonus || 0, thb: p.thb || 0, me: !!w.me };
    })
    .sort((a, b) => a.rank - b.rank);
  if (!rows.length) return null;
  const c = d.climber && who[d.climber.member_id] ? d.climber : null;
  const mine = rows.find((r) => r.me) || null;
  return {
    on: true, day: d.day || '', closes_at: '', final: d.state === 'won', rows,
    climber: c ? { member: { id: c.member_id, name: who[c.member_id].first_name, photo: who[c.member_id].photo ?? null }, points: c.points ?? c.rings, rings: c.bonus || 0 } : null,
    me: mine ? { rank: mine.rank, points: mine.points, next_rank: null, to_next: null, rings: mine.rings, thb: mine.thb } : null,
  };
}
