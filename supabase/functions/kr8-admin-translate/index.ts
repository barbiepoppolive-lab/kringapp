// Supabase Edge Function: kr8-admin-translate  (8 Dec 2026, NOT DEPLOYED — branch admin-8dec)
// English for the admin's member-chat reader. Same translator and the same stored copies as kr8-translate (kr8_message_translations),
// but the caller must be an ADMIN (kr8_is_admin_uid), not a member of the chat. Read only on chats: it only ever writes the translation cache.
//   POST { message_ids: number[] (up to 20), target: "en" }   Authorization: Bearer <the admin's sign-in token>
//   → { status: "ok", items: [{ id, status, text? }] }   | { status: "sign_in" | "forbidden" | "bad_request" }
// Secrets: the same as kr8-translate (GEMINI_API_KEY / IAPP_API_KEY, TRANSLATE_PROVIDER). Message text is never logged.
import { firstOf, geminiProvider, handleMany, iappProvider, type Claim, type Provider } from "../kr8-translate/core.ts";

const URL_ = Deno.env.get("SUPABASE_URL")!;
const SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const ANON = Deno.env.get("SUPABASE_ANON_KEY") ?? SERVICE;
const ALLOWED = [/^https:\/\/(www\.)?kringapp\.com$/, /^https:\/\/[a-z0-9-]+\.kringapp\.pages\.dev$/, /^http:\/\/localhost(:\d+)?$/];
const cors = (origin: string | null) => ({
  "Access-Control-Allow-Origin": origin && ALLOWED.some((r) => r.test(origin)) ? origin : "https://kringapp.com",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info", "Access-Control-Allow-Methods": "POST, OPTIONS", "Vary": "Origin",
});
const json = (body: unknown, status: number, origin: string | null) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors(origin), "Content-Type": "application/json", "Cache-Control": "no-store" } });
const H = { apikey: SERVICE, Authorization: `Bearer ${SERVICE}`, "Content-Type": "application/json" };

async function rpc<T>(fn: string, args: Record<string, unknown>): Promise<T> {
  const r = await fetch(`${URL_}/rest/v1/rpc/${fn}`, { method: "POST", headers: H, body: JSON.stringify(args) });
  if (!r.ok) throw new Error(`rpc ${fn} ${r.status}`);
  return (await r.json()) as T;
}
async function whoIs(auth: string | null): Promise<string | null> {
  if (!auth || !/^Bearer\s+\S+/i.test(auth)) return null;
  try {
    const r = await fetch(`${URL_}/auth/v1/user`, { headers: { apikey: ANON, Authorization: auth } });
    if (!r.ok) return null;
    const u = (await r.json()) as { id?: string };
    return typeof u?.id === "string" ? u.id : null;
  } catch { return null; }
}
function provider(): Provider | null {
  const which = (Deno.env.get("TRANSLATE_PROVIDER") ?? "gemini").toLowerCase();
  if (which === "off") return null;
  const g = Deno.env.get("GEMINI_API_KEY"); const i = Deno.env.get("IAPP_API_KEY");
  const models = (Deno.env.get("TRANSLATE_GEMINI_MODELS") || Deno.env.get("TRANSLATE_GEMINI_MODEL") || "gemini-3.1-flash-lite,gemini-flash-lite-latest,gemini-flash-latest")
    .split(",").map((m) => m.trim()).filter(Boolean);
  const gem = g ? [geminiProvider(g, models, fetch, 9000, Deno.env.get("TRANSLATE_GEMINI_QUICK") !== "0")] : []; const iapp = i ? [iappProvider(i)] : [];
  return firstOf(which === "iapp" ? [...iapp, ...gem] : [...gem, ...iapp]);
}
/** the admin's version of the "claim": no chat-membership or daily caps, just the stored copy or the text to translate */
async function claim(_admin: string, message: number, target: string): Promise<Claim | null> {
  const q = async (path: string) => (await fetch(`${URL_}/rest/v1/${path}`, { headers: H })).json() as Promise<Record<string, unknown>[]>;
  const hit = await q(`kr8_message_translations?select=body,source&message_id=eq.${message}&target=eq.${encodeURIComponent(target)}&limit=1`);
  if (hit[0]?.body) return { status: "cached", text: String(hit[0].body), source: String(hit[0].source || "") };
  const m = await q(`kr8_messages?select=body&id=eq.${message}&limit=1`);
  if (!m[0]?.body) return null;
  return { status: "go", text: String(m[0].body), sender_langs: [] };
}

Deno.serve(async (req) => {
  const origin = req.headers.get("origin");
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors(origin) });
  if (req.method !== "POST") return json({ status: "method" }, 405, origin);
  const input = await req.json().catch(() => ({}));
  const userId = await whoIs(req.headers.get("authorization"));
  if (!userId) return json({ status: "sign_in" }, 401, origin);
  const isAdmin = await rpc<boolean>("kr8_is_admin_uid", { p: userId }).catch(() => false);
  if (isAdmin !== true) return json({ status: "forbidden" }, 403, origin);
  const res = await handleMany(input, {
    userId, claim, provider: provider(),
    store: async (message, target, source, prov, text) => { await rpc("kr8_translate_store", { p_message: message, p_target: target, p_source: source, p_provider: prov, p_text: text }); },
  });
  console.log(JSON.stringify({ fn: "kr8-admin-translate", status: res.body.status, n: Array.isArray(input?.message_ids) ? input.message_ids.length : 0 }));
  return json(res.body, res.http, origin);
});
