#!/usr/bin/env bash
# Writes the mobile icons, Android adaptive foregrounds, the Android themed
# icon, and splash images to apps/mobile/assets/images from
# marketing/brand/assets/icon.svg.
# In the development variant, every solid shape is yellow.
# Requires rsvg-convert and ImageMagick (brew install librsvg imagemagick).
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
SOURCE="$ROOT/marketing/brand/assets/icon.svg"
OUT="$ROOT/apps/mobile/assets/images"
BACKGROUND='#222222'
DEV_COLOR='#FFD608'

TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

# Android shows at most the centered 72/108 of the adaptive foreground.
ADAPTIVE_ARTWORK_SIZE=683
SPLASH_ARTWORK_SIZE=900

DEV_SOURCE="$TMP/icon-dev.svg"
sed "s|fill=\"[^\"]*\"/>|fill=\"$DEV_COLOR\"/>|" "$SOURCE" > "$DEV_SOURCE"
if cmp -s "$SOURCE" "$DEV_SOURCE"; then
  echo "No solid shape in $SOURCE: the development icon would look like the production icon." >&2
  exit 1
fi

render() {
  local suffix="$1" svg="$2"

  rsvg-convert -w 1024 -h 1024 -b "$BACKGROUND" "$svg" \
    | magick - -alpha off "$OUT/icon$suffix.png"

  rsvg-convert -w "$ADAPTIVE_ARTWORK_SIZE" -h "$ADAPTIVE_ARTWORK_SIZE" "$svg" \
    | magick - -background none -gravity center -extent 1024x1024 "$OUT/adaptive$suffix.png"

  rsvg-convert -w "$SPLASH_ARTWORK_SIZE" -h "$SPLASH_ARTWORK_SIZE" "$svg" \
    | magick - -background none -gravity center -extent 1284x2778 "$OUT/splash$suffix.png"
}

# Android replaces the color of the themed icon and keeps its opacity.
sed 's|fill="[^"]*"/>|fill="white"/>|; s|fill-opacity="[^"]*"|fill-opacity="0.35"|' "$SOURCE" > "$TMP/monochrome.svg"
rsvg-convert -w "$ADAPTIVE_ARTWORK_SIZE" -h "$ADAPTIVE_ARTWORK_SIZE" "$TMP/monochrome.svg" \
  | magick - -background none -gravity center -extent 1024x1024 "$OUT/adaptive-monochrome.png"

render '' "$SOURCE"
render '-dev' "$DEV_SOURCE"

mv "$OUT/adaptive.png" "$OUT/adaptive-icon.png"
mv "$OUT/splash.png" "$OUT/splash-icon.png"
