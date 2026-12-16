/**
 * Test-site previews only (never in the app build): answers the page's database calls from a JSON file exported read-only from the live
 * database, so the preview works without a sign-in and nothing on the page can reach or change the real data.
 *   fixture shape: { rpc: { <function name>: <result> | { by: <arg name>, values: { <arg value>: <result> } } } }
 * Unknown functions answer null; any other Supabase address answers an empty object; every other address goes out as normal.
 */
type Rule = unknown;
export async function installFixture(url: string): Promise<boolean> {
  const fx = await fetch(url, { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).catch(() => null) as { rpc?: Record<string, Rule> } | null;
  if (!fx?.rpc) return false;
  const rpc = fx.rpc;
  const real = window.fetch.bind(window);
  const json = (b: unknown) => new Response(JSON.stringify(b ?? null), { status: 200, headers: { 'content-type': 'application/json' } });
  window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const u = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    const m = u.match(/\/rest\/v1\/rpc\/([a-z0-9_]+)/i);
    if (m) {
      let args: Record<string, unknown> = {};
      try { args = JSON.parse(String(init?.body || '{}')); } catch { /* none */ }
      const r = rpc[m[1]] as { by?: string; values?: Record<string, unknown> } | undefined;
      if (r && typeof r === 'object' && r.by && r.values) return json(r.values[String(args[r.by])] ?? null);
      return json(r ?? null);
    }
    if (/supabase\.co|\/functions\/v1\//.test(u)) return json({});
    return real(input, init);
  };
  return true;
}
