// Loads coupons.json into kr8_coupons through kr8_coupons_upsert (service role). NOT run yet: run after m288 is applied.
// usage: SUPABASE_URL=... SUPABASE_SERVICE_KEY=... node scripts/load_coupons.mjs [path/to/coupons.json]
import { readFileSync } from 'node:fs';
const file = process.argv[2] || '/mnt/user-data/outputs/traveller_deals/coupons.json';
const url = process.env.SUPABASE_URL, key = process.env.SUPABASE_SERVICE_KEY;
if (!url || !key) { console.error('Set SUPABASE_URL and SUPABASE_SERVICE_KEY (service role). Nothing sent.'); process.exit(1); }
const raw = JSON.parse(readFileSync(file, 'utf8'));
const rows = (Array.isArray(raw) ? raw : raw.coupons || []).map((c) => ({
  service_key: c.service_key, provider: c.provider || '', code: c.code || null, deal_en: c.deal_en || '', deal_th: c.deal_th || '',
  saving_text_en: c.saving_text_en || '', conditions_en: c.conditions_en || '', source_url: c.source_url || null,
  verified_at: c.verified_at || null, expires_on: c.expires_on || null, status: c.status || 'active',
}));
const bad = rows.filter((r) => !r.service_key);
if (bad.length) { console.error(`${bad.length} rows have no service_key. Nothing sent.`); process.exit(1); }
if (process.argv.includes('--dry')) { console.log(`dry run: ${rows.length} rows OK`); process.exit(0); }
const res = await fetch(`${url}/rest/v1/rpc/kr8_coupons_upsert`, { method: 'POST', headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ p: rows }) });
console.log(res.status, await res.text());
