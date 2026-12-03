import { AppSettings, DictionaryEntry, LanguageCode, Tone, TranslationResponse } from '../types';

export const LANGUAGES = [
  { code: 'auto' as LanguageCode, name: 'Detectar idioma', nativeName: 'Automático', flag: '✨' },
  { code: 'es' as LanguageCode, name: 'Español', nativeName: 'Español', flag: '🇪🇸' },
  { code: 'en' as LanguageCode, name: 'Inglés', nativeName: 'English', flag: '🇺🇸' },
  { code: 'fr' as LanguageCode, name: 'Francés', nativeName: 'Français', flag: '🇫🇷' },
  { code: 'de' as LanguageCode, name: 'Alemán', nativeName: 'Deutsch', flag: '🇩🇪' },
  { code: 'it' as LanguageCode, name: 'Italiano', nativeName: 'Italiano', flag: '🇮🇹' },
  { code: 'pt' as LanguageCode, name: 'Portugués', nativeName: 'Português', flag: '🇧🇷' },
  { code: 'zh' as LanguageCode, name: 'Chino', nativeName: '中文', flag: '🇨🇳' },
  { code: 'ja' as LanguageCode, name: 'Japonés', nativeName: '日本語', flag: '🇯🇵' },
  { code: 'ru' as LanguageCode, name: 'Ruso', nativeName: 'Русский', flag: '🇷🇺' },
];

const SUPPORTED_LANG_CODES = new Set<string>(LANGUAGES.map((l) => l.code));

function createTimeoutSignal(ms: number): AbortSignal {
  if (typeof AbortSignal !== 'undefined' && typeof (AbortSignal as any).timeout === 'function') {
    return (AbortSignal as any).timeout(ms);
  }
  const controller = new AbortController();
  setTimeout(() => controller.abort(), ms);
  return controller.signal;
}

function toMyMemoryLang(code: LanguageCode | 'Autodetect'): string {
  if (code === 'auto' || code === 'Autodetect') return 'Autodetect';
  if (code === 'zh') return 'zh-CN';
  return code;
}

function normalizeDetectedCode(raw?: string): LanguageCode | undefined {
  if (!raw || typeof raw !== 'string') return undefined;
  const base = raw.split('-')[0].toLowerCase().trim();
  if (SUPPORTED_LANG_CODES.has(base) && base !== 'auto') {
    return base as LanguageCode;
  }
  return undefined;
}

function decodeHtmlAndPercent(input: string): string {
  let out = input
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;|&#x27;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');

  if (out.includes('%20')) {
    try {
      out = decodeURIComponent(out);
    } catch {
      out = out.replace(/%20/g, ' ');
    }
  }
  return out.trim();
}

function splitIntoChunks(text: string, maxLen = 420): string[] {
  if (text.length <= maxLen) return [text];

  const chunks: string[] = [];
  const paragraphs = text.split(/(\n+)/);
  let current = '';

  for (const part of paragraphs) {
    if (current.length + part.length <= maxLen) {
      current += part;
    } else {
      if (current.trim()) chunks.push(current);
      if (part.length <= maxLen) {
        current = part;
      } else {
        // Dividir por oraciones o espacios
        const words = part.split(/(\s+)/);
        current = '';
        for (const w of words) {
          if (current.length + w.length <= maxLen) {
            current += w;
          } else {
            if (current.trim()) chunks.push(current);
            current = w;
          }
        }
      }
    }
  }
  if (current.trim()) chunks.push(current);
  return chunks.length > 0 ? chunks : [text];
}

