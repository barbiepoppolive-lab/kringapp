// kringapp.com/sitemap-reels.xml : every indexable member Reel page (TH and/or EN, with video data) and the built area pages that have Reels.
// 10 Dec: if the database cannot be read, answer 503 (Google retries) instead of an empty sitemap that would look like every page was dropped.
import { sitemap, SEC_HEADERS } from './_lib/webreels.js';
export async function onRequestGet({ env }) {
  const xml = await sitemap(env);
  if (xml === null) return new Response('busy', { status: 503, headers: { 'Retry-After': '300', 'Cache-Control': 'no-store', ...SEC_HEADERS } });
  return new Response(xml, { headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=600, s-maxage=600', ...SEC_HEADERS } });
}
