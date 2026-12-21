/**
 * Reads a wai from body points (MediaPipe pose: 0 nose, 2/5 eyes, 11/12 shoulders, 13/14 elbows, 15/16 wrists, 19/20 index knuckles).
 * Pure maths, so it can be tested without a camera. x and y are 0..1 of the frame; `aspect` is frame width / height.
 * The three levels follow the usual teaching (Thailand Foundation, Khaosod English, SBS Cultural Atlas):
 *   friend — fingertips at the tip of the nose, a small nod
 *   elder  — thumbs at the nose, fingertips between the eyebrows, a bow
 *   monk   — thumbs between the eyebrows, fingertips above the forehead, a deep bow
 */
export type WaiLevel = 'friend' | 'elder' | 'monk';
export interface Pt { x: number; y: number; visibility?: number }
export interface WaiRead {
  palms: boolean; height: 'none' | 'low' | 'ok' | 'high'; elbows: boolean; bow: boolean;
  /** shoulders-to-nose distance over shoulder width: it shrinks as the head bows */
  ratio: number; tipY: number; targetY: number; faceL: number; faceR: number;
}
const BOW: Record<WaiLevel, number> = { friend: 0.05, elder: 0.09, monk: 0.14 };

export function readWai(p: Pt[] | undefined, level: WaiLevel, aspect: number, base: number): WaiRead | null {
  if (!p || p.length < 23) return null;
  const vis = (i: number) => (p[i].visibility ?? 1) > 0.5;
  if (![0, 11, 12].every(vis)) return null;
  const X = (i: number) => p[i].x * aspect; const Y = (i: number) => p[i].y;
  const dist = (a: number, b: number) => Math.hypot(X(a) - X(b), Y(a) - Y(b));
  const sw = Math.abs(X(11) - X(12));
  if (sw < 0.12) return null;                       // too far away, or side on
  const nose = Y(0); const eye = (Y(2) + Y(5)) / 2; const d = Math.max(nose - eye, 0.012);
  const hands = [15, 16, 19, 20].every(vis);
  const palms = hands && dist(19, 20) < 0.4 * sw && dist(15, 16) < 0.6 * sw && Math.abs((X(19) + X(20)) / 2 - X(0)) < 0.45 * sw;
  // the model marks the index knuckle, not the fingertip: the tip lies further along the line from the wrist
  const tip = (ix: number, wr: number) => Y(ix) + 0.85 * (Y(ix) - Y(wr));
  const tipY = (tip(19, 15) + tip(20, 16)) / 2;
  const targetY = level === 'friend' ? nose : level === 'elder' ? eye - 0.3 * d : eye - 1.6 * d;
  const tol = (level === 'monk' ? 1.1 : 0.85) * d;
  const height = !palms ? 'none' : tipY > targetY + tol ? 'low' : tipY < targetY - tol ? 'high' : 'ok';
  const elbows = vis(13) && vis(14) ? Math.abs(X(13) - X(14)) < 1.6 * sw : true;
  const ratio = ((Y(11) + Y(12)) / 2 - nose) / sw;
  const bow = base > 0 && (base - ratio) / base >= BOW[level];
  return { palms, height, elbows, bow, ratio, tipY, targetY, faceL: Math.min(p[7]?.x ?? p[0].x, p[8]?.x ?? p[0].x), faceR: Math.max(p[7]?.x ?? p[0].x, p[8]?.x ?? p[0].x) };
}
export const waiDone = (r: WaiRead | null) => !!r && r.palms && r.height === 'ok' && r.elbows && r.bow;
