# 🌌 Astro — Traductor Universal Nativo macOS

**Astro Nativo** es la evolución de alto rendimiento de Astro Traductor, construida enteramente sobre **React Native for macOS (`react-native-macos`)** con integración directa a nivel de sistema operativo mediante **AppKit/Cocoa de Apple**.

A diferencia de la versión original basada en Electron, esta implementación elimina por completo el contenedor Chromium y los subprocesos de Node.js, logrando una latencia real inferior a **50 ms** y un consumo de memoria RAM reducido a **~35-50 MB**.

---

## 🚀 Arquitectura y Características Nativas

1. **Runtime AppKit 100% Nativo:**
   * Ventana flotante (`NSWindow`) estilo *Spotlight* / *Raycast* sin barra de título ni bordes estándar (`NSWindowStyleMaskFullSizeContentView`).
   * Comportamiento efímero nativo: se oculta automáticamente al perder el foco (`blur` / resign key) a menos que esté fijada con chincheta (📌).
   * Modo oscuro y claro sincronizado directamente con la apariencia del sistema (`NSAppearance`).

2. **Integración con Frameworks de Apple en Memoria:**
   * **Reconocimiento de Texto (OCR):** Conectado directamente a `Vision.framework` (`VNRecognizeTextRequest`) sin ejecutables binarios externos.
   * **Síntesis de Voz (TTS):** Voces oficiales del sistema mediante `AVSpeechSynthesizer` / `NSSpeechSynthesizer`.
   * **Doble Tap `Cmd`:** Listener nativo global de eventos de teclado mediante `NSEvent.addGlobalMonitorForEvents`.
   * **Reemplazo Contextual en Línea (`Cmd + Enter`):** Simulación directa de pulsaciones de teclas con `CGEvent` para sustituir texto en cualquier aplicación frontal.

3. **Multi-Proveedor de Inteligencia Artificial:**
   * Motor Neuronal Universal (Zero-Config / Local).
   * Google Gemini API (modelos Gemini 3.8 / 2.0 / 1.5 Flash con streaming).
   * OpenAI API (modelos GPT-4o-mini / GPT-4o).

---

## ⌨️ Atajos de Teclado del Sistema

| Atajo | Acción |
|---|---|
| `Cmd + Alt + D` | Mostrar / Ocultar Astro (HUD Spotlight flotante) |
| `Cmd + Cmd` (Doble tap) | Invocación rápida contextual desde cualquier aplicación activa |
| `Cmd + Enter` | Reemplazo automático del texto seleccionado en la app de fondo |
| `Cmd + Alt + O` | Selección de área en pantalla para OCR nativo con Apple Vision |
| `Esc` | Ocultar ventana efímera |

---

## 🛠️ Requisitos y Compilación

* macOS Sonoma / Sequoia (Apple Silicon o Intel)
* Xcode 15+ y Xcode Command Line Tools
* CocoaPods (`gem install cocoapods`)
* Node.js v18+ y npm

### Ejecución en Modo Desarrollo:
```bash
# 1. Instalar dependencias JS y CocoaPods
npm install
cd macos && pod install && cd ..

# 2. Iniciar servidor Metro
npm start

# 3. Compilar y lanzar en macOS
npm run macos
```

### Empaquetado para Distribución:
```bash
npm run mac:dmg
```
