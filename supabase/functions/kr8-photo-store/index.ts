// kr8-photo-store (m312, 5 Dec 2026): new member card photos (and photo posts) go to Storage as files, so People / Feed send short
// links instead of the whole picture. Robot only (pg_cron kr8_photo_store_kick every 10 min -> x-kring-robot = FACE_ROBOT_KEY, the
// same key as kr8-twin-blur). Reads photos saved after m312 with the service role (kr8_photo_store_todo), uploads to the public
// bucket kr8-avatars under a random name, and records the links with kr8_photo_store_put. The member's data: URL is never changed.
// Files: <tok>.jpg (the original bytes, "full" + "card") and <tok>_t.jpg (160 px short side, "thumb"). Older photos were done by
// the one-off script upload_photos.py (WebP card + thumb). Deploy with verify_jwt = false.
import jpeg from 'npm:jpeg-js@0.4.4';

const SUPA = (Deno.env.get('SUPABASE_URL') ?? '').replace(/\/$/, '');
const SR = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
const ROBOT = Deno.env.get('FACE_ROBOT_KEY') ?? '';
const BUCKET = 'kr8-avatars';
const THUMB = 160;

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
class BadPhoto extends Error {}
const hex = (n: number) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => b.toString(16).padStart(2, '0')).join('');

/** area-average downscale so the SHORT side is `s` px (never upscales); RGBA in, RGBA out */
export function shrink(rgba: Uint8Array, w: number, h: number, s: number): { data: Uint8Array; width: number; height: number } {
  const k = Math.min(1, s / Math.min(w, h));
  const W = Math.max(1, Math.round(w * k)), H = Math.max(1, Math.round(h * k));
  if (W === w && H === h) return { data: rgba, width: w, height: h };
  const out = new Uint8Array(W * H * 4);
  for (let ty = 0; ty < H; ty++) {
    const ya = Math.floor(ty * h / H), yb = Math.max(ya + 1, Math.floor((ty + 1) * h / H));
    for (let tx = 0; tx < W; tx++) {
      const xa = Math.floor(tx * w / W), xb = Math.max(xa + 1, Math.floor((tx + 1) * w / W));
      let r = 0, g = 0, b = 0, n = 0;
      for (let y = ya; y < yb; y++) for (let x = xa; x < xb; x++) { const i = (y * w + x) * 4; r += rgba[i]; g += rgba[i + 1]; b += rgba[i + 2]; n++; }
      const o = (ty * W + tx) * 4; out[o] = r / n; out[o + 1] = g / n; out[o + 2] = b / n; out[o + 3] = 255;
    }
  }
  return { data: out, width: W, height: H };
}

async function put(path: string, body: Uint8Array, type: string): Promise<string> {
  const r = await fetch(`${SUPA}/storage/v1/object/${BUCKET}/${path}`, {
    method: 'POST', body,
    headers: { apikey: SR, Authorization: `Bearer ${SR}`, 'Content-Type': type, 'cache-control': 'max-age=31536000', 'x-upsert': 'false' },
  });
  if (!r.ok) throw new Error(`upload ${r.status} ${(await r.text()).slice(0, 160)}`);
  return `${SUPA}/storage/v1/object/public/${BUCKET}/${path}`;
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ error: 'POST' }, 405);
  if (ROBOT.length < 32 || req.headers.get('x-kring-robot') !== ROBOT) return json({ error: 'ROBOT_ONLY' }, 403);
  let limit = 12;
  try { const b = await req.json(); limit = Math.min(Math.max(Number(b?.limit) || 12, 1), 30); } catch { /* default */ }
  const todo = await rpc<{ kind: 'member' | 'post'; ref_id: string; src_md5: string; photo: string }[]>('kr8_photo_store_todo', { p_limit: limit });
  let done = 0, bad = 0;
  for (const t of todo || []) {
    try {
      const m = (t.photo || '').match(/^data:image\/(jpeg|jpg|png|webp);base64,(.+)$/i);
      if (!m) throw new BadPhoto('not a base64 image');
      const raw = b64ToBytes(m[2]);
      const pre = t.kind === 'post' ? 'p' : 'm';
      const tok = hex(16);
      const isJpeg = /^jpe?g$/i.test(m[1]);
      const ext = isJpeg ? 'jpg' : m[1].toLowerCase();
      const full = await put(`${pre}/${tok}.${ext}`, raw, isJpeg ? 'image/jpeg' : `image/${ext}`);
      let thumb = full, w: number | null = null, h: number | null = null, tb: number | null = null;
      if (isJpeg) {
        let img: { width: number; height: number; data: Uint8Array };
        try { img = jpeg.decode(raw, { useTArray: true, maxMemoryUsageInMB: 256 }) as typeof img; } catch (e) { throw new BadPhoto(`decode ${String(e).slice(0, 120)}`); }
        w = img.width; h = img.height;
        const s = shrink(img.data as Uint8Array, img.width, img.height, THUMB);
        const enc = jpeg.encode({ data: s.data, width: s.width, height: s.height }, 80);
        thumb = await put(`${pre}/${tok}_t.jpg`, enc.data as Uint8Array, 'image/jpeg');
        tb = (enc.data as Uint8Array).length;
      }
      await rpc('kr8_photo_store_put', { p_kind: t.kind, p_ref: t.ref_id, p_md5: t.src_md5, p_full: full, p_card: full, p_thumb: thumb,
        p_w: w, p_h: h, p_full_b: raw.length, p_card_b: raw.length, p_thumb_b: tb });
      done++;
    } catch (e) {
      bad++;
      console.log(JSON.stringify({ photo_store_error: String(e).slice(0, 200), kind: t.kind }));
      // a picture that can't be read is skipped for good (the old data: URL keeps showing); network trouble is retried next run
      if (e instanceof BadPhoto) try { await rpc('kr8_photo_store_skip_add', { p_kind: t.kind, p_ref: t.ref_id, p_md5: t.src_md5, p_reason: String(e).slice(0, 280) }); } catch { /* next run */ }
    }
  }
  return json({ done, bad, todo: (todo || []).length });
});
