#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT_DIR"

export NODE_BINARY="${NODE_BINARY:-$(command -v node)}"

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

STAGE_DIR="dist/dmg_stage"
TIMESTAMP="$(date +"%Y.%m.%d.%H%M")"
DMG_NAME="Astro-1.0.${TIMESTAMP}.dmg"
DMG_PATH="dist/${DMG_NAME}"

rm -rf "$STAGE_DIR" "$DMG_PATH"
mkdir -p "$STAGE_DIR" dist

cp -R "$APP_PATH" "$STAGE_DIR/Astro.app"
ln -s /Applications "$STAGE_DIR/Applications"

# Configurar icono del volumen del DMG si existe AppIcon.icns
if [ -f "macos/Astro-macOS/AppIcon.icns" ]; then
  cp "macos/Astro-macOS/AppIcon.icns" "$STAGE_DIR/.VolumeIcon.icns"
  if command -v SetFile &>/dev/null; then
    SetFile -a C "$STAGE_DIR" || true
  fi
fi

echo "▶ Creando $DMG_PATH con hdiutil..."
hdiutil create \
  -volname "Astro" \
  -srcfolder "$STAGE_DIR" \
  -ov \
  -format UDZO \
  "$DMG_PATH"

rm -rf "$STAGE_DIR"
echo "✅ DMG generado en: $DMG_PATH"

