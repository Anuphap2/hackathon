'use client';

import type { AudioScript } from '@/lib/api';
import { fetchTtsAudioBlob } from '@/lib/api';

const ttsDataUrlCache = new Map<string, string>();
const MAX_GET_URL_ENCODED_LEN = 6000;

export interface DialogueTurn {
  text: string;
  speaker?: string;
}

export const SILENT_WAV_DATA_URI =
  'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';

export function buildDialogueTurns(params: {
  title: string;
  analogy?: string;
  audioScript?: AudioScript;
  fallbackText: string;
}): DialogueTurn[] {
  const turns: DialogueTurn[] = [];

  if (params.audioScript) {
    if (params.audioScript.intro?.trim()) {
      turns.push({ text: params.audioScript.intro.trim(), speaker: 'เพื่อนคู่เรียน' });
    }
    for (const seg of params.audioScript.segments || []) {
      if (seg.text?.trim()) {
        turns.push({ text: seg.text.trim(), speaker: seg.speaker });
      }
    }
    if (params.audioScript.outro?.trim()) {
      turns.push({ text: params.audioScript.outro.trim(), speaker: 'เพื่อนคู่เรียน' });
    }
  } else {
    const combined = [params.title, params.analogy, params.fallbackText]
      .filter((s) => Boolean(s && s.trim()))
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (combined) {
      turns.push({ text: combined, speaker: 'เพื่อนคู่เรียน' });
    }
  }

  return turns;
}

export function buildSpokenScriptText(params: {
  title: string;
  analogy?: string;
  audioScript?: AudioScript;
  fallbackText: string;
}): string {
  return buildDialogueTurns(params)
    .map((t) => t.text)
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function buildGetTtsUrl(
  input: string | DialogueTurn[]
): string | null {
  if (Array.isArray(input)) {
    if (input.length === 0) return null;
    if (input.length === 1 && !input[0].speaker) {
      return buildGetTtsUrl(input[0].text);
    }
    const encoded = encodeURIComponent(JSON.stringify(input));
    if (encoded.length > MAX_GET_URL_ENCODED_LEN) return null;
    return `/api/tts?turns=${encoded}`;
  }
  const clean = input.slice(0, 1800).trim();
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
  input: string | DialogueTurn[]
): Promise<string | null> {
  const key = Array.isArray(input)
    ? JSON.stringify(input)
    : input.slice(0, 1800).trim();
  if (!key) return null;

  const existing = ttsDataUrlCache.get(key);
  if (existing) {
    return existing;
  }

  const blob = await fetchTtsAudioBlob(input);
  if (!blob) return null;

  const dataUrl = await blobToDataUrl(blob);
  if (!dataUrl) return null;

  ttsDataUrlCache.set(key, dataUrl);
  return dataUrl;
}
