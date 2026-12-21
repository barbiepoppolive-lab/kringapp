/**
 * TEST PREVIEW only: builds harness/todayboard.html (the real Today board with fixed picks, no sign-in) so the founder can open it by link.
 * Kept apart from vite.config.ts so it can never be emitted into dist/. Build:
 *   npx vite build --config vite.todaypreview.config.ts --outDir <somewhere outside the repo>
 * then copy assets/* into the test site's app/assets/ and harness/todayboard.html to app/today.html.
 */
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  base: '/app/',
  publicDir: false,
  define: { __KR8_RELEASE__: JSON.stringify('kring-web@today-preview') },
  plugins: [react()],
  build: { sourcemap: false, emptyOutDir: true, rollupOptions: { input: { today: 'harness/todayboard.html' } } },
})
