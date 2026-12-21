// 21 Dec (speed fixes 1 + 2): /pimg/<post id>-<hash>.<ext> and /mimg/<member id>-<key>.<ext> turn a picture address from the
// member feed / People answer (m468) back into the picture. The database decides everything: kr8_pimg_get / kr8_mimg_get return
// the photo only when the address matches the photo exactly (hash; for members a salted key that only the database can make)
// AND the post / member may still be shown. Otherwise 404. The edge keeps a copy for 10 minutes, phones for 1 hour, so a hidden
// post or a removed photo stops being served within minutes. Nothing is listed: an address must be known to be asked for.
const SUPA = 'https://pedxoxpammnyfnizljyj.supabase.co';
const KEY = 'sb_publishable_SaAf7mILfPPpCeAEvj79bA_Vz8JnCBN';   // the public publishable key (the same one inside every app page), not a secret
const TYPE = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif' };
const MIME_EXT = { 'image/jpeg': 'jpg', 'image/jpg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif' };
export const EDGE_S = 600, PHONE_S = 3600;
const KINDS = {
  p: { re: /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}-[0-9a-f]{16}\.(jpg|png|webp|gif)$/, fn: 'kr8_pimg_get', cc: `public, max-age=${PHONE_S}` },
  m: { re: /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}-[0-9a-f]{32}\.(jpg|png|webp|gif)$/, fn: 'kr8_mimg_get', cc: `private, max-age=${PHONE_S}` },
};
const notFound = () => new Response('Not found', { status: 404, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });

/** data:image/...;base64,... -> bytes, only when its type matches the address's extension */
export function decode(data, ext) {
  const m = /^data:(image\/[a-z]+);base64,/i.exec(typeof data === 'string' ? data : '');
  if (!m || MIME_EXT[m[1].toLowerCase()] !== ext) return null;
  let bin;
  try { bin = atob(data.slice(m[0].length)); } catch { return null; }
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

export async function serveImg(kind, { request, params }) {
  const k = KINDS[kind];
  const name = Array.isArray(params.name) ? params.name.join('/') : String(params.name || '');
  if (!k || !k.re.test(name)) return notFound();
  const ext = name.slice(name.lastIndexOf('.') + 1);
  const out = (body) => new Response(body, { headers: { 'Content-Type': TYPE[ext], 'Cache-Control': k.cc, 'X-Content-Type-Options': 'nosniff' } });
  const cache = caches.default;
  const key = new Request(`${new URL(request.url).origin}/__${kind}img/${name}`);
  const hit = await cache.match(key);
  if (hit) return out(hit.body);
  let r;
  try {
    r = await fetch(`${SUPA}/rest/v1/rpc/${k.fn}`, { method: 'POST', headers: { apikey: KEY, Authorization: 'Bearer ' + KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_name: name }) });
  } catch { return new Response('Busy', { status: 503, headers: { 'Cache-Control': 'no-store' } }); }
  if (!r.ok) return r.status >= 500 ? new Response('Busy', { status: 503, headers: { 'Cache-Control': 'no-store' } }) : notFound();
  const bytes = decode(await r.json().catch(() => null), ext);
  if (!bytes) return notFound();
  await cache.put(key, new Response(bytes, { headers: { 'Content-Type': TYPE[ext], 'Cache-Control': `public, max-age=${EDGE_S}` } })).catch(() => {});
  return out(bytes);
}
