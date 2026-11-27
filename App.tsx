import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, useColorScheme } from 'react-native';
import { AstroNative, VoiceOption } from './src/native/nativeModules';

export const App: React.FC = () => {
  const isDark = useColorScheme() === 'dark';
  const [capturedText, setCapturedText] = useState<string>('');
  const [isPinned, setIsPinned] = useState<boolean>(false);
  const [hasAccessibility, setHasAccessibility] = useState<boolean>(true);
  const [voices, setVoices] = useState<VoiceOption[]>([]);
  const [ocrStatus, setOcrStatus] = useState<string>('');

  useEffect(() => {
    // 1. Verificar estado inicial
    AstroNative.checkAccessibility().then(setHasAccessibility);
    AstroNative.isWindowPinned().then(setIsPinned);
    AstroNative.getSystemVoices().then(setVoices);

    // 2. Suscribirse al evento de invocación nativa con texto
    const sub = AstroNative.onShowWithText((data) => {
      setCapturedText(data.text);
    });

    return () => {
      sub?.remove();
    };
  }, []);

  const handleTogglePin = () => {
    const next = !isPinned;
    setIsPinned(next);
    AstroNative.setWindowPinned(next);
  };

  const handleTriggerOCR = async () => {
    setOcrStatus('Capturando pantalla...');
    const result = await AstroNative.triggerScreenOCR();
    if (result.success && result.text) {
      setCapturedText(result.text);
      setOcrStatus(`OCR Exitoso: ${result.text.length} caracteres`);
    } else {
      setOcrStatus(result.error || 'Captura cancelada');
    }
  };

  const handleTestTTS = () => {
    const textToSpeak = capturedText.trim() || 'Astro Traductor Universal Nativo para macOS en ejecución.';
    AstroNative.speakText(textToSpeak, 'es');
  };

  return (
    <View style={[styles.container, isDark ? styles.bgDark : styles.bgLight]}>
      {/* Cabecera */}
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <Text style={[styles.title, isDark ? styles.textDark : styles.textLight]}>
            🌌 Astro Nativo (macOS AppKit)
          </Text>
          <TouchableOpacity onPress={handleTogglePin} style={[styles.badge, isPinned && styles.badgeActive]}>
            <Text style={styles.badgeText}>{isPinned ? '📌 Fijada' : '📍 Efímera'}</Text>
          </TouchableOpacity>
        </View>
        <Text style={[styles.subtitle, isDark ? styles.textMutedDark : styles.textMutedLight]}>
          Módulos Nativos Fase 2 • Compatible con iMac 2012 Intel (x86_64) y Apple Silicon
        </Text>
      </View>

      {/* Contenido / Texto Capturado */}
      <View style={[styles.card, isDark ? styles.cardDark : styles.cardLight]}>
        <Text style={[styles.cardLabel, isDark ? styles.textMutedDark : styles.textMutedLight]}>
          TEXTO CAPTURADO CONTEXTUAL (Cmd+C / Atajos):
        </Text>
        <Text style={[styles.cardText, isDark ? styles.textDark : styles.textLight]} numberOfLines={6}>
          {capturedText || 'Presiona Cmd+Alt+D o da doble tap a Cmd en cualquier app para capturar texto...'}
        </Text>
        {ocrStatus ? <Text style={styles.ocrInfo}>{ocrStatus}</Text> : null}
      </View>

      {/* Barra de Acciones de Prueba de Módulos */}
      <View style={styles.actionsRow}>
        <TouchableOpacity onPress={handleTriggerOCR} style={styles.btnPrimary}>
          <Text style={styles.btnPrimaryText}>📷 OCR Nativo (Apple Vision)</Text>
        </TouchableOpacity>

        <TouchableOpacity onPress={handleTestTTS} style={styles.btnSecondary}>
          <Text style={[styles.btnSecondaryText, isDark ? styles.textDark : styles.textLight]}>
            🔊 Probar Voz (NSSpeech)
          </Text>
        </TouchableOpacity>

        <TouchableOpacity onPress={() => AstroNative.hideWindow()} style={styles.btnSecondary}>
          <Text style={[styles.btnSecondaryText, isDark ? styles.textDark : styles.textLight]}>
            ✕ Ocultar
          </Text>
        </TouchableOpacity>
      </View>

      {/* Pie de página con Atajos del Sistema */}
      <View style={[styles.footer, isDark ? styles.borderDark : styles.borderLight]}>
        <Text style={[styles.footerText, isDark ? styles.textMutedDark : styles.textMutedLight]}>
          Atajos: <Text style={styles.kbd}>Cmd+Alt+D</Text> Invocar • <Text style={styles.kbd}>Cmd+Cmd</Text> Doble Tap • <Text style={styles.kbd}>Cmd+Alt+O</Text> OCR • <Text style={styles.kbd}>Esc</Text> Ocultar
        </Text>
        <Text style={[styles.footerText, isDark ? styles.textMutedDark : styles.textMutedLight]}>
          Voces disponibles: {voices.length} • Accesibilidad: {hasAccessibility ? '🟢 Activa' : '🟡 Requerida'}
        </Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    width: 680,
    height: 480,
    borderRadius: 16,
    padding: 16,
    justifyContent: 'space-between',
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
  },
  bgDark: {
    backgroundColor: 'rgba(15, 23, 42, 0.96)',
  },
  bgLight: {
    backgroundColor: 'rgba(255, 255, 255, 0.96)',
  },
  header: {
    gap: 4,
  },
  titleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
  },
  subtitle: {
    fontSize: 12,
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    backgroundColor: 'rgba(150, 150, 150, 0.2)',
  },
  badgeActive: {
    backgroundColor: 'rgba(59, 130, 246, 0.3)',
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '600',
  },
  card: {
    flex: 1,
    marginVertical: 12,
    borderRadius: 10,
    padding: 12,
    borderWidth: 1,
    justifyContent: 'flex-start',
  },
  cardDark: {
    backgroundColor: 'rgba(30, 41, 59, 0.6)',
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  cardLight: {
    backgroundColor: 'rgba(241, 245, 249, 0.8)',
    borderColor: 'rgba(0, 0, 0, 0.06)',
  },
  cardLabel: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.5,
    marginBottom: 6,
  },
  cardText: {
    fontSize: 14,
    lineHeight: 20,
  },
  ocrInfo: {
    marginTop: 8,
    fontSize: 11,
    color: '#3b82f6',
    fontWeight: '600',
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  btnPrimary: {
    backgroundColor: '#3b82f6',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
  },
  btnPrimaryText: {
    color: '#ffffff',
    fontWeight: '700',
    fontSize: 12,
  },
  btnSecondary: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: 'rgba(150, 150, 150, 0.15)',
  },
  btnSecondaryText: {
    fontSize: 12,
    fontWeight: '600',
  },
  footer: {
    paddingTop: 10,
    borderTopWidth: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  borderDark: {
    borderTopColor: 'rgba(255, 255, 255, 0.08)',
  },
  borderLight: {
    borderTopColor: 'rgba(0, 0, 0, 0.08)',
  },
  footerText: {
    fontSize: 10,
  },
  kbd: {
    fontWeight: '700',
  },
  textDark: {
    color: '#f8fafc',
  },
  textLight: {
    color: '#0f172a',
  },
  textMutedDark: {
    color: '#94a3b8',
  },
  textMutedLight: {
    color: '#64748b',
  },
});

export default App;
