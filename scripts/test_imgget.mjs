// node scripts/test_imgget.mjs : checks functions_edge/_lib/imgget.js with a fake database and a fake edge cache (no network).
import assert from 'node:assert/strict';
const store = new Map();
globalThis.caches = { default: { match: async (k) => { const v = store.get(k.url); return v ? new Response(v.body, v.init) : undefined; },
  put: async (k, res) => { store.set(k.url, { body: new Uint8Array(await res.arrayBuffer()), init: { headers: Object.fromEntries(res.headers) } }); } } };
const JPG = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAACf/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AKp//2Q==';
const PID = '3af50aaa-58ec-41ef-bedb-9201a67f958e', GOOD = `${PID}-b92fe4c1367ef6eb.jpg`;
const MID = 'a732e344-5cbf-42a6-bcbd-4a89d3430441', MGOOD = `${MID}-bfb1fe8a6cf58404e34a47a203dc66b4.jpg`;
let calls = 0;
globalThis.fetch = async (url, init) => { calls++; const { p_name } = JSON.parse(init.body);
  const ok = (url.endsWith('kr8_pimg_get') && p_name === GOOD) || (url.endsWith('kr8_mimg_get') && p_name === MGOOD);
  return new Response(JSON.stringify(ok ? JPG : null), { status: 200, headers: { 'Content-Type': 'application/json' } }); };
const { serveImg } = await import('../functions_edge/_lib/imgget.js');
const call = (kind, name) => serveImg(kind, { request: new Request(`https://kringapp.com/${kind}img/${name}`), params: { name } });
let r = await call('p', GOOD); assert.equal(r.status, 200); assert.equal(r.headers.get('content-type'), 'image/jpeg'); assert.match(r.headers.get('cache-control'), /public, max-age=3600/);
const b = new Uint8Array(await r.arrayBuffer()); assert.equal(b[0], 0xff); assert.equal(b[1], 0xd8);
const before = calls; r = await call('p', GOOD); assert.equal(r.status, 200); assert.equal(calls, before, 'second ask comes from the edge copy');
r = await call('p', `${PID}-0000000000000000.jpg`); assert.equal(r.status, 404, 'wrong hash');
r = await call('p', `${PID}-b92fe4c1367ef6eb.png`); assert.equal(r.status, 404, 'wrong extension');
r = await call('p', '../../etc/passwd'); assert.equal(r.status, 404, 'junk name');
r = await call('m', MGOOD); assert.equal(r.status, 200); assert.match(r.headers.get('cache-control'), /^private/);
r = await call('m', `${MID}-00000000000000000000000000000000.jpg`); assert.equal(r.status, 404, 'wrong member key');
r = await call('m', GOOD); assert.equal(r.status, 404, 'post-length key on the member route');
console.log('imgget: 11 checks passed');
