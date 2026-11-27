# 📘 Documento de Especificación Oficial: Astro Traductor Nativo macOS

**Producto:** Astro — Traductor Universal IA Nativo para macOS  
**Proyecto:** `traductor-native-astro`  
**Plataforma de Desarrollo:** React Native for macOS (`react-native-macos` 0.79+) / Cocoa AppKit  
**Versión:** 1.0.0 Nativa  
**Fecha de Publicación:** 2026-11-27  
**Estado:** Aprobado / Especificación Oficial

---

## 1. Visión y Propósito del Producto

**Astro Nativo** es una herramienta de traducción contextual de ultra-baja latencia para macOS diseñada bajo el concepto de *utilidad efímera flotante* (estilo Spotlight / Raycast). 

El producto permite a los usuarios invocar un panel de traducción instantáneo desde cualquier aplicación del sistema operativo mediante atajos globales o doble pulsación de teclado, capturando automáticamente el texto seleccionado, traduciéndolo mediante Inteligencia Artificial (con streaming token por token) y permitiendo sustituir el texto traducido directamente en la aplicación activa con una sola combinación de teclas.

La transición desde la arquitectura previa (Electron + React Native for Web) hacia **React Native for macOS puro** busca alcanzar excelencia técnica:
* Eliminación total del overhead de Chromium y Node.js.
* Reducción del consumo de memoria RAM de ~200 MB a **< 50 MB en reposo**.
* Reducción de la latencia de renderizado de < 200 ms a **< 50 ms**.
* Integración nativa directa con frameworks de Apple (`Vision`, `AppKit`, `AVFoundation`).

---

## 2. Métricas Clave y SLAs (Nivel de Servicio)

| Métrica | Objetivo / SLA | Justificación Técnica |
|---|---|---|
| **Latencia de Invocación** | `< 50 ms` | La ventana `NSWindow` reside en memoria y se hace visible inmediatamente sin ciclo de renderizado web. |
| **Consumo de Memoria RAM** | `35 MB - 50 MB` | Ausencia de Chromium V8 runtime; ejecución nativa AppKit / Yoga. |
| **Tiempo de Primer Token (TTFT)** | `< 300 ms` | Streaming directo de red sin capas IPC intermedias. |
| **Tamaño del Instalador (.dmg)** | `< 35 MB` | Exclusión del runtime de Electron (~85 MB ahorrados). |
| **Tiempo de Cierre / Descarte** | `0 ms (Instantáneo)` | Ocultamiento nativo al perder foco (`blur`) o presionar `Esc`. |

---

## 3. Arquitectura del Sistema

La arquitectura está dividida en dos capas conectadas por la interfaz declarativa de React Native:

```
┌────────────────────────────────────────────────────────────────────────┐
│                   CAPA DECLARATIVA (JavaScript / TypeScript)           │
│  - TranslatorModal (Contenedor HUD principal)                          │
│  - LanguageBar (Selector y fijación de idiomas)                        │
│  - TonePicker (Registro y contexto IA)                                 │
│  - DictionaryCard / ProofreadingCard (Vistas enriquecidas)             │
│  - SettingsModal / HistoryModal (Overlays modales internos)            │
│  - aiService (Orquestador Universal Engine / Gemini / OpenAI)         │
│  - storageService (@react-native-async-storage/async-storage)           │
└────────────────────────────────────┬───────────────────────────────────┘
                                     │ TurboModules / NativeModules JSI
┌────────────────────────────────────▼───────────────────────────────────┐
│                   CAPA NATIVA (macOS AppKit / Objective-C++ / Swift)   │
│  - AppDelegate.mm (Gestión de NSWindow flotante, blur/hide, Appearance)│
│  - NativeAstroControl (Atajos globales Cmd+Alt+D, doble tap Cmd)       │
│  - NativeVisionOCR (Framework Vision de Apple: VNRecognizeTextRequest) │
│  - NativeInlineReplacer (Simulación CGEvent Cmd+C / Cmd+V)             │
│  - NativeTTS (AVSpeechSynthesizer / NSSpeechSynthesizer)               │
│  - NativeStatusItem (Ícono Tray y menú de barra de estado)             │
└────────────────────────────────────────────────────────────────────────┘
```

---

## 4. Requerimientos Funcionales (RF)

