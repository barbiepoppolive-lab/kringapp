import { tx as tx8 } from './tx';
/**
 * "Photo with music" (10 Dec 2026, founder approved 4 screens) — data, effects maths and words. No React here (tested on its own).
 *
 * Library: 15 Pixabay tracks shipped with the app (public/media/music/library.json + <id>.m4a + <id>.jpg). Each track was
 * pre-processed offline: trend_start = the loudest 15 s with a strong entry (chorus / drop), beats[] (librosa), drops[] (energy
 * jumps) and a 96-bar waveform. Server: m338 (kr8_music_tracks, kr8_posts.music_*, 7-argument kr8_create_photo, kr8_post_music).
 *
 * Effects use CSS transform/opacity only, driven by requestAnimationFrame and read from audio.currentTime, so they stay smooth on
 * a low-end Android phone and stay on the beat even when the audio stalls.
 * One language per screen: Thai members see Thai, everyone else English.
 */
import { v5Client } from './v5Live';

export const CLIP_S = 15;
export type PmEffect = 'none' | 'zoom' | 'pulse' | 'pan' | 'shake' | 'fade';
export const PM_EFFECTS: readonly PmEffect[] = ['none', 'zoom', 'pulse', 'pan', 'shake', 'fade'] as const;
export const isEffect = (v: unknown): v is PmEffect => typeof v === 'string' && (PM_EFFECTS as readonly string[]).includes(v);

export interface PmTrack {
  id: string; title: string; artist: string; mood: string; licence: string; source_url: string;
  audio: string; cover: string; duration: number; bpm: number; trend_start: number;
  beats: number[]; drops: number[]; waveform: number[];
}
/** what a post carries (kr8_posts.music_track / music_start / music_effect) */
export interface PmChoice { track: string; start: number; effect: PmEffect }