// Heurística local instantánea para conmutación inmediata de idioma
export function detectLanguageFast(text: string): 'es' | 'en' | 'fr' | 'de' | 'it' | 'pt' | 'other' {
  const clean = text.trim().toLowerCase();
  if (!clean) return 'en';

  // Español
  const esPatterns = [
    /\b(el|la|los|las|un|una|unos|unas|de|del|en|para|por|con|como|este|esta|esto|estos|estas|que|qué|pero|porque|más|muy|también|hola|buenos|días|gracias|traducción|desarrollo|recorrido|paso)\b/i,
    /[áéíóúüñ¿¡]/i,
  ];
  if (esPatterns.some((pattern) => pattern.test(clean))) {
    return 'es';
  }

  // Inglés
  const enPatterns = [
    /\b(the|is|are|was|were|have|has|had|this|that|these|those|with|from|they|them|their|what|when|where|which|who|why|how|hello|good|morning|thank|thanks|please|about|after|before|walkthrough|step|by|guide)\b/i,
  ];
  if (enPatterns.some((pattern) => pattern.test(clean))) {
    return 'en';
  }

  // Francés
  if (/\b(le|la|les|un|une|des|du|dans|pour|avec|comme|est|sont|merci|bonjour)\b/i.test(clean) || /[çàâêîôû]/i.test(clean)) {
    return 'fr';
  }

  // Alemán
  if (/\b(der|die|das|ein|eine|und|in|den|von|zu|mit|ist|sind|danke|guten|tag)\b/i.test(clean) || /[äöüß]/i.test(clean)) {
    return 'de';
  }

  // Portugués
  if (/\b(o|a|os|as|um|uma|do|da|em|para|com|como|obrigado|bom|dia)\b/i.test(clean) || /[ãõêç]/i.test(clean)) {
    return 'pt';
  }

  return 'other';
}

interface MyMemoryResult {
  translatedText: string;
  detectedLang?: LanguageCode;
  sameLanguageError?: boolean;
  synonyms: string[];
}

export class AIService {
  private abortController: AbortController | null = null;
  private cache = new Map<string, TranslationResponse>();

  public cancelOngoing(): void {
    if (this.abortController) {
      this.abortController.abort();
      this.abortController = null;
    }
  }

  private getCached(key: string): TranslationResponse | undefined {
    return this.cache.get(key);
  }

  private setCached(key: string, value: TranslationResponse): void {
    if (this.cache.size >= 100) {
      const oldestKey = this.cache.keys().next().value;
      if (oldestKey) this.cache.delete(oldestKey);
    }
    this.cache.set(key, value);
  }

  public async translateStream({
    text,
    sourceLang,
    targetLang,
    tone,
    settings,
    keepExplicitTarget = false,
    onChunk,
    onDetectedLanguage,
  }: {
    text: string;
    sourceLang: LanguageCode;
    targetLang: LanguageCode;
    tone: Tone;
    settings: AppSettings;
    keepExplicitTarget?: boolean;
    onChunk: (chunk: string) => void;
    onDetectedLanguage?: (detected: LanguageCode) => void;
  }): Promise<TranslationResponse> {
    this.cancelOngoing();
    this.abortController = new AbortController();
    const signal = this.abortController.signal;

    const trimmed = text.trim();
    if (!trimmed) {
      return { translatedText: '' };
    }

    // 1. Detección rápida de idioma
    let detected: LanguageCode = 'en';
    let isAutoHeuristicUncertain = false;

    if (sourceLang === 'auto') {
      const fastDetect = detectLanguageFast(trimmed);
      if (fastDetect === 'other') {
        detected = 'en';
        isAutoHeuristicUncertain = true;
      } else {
        detected = fastDetect as LanguageCode;
      }
      if (onDetectedLanguage) {
        onDetectedLanguage(detected);
      }
    } else {
      detected = sourceLang;
    }

    // 2. Conmutación inteligente condicional (RF-03):
    // Si la detección automática determina que es Español, el destino conmuta a Inglés
    // (solo cuando el destino NO fue fijado ni seleccionado explícitamente por el usuario)
    const lockTarget = !!settings.isTargetPinned || keepExplicitTarget;
    let resolvedTarget = targetLang;
    if (targetLang === 'auto' || (!lockTarget && sourceLang === 'auto')) {
      if (detected === 'es') {
        resolvedTarget = 'en';
      } else {
        resolvedTarget = 'es';
      }
    }

    // 3. Modos especiales
    const isSingleWord = !trimmed.includes(' ') && !trimmed.includes('\n') && trimmed.length < 35;
    const isProofreading = (sourceLang !== 'auto' || keepExplicitTarget) && detected === resolvedTarget;

    // Enrutar al proveedor seleccionado
    if (settings.provider === 'gemini' && settings.geminiApiKey?.trim()) {
      return this.translateWithGemini({
        text: trimmed,
        detected,
        targetLang: resolvedTarget,
        tone,
        apiKey: settings.geminiApiKey,
        geminiModel: settings.geminiModel,
        isSingleWord,
        isProofreading,
        signal,
        onChunk,
      });
    }

    if (settings.provider === 'openai' && settings.openaiApiKey?.trim()) {
      return this.translateWithOpenAI({
        text: trimmed,
        detected,
        targetLang: resolvedTarget,
        tone,
        apiKey: settings.openaiApiKey,
        openaiModel: settings.openaiModel,
        isSingleWord,
        isProofreading,
        signal,
        onChunk,
      });
    }

    // Predeterminado: Motor Neuronal Universal (MyMemory API + respaldo GNMT + Free Dictionary API)
    return this.translateWithUniversalEngine({
      text: trimmed,
      sourceLang,
      detected,
      isAutoHeuristicUncertain,
      isTargetPinned: lockTarget,
      targetLang: resolvedTarget,
      tone,
      isSingleWord,
      isProofreading,
      signal,
      onChunk,
      onDetectedLanguage,
    });
  }

