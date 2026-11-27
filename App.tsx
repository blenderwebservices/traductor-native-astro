import React from 'react';
import { View, Text, StyleSheet, useColorScheme } from 'react-native';

export const App: React.FC = () => {
  const isDark = useColorScheme() === 'dark';

  return (
    <View style={[styles.container, isDark ? styles.bgDark : styles.bgLight]}>
      <View style={styles.header}>
        <Text style={[styles.title, isDark ? styles.textDark : styles.textLight]}>
          🌌 Astro Nativo (macOS)
        </Text>
        <Text style={[styles.subtitle, isDark ? styles.textMutedDark : styles.textMutedLight]}>
          Ventana HUD Spotlight en React Native for macOS
        </Text>
      </View>
      <View style={styles.content}>
        <Text style={[styles.info, isDark ? styles.textDark : styles.textLight]}>
          Fase 1: Infraestructura Nativa Cocoa AppKit inicializada.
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
    padding: 20,
    justifyContent: 'space-between',
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.15)',
  },
  bgDark: {
    backgroundColor: 'rgba(15, 23, 42, 0.95)',
  },
  bgLight: {
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
  },
  header: {
    gap: 6,
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
  },
  subtitle: {
    fontSize: 13,
  },
  content: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  info: {
    fontSize: 14,
    fontWeight: '500',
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