const BASE = ((import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL || '/app/').replace(/\/?$/, '/');
export const pmUrl = (rel: string) => (/^(https?:|data:|blob:)/.test(rel) ? rel : BASE + rel.replace(/^\//, ''));

// ───────── library ─────────
const num = (v: unknown) => typeof v === 'number' && Number.isFinite(v);
const nums = (v: unknown): number[] => (Array.isArray(v) ? v.filter(num) as number[] : []);
/** Keeps only well-formed tracks; numbers sorted; trend_start clamped so the 15 s part fits. Exported for tests. */
export function parseLibrary(raw: unknown): PmTrack[] {
  const list = (raw && typeof raw === 'object' && Array.isArray((raw as { tracks?: unknown }).tracks)) ? (raw as { tracks: unknown[] }).tracks : [];
  const out: PmTrack[] = [];
  const seen = new Set<string>();
  for (const r of list) {
    if (!r || typeof r !== 'object') continue;
    const t = r as Record<string, unknown>;
    if (typeof t.id !== 'string' || !/^[a-z0-9-]{2,40}$/.test(t.id) || seen.has(t.id)) continue;
    if (typeof t.title !== 'string' || typeof t.audio !== 'string' || !num(t.duration) || (t.duration as number) <= CLIP_S) continue;
    const duration = t.duration as number;
    seen.add(t.id);
    out.push({
      id: t.id, title: t.title, artist: typeof t.artist === 'string' ? t.artist : '', mood: typeof t.mood === 'string' ? t.mood : '',
      licence: typeof t.licence === 'string' ? t.licence : '', source_url: typeof t.source_url === 'string' ? t.source_url : '',
      audio: t.audio, cover: typeof t.cover === 'string' ? t.cover : '', duration, bpm: num(t.bpm) ? (t.bpm as number) : 0,
      trend_start: clampStart(num(t.trend_start) ? (t.trend_start as number) : 0, duration),
      beats: nums(t.beats).filter((b) => b >= 0 && b <= duration).sort((a, b) => a - b),
      drops: nums(t.drops).filter((b) => b >= 0 && b <= duration).sort((a, b) => a - b),
      waveform: nums(t.waveform).map((v) => Math.max(0, Math.min(100, v))),
    });
  }
  return out;
}
let libP: Promise<PmTrack[]> | null = null;
/** one fetch per page; a failure is not cached (the next open tries again) */
export function loadLibrary(fetcher: typeof fetch = fetch): Promise<PmTrack[]> {
  if (!libP) {
    libP = fetcher(pmUrl('media/music/library.json'), { cache: 'force-cache' })
      .then((r) => { if (!r.ok) throw new Error('library ' + r.status); return r.json(); })
      .then(parseLibrary)
      .catch((e) => { libP = null; throw e; });
  }
  return libP;
}
export const _resetLibrary = () => { libP = null; };

// ───────── songs as blobs (iPhone) ─────────
// Cloudflare Pages answers a Range request for a static file with the whole file (200, not 206). iPhone Safari will not play
// an <audio> whose server ignores Range, so each song is fetched once as a whole file and played from a blob: URL
// (no Range needed). One blob per track for the page's life (15 tracks, ~2 MB each at most); a failed fetch is not cached
// and falls back to the plain URL (Android/desktop still play that).
const blobs = new Map<string, Promise<string>>();
const blobNow = new Map<string, string>();
export function pmAudioSrc(track: Pick<PmTrack, 'audio'>, fetcher: typeof fetch = fetch): Promise<string> {
  const url = pmUrl(track.audio);
  if (/^(data:|blob:)/.test(url)) return Promise.resolve(url);
  let p = blobs.get(url);
  if (!p) {
    const canBlob = typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function' && typeof fetcher === 'function';
    p = !canBlob ? Promise.resolve(url) : fetcher(url, { cache: 'force-cache' })
      .then((r) => { if (!r.ok) throw new Error('song ' + r.status); return r.blob(); })
      .then((b) => { const u = URL.createObjectURL(b); blobNow.set(url, u); return u; })
      .catch(() => { blobs.delete(url); return url; });
    blobs.set(url, p);
  }
  return p;
}
/** the blob: URL if the song is already here (so a tap can start it at once), else null */
export const pmAudioSrcNow = (track: Pick<PmTrack, 'audio'>): string | null => blobNow.get(pmUrl(track.audio)) || null;
export const _resetAudioSrc = () => { blobs.clear(); blobNow.clear(); };
let silent = '';
/** a 0.1 s silent WAV: played inside the member's tap while the song is still loading, so iPhone lets this element play later */
export function pmSilentSrc(): string {
  if (silent) return silent;
  const n = 800; const b = new Uint8Array(44 + n); const dv = new DataView(b.buffer);
  const w = (o: number, s: string) => { for (let i = 0; i < s.length; i++) b[o + i] = s.charCodeAt(i); };
  w(0, 'RIFF'); dv.setUint32(4, 36 + n, true); w(8, 'WAVEfmt '); dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 1, true);
  dv.setUint32(24, 8000, true); dv.setUint32(28, 8000, true); dv.setUint16(32, 1, true); dv.setUint16(34, 8, true); w(36, 'data'); dv.setUint32(40, n, true);
  b.fill(128, 44);
  let s = ''; for (let i = 0; i < b.length; i++) s += String.fromCharCode(b[i]);
  silent = 'data:audio/wav;base64,' + (typeof btoa === 'function' ? btoa(s) : '');
  return silent;
}

// ───────── times ─────────
/** a start (s) that keeps the whole 15 s part inside the track */
export function clampStart(start: number, duration: number): number {
  if (!Number.isFinite(start)) return 0;
  const max = Math.max(0, duration - CLIP_S);
  return Math.round(Math.max(0, Math.min(max, start)) * 100) / 100;
}
export const clipEnd = (start: number, duration: number) => Math.min(duration, start + CLIP_S);
export function fmtTime(s: number): string {
  const t = Math.max(0, Math.round(s));
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
}
/** "trending part" only when the member kept (about) the trending part */
export const onTrendPart = (t: PmTrack, start: number) => Math.abs(start - t.trend_start) <= 1.5;
/** the beats inside the clip [start, start+15) */
export function clipBeats(t: Pick<PmTrack, 'beats' | 'duration'>, start: number): number[] {
  const end = clipEnd(start, t.duration);
  return t.beats.filter((b) => b >= start && b < end);
}
/** moments for "Shake on drop": the drops inside the clip; none there → every 8th beat of the clip (a bar of 4 × 2) */
export function clipDrops(t: Pick<PmTrack, 'beats' | 'drops' | 'duration'>, start: number): number[] {
  const end = clipEnd(start, t.duration);
  const d = t.drops.filter((x) => x >= start && x < end);
  if (d.length) return d;
  const b = clipBeats(t, start);
  return b.filter((_, i) => i % 8 === 0);
}

/** Client check that mirrors the server's (m338): known track, start inside the track, effect from the list. */
export function validChoice(c: Partial<PmChoice> | null | undefined, lib: PmTrack[]): c is PmChoice {
  if (!c || typeof c.track !== 'string' || !isEffect(c.effect) || !num(c.start)) return false;
  const t = lib.find((x) => x.id === c.track);
  return !!t && (c.start as number) >= 0 && (c.start as number) <= t.duration - 1;
}
/** the 3 arguments kr8_create_photo (7-argument form) gets; no music → three nulls */
export function musicArgs(c: PmChoice | null): { p_music_track: string | null; p_music_start: number | null; p_music_effect: PmEffect | null } {
  if (!c) return { p_music_track: null, p_music_start: null, p_music_effect: null };
  return { p_music_track: c.track, p_music_start: Math.round(c.start * 100) / 100, p_music_effect: c.effect };
}

// ───────── effects (pure: time in → transform out) ─────────
export interface PmFrame { scale: number; x: number; y: number; opacity: number }
const ease = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
/** the last moment in a sorted list at or before t (binary search), or -1 */
export function lastAtOrBefore(list: number[], t: number): number {
  let lo = 0; let hi = list.length - 1; let ans = -1;
  while (lo <= hi) { const m = (lo + hi) >> 1; if (list[m] <= t) { ans = m; lo = m + 1; } else hi = m - 1; }
  return ans;
}
/**
 * One frame of an effect. t = audio time in the track (s); start = the clip start; beats / drops = clip lists (sorted).
 * Pixel offsets are in % of the photo box so the same numbers work at every size.
 */
export function effectFrame(effect: PmEffect, t: number, start: number, beats: number[], drops: number[]): PmFrame {
  const p = Math.max(0, Math.min(1, (t - start) / CLIP_S));   // 0..1 through the 15 s part
  switch (effect) {
    case 'zoom': return { scale: 1 + 0.14 * ease(p), x: 0, y: 0, opacity: 1 };
    case 'pan': { const k = ease(p); return { scale: 1.16, x: -6 + 12 * k, y: 0, opacity: 1 }; }
    case 'pulse': {
      const i = lastAtOrBefore(beats, t);
      const since = i < 0 ? 9 : t - beats[i];
      const kick = since < 0.32 ? Math.exp(-since * 11) : 0;   // fast up, ~0.3 s decay
      return { scale: 1.03 + 0.055 * kick, x: 0, y: 0, opacity: 1 };
    }
    case 'shake': {
      const i = lastAtOrBefore(drops, t);
      const since = i < 0 ? 9 : t - drops[i];
      if (since > 0.6) return { scale: 1.06, x: 0, y: 0, opacity: 1 };
      const amp = (1 - since / 0.6) * 2.2;
      return { scale: 1.06 + 0.05 * (1 - since / 0.6), x: Math.sin(since * 70) * amp, y: Math.cos(since * 55) * amp * 0.6, opacity: 1 };
    }
    case 'fade': {
      const end = CLIP_S;
      const at = Math.max(0, t - start);
      const o = Math.min(ease(at / 1.4), ease((end - at) / 1.2));
      return { scale: 1.02 + 0.03 * p, x: 0, y: 0, opacity: 0.12 + 0.88 * o };
    }
    default: return { scale: 1, x: 0, y: 0, opacity: 1 };
  }
}
export const frameCss = (f: PmFrame) => `translate3d(${f.x.toFixed(2)}%, ${f.y.toFixed(2)}%, 0) scale(${f.scale.toFixed(4)})`;

// ───────── search ─────────
export function searchTracks(q: string, lib: PmTrack[], lang: string): PmTrack[] {
  const s = q.trim().toLowerCase();
  if (!s) return lib;
  const tx = pmTx(lang);
  return lib.filter((t) => [t.title, t.artist, t.mood, tx.moods[t.mood] || ''].some((v) => v.toLowerCase().includes(s)));
}

// ───────── server ─────────
/** music of feed posts (m338 kr8_post_music); fails soft to {} so the feed never breaks */
export async function postMusic(ids: string[]): Promise<Record<string, PmChoice>> {
  const list = ids.filter((x) => /^[0-9a-f-]{36}$/.test(x)).slice(0, 100);
  if (!list.length) return {};
  try {
    const c = await v5Client();
    const res = await c.rpc('kr8_post_music', { p_ids: list });
    if (res.error || !Array.isArray(res.data)) return {};
    return parsePostMusic(res.data);
  } catch { return {}; }
}
export function parsePostMusic(rows: unknown[]): Record<string, PmChoice> {
  const out: Record<string, PmChoice> = {};
  for (const r of rows) {
    const o = r as { id?: unknown; track?: unknown; start?: unknown; effect?: unknown };
    if (typeof o?.id !== 'string' || typeof o.track !== 'string') continue;
    const start = typeof o.start === 'number' ? o.start : Number(o.start);
    out[o.id] = { track: o.track, start: Number.isFinite(start) ? start : 0, effect: isEffect(o.effect) ? o.effect : 'none' };
  }
  return out;
}

// ───────── words (one language per screen) ─────────
interface PmTx {
  addMusic: string; changeMusic: string; removeMusic: string; search: string; trending: string; dragToMove: string; done: string;
  effect: string; post: string; noSongs: string; loadErr: string; trendingPart: string; back: string; soundOn: string; soundOff: string;
  play: string; fx: Record<PmEffect, string>; moods: Record<string, string>;
}
const EN: PmTx = {
  addMusic: 'Add music', changeMusic: 'Change music', removeMusic: 'Remove music', search: 'Search music', trending: 'Trending part',
  dragToMove: 'Drag to move', done: 'Done', effect: 'Effect', post: 'Post', noSongs: 'No songs found', loadErr: 'Music didn’t load. Try again.',
  trendingPart: 'trending part', back: 'Back', soundOn: 'Sound on', soundOff: 'Sound off', play: 'Play',
  fx: { none: 'None', zoom: 'Slow zoom', pulse: 'Beat pulse', pan: 'Pan', shake: 'Shake on drop', fade: 'Fade' },
  moods: { upbeat: 'Upbeat', lofi: 'Lo-fi café', citynight: 'City night', rnb: 'Chill R&B', edm: 'EDM drop', acoustic: 'Sunset acoustic' },
};
const TH: PmTx = {
  addMusic: 'เพิ่มเพลง', changeMusic: 'เปลี่ยนเพลง', removeMusic: 'เอาเพลงออก', search: 'ค้นหาเพลง', trending: 'ท่อนฮิต',
  dragToMove: 'ลากเพื่อเลือกท่อน', done: 'เสร็จ', effect: 'เอฟเฟกต์', post: 'โพสต์', noSongs: 'ไม่เจอเพลงที่หา', loadErr: 'โหลดเพลงไม่ได้ ลองอีกครั้งนะ',
  trendingPart: 'ท่อนฮิต', back: 'กลับ', soundOn: 'เปิดเสียง', soundOff: 'ปิดเสียง', play: 'เล่น',
  fx: { none: 'ไม่มี', zoom: 'ซูมช้าๆ', pulse: 'เต้นตามบีท', pan: 'เลื่อนภาพ', shake: 'สั่นตอนดรอป', fade: 'จางเข้า-ออก' },
  moods: { upbeat: 'สนุกๆ', lofi: 'โลไฟคาเฟ่', citynight: 'ไนท์ซิตี้', rnb: 'อาร์แอนด์บีชิลๆ', edm: 'อีดีเอ็มมันส์ๆ', acoustic: 'อะคูสติกยามเย็น' },
};
export const pmTx = (lang: string): PmTx => (lang === 'th' ? TH : tx8(EN));
