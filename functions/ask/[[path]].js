// kringapp.com/ask/<english-words>-<id8> and /ask/th/<thai-words>-<id8>: Ask BKK question pages with keyword addresses (SEO plan, 25 Nov).
// One language per page, hreflang-paired. Old /q/<question id> links 301 here (functions/q/[id].js). Logic: functions/_lib/askpage.js.
import { askRoute } from '../_lib/askpage.js';
export async function onRequestGet({ request, env }) {
  return askRoute(env, new URL(request.url));
}
