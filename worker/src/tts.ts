import type { WorkerEnv } from './env.js';
import { getEnvValue } from './env.js';

const DEFAULT_TTS_MODEL = 'gemini-2.5-flash-preview-tts';
const DEFAULT_TTS_TIMEOUT_MS = 8000;
const MAX_TTS_CHARS = 650;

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
