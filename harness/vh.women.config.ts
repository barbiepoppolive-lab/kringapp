import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
export default defineConfig({ root: '/home/claude/wt_women', base: './', define: { __KR8_RELEASE__: JSON.stringify('kring-web@harness') }, plugins: [react()],
  build: { sourcemap: false, emptyOutDir: true, target: 'es2022', rollupOptions: { input: { women: '/home/claude/wt_women/harness/women.html' } } } })
