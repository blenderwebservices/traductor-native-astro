#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT_DIR"

export NODE_BINARY="${NODE_BINARY:-$(command -v node)}"

# 1. Regenerar iconos de la app y del DMG desde assets/
if [ -d "assets" ] && [ -n "$(find assets -maxdepth 1 -type f \( -iname '*.png' -o -iname '*.jpg' -o -iname '*.jpeg' \) | head -n 1)" ]; then
  echo "▶ Generando iconos desde assets/..."
  bash scripts/generate-icons.sh
fi

if [ ! -d "macos/Pods" ]; then
  echo "▶ No se encontró macos/Pods. Instalando CocoaPods en macos/..."
  pod install --project-directory=macos
fi

echo "▶ Compilando Astro-macOS (Release) con xcodebuild..."
xcodebuild \
  -workspace macos/AstroTraductor.xcworkspace \
  -scheme Astro-macOS \
  -configuration Release \
  -derivedDataPath macos/build_release \
  CODE_SIGN_IDENTITY="-" \
  CODE_SIGNING_REQUIRED=NO \
  CODE_SIGNING_ALLOWED=NO \
  build

APP_PATH="macos/build_release/Build/Products/Release/Astro.app"
if [ ! -d "$APP_PATH" ]; then
  echo "❌ No se encontró $APP_PATH"
  exit 1
fi

echo "▶ Aplicando firma ad-hoc a Astro.app para compatibilidad con TCC/Accesibilidad..."
codesign --force --deep --sign - "$APP_PATH"

STAGE_DIR="dist/dmg_stage"
TIMESTAMP="$(date +"%Y.%m.%d.%H%M")"
DMG_NAME="Astro-1.0.${TIMESTAMP}.dmg"
DMG_PATH="dist/${DMG_NAME}"
TMP_DMG="dist/tmp_${DMG_NAME}"
ICON_ICNS="macos/Astro-macOS/AppIcon.icns"
MOUNT_DIR=""

cleanup() {
  if [ -n "$MOUNT_DIR" ] && [ -d "$MOUNT_DIR" ]; then
    hdiutil detach "$MOUNT_DIR" -force >/dev/null 2>&1 || true
  fi
  rm -rf "$STAGE_DIR" "$TMP_DMG"
}
trap cleanup EXIT

rm -rf "$STAGE_DIR" "$DMG_PATH" "$TMP_DMG"
mkdir -p "$STAGE_DIR" dist

cp -R "$APP_PATH" "$STAGE_DIR/Astro.app"
ln -s /Applications "$STAGE_DIR/Applications"

echo "▶ Creando imagen temporal de lectura/escritura para aplicar icono de volumen..."
hdiutil create \
  -volname "Astro" \
  -srcfolder "$STAGE_DIR" \
  -ov \
  -fs HFS+ \
  -format UDRW \
  "$TMP_DMG"

if [ -f "$ICON_ICNS" ]; then
  echo "▶ Montando imagen temporal y aplicando .VolumeIcon.icns..."
  ATTACH_OUT="$(hdiutil attach -readwrite -noverify -noautoopen "$TMP_DMG")"
  MOUNT_DIR="$(echo "$ATTACH_OUT" | awk -F'\t' '/\/Volumes\// {print $NF; exit}')"

  if [ -n "$MOUNT_DIR" ] && [ -d "$MOUNT_DIR" ]; then
    cp "$ICON_ICNS" "$MOUNT_DIR/.VolumeIcon.icns"
    if command -v SetFile &>/dev/null; then
      SetFile -a V "$MOUNT_DIR/.VolumeIcon.icns" || true
      SetFile -a C "$MOUNT_DIR" || true
    fi
    sync
    hdiutil detach "$MOUNT_DIR" >/dev/null
    MOUNT_DIR=""
  else
    echo "⚠️ No se pudo determinar el punto de montaje para aplicar .VolumeIcon.icns"
  fi
fi

echo "▶ Convirtiendo a paquete comprimido $DMG_PATH..."
hdiutil convert "$TMP_DMG" -format UDZO -imagekey zlib-level=9 -o "$DMG_PATH"

# Aplicar también el icono personalizado al archivo .dmg en Finder
if [ -f "$ICON_ICNS" ] && command -v swift &>/dev/null; then
  echo "▶ Aplicando icono personalizado al archivo $DMG_NAME en Finder..."
  swift - "$ICON_ICNS" "$DMG_PATH" <<'SWIFT'
import Cocoa

let iconPath = CommandLine.arguments[1]
let dmgPath = CommandLine.arguments[2]

if let image = NSImage(contentsOfFile: iconPath) {
    let ok = NSWorkspace.shared.setIcon(image, forFile: dmgPath, options: [])
    if !ok {
        fputs("⚠️ No se pudo asignar el icono de Finder al archivo DMG\n", stderr)
    }
}
SWIFT
fi

echo "✅ DMG generado con icono oficial en: $DMG_PATH"
