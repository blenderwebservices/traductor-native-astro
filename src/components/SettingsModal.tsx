import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, Pressable, TextInput, StyleSheet, ScrollView, ActivityIndicator, Linking } from 'react-native';
import { AIProvider, AppSettings, LanguageCode, VoiceOption } from '../types';
import { LANGUAGES, aiService } from '../services/aiService';
import AstroNative from '../native/nativeModules';

interface SettingsModalProps {
  visible: boolean;
  settings: AppSettings;
  isDark: boolean;
  onClose: () => void;
  onSaveSettings: (settings: AppSettings) => void;
}

const fallbackVoices: VoiceOption[] = [
  { name: 'Paulina', lang: 'es_MX', example: '¡Hola! Me llamo Paulina.' },
  { name: 'Mónica', lang: 'es_ES', example: '¡Hola! Me llamo Mónica.' },
  { name: 'Eddy (Español (México))', lang: 'es_MX', example: '¡Hola! Me llamo Eddy.' },
  { name: 'Samantha', lang: 'en_US', example: 'Hello! My name is Samantha.' },
  { name: 'Daniel', lang: 'en_GB', example: 'Hello! My name is Daniel.' },
  { name: 'Thomas', lang: 'fr_FR', example: 'Bonjour, je m’appelle Thomas.' },
  { name: 'Anna', lang: 'de_DE', example: 'Hallo, ich heiße Anna.' },
  { name: 'Alice', lang: 'it_IT', example: 'Ciao, mi chiamo Alice.' },
  { name: 'Luciana', lang: 'pt_BR', example: 'Olá, meu nome é Luciana.' },
];

