import { EdgeTTS } from '@andresaya/edge-tts';

const DEFAULT_EDGE_VOICE = 'th-TH-PremwadeeNeural';
const DEFAULT_TTS_TIMEOUT_MS = 10000;
const MAX_TTS_CHARS = 1800;

export type EdgeTtsSynthesizer = (text: string, voice: string) => Promise<Uint8Array | null>;

export interface SynthesizeSpeechResult {
  bytes: Uint8Array;
  contentType: 'audio/mpeg';
  engine: 'edge';
}

export interface SynthesizeSpeechOptions {
  text: string;
  voiceName?: string;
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
  options: SynthesizeSpeechOptions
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
 * Generates speech audio using Microsoft Edge TTS only.
 */
export async function synthesizeSpeechAudio(
  options: SynthesizeSpeechOptions
): Promise<SynthesizeSpeechResult | null> {
  const mp3Bytes = await synthesizeEdgeSpeechMp3(options);
  if (!mp3Bytes) return null;

  return {
    bytes: mp3Bytes,
    contentType: 'audio/mpeg',
    engine: 'edge'
  };
}