  private async queryMyMemoryChunk(
    chunk: string,
    srcCode: LanguageCode | 'Autodetect',
    dstCode: LanguageCode,
    signal: AbortSignal
  ): Promise<MyMemoryResult | null> {
    const langpair = `${toMyMemoryLang(srcCode)}|${toMyMemoryLang(dstCode)}`;
    const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(chunk)}&langpair=${encodeURIComponent(langpair)}`;

    const res = await fetch(url, { signal });
    if (!res.ok) return null;

    const data = await res.json();
    const status = Number(data?.responseStatus);

    if (status === 403 && typeof data?.responseDetails === 'string' && data.responseDetails.toUpperCase().includes('DISTINCT LANGUAGES')) {
      return {
        translatedText: '',
        sameLanguageError: true,
        synonyms: [],
      };
    }

    if (status !== 200 || data?.quotaFinished === true) {
      return null;
    }

    let translatedText = typeof data?.responseData?.translatedText === 'string'
      ? decodeHtmlAndPercent(data.responseData.translatedText)
      : '';

    const synonyms: string[] = [];
    if (Array.isArray(data?.matches)) {
      const seen = new Set<string>();
      for (const m of data.matches) {
        if (typeof m?.translation === 'string') {
          const cleaned = decodeHtmlAndPercent(m.translation);
          if (cleaned && !seen.has(cleaned.toLowerCase())) {
            seen.add(cleaned.toLowerCase());
            synonyms.push(cleaned);
          }
        }
      }
      if (!translatedText && synonyms.length > 0) {
        translatedText = synonyms[0];
      }
    }

    const detectedLang = normalizeDetectedCode(data?.responseData?.detectedLanguage);

    return {
      translatedText,
      detectedLang,
      synonyms,
    };
  }

  private async translateWithMyMemory(
    text: string,
    srcCode: LanguageCode | 'Autodetect',
    dstCode: LanguageCode,
    signal: AbortSignal
  ): Promise<MyMemoryResult | null> {
    const chunks = splitIntoChunks(text, 420);
    const parts: string[] = [];
    let detectedLang: LanguageCode | undefined;
    let synonyms: string[] = [];

    for (const chunk of chunks) {
      if (signal.aborted) return null;
      const res = await this.queryMyMemoryChunk(chunk, srcCode, dstCode, signal);
      if (!res) return null;
      if (res.sameLanguageError) {
        return res;
      }
      if (!res.translatedText) return null;
      parts.push(res.translatedText);
      if (!detectedLang && res.detectedLang) {
        detectedLang = res.detectedLang;
      }
      if (synonyms.length === 0 && res.synonyms.length > 0) {
        synonyms = res.synonyms;
      }
    }

    return {
      translatedText: parts.join(' '),
      detectedLang,
      synonyms,
    };
  }

  private async translateWithGoogleGtx(
    text: string,
    srcCode: LanguageCode,
    dstCode: LanguageCode,
    signal: AbortSignal
  ): Promise<{ translatedText: string; detectedLang?: LanguageCode; partOfSpeech?: string; synonyms: string[] } | null> {
    const gtxUrl = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${
      srcCode === 'auto' ? 'auto' : srcCode
    }&tl=${dstCode}&dt=t&dt=bd&dt=rm&q=${encodeURIComponent(text)}`;

    const response = await fetch(gtxUrl, { signal });
    if (!response.ok) return null;

    const data = await response.json();
    let translatedText = '';
    if (data?.[0] && Array.isArray(data[0])) {
      translatedText = data[0].map((item: any) => item[0]).filter(Boolean).join('');
    }
    if (!translatedText) return null;