export const SettingsModal: React.FC<SettingsModalProps> = ({
  visible,
  settings,
  isDark,
  onClose,
  onSaveSettings,
}) => {
  const [current, setCurrent] = useState<AppSettings>(settings);
  const [hasAccessibility, setHasAccessibility] = useState<boolean>(true);
  const [testStatus, setTestStatus] = useState<{ loading: boolean; success?: boolean; message?: string } | null>(null);
  const [voices, setVoices] = useState<VoiceOption[]>(fallbackVoices);
  const [voicePickerTarget, setVoicePickerTarget] = useState<'source' | 'target' | null>(null);
  const [voiceSearch, setVoiceSearch] = useState('');

  useEffect(() => {
    setCurrent(settings);
    setTestStatus(null);
    AstroNative.checkAccessibility().then((trusted) => {
      setHasAccessibility(trusted);
    }).catch(() => {});
    AstroNative.getSystemVoices().then((sysVoices) => {
      if (sysVoices && sysVoices.length > 0) {
        setVoices(sysVoices);
      }
    }).catch(() => {});
    const accessSub = AstroNative.onAccessibilityChanged(({ isTrusted }) => {
      setHasAccessibility(isTrusted);
    });
    return () => {
      if (accessSub && typeof accessSub.remove === 'function') {
        accessSub.remove();
      }
    };
  }, [settings, visible]);

  const handleTestConnection = async () => {
    setTestStatus({ loading: true });
    const result = await aiService.testConnection(current);
    setTestStatus({ loading: false, success: result.success, message: result.message });
  };

  const handleTestVoice = (voiceName?: string, isTarget = false) => {
    const chosen = voiceName && voiceName !== 'auto' ? voiceName : undefined;
    const lang = isTarget ? current.defaultTargetLang : 'es';
    const sample = isTarget ? 'Texto de prueba de traducción en Astro' : 'Texto de prueba de origen en Astro';
    AstroNative.speakText(sample, lang, chosen);
  };

  const handleSave = () => {
    onSaveSettings(current);
    onClose();
  };

  const providers: { id: AIProvider; label: string; desc: string }[] = [
    { id: 'local', label: 'Motor Neuronal Universal', desc: 'Rápido, universal y sin necesidad de API Key' },
    { id: 'gemini', label: 'Google Gemini API', desc: 'Traducción de alta fidelidad con streaming y selección de modelo' },
    { id: 'openai', label: 'OpenAI API', desc: 'Modelos GPT-4o, GPT-4o-mini y compatibles' },
  ];

  const geminiModelPresets = [
    'gemini-2.0-flash',
    'gemini-1.5-flash',
    'gemini-1.5-pro',
  ];

  const openaiModelPresets = [
    'gpt-4o-mini',
    'gpt-4o',
    'o3-mini',
  ];

  const filteredVoices = voices.filter((v) => {
    const q = voiceSearch.toLowerCase().trim();
    if (!q) return true;
    return v.name.toLowerCase().includes(q) || v.lang.toLowerCase().includes(q);
  });

  if (!visible) return null;

  return (
    <View style={styles.overlay} {...({ mouseDownCanMoveWindow: false } as any)}>
      <Pressable {...({ mouseDownCanMoveWindow: false } as any)} style={StyleSheet.absoluteFill} onPress={onClose} />
      <View
        {...({ mouseDownCanMoveWindow: false } as any)}
        style={[styles.modalBox, isDark ? styles.modalDark : styles.modalLight]}
        onStartShouldSetResponder={() => true}
      >
          {/* Header */}
          <View style={[styles.header, isDark ? styles.borderDark : styles.borderLight]}>
            <View style={styles.titleRow}>
              <Text style={styles.headerIcon}>⚙️</Text>
              <Text style={[styles.headerTitle, isDark ? styles.textDark : styles.textLight]}>
                Configuración de Astro
              </Text>
              <View style={[styles.versionBadge, isDark ? styles.versionBadgeDark : styles.versionBadgeLight]}>
                <Text style={styles.versionBadgeText}>v1.0.0 (Native macOS)</Text>
              </View>
            </View>
            <TouchableOpacity onPress={onClose}>
              <Text style={styles.closeIcon}>✕</Text>
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.content} keyboardShouldPersistTaps="handled">
            {/* Accessibility Check Notice */}
            <View style={[styles.section, styles.accessCard]}>
              <View style={styles.accessHeader}>
                <Text style={styles.accessIcon}>{hasAccessibility ? '✅' : '⚠️'}</Text>
                <View style={{ flex: 1 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                    <Text style={[styles.accessTitle, isDark ? styles.textDark : styles.textLight]}>
                      Permisos de Accesibilidad macOS
                    </Text>
                    <Text style={{ fontSize: 9, fontFamily: 'Menlo', color: isDark ? '#94a3b8' : '#64748b' }}>
                      ID: com.astro.traductor
                    </Text>
                  </View>
                  <Text style={[styles.accessDesc, isDark ? styles.textMutedDark : styles.textMutedLight]}>
                    {hasAccessibility
                      ? 'Permisos activos y vinculados a com.astro.traductor: Cmd+Cmd, lectura de selección y Auto-Replace funcionan al 100%.'
                      : 'Requerido para la doble pulsación Cmd+Cmd. Asegúrate de activar "Astro" en Ajustes del Sistema > Privacidad y Seguridad > Accesibilidad.'}
                  </Text>
                </View>
              </View>
              {!hasAccessibility && (
                <TouchableOpacity
                  onPress={() => AstroNative.openAccessibilityPreferences()}
                  style={styles.permissionBtn}
                >
                  <Text style={styles.permissionBtnText}>Habilitar en Ajustes del Sistema</Text>
                </TouchableOpacity>
              )}
            </View>

            {/* Provider Section */}
            <View style={styles.section}>
              <Text style={[styles.sectionLabel, isDark ? styles.textMutedDark : styles.textMutedLight]}>
                Proveedor de IA
              </Text>
              <View style={styles.providerGrid}>
                {providers.map((p) => {
                  const isSelected = current.provider === p.id;
                  return (
                    <TouchableOpacity
                      key={p.id}
                      activeOpacity={0.7}
                      onPress={() => setCurrent({ ...current, provider: p.id })}
                      style={[
                        styles.providerOption,
                        isSelected
                          ? styles.providerSelected
                          : isDark
                          ? styles.providerDark
                          : styles.providerLight,
                      ]}
                    >
                      <View style={styles.providerHeader}>
                        <Text
                          style={[
                            styles.providerName,
                            isSelected
                              ? styles.providerNameActive
                              : isDark
                              ? styles.textDark
                              : styles.textLight,
                          ]}
                        >
                          {p.label}
                        </Text>
                        {isSelected && <Text style={styles.providerCheck}>✓</Text>}
                      </View>
                      <Text style={[styles.providerDesc, isDark ? styles.textMutedDark : styles.textMutedLight]}>
                        {p.desc}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            {/* Gemini Configuration */}
            {current.provider === 'gemini' && (
              <View style={styles.section}>
                <Text style={[styles.sectionLabel, isDark ? styles.textMutedDark : styles.textMutedLight]}>
                  Modelo de Gemini
                </Text>
                <View style={styles.modelPillsRow}>
                  {geminiModelPresets.map((m) => {
                    const isSelected = current.geminiModel === m;
                    return (
                      <TouchableOpacity
                        key={m}
                        onPress={() => setCurrent({ ...current, geminiModel: m })}
                        style={[
                          styles.modelPill,
                          isSelected ? styles.modelPillSelected : isDark ? styles.modelPillDark : styles.modelPillLight,
                        ]}
                      >
                        <Text
                          style={[
                            styles.modelPillText,
                            isSelected ? styles.modelPillTextSelected : isDark ? styles.textDark : styles.textLight,
                          ]}
                        >
                          {m}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
                <TextInput
                  value={current.geminiModel || 'gemini-2.0-flash'}
                  onChangeText={(val) => setCurrent({ ...current, geminiModel: val })}
                  placeholder="ej. gemini-2.0-flash, gemini-1.5-flash..."
                  placeholderTextColor={isDark ? '#64748b' : '#94a3b8'}
                  style={[styles.input, { marginBottom: 10 }, isDark ? styles.inputDark : styles.inputLight]}
                />

                <Text style={[styles.sectionLabel, isDark ? styles.textMutedDark : styles.textMutedLight]}>
                  Google Gemini API Key
                </Text>
                <TextInput
                  value={current.geminiApiKey}
                  onChangeText={(val) => setCurrent({ ...current, geminiApiKey: val })}
                  placeholder="AIzaSy..."
                  placeholderTextColor={isDark ? '#64748b' : '#94a3b8'}
                  secureTextEntry
                  style={[styles.input, isDark ? styles.inputDark : styles.inputLight]}
                />
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 6 }}>
                  <Text style={{ fontSize: 10, color: isDark ? '#94a3b8' : '#64748b' }}>
                    🔒 Se guarda localmente en el llavero de tu Mac.
                  </Text>
                  <TouchableOpacity onPress={() => Linking.openURL('https://aistudio.google.com/apikey')}>
                    <Text style={{ fontSize: 11, color: '#3b82f6', fontWeight: '600' }}>
                      Obtener API Key gratis en Google AI Studio ↗
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}

            {/* OpenAI Configuration */}
            {current.provider === 'openai' && (
              <View style={styles.section}>
                <Text style={[styles.sectionLabel, isDark ? styles.textMutedDark : styles.textMutedLight]}>
                  Modelo de OpenAI
                </Text>
                <View style={styles.modelPillsRow}>
                  {openaiModelPresets.map((m) => {
                    const isSelected = current.openaiModel === m;
                    return (
                      <TouchableOpacity
                        key={m}
                        onPress={() => setCurrent({ ...current, openaiModel: m })}
                        style={[
                          styles.modelPill,
                          isSelected ? styles.modelPillSelected : isDark ? styles.modelPillDark : styles.modelPillLight,
                        ]}
                      >
                        <Text
                          style={[
                            styles.modelPillText,
                            isSelected ? styles.modelPillTextSelected : isDark ? styles.textDark : styles.textLight,
                          ]}
                        >
                          {m}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
                <TextInput
                  value={current.openaiModel || 'gpt-4o-mini'}
                  onChangeText={(val) => setCurrent({ ...current, openaiModel: val })}
                  placeholder="ej. gpt-4o-mini, gpt-4o..."
                  placeholderTextColor={isDark ? '#64748b' : '#94a3b8'}
                  style={[styles.input, { marginBottom: 10 }, isDark ? styles.inputDark : styles.inputLight]}
                />

                <Text style={[styles.sectionLabel, isDark ? styles.textMutedDark : styles.textMutedLight]}>
                  OpenAI API Key
                </Text>
                <TextInput
                  value={current.openaiApiKey}
                  onChangeText={(val) => setCurrent({ ...current, openaiApiKey: val })}
                  placeholder="sk-proj-..."
                  placeholderTextColor={isDark ? '#64748b' : '#94a3b8'}
                  secureTextEntry
                  style={[styles.input, isDark ? styles.inputDark : styles.inputLight]}
                />
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 6 }}>
                  <Text style={{ fontSize: 10, color: isDark ? '#94a3b8' : '#64748b' }}>
                    🔒 Se guarda localmente en tu Mac.
                  </Text>
                  <TouchableOpacity onPress={() => Linking.openURL('https://platform.openai.com/api-keys')}>
                    <Text style={{ fontSize: 11, color: '#3b82f6', fontWeight: '600' }}>
                      Obtener API Key en OpenAI Platform ↗
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}

            {/* Live AI Connection Test */}
            <View style={[styles.section, styles.testCard, isDark ? styles.testCardDark : styles.testCardLight]}>
              <View style={styles.testHeaderRow}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.testTitle, isDark ? styles.textDark : styles.textLight]}>
                    Diagnóstico de IA
                  </Text>
                  <Text style={[styles.testDesc, isDark ? styles.textMutedDark : styles.textMutedLight]}>
                    Verifica si la API Key y el modelo responden en tiempo real.
                  </Text>
                </View>

                <TouchableOpacity
                  onPress={handleTestConnection}
                  disabled={testStatus?.loading}
                  style={[styles.testButton, testStatus?.loading && { opacity: 0.6 }]}
                >
                  {testStatus?.loading ? (
                    <ActivityIndicator size="small" color="#ffffff" />
                  ) : (
                    <Text style={styles.testButtonText}>⚡ Probar Conexión</Text>
                  )}
                </TouchableOpacity>
              </View>

              {testStatus && !testStatus.loading && (
                <View
                  style={[
                    styles.testResultBanner,
                    testStatus.success ? styles.testResultSuccess : styles.testResultError,
                  ]}
                >
                  <Text style={styles.testResultIcon}>{testStatus.success ? '✅' : '❌'}</Text>
                  <Text
                    style={[
                      styles.testResultText,
                      testStatus.success ? styles.testResultTextSuccess : styles.testResultTextError,
                    ]}
                  >
                    {testStatus.message}
                  </Text>
                </View>
              )}
            </View>

            {/* Default Target Language */}
            <View style={styles.section}>
              <Text style={[styles.sectionLabel, isDark ? styles.textMutedDark : styles.textMutedLight]}>
                Idioma de Destino Predeterminado
              </Text>
              <View style={styles.langPills}>
                {LANGUAGES.filter((l) => l.code !== 'auto').map((lang) => {
                  const isSelected = current.defaultTargetLang === lang.code;
                  return (
                    <TouchableOpacity
                      key={lang.code}
                      onPress={() => setCurrent({ ...current, defaultTargetLang: lang.code as LanguageCode })}
                      style={[
                        styles.langPill,
                        isSelected
                          ? styles.langPillSelected
                          : isDark
                          ? styles.langPillDark
                          : styles.langPillLight,
                      ]}
                    >
                      <Text style={styles.langPillFlag}>{lang.flag}</Text>
                      <Text
                        style={[
                          styles.langPillText,
                          isSelected ? styles.langPillTextSelected : isDark ? styles.textDark : styles.textLight,
                        ]}
                      >
                        {lang.name}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            {/* Voices Configuration (Text-to-Speech) */}
            <View style={styles.section}>
              <Text style={[styles.sectionLabel, isDark ? styles.textMutedDark : styles.textMutedLight]}>
                Voces del Sistema (Text-to-Speech Nativo Cocoa)
              </Text>
              <Text style={[styles.voiceSubdesc, isDark ? styles.textMutedDark : styles.textMutedLight]}>
                Astro usa el motor NSSpeechSynthesizer de Apple para máxima velocidad y cero consumo de red.
              </Text>

              {/* Source Voice Card */}
              <View style={[styles.voiceCard, isDark ? styles.voiceCardDark : styles.voiceCardLight]}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.voiceCardTitle, isDark ? styles.textDark : styles.textLight]}>
                    Voz de Origen (Texto original)
                  </Text>
                  <Text style={[styles.voiceCardValue, isDark ? styles.textMutedDark : styles.textMutedLight]}>
                    {current.sourceVoice && current.sourceVoice !== 'auto'
                      ? `🗣 ${current.sourceVoice}`
                      : '✨ Automática (según idioma detectado)'}
                  </Text>
                </View>
                <View style={styles.voiceActionsRow}>
                  <TouchableOpacity
                    onPress={() => handleTestVoice(current.sourceVoice, false)}
                    style={[styles.voiceTestBtn, isDark ? styles.voiceBtnDark : styles.voiceBtnLight]}
                    accessibilityLabel="Probar voz de origen"
                  >
                    <Text style={[styles.voiceBtnText, isDark ? styles.textDark : styles.textLight]}>🔊 Probar</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => {
                      setVoiceSearch('');
                      setVoicePickerTarget('source');
                    }}
                    style={styles.voiceChangeBtn}
                    accessibilityLabel="Cambiar voz de origen"
                  >
                    <Text style={styles.voiceChangeBtnText}>Cambiar</Text>
                  </TouchableOpacity>
                </View>
              </View>

              {/* Target Voice Card */}
              <View style={[styles.voiceCard, isDark ? styles.voiceCardDark : styles.voiceCardLight]}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.voiceCardTitle, isDark ? styles.textDark : styles.textLight]}>
                    Voz de Destino (Traducción)
                  </Text>
                  <Text style={[styles.voiceCardValue, isDark ? styles.textMutedDark : styles.textMutedLight]}>
                    {current.targetVoice && current.targetVoice !== 'auto'
                      ? `🗣 ${current.targetVoice}`
                      : '✨ Automática (según idioma de destino)'}
                  </Text>
                </View>
                <View style={styles.voiceActionsRow}>
                  <TouchableOpacity
                    onPress={() => handleTestVoice(current.targetVoice, true)}
                    style={[styles.voiceTestBtn, isDark ? styles.voiceBtnDark : styles.voiceBtnLight]}
                    accessibilityLabel="Probar voz de destino"
                  >
                    <Text style={[styles.voiceBtnText, isDark ? styles.textDark : styles.textLight]}>🔊 Probar</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => {
                      setVoiceSearch('');
                      setVoicePickerTarget('target');
                    }}
                    style={styles.voiceChangeBtn}
                    accessibilityLabel="Cambiar voz de destino"
                  >
                    <Text style={styles.voiceChangeBtnText}>Cambiar</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>

            {/* Shortcuts Reference */}
            <View style={styles.section}>
              <Text style={[styles.sectionLabel, isDark ? styles.textMutedDark : styles.textMutedLight]}>
                Atajos de Teclado del Sistema
              </Text>
              <View style={[styles.shortcutsTable, isDark ? styles.shortcutsDark : styles.shortcutsLight]}>
                <View style={styles.shortcutRow}>
                  <Text style={[styles.shortcutAction, isDark ? styles.textDark : styles.textLight]}>
                    Activar / Invocación Global
                  </Text>
                  <Text style={styles.kbd}>Cmd + Alt + D</Text>
                </View>
                <View style={styles.shortcutRow}>
                  <Text style={[styles.shortcutAction, isDark ? styles.textDark : styles.textLight]}>
                    Doble pulsación rápida
                  </Text>
                  <Text style={styles.kbd}>Cmd + Cmd</Text>
                </View>
                <View style={styles.shortcutRow}>
                  <Text style={[styles.shortcutAction, isDark ? styles.textDark : styles.textLight]}>
                    Reemplazo en línea (Auto-Replace)
                  </Text>
                  <Text style={styles.kbd}>Cmd + Enter</Text>
                </View>
                <View style={styles.shortcutRow}>
                  <Text style={[styles.shortcutAction, isDark ? styles.textDark : styles.textLight]}>
                    Captura OCR de pantalla
                  </Text>
                  <Text style={styles.kbd}>Cmd + Alt + O</Text>
                </View>
                <View style={styles.shortcutRow}>
                  <Text style={[styles.shortcutAction, isDark ? styles.textDark : styles.textLight]}>
                    Ocultar ventana efímera
                  </Text>
                  <Text style={styles.kbd}>Esc</Text>
                </View>
              </View>
            </View>
          </ScrollView>

          {/* Footer */}
          <View style={[styles.footer, isDark ? styles.borderDark : styles.borderLight]}>
            <View style={styles.footerVersionInfo}>
              <Text style={[styles.buildTimestampText, isDark ? styles.textMutedDark : styles.textMutedLight]}>
                react-native-macos • Ultra-low RAM
              </Text>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <TouchableOpacity onPress={onClose} style={styles.cancelBtn}>
                <Text style={[styles.cancelBtnText, isDark ? styles.textDark : styles.textLight]}>
                  Cancelar
                </Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={handleSave} style={styles.saveBtn}>
                <Text style={styles.saveBtnText}>Guardar Ajustes</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>

      {/* Voice Selection Overlay */}
      {voicePickerTarget && (
        <View style={styles.voicePickerOverlay}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setVoicePickerTarget(null)}
          />
          <View
            style={[
              styles.voicePickerBox,
              isDark ? styles.voicePickerBoxDark : styles.voicePickerBoxLight,
            ]}
            onStartShouldSetResponder={() => true}
          >
              <View style={[styles.voicePickerHeader, isDark ? styles.borderDark : styles.borderLight]}>
                <View>
                  <Text style={[styles.voicePickerTitle, isDark ? styles.textDark : styles.textLight]}>
                    {voicePickerTarget === 'source' ? 'Voz para Texto de Origen' : 'Voz para Texto de Destino'}
                  </Text>
                  <Text style={[styles.voicePickerSubtitle, isDark ? styles.textMutedDark : styles.textMutedLight]}>
                    Selecciona una voz instalada en macOS
                  </Text>
                </View>
                <TouchableOpacity onPress={() => setVoicePickerTarget(null)}>
                  <Text style={styles.closeIcon}>✕</Text>
                </TouchableOpacity>
              </View>

              {/* Search Bar */}
              <View style={styles.voiceSearchContainer}>
                <TextInput
                  value={voiceSearch}
                  onChangeText={setVoiceSearch}
                  autoFocus={true}
                  placeholder="Buscar voz o idioma (ej. es, Paulina, en, Samantha)..."
                  placeholderTextColor={isDark ? '#64748b' : '#94a3b8'}
                  style={[styles.input, isDark ? styles.inputDark : styles.inputLight]}
                />
              </View>

              <ScrollView style={styles.voiceList}>
                {/* Auto Option */}
                <TouchableOpacity
                  style={[
                    styles.voiceItem,
                    (voicePickerTarget === 'source' ? current.sourceVoice === 'auto' || !current.sourceVoice : current.targetVoice === 'auto' || !current.targetVoice) &&
                      (isDark ? styles.voiceItemSelectedDark : styles.voiceItemSelectedLight),
                  ]}
                  onPress={() => {
                    if (voicePickerTarget === 'source') {
                      setCurrent({ ...current, sourceVoice: 'auto' });
                    } else {
                      setCurrent({ ...current, targetVoice: 'auto' });
                    }
                    setVoicePickerTarget(null);
                  }}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.voiceItemName, isDark ? styles.textDark : styles.textLight]}>
                      ✨ Automática
                    </Text>
                    <Text style={[styles.voiceItemLang, isDark ? styles.textMutedDark : styles.textMutedLight]}>
                      Selecciona automáticamente la mejor voz del sistema para cada idioma
                    </Text>
                  </View>
                </TouchableOpacity>

                {filteredVoices.map((v) => {
                  const isSelected =
                    voicePickerTarget === 'source'
                      ? current.sourceVoice === v.name
                      : current.targetVoice === v.name;
                  return (
                    <TouchableOpacity
                      key={v.name}
                      style={[
                        styles.voiceItem,
                        isSelected && (isDark ? styles.voiceItemSelectedDark : styles.voiceItemSelectedLight),
                      ]}
                      onPress={() => {
                        if (voicePickerTarget === 'source') {
                          setCurrent({ ...current, sourceVoice: v.name });
                        } else {
                          setCurrent({ ...current, targetVoice: v.name });
                        }
                        setVoicePickerTarget(null);
                      }}
                    >
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.voiceItemName, isDark ? styles.textDark : styles.textLight]}>
                          🗣 {v.name}
                        </Text>
                        <Text style={[styles.voiceItemLang, isDark ? styles.textMutedDark : styles.textMutedLight]}>
                          {v.lang} {v.example ? `• "${v.example}"` : ''}
                        </Text>
                      </View>
                      {isSelected && <Text style={{ color: '#3b82f6', fontWeight: 'bold' }}>✓</Text>}
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
          </View>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 100,
  },
  modalBox: {
    width: 600,
    maxHeight: 440,
    borderRadius: 14,
    borderWidth: 1,
    overflow: 'hidden',
  },
  modalDark: {
    backgroundColor: '#0f172a',
    borderColor: 'rgba(255, 255, 255, 0.12)',
  },
  modalLight: {
    backgroundColor: '#ffffff',
    borderColor: 'rgba(0, 0, 0, 0.1)',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerIcon: {
    fontSize: 16,
  },
  headerTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  versionBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  versionBadgeDark: {
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  versionBadgeLight: {
    backgroundColor: 'rgba(0, 0, 0, 0.05)',
  },
  versionBadgeText: {
    fontSize: 10,
    fontWeight: '600',
    color: '#3b82f6',
  },
  closeIcon: {
    fontSize: 14,
    color: '#94a3b8',
    padding: 4,
  },
  content: {
    padding: 16,
    maxHeight: 320,
  },
  section: {
    marginBottom: 16,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 8,
  },
  accessCard: {
    backgroundColor: 'rgba(59, 130, 246, 0.06)',
    borderRadius: 8,
    padding: 12,
    borderWidth: 1,
    borderColor: 'rgba(59, 130, 246, 0.2)',
  },
  accessHeader: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'flex-start',
  },
  accessIcon: {
    fontSize: 18,
  },
  accessTitle: {
    fontSize: 12,
    fontWeight: '700',
  },
  accessDesc: {
    fontSize: 11,
    lineHeight: 16,
    marginTop: 2,
  },
  permissionBtn: {
    backgroundColor: '#3b82f6',
    borderRadius: 6,
    paddingVertical: 6,
    paddingHorizontal: 12,
    alignSelf: 'flex-start',
    marginTop: 8,
  },
  permissionBtnText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#ffffff',
  },
  providerGrid: {
    flexDirection: 'column',
    gap: 8,
  },
  providerOption: {
    padding: 10,
    borderRadius: 8,
    borderWidth: 1,
  },
  providerDark: {
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  providerLight: {
    backgroundColor: 'rgba(0, 0, 0, 0.02)',
    borderColor: 'rgba(0, 0, 0, 0.06)',
  },
  providerSelected: {
    backgroundColor: 'rgba(59, 130, 246, 0.1)',
    borderColor: '#3b82f6',
  },
  providerHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 2,
  },
  providerName: {
    fontSize: 12,
    fontWeight: '600',
  },
  providerNameActive: {
    color: '#3b82f6',
  },
  providerCheck: {
    fontSize: 12,
    color: '#3b82f6',
    fontWeight: 'bold',
  },
  providerDesc: {
    fontSize: 10,
    lineHeight: 14,
  },
  modelPillsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 8,
  },
  modelPill: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
  },
  modelPillDark: {
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  modelPillLight: {
    backgroundColor: 'rgba(0, 0, 0, 0.03)',
    borderColor: 'rgba(0, 0, 0, 0.08)',
  },
  modelPillSelected: {
    backgroundColor: 'rgba(59, 130, 246, 0.15)',
    borderColor: '#3b82f6',
  },
  modelPillText: {
    fontSize: 11,
  },
  modelPillTextSelected: {
    color: '#3b82f6',
    fontWeight: '700',
  },
  input: {
    fontSize: 12,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 6,
    borderWidth: 1,
  },
  inputDark: {
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderColor: 'rgba(255, 255, 255, 0.12)',
    color: '#f8fafc',
  },
  inputLight: {
    backgroundColor: 'rgba(0, 0, 0, 0.02)',
    borderColor: 'rgba(0, 0, 0, 0.1)',
    color: '#0f172a',
  },
  testCard: {
    borderRadius: 8,
    padding: 10,
    borderWidth: 1,
  },
  testCardDark: {
    backgroundColor: 'rgba(255, 255, 255, 0.02)',
    borderColor: 'rgba(255, 255, 255, 0.06)',
  },
  testCardLight: {
    backgroundColor: 'rgba(0, 0, 0, 0.01)',
    borderColor: 'rgba(0, 0, 0, 0.05)',
  },
  testHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  testTitle: {
    fontSize: 12,
    fontWeight: '600',
  },
  testDesc: {
    fontSize: 10,
  },
  testButton: {
    backgroundColor: '#3b82f6',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
  },
  testButtonText: {
    fontSize: 11,
    color: '#ffffff',
    fontWeight: '600',
  },
  testResultBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 8,
    padding: 8,
    borderRadius: 6,
  },
  testResultSuccess: {
    backgroundColor: 'rgba(16, 185, 129, 0.1)',
  },
  testResultError: {
    backgroundColor: 'rgba(239, 68, 68, 0.1)',
  },
  testResultIcon: {
    fontSize: 14,
  },
  testResultText: {
    fontSize: 11,
    flex: 1,
  },
  testResultTextSuccess: {
    color: '#10b981',
  },
  testResultTextError: {
    color: '#ef4444',
  },
  langPills: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  langPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
    gap: 4,
  },
  langPillDark: {
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  langPillLight: {
    backgroundColor: 'rgba(0, 0, 0, 0.02)',
    borderColor: 'rgba(0, 0, 0, 0.06)',
  },
  langPillSelected: {
    backgroundColor: 'rgba(59, 130, 246, 0.15)',
    borderColor: '#3b82f6',
  },
  langPillFlag: {
    fontSize: 12,
  },
  langPillText: {
    fontSize: 11,
  },
  langPillTextSelected: {
    color: '#3b82f6',
    fontWeight: '700',
  },
  voiceSubdesc: {
    fontSize: 10,
    marginBottom: 8,
  },
  voiceCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 10,
    borderRadius: 8,
    borderWidth: 1,
    marginBottom: 6,
  },
  voiceCardDark: {
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    borderColor: 'rgba(255, 255, 255, 0.06)',
  },
  voiceCardLight: {
    backgroundColor: 'rgba(0, 0, 0, 0.02)',
    borderColor: 'rgba(0, 0, 0, 0.05)',
  },
  voiceCardTitle: {
    fontSize: 11,
    fontWeight: '600',
  },
  voiceCardValue: {
    fontSize: 10,
    marginTop: 2,
  },
  voiceActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  voiceTestBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  voiceBtnDark: {
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  voiceBtnLight: {
    backgroundColor: 'rgba(0, 0, 0, 0.06)',
  },
  voiceBtnText: {
    fontSize: 10,
    fontWeight: '500',
  },
  voiceChangeBtn: {
    backgroundColor: '#3b82f6',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  voiceChangeBtnText: {
    fontSize: 10,
    color: '#ffffff',
    fontWeight: '600',
  },
  shortcutsTable: {
    borderRadius: 8,
    borderWidth: 1,
    overflow: 'hidden',
  },
  shortcutsDark: {
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  shortcutsLight: {
    borderColor: 'rgba(0, 0, 0, 0.08)',
  },
  shortcutRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.04)',
  },
  shortcutAction: {
    fontSize: 11,
  },
  kbd: {
    fontSize: 10,
    fontFamily: 'Menlo',
    fontWeight: '700',
    color: '#3b82f6',
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderTopWidth: 1,
  },
  footerVersionInfo: {
    flex: 1,
  },
  buildTimestampText: {
    fontSize: 10,
  },
  cancelBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  cancelBtnText: {
    fontSize: 12,
  },
  saveBtn: {
    backgroundColor: '#3b82f6',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 6,
  },
  saveBtnText: {
    fontSize: 12,
    color: '#ffffff',
    fontWeight: '600',
  },
  voicePickerOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 110,
  },
  voicePickerBox: {
    width: 480,
    maxHeight: 380,
    borderRadius: 12,
    borderWidth: 1,
    overflow: 'hidden',
  },
  voicePickerBoxDark: {
    backgroundColor: '#0f172a',
    borderColor: 'rgba(255, 255, 255, 0.12)',
  },
  voicePickerBoxLight: {
    backgroundColor: '#ffffff',
    borderColor: 'rgba(0, 0, 0, 0.1)',
  },
  voicePickerHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 12,
    borderBottomWidth: 1,
  },
  voicePickerTitle: {
    fontSize: 12,
    fontWeight: '700',
  },
  voicePickerSubtitle: {
    fontSize: 10,
  },
  voiceSearchContainer: {
    padding: 8,
  },
  voiceList: {
    padding: 8,
    maxHeight: 240,
  },
  voiceItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 8,
    borderRadius: 6,
    marginBottom: 4,
  },
  voiceItemSelectedDark: {
    backgroundColor: 'rgba(59, 130, 246, 0.2)',
  },
  voiceItemSelectedLight: {
    backgroundColor: 'rgba(59, 130, 246, 0.1)',
  },
  voiceItemName: {
    fontSize: 11,
    fontWeight: '600',
  },
  voiceItemLang: {
    fontSize: 10,
  },
  borderDark: {
    borderBottomColor: 'rgba(255, 255, 255, 0.08)',
    borderTopColor: 'rgba(255, 255, 255, 0.08)',
  },
  borderLight: {
    borderBottomColor: 'rgba(0, 0, 0, 0.08)',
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
