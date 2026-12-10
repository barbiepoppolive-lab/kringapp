// Photo with music (10 Dec) visual QA: the REAL local build on the local seeded backend (tools/prize_ui/fake_kring.mjs; nothing
// leaves the machine), 390×844 @2×, English. Saves the 4 steps + a short screen recording of a feed photo with Beat pulse.
//   bash tools/prize_ui/dev.sh &   node tools/photo_music/shots.mjs <out dir> <photo.jpg>
import fs from 'node:fs';
import path from 'node:path';
import { open, settle, DEVICES } from '../prize_ui/run.mjs';

const out = process.argv[2] || '/tmp/photo_music';
const photoFile = process.argv[3];
const lang = process.argv[4] || 'en';
fs.mkdirSync(out, { recursive: true });
DEVICES.p390 = { ...DEVICES.iphone14, engine: 'chromium', isMobile: true, hasTouch: true };
const PHOTO = 'data:image/jpeg;base64,' + fs.readFileSync(photoFile).toString('base64');
const PID = '6f1c2b1e-0000-4000-8000-000000000777';
const browsers = {};
const log = [];
const T = lang.toUpperCase();

function patch(o) {
  const r = o.state.data.rpc;
  const reels = r.kr8_feed;
  const mint = reels.find((x) => x.author_name === 'Mint') || reels[0];
  const photoRow = { ...mint, id: PID, kind: 'photo', area: 'Riverside', body: 'Rooftop night with new friends', photo: PHOTO, video_path: null, poster_path: null,
    reel_status: null, likes: 128, liked: false, saved: false, here: true, created_at: '2026-11-18T13:00:00Z' };
  r.kr8_feed = [photoRow, ...reels];
  r.kr8_feed_ranked = r.kr8_feed;
  r.kr8_post_music = [{ id: PID, track: 'dance-upbeat-pop', start: 63.83, effect: 'pulse' }];
  r.kr8_create_photo = PID;
  r.kr8_member_photos = [];
  r.kr8_me = { ...r.kr8_me, card: { ...r.kr8_me.card, terms_version: 'member-2026-11-17', terms_accepted_at: '2026-11-18T03:00:00Z', promo_ok: true } };
  r.kr8_promo_get = { on: true, terms_version: 'member-2026-11-17' };
}
async function start(opts = {}) {
  const o = await open(browsers, 'p390', 'TOP', { timeout: 90000, storage: { kr8_lang: lang, 'kr8-sound': '1', kr8_photo_intro_v1: '1' }, ...opts });
  patch(o);
  // the daily-photo check (edge function) answers "ok" locally
  await o.context.route('**/__fake/functions/v1/**', (route) => route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{"verdict":"ok"}' }));
  // Playwright's open-source Chromium has no AAC decoder (Chrome and Safari do): for this local check only, the .m4a is swapped for
  // the same track's original MP3 (copied to public/media/music/_qa/, never committed), served by Vite with range support
  await o.context.route(/\/media\/music\/[a-z0-9-]+\.m4a/, (route) => route.continue({ url: route.request().url().replace(/\/media\/music\/([a-z0-9-]+)\.m4a.*/, '/media/music/_qa/$1.mp3') }));
  await o.page.reload({ waitUntil: 'domcontentloaded' });
  await settle(o.page, 2500);
  return o;
}
const shot = async (page, name) => { await page.screenshot({ path: path.join(out, `${name}_${T}.png`) }); console.log('saved', name); };

// ── steps 1–3: the post flow ──
{
  const o = await start();
  const { page } = o;
  await page.evaluate(() => window.dispatchEvent(new Event('kr8:r10-photo')));
  await page.waitForSelector('#r10PhotoInput', { state: 'attached', timeout: 8000 });
  await page.setInputFiles('#r10PhotoInput', photoFile);
  await page.waitForSelector('#pmAddMusic', { timeout: 8000 });
  await page.waitForTimeout(600);
  await shot(page, 'step1_photo_add_music');
  await page.click('#pmAddMusic');
  await page.waitForSelector('#pmMusicSheet .pm-row', { timeout: 8000 });
  await page.click('#pmMusicList .pm-row[data-track="dance-upbeat-pop"] .pm-rowbtn');
  await page.waitForSelector('#pmMusicList .pm-row.on .pm-wave');
  await page.waitForTimeout(900);
  await shot(page, 'step2_add_music');
  // drag the trending part a little to the right, then back
  const wave = await page.$('#pmMusicList .pm-row.on .pm-wave');
  const b = await wave.boundingBox();
  const winBox = await (await page.$('#pmMusicList .pm-row.on .pm-win')).boundingBox();
  const cx = winBox.x + winBox.width / 2; const cy = b.y + b.height / 2;
  await page.mouse.move(cx, cy); await page.mouse.down(); await page.mouse.move(cx + 40, cy, { steps: 6 }); await page.mouse.up();
  await page.waitForTimeout(400);
  const range1 = await page.textContent('#pmRange');
  await shot(page, 'step2b_dragged');
  await page.mouse.move(cx + 40, cy); await page.mouse.down(); await page.mouse.move(cx, cy, { steps: 6 }); await page.mouse.up();
  await page.waitForTimeout(300);
  const range2 = await page.textContent('#pmRange');
  const audio = await page.evaluate(() => { const a = [...document.querySelectorAll('audio')]; return a.length; });
  await page.click('#pmMusicDone');
  await page.waitForSelector('#pmEffectScreen');
  await page.click('#pmFxChips [data-fx="pulse"]');
  await page.waitForTimeout(1200);
  await shot(page, 'step3_pick_effect');
  const tf = [];
  for (let i = 0; i < 6; i++) { tf.push(await page.$eval('#pmEffectScreen .pm-img', (e) => e.style.transform)); await page.waitForTimeout(90); }
  await page.click('#pmFxPost');
  await page.waitForTimeout(1500);
  const created = o.state.calls.filter((c) => c === 'kr8_create_photo').length;
  log.push({ step: 'post flow', range_after_drag: range1, range_back: range2, audio_els: audio, pulse_transforms: tf, create_calls: created, errors: page.errs, blocked: [...new Set(o.blocked)] });
  await o.context.close();
}
// ── step 4: the feed, + a recording of Beat pulse ──
{
  const vdir = path.join(out, '_video');
  fs.rmSync(vdir, { recursive: true, force: true });
  const t0 = Date.now();   // the recording starts with the page (± a few ms); used to line the song up with the video later
  const o = await start({ video: vdir });
  const { page } = o;
  await page.click('nav.dock [data-tab="feed"]').catch(() => undefined);
  await page.waitForSelector(`[data-post-id="${PID}"] .pm-img`, { timeout: 10000 });
  await page.evaluate((id) => document.querySelector(`[data-post-id="${id}"]`)?.scrollIntoView({ block: 'start' }), PID);
  await page.waitForTimeout(2500);
  await shot(page, 'step4_feed');
  // the browser holds a song back until the member's first tap (like Reels' sound): one tap on the photo = sound on
  await page.mouse.click(195, 420);
  const sync = [];
  for (let i = 0; i < 10; i++) {
    const a0 = Date.now();
    const r = await page.evaluate((id) => { const a = document.querySelector(`[data-post-id="${id}"] audio`); return { ct: a ? a.currentTime : null, paused: a?.paused, muted: a?.muted }; }, PID);
    sync.push({ wall: (a0 + Date.now()) / 2, ...r });
    await page.waitForTimeout(1000);
  }
  log.push({ step: 'sync', t0, sync });
  // a second tap = sound off (same as a Reel)
  await page.mouse.click(195, 420);
  await page.waitForTimeout(800);
  const st = await page.evaluate((id) => { const s = document.querySelector(`[data-post-id="${id}"]`); const a = s?.querySelector('audio'); return { muted: a?.muted, paused: a?.paused, t: a?.currentTime, song: s?.querySelector('.pm-songline')?.textContent }; }, PID);
  await shot(page, 'step4_feed_sound');
  log.push({ step: 'feed', audio: st, errors: page.errs, blocked: [...new Set(o.blocked)] });
  const v = page.video();
  await o.context.close();
  if (v) { const p = await v.path(); fs.renameSync(p, path.join(out, `feed_beat_pulse_${T}.webm`)); }
  fs.rmSync(vdir, { recursive: true, force: true });
}
for (const b of Object.values(browsers)) await b.close();
fs.writeFileSync(path.join(out, `_log_${T}.json`), JSON.stringify(log, null, 1));
console.log(JSON.stringify(log, null, 1));
