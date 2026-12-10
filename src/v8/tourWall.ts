/**
 * The People step's wall of real, face-checked members (8 Dec 2026, v4.1). ONE sprite (public/media/parrots/wall.webp, 72 px tiles, built at build time by scripts/build_tour_wall.py
 * from the public kr8_people_peek list) + a tiny json (tile size, columns, count, how many lead tiles). Nothing is read from the database at run time, so a first-time visitor
 * downloads about 160 KB instead of megabytes of photos. No names, ids or numbers are in either file; none is ever shown.
 */
const base = () => ((import.meta as unknown as { env?: Record<string, string> }).env?.BASE_URL) || '/';
export interface Wall { tile: number; cols: number; n: number; /** rows of the sprite (from the picture) */ rows?: number; /** the first faces that deal out large (the women, Nut, Otop) */ lead: number; url: string }
export const WALL_COLS = 6;   // columns of the wall on screen

let cache: Promise<Wall | null> | null = null;
/** reads the json once and warms the sprite; null when anything fails (the step then shows the birds alone, never a made-up face) */
export function loadWall(): Promise<Wall | null> {
  if (!cache) {
    cache = (async () => {
      const root = `${base()}media/parrots/`;
      const j = await (await fetch(`${root}wall.json`)).json() as { tile: number; cols: number; n: number; lead: number };
      if (!(j.n > 0 && j.cols > 0 && j.tile > 0)) return null;
      // 10 Dec: new URL for the corrected sprite (the cached old one had other columns, so faces came out stretched / squashed)
      const w: Wall = { tile: j.tile, cols: j.cols, n: j.n, lead: Math.min(j.lead || 0, j.n), url: `${root}wall.webp?v=10dec` };
      await new Promise<void>((ok) => {
        if (typeof Image === 'undefined') { ok(); return; }
        const i = new Image();
        // the columns come from the picture itself (width / tile), never only from the json: a sprite and json out of step can never distort a face again
        i.onload = () => { const c = Math.round(i.naturalWidth / j.tile); if (c > 0 && Math.abs(i.naturalWidth / j.tile - c) < 0.02) w.cols = c; if (i.naturalHeight > 0 && c > 0) w.rows = Math.round(i.naturalHeight / j.tile); i.decode?.().then(() => ok(), () => ok()); };
        i.onerror = () => ok(); i.src = w.url;
      });
      return w;
    })().catch(() => null);
  }
  return cache;
}
export const resetWall = () => { cache = null; };

/** where everything of the wall lies for a screen: integer tile size, 6 columns, the scroll from below to the last row at the bottom */
export interface WallGeo { cols: number; tw: number; rows: number; x0: number; H: number; y0: number; y1: number; bgW: number; bgH: number }
export function wallGeometry(w: Wall, vw: number, vh: number): WallGeo {
  // 9 Dec: the wall shows only women (a short list): fewer, bigger tiles so it still fills the screen (3 to 6 columns)
  const cols = Math.max(3, Math.min(WALL_COLS, Math.floor(Math.sqrt((w.n * vw) / vh))));
  const tw = Math.floor(vw / cols), rows = Math.ceil(w.n / cols), H = rows * tw;
  return { cols, tw, rows, x0: Math.round((vw - tw * cols) / 2), H, y0: Math.round(vh * 0.6), y1: H > vh ? vh - H : 0, bgW: w.cols * tw, bgH: (w.rows || Math.ceil(w.n / w.cols)) * tw };   // square tiles: the sprite is scaled by the same factor both ways
}
