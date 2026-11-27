import React, { useEffect, useState } from 'react';
import { View, StyleSheet, useColorScheme, ActivityIndicator } from 'react-native';
import { useAstroStore } from './src/store/useAstroStore';
import { TranslatorModal } from './src/components/TranslatorModal';

export const App: React.FC = () => {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';
  const initStore = useAstroStore((state) => state.init);
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    initStore().finally(() => {
      setIsReady(true);
    });
  }, [initStore]);

  if (!isReady) {
    return (
      <View style={[styles.loadingContainer, isDark ? styles.bgDark : styles.bgLight]}>
        <ActivityIndicator size="small" color="#3b82f6" />
      </View>
    );
  }

  return (
    <View style={styles.rootContainer}>
      <TranslatorModal isDark={isDark} />
    </View>
  );
};

const styles = StyleSheet.create({
  rootContainer: {
    width: 680,
    height: 480,
    overflow: 'hidden',
    backgroundColor: 'transparent',
  },
  loadingContainer: {
    width: 680,
    height: 480,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 16,
  },
  bgDark: {
    backgroundColor: '#0f172a',
  },
  bgLight: {
    backgroundColor: '#ffffff',
  },
});

export default App;
