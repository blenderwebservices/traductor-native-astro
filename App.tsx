import React, { useEffect } from 'react';
import { View, StyleSheet, useColorScheme } from 'react-native';
import { useAstroStore } from './src/store/useAstroStore';
import { TranslatorModal } from './src/components/TranslatorModal';

export const App: React.FC = () => {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';
  const initStore = useAstroStore((state) => state.init);

  useEffect(() => {
    // Inicializar store de forma no bloqueante
    initStore().catch((err) => {
      console.warn('Error inicializando store:', err);
    });
  }, [initStore]);

  return (
    <View style={styles.rootContainer}>
      <TranslatorModal isDark={isDark} />
    </View>
  );
};

const styles = StyleSheet.create({
  rootContainer: {
    flex: 1,
    width: 680,
    height: 480,
    backgroundColor: 'transparent',
  },
});

export default App;
