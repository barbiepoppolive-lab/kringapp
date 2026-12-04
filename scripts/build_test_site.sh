#!/bin/sh
# Builds dist-test/ (noindex) for a TEST Pages project. Never for kringapp.com. Run from the repo root.
set -e
rm -rf dist-test-public dist-test; mkdir -p dist-test-public/media
cp -r public/fonts dist-test-public/
cp public/icon-48.png public/icon-192.png public/icon-512.png public/icon-maskable-512.png public/apple-touch-icon.png public/kring-icon.svg public/chon-icon.svg public/badge-96.png public/manifest.json dist-test-public/
for d in trip board r10 places; do [ -d public/media/$d ] && cp -r public/media/$d dist-test-public/media/; done
mkdir -p dist-test-public/photos/experiences
for f in rooftop-dining-hero cooking-class salon-park thai-spa thai-breakfast yaowarat-food wat-arun-temple pretrip-map shopping-market chao-phraya-sunset; do cp public/photos/experiences/$f.jpg dist-test-public/photos/experiences/; done
for f in one-bangkok centralworld rama-viii-bridge; do cp public/media/places/$f.jpg dist-test-public/media/places/ 2>/dev/null || { mkdir -p dist-test-public/media/places; cp public/media/places/$f.jpg dist-test-public/media/places/; }; done
mkdir -p dist-test-public/media/forplaces; cp public/media/forplaces/venue.webp public/media/forplaces/cafe.webp public/media/forplaces/skyline.webp public/media/forplaces/neon.webp dist-test-public/media/forplaces/
KRING_NOINDEX=1 npx vite build -c vite.config.test.ts
printf '/ /app/ 302\n' > dist-test/_redirects
printf '/*\n  X-Robots-Tag: noindex, nofollow\n' > dist-test/_headers
rm -rf dist-test-public
