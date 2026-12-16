// kringapp.com/feed0 : the visitor feed with its Reel links already signed, from the Cloudflare edge (16 Nov, start-up speed).
//
// Why: a phone opening Kring used to (1) download the app code, (2) load the Supabase library, (3) ask Supabase for the feed,
// (4) ask Supabase again to sign every Reel link, and only then (5) fetch the first poster. On 4G in India that was 3-4 s of
// black. Here one request to our own domain (no extra DNS or TLS to supabase.co) returns the feed AND the signed links, and
// index.html asks for it the moment the page starts, so the first poster can be on screen before the app code has even run.
//
// Same data and the same rules as before: the visitor (signed-out) feed from kr8_feed, signed with the public publishable key,
// exactly what the app did in the browser. Shared by all visitors, so it is kept at the edge for 60 s (served up to 10 min
// stale while a fresh copy is fetched; signed links last 60 min). A signed-in member still gets their own feed from the app.
// 16 Dec: photo posts no longer travel inside this answer as base64 (1.3 MB); see _lib/feed0core.js. Answer is now about 60 KB.
import { FRESH_S, STALE_S, refresh } from './_lib/feed0core.js';

const out = (body, state) => new Response(body, { headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'private, no-store', 'X-Kring-Cache': state, 'X-Content-Type-Options': 'nosniff' } });

export async function onRequestGet({ request, waitUntil }) {
  const cache = caches.default;
  const origin = new URL(request.url).origin;
  const key = new Request(`${origin}/__feed0/v3`);
  const hit = await cache.match(key);
  if (hit) {
    const age = (Date.now() - Number(hit.headers.get('X-At') || 0)) / 1000;
    if (age < FRESH_S) return out(hit.body, 'HIT');
    if (age < STALE_S) { waitUntil(refresh(origin, cache).catch(() => {})); return out(hit.body, 'STALE'); }
  }
  try { return out(await refresh(origin, cache), 'MISS'); }
  catch { return new Response('null', { status: 502, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } }); }
}