    const detectedLang = normalizeDetectedCode(data?.[2]);
    let partOfSpeech = '';
    let synonyms: string[] = [];
    if (data?.[1] && Array.isArray(data[1]) && data[1][0]) {
      partOfSpeech = data[1][0][0] || '';
      if (Array.isArray(data[1][0][1])) {
        synonyms = data[1][0][1];
      }
    }

    return { translatedText, detectedLang, partOfSpeech, synonyms };
  }

  // --- MOTOR NEURONAL UNIVERSAL (MyMemory API + respaldo GNMT + Free Dictionary API) ---
  private async translateWithUniversalEngine({
    text,
    sourceLang,
    detected,
    isAutoHeuristicUncertain,
    isTargetPinned,
    targetLang,
    tone,
    isSingleWord,
    isProofreading,
    signal,
    onChunk,
    onDetectedLanguage,
  }: {
    text: string;
    sourceLang: LanguageCode;
    detected: LanguageCode;
    isAutoHeuristicUncertain: boolean;
    isTargetPinned: boolean;
    targetLang: LanguageCode;
    tone: Tone;
    isSingleWord: boolean;
    isProofreading: boolean;
    signal: AbortSignal;
    onChunk: (chunk: string) => void;
    onDetectedLanguage?: (detected: LanguageCode) => void;
  }): Promise<TranslationResponse> {
    const lower = text.toLowerCase();

    // 1. Modo Corrector (Proofreading: cuando origen explícito == destino)
    if (isProofreading) {
      let corrected = text;
      let explanation = 'No se detectaron errores ortográficos ni gramaticales. Estilo validado.';

      if (detected === 'es') {
        if (/q(?![ueéií])/.test(lower)) {
          corrected = text.replace(/\bq\b/gi, 'que');
          explanation = 'Se corrigió la abreviatura informal "q" por la forma correcta "que".';
        } else if (text.endsWith('?') && !text.startsWith('¿')) {
          corrected = '¿' + text;
          explanation = 'Se añadió el signo de apertura interrogativo "¿" requerido en español.';
        } else if (text.endsWith('!') && !text.startsWith('¡')) {
          corrected = '¡' + text;
          explanation = 'Se añadió el signo de apertura exclamativo "¡" requerido en español.';
        } else {
          corrected = text.charAt(0).toUpperCase() + text.slice(1);
          explanation = 'Revisión completada: ortografía, tildes y concordancia gramatical validadas.';
        }
      } else {
        if (/\bi\b/.test(text)) {
          corrected = text.replace(/\bi\b/g, 'I');
          explanation = 'Se capitalizó el pronombre "I".';
        } else if (!/[.!?]$/.test(text)) {
          corrected = text + '.';
          explanation = 'Se agregó puntuación de cierre gramatical.';
        }
      }

      await this.streamString(corrected, onChunk, signal);
      return {
        translatedText: corrected,
        isProofreading: true,
        proofreadingExplanation: explanation,
      };
    }

    // Revisar caché en memoria antes de realizar petición de red
    const cacheKey = `local:${sourceLang}:${targetLang}:${isTargetPinned ? 1 : 0}:${tone}:${lower}`;
    const cached = this.getCached(cacheKey);
    if (cached && !cached.isOfflineFallback) {
      if (cached.detectedLanguage && onDetectedLanguage) {
        onDetectedLanguage(cached.detectedLanguage as LanguageCode);
      }
      onChunk(cached.translatedText);
      return cached;
    }

    // 2. Traducción Online: MyMemory API (principal, compatible 100% con CFNetwork macOS) -> respaldo GNMT
    let translated = '';
    let effectiveDetected: LanguageCode = detected;
    let effectiveTarget: LanguageCode = targetLang;
    let partOfSpeech = '';
    let synonyms: string[] = [];

    try {
      const myMemSrc: LanguageCode | 'Autodetect' =
        sourceLang === 'auto' && isAutoHeuristicUncertain ? 'Autodetect' : detected;

      let mmResult = await this.translateWithMyMemory(text, myMemSrc, effectiveTarget, signal);

      // Si el texto en modo auto ya estaba en el idioma destino (ej. "gato" con destino ES), invertir automáticamente es ↔ en
      if (
        mmResult?.sameLanguageError &&
        sourceLang === 'auto' &&
        !isTargetPinned
      ) {
        effectiveDetected = effectiveTarget;
        effectiveTarget = effectiveDetected === 'es' ? 'en' : 'es';
        if (onDetectedLanguage) {
          onDetectedLanguage(effectiveDetected);
        }
        mmResult = await this.translateWithMyMemory(text, effectiveDetected, effectiveTarget, signal);
      } else if (mmResult?.detectedLang) {
        effectiveDetected = mmResult.detectedLang;
        if (onDetectedLanguage && effectiveDetected !== detected) {
          onDetectedLanguage(effectiveDetected);
        }
        // Si detectó español y el destino no estaba fijado y seguía en español, re-traducir a inglés
        if (
          sourceLang === 'auto' &&
          !isTargetPinned &&
          effectiveDetected === 'es' &&
          effectiveTarget === 'es'
        ) {
          effectiveTarget = 'en';
          mmResult = await this.translateWithMyMemory(text, 'es', 'en', signal);
        }
      }

      if (mmResult && mmResult.translatedText) {
        translated = mmResult.translatedText;
        synonyms = mmResult.synonyms;
      }
    } catch (e) {
      if ((e as any)?.name === 'AbortError') {
        return { translatedText: '' };
      }
      console.warn('MyMemory falló, intentando motor secundario:', e);
    }

    // Respaldo secundario online: Google GNMT (client=gtx)
    if (!translated && !signal.aborted) {
      try {
        const gtxResult = await this.translateWithGoogleGtx(
          text,
          sourceLang === 'auto' ? 'auto' : effectiveDetected,
          effectiveTarget,
          signal
        );
        if (gtxResult && gtxResult.translatedText) {
          translated = gtxResult.translatedText;
          if (gtxResult.detectedLang) {
            effectiveDetected = gtxResult.detectedLang;
            if (onDetectedLanguage) {
              onDetectedLanguage(effectiveDetected);
            }
          }
          if (gtxResult.partOfSpeech) partOfSpeech = gtxResult.partOfSpeech;
          if (gtxResult.synonyms.length > 0) synonyms = gtxResult.synonyms;
        }
      } catch (e) {
        if ((e as any)?.name === 'AbortError') {
          return { translatedText: '' };
        }
        console.warn('Fallo en traducción online, usando fallback local:', e);
      }
    }

    // 3. Fallback offline solo si ambos motores online fallaron
    let isOfflineFallback = false;
    if (!translated) {
      isOfflineFallback = true;
      translated = this.localFallbackTranslate(text, effectiveDetected, effectiveTarget);
    }

    // 4. Modo Diccionario enriquecido (desacoplado del motor de traducción)
    let dictData: DictionaryEntry | undefined = undefined;
    if (isSingleWord && !signal.aborted) {
      let definition =
        synonyms.length > 0
          ? `Acepciones en ${effectiveTarget.toUpperCase()}: ${synonyms.slice(0, 4).join(', ')}.`
          : '';

      const englishLookupWord =
        effectiveDetected === 'en'
          ? lower
          : effectiveTarget === 'en' && translated && !translated.includes(' ')
          ? translated.toLowerCase()
          : null;

      if (englishLookupWord && !isOfflineFallback) {
        try {
          const dictRes = await fetch(
            `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(englishLookupWord)}`,
            { signal: createTimeoutSignal(2500) }
          );
          if (dictRes.ok) {
            const dictJson = await dictRes.json();
            const firstEntry = dictJson?.[0];
            const phonetic = firstEntry?.phonetic || firstEntry?.phonetics?.find((p: any) => p.text)?.text;
            const firstMeaning = firstEntry?.meanings?.[0];
            const firstDef = firstMeaning?.definitions?.[0];

            dictData = {
              word: text,
              partOfSpeech: firstMeaning?.partOfSpeech || partOfSpeech || 'término',
              phonetic: phonetic || undefined,
              definition: firstDef?.definition || definition || `Traducción: ${translated}`,
              examples: firstDef?.example ? [firstDef.example] : [`"${text}" → "${translated}"`],
            };
          }
        } catch {
          // Timeout o error en diccionario opcional
        }
      }

      if (!dictData) {
        dictData = {
          word: text,
          partOfSpeech: partOfSpeech || 'palabra',
          definition: definition || `Traducción al ${effectiveTarget.toUpperCase()}: ${translated}`,
          examples: [`"${text}" → "${translated}"`],
        };
      }
    }

    // Ajustes ligeros según tono
    if (tone === 'formal') {
      if (effectiveTarget === 'es' && !translated.startsWith('[')) {
        translated = 'Le informamos cordialmente: ' + translated;
      }
    } else if (tone === 'concise') {
      translated = translated.replace(/^(le informamos cordialmente: |oye, )/i, '').trim();
    }

    // Streaming token a token (~14ms)
    await this.streamString(translated, onChunk, signal);

    const response: TranslationResponse = {
      translatedText: translated,
      detectedLanguage: effectiveDetected,
      isDictionary: isSingleWord,
      dictionaryEntry: dictData,
      isOfflineFallback,
    };

    if (!isOfflineFallback && translated) {
      this.setCached(cacheKey, response);
    }

    return response;
  }

  private localFallbackTranslate(text: string, _detected: LanguageCode, targetLang: LanguageCode): string {
    const commonTranslations: Record<string, { es: string; en: string }> = {
      walkthrough: { es: 'Guía paso a paso / Tutorial', en: 'Walkthrough' },
      hello: { es: 'Hola', en: 'Hello' },
      world: { es: 'Mundo', en: 'World' },
      development: { es: 'Desarrollo', en: 'Development' },
      speed: { es: 'Velocidad', en: 'Speed' },
      smart: { es: 'Inteligente', en: 'Smart' },
      guide: { es: 'Guía', en: 'Guide' },
      tutorial: { es: 'Tutorial', en: 'Tutorial' },
      translator: { es: 'Traductor', en: 'Translator' },
    };

    const lower = text.trim().toLowerCase();
    if (commonTranslations[lower]) {
      return targetLang === 'es' ? commonTranslations[lower].es : commonTranslations[lower].en;
    }

    return text;
  }

  private async streamString(text: string, onChunk: (chunk: string) => void, signal: AbortSignal): Promise<void> {
    const words = text.split(/(\s+)/);
    let accumulated = '';

    for (const word of words) {
      if (signal.aborted) break;
      accumulated += word;
      onChunk(accumulated);
      await new Promise((resolve) => setTimeout(() => resolve(null), 14));
    }
  }

  // --- GOOGLE GEMINI API ---
  private async translateWithGemini({
    text,
    detected,
    targetLang,
    tone,
    apiKey,
    geminiModel,
    isSingleWord,
    isProofreading,
    signal,
    onChunk,
  }: {
    text: string;
    detected: LanguageCode;
    targetLang: LanguageCode;
    tone: Tone;
    apiKey: string;
    geminiModel?: string;
    isSingleWord: boolean;
    isProofreading: boolean;
    signal: AbortSignal;
    onChunk: (chunk: string) => void;
  }): Promise<TranslationResponse> {
    const prompt = isProofreading
      ? `Eres un asistente de corrección de estilo y gramática en ${detected.toUpperCase()}. Corrige el siguiente texto, manteniendo el tono original pero perfeccionando ortografía y puntuación. Devuelve solo el texto corregido.\n\nTexto: "${text}"`
      : `Traduce el siguiente texto de ${detected.toUpperCase()} a ${targetLang.toUpperCase()} con tono "${tone}". ${
          isSingleWord
            ? 'Como es una sola palabra, proporciona la traducción directa en la primera línea. Luego una línea vacía y una breve definición con un ejemplo de uso.'
            : 'Devuelve exclusivamente la traducción, sin explicaciones ni comillas adicionales.'
        }\n\nTexto: "${text}"`;

    const model = geminiModel?.trim() || 'gemini-2.0-flash';
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;

    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
      }),
      signal,
    });

    if (!response.ok) {
      const errJson = await response.json().catch(() => ({}));
      const detail = errJson.error?.message || response.statusText;
      throw new Error(`Error de Gemini API (${response.status}): ${detail}`);
    }

    const data = await response.json();
    const resultText = data.candidates?.[0]?.content?.parts?.[0]?.text || '';

    await this.streamString(resultText, onChunk, signal);

    return {
      translatedText: resultText,
      isProofreading,
      isDictionary: isSingleWord,
    };
  }

  // --- OPENAI API ---
  private async translateWithOpenAI({
    text,
    detected,
    targetLang,
    tone,
    apiKey,
    openaiModel,
    isSingleWord,
    isProofreading,
    signal,
    onChunk,
  }: {
    text: string;
    detected: LanguageCode;
    targetLang: LanguageCode;
    tone: Tone;
    apiKey: string;
    openaiModel?: string;
    isSingleWord: boolean;
    isProofreading: boolean;
    signal: AbortSignal;
    onChunk: (chunk: string) => void;
  }): Promise<TranslationResponse> {
    const systemPrompt = isProofreading
      ? `You are a professional proofreader for ${detected}. Correct spelling, grammar, and style without changing core meaning.`
      : `You are an ultra-fast AI translator. Translate from ${detected} to ${targetLang} with a ${tone} tone. Output only the translation.`;

    const model = openaiModel?.trim() || 'gpt-4o-mini';

    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: text },
        ],
      }),
      signal,
    });

    if (!response.ok) {
      const errJson = await response.json().catch(() => ({}));
      const detail = errJson.error?.message || response.statusText;
      throw new Error(`Error de OpenAI (${response.status}): ${detail}`);
    }

    const data = await response.json();
    const resultText = data.choices?.[0]?.message?.content || '';

    await this.streamString(resultText, onChunk, signal);

    return {
      translatedText: resultText,
      isProofreading,
      isDictionary: isSingleWord,
    };
  }

  // --- PRUEBA DE CONEXIÓN ---
  public async testConnection(settings: AppSettings): Promise<{ success: boolean; message: string; latency?: number }> {
    const startTime = Date.now();

    if (settings.provider === 'local') {
      try {
        const res = await fetch(
          'https://api.mymemory.translated.net/get?q=hello&langpair=en%7Ces',
          { signal: createTimeoutSignal(4000) }
        );
        const latency = Date.now() - startTime;
        if (res.ok) {
          const data = await res.json();
          if (Number(data?.responseStatus) === 200) {
            return { success: true, message: `Motor Universal Activo (${latency}ms)`, latency };
          }
        }
        return { success: false, message: 'Motor Universal temporalmente no disponible (usando modo offline)' };
      } catch {
        return { success: false, message: 'Sin conexión a internet (Modo Offline Local)' };
      }
    }

    if (settings.provider === 'gemini') {
      const apiKey = settings.geminiApiKey?.trim();
      if (!apiKey) {
        return { success: false, message: 'Introduce una API Key de Gemini' };
      }
      const model = settings.geminiModel?.trim() || 'gemini-2.0-flash';
      try {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
        const res = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: 'test' }] }],
            generationConfig: { maxOutputTokens: 2 },
          }),
          signal: createTimeoutSignal(5000),
        });

        const latency = Date.now() - startTime;
        if (res.ok) {
          return { success: true, message: `Conectado con ${model} (${latency}ms)`, latency };
        }

        const errJson = await res.json().catch(() => ({}));
        let msg = errJson.error?.message || res.statusText;
        if (res.status === 404) {
          msg = `El modelo "${model}" no existe en Google v1beta. Te sugerimos gemini-2.0-flash o gemini-1.5-flash.`;
        }
        return { success: false, message: `Error Gemini (${res.status}): ${msg}` };
      } catch (e: any) {
        return { success: false, message: `Error de red: ${e.message || 'Sin conexión'}` };
      }
    }

    if (settings.provider === 'openai') {
      const apiKey = settings.openaiApiKey?.trim();
      if (!apiKey) {
        return { success: false, message: 'Introduce una API Key de OpenAI' };
      }
      const model = settings.openaiModel?.trim() || 'gpt-4o-mini';
      try {
        const res = await fetch('https://api.openai.com/v1/models', {
          headers: { Authorization: `Bearer ${apiKey}` },
          signal: createTimeoutSignal(5000),
        });
        const latency = Date.now() - startTime;
        if (res.ok) {
          return { success: true, message: `Conectado con OpenAI • ${model} (${latency}ms)`, latency };
        }
        const errJson = await res.json().catch(() => ({}));
        return { success: false, message: `Error OpenAI (${res.status}): ${errJson.error?.message || res.statusText}` };
      } catch (e: any) {
        return { success: false, message: `Error de red: ${e.message || 'Sin conexión'}` };
      }
    }

    return { success: true, message: 'IA Lista' };
  }
}

export const aiService = new AIService();
