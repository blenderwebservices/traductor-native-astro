import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

interface ProofreadingCardProps {
  explanation?: string;
  isDark: boolean;
}

export const ProofreadingCard: React.FC<ProofreadingCardProps> = ({ explanation, isDark }) => {
  return (
    <View style={[styles.container, isDark ? styles.cardDark : styles.cardLight]}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.badge}>
          <Text style={styles.badgeText}>✨ CORRECCIÓN Y ESTILO</Text>
        </View>
        <Text style={[styles.title, isDark ? styles.textDark : styles.textLight]}>
          Mismo idioma detectado: texto perfeccionado
        </Text>
      </View>

      {/* Explanation */}
      {explanation && (
        <Text style={[styles.explanation, isDark ? styles.textMutedDark : styles.textMutedLight]}>
          {explanation}
        </Text>
      )}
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
    backgroundColor: 'rgba(16, 185, 129, 0.06)',
    borderColor: 'rgba(16, 185, 129, 0.2)',
  },
  cardLight: {
    backgroundColor: 'rgba(16, 185, 129, 0.04)',
    borderColor: 'rgba(16, 185, 129, 0.15)',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 6,
    flexWrap: 'wrap',
  },
  badge: {
    backgroundColor: 'rgba(16, 185, 129, 0.15)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  badgeText: {
    fontSize: 9,
    fontWeight: '700',
    color: '#10b981',
    letterSpacing: 0.5,
  },
  title: {
    fontSize: 12,
    fontWeight: '600',
  },
  explanation: {
    fontSize: 12,
    lineHeight: 18,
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
