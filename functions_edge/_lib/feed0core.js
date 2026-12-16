// 16 Dec (slow-data speed): shared by /feed0 and /feed0img/*. The visitor feed used to carry every photo post as an inline base64
// picture (about 1.3 MB of a 1.4 MB answer), so on slow data the first Reel poster waited behind pictures far down the Feed.
// Now each such picture is stored once at the edge as its own small file (/feed0img/<id>-<hash>.<ext>) and the row only carries
// that address. The app loads the pictures lazily, only when they are near the screen. Same data, same order, same pictures.
const SUPA = 'https://pedxoxpammnyfnizljyj.supabase.co';
const KEY = 'sb_publishable_SaAf7mILfPPpCeAEvj79bA_Vz8JnCBN';   // the public publishable key (the same one inside every app page), not a secret
export const FRESH_S = 60, STALE_S = 600, SIGN_S = 3600;
const OK_PATH = /^[0-9a-f-]{36}\/[0-9a-f-]{36}\.(mp4|webm|mov|jpg|jpeg|webp)$/;
const H = { apikey: KEY, Authorization: 'Bearer ' + KEY, 'Content-Type': 'application/json' };
const EXT = { 'image/jpeg': 'jpg', 'image/jpg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif' };

// 0085 (17 Nov): visitors get the ranked order (kr8_feed_ranked) like members; one seed per Bangkok day, so every visitor in
// the 60-s cache window shares one stable order. If the ranked call is missing or fails, the old newest-first kr8_feed.
const bkkDay = () => new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
async function feedRows() {
  const rr = await fetch(`${SUPA}/rest/v1/rpc/kr8_feed_ranked`, { method: 'POST', headers: H,
    body: JSON.stringify({ p_area: null, p_limit: 60, p_offset: 0, p_seed: 'feed0:' + bkkDay() }) }).catch(() => null);
  if (rr && rr.ok) return rr.json();
  const fr = await fetch(`${SUPA}/rest/v1/rpc/kr8_feed`, { method: 'POST', headers: H, body: JSON.stringify({ p_area: null, p_limit: 60 }) });
  if (!fr.ok) throw new Error('feed ' + fr.status);
  return fr.json();
}

const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
/** data:image/...;base64,... -> { name, bytes, type } (or null if it is not a picture we can serve) */
async function splitPhoto(id, data) {
  const m = /^data:(image\/[a-z]+);base64,/i.exec(data || '');
  if (!m || !/^[0-9a-f-]{36}$/.test(String(id))) return null;
  const type = m[1].toLowerCase(), ext = EXT[type];
  if (!ext) return null;
  let bin;
  try { bin = atob(data.slice(m[0].length)); } catch { return null; }
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const h = hex(await crypto.subtle.digest('SHA-1', bytes)).slice(0, 10);
  return { name: `${id}-${h}.${ext}`, bytes, type };
}

export async function build(origin, cache) {
  const rows = await feedRows();
  const imgs = [];
  for (const r of rows || []) {
    if (r && typeof r.photo === 'string' && r.photo.startsWith('data:image/')) {
      const s = await splitPhoto(r.id, r.photo);
      if (s) { r.photo = '/feed0img/' + s.name; imgs.push(s); }
    }
  }
  await Promise.all(imgs.map((s) => cache.put(new Request(`${origin}/__feed0img/${s.name}`),
    new Response(s.bytes, { headers: { 'Content-Type': s.type, 'Cache-Control': `public, max-age=${STALE_S * 6}` } }))));
  const paths = [...new Set((rows || []).flatMap((r) => (r.kind === 'reel' ? [r.video_path, r.poster_path] : [])).filter((p) => p && OK_PATH.test(p)))];
  const signed = {};
  if (paths.length) {
    const sr = await fetch(`${SUPA}/storage/v1/object/sign/kr8-reels`, { method: 'POST', headers: H, body: JSON.stringify({ expiresIn: SIGN_S, paths }) });
    if (sr.ok) {
      for (const s of (await sr.json()) || []) {
        const tok = s && s.signedURL && !s.error ? new URL(s.signedURL, SUPA).searchParams.get('token') : null;
        if (tok && OK_PATH.test(s.path)) signed[s.path] = `/media/kr8-reels/${s.path}?t=${encodeURIComponent(tok)}`;
      }
    }
  }
  return JSON.stringify({ at: Date.now(), ttl: SIGN_S, rows, signed });
}

/** build a fresh copy and keep it in the edge cache */
export async function refresh(origin, cache) {
  const body = await build(origin, cache);
  await cache.put(new Request(`${origin}/__feed0/v3`), new Response(body, { headers: { 'Content-Type': 'application/json', 'Cache-Control': `public, max-age=${STALE_S}`, 'X-At': String(Date.now()) } }));
  return body;
}
