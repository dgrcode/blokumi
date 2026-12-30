#!/usr/bin/env bash
# Writes the mobile icons, Android adaptive foregrounds, and splash images
# to apps/mobile/assets/images from marketing/brand/assets/icon.svg.
# Each bundle variant has a different bowl color.
# Requires rsvg-convert and ImageMagick (brew install librsvg imagemagick).
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
SOURCE="$ROOT/marketing/brand/assets/icon.svg"
OUT="$ROOT/apps/mobile/assets/images"
BACKGROUND='#222222'
SOURCE_BOWL_COLOR='#FEFEFE'

TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

# Android shows only a centered circle of 66/108 of the adaptive foreground.
ADAPTIVE_ARTWORK_SIZE=680
SPLASH_ARTWORK_SIZE=900

render() {
  local suffix="$1" bowl_color="$2"
  local svg="$TMP/icon$suffix.svg"
  sed "s/$SOURCE_BOWL_COLOR/$bowl_color/" "$SOURCE" > "$svg"

  rsvg-convert -w 1024 -h 1024 -b "$BACKGROUND" "$svg" \
    | magick - -alpha off "$OUT/icon$suffix.png"

  rsvg-convert -w "$ADAPTIVE_ARTWORK_SIZE" -h "$ADAPTIVE_ARTWORK_SIZE" "$svg" \
    | magick - -background none -gravity center -extent 1024x1024 "$OUT/adaptive$suffix.png"

  rsvg-convert -w "$SPLASH_ARTWORK_SIZE" -h "$SPLASH_ARTWORK_SIZE" "$svg" \
    | magick - -background none -gravity center -extent 1284x2778 "$OUT/splash$suffix.png"
}

render '' "$SOURCE_BOWL_COLOR"
render '-dev' '#F2B705'

mv "$OUT/adaptive.png" "$OUT/adaptive-icon.png"
mv "$OUT/splash.png" "$OUT/splash-icon.png"