### RF-01: Invocación Global Instantánea
* **RF-01.1 Atajo Primario:** La ventana debe responder al atajo global `Cmd + Alt + D` en cualquier contexto del sistema operativo.
* **RF-01.2 Doble Tap Nativo `Cmd`:** Monitoreo global mediante `NSEvent.addGlobalMonitorForEventsMatchingMask` para detectar dos pulsaciones consecutivas de la tecla `Command` en un intervalo `< 300 ms`.
* **RF-01.3 Tray Icon:** Presencia en la barra de menú superior de macOS (`NSStatusItem`) con opción de abrir traducción, iniciar OCR o salir.
* **RF-01.4 Comportamiento Efímero:** Al detectar evento de desenfoque (`windowDidResignKey` / `blur`), la ventana debe ocultarse inmediatamente (`hide()`) sin salir de la memoria, a menos que el pin esté activo.

### RF-02: Captura Contextual Inteligente
* **RF-02.1 Selección Activa:** Al invocarse, el sistema ejecuta una simulación nativa de `Cmd + C` sobre la aplicación frontal en foco. Si hay texto seleccionado, se copia al portapapeles y se transfiere al campo de entrada.
* **RF-02.2 Respaldo Portapapeles:** Si no existe selección activa, lee el contenido actual del portapapeles (`NSPasteboard`).
* **RF-02.3 Auto-Traducción Inmediata:** Si el texto capturado es válido y no está vacío, la traducción en streaming se inicia automáticamente sin requerir interacción adicional del usuario.

### RF-03: Lógica Inteligente de Idiomas
* **RF-03.1 Detección Automática:** Detección en tiempo real del idioma de origen (`auto`).
* **RF-03.2 Regla Condicional de Negocio:**
  * Idioma de destino por defecto: **Español (`es`)**.
  * Si el idioma detectado es **Español (`es`)**, el destino conmuta automáticamente a **Inglés (`en`)**.
  * Si el idioma detectado no es español, el destino permanece o vuelve a **Español (`es`)**.
* **RF-03.3 Inversión Rápida (⇄):** Botón para alternar inmediatamente los idiomas de origen y destino.

### RF-04: Fijación de Idioma y Ventana (Pins)
* **RF-04.1 Pin de Idioma Destino (🔒):** Permite fijar un idioma destino (ej. Francés o Alemán) bloqueando la regla automática de conmutación `es ↔ en`.
* **RF-04.2 Pin de Ventana / Chincheta (📌):** Modifica el nivel de la ventana a `NSFloatingWindowLevel` y desactiva el auto-ocultamiento en `blur`, permitiendo al usuario interactuar con otras aplicaciones manteniendo Astro siempre visible.

### RF-05: Reemplazo en Línea (`Auto-Replace` `Cmd + Enter`)
* Al pulsar el botón "Reemplazar" o el atajo `Cmd + Enter`:
  1. Copia la traducción generada al `NSPasteboard`.
  2. Oculta la ventana de Astro.
  3. Devuelve el foco inmediatamente a la aplicación previa.
  4. Simula nativamente una pulsación `Cmd + V` mediante `CGEventCreateKeyboardEvent`, sustituyendo la selección original.

### RF-06: Ajuste de Tono y Registro (Contexto IA)
* Opciones de tono seleccionables:
  * ⚡ **Estándar**: Traducción balanceada y natural.
  * 👔 **Formal**: Tratamiento de cortesía (usted, vocabulario corporativo).
  * 💬 **Informal**: Registro coloquial y cercano.
  * ⚙️ **Técnico**: Terminología especializada para ingeniería, software o ciencia.
  * ✂️ **Resumido**: Extracción directa de la idea central.

### RF-07: Modo Diccionario Extendido
* Activación automática cuando la entrada corresponde a una **sola palabra** (longitud < 35 caracteres, sin espacios):
  * Transcripción fonética (IPA).
  * Categoría gramatical (sustantivo, verbo, adjetivo).
  * Definición conceptual.
  * Ejemplos de uso en frases reales.
  * Sinónimos enriquecidos.

### RF-08: Modo Corrector y Proofreading
* Activación automática cuando el idioma de origen y el idioma de destino coinciden (ej. Español a Español o Inglés a Inglés).
* La IA actúa como corrector ortográfico, sintáctico y de estilo, resaltando mejoras y proporcionando una explicación pedagógica de los cambios.

### RF-09: Reconocimiento Óptico de Caracteres Nativo (Apple Vision OCR)
* Invocación mediante `Cmd + Alt + O`.
* Despliega la herramienta nativa de selección de área de pantalla de macOS.
* El recorte resultante es procesado directamente en memoria por el framework neuronal nativo de Apple: `VNRecognizeTextRequest` (`Vision.framework`).
* El texto reconocido se transfiere al campo de origen de Astro y se traduce al instante sin intermediación de binarios externos.

