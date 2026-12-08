/**
 * The People step's wall of real, face-checked members (8 Dec 2026, v4.1). ONE sprite (public/media/parrots/wall.webp, 72 px tiles, built at build time by scripts/build_tour_wall.py
 * from the public kr8_people_peek list) + a tiny json (tile size, columns, count, how many lead tiles). Nothing is read from the database at run time, so a first-time visitor
 * downloads about 160 KB instead of megabytes of photos. No names, ids or numbers are in either file; none is ever shown.
 */
const base = () => ((import.meta as unknown as { env?: Record<string, string> }).env?.BASE_URL) || '/';
export interface Wall { tile: number; cols: number; n: number; /** the first faces that deal out large (the women, Nut, Otop) */ lead: number; url: string }
export const WALL_COLS = 6;   // columns of the wall on screen

let cache: Promise<Wall | null> | null = null;
/** reads the json once and warms the sprite; null when anything fails (the step then shows the birds alone, never a made-up face) */
export function loadWall(): Promise<Wall | null> {
  if (!cache) {
    cache = (async () => {
      const root = `${base()}media/parrots/`;
      const j = await (await fetch(`${root}wall.json`)).json() as { tile: number; cols: number; n: number; lead: number };
      if (!(j.n > 0 && j.cols > 0 && j.tile > 0)) return null;
      const w: Wall = { tile: j.tile, cols: j.cols, n: j.n, lead: Math.min(j.lead || 0, j.n), url: `${root}wall.webp` };
      await new Promise<void>((ok) => { if (typeof Image === 'undefined') { ok(); return; } const i = new Image(); i.onload = () => ok(); i.onerror = () => ok(); i.src = w.url; });
      return w;
    })().catch(() => null);
  }
  return cache;
}
export const resetWall = () => { cache = null; };

/** where everything of the wall lies for a screen: integer tile size, 6 columns, the scroll from below to the last row at the bottom */
export interface WallGeo { tw: number; rows: number; x0: number; H: number; y0: number; y1: number; bgW: number; bgH: number }
export function wallGeometry(w: Wall, vw: number, vh: number): WallGeo {
  const tw = Math.floor(vw / WALL_COLS), rows = Math.ceil(w.n / WALL_COLS), H = rows * tw;
  return { tw, rows, x0: Math.round((vw - tw * WALL_COLS) / 2), H, y0: Math.round(vh * 0.6), y1: H > vh ? vh - H : 0, bgW: w.cols * tw, bgH: Math.ceil(w.n / w.cols) * tw };
}
