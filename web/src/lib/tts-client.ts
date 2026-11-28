'use client';

import type { AudioScript } from '@/lib/api';
import { fetchTtsAudioBlob } from '@/lib/api';

const ttsObjectUrlCache = new Map<string, string>();

export function buildSpokenScriptText(params: {
  title: string;
  analogy?: string;
  audioScript?: AudioScript;
  fallbackText: string;
}): string {
  const parts: string[] = [];

  if (params.audioScript) {
    if (params.audioScript.intro) {
      parts.push(params.audioScript.intro);
    }
    for (const seg of params.audioScript.segments || []) {
      if (seg.text) {
        parts.push(seg.text);
      }
    }
    if (params.audioScript.outro) {
      parts.push(params.audioScript.outro);
    }
  } else {
    if (params.title) parts.push(params.title);
    if (params.analogy) parts.push(params.analogy);
    if (params.fallbackText) parts.push(params.fallbackText);
  }

  return parts.join(' ').replace(/\s+/g, ' ').trim();
}

export async function getCachedTtsAudioUrl(
  spokenText: string
): Promise<string | null> {
  const key = spokenText.slice(0, 1800).trim();
  if (!key) return null;

  const existing = ttsObjectUrlCache.get(key);
  if (existing) {
    return existing;
  }

  const blob = await fetchTtsAudioBlob(key);
  if (!blob) return null;

  const url = URL.createObjectURL(blob);
  ttsObjectUrlCache.set(key, url);
  return url;
}

export function isWebSpeechAvailable(): boolean {
  return (
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof window.SpeechSynthesisUtterance === 'function'
  );
}

export function stopWebSpeech(): void {
  if (!isWebSpeechAvailable()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // Ignore cancellation errors in restricted browsers
  }
}

export function speakWithWebSpeech(
  text: string,
  options?: {
    rate?: number;
    onStart?: () => void;
    onEnd?: () => void;
    onError?: () => void;
  }
): boolean {
  if (!isWebSpeechAvailable()) return false;
  const clean = text.trim();
  if (!clean) return false;

  try {
    window.speechSynthesis.cancel();
    const utterance = new window.SpeechSynthesisUtterance(clean);
    utterance.lang = 'th-TH';
    utterance.rate = options?.rate ?? 1;

    const voices = window.speechSynthesis.getVoices();
    const thaiVoice = voices.find((v) =>
      v.lang.toLowerCase().startsWith('th')
    );
    if (thaiVoice) {
      utterance.voice = thaiVoice;
    }

    utterance.onstart = () => options?.onStart?.();
    utterance.onend = () => options?.onEnd?.();
    utterance.onerror = () => options?.onError?.();

    window.speechSynthesis.speak(utterance);
    return true;
  } catch {
    return false;
  }
}
