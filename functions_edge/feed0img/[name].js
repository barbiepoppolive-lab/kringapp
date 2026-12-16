// kringapp.com/feed0img/<postid>-<hash>.<ext> : a photo post's picture, cut out of the visitor feed (see _lib/feed0core.js).
// Kept at the edge when /feed0 is built; if this edge has lost it, the feed is rebuilt once and the picture served from that.
import { refresh } from '../_lib/feed0core.js';

const NAME = /^[0-9a-f-]{36}-[0-9a-f]{10}\.(jpg|png|webp|gif)$/;
const send = (r) => new Response(r.body, { headers: { 'Content-Type': r.headers.get('Content-Type') || 'image/jpeg', 'Cache-Control': 'public, max-age=86400, immutable', 'X-Content-Type-Options': 'nosniff' } });

export async function onRequestGet({ request, params }) {
  const name = Array.isArray(params.name) ? params.name.join('/') : String(params.name || '');
  if (!NAME.test(name)) return new Response('Not found', { status: 404 });
  const cache = caches.default;
  const origin = new URL(request.url).origin;
  const key = new Request(`${origin}/__feed0img/${name}`);
  let hit = await cache.match(key);
  if (!hit) { try { await refresh(origin, cache); } catch { /* fall through to 404 */ } hit = await cache.match(key); }
  return hit ? send(hit) : new Response('Not found', { status: 404, headers: { 'Cache-Control': 'no-store' } });
}
