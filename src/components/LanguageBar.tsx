import React from 'react';
import { View, Text, TouchableOpacity, Pressable, StyleSheet } from 'react-native';
import { LanguageCode } from '../types';
import { LANGUAGES } from '../services/aiService';

const noDragProps = { mouseDownCanMoveWindow: false } as any;

interface LanguageBarProps {
  sourceLang: LanguageCode;
  targetLang: LanguageCode;
  detectedLang?: LanguageCode;
  isTargetPinned: boolean;
  isWindowPinned: boolean;
  isDark: boolean;
  isTranslating?: boolean;
  providerLabel?: string;
  onOpenPicker: (mode: 'source' | 'target') => void;
  onSwapLanguages: () => void;
  onToggleTargetPin: () => void;
  onToggleWindowPin: () => void;
  onOpenSettings: () => void;
  onOpenHistory: () => void;
  onMinimizeWindow: () => void;
  onCloseWindow: () => void;
}

export const LanguageBar: React.FC<LanguageBarProps> = ({
  sourceLang,
  targetLang,
  detectedLang,
  isTargetPinned,
  isWindowPinned,
  isDark,
  isTranslating = false,
  onOpenPicker,
  onSwapLanguages,
  onToggleTargetPin,
  onToggleWindowPin,
  onOpenSettings,
  onOpenHistory,
  onMinimizeWindow,
  onCloseWindow,
}) => {
  const getSourceDisplay = () => {
    if (sourceLang === 'auto') {
      if (detectedLang) {
        const found = LANGUAGES.find((l) => l.code === detectedLang);
        return `✨ Auto (${found ? found.name : detectedLang.toUpperCase()})`;
      }
      return '✨ Detectar idioma';
    }
    const found = LANGUAGES.find((l) => l.code === sourceLang);
    return `${found?.flag || ''} ${found?.name || sourceLang.toUpperCase()}`;
  };

  const getTargetDisplay = () => {
    const found = LANGUAGES.find((l) => l.code === targetLang);
    return `${found?.flag || ''} ${found?.name || targetLang.toUpperCase()}`;
  };

  return (
    <View style={[styles.container, isDark ? styles.borderDark : styles.borderLight]}>
      {/* Drag grip indicator */}
      <View style={styles.dragGrip} accessibilityLabel="Mover ventana">
        <Text style={[styles.dragGripIcon, isDark ? styles.textMutedDark : styles.textMutedLight]}>⋮⋮</Text>
      </View>

      <View style={styles.langSelectorRow}>
        {/* Source Language Button */}
        <TouchableOpacity
          {...noDragProps}
          activeOpacity={0.7}
          onPress={() => onOpenPicker('source')}
          style={[styles.langButton, isDark ? styles.langButtonDark : styles.langButtonLight]}
        >
          <Text style={[styles.langButtonText, isDark ? styles.textDark : styles.textLight]} numberOfLines={1}>
            {getSourceDisplay()}
          </Text>
          <Text style={styles.chevron}>▾</Text>
        </TouchableOpacity>

        {/* Swap Button */}
        <TouchableOpacity
          {...noDragProps}
          activeOpacity={0.7}
          onPress={onSwapLanguages}
          style={[styles.swapButton, isDark ? styles.swapButtonDark : styles.swapButtonLight]}
          accessibilityLabel="Invertir idiomas"
        >
          <Text style={[styles.swapIcon, isDark ? styles.textDark : styles.textLight]}>⇄</Text>
        </TouchableOpacity>

        {/* Target Language Button */}
        <TouchableOpacity
          {...noDragProps}
          activeOpacity={0.7}
          onPress={() => onOpenPicker('target')}
          style={[styles.langButton, isDark ? styles.langButtonDark : styles.langButtonLight]}
        >
          <Text style={[styles.langButtonText, isDark ? styles.textDark : styles.textLight]} numberOfLines={1}>
            {getTargetDisplay()}
          </Text>
          <Text style={styles.chevron}>▾</Text>
        </TouchableOpacity>

        {/* Target Language Pin Button */}
        <TouchableOpacity
          {...noDragProps}
          activeOpacity={0.7}
          onPress={onToggleTargetPin}
          style={[
            styles.iconButton,
            isTargetPinned && styles.pinActive,
            isDark ? styles.iconButtonDark : styles.iconButtonLight,
          ]}
          accessibilityLabel={
            isTargetPinned
              ? 'Idioma de destino fijado: no cambia automáticamente'
              : 'Fijar idioma de destino (evitar cambio automático es ↔ en)'
          }
        >
          <Text style={[styles.pinIcon, isTargetPinned && styles.pinIconActive]}>
            {isTargetPinned ? '🔒' : '🔓'}
          </Text>
        </TouchableOpacity>

        {/* Pin Window Button */}
        <TouchableOpacity
          {...noDragProps}
          activeOpacity={0.7}
          onPress={onToggleWindowPin}
          style={[
            styles.iconButton,
            isWindowPinned && styles.pinActive,
            isDark ? styles.iconButtonDark : styles.iconButtonLight,
          ]}
          accessibilityLabel={
            isWindowPinned
              ? 'Ventana fijada: no se oculta al hacer clic fuera'
              : 'Fijar ventana (impedir que desaparezca al hacer clic fuera)'
          }
        >
          <Text style={[styles.pinIcon, isWindowPinned && styles.pinIconActive]}>
            {isWindowPinned ? '📌' : '📍'}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Action Buttons: Live AI Status Indicator, History, Settings, Minimize, Close */}
      <View style={styles.actionButtons} {...noDragProps}>
        <TouchableOpacity
          {...noDragProps}
          activeOpacity={0.7}
          onPress={onOpenSettings}
          style={[styles.aiStatusPill, isDark ? styles.aiStatusPillDark : styles.aiStatusPillLight]}
          accessibilityLabel="Estado de la IA"
        >
          <View style={[styles.aiDot, isTranslating ? styles.aiDotBusy : styles.aiDotReady]} />
          <Text style={[styles.aiStatusLabel, isDark ? styles.textDark : styles.textLight]}>
            {isTranslating ? 'Traduciendo...' : 'IA Activa'}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          {...noDragProps}
          activeOpacity={0.7}
          onPress={onOpenHistory}
          style={[styles.iconButton, isDark ? styles.iconButtonDark : styles.iconButtonLight]}
          accessibilityLabel="Historial"
        >
          <Text style={styles.actionIcon}>🕒</Text>
        </TouchableOpacity>

        <TouchableOpacity
          {...noDragProps}
          activeOpacity={0.7}
          onPress={onOpenSettings}
          style={[styles.iconButton, isDark ? styles.iconButtonDark : styles.iconButtonLight]}
          accessibilityLabel="Ajustes"
        >
          <Text style={styles.actionIcon}>⚙️</Text>
        </TouchableOpacity>

        <View style={[styles.windowDivider, isDark ? styles.dividerDark : styles.dividerLight]} />

        <TouchableOpacity
          {...noDragProps}
          activeOpacity={0.7}
          onPress={onMinimizeWindow}
          style={[styles.windowControlBtn, isDark ? styles.minimizeBtnDark : styles.minimizeBtnLight]}
          accessibilityLabel="Minimizar ventana"
        >
          <Text style={[styles.minimizeIcon, isDark ? styles.textDark : styles.textLight]}>−</Text>
        </TouchableOpacity>

        <TouchableOpacity
          {...noDragProps}
          activeOpacity={0.7}
          onPress={onCloseWindow}
          style={[styles.windowControlBtn, isDark ? styles.closeBtnDark : styles.closeBtnLight]}
          accessibilityLabel="Cerrar ventana"
        >
          <Text style={styles.closeBtnIcon}>✕</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

interface LanguagePickerOverlayProps {
  mode: 'source' | 'target' | null;
  sourceLang: LanguageCode;
  targetLang: LanguageCode;
  isDark: boolean;
  onSelectSource: (lang: LanguageCode) => void;
  onSelectTarget: (lang: LanguageCode) => void;
  onClose: () => void;
}

export const LanguagePickerOverlay: React.FC<LanguagePickerOverlayProps> = ({
  mode,
  sourceLang,
  targetLang,
  isDark,
  onSelectSource,
  onSelectTarget,
  onClose,
}) => {
  if (!mode) return null;

  const options = LANGUAGES.filter((l) => (mode === 'target' ? l.code !== 'auto' : true));

  return (
    <View style={styles.modalOverlay} {...noDragProps}>
      <Pressable {...noDragProps} style={StyleSheet.absoluteFill} onPress={onClose} />
      <View
        {...noDragProps}
        style={[
          styles.dropdownContainer,
          isDark ? styles.dropdownDark : styles.dropdownLight,
        ]}
      >
        <View style={styles.dropdownHeader}>
          <Text style={[styles.dropdownTitle, isDark ? styles.textMutedDark : styles.textMutedLight]}>
            {mode === 'source' ? 'Seleccionar idioma de origen' : 'Seleccionar idioma de destino'}
          </Text>
          <Pressable
            {...noDragProps}
            onPress={onClose}
            style={styles.dropdownCloseBtn}
            accessibilityLabel="Cerrar selector de idioma"
          >
            <Text style={[styles.dropdownCloseIcon, isDark ? styles.textMutedDark : styles.textMutedLight]}>✕</Text>
          </Pressable>
        </View>
        <View style={styles.optionsList} {...noDragProps}>
          {options.map((lang) => {
            const isSelected =
              mode === 'source'
                ? sourceLang === lang.code
                : targetLang === lang.code;
            return (
              <Pressable
                key={lang.code}
                {...noDragProps}
                style={({ pressed }) => [
                  styles.optionItem,
                  isSelected && (isDark ? styles.optionSelectedDark : styles.optionSelectedLight),
                  pressed && (isDark ? styles.optionPressedDark : styles.optionPressedLight),
                ]}
                onPress={() => {
                  const selectedMode = mode;
                  const selectedCode = lang.code;
                  onClose();
                  if (selectedMode === 'source') {
                    onSelectSource(selectedCode);
                  } else {
                    onSelectTarget(selectedCode);
                  }
                }}
              >
                <View style={styles.optionContentRow} pointerEvents="none">
                  <Text style={styles.optionFlag}>{lang.flag}</Text>
                  <Text
                    style={[
                      styles.optionName,
                      isDark ? styles.textDark : styles.textLight,
                      isSelected && styles.optionNameSelected,
                    ]}
                  >
                    {lang.name}
                  </Text>
                  {isSelected && <Text style={styles.checkIcon}>✓</Text>}
                </View>
              </Pressable>
            );
          })}
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    paddingVertical: 9,
    borderBottomWidth: 1,
  },
  dragGrip: {
    paddingRight: 4,
    justifyContent: 'center',
    alignItems: 'center',
  },
  dragGripIcon: {
    fontSize: 13,
    letterSpacing: -2,
    opacity: 0.5,
  },
  borderDark: {
    borderBottomColor: 'rgba(255, 255, 255, 0.08)',
  },
  borderLight: {
    borderBottomColor: 'rgba(0, 0, 0, 0.08)',
  },
  langSelectorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
  },
  langButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 8,
    gap: 5,
    maxWidth: 148,
  },
  langButtonDark: {
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
  },
  langButtonLight: {
    backgroundColor: 'rgba(0, 0, 0, 0.04)',
  },
  langButtonText: {
    fontSize: 12,
    fontWeight: '600',
  },
  chevron: {
    fontSize: 10,
    color: '#94a3b8',
  },
  swapButton: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  swapButtonDark: {
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  swapButtonLight: {
    backgroundColor: 'rgba(0, 0, 0, 0.06)',
  },
  swapIcon: {
    fontSize: 13,
    fontWeight: 'bold',
  },
  actionButtons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  aiStatusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 7,
    paddingVertical: 4,
    borderRadius: 14,
    marginRight: 2,
  },
  aiStatusPillDark: {
    backgroundColor: 'rgba(16, 185, 129, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.3)',
  },
  aiStatusPillLight: {
    backgroundColor: 'rgba(16, 185, 129, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.25)',
  },
  aiDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  aiDotReady: {
    backgroundColor: '#10b981',
  },
  aiDotBusy: {
    backgroundColor: '#f59e0b',
  },
  aiStatusLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: '#10b981',
  },
  iconButton: {
    width: 28,
    height: 28,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconButtonDark: {
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
  },
  iconButtonLight: {
    backgroundColor: 'rgba(0, 0, 0, 0.04)',
  },
  actionIcon: {
    fontSize: 13,
  },
  pinIcon: {
    fontSize: 12,
    opacity: 0.7,
  },
  pinActive: {
    backgroundColor: 'rgba(59, 130, 246, 0.2)',
  },
  pinIconActive: {
    opacity: 1,
  },
  windowDivider: {
    width: 1,
    height: 16,
    marginHorizontal: 2,
  },
  dividerDark: {
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
  },
  dividerLight: {
    backgroundColor: 'rgba(0, 0, 0, 0.1)',
  },
  windowControlBtn: {
    width: 26,
    height: 26,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
  },
  minimizeBtnDark: {
    backgroundColor: 'rgba(255, 255, 255, 0.07)',
  },
  minimizeBtnLight: {
    backgroundColor: 'rgba(0, 0, 0, 0.05)',
  },
  minimizeIcon: {
    fontSize: 14,
    fontWeight: '700',
    lineHeight: 16,
  },
  closeBtnDark: {
    backgroundColor: 'rgba(239, 68, 68, 0.18)',
  },
  closeBtnLight: {
    backgroundColor: 'rgba(239, 68, 68, 0.12)',
  },
  closeBtnIcon: {
    fontSize: 11,
    fontWeight: '700',
    color: '#ef4444',
  },
  modalOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 100,
  },
  dropdownContainer: {
    width: 280,
    borderRadius: 12,
    padding: 10,
    zIndex: 10,
  },
  dropdownHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
    paddingHorizontal: 4,
  },
  dropdownCloseBtn: {
    paddingHorizontal: 4,
    paddingVertical: 2,
  },
  dropdownCloseIcon: {
    fontSize: 12,
    fontWeight: '600',
  },
  dropdownDark: {
    backgroundColor: '#1e293b',
    borderColor: 'rgba(255, 255, 255, 0.1)',
    borderWidth: 1,
  },
  dropdownLight: {
    backgroundColor: '#ffffff',
    borderColor: 'rgba(0, 0, 0, 0.1)',
    borderWidth: 1,
  },
  dropdownTitle: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  optionsList: {
    gap: 2,
  },
  optionItem: {
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 6,
  },
  optionContentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  optionSelectedDark: {
    backgroundColor: 'rgba(59, 130, 246, 0.25)',
  },
  optionSelectedLight: {
    backgroundColor: 'rgba(59, 130, 246, 0.15)',
  },
  optionPressedDark: {
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
  },
  optionPressedLight: {
    backgroundColor: 'rgba(59, 130, 246, 0.1)',
  },
  optionFlag: {
    fontSize: 14,
  },
  optionName: {
    fontSize: 13,
    flex: 1,
  },
  optionNameSelected: {
    fontWeight: '700',
    color: '#3b82f6',
  },
  checkIcon: {
    fontSize: 13,
    color: '#3b82f6',
    fontWeight: 'bold',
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
