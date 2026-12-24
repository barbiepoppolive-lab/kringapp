// kr8-parrots (24 Dec 2026): a parrot reads each approved Thread post or question and answers it (kr8_parrot_replies, m474).
// Only the database may call it (x-kring-robot). Uses the same free Gemini key and models as the translations; only the post's TEXT leaves Kring,
// never the photo, the name or the id. {ids:[…], dry:true} returns the lines without saving them (used to read them before switching on).
import { PROMPT, lineOk, sideOf, type Line, type Side } from './rules.ts';
const URL_ = Deno.env.get('SUPABASE_URL')!, SERVICE = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const H = { apikey: SERVICE, Authorization: `Bearer ${SERVICE}`, 'Content-Type': 'application/json' };
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
const rest = async (path: string, init: RequestInit = {}) => { const r = await fetch(`${URL_}/rest/v1/${path}`, { ...init, headers: { ...H, ...(init.headers || {}) } }); if (!r.ok) throw new Error(`rest ${r.status}`); const t = await r.text(); return t ? JSON.parse(t) : null; };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const obj = { type: 'OBJECT', properties: { en: { type: 'STRING' }, th: { type: 'STRING' } }, required: ['en', 'th'] };

const why: string[] = [];   // which model was busy (shown in a dry run only)
async function ask(key: string, models: string[], input: unknown): Promise<{ a: { quiet?: boolean; kaew?: Line; mango?: Line }; model: string } | null> {
  for (const model of models) for (const quick of [false, true]) {
    try {
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, { method: 'POST', signal: AbortSignal.timeout(25000),
        headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
        body: JSON.stringify({ systemInstruction: { parts: [{ text: PROMPT }] }, contents: [{ role: 'user', parts: [{ text: JSON.stringify(input) }] }],
          generationConfig: { temperature: 1, maxOutputTokens: 4000, responseMimeType: 'application/json', responseSchema: { type: 'OBJECT', properties: { quiet: { type: 'BOOLEAN' }, kaew: obj, mango: obj }, required: ['quiet', 'kaew', 'mango'] }, ...(quick ? { thinkingConfig: { thinkingBudget: 0 } } : {}) } }) });
      if (r.status === 400 && !quick) continue; if (!r.ok) { why.push(`${model} ${r.status}`); break; }
      const j = await r.json(); const raw = (j?.candidates?.[0]?.content?.parts || []).map((x: { text?: string }) => x.text || '').join('');
      if (!raw && j?.candidates?.[0]?.finishReason === 'MAX_TOKENS') { why.push(`${model} too long`); continue; }
      if (!raw) return { a: { quiet: true }, model };   // blocked by the model's own safety filter: say nothing
      return { a: JSON.parse(raw), model };
    } catch (e) { why.push(`${model} ${String((e as Error)?.name)}`); break; }
  }
  return null;
}

Deno.serve(async (req) => {
  const robot = Deno.env.get('FACE_ROBOT_KEY') ?? '';
  if (req.method !== 'POST') return json({ status: 'method' }, 405);
  if (robot.length < 32 || req.headers.get('x-kring-robot') !== robot) return json({ status: 'forbidden' }, 403);
  const body = await req.json().catch(() => ({})); const dry = body?.dry === true;
  const ids = (Array.isArray(body?.ids) ? body.ids : []).filter((x: unknown) => typeof x === 'string' && UUID.test(x)).slice(0, 8) as string[];
  const key = Deno.env.get('GEMINI_API_KEY'); if (!ids.length || !key) return json({ status: 'nothing' });
  try {
    const list = `(${ids.join(',')})`;
    const have = new Set((await rest(`kr8_parrot_replies?select=post_id&post_id=in.${list}`)).map((x: { post_id: string }) => x.post_id));
    const cap = (await rest('kr8_translate_config?select=value&key=eq.parrots_daily_total'))?.[0]?.value ?? 300;
    const c = await fetch(`${URL_}/rest/v1/kr8_parrot_replies?select=post_id&created_at=gte.${new Date(Date.now() - 864e5).toISOString()}`, { method: 'HEAD', headers: { ...H, Prefer: 'count=exact' } });
    let left = Math.max(0, cap - (Number((c.headers.get('content-range') || '*/0').split('/')[1]) || 0));
    const posts = await rest(`kr8_posts?select=id,kind,body&status=eq.approved&hidden=is.false&kind=in.(soi,ask)&id=in.${list}`) as { id: string; kind: string; body: string | null }[];
    const pics = new Set((await rest(`kr8_posts?select=id&photo=not.is.null&id=in.${list}`)).map((x: { id: string }) => x.id));
    const tags = await rest(`kr8_thread_tags?select=post_id,tag&post_id=in.${list}`) as { post_id: string; tag: string }[];
    const models = (Deno.env.get('PARROT_GEMINI_MODELS') || 'gemini-3.1-flash-lite,gemini-flash-lite-latest,gemini-flash-latest').split(',').map((m) => m.trim()).filter(Boolean);
    const out: unknown[] = [];
    for (const p of posts) {
      if (!p.body?.trim() || (have.has(p.id) && !dry) || left <= 0) continue;
      const q = p.kind === 'ask'; const by: Side[] = q ? ['kaew', 'mango'] : [sideOf(p.id)];
      const r = await ask(key, models, { kind: q ? 'question' : 'post', tag: tags.find((t) => t.post_id === p.id)?.tag || null, has_photo: pics.has(p.id), text: p.body.slice(0, 300), reply_by: by });
      if (!r) { out.push({ id: p.id, status: 'later' }); continue; }
      const rows = r.a.quiet ? [{ post_id: p.id, side: 'quiet', en: null, th: null, model: r.model }]
        : by.map((side) => ({ side, l: lineOk(r.a[side], q) })).filter((x) => x.l).map((x) => ({ post_id: p.id, side: x.side, en: x.l!.en, th: x.l!.th, model: r.model }));
      out.push({ id: p.id, status: rows.length ? 'ok' : 'dropped', rows, ...(dry ? { raw: r.a } : {}) });
      if (!dry && rows.length) { left -= rows.length; await rest('kr8_parrot_replies?on_conflict=post_id,side', { method: 'POST', headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' }, body: JSON.stringify(rows) }); }
    }
    return json({ status: 'ok', out: dry ? out : out.length, ...(dry ? { why: why.splice(0) } : {}) });
  } catch (e) { console.log('kr8-parrots error', String((e as Error)?.message || e).slice(0, 80)); return json({ status: 'error' }); }
});
