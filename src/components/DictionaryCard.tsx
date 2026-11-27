import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { DictionaryEntry } from '../types';

interface DictionaryCardProps {
  entry: DictionaryEntry;
  isDark: boolean;
}

export const DictionaryCard: React.FC<DictionaryCardProps> = ({ entry, isDark }) => {
  return (
    <View style={[styles.container, isDark ? styles.cardDark : styles.cardLight]}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.badge}>
          <Text style={styles.badgeText}>📖 DICCIONARIO</Text>
        </View>
        <Text style={[styles.word, isDark ? styles.textDark : styles.textLight]}>
          {entry.word}
        </Text>
        {entry.phonetic && (
          <Text style={[styles.phonetic, isDark ? styles.textMutedDark : styles.textMutedLight]}>
            {entry.phonetic}
          </Text>
        )}
      </View>

      {/* Part of speech & Definition */}
      <View style={styles.meaningSection}>
        <Text style={styles.partOfSpeech}>{entry.partOfSpeech}</Text>
        <View style={styles.definitionRow}>
          <Text style={styles.bullet}>•</Text>
          <View style={styles.defContent}>
            <Text style={[styles.definition, isDark ? styles.textDark : styles.textLight]}>
              {entry.definition}
            </Text>
            {entry.examples && entry.examples.length > 0 && (
              <View style={styles.examplesList}>
                {entry.examples.map((ex, idx) => (
                  <Text key={idx} style={[styles.example, isDark ? styles.textMutedDark : styles.textMutedLight]}>
                    "{ex}"
                  </Text>
                ))}
              </View>
            )}
          </View>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginVertical: 8,
    borderRadius: 10,
    padding: 12,
    borderWidth: 1,
  },
  cardDark: {
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  cardLight: {
    backgroundColor: 'rgba(0, 0, 0, 0.02)',
    borderColor: 'rgba(0, 0, 0, 0.06)',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
    flexWrap: 'wrap',
  },
  badge: {
    backgroundColor: 'rgba(59, 130, 246, 0.15)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  badgeText: {
    fontSize: 9,
    fontWeight: '700',
    color: '#3b82f6',
    letterSpacing: 0.5,
  },
  word: {
    fontSize: 16,
    fontWeight: '700',
  },
  phonetic: {
    fontSize: 12,
    fontStyle: 'italic',
  },
  meaningSection: {
    marginTop: 6,
  },
  partOfSpeech: {
    fontSize: 11,
    fontWeight: '700',
    color: '#8b5cf6',
    textTransform: 'uppercase',
    marginBottom: 4,
  },
  definitionRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
    marginBottom: 4,
  },
  bullet: {
    fontSize: 12,
    color: '#8b5cf6',
    lineHeight: 18,
  },
  defContent: {
    flex: 1,
  },
  definition: {
    fontSize: 12,
    lineHeight: 18,
  },
  examplesList: {
    marginTop: 4,
    gap: 2,
  },
  example: {
    fontSize: 11,
    fontStyle: 'italic',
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
