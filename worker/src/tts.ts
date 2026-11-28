import { EdgeTTS } from '@andresaya/edge-tts';
import type { WorkerEnv } from './env.js';
import { getEnvValue } from './env.js';

const DEFAULT_EDGE_VOICE = 'th-TH-PremwadeeNeural';
const DEFAULT_TTS_MODEL = 'gemini-2.5-flash-preview-tts';
const DEFAULT_TTS_TIMEOUT_MS = 8000;
const MAX_TTS_CHARS = 1800;

export type EdgeTtsSynthesizer = (text: string, voice: string) => Promise<Uint8Array | null>;

export interface SynthesizeSpeechResult {
  bytes: Uint8Array;
  contentType: string;
  engine: 'edge' | 'gemini';
}

/**
 * Wraps raw 16-bit linear PCM bytes in a standard 44-byte RIFF/WAVE header.
 * Pure Uint8Array/DataView implementation for Cloudflare Workers + Node parity.
 */
export function pcm16ToWav(
  pcmBytes: Uint8Array,
  sampleRate = 24000,
  channels = 1,
  bitsPerSample = 16
): Uint8Array {
  const dataLength = pcmBytes.byteLength;
  const wavBuffer = new ArrayBuffer(44 + dataLength);
  const view = new DataView(wavBuffer);
  const out = new Uint8Array(wavBuffer);

  const writeAscii = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i += 1) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  const blockAlign = (channels * bitsPerSample) / 8;
  const byteRate = sampleRate * blockAlign;

  writeAscii(0, 'RIFF');
  view.setUint32(4, 36 + dataLength, true);
  writeAscii(8, 'WAVE');
  writeAscii(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM subchunk size
  view.setUint16(20, 1, true); // AudioFormat = 1 (PCM)
  view.setUint16(22, channels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitsPerSample, true);
  writeAscii(36, 'data');
  view.setUint32(40, dataLength, true);

  out.set(pcmBytes, 44);
  return out;
}

function base64ToUint8Array(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export interface SynthesizeSpeechOptions {
  text: string;
  voiceName?: string;
  env?: WorkerEnv;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
  edgeTtsSynthesize?: EdgeTtsSynthesizer;
}

async function runWithTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error('TTS timeout')), timeoutMs);
      })
    ]);
  } finally {
    if (timer !== undefined) {
      clearTimeout(timer);
    }
  }
}

/**
 * Generates MP3 audio via Microsoft Edge TTS (no API key required).
 * Defaults to th-TH-PremwadeeNeural for natural Thai narration.
 */
export async function synthesizeEdgeSpeechMp3(
  options: Pick<SynthesizeSpeechOptions, 'text' | 'voiceName' | 'timeoutMs' | 'edgeTtsSynthesize'>
): Promise<Uint8Array | null> {
  const trimmed = options.text.trim().slice(0, MAX_TTS_CHARS);
  if (!trimmed) return null;

  const requestedVoice = options.voiceName?.trim();
  const voice = requestedVoice && requestedVoice.includes('-') ? requestedVoice : DEFAULT_EDGE_VOICE;
  const timeoutMs = options.timeoutMs ?? DEFAULT_TTS_TIMEOUT_MS;

  try {
    if (options.edgeTtsSynthesize) {
      const custom = await runWithTimeout(options.edgeTtsSynthesize(trimmed, voice), timeoutMs);
      return custom && custom.byteLength > 0 ? custom : null;
    }

    const tts = new EdgeTTS();
    await runWithTimeout(tts.synthesize(trimmed, voice), timeoutMs);
    const buffer = tts.toBuffer();
    if (!buffer || buffer.byteLength === 0) return null;
    return new Uint8Array(buffer.buffer, buffer.byteOffset, buffer.byteLength);
  } catch {
    return null;
  }
}

/**
 * Generates speech audio using Edge TTS first, then falls back to Gemini TTS if configured.
 * Returns null if all server-side TTS engines fail so callers can fall back to Web Speech API.
 */
export async function synthesizeSpeechAudio(
  options: SynthesizeSpeechOptions
): Promise<SynthesizeSpeechResult | null> {
  if (options.edgeTtsSynthesize || !options.fetchImpl) {
    const mp3Bytes = await synthesizeEdgeSpeechMp3(options);
    if (mp3Bytes) {
      return {
        bytes: mp3Bytes,
        contentType: 'audio/mpeg',
        engine: 'edge'
      };
    }
  }

  const wavBytes = await synthesizeSpeechWav(options);
  if (wavBytes) {
    return {
      bytes: wavBytes,
      contentType: 'audio/wav',
      engine: 'gemini'
    };
  }

  return null;
}

/**
 * Generates WAV audio via Gemini TTS (gemini-2.5-flash-preview-tts).
 * Returns null if GEMINI_API_KEY is unset, timed out, or failed so callers can fall back to Web Speech API.
 */
export async function synthesizeSpeechWav(
  options: SynthesizeSpeechOptions
): Promise<Uint8Array | null> {
  const apiKey = getEnvValue(options.env, 'GEMINI_API_KEY');
  if (!apiKey) return null;

  const trimmed = options.text.trim().slice(0, MAX_TTS_CHARS);
  if (!trimmed) return null;

  const fetchImpl = options.fetchImpl ?? fetch;
  const timeoutMs = options.timeoutMs ?? DEFAULT_TTS_TIMEOUT_MS;
  const voiceName = options.voiceName?.trim() || 'Kore';

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${DEFAULT_TTS_MODEL}:generateContent?key=${encodeURIComponent(
      apiKey
    )}`;

    const res = await fetchImpl(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: `อ่านข้อความภาษาไทยต่อไปนี้ด้วยน้ำเสียงอบอุ่น เป็นกันเอง ชัดเจน และเป็นธรรมชาติ:\n${trimmed}`
              }
            ]
          }
        ],
        generationConfig: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: {
                voiceName
              }
            }
          }
        }
      })
    });

    if (!res.ok) return null;

    const data = (await res.json()) as {
      candidates?: Array<{
        content?: {
          parts?: Array<{
            inlineData?: {
              mimeType?: string;
              data?: string;
            };
          }>;
        };
      }>;
    };

    const inline = data.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data)?.inlineData;
    if (!inline?.data) return null;

    const rawBytes = base64ToUint8Array(inline.data);
    if (inline.mimeType?.toLowerCase().includes('wav')) {
      return rawBytes;
    }

    const rateMatch = inline.mimeType?.match(/rate=(\d+)/i);
    const sampleRate = rateMatch ? Number(rateMatch[1]) : 24000;
    return pcm16ToWav(rawBytes, sampleRate, 1, 16);
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
