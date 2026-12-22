export interface SpeechCapabilities {
  ttsSupported: boolean;
  sttSupported: boolean;
}

export function getSpeechCapabilities(): SpeechCapabilities {
  if (typeof window === 'undefined') {
    return { ttsSupported: false, sttSupported: false };
  }
  const ttsSupported = 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';
  const win = window as unknown as Record<string, unknown>;
  const sttSupported = Boolean(win.SpeechRecognition || win.webkitSpeechRecognition);
  return { ttsSupported, sttSupported };
}

const LOCALE_MAP: Record<string, string> = {
  te: 'te-IN',
  hi: 'hi-IN',
  en: 'en-IN',
};

export function speakText(text: string, lang: string, onEnd?: () => void): boolean {
  const { ttsSupported } = getSpeechCapabilities();
  if (!ttsSupported || !text.trim()) return false;
  const targetLocale = LOCALE_MAP[lang] || 'en-IN';
  const voices = window.speechSynthesis.getVoices?.() || [];
  if (voices.length > 0 && lang !== 'en') {
    const hasLangVoice = voices.some((v) => v.lang.toLowerCase().startsWith(lang.toLowerCase()));
    if (!hasLangVoice) {
      // Do not silently substitute an English voice when Telugu/Hindi voice is missing
      return false;
    }
  }
  window.speechSynthesis.cancel();
  const utter = new SpeechSynthesisUtterance(text);
  utter.lang = targetLocale;
  utter.rate = 0.95;
  if (onEnd) utter.onend = onEnd;
  window.speechSynthesis.speak(utter);
  return true;
}

export function stopSpeaking(): void {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

export function pauseSpeaking(): void {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window && window.speechSynthesis.speaking) {
    window.speechSynthesis.pause();
  }
}

export function resumeSpeaking(): void {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window && window.speechSynthesis.paused) {
    window.speechSynthesis.resume();
  }
}

export function isSpeechPaused(): boolean {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return false;
  return Boolean(window.speechSynthesis.paused);
}

export function startSpeechRecognition(
  lang: string,
  onResult: (transcript: string) => void,
  onError: (msg: string) => void,
): (() => void) | null {
  const win = window as unknown as {
    SpeechRecognition?: new () => {
      lang: string;
      interimResults: boolean;
      maxAlternatives: number;
      start: () => void;
      stop: () => void;
      onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
      onerror: ((e: { error: string }) => void) | null;
    };
    webkitSpeechRecognition?: new () => {
      lang: string;
      interimResults: boolean;
      maxAlternatives: number;
      start: () => void;
      stop: () => void;
      onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
      onerror: ((e: { error: string }) => void) | null;
    };
  };

  const Ctor = win.SpeechRecognition || win.webkitSpeechRecognition;
  if (!Ctor) {
    onError('Speech-to-text is not supported in this browser. Please type your response.');
    return null;
  }

  const recognition = new Ctor();
  recognition.lang = LOCALE_MAP[lang] || 'en-IN';
  recognition.interimResults = false;
  recognition.maxAlternatives = 1;
  recognition.onresult = (event) => {
    const transcript = event.results?.[0]?.[0]?.transcript ?? '';
    if (transcript) onResult(transcript);
  };
  recognition.onerror = (event) => {
    if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
      onError('Microphone permission was denied. Allow microphone access in your browser settings or type your question.');
      return;
    }
    onError(`Voice input unavailable (${event.error}). You can continue by typing.`);
  };
  recognition.start();
  return () => recognition.stop();
}
