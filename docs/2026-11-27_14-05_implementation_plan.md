# 📋 Plan de Implementación Oficial: Astro Traductor Nativo macOS

**Fecha y hora:** 2026-11-27 14:05  
**Documento de referencia:** [`docs/especificacion.md`](./especificacion.md)  
**Proyecto:** `/Users/franc/Herd/traductor-native-astro`  
**Plataforma:** React Native for macOS (`react-native-macos` 0.79+) / Cocoa AppKit nativo  
**Estado:** Listo para Ejecución

---

## 1. Resumen Ejecutivo y Alcance

Este plan de implementación traduce punto por punto los requerimientos del [Documento de Especificación Oficial (`docs/especificacion.md`)](./especificacion.md) en tareas técnicas concretas, modulares y verificables para construir la versión nativa de **Astro Traductor** en macOS.

El resultado final será una aplicación de escritorio nativa de ultra-bajo consumo (<50 MB RAM), con HUD flotante Spotlight (<50 ms latencia) y capacidades de IA avanzadas con streaming, OCR neuronal nativo y reemplazo de texto en línea.

---

## 2. Matriz de Trazabilidad: Requerimientos vs. Entregables

| ID Requerimiento | Descripción | Módulo Responsable | Entregable Técnico |
|---|---|---|---|
| **RF-01** | Invocación Global (Cmd+Alt+D, doble Cmd) | `NativeAstroControl` + `AppDelegate.mm` | Listener global `NSEvent`, HotKey nativo y Status Item |
| **RF-02** | Captura Contextual Inteligente | `NativeInlineReplacer` | Simulación nativa `Cmd+C` y lectura `NSPasteboard` |
| **RF-03** | Lógica Inteligente de Idiomas (`es ↔ en`) | `aiService.ts` + `LanguageBar` | Heurística regex + conmutación condicional |
| **RF-04** | Pins de Idioma y Ventana (📌 / 🔒) | `TranslatorModal` + `NativeAstroControl` | Nivel `NSFloatingWindowLevel` y toggle de blur-hide |
| **RF-05** | Reemplazo en Línea (`Cmd + Enter`) | `NativeInlineReplacer` | Simulación `CGEvent` `Cmd + V` en app frontal |
| **RF-06** | Ajuste de Registro y Tono IA | `TonePicker` + `aiService.ts` | Modificadores de contexto para los 5 tonos |
| **RF-07** | Modo Diccionario Extendido | `DictionaryCard` + Free Dict API | Ficha léxica con fonética, acepciones y ejemplos |
| **RF-08** | Modo Corrector / Proofreading | `ProofreadingCard` + `aiService.ts` | Detección de coincidencia origen=destino y reglas de estilo |
| **RF-09** | OCR Nativo con Apple Vision | `NativeVisionOCR` | Framework `Vision` (`VNRecognizeTextRequest`) en memoria |
| **RF-10** | Síntesis de Voz Nativa (TTS) | `NativeTTS` | `AVSpeechSynthesizer` / `NSSpeechSynthesizer` |
| **RF-11** | Historial y Favoritos Persistentes | `HistoryModal` + `storageService.ts` | Persistencia en disco con `@react-native-async-storage` |
| **RF-12** | Multi-Proveedor IA (Universal, Gemini, OpenAI) | `aiService.ts` + `SettingsModal` | GNMT `client=gtx` + SSE streaming para LLMs |
| **RNF-01 a 05**| SLAs, RAM <50MB, Latencia <50ms, DMG | Scripts y Build | `scripts/build-dmg.sh` con versionado YYYY.MM.DD.HHmm |

---

## 3. Fases de Ejecución Detalladas

