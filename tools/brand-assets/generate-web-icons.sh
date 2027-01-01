#!/usr/bin/env bash
# Writes the web logo, Apple touch icon and PWA icons to apps/web, and the
# README logo to docs, from marketing/brand/assets/icon.svg. Writes the favicon
# from icon-small.svg.
# Each image shows the artwork on a #222222 tile.
# Requires rsvg-convert and ImageMagick (brew install librsvg imagemagick).
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
SOURCE="$ROOT/marketing/brand/assets/icon.svg"
SMALL_SOURCE="$ROOT/marketing/brand/assets/icon-small.svg"
PUBLIC="$ROOT/apps/web/public"
APP="$ROOT/apps/web/src/app"
BACKGROUND='#222222'

TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

# Prints the SVG file $1 with a rounded tile behind the artwork.
with_tile() {
  local size radius
  size="$(sed -n 's/^<svg width="\([0-9]*\)".*/\1/p' "$1")"
  radius=$((size * 22 / 100))
  sed "s|\(<svg[^>]*>\)|\1\n<rect width=\"$size\" height=\"$size\" rx=\"$radius\" fill=\"$BACKGROUND\"/>|" "$1"
}

with_tile "$SOURCE" > "$PUBLIC/logo.svg"
with_tile "$SMALL_SOURCE" > "$TMP/small.svg"

rsvg-convert -w 128 -h 128 "$PUBLIC/logo.svg" > "$PUBLIC/logo.png"
rsvg-convert -w 256 -h 256 "$PUBLIC/logo.svg" > "$ROOT/docs/logo.png"

# iOS applies its own corner mask to the Apple touch icon.
for size in 180 192 512; do
  rsvg-convert -w "$size" -h "$size" -b "$BACKGROUND" "$SOURCE" | magick - -alpha off "$TMP/$size.png"
done
mv "$TMP/180.png" "$PUBLIC/assets/apple-touch-icon.png"
mv "$TMP/192.png" "$PUBLIC/assets/icon-192.png"
mv "$TMP/512.png" "$PUBLIC/assets/icon-512.png"

for size in 16 32 48; do
  rsvg-convert -w "$size" -h "$size" "$TMP/small.svg" > "$TMP/favicon-$size.png"
done
magick "$TMP/favicon-16.png" "$TMP/favicon-32.png" "$TMP/favicon-48.png" "$APP/favicon.ico"
