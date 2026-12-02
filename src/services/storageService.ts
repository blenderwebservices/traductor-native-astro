import AsyncStorage from '@react-native-async-storage/async-storage';
import { AppSettings, HistoryItem } from '../types';

const SETTINGS_KEY = '@astro_translator_settings';
const HISTORY_KEY = '@astro_translator_history';

export const defaultSettings: AppSettings = {
  provider: 'local',
  geminiApiKey: '',
  geminiModel: 'gemini-2.0-flash',
  openaiApiKey: '',
  openaiModel: 'gpt-4o-mini',
  defaultTargetLang: 'es',
  isTargetPinned: false,
  selectedTone: 'standard',
  autoSpeak: false,
  sourceVoice: 'auto',
  targetVoice: 'auto',
  isWindowPinned: false,
  hasCompletedOnboarding: false,
};

// In-memory cache for ultra-fast 0ms synchronous access
let cachedSettings: AppSettings = { ...defaultSettings };
let cachedHistory: HistoryItem[] = [];
let isInitialized = false;

export const storageService = {
  /**
   * Inicializa la caché en memoria desde AsyncStorage.
   * Debe llamarse al inicio del ciclo de vida de la aplicación.
   */
  async init(): Promise<void> {
    if (isInitialized) return;
    try {
      const [settingsJson, historyJson] = await Promise.all([
        AsyncStorage.getItem(SETTINGS_KEY),
        AsyncStorage.getItem(HISTORY_KEY),
      ]);

      if (settingsJson) {
        cachedSettings = { ...defaultSettings, ...JSON.parse(settingsJson) };
      }
      if (historyJson) {
        cachedHistory = JSON.parse(historyJson);
      }
      isInitialized = true;
    } catch (e) {
      console.warn('Error inicializando storageService desde AsyncStorage:', e);
    }
  },

  getSettings(): AppSettings {
    return cachedSettings;
  },

  async saveSettings(settings: AppSettings): Promise<void> {
    cachedSettings = { ...settings };
    try {
      await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    } catch (e) {
      console.warn('Error guardando ajustes en AsyncStorage:', e);
    }
  },

  getHistory(): HistoryItem[] {
    return cachedHistory;
  },

  async addHistory(item: Omit<HistoryItem, 'id' | 'timestamp' | 'isFavorite'>): Promise<HistoryItem> {
    const newItem: HistoryItem = {
      ...item,
      id: `${Date.now()}-${Math.random().toString(36).substring(2, 8)}`,
      timestamp: Date.now(),
      isFavorite: false,
    };

    // Filtrar duplicados recientes que no sean favoritos
    const filtered = cachedHistory.filter((h) => h.originalText !== item.originalText || h.isFavorite);
    cachedHistory = [newItem, ...filtered].slice(0, 50);

    try {
      await AsyncStorage.setItem(HISTORY_KEY, JSON.stringify(cachedHistory));
    } catch (e) {
      console.warn('Error guardando historial en AsyncStorage:', e);
    }

    return newItem;
  },

  async toggleFavorite(id: string): Promise<HistoryItem[]> {
    cachedHistory = cachedHistory.map((item) => {
      if (item.id === id) {
        return { ...item, isFavorite: !item.isFavorite };
      }
      return item;
    });

    try {
      await AsyncStorage.setItem(HISTORY_KEY, JSON.stringify(cachedHistory));
    } catch (e) {
      console.warn('Error guardando favoritos en AsyncStorage:', e);
    }

    return cachedHistory;
  },

  async clearHistory(): Promise<HistoryItem[]> {
    // Conservar solo las traducciones marcadas como favoritas
    cachedHistory = cachedHistory.filter((h) => h.isFavorite);
    try {
      await AsyncStorage.setItem(HISTORY_KEY, JSON.stringify(cachedHistory));
    } catch (e) {
      console.warn('Error limpiando historial en AsyncStorage:', e);
    }
    return cachedHistory;
  },
};