### 🔹 Fase 1: Infraestructura Nativa de macOS y Ventana HUD (Cocoa / AppKit)
* **Objetivo:** Disponer del entorno nativo compilable con Xcode y configurar la ventana `NSWindow` flotante estilo Spotlight.
* **Tareas Técnicas:**
  1. Configurar la estructura de proyecto nativa en `macos/`:
     - Generar `macos/Podfile` referenciando `react-native-macos`.
     - Ejecutar instalación de pods (`pod install`).
  2. Implementar [`AppDelegate.h`](file:///Users/franc/Herd/traductor-native-astro/macos/Astro-macOS/AppDelegate.h) y [`AppDelegate.mm`](file:///Users/franc/Herd/traductor-native-astro/macos/Astro-macOS/AppDelegate.mm):
     - Configurar `self.window`:
       * `styleMask`: `NSWindowStyleMaskTitled | NSWindowStyleMaskFullSizeContentView`.
       * Ocultar título y botones de semáforo (`NSWindowCloseButton`, etc.).
       * Fondo transparente con `NSColor.clearColor`.
       * Tamaño fijo: `680 x 480` puntos.
       * Posicionamiento centrado en la pantalla activa.
       * Nivel de ventana: `NSFloatingWindowLevel`.
     - Implementar listener de desenfoque (`NSWindowDidResignKeyNotification`):
       * Ocultar ventana si `!isWindowPinned`.
     - Agregar ícono a la barra de estado de macOS (`NSStatusBar.systemStatusBar.statusItemWithLength:`).

### 🔹 Fase 2: Desarrollo de Módulos Nativos (Objective-C++ / Swift)
* **Objetivo:** Brindar a React Native acceso directo en memoria a las capacidades del sistema operativo sin subprocesos externos.
* **Módulos:**
  1. **`NativeAstroControl` (`RCTBridgeModule`):**
     - Método `showWindow()`: Centra y da foco a la ventana.
     - Método `hideWindow()`: Oculta la ventana.
     - Método `setWindowPinned(BOOL pinned)`: Activa/desactiva el auto-ocultamiento.
     - Registro del atajo global `Cmd + Alt + D` (mediante `NSEvent` monitor o `RegisterEventHotKey`).
     - Listener de doble tap de la tecla `Command` (`NSEventModifierFlagCommand`).
     - Verificación de permisos de accesibilidad con `AXIsProcessTrustedWithOptions`.
  2. **`NativeInlineReplacer` (`RCTBridgeModule`):**
     - Método `captureActiveSelection()`:
       * Simula `Cmd + C` en la app activa con `CGEventCreateKeyboardEvent(NULL, 0x08, true/false)`.
       * Lee el `NSPasteboard.generalPasteboard`.
     - Método `replaceActiveSelection(NSString *text)`:
       * Escribe `text` en el `NSPasteboard`.
       * Oculta Astro.
       * Simula `Cmd + V` con `CGEventCreateKeyboardEvent(NULL, 0x09, true/false)` en la app previa.
  3. **`NativeVisionOCR` (`RCTBridgeModule`):**
     - Dispara herramienta de recorte interactivo (`screencapture -i`).
     - Carga la imagen recortada en `CGImageRef`.
     - Ejecuta `VNRecognizeTextRequest` con reconocimiento de idioma automático y nivel de reconocimiento `VNRequestTextRecognitionLevelAccurate`.
     - Devuelve el texto extraído directamente a JavaScript vía `RCTPromiseResolveBlock`.
  4. **`NativeTTS` (`RCTBridgeModule`):**
     - Envoltorio de `NSSpeechSynthesizer` o `AVSpeechSynthesizer`.
     - Método `getSystemVoices()` para listar voces instaladas en macOS.
     - Método `speakText(text, voice)` y `stopSpeaking()`.

### 🔹 Fase 3: Capa de Servicios y Estado en TypeScript
* **Objetivo:** Lógica de traducción, detección y persistencia optimizada para React Native nativo.
* **Tareas Técnicas:**
  1. Adaptar `storageService.ts`:
     - Reemplazar `localStorage` por `@react-native-async-storage/async-storage`.
     - Sincronización de preferencias: proveedor IA, claves API, modelos, tonos, estado de fijación y tutorial.
     - Métodos para historial (últimas 50 consultas) y favoritos (⭐).
  2. Adaptar `aiService.ts`:
     - **Motor Neuronal Universal:**
       * Detección heurística de idioma local ultra-rápida.
       * Conexión a `client=gtx` de Google Translate para traducción sin API Key.
       * Conexión a `Free Dictionary API` para Modo Diccionario.
       * Streaming simulado token a token (~14 ms).
     - **Google Gemini API:** Conexión HTTP SSE para streaming de modelos Gemini 3.8 / 2.0 Flash.
     - **OpenAI API:** Conexión HTTP SSE para modelos GPT-4o-mini / GPT-4o.
     - Lógica de corrección (*Proofreading*) cuando origen == destino.

### 🔹 Fase 4: Migración y Adaptación de Componentes de Interfaz
* **Objetivo:** UI declarativa idéntica a la especificación, adaptada a AppKit/Yoga.
* **Componentes a migrar:**
  1. `TranslatorModal.tsx`:
     - Marco de ventana con bordes biselados/redondeados (`borderRadius: 16`), soporte nativo de modo claro y oscuro (`useColorScheme`).
     - Vinculación con los eventos nativos emitidos por `NativeAstroControl` (`onShowWithText`, `onThemeChanged`).
     - Botón de reemplazo en línea (`Cmd + Enter`) y pie de página con atajos.
  2. `LanguageBar.tsx`:
     - Selectores de idioma origen y destino.
     - Botones de inversión (⇄), pin de idioma (🔒) y pin de ventana (📌).
     - Soporte para mover la ventana haciendo clic y arrastrando sobre la barra.
  3. `TonePicker.tsx`:
     - Botones táctiles para alternar entre Estándar, Formal, Informal, Técnico y Resumido.
  4. `DictionaryCard.tsx` y `ProofreadingCard.tsx`:
     - Renderizado de fichas léxicas y correcciones gramaticales.
  5. `SettingsModal.tsx` y `HistoryModal.tsx`:
     - Overlays modales internos transparentes con animación `fade`.

### 🔹 Fase 5: Compilación, Script de Empaquetado DMG y Verificación
* **Objetivo:** Garantizar compilación automatizada y validar métricas de rendimiento.
* **Tareas Técnicas:**
  1. Crear `scripts/build-dmg.sh`:
     - Compilación release con `xcodebuild`.
     - Generación de `.dmg` con nomenclatura estricta: `Astro-1.0.YYYY.MM.DD.HHmm.dmg`.
  2. Batería de pruebas de verificación:
     - [ ] **Latencia de invocación:** Apertura <50ms con `Cmd + Alt + D` y doble `Cmd`.
     - [ ] **Consumo de memoria:** Medición en Monitor de Actividad (<50 MB RAM en reposo).
     - [ ] **Reemplazo en línea:** Verificación en TextEdit, Slack, Google Chrome y Safari.
     - [ ] **OCR nativo:** Captura de texto en PDFs protegidos e imágenes sin fugas de memoria.
     - [ ] **Persistencia:** Historial y favoritos retenidos tras reiniciar la app.

---

## 4. Cronograma y Orden de Ejecución

```
[Fase 1: Infraestructura Nativa & NSWindow] ────┐
                                                ▼
[Fase 2: Módulos Nativos Obj-C++/Swift] ───────► [Fase 4: Adaptación de UI React Native]
                                                ▲
[Fase 3: Servicios de IA y Almacenamiento] ────┘
                                                │
                                                ▼
                        [Fase 5: Compilación DMG & Validación SLAs]
```

---

## 5. Criterios de Aceptación para la Entrega
1. La aplicación compila limpiamente sin advertencias críticas en Xcode.
2. Todas las dependencias son nativas (`react-native-macos`), sin ningún rastro de Electron o Chromium.
3. El paquete `.dmg` se genera automáticamente y es ejecutable en macOS Sonoma y Sequoia.
