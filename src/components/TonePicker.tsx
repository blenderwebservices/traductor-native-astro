import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Tone } from '../types';

interface TonePickerProps {
  selectedTone: Tone;
  onSelectTone: (tone: Tone) => void;
  isDark: boolean;
  isUniversalEngine?: boolean;
  onOpenSettings?: () => void;
}

interface ToneOption {
  id: Tone;
  label: string;
  emoji: string;
  desc: string;
}

const TONES: ToneOption[] = [
  { id: 'standard', label: 'Estándar', emoji: '⚖️', desc: 'Equilibrado y natural' },
  { id: 'informal', label: 'Casual', emoji: '☕', desc: 'Coloquial, amigable y relajado' },
  { id: 'formal', label: 'Formal', emoji: '👔', desc: 'Profesional, corporativo y respetuoso' },
  { id: 'concise', label: 'Sintético', emoji: '⚡', desc: 'Directo al grano, sin rodeos' },
  { id: 'technical', label: 'Técnico', emoji: '⚙️', desc: 'Vocabulario preciso y de ingeniería' },
];

export const TonePicker: React.FC<TonePickerProps> = ({
  selectedTone,
  onSelectTone,
  isDark,
  isUniversalEngine = false,
  onOpenSettings,
}) => {
  return (
    <View style={[styles.container, isDark ? styles.borderDark : styles.borderLight]}>
      <View style={styles.toneList}>
        {TONES.map((t) => {
          const isSelected = selectedTone === t.id;
          return (
            <TouchableOpacity
              key={t.id}
              activeOpacity={0.7}
              onPress={() => onSelectTone(t.id)}
              style={[
                styles.tonePill,
                isSelected
                  ? isDark
                    ? styles.pillActiveDark
                    : styles.pillActiveLight
                  : isDark
                  ? styles.pillInactiveDark
                  : styles.pillInactiveLight,
              ]}
              accessibilityLabel={`Tono ${t.label}: ${t.desc}`}
            >
              <Text style={styles.toneEmoji}>{t.emoji}</Text>
              <Text
                style={[
                  styles.toneLabel,
                  isSelected
                    ? isDark
                      ? styles.labelActiveDark
                      : styles.labelActiveLight
                    : isDark
                    ? styles.labelInactiveDark
                    : styles.labelInactiveLight,
                ]}
              >
                {t.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {isUniversalEngine && selectedTone !== 'standard' && (
        <View style={styles.proHintRow}>
          <Text style={[styles.proHintText, isDark ? styles.textMutedDark : styles.textMutedLight]}>
            💡 Para matices avanzados de tono activa Google Gemini u OpenAI en
          </Text>
          <TouchableOpacity onPress={onOpenSettings}>
            <Text style={styles.proHintLink}>Ajustes ↗</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderBottomWidth: 1,
  },
  borderDark: {
    borderBottomColor: 'rgba(255, 255, 255, 0.06)',
  },
  borderLight: {
    borderBottomColor: 'rgba(0, 0, 0, 0.05)',
  },
  toneList: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  tonePill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    gap: 4,
  },
  pillActiveDark: {
    backgroundColor: 'rgba(59, 130, 246, 0.25)',
  },
  pillActiveLight: {
    backgroundColor: 'rgba(59, 130, 246, 0.15)',
  },
  pillInactiveDark: {
    backgroundColor: 'transparent',
  },
  pillInactiveLight: {
    backgroundColor: 'transparent',
  },
  toneEmoji: {
    fontSize: 10,
  },
  toneLabel: {
    fontSize: 11,
    fontWeight: '500',
  },
  labelActiveDark: {
    color: '#60a5fa',
    fontWeight: '700',
  },
  labelActiveLight: {
    color: '#2563eb',
    fontWeight: '700',
  },
  labelInactiveDark: {
    color: '#94a3b8',
  },
  labelInactiveLight: {
    color: '#64748b',
  },
  proHintRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 4,
  },
  proHintText: {
    fontSize: 10,
  },
  proHintLink: {
    fontSize: 10,
    color: '#3b82f6',
    fontWeight: '600',
  },
  textMutedDark: {
    color: '#94a3b8',
  },
  textMutedLight: {
    color: '#64748b',
  },
});
