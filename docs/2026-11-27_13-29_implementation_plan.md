# 📋 Plan de Implementación: Migración de Astro Traductor a React Native macOS

**Fecha y hora:** 2026-11-27 13:29  
**Proyecto origen:** `/Users/franc/Herd/traductor` (Electron + React Native for Web + Vite)  
**Proyecto destino:** `/Users/franc/Herd/traductor-native-astro` (React Native for macOS 0.79+ / Cocoa AppKit puro)

---

## 🎯 Objetivo General
Separar la versión macOS de Astro Traductor en un proyecto y repositorio independiente llamado `traductor-native-astro`, adoptando la arquitectura técnica de alto rendimiento de **Citas (`react-native-macos`)**. Esto eliminará Electron, reducirá el consumo de RAM de ~200MB a ~40MB, disminuirá la latencia a <50ms e integrará de forma nativa los frameworks de Apple (`Vision`, `AppKit`, `AVFoundation`).

---

## 🏗️ Arquitectura Comparativa

```
[Versión Anterior (traductor)]
┌────────────────────────────────────────────────────────┐
│  Electron (Chromium + Node.js)                         │
│  ├─ react-native-web (HTML/CSS)                        │
│  ├─ child_process -> spawn (ocr-helper / cmd-tap)      │
│  └─ osascript (AppleScript para simular Cmd+C / Cmd+V) │
└────────────────────────────────────────────────────────┘

[Nueva Versión Nativa (traductor-native-astro)]
┌────────────────────────────────────────────────────────┐
│  React Native macOS (AppKit Cocoa / Obj-C++ / Swift)    │
│  ├─ NSWindow Spotlight / Floating Level (<50ms)        │
│  ├─ Native Modules C++/Obj-C (In-Memory Direct API)    │
│  │   ├─ NativeAstroControl (Atajos globales, blur/pin) │
│  │   ├─ NativeVisionOCR (VNRecognizeTextRequest)       │
│  │   ├─ NativeAccessibility (TCC + EventTap)           │
│  │   └─ NativePasteboard & Inline Replace              │
│  └─ React Native Component Tree (UI declarativa pura)   │
└────────────────────────────────────────────────────────┘
```

---

## 🗺️ Fases del Proyecto

### Fase 1: Creación del Repositorio y Estructura Base
1. Crear el directorio `/Users/franc/Herd/traductor-native-astro`.
2. Inicializar repositorio de Git (`git init`).
3. Configurar `.gitignore`, `README.md` inicial y documentación de arquitectura.
4. Definir `package.json` base con `react-native-macos` (0.79.x) alineado con `citas`.

### Fase 2: Configuración del Runtime Nativo macOS (Cocoa / AppKit)
1. Estructura de proyecto Xcode (`macos/Astro-macOS/AppDelegate.mm`, `Podfile`).
2. Configuración de `NSWindow`:
   - Ventana translúcida, flotante (`NSFloatingWindowLevel`), centrada (`680x480`).
   - Sin barra de título (`NSWindowTitleHidden`, botones de semáforo ocultos).
   - Comportamiento de ventana efímera (`blur` / hide al perder foco a menos que esté fijada).
3. Configuración del ícono de bandeja del sistema (`NSStatusItem` / Status Bar Menu).

### Fase 3: Módulos Nativos en Objective-C++ / Swift
1. **`NativeAstroControl`**:
   - Registro de atajos de teclado globales (`Cmd + Alt + D`).
   - Detección de doble pulsación de `Cmd` vía `NSEvent.addGlobalMonitorForEventsMatchingMask`.
   - Control de visibilidad y fijación de ventana (`show`, `hide`, `setWindowPinned`).
2. **`NativeVisionOCR`**:
   - Integración directa con `VNRecognizeTextRequest` de Apple Vision sin scripts binarios externos.
3. **`NativeInlineReplacer`**:
   - Lectura contextual de la selección frontal y reemplazo simulando keystrokes a bajo nivel con `CGEventCreateKeyboardEvent`.

### Fase 4: Migración y Adaptación de la UI (TypeScript / React Native)
1. Migrar los componentes centrales de `traductor/src`:
   - `TranslatorModal.tsx`
   - `LanguageBar.tsx`
   - `TonePicker.tsx`
   - `DictionaryCard.tsx`
   - `ProofreadingCard.tsx`
   - `SettingsModal.tsx`
   - `HistoryModal.tsx`
2. Adaptar estilos web a React Native macOS:
   - Reemplazar estilos específicos de web (`outlineStyle`, `-webkit-app-region`).
   - Habilitar soporte de arrastre nativo (`isMovableByWindowBackground = YES`).
3. Servicios:
   - `aiService.ts` (Gemini, OpenAI, Universal Neural Engine).
   - `storageService.ts` (con `@react-native-async-storage/async-storage`).

### Fase 5: Compilación, Script de DMG y Verificación
1. Script de compilación y empaquetado `.dmg` nativo con `scripts/build-dmg.sh`.
2. Verificación de permisos TCC (Accesibilidad y Grabación de pantalla).
3. Pruebas de consumo de memoria RAM y latencia.
