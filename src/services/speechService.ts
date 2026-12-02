import { SupportedLanguage } from '../types';
import { SUPPORTED_LANGUAGES } from '../data/languages';

// Type definitions for Web Speech API
interface SpeechRecognitionEventLike extends Event {
  results: {
    [index: number]: {
      [index: number]: {
        transcript: string;
        confidence: number;
      };
      isFinal: boolean;
      length: number;
    };
    length: number;
  };
}

interface SpeechRecognitionErrorEventLike extends Event {
  error: string;
  message?: string;
}

interface SpeechRecognitionInstance {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onstart: (() => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
}

declare global {
  interface Window {
    SpeechRecognition?: new () => SpeechRecognitionInstance;
    webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
  }
}

export interface SpeechRecognitionCallbacks {
  onStart: () => void;
  onInterimResult: (transcript: string) => void;
  onFinalResult: (transcript: string) => void;
  onError: (errorMessage: string, errorCode: string) => void;
  onEnd: () => void;
}

export class SpeechService {
  private recognition: SpeechRecognitionInstance | null = null;
  private isListening = false;
  private currentLanguage: SupportedLanguage = 'en';

  public static isSupported(): boolean {
    return typeof window !== 'undefined' && !!(window.SpeechRecognition || window.webkitSpeechRecognition);
  }

  public static isSpeechSynthesisSupported(): boolean {
    return typeof window !== 'undefined' && 'speechSynthesis' in window;
  }

  public getIsListening(): boolean {
    return this.isListening;
  }

  public startListening(
    language: SupportedLanguage,
    callbacks: SpeechRecognitionCallbacks
  ): boolean {
    if (!SpeechService.isSupported()) {
      callbacks.onError(
        'Speech recognition is not supported in this browser. You can type your complaint using the text box below.',
        'NOT_SUPPORTED'
      );
      return false;
    }

    // Stop existing session if active
    this.stopListening();

    try {
      const SpeechRecognitionClass = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!SpeechRecognitionClass) return false;

      this.recognition = new SpeechRecognitionClass();
      this.currentLanguage = language;

      const langInfo = SUPPORTED_LANGUAGES.find((l) => l.code === language);
      this.recognition.lang = langInfo ? langInfo.speechCode : 'en-IN';
      this.recognition.continuous = false; // We capture sentence / phrase turn-by-turn
      this.recognition.interimResults = true;
      this.recognition.maxAlternatives = 1;

      let finalCaptured = '';

      this.recognition.onstart = () => {
        this.isListening = true;
        callbacks.onStart();
      };

      this.recognition.onresult = (event: SpeechRecognitionEventLike) => {
        let interim = '';
        for (let i = 0; i < event.results.length; ++i) {
          const item = event.results[i];
          if (item.isFinal) {
            finalCaptured += item[0].transcript;
          } else {
            interim += item[0].transcript;
          }
        }
        if (interim) {
          callbacks.onInterimResult(finalCaptured + ' ' + interim);
        } else if (finalCaptured) {
          callbacks.onFinalResult(finalCaptured.trim());
        }
      };

      this.recognition.onerror = (event: SpeechRecognitionErrorEventLike) => {
        this.isListening = false;
        let message = 'An error occurred during voice recognition.';
        switch (event.error) {
          case 'not-allowed':
          case 'permission-denied':
            message = 'Microphone permission denied. Please allow microphone access or use text input.';
            break;
          case 'no-speech':
            message = 'No speech was detected. Please tap the mic and speak clearly.';
            break;
          case 'audio-capture':
            message = 'No microphone was found on this device.';
            break;
          case 'network':
            message = 'Speech network connectivity issue. You can continue using text input.';
            break;
          default:
            message = `Speech recognition error (${event.error}). Feel free to type.`;
        }
        callbacks.onError(message, event.error);
      };

      this.recognition.onend = () => {
        this.isListening = false;
        callbacks.onEnd();
      };

      this.recognition.start();
      return true;
    } catch (err: any) {
      this.isListening = false;
      callbacks.onError(err?.message || 'Unable to start speech recognition.', 'EXCEPTION');
      return false;
    }
  }

  public stopListening(): void {
    if (this.recognition && this.isListening) {
      try {
        this.recognition.stop();
      } catch (e) {
        // ignore
      }
    }
    this.isListening = false;
  }

  public speakText(text: string, language: SupportedLanguage, onEnd?: () => void): boolean {
    if (!SpeechService.isSpeechSynthesisSupported()) return false;

    try {
      window.speechSynthesis.cancel(); // Stop prior speech

      const utterance = new SpeechSynthesisUtterance(text);
      const langInfo = SUPPORTED_LANGUAGES.find((l) => l.code === language);
      utterance.lang = langInfo ? langInfo.speechCode : 'en-IN';
      utterance.rate = 0.95; // Slightly slower for clarity
      utterance.pitch = 1.0;

      // Find best available voice if possible
      const voices = window.speechSynthesis.getVoices();
      const targetLang = (langInfo?.speechCode || 'en-IN').toLowerCase();
      const matchedVoice = voices.find(
        (v) => v.lang.toLowerCase() === targetLang || v.lang.toLowerCase().startsWith(language)
      );
      if (matchedVoice) {
        utterance.voice = matchedVoice;
      }

      if (onEnd) {
        utterance.onend = onEnd;
        utterance.onerror = () => onEnd();
      }

      window.speechSynthesis.speak(utterance);
      return true;
    } catch (e) {
      console.warn('SpeechSynthesis error:', e);
      if (onEnd) onEnd();
      return false;
    }
  }

  public cancelSpeech(): void {
    if (SpeechService.isSpeechSynthesisSupported()) {
      try {
        window.speechSynthesis.cancel();
      } catch (e) {
        // ignore
      }
    }
  }
}

export const speechService = new SpeechService();
