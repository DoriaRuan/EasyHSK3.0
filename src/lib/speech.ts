/**
 * Phát âm tiếng Trung (zh-CN) và tiếng Anh (en-US) bằng Web Speech API.
 */
interface SpeakOptions {
  rate?: number;
  onStart?: () => void;
  onEnd?: () => void;
  onError?: () => void;
}

function speakWithLang(text: string, lang: string, options?: SpeakOptions): boolean {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    options?.onError?.();
    return false;
  }

  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = lang;
    utterance.rate = options?.rate ?? 0.92;

    const targetLower = lang.toLowerCase();
    const prefix = targetLower.split('-')[0];
    const voices = window.speechSynthesis.getVoices();
    const matchedVoice =
      voices.find((v) => v.lang.toLowerCase() === targetLower) ??
      voices.find((v) => v.lang.toLowerCase().startsWith(prefix));
    if (matchedVoice) {
      utterance.voice = matchedVoice;
    }

    utterance.onstart = () => options?.onStart?.();
    utterance.onend = () => options?.onEnd?.();
    utterance.onerror = () => options?.onError?.();

    window.speechSynthesis.speak(utterance);
    return true;
  } catch {
    options?.onError?.();
    return false;
  }
}

export function speakChinese(text: string, options?: SpeakOptions): boolean {
  return speakWithLang(text, 'zh-CN', { rate: options?.rate ?? 0.92, ...options });
}

export function speakEnglish(text: string, options?: SpeakOptions): boolean {
  return speakWithLang(text, 'en-US', { rate: options?.rate ?? 0.95, ...options });
}

export function stopSpeaking(): void {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}
