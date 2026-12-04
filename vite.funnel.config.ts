/**
 * Screenshot harness for the sign-up steps (funnel revamp, 4 Dec): funnel-harness.html → src/v8/funnelHarness.tsx.
 * Built on its own (never part of dist/ or any deploy):  npx vite build --config vite.funnel.config.ts --outDir <outside the repo>
 */
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  base: './',
  define: { __KR8_RELEASE__: JSON.stringify('kring-web@funnel-harness') },
  plugins: [react()],
  publicDir: false,
  build: { sourcemap: false, emptyOutDir: true, rollupOptions: { input: { harness: 'funnel-harness.html' } } },
})
