#!/bin/sh
# Builds dist-test/ (noindex) for a TEST Pages project. Never for kringapp.com. Run from the repo root.
set -e
rm -rf dist-test-public dist-test; mkdir -p dist-test-public/media
cp -r public/fonts dist-test-public/
cp public/icon-48.png public/icon-192.png public/icon-512.png public/icon-maskable-512.png public/apple-touch-icon.png public/kring-icon.svg public/chon-icon.svg public/badge-96.png public/manifest.json dist-test-public/ 2>/dev/null || true
for d in board r10 places; do [ -d public/media/$d ] && cp -r public/media/$d dist-test-public/media/; done
KRING_NOINDEX=1 npx vite build -c vite.config.test.ts
printf '/ /app/ 302\n' > dist-test/_redirects
printf '/*\n  X-Robots-Tag: noindex, nofollow\n' > dist-test/_headers
rm -rf dist-test-public
