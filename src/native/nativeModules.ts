import { NativeModules, NativeEventEmitter, EmitterSubscription } from 'react-native';

const { NativeAstroControl, NativeInlineReplacer, NativeVisionOCR, NativeTTS } = NativeModules;

const astroEventEmitter = NativeAstroControl ? new NativeEventEmitter(NativeAstroControl) : null;

export interface VoiceOption {
  name: string;
  lang: string;
  example: string;
}

export interface OCRResult {
  success: boolean;
  text?: string;
  error?: string;
}

export const AstroNative = {
  // --- Window & Visibility Control ---
  showWindow(): void {
    NativeAstroControl?.showWindow();
  },

  hideWindow(): void {
    NativeAstroControl?.hideWindow();
  },

  minimizeWindow(): void {
    NativeAstroControl?.minimizeWindow();
  },

  toggleWindow(): void {
    NativeAstroControl?.toggleWindow();
  },

  setWindowPinned(pinned: boolean): void {
    NativeAstroControl?.setWindowPinned(pinned);
  },

  async isWindowPinned(): Promise<boolean> {
    return (await NativeAstroControl?.isWindowPinned()) ?? false;
  },

  async checkAccessibility(): Promise<boolean> {
    return (await NativeAstroControl?.checkAccessibility()) ?? true;
  },

  openAccessibilityPreferences(): void {
    NativeAstroControl?.openAccessibilityPreferences();
  },

  closeApp(): void {
    NativeAstroControl?.closeApp();
  },

  // --- Contextual Selection & Auto-Replace ---
  async captureActiveSelection(): Promise<string> {
    return (await NativeInlineReplacer?.captureActiveSelection()) ?? '';
  },

  async replaceActiveSelection(text: string): Promise<boolean> {
    return (await NativeInlineReplacer?.replaceActiveSelection(text)) ?? false;
  },

  copyToClipboard(text: string): void {
    NativeInlineReplacer?.copyToClipboard(text);
  },

  async getClipboardText(): Promise<string> {
    return (await NativeInlineReplacer?.getClipboardText()) ?? '';
  },

  // --- Native OCR with Apple Vision (Intel/Apple Silicon) ---
  async triggerScreenOCR(): Promise<OCRResult> {
    try {
      return (await NativeVisionOCR?.captureScreenAreaAndRecognize()) ?? { success: false, error: 'OCR no disponible' };
    } catch (e: any) {
      return { success: false, error: e?.message || 'Error en OCR' };
    }
  },

  // --- Native Speech Synthesizer (NSSpeechSynthesizer) ---
  speakText(text: string, lang = 'es', voiceName?: string): void {
    NativeTTS?.speakText(text, lang, voiceName || '');
  },

  stopSpeaking(): void {
    NativeTTS?.stopSpeaking();
  },

  async getSystemVoices(): Promise<VoiceOption[]> {
    return (await NativeTTS?.getSystemVoices()) ?? [];
  },

  // --- Event Subscriptions ---
  onShowWithText(callback: (data: { text: string; changeCount?: number }) => void): EmitterSubscription | null {
    if (!astroEventEmitter) return null;
    return astroEventEmitter.addListener('onShowWithText', callback);
  },

  onWindowFocus(callback: (data: { text: string; changeCount?: number }) => void): EmitterSubscription | null {
    if (!astroEventEmitter) return null;
    return astroEventEmitter.addListener('onWindowFocus', callback);
  },

  onAccessibilityChanged(callback: (data: { isTrusted: boolean }) => void): EmitterSubscription | null {
    if (!astroEventEmitter) return null;
    return astroEventEmitter.addListener('onAccessibilityChanged', callback);
  },
};

export default AstroNative;
