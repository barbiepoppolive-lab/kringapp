// kringapp.com/og/qq/<id8>.jpg (English) and <id8>-th.jpg (Thai): the link-preview card of one Ask BKK QUESTION (question + top answer + prize line).
// Rendered once by the Supabase edge function kr8-og-ask (supabase/functions/kr8-og-ask/index.ts) into the public bucket kr8-og (qq/...).
// Until that function is deployed, or if anything fails, the visitor gets the generic Kring card, so a share never shows a broken image.
const SUPA = 'https://pedxoxpammnyfnizljyj.supabase.co';
export async function onRequestGet(ctx) {
  const m = /^([0-9a-f]{8})(-th)?\.jpg$/.exec(String(ctx.params.file || '').toLowerCase());
  const generic = () => Response.redirect(new URL(m && m[2] ? '/assets/home/og3-th.jpg' : '/assets/home/og3-en.jpg', ctx.request.url).toString(), 302);
  if (!m) return generic();
  const path = `qq/${m[1]}${m[2] || ''}.jpg`;
  const cache = caches.default;
  const key = new Request(`${new URL(ctx.request.url).origin}/__og/v1/${path}`);
  const hit = await cache.match(key);
  if (hit) return hit;
  try {
    let r = await fetch(`${SUPA}/storage/v1/object/public/kr8-og/${path}`);
    if (!r.ok) r = await fetch(`${SUPA}/functions/v1/kr8-og-ask?q=${m[1]}&lang=${m[2] ? 'th' : 'en'}`);
    if (!r.ok || !(r.headers.get('content-type') || '').startsWith('image/jpeg')) return generic();
    const jpg = await r.arrayBuffer();
    ctx.waitUntil(cache.put(key, new Response(jpg, { headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'public, max-age=21600' } })));
    return new Response(jpg, { headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'public, max-age=3600', 'X-Content-Type-Options': 'nosniff' } });
  } catch { return generic(); }
}
