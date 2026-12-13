// kringapp.com/ask/av/<12 hex of the answer id>.jpg : the face photo of a member who answered an Ask BKK question, only when that member is
// face-verified AND turned on "show my Reels on the web" (kr8_ask_public_avatar decides, returns null otherwise → 404). Cached a day at the edge.
// Not guessable beyond the answer id; no member id is ever in the address.
import { avatarResponse } from '../../_lib/askpage2.js';
import { SUPA_LIVE, ANON_LIVE } from '../../_lib/webreels.js';
export async function onRequestGet({ params, env }) {
  const m = /^([0-9a-f]{12})\.(jpg|jpeg|png|webp)$/.exec(String(params.file || '').toLowerCase());
  if (!m) return new Response('', { status: 404 });
  const url = (env && env.WEB_SUPA_URL) || SUPA_LIVE, anon = (env && env.WEB_SUPA_ANON) || ANON_LIVE;
  try {
    const r = await fetch(`${url}/rest/v1/rpc/kr8_ask_public_avatar`, { method: 'POST', headers: { apikey: anon, Authorization: `Bearer ${anon}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_aid: m[1] }) });
    return avatarResponse(r.ok ? await r.json() : null);
  } catch { return new Response('', { status: 404 }); }
}