### RF-10: Síntesis de Voz Nativa (Text-to-Speech)
* Reproducción de pronunciación tanto para el texto fuente como para la traducción.
* Conexión con el motor de voz de macOS (`AVSpeechSynthesizer` o `NSSpeechSynthesizer`), permitiendo la selección de voces instaladas en el sistema (ej. Paulina, Mónica, Samantha, Thomas, Anna).

### RF-11: Historial y Favoritos Persistentes
* Almacenamiento local persistente (vía AsyncStorage) de las últimas 50 consultas.
* Marcador de favoritos (⭐) para retener términos clave de estudio.
* Clic para recargar: al presionar una consulta anterior, se restaura el texto, idiomas y tonos en la ventana principal al instante.

### RF-12: Multi-Proveedor de Inteligencia Artificial
1. **Motor Neuronal Universal (Default / Zero-Config):**
   * Funciona desde el primer inicio sin solicitar credenciales ni configuración.
   * Utiliza el endpoint neuronal GNMT ligero combinado con la Free Dictionary API y heurísticas locales.
   * Streaming simulado token a token (~14 ms) para máxima fluidez.
2. **Google Gemini API:**
   * Soporte oficial de modelos Gemini 3.8 Flash, 2.0 Flash y 1.5 Pro.
   * Streaming real token por token vía SSE.
3. **OpenAI API:**
   * Soporte de modelos GPT-4o-mini y GPT-4o.

---

## 5. Requerimientos No Funcionales (RNF)

* **RNF-01 Rendimiento Nativo:** Cero parpadeo (*flicker*) durante la apertura y renderizado a 60/120 Hz acelerado por hardware Metal.
* **RNF-02 Consumo Energético:** Cuando la ventana esté oculta, los timers y listeners deben permanecer en reposo, minimizando los *wakeups* de CPU para proteger la batería de MacBooks.
* **RNF-03 Seguridad y Permisos TCC:**
  * Solicitud clara de permisos de **Accesibilidad** (`AXIsProcessTrustedWithOptions`) para captura de atajos y simulación de teclado.
  * Solicitud de permisos de **Captura de Pantalla** para la función OCR.
* **RNF-04 Adaptabilidad de Temas:** Detección dinámica y adaptación instantánea a Modo Oscuro y Modo Claro mediante `NSAppearance` de macOS.
* **RNF-05 Empaquetado DMG Automatizado:** Generación de instalador `.dmg` con script `build-dmg.sh` siguiendo estrictamente el estándar de versionado `Astro-1.0.YYYY.MM.DD.HHmm.dmg`.

---

## 6. Módulos Nativos a Implementar (Objective-C++ / Swift)

1. **`NativeAstroControl` (`AppDelegate.mm` / NativeModule):**
   * `showWindow()` / `hideWindow()` / `centerWindow()`.
   * `setWindowPinned(BOOL)`.
   * `registerGlobalShortcuts()`.
   * `startDoubleCmdMonitor()`.
   * `checkAccessibilityPermissions()`.
2. **`NativeVisionOCR`:**
   * `captureAndRecognizeScreenArea(RCTPromiseResolveBlock, RCTPromiseRejectBlock)`.
3. **`NativeInlineReplacer`:**
   * `captureActiveSelection(RCTPromiseResolveBlock)`.
   * `replaceActiveSelection(NSString *replacementText)`.
4. **`NativeTTS`:**
   * `speakText(NSString *text, NSString *lang, NSString *voiceName)`.
   * `stopSpeaking()`.
   * `getAvailableSystemVoices(RCTPromiseResolveBlock)`.

---

## 7. Criterios de Aceptación Global
1. La aplicación arranca y muestra el HUD Spotlight en menos de 50 ms.
2. El uso de RAM en reposo no supera los 50 MB reportados en el Monitor de Actividad de macOS.
3. El atajo `Cmd + Alt + D` y el doble tap `Cmd + Cmd` abren la ventana de inmediato.
4. El reemplazo en línea con `Cmd + Enter` sustituye el texto en TextEdit, Slack, Chrome o Safari correctamente.
5. El OCR captura texto de pantalla y lo traduce sin fallos.
6. El instalador final `.dmg` pesa menos de 35 MB.
