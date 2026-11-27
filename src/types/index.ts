export type LanguageCode = 'auto' | 'es' | 'en' | 'fr' | 'de' | 'it' | 'pt' | 'zh' | 'ja' | 'ru';

export interface Language {
  code: LanguageCode;
  name: string;
  nativeName: string;
  flag: string;
}

export type Tone = 'standard' | 'formal' | 'informal' | 'technical' | 'concise';

export interface DictionaryEntry {
  word: string;
  partOfSpeech: string;
  phonetic?: string;
  definition: string;
  examples: string[];
}

export interface ProofreadingCorrection {
  original: string;
  corrected: string;
  reason: string;
}

export interface TranslationResponse {
  translatedText: string;
  detectedLanguage?: string;
  isDictionary?: boolean;
  dictionaryEntry?: DictionaryEntry;
  isProofreading?: boolean;
  proofreadingExplanation?: string;
  isOfflineFallback?: boolean;
}

export interface HistoryItem {
  id: string;
  timestamp: number;
  originalText: string;
  translatedText: string;
  sourceLang: string;
  targetLang: string;
  detectedLang?: string;
  tone: Tone;
  isFavorite: boolean;
  isDictionary?: boolean;
  dictionaryEntry?: DictionaryEntry;
}

export type AIProvider = 'local' | 'gemini' | 'openai';

export interface AppSettings {
  provider: AIProvider;
  geminiApiKey: string;
  geminiModel: string;
  openaiApiKey: string;
  openaiModel: string;
  defaultTargetLang: LanguageCode;
  isTargetPinned: boolean;
  selectedTone: Tone;
  autoSpeak: boolean;
  sourceVoice?: string;
  targetVoice?: string;
  isWindowPinned?: boolean;
  hasCompletedOnboarding?: boolean;
}

export interface VoiceOption {
  name: string;
  lang: string;
  example?: string;
}

export interface OCRResult {
  success: boolean;
  text?: string;
  error?: string;
}
