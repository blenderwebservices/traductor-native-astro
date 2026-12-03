import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import { AppSettings, DictionaryEntry, HistoryItem, LanguageCode, Tone } from '../types';
import AstroNative from '../native/nativeModules';
import { useAstroStore } from '../store/useAstroStore';
import { LanguageBar, LanguagePickerOverlay } from './LanguageBar';
import { TonePicker } from './TonePicker';
import { DictionaryCard } from './DictionaryCard';
import { ProofreadingCard } from './ProofreadingCard';
import { HistoryModal } from './HistoryModal';
import { SettingsModal } from './SettingsModal';

interface TranslatorModalProps {
  isDark: boolean;
}

export const TranslatorModal: React.FC<TranslatorModalProps> = ({ isDark }) => {
  const {
    sourceText,
    translatedText,
    sourceLang,
    targetLang,
    detectedLang,
    tone,
    isTranslating,
    dictionaryEntry,
    isProofreading,
    proofreadingExplanation,
    isOfflineFallback,
    settings,
    history,
    isWindowPinned,
    setSourceText,
    setSourceLang,
    setTargetLang,
    setTone,
    setSettings,
    swapLanguages,
    toggleTargetPin,
    toggleWindowPin,
    executeTranslation,
    toggleFavorite,
    clearHistory,
  } = useAstroStore();

  const [copied, setCopied] = useState(false);
  const [sourceCopied, setSourceCopied] = useState(false);
  const [pasted, setPasted] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [pickerMode, setPickerMode] = useState<'source' | 'target' | null>(null);
  const [hasAccessibility, setHasAccessibility] = useState<boolean>(true);
  const [ocrError, setOcrError] = useState<string | null>(null);
  const [speakingTarget, setSpeakingTarget] = useState<'source' | 'target' | null>(null);

  const textInputRef = useRef<any>(null);
  const debounceTimerRef = useRef<any>(null);
  const speakTimerRef = useRef<any>(null);
  const lastCopiedByAstroRef = useRef<string>('');
  const lastHandledChangeCountRef = useRef<number>(-1);
  const showSettingsRef = useRef<boolean>(false);

  useEffect(() => {
    showSettingsRef.current = showSettings;
  }, [showSettings]);

  const isUniversalEngine =
    settings.provider === 'local' ||
    (settings.provider === 'gemini' && !settings.geminiApiKey?.trim()) ||
    (settings.provider === 'openai' && !settings.openaiApiKey?.trim());

  const refreshAccessibility = useCallback(() => {
    AstroNative.checkAccessibility().then((trusted) => {
      setHasAccessibility(trusted);
    }).catch(() => { });
  }, []);

  const applyClipboardText = useCallback(
    (clipboardText: string, changeCount?: number) => {
      if (showSettingsRef.current) {
        return;
      }
      if (typeof clipboardText !== 'string') {
        return;
      }
      const trimmed = clipboardText.trim();
      if (trimmed.length === 0) {
        return;
      }
      if (
        typeof changeCount === 'number' &&
        changeCount >= 0 &&
        changeCount === lastHandledChangeCountRef.current
      ) {
        return;
      }
      if (trimmed === lastCopiedByAstroRef.current.trim()) {
        if (typeof changeCount === 'number' && changeCount >= 0) {
          lastHandledChangeCountRef.current = changeCount;
        }
        return;
      }

      if (typeof changeCount === 'number' && changeCount >= 0) {
        lastHandledChangeCountRef.current = changeCount;
      }

      const currentSource = useAstroStore.getState().sourceText;
      if (trimmed !== currentSource.trim()) {
        setSourceText(clipboardText);
        executeTranslation(clipboardText);
      }
    },
    [executeTranslation, setSourceText]
  );

  const checkClipboardOnFocus = useCallback(
    async (changeCount?: number) => {
      try {
        const clipboardText = await AstroNative.getClipboardText();
        applyClipboardText(clipboardText, changeCount);
      } catch (e) {
        console.warn('Error reading clipboard:', e);
      }
    },
    [applyClipboardText]
  );

  useEffect(() => {
    refreshAccessibility();
    AstroNative.setWindowPinned(!!settings.isWindowPinned);

    // Listen to native onShowWithText (atajos globales, barra de menú, OCR)
    const showSub = AstroNative.onShowWithText((data) => {
      if (typeof data.changeCount === 'number' && data.changeCount >= 0) {
        lastHandledChangeCountRef.current = data.changeCount;
      }
      if (data.text) {
        setSourceText(data.text);
        executeTranslation(data.text);
      } else {
        checkClipboardOnFocus(data.changeCount);
      }
    });

    // Listen to native onWindowFocus (clic en ventana fijada con Always on Top / Cmd+Tab)
    const focusSub = AstroNative.onWindowFocus((data) => {
      refreshAccessibility();
      if (data.text && data.text.trim().length > 0) {
        applyClipboardText(data.text, data.changeCount);
      } else {
        checkClipboardOnFocus(data.changeCount);
      }
    });

    const accessSub = AstroNative.onAccessibilityChanged(({ isTrusted }) => {
      setHasAccessibility(isTrusted);
    });

    return () => {
      if (showSub && typeof showSub.remove === 'function') {
        showSub.remove();
      }
      if (focusSub && typeof focusSub.remove === 'function') {
        focusSub.remove();
      }
      if (accessSub && typeof accessSub.remove === 'function') {
        accessSub.remove();
      }
      if (speakTimerRef.current) clearTimeout(speakTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (hasAccessibility) return;
    const interval = setInterval(() => {
      refreshAccessibility();
    }, 2000);
    return () => clearInterval(interval);
  }, [hasAccessibility, refreshAccessibility]);

  const handleTextChange = (text: string) => {
    setSourceText(text);
    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);

    debounceTimerRef.current = setTimeout(() => {
      executeTranslation(text);
    }, 350);
  };

  const handleAutoReplace = async () => {
    if (!translatedText) return;
    lastCopiedByAstroRef.current = translatedText;
    await AstroNative.replaceActiveSelection(translatedText);
  };

  const handleCopy = async () => {
    if (!translatedText) return;
    lastCopiedByAstroRef.current = translatedText;
    await AstroNative.copyToClipboard(translatedText);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleCopySource = async () => {
    if (!sourceText) return;
    lastCopiedByAstroRef.current = sourceText;
    await AstroNative.copyToClipboard(sourceText);
    setSourceCopied(true);
    setTimeout(() => setSourceCopied(false), 1800);
  };

  const handlePasteClipboard = async () => {
    try {
      const clipboardText = await AstroNative.getClipboardText();
      if (clipboardText && clipboardText.trim().length > 0) {
        setSourceText(clipboardText);
        executeTranslation(clipboardText);
        setPasted(true);
        setTimeout(() => setPasted(false), 1500);
      }
    } catch (e) {
      console.warn('Error pasting:', e);
    }
  };

  const handleOCR = async () => {
    setOcrError(null);
    try {
      const res = await AstroNative.triggerScreenOCR();
      if (res.success && res.text) {
        setSourceText(res.text);
        executeTranslation(res.text);
      } else if (res.error && res.error !== 'Captura cancelada') {
        setOcrError(res.error);
        setTimeout(() => setOcrError(null), 4500);
      }
    } catch (err: any) {
      setOcrError(err?.message || 'Error al ejecutar OCR nativo');
      setTimeout(() => setOcrError(null), 4500);
    }
  };

  const handleStopSpeaking = useCallback(() => {
    if (speakTimerRef.current) {
      clearTimeout(speakTimerRef.current);
      speakTimerRef.current = null;
    }
    AstroNative.stopSpeaking();
    setSpeakingTarget(null);
  }, []);

  const handleSpeak = (text: string, lang: string, voice: string | undefined, which: 'source' | 'target') => {
    if (!text) return;
    if (speakingTarget === which) {
      handleStopSpeaking();
      return;
    }
    handleStopSpeaking();
    setSpeakingTarget(which);

    const chosenVoice = voice && voice !== 'auto' ? voice : undefined;
    AstroNative.speakText(text, lang, chosenVoice);
    const estimatedMs = Math.min(30000, Math.max(1800, text.length * 75));
    speakTimerRef.current = setTimeout(() => setSpeakingTarget(null), estimatedMs);
  };

  const handleDismissOnboarding = () => {
    const updated = { ...settings, hasCompletedOnboarding: true };
    setSettings(updated);
  };

  const hasModalOverlay = pickerMode !== null || showSettings || showHistory;

  return (
    <View style={[styles.windowContainer, isDark ? styles.windowDark : styles.windowLight]}>
      {/* Top Language Bar */}
      <LanguageBar
        sourceLang={sourceLang}
        targetLang={targetLang}
        detectedLang={detectedLang}
        isTargetPinned={!!settings.isTargetPinned}
        isWindowPinned={isWindowPinned}
        isDark={isDark}
        isTranslating={isTranslating}
        providerLabel={
          settings.provider === 'gemini'
            ? (settings.geminiModel || 'gemini-2.0-flash')
            : settings.provider === 'openai'
              ? (settings.openaiModel || 'gpt-4o-mini')
              : 'Motor Neuronal'
        }
        onOpenPicker={(mode) => {
          textInputRef.current?.blur?.();
          setPickerMode(mode);
        }}
        onSwapLanguages={swapLanguages}
        onToggleTargetPin={toggleTargetPin}
        onToggleWindowPin={toggleWindowPin}
        onOpenSettings={() => {
          textInputRef.current?.blur?.();
          setShowSettings(true);
        }}
        onOpenHistory={() => {
          textInputRef.current?.blur?.();
          setShowHistory(true);
        }}
        onMinimizeWindow={() => AstroNative.minimizeWindow()}
        onCloseWindow={() => AstroNative.hideWindow()}
      />

      {/* Body (disabled for pointer/drag events while an overlay is open) */}
      <View
        style={styles.bodyWrapper}
        pointerEvents={hasModalOverlay ? 'none' : 'auto'}
        {...({ mouseDownCanMoveWindow: false } as any)}
      >
        {/* Tone Picker Bar */}
      <TonePicker
        selectedTone={tone}
        onSelectTone={(t) => {
          setTone(t);
          if (sourceText.trim()) executeTranslation(sourceText, sourceLang, targetLang, t);
        }}
        isDark={isDark}
        isUniversalEngine={isUniversalEngine}
        onOpenSettings={() => setShowSettings(true)}
      />

      {/* Content Area */}
      <ScrollView
        style={styles.scrollArea}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        {/* First-Run Onboarding Card */}
        {!settings.hasCompletedOnboarding && (
          <View style={[styles.croBanner, isDark ? styles.onboardingDark : styles.onboardingLight]}>
            <View style={styles.croBannerContent}>
              <Text style={[styles.croBannerTitle, isDark ? styles.textDark : styles.textLight]}>
                👋 Bienvenido a Astro Traductor
              </Text>
              <Text style={[styles.croBannerDesc, isDark ? styles.textMutedDark : styles.textMutedLight]}>
                Usa <Text style={styles.kbd}>Cmd+Cmd</Text> para invocar desde cualquier app, <Text style={styles.kbd}>Cmd+Enter</Text> para reemplazar texto y <Text style={styles.kbd}>Cmd+Alt+O</Text> para OCR.
              </Text>
            </View>
            <TouchableOpacity onPress={handleDismissOnboarding} style={styles.croPrimaryBtn}>
              <Text style={styles.croPrimaryBtnText}>Entendido</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Inline Accessibility Warning Banner */}
        {!hasAccessibility && (
          <View style={[styles.croBanner, styles.accessBanner]}>
            <View style={styles.croBannerContent}>
              <Text style={[styles.croBannerTitle, styles.accessBannerTitle]}>
                ⚠️ Faltan permisos de Accesibilidad
              </Text>
              <Text style={[styles.croBannerDesc, isDark ? styles.textMutedDark : styles.textMutedLight]}>
                Necesarios para Cmd+Cmd, lectura automática y reemplazo en línea.
              </Text>
            </View>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              <TouchableOpacity
                onPress={() => AstroNative.openAccessibilityPreferences()}
                style={styles.accessActionBtn}
              >
                <Text style={styles.croPrimaryBtnText}>Activar</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={refreshAccessibility}
                style={[styles.miniButton, isDark ? styles.miniButtonDark : styles.miniButtonLight]}
              >
                <Text style={[styles.miniButtonIcon, isDark ? styles.textDark : styles.textLight]}>↻</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* OCR Error Feedback */}
        {ocrError && (
          <View style={[styles.croBanner, styles.errorBanner]}>
            <Text style={styles.errorBannerText}>📷 OCR: {ocrError}</Text>
            <TouchableOpacity onPress={() => setOcrError(null)}>
              <Text style={styles.errorBannerText}>✕</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Source Text Input Box */}
        <View style={[styles.inputBox, isDark ? styles.boxDark : styles.boxLight]}>
          <TextInput
            ref={textInputRef}
            style={[styles.textInput, isDark ? styles.textDark : styles.textLight]}
            value={sourceText}
            onChangeText={handleTextChange}
            placeholder="Escribe o pega texto para traducir (o captura con OCR)..."
            placeholderTextColor={isDark ? '#64748b' : '#94a3b8'}
            multiline
            autoFocus
          />

          {/* Action Row for Source Box */}
          <View style={styles.boxActionRow}>
            <View style={styles.leftActions}>
              <TouchableOpacity
                onPress={handleOCR}
                style={[styles.miniButton, isDark ? styles.miniButtonDark : styles.miniButtonLight]}
                accessibilityLabel="Captura OCR de pantalla"
              >
                <Text style={[styles.miniButtonIcon, isDark ? styles.textDark : styles.textLight]}>📷 OCR</Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={handlePasteClipboard}
                style={[
                  styles.miniButton,
                  pasted && styles.copiedButton,
                  isDark ? styles.miniButtonDark : styles.miniButtonLight,
                ]}
                accessibilityLabel="Pegar texto del portapapeles"
              >
                <Text
                  style={[
                    styles.miniButtonIcon,
                    pasted ? styles.copiedText : isDark ? styles.textDark : styles.textLight,
                  ]}
                >
                  {pasted ? '✓ ¡Pegado!' : '📋 Pegar'}
                </Text>
              </TouchableOpacity>

              {sourceText.trim().length > 0 && (
                <TouchableOpacity
                  onPress={handleCopySource}
                  style={[
                    styles.miniButton,
                    sourceCopied && styles.copiedButton,
                    isDark ? styles.miniButtonDark : styles.miniButtonLight,
                  ]}
                  accessibilityLabel="Copiar texto original"
                >
                  <Text
                    style={[
                      styles.miniButtonIcon,
                      sourceCopied ? styles.copiedText : isDark ? styles.textDark : styles.textLight,
                    ]}
                  >
                    {sourceCopied ? '✓ Copiado' : '📄 Copiar'}
                  </Text>
                </TouchableOpacity>
              )}

              {sourceText.trim().length > 0 && (
                <TouchableOpacity
                  onPress={() => handleSpeak(sourceText, detectedLang || sourceLang, settings.sourceVoice, 'source')}
                  style={[styles.miniButton, isDark ? styles.miniButtonDark : styles.miniButtonLight]}
                  accessibilityLabel={speakingTarget === 'source' ? 'Detener pronunciación' : 'Pronunciar texto original'}
                >
                  <Text style={[styles.miniButtonIcon, isDark ? styles.textDark : styles.textLight]}>
                    {speakingTarget === 'source' ? '⏹ Detener' : '🔊'}
                  </Text>
                </TouchableOpacity>
              )}
            </View>

            <View style={styles.rightActions}>
              {sourceText.length > 0 && (
                <TouchableOpacity
                  onPress={() => {
                    setSourceText('');
                  }}
                  style={styles.clearIcon}
                >
                  <Text style={[styles.clearText, isDark ? styles.textMutedDark : styles.textMutedLight]}>
                    ✕ Borrar
                  </Text>
                </TouchableOpacity>
              )}
              <Text style={[styles.charCount, isDark ? styles.textMutedDark : styles.textMutedLight]}>
                {sourceText.length} car.
              </Text>
            </View>
          </View>
        </View>

        {/* Translation Output Box */}
        <View style={[styles.outputBox, isDark ? styles.boxDark : styles.boxLight]}>
          <View style={styles.outputHeader}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Text style={[styles.outputLabel, isDark ? styles.textMutedDark : styles.textMutedLight]}>
                Traducción {targetLang.toUpperCase()}
              </Text>
              {translatedText.trim().length > 0 && (
                <TouchableOpacity
                  onPress={handleCopy}
                  style={[
                    styles.miniButton,
                    copied && styles.copiedButton,
                    isDark ? styles.miniButtonDark : styles.miniButtonLight,
                  ]}
                  accessibilityLabel="Copiar traducción"
                >
                  <Text
                    style={[
                      styles.miniButtonIcon,
                      copied ? styles.copiedText : isDark ? styles.textDark : styles.textLight,
                    ]}
                  >
                    {copied ? '✓ Copiado' : '📋 Copiar'}
                  </Text>
                </TouchableOpacity>
              )}
            </View>
            {isTranslating && (
              <View style={styles.streamingIndicator}>
                <ActivityIndicator size="small" color="#3b82f6" />
                <Text style={styles.streamingText}>Streaming IA...</Text>
              </View>
            )}
          </View>

          <Text
            style={[
              styles.outputContent,
              isDark ? styles.textDark : styles.textLight,
              !translatedText && styles.outputPlaceholder,
            ]}
            selectable
          >
            {translatedText || (isTranslating ? 'Traduciendo...' : 'La traducción aparecerá aquí')}
          </Text>

          {/* Extended Dictionary Mode Card */}
          {dictionaryEntry && <DictionaryCard entry={dictionaryEntry} isDark={isDark} />}

          {/* Proofreading Mode Card */}
          {isProofreading && (
            <ProofreadingCard explanation={proofreadingExplanation} isDark={isDark} />
          )}

          {/* Action Row for Output Box */}
          {translatedText.trim().length > 0 && (
            <View style={styles.outputActionRow}>
              <View style={styles.leftActions}>
                <TouchableOpacity
                  onPress={() => handleSpeak(translatedText, targetLang, settings.targetVoice, 'target')}
                  style={[styles.miniButton, isDark ? styles.miniButtonDark : styles.miniButtonLight]}
                  accessibilityLabel={speakingTarget === 'target' ? 'Detener pronunciación' : 'Pronunciar traducción'}
                >
                  <Text style={styles.miniButtonIcon}>
                    {speakingTarget === 'target' ? '⏹ Detener' : '🔊 Escuchar'}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={handleCopy}
                  style={[
                    styles.miniButton,
                    copied && styles.copiedButton,
                    isDark ? styles.miniButtonDark : styles.miniButtonLight,
                  ]}
                  accessibilityLabel="Copiar traducción"
                >
                  <Text style={[styles.miniButtonIcon, copied && styles.copiedText]}>
                    {copied ? '✓ Copiado' : '📋 Copiar'}
                  </Text>
                </TouchableOpacity>
              </View>

              {/* Auto-replace Button (Cmd + Enter) */}
              <TouchableOpacity
                onPress={handleAutoReplace}
                style={styles.replaceButton}
                activeOpacity={0.8}
                accessibilityLabel="Reemplazar texto en la app de fondo"
              >
                <Text style={styles.replaceButtonIcon}>↵</Text>
                <Text style={styles.replaceButtonText}>Reemplazar (Cmd+Enter)</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      </ScrollView>

      {/* Footer with keyboard shortcuts hints */}
      <View style={[styles.footer, isDark ? styles.borderDark : styles.borderLight]}>
        <View style={styles.shortcutHints}>
          <Text style={[styles.hintItem, isDark ? styles.textMutedDark : styles.textMutedLight]}>
            <Text style={styles.kbd}>Esc</Text> Ocultar
          </Text>
          <Text style={[styles.hintItem, isDark ? styles.textMutedDark : styles.textMutedLight]}>
            <Text style={styles.kbd}>Cmd+Enter</Text> Reemplazar
          </Text>
          <Text style={[styles.hintItem, isDark ? styles.textMutedDark : styles.textMutedLight]}>
            <Text style={styles.kbd}>Cmd+Cmd</Text> Invocar
          </Text>
          <Text style={[styles.hintItem, isDark ? styles.textMutedDark : styles.textMutedLight]}>
            <Text style={styles.kbd}>Cmd+Alt+O</Text> OCR
          </Text>
        </View>
        <TouchableOpacity
          activeOpacity={0.7}
          onPress={() => setShowSettings(true)}
          style={styles.engineBadgeContainer}
          accessibilityLabel="Ajustes de IA"
        >
          <View style={[styles.engineDot, isTranslating ? styles.engineDotBusy : isOfflineFallback ? styles.engineDotOffline : styles.engineDotReady]} />
          <Text style={[styles.engineBadge, isDark ? styles.textMutedDark : styles.textMutedLight]}>
            {isTranslating
              ? '⚡ IA Procesando...'
              : isOfflineFallback && isUniversalEngine
                ? '🟠 Modo Offline • Local'
                : `🟢 IA Activa • ${settings.provider === 'gemini' ? (settings.geminiModel || 'gemini-2.0-flash') : settings.provider === 'openai' ? (settings.openaiModel || 'gpt-4o-mini') : 'Universal'}`}
          </Text>
        </TouchableOpacity>
      </View>
      </View>

      {/* Language Picker Overlay */}
      <LanguagePickerOverlay
        mode={pickerMode}
        sourceLang={sourceLang}
        targetLang={targetLang}
        isDark={isDark}
        onSelectSource={(lang) => {
          setSourceLang(lang);
          if (sourceText) executeTranslation(sourceText, lang, targetLang, tone);
        }}
        onSelectTarget={(lang) => {
          setTargetLang(lang);
          if (sourceText) executeTranslation(sourceText, sourceLang, lang, tone, true);
        }}
        onClose={() => setPickerMode(null)}
      />

      {/* Settings Modal */}
      <SettingsModal
        visible={showSettings}
        settings={settings}
        isDark={isDark}
        onClose={() => {
          setShowSettings(false);
          refreshAccessibility();
        }}
        onSaveSettings={(newSettings) => {
          setSettings(newSettings);
          AstroNative.setWindowPinned(!!newSettings.isWindowPinned);
        }}
      />

      {/* History Modal */}
      <HistoryModal
        visible={showHistory}
        history={history}
        isDark={isDark}
        onClose={() => setShowHistory(false)}
        onSelectHistoryItem={(item) => {
          setSourceText(item.originalText);
          executeTranslation(item.originalText, item.sourceLang as LanguageCode, item.targetLang as LanguageCode, item.tone);
        }}
        onToggleFavorite={(id) => {
          toggleFavorite(id);
        }}
        onClearHistory={() => {
          clearHistory();
        }}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  windowContainer: {
    flex: 1,
    width: 680,
    height: 480,
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
  },
  windowDark: {
    backgroundColor: 'rgba(15, 23, 42, 0.94)',
    borderColor: 'rgba(255, 255, 255, 0.12)',
  },
  windowLight: {
    backgroundColor: 'rgba(255, 255, 255, 0.94)',
    borderColor: 'rgba(0, 0, 0, 0.12)',
  },
  bodyWrapper: {
    flex: 1,
  },
  scrollArea: {
    flex: 1,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  scrollContent: {
    paddingBottom: 6,
  },
  inputBox: {
    borderRadius: 10,
    padding: 10,
    marginBottom: 8,
    borderWidth: 1,
  },
  outputBox: {
    borderRadius: 10,
    padding: 10,
    marginBottom: 8,
    borderWidth: 1,
  },
  boxDark: {
    backgroundColor: 'rgba(30, 41, 59, 0.5)',
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  boxLight: {
    backgroundColor: 'rgba(248, 250, 252, 0.8)',
    borderColor: 'rgba(0, 0, 0, 0.06)',
  },
  textInput: {
    minHeight: 56,
    maxHeight: 120,
    fontSize: 14,
    lineHeight: 20,
    padding: 0,
    textAlignVertical: 'top',
  },
  boxActionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 6,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: 'rgba(150, 150, 150, 0.1)',
  },
  leftActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  rightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  miniButton: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  miniButtonDark: {
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  miniButtonLight: {
    backgroundColor: 'rgba(0, 0, 0, 0.05)',
  },
  miniButtonIcon: {
    fontSize: 11,
    fontWeight: '500',
  },
  copiedButton: {
    backgroundColor: 'rgba(16, 185, 129, 0.2)',
  },
  copiedText: {
    color: '#10b981',
    fontWeight: '700',
  },
  clearIcon: {
    padding: 2,
  },
  clearText: {
    fontSize: 11,
  },
  charCount: {
    fontSize: 10,
  },
  outputHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  outputLabel: {
    fontSize: 11,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  streamingIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  streamingText: {
    fontSize: 11,
    color: '#3b82f6',
    fontWeight: '500',
  },
  outputContent: {
    fontSize: 14,
    lineHeight: 20,
    minHeight: 48,
  },
  outputPlaceholder: {
    opacity: 0.4,
    fontStyle: 'italic',
  },
  outputActionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: 'rgba(150, 150, 150, 0.1)',
  },
  replaceButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#3b82f6',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 6,
    gap: 4,
  },
  replaceButtonIcon: {
    fontSize: 12,
    color: '#ffffff',
    fontWeight: 'bold',
  },
  replaceButtonText: {
    fontSize: 11,
    color: '#ffffff',
    fontWeight: '700',
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderTopWidth: 1,
  },
  shortcutHints: {
    flexDirection: 'row',
    gap: 12,
  },
  hintItem: {
    fontSize: 10,
  },
  kbd: {
    fontSize: 9,
    fontFamily: 'Menlo',
    backgroundColor: 'rgba(150, 150, 150, 0.2)',
    paddingHorizontal: 4,
    paddingVertical: 1,
    borderRadius: 3,
  },
  engineBadgeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  engineDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  engineDotReady: {
    backgroundColor: '#10b981',
  },
  engineDotBusy: {
    backgroundColor: '#f59e0b',
  },
  engineDotOffline: {
    backgroundColor: '#f97316',
  },
  croBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 10,
    marginBottom: 8,
    gap: 8,
    borderWidth: 1,
  },
  croBannerContent: {
    flex: 1,
    gap: 2,
  },
  croBannerTitle: {
    fontSize: 11,
    fontWeight: '700',
  },
  croBannerDesc: {
    fontSize: 10,
    lineHeight: 14,
  },
  onboardingDark: {
    backgroundColor: 'rgba(59, 130, 246, 0.12)',
    borderColor: 'rgba(59, 130, 246, 0.3)',
  },
  onboardingLight: {
    backgroundColor: 'rgba(59, 130, 246, 0.08)',
    borderColor: 'rgba(59, 130, 246, 0.25)',
  },
  croPrimaryBtn: {
    backgroundColor: '#3b82f6',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
  },
  croPrimaryBtnText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#ffffff',
  },
  accessBanner: {
    backgroundColor: 'rgba(245, 158, 11, 0.12)',
    borderColor: 'rgba(245, 158, 11, 0.35)',
  },
  accessBannerTitle: {
    color: '#f59e0b',
  },
  accessActionBtn: {
    backgroundColor: '#f59e0b',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
  },
  errorBanner: {
    backgroundColor: 'rgba(239, 68, 68, 0.12)',
    borderColor: 'rgba(239, 68, 68, 0.35)',
  },
  errorBannerText: {
    fontSize: 11,
    color: '#ef4444',
    fontWeight: '600',
  },
  engineBadge: {
    fontSize: 10,
    fontWeight: '600',
  },
  borderDark: {
    borderTopColor: 'rgba(255, 255, 255, 0.08)',
  },
  borderLight: {
    borderTopColor: 'rgba(0, 0, 0, 0.08)',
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
