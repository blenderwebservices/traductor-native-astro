#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"

# Buscar imagen fuente del icono en assets/
SOURCE_IMAGE=""
for candidate in \
  "$ROOT_DIR/assets/logo Astro traductor.png" \
  "$ROOT_DIR/assets/icon-source.png" \
  "$ROOT_DIR/assets/icon-source.jpg" \
  "$ROOT_DIR/assets/icon-source.jpeg"; do
  if [ -f "$candidate" ]; then
    SOURCE_IMAGE="$candidate"
    break
  fi
done

if [ -z "$SOURCE_IMAGE" ]; then
  SOURCE_IMAGE="$(find "$ROOT_DIR/assets" -maxdepth 1 -type f \( -iname '*.png' -o -iname '*.jpg' -o -iname '*.jpeg' \) | head -n 1 || true)"
fi

if [ -z "$SOURCE_IMAGE" ] || [ ! -f "$SOURCE_IMAGE" ]; then
  echo "❌ No se encontró una imagen fuente en $ROOT_DIR/assets/"
  exit 1
fi

TEMP_DIR="$(mktemp -d)"
trap 'rm -rf "$TEMP_DIR"' EXIT

echo "▶ Generando iconos macOS/DMG desde: ${SOURCE_IMAGE#$ROOT_DIR/}"

MASTER_PNG="$TEMP_DIR/master_1024.png"

# Renderizar 1024x1024 PNG con esquinas redondeadas estilo macOS (squircle)
if command -v swift &>/dev/null; then
  swift - "$SOURCE_IMAGE" "$MASTER_PNG" <<'SWIFT'
import Cocoa

let srcPath = CommandLine.arguments[1]
let dstPath = CommandLine.arguments[2]

guard let srcImage = NSImage(contentsOfFile: srcPath) else {
    fputs("Error: no se pudo cargar la imagen fuente\n", stderr)
    exit(1)
}

let size: CGFloat = 1024
let inset: CGFloat = 48
let rect = NSRect(x: inset, y: inset, width: size - inset * 2, height: size - inset * 2)
let radius: CGFloat = rect.width * 0.2237

guard let rep = NSBitmapImageRep(
    bitmapDataPlanes: nil,
    pixelsWide: Int(size),
    pixelsHigh: Int(size),
    bitsPerSample: 8,
    samplesPerPixel: 4,
    hasAlpha: true,
    isPlanar: false,
    colorSpaceName: .deviceRGB,
    bytesPerRow: 0,
    bitsPerPixel: 0
) else {
    fputs("Error: no se pudo crear el bitmap\n", stderr)
    exit(1)
}

NSGraphicsContext.saveGraphicsState()
let ctx = NSGraphicsContext(bitmapImageRep: rep)
NSGraphicsContext.current = ctx
ctx?.imageInterpolation = .high

NSColor.clear.setFill()
NSRect(x: 0, y: 0, width: size, height: size).fill()

let path = NSBezierPath(roundedRect: rect, xRadius: radius, yRadius: radius)
path.addClip()

// Recortar automáticamente márgenes transparentes si la imagen tiene canal alfa
var sourceCropRect = NSRect(origin: .zero, size: srcImage.size)
if let tiffData = srcImage.tiffRepresentation,
   let srcBitmap = NSBitmapImageRep(data: tiffData),
   srcBitmap.hasAlpha {
    let w = srcBitmap.pixelsWide
    let h = srcBitmap.pixelsHigh
    var minX = w, maxX = -1, minY = h, maxY = -1
    for y in 0..<h {
        for x in 0..<w {
            if let color = srcBitmap.colorAt(x: x, y: y), color.alphaComponent > 0.04 {
                if x < minX { minX = x }
                if x > maxX { maxX = x }
                if y < minY { minY = y }
                if y > maxY { maxY = y }
            }
        }
    }
    if maxX >= minX && maxY >= minY {
        let scaleX = srcImage.size.width / CGFloat(w)
        let scaleY = srcImage.size.height / CGFloat(h)
        // NSBitmapImageRep y=0 es arriba; NSImage fromRect y=0 es abajo
        let cropX = CGFloat(minX) * scaleX
        let cropW = CGFloat(maxX - minX + 1) * scaleX
        let cropH = CGFloat(maxY - minY + 1) * scaleY
        let cropY = srcImage.size.height - CGFloat(maxY + 1) * scaleY
        sourceCropRect = NSRect(x: cropX, y: cropY, width: cropW, height: cropH)
    }
}

// Aspect-fill centrado para evitar distorsión si el recorte no es 1:1 exacto
let aspect = sourceCropRect.width / max(sourceCropRect.height, 1)
var drawRect = rect
if aspect > 1 {
    let newW = rect.height * aspect
    drawRect = NSRect(x: rect.midX - newW / 2, y: rect.minY, width: newW, height: rect.height)
} else if aspect < 1 {
    let newH = rect.width / aspect
    drawRect = NSRect(x: rect.minX, y: rect.midY - newH / 2, width: rect.width, height: newH)
}
srcImage.draw(in: drawRect, from: sourceCropRect, operation: .sourceOver, fraction: 1.0)

NSGraphicsContext.restoreGraphicsState()

guard let pngData = rep.representation(using: .png, properties: [:]) else {
    fputs("Error: no se pudo exportar PNG\n", stderr)
    exit(1)
}

try pngData.write(to: URL(fileURLWithPath: dstPath))
SWIFT
else
  sips -s format png "$SOURCE_IMAGE" --out "$TEMP_DIR/master.png" > /dev/null
  sips -z 1024 1024 "$TEMP_DIR/master.png" --out "$MASTER_PNG" > /dev/null
fi

# Catálogo oficial referenciado por Xcode (macos/AstroTraductor.xcodeproj)
MACOS_ICONSET_DIR="$ROOT_DIR/macos/Astro-macOS/Assets.xcassets/AppIcon.appiconset"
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
  sips -z "$size" "$size" "$MASTER_PNG" --out "$MACOS_ICONSET_DIR/$filename" > /dev/null
  cp "$MACOS_ICONSET_DIR/$filename" "$ICONSET_BUILD/$filename"
done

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

echo "✅ AppIcon.icns y Assets.xcassets generados exitosamente."
