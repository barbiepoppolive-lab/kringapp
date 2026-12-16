// TEST SITE build only (kring-deals-test on Cloudflare Pages): member app + LINE return page, curated public files, no admin/staff pages, no face wasm.
import { mergeConfig } from 'vite'
import base from './vite.config'

export default (() => {
  const c = mergeConfig(base as object, { base: '/app/', publicDir: 'dist-test-public', build: { outDir: 'dist-test/app', emptyOutDir: true } }, false) as any
  c.plugins = (c.plugins || []).flat().filter((p: any) => p && p.name !== 'kring-face-wasm')
  c.build.rollupOptions.input = { main: 'index.html', lineCallback: 'line-callback.html' }
  return c
})()
