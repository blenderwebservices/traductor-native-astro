#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
SOURCE_IMAGE="$ROOT_DIR/assets/icon-source.jpg"

if [ ! -f "$SOURCE_IMAGE" ]; then
  echo "❌ No se encontró $SOURCE_IMAGE"
  exit 1
fi

TEMP_DIR="$(mktemp -d)"
trap 'rm -rf "$TEMP_DIR"' EXIT

echo "▶ Convirtiendo y escalando imagen fuente a 1024x1024 PNG..."
sips -s format png "$SOURCE_IMAGE" --out "$TEMP_DIR/master.png" > /dev/null
sips -z 1024 1024 "$TEMP_DIR/master.png" --out "$TEMP_DIR/master_1024.png" > /dev/null

MACOS_ICONSET_DIR="$ROOT_DIR/macos/Astro-macOS/Images.xcassets/AppIcon.appiconset"
mkdir -p "$MACOS_ICONSET_DIR"

ICONSET_BUILD="$TEMP_DIR/Astro.iconset"
mkdir -p "$ICONSET_BUILD"

declare -a MACOS_SIZES=(
  "16:icon_16x16.png"
  "32:icon_16x16@2x.png"
  "32:icon_32x32.png"
  "64:icon_32x32@2x.png"
  "128:icon_128x128.png"
  "256:icon_128x128@2x.png"
  "256:icon_256x256.png"
  "512:icon_256x256@2x.png"
  "512:icon_512x512.png"
  "1024:icon_512x512@2x.png"
)

for item in "${MACOS_SIZES[@]}"; do
  size="${item%%:*}"
  filename="${item##*:}"
  sips -z "$size" "$size" "$TEMP_DIR/master_1024.png" --out "$MACOS_ICONSET_DIR/$filename" > /dev/null
  cp "$MACOS_ICONSET_DIR/$filename" "$ICONSET_BUILD/$filename"
done

# Crear Contents.json
cat << 'EOF' > "$MACOS_ICONSET_DIR/Contents.json"
{
  "images" : [
    {
      "filename" : "icon_16x16.png",
      "idiom" : "mac",
      "scale" : "1x",
      "size" : "16x16"
    },
    {
      "filename" : "icon_16x16@2x.png",
      "idiom" : "mac",
      "scale" : "2x",
      "size" : "16x16"
    },
    {
      "filename" : "icon_32x32.png",
      "idiom" : "mac",
      "scale" : "1x",
      "size" : "32x32"
    },
    {
      "filename" : "icon_32x32@2x.png",
      "idiom" : "mac",
      "scale" : "2x",
      "size" : "32x32"
    },
    {
      "filename" : "icon_128x128.png",
      "idiom" : "mac",
      "scale" : "1x",
      "size" : "128x128"
    },
    {
      "filename" : "icon_128x128@2x.png",
      "idiom" : "mac",
      "scale" : "2x",
      "size" : "128x128"
    },
    {
      "filename" : "icon_256x256.png",
      "idiom" : "mac",
      "scale" : "1x",
      "size" : "256x256"
    },
    {
      "filename" : "icon_256x256@2x.png",
      "idiom" : "mac",
      "scale" : "2x",
      "size" : "256x256"
    },
    {
      "filename" : "icon_512x512.png",
      "idiom" : "mac",
      "scale" : "1x",
      "size" : "512x512"
    },
    {
      "filename" : "icon_512x512@2x.png",
      "idiom" : "mac",
      "scale" : "2x",
      "size" : "512x512"
    }
  ],
  "info" : {
    "author" : "xcode",
    "version" : 1
  }
}
EOF

echo "▶ Generando archivo AppIcon.icns para macOS y DMG..."
iconutil -c icns "$ICONSET_BUILD" -o "$ROOT_DIR/macos/Astro-macOS/AppIcon.icns"
cp "$ROOT_DIR/macos/Astro-macOS/AppIcon.icns" "$ROOT_DIR/dist/AppIcon.icns" 2>/dev/null || true

echo "✅ AppIcon.icns y Assets.xcassets generados exitosamente."
