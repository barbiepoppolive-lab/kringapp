// QA helper: Chrome with a local build laid over the live site (app build at /app/ from DIST, site pages from SITE), or a real preview when BASE is set.
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const fs = require('fs'), path = require('path');
const DIST = process.env.DIST || '/dev/shm/dist', SITE = process.env.SITE || path.join(__dirname, '..', 'out');
const BASE = process.env.BASE || 'https://kringapp.com';
const LOCAL = !process.env.BASE;
const HOST = new URL(BASE).hostname;
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.xml': 'application/xml', '.webmanifest': 'application/manifest+json', '.mp3': 'audio/mpeg', '.wasm': 'application/wasm', '.txt': 'text/plain' };
function localFile(u) {
  let p = decodeURIComponent(u.pathname);
  if (p.startsWith('/app/')) { if (process.env.NOAPP) return null; const f = p.slice(5) || 'index.html'; const full = path.join(DIST, f); if (fs.existsSync(full) && fs.statSync(full).isFile()) return full; if (!path.extname(f)) return path.join(DIST, 'index.html'); return null; }
  if (p.endsWith('/')) p += 'index.html';
  const full = path.join(SITE, p); if (fs.existsSync(full) && fs.statSync(full).isFile()) return full;
  return null;
}
async function launch() { return chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] }); }
async function ctx(b, w, h, o = {}) {
  const mobile = w < 700;
  const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: o.dsf || 2, isMobile: mobile, hasTouch: mobile, locale: o.locale || 'en-US', timezoneId: o.tz || 'Asia/Tokyo', serviceWorkers: 'block',
    userAgent: o.ua || (mobile ? 'Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36 KringAudit' : 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36 KringAudit') });
  if (LOCAL) await c.route((u) => u.hostname === HOST, (route) => {
    const f = localFile(new URL(route.request().url()));
    if (f) return route.fulfill({ status: 200, path: f, headers: { 'content-type': MIME[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' } });
    return route.continue();
  });
  return c;
}
function watch(p, errs) { p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 240)); }); p.on('pageerror', (e) => errs.push('PAGEERR ' + String(e).slice(0, 240))); p.on('response', (r) => { if (r.status() >= 400) errs.push('HTTP ' + r.status() + ' ' + r.url().slice(0, 160)); }); }
module.exports = { launch, ctx, watch, BASE };
