// kr8-twin-blur (m282, 2 Dec 2026): makes the tiny blurred thumbnail a Vote twin card shows before the reveal.
// Robot only (pg_cron kr8_twin_blur_kick -> x-kring-robot = FACE_ROBOT_KEY). Reads card photos with the service role
// (kr8_twin_blur_todo), shrinks each to 12x16 px (box average of a centred 3:4 crop, so no face detail survives),
// encodes a ~0.5 KB JPEG and stores it with kr8_twin_blur_set. The original photo never leaves the server.
import jpeg from 'npm:jpeg-js@0.4.4';

const SUPA = (Deno.env.get('SUPABASE_URL') ?? '').replace(/\/$/, '');
const SR = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
const ROBOT = Deno.env.get('FACE_ROBOT_KEY') ?? '';
const W = 12, H = 16;

const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { 'Content-Type': 'application/json' } });

async function rpc<T>(fn: string, args: Record<string, unknown>): Promise<T> {
  const r = await fetch(`${SUPA}/rest/v1/rpc/${fn}`, {
    method: 'POST', body: JSON.stringify(args),
    headers: { apikey: SR, Authorization: `Bearer ${SR}`, 'Content-Type': 'application/json' },
  });
  const t = await r.text();
  if (!r.ok) throw new Error(`${fn} ${r.status} ${t.slice(0, 200)}`);
  return (t ? JSON.parse(t) : null) as T;
}

function b64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
function bytesToB64(u: Uint8Array): string {
  let s = '';
  for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000));
  return btoa(s);
}

/** centred 3:4 crop, box-averaged down to W x H, then a light 3x3 smooth */
export function tiny(rgba: Uint8Array, w: number, h: number): Uint8Array {
  let cw = w, ch = Math.round(w * H / W);
  if (ch > h) { ch = h; cw = Math.round(h * W / H); }
  const x0 = Math.floor((w - cw) / 2), y0 = Math.floor((h - ch) / 2);
  const px = new Float64Array(W * H * 3);
  for (let ty = 0; ty < H; ty++) {
    const ya = y0 + Math.floor(ty * ch / H), yb = Math.max(ya + 1, y0 + Math.floor((ty + 1) * ch / H));
    for (let tx = 0; tx < W; tx++) {
      const xa = x0 + Math.floor(tx * cw / W), xb = Math.max(xa + 1, x0 + Math.floor((tx + 1) * cw / W));
      let r = 0, g = 0, b = 0, n = 0;
      for (let y = ya; y < yb; y += 2) for (let x = xa; x < xb; x += 2) { const i = (y * w + x) * 4; r += rgba[i]; g += rgba[i + 1]; b += rgba[i + 2]; n++; }
      const o = (ty * W + tx) * 3; px[o] = r / Math.max(n, 1); px[o + 1] = g / Math.max(n, 1); px[o + 2] = b / Math.max(n, 1);
    }
  }
  const out = new Uint8Array(W * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let r = 0, g = 0, b = 0, n = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const yy = y + dy, xx = x + dx; if (yy < 0 || yy >= H || xx < 0 || xx >= W) continue;
      const o = (yy * W + xx) * 3; r += px[o]; g += px[o + 1]; b += px[o + 2]; n++;
    }
    const i = (y * W + x) * 4; out[i] = r / n; out[i + 1] = g / n; out[i + 2] = b / n; out[i + 3] = 255;
  }
  return out;
}

/** m303: photo quality 0..1 from the 12x16 thumb (RGBA): light in the upper middle, where a portrait's face sits (best near 175 of
 *  255, so dim selfies and blown-out shots score lower), plus overall contrast. Used only to choose which voter the This or That
 *  landing reveals; nothing about the face itself. */
export function thumbQ(px: Uint8Array): number {
  const Y = (i: number) => 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2];
  let c = 0, cn = 0, a = 0, a2 = 0, n = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const v = Y((y * W + x) * 4); a += v; a2 += v * v; n++;
    if (y >= 2 && y < 10 && x >= 3 && x < 9) { c += v; cn++; }
  }
  const L = c / cn, sd = Math.sqrt(Math.max(0, a2 / n - (a / n) ** 2));
  const q = 0.7 * Math.max(0, 1 - Math.abs(L - 175) / 110) + 0.3 * Math.min(sd / 45, 1);
  return Math.round(Math.min(1, Math.max(0, q)) * 1000) / 1000;
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ error: 'POST' }, 405);
  if (ROBOT.length < 32 || req.headers.get('x-kring-robot') !== ROBOT) return json({ error: 'ROBOT_ONLY' }, 403);
  let limit = 40;
  try { const b = await req.json(); limit = Math.min(Math.max(Number(b?.limit) || 40, 1), 50); } catch { /* default */ }
  const todo = await rpc<{ user_id: string; photo: string; md5: string }[]>('kr8_twin_blur_todo', { p_limit: limit });
  let done = 0, bad = 0;
  for (const t of todo || []) {
    try {
      const m = (t.photo || '').match(/^data:image\/(jpeg|jpg);base64,(.+)$/i);
      if (!m) { bad++; continue; }
      const img = jpeg.decode(b64ToBytes(m[2]), { useTArray: true, maxMemoryUsageInMB: 256 });
      const small = tiny(img.data as Uint8Array, img.width, img.height);
      const enc = jpeg.encode({ data: small, width: W, height: H }, 60);
      await rpc('kr8_twin_blur_set', { p_user: t.user_id, p_md5: t.md5, p_thumb: `data:image/jpeg;base64,${bytesToB64(enc.data)}` });
      done++;
    } catch (e) { bad++; console.log(JSON.stringify({ twin_blur_error: String(e).slice(0, 200) })); }
  }
  // m303: quality for thumbs without one (new thumbs from this run, and the one-time backfill). Skipped before m303 / after its undo.
  let qd = 0;
  try {
    const qt = await rpc<{ user_id: string; photo_md5: string; thumb: string }[]>('kr8_twin_blur_q_todo', { p_limit: 150 });
    for (const t of qt || []) {
      try {
        const m = (t.thumb || '').match(/^data:image\/jpeg;base64,(.+)$/i);
        if (!m) continue;
        const img = jpeg.decode(b64ToBytes(m[1]), { useTArray: true });
        if (img.width !== W || img.height !== H) continue;
        await rpc('kr8_twin_blur_q_set', { p_user: t.user_id, p_md5: t.photo_md5, p_q: thumbQ(img.data as Uint8Array) });
        qd++;
      } catch (e) { console.log(JSON.stringify({ twin_blur_q_error: String(e).slice(0, 200) })); }
    }
  } catch { /* m303 not applied */ }
  return json({ done, bad, todo: (todo || []).length, q: qd });
});
