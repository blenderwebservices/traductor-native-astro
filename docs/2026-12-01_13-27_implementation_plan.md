# Plan de Implementación: Lectura Automática del Portapapeles al Recuperar Foco con Always on Top (`Astro`)

**Fecha:** 2026-12-01 13:27  
**Proyecto:** `traductor-native-astro` (React Native for macOS)

## 1. Diagnóstico del Problema

Cuando el botón **Always on Top (Pin 📌)** está inactivo, perder el foco oculta la ventana y volver a abrirla (`Cmd+Alt+D`, `Cmd+Cmd` o menú) ejecuta `showWindowAndCaptureText`, emitiendo el evento `onShowWithText` hacia React Native para rellenar y traducir el texto de origen.

Sin embargo, cuando **Always on Top** está activo:
1. La ventana permanece visible al cambiar a otra aplicación.
2. Al hacer clic directamente sobre la ventana fijada para devolverle el foco, macOS dispara `NSWindowDidBecomeKeyNotification`, pero **`AppDelegate.mm` no observaba esa notificación** ni emitía ningún evento hacia JavaScript.
3. Adicionalmente, en `TranslatorModal.tsx`, el callback `checkClipboardOnFocus` estaba capturado en un `useEffect(..., [])` con cierre obsoleto (*stale closure*) sobre `sourceText`.

## 2. Solución Diseñada

1. **Observación nativa de recuperación de foco (`NSWindowDidBecomeKeyNotification`)** en `macos/Astro-macOS/AppDelegate.h` y `AppDelegate.mm`:
   - Observar `NSWindowDidBecomeKeyNotification` sobre `self.window`.
   - Al recuperar el foco (salvo si fue disparado inmediatamente por `showWindowAndCaptureText` para evitar duplicación), leer el `NSPasteboard` junto con su `changeCount` nativo.
   - Si el `changeCount` coincide con `lastAstroClipboardChangeCount` (texto copiado por la propia app mediante `copyToClipboard` o `replaceActiveSelection`), ignorar para no re-traducir la salida propia.
   - Emitir el nuevo evento nativo `onWindowFocus` con `{ text, changeCount }` desde `NativeAstroControl` (incluyendo también `changeCount` en `onShowWithText`).
   - Registrar `lastAstroClipboardChangeCount` en `NativeInlineReplacer.copyToClipboard` y `replaceActiveSelection`.
2. **Puente JS en `src/native/nativeModules.ts`**:
   - Añadir la suscripción `onWindowFocus(callback: (data: { text: string; changeCount: number }) => void)` y ampliar el tipo de `onShowWithText` con `changeCount?: number`.
3. **Sincronización limpia y sin *stale closure* en `src/components/TranslatorModal.tsx`**:
   - Suscribirse a `AstroNative.onWindowFocus` junto a `onShowWithText`.
   - Leer el estado vigente desde `useAstroStore.getState().sourceText` en lugar de un closure obsoleto.
   - Usar `lastHandledChangeCountRef` para aplicar automáticamente cualquier contenido nuevo del portapapeles (sin sobrescribir ediciones manuales cuando el usuario regresa a la ventana sin haber copiado nada nuevo).
   - Respetar `showSettingsRef` para no interrumpir ni traducir por error una API key si el modal de Ajustes está abierto.

## 3. Verificación

1. `npx tsc --noEmit` sin errores en `traductor-native-astro`.
2. Compilar Release y generar DMG oficial `Astro-1.0.2026.12.01.HHMM.dmg` mediante `bash scripts/build-dmg.sh`, actualizando `/Applications/Astro.app`.
3. Prueba real en vivo en macOS:
   - Activar `Always on Top` (Pin 📌) en `Astro.app`.
   - Cambiar el foco a otra aplicación, copiar un texto nuevo al portapapeles (`pbcopy`) y hacer clic sobre la ventana fijada de `Astro.app`.
   - Verificar mediante captura visual y estado en vivo que el cuadro de origen se rellena y traduce automáticamente.
   - Verificar también que si no se copia nada nuevo (o si lo copió el propio Astro), no sobrescribe indebidamente el texto.
