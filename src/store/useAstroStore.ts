import { create } from 'zustand';
import { AppSettings, DictionaryEntry, HistoryItem, LanguageCode, Tone } from '../types';
import { aiService } from '../services/aiService';
import { storageService, defaultSettings } from '../services/storageService';
import { AstroNative } from '../native/nativeModules';

interface AstroState {
  sourceText: string;
  translatedText: string;
  sourceLang: LanguageCode;
  targetLang: LanguageCode;
  detectedLang?: LanguageCode;
  tone: Tone;
  isTranslating: boolean;
  isOfflineFallback: boolean;
  isProofreading: boolean;
  proofreadingExplanation?: string;
  dictionaryEntry?: DictionaryEntry;

  settings: AppSettings;
  history: HistoryItem[];
  showSettings: boolean;
  showHistory: boolean;
  hasAccessibility: boolean;
  isWindowPinned: boolean;

  // Actions
  init: () => Promise<void>;
  setSourceText: (text: string) => void;
  setSourceLang: (lang: LanguageCode) => void;
  setTargetLang: (lang: LanguageCode) => void;
  setTone: (tone: Tone) => void;
  setSettings: (settings: AppSettings) => Promise<void>;
  setShowSettings: (show: boolean) => void;
  setShowHistory: (show: boolean) => void;
  setWindowPinned: (pinned: boolean) => void;
  swapLanguages: () => void;
  toggleTargetPin: () => void;
  toggleWindowPin: () => void;
  executeTranslation: (
    text?: string,
    sLang?: LanguageCode,
    tLang?: LanguageCode,
    tTone?: Tone,
    keepExplicitTarget?: boolean
  ) => Promise<void>;
  toggleFavorite: (id: string) => Promise<void>;
  clearHistory: () => Promise<void>;
  autoReplace: () => Promise<boolean>;
}

export const useAstroStore = create<AstroState>((set, get) => ({
  sourceText: '',
  translatedText: '',
  sourceLang: 'auto',
  targetLang: 'es',
  detectedLang: undefined,
  tone: 'standard',
  isTranslating: false,
  isOfflineFallback: false,
  isProofreading: false,
  proofreadingExplanation: undefined,
  dictionaryEntry: undefined,

  settings: defaultSettings,
  history: [],
  showSettings: false,
  showHistory: false,
  hasAccessibility: true,
  isWindowPinned: false,

  init: async () => {
    await storageService.init();
    const settings = storageService.getSettings();
    const history = storageService.getHistory();
    const isPinned = await AstroNative.isWindowPinned();
    const isAccessible = await AstroNative.checkAccessibility();

    set({
      settings,
      history,
      targetLang: settings.defaultTargetLang,
      tone: settings.selectedTone,
      isWindowPinned: isPinned,
      hasAccessibility: isAccessible,
    });
  },

  setSourceText: (sourceText) => set({ sourceText }),
  setSourceLang: (sourceLang) => set({ sourceLang }),
  setTargetLang: (targetLang) => set({ targetLang }),
  setTone: (tone) => set({ tone }),

  setSettings: async (settings) => {
    await storageService.saveSettings(settings);
    set({ settings, targetLang: settings.defaultTargetLang });
  },

  setShowSettings: (showSettings) => set({ showSettings }),
  setShowHistory: (showHistory) => set({ showHistory }),

  setWindowPinned: (isWindowPinned) => {
    AstroNative.setWindowPinned(isWindowPinned);
    set({ isWindowPinned });
  },

  swapLanguages: () => {
    const { sourceLang, targetLang, detectedLang, sourceText } = get();
    const effectiveSource = sourceLang === 'auto' ? (detectedLang || 'es') : sourceLang;
    const newSource = targetLang;
    const newTarget = effectiveSource;

    set({ sourceLang: newSource, targetLang: newTarget });
    if (sourceText.trim()) {
      get().executeTranslation(sourceText, newSource, newTarget);
    }
  },

  toggleTargetPin: () => {
    const { settings } = get();
    const updated = { ...settings, isTargetPinned: !settings.isTargetPinned };
    get().setSettings(updated);
  },

  toggleWindowPin: () => {
    const current = get().isWindowPinned;
    get().setWindowPinned(!current);
  },

  executeTranslation: async (customText, customSource, customTarget, customTone, keepExplicitTarget = false) => {
    const { sourceText, sourceLang, targetLang, tone, settings } = get();
    const textToTranslate = (customText !== undefined ? customText : sourceText).trim();
    const sLang = customSource !== undefined ? customSource : sourceLang;
    const tLang = customTarget !== undefined ? customTarget : targetLang;
    const sTone = customTone !== undefined ? customTone : tone;

    if (!textToTranslate) {
      set({
        translatedText: '',
        dictionaryEntry: undefined,
        isProofreading: false,
        isTranslating: false,
      });
      return;
    }

    set({
      isTranslating: true,
      translatedText: '',
      dictionaryEntry: undefined,
      isProofreading: false,
      proofreadingExplanation: undefined,
    });

    try {
      const result = await aiService.translateStream({
        text: textToTranslate,
        sourceLang: sLang,
        targetLang: tLang,
        tone: sTone,
        settings,
        keepExplicitTarget,
        onChunk: (chunk) => set({ translatedText: chunk }),
        onDetectedLanguage: (detected) => {
          set({ detectedLang: detected });
          // Regla automática es <-> en (solo si el destino no fue fijado ni elegido explícitamente)
          if (!settings.isTargetPinned && !keepExplicitTarget && sLang === 'auto') {
            if (detected === 'es' && tLang !== 'en') {
              set({ targetLang: 'en' });
            } else if (detected !== 'es' && tLang !== 'es') {
              set({ targetLang: 'es' });
            }
          }
        },
      });

      set({
        translatedText: result.translatedText,
        isOfflineFallback: !!result.isOfflineFallback,
        dictionaryEntry: result.dictionaryEntry,
        isProofreading: !!result.isProofreading,
        proofreadingExplanation: result.proofreadingExplanation,
        isTranslating: false,
      });

      // Guardar en historial
      const saved = await storageService.addHistory({
        originalText: textToTranslate,
        translatedText: result.translatedText,
        sourceLang: sLang,
        targetLang: get().targetLang,
        detectedLang: get().detectedLang,
        tone: sTone,
        isDictionary: result.isDictionary,
        dictionaryEntry: result.dictionaryEntry,
      });

      set({ history: storageService.getHistory() });
    } catch (e) {
      console.error('Error ejecutando traducción:', e);
      set({ isTranslating: false });
    }
  },

  toggleFavorite: async (id) => {
    const updated = await storageService.toggleFavorite(id);
    set({ history: updated });
  },

  clearHistory: async () => {
    const updated = await storageService.clearHistory();
    set({ history: updated });
  },

  autoReplace: async () => {
    const { translatedText } = get();
    if (!translatedText.trim()) return false;
    return await AstroNative.replaceActiveSelection(translatedText);
  },
}));
