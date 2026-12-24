// kr8-spot-check (24 Dec 2026): Thread → Spotted may show a street with nobody in it. The face check refuses such a photo ("noperson"), so the app
// asks here next. Same AWS account as the face check, nothing stored there. ok → a pass for exactly this photo in kr8_spot_passes (m474), good for 2 hours,
// only for Thread. AWS down → error (the member tries again), never a silent pass.
import { signV4 } from './sigv4.ts';
const URL_ = (Deno.env.get('SUPABASE_URL') ?? '').replace(/\/$/, ''), SERVICE = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '', ANON = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
const REGION = Deno.env.get('AWS_REGION') || 'ap-southeast-2', AK = Deno.env.get('AWS_ACCESS_KEY_ID') ?? '', SK = Deno.env.get('AWS_SECRET_ACCESS_KEY') ?? '';
const ALLOWED = [/^https:\/\/(www\.)?kringapp\.com$/, /^https:\/\/[a-z0-9-]+\.kringapp\.pages\.dev$/];
const cors = (o: string | null) => ({ 'Access-Control-Allow-Origin': o && ALLOWED.some((r) => r.test(o)) ? o : 'https://kringapp.com', 'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info', 'Access-Control-Allow-Methods': 'POST, OPTIONS', Vary: 'Origin' });
const H = { apikey: SERVICE, Authorization: `Bearer ${SERVICE}`, 'Content-Type': 'application/json' };
async function rk<T>(target: string, payload: Record<string, unknown>): Promise<T> {
  const url = `https://rekognition.${REGION}.amazonaws.com/`, body = JSON.stringify(payload);
  const headers = await signV4({ method: 'POST', url, body, region: REGION, service: 'rekognition', accessKeyId: AK, secretAccessKey: SK, sessionToken: Deno.env.get('AWS_SESSION_TOKEN') || undefined, headers: { 'content-type': 'application/x-amz-json-1.1', 'x-amz-target': `RekognitionService.${target}` } });
  const r = await fetch(url, { method: 'POST', headers, body, signal: AbortSignal.timeout(9000) }); if (!r.ok) throw new Error(`aws ${r.status}`); return await r.json() as T;
}
type Face = { Confidence?: number; BoundingBox?: { Width?: number }; AgeRange?: { High?: number } };
Deno.serve(async (req) => {
  const o = req.headers.get('origin'); const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors(o), 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors(o) });
  try {
    const u = await fetch(`${URL_}/auth/v1/user`, { headers: { apikey: ANON, Authorization: req.headers.get('authorization') || '' } }); const uid = u.ok ? (await u.json())?.id : null;
    if (!uid) return json({ verdict: 'error', why: 'sign_in' }, 401);
    const image = (await req.json().catch(() => ({})))?.image; const m = typeof image === 'string' && image.length <= 400000 ? /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(image) : null;
    if (!m) return json({ verdict: 'error', why: 'bad_image' });
    const today = await fetch(`${URL_}/rest/v1/kr8_spot_passes?select=sha&user_id=eq.${uid}&created_at=gte.${new Date(Date.now() - 864e5).toISOString()}`, { headers: H }).then((r) => r.json());
    if (!Array.isArray(today) || today.length >= 10) return json({ verdict: 'error', why: 'slow_down' });
    const Image = { Bytes: m[1] };
    const [mod, faces, text] = await Promise.all([rk<{ ModerationLabels?: unknown[] }>('DetectModerationLabels', { Image, MinConfidence: 60 }),
      rk<{ FaceDetails?: Face[] }>('DetectFaces', { Image, Attributes: ['DEFAULT', 'AGE_RANGE'] }), rk<{ TextDetections?: { Type?: string; Confidence?: number }[] }>('DetectText', { Image })]);
    const clear = (faces.FaceDetails || []).filter((f) => (f.Confidence ?? 0) >= 90 && (f.BoundingBox?.Width ?? 0) >= 0.06);
    if (clear.some((f) => (f.AgeRange?.High ?? 99) < 18)) return json({ verdict: 'child' });
    if ((mod.ModerationLabels || []).length || clear.length) return json({ verdict: 'no' });   // a clear face goes through the face check, not here
    if ((text.TextDetections || []).filter((x) => x.Type === 'WORD' && (x.Confidence ?? 0) >= 80).length >= 40) return json({ verdict: 'text' });   // street signs are fine, a poster or screenshot is not
    const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(image)); const sha = [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('');
    const s = await fetch(`${URL_}/rest/v1/kr8_spot_passes?on_conflict=user_id,sha`, { method: 'POST', headers: { ...H, Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify({ user_id: uid, sha, created_at: new Date().toISOString() }) });
    return json({ verdict: s.ok ? 'ok' : 'error' });
  } catch (e) { console.log('kr8-spot-check error', String((e as Error)?.message || e).slice(0, 80)); return json({ verdict: 'error' }); }
});
