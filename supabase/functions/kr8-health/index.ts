// kr8-health: public health check. Pings the database through the REST API (anon read of the kill-switch function) and answers {ok, db_ms}.
// No secrets or data in the answer. Use for uptime monitors / a status page.
declare const Deno: { env: { get(k: string): string | undefined }; serve: (h: (r: Request) => Promise<Response> | Response) => void }
Deno.serve(async () => {
  const base = Deno.env.get('SUPABASE_URL') || ''
  const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || ''
  const t0 = Date.now()
  let ok = false
  try {
    const r = await fetch(`${base}/rest/v1/rpc/kr8_flag`, { method: 'POST', headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_key: 'signups_paused' }), signal: AbortSignal.timeout(5000) })
    ok = r.ok
  } catch { ok = false }
  return new Response(JSON.stringify({ ok, db_ms: Date.now() - t0, at: new Date().toISOString() }), {
    status: ok ? 200 : 503,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': '*' },
  })
})
