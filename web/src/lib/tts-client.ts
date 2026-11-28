'use client';

import type { AudioScript } from '@/lib/api';
import { fetchTtsAudioBlob } from '@/lib/api';

const ttsDataUrlCache = new Map<string, string>();
const MAX_GET_URL_ENCODED_LEN = 6000;

export const SILENT_WAV_DATA_URI =
  'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';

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

/**
 * Returns a direct HTTP GET URL for Edge TTS when text fits safely in query string.
 * Using a direct HTTP URL avoids blob: restrictions and preserves user-gesture play() in LINE WebView.
 */
export function buildGetTtsUrl(spokenText: string): string | null {
  const clean = spokenText.slice(0, 1800).trim();
  if (!clean) return null;
  const encoded = encodeURIComponent(clean);
  if (encoded.length > MAX_GET_URL_ENCODED_LEN) return null;
  return `/api/tts?text=${encoded}`;
}

function blobToDataUrl(blob: Blob): Promise<string | null> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      resolve(typeof reader.result === 'string' ? reader.result : null);
    };
    reader.onerror = () => resolve(null);
    reader.readAsDataURL(blob);
  });
}

export async function getCachedTtsAudioUrl(
  spokenText: string
): Promise<string | null> {
  const key = spokenText.slice(0, 1800).trim();
  if (!key) return null;

  const existing = ttsDataUrlCache.get(key);
  if (existing) {
    return existing;
  }

  const blob = await fetchTtsAudioBlob(key);
  if (!blob) return null;

  const dataUrl = await blobToDataUrl(blob);
  if (!dataUrl) return null;

  ttsDataUrlCache.set(key, dataUrl);
  return dataUrl;
}
