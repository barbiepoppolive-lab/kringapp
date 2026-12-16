// Admin Growth preview (test site + screenshots). The page answers its database calls from growth_fixture.json (read-only export of the
// real numbers, never committed); the screenshot script can still answer them itself when the file is missing.
// Same CSS order as the real admin (adminApp.ts): the admin modules' styles first, then admin2.css on top.
import { installFixture } from './fixtureFetch';

(async () => {
  const fx = await installFixture('./growth_fixture.json');
  if (fx) {
    const note = document.createElement('div');
    note.id = 'fxNote';
    note.textContent = 'Test preview · real numbers, read-only copy';
    note.setAttribute('style', 'position:fixed;left:50%;transform:translateX(-50%);bottom:calc(74px + env(safe-area-inset-bottom));z-index:40;font:600 11px system-ui;color:rgba(255,247,236,.7);background:rgba(26,24,38,.92);border:1px solid rgba(255,247,236,.14);border-radius:999px;padding:4px 10px;pointer-events:none;white-space:nowrap');
    document.body.appendChild(note);
  }
  const { growthView } = await import('../src/venue/adminV2');
  await import('../src/venue/admin2.css');   // after adminV2's own styles, as in the real admin page
  if (!location.hash.startsWith('#growth')) location.hash = '#growth';
  growthView();
})();
