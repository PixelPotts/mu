#!/bin/bash
# Build and publish dist/ to the gh-pages branch (https://pixelpotts.github.io/mu/).
set -e
cd "$(dirname "$0")/.."
npx vite build
T=$(mktemp -d)
cp -r dist/. "$T" && touch "$T/.nojekyll"
git -C "$T" init -q -b gh-pages && git -C "$T" add -A && git -C "$T" commit -qm "Deploy"
git -C "$T" push -q -f https://github.com/PixelPotts/mu.git gh-pages
rm -rf "$T"
