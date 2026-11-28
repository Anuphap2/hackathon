import { EdgeTTS } from '@andresaya/edge-tts';

const DEFAULT_EDGE_VOICE = 'th-TH-PremwadeeNeural';
const EXPERT_EDGE_VOICE = 'th-TH-NiwatNeural';
const DEFAULT_TTS_TIMEOUT_MS = 12000;
const MAX_TTS_CHARS = 1800;

export interface DialogueTurn {
  text: string;
  speaker?: string;
}

export function normalizeThaiTtsText(raw: string): string {
  return raw
    .replace(/[\r\n]+/g, ' ')
    .replace(/[•·|—–/]+/g, ', ')
    .replace(/\s*[:;]\s*/g, ', ')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

export function resolveEdgeVoiceForSpeaker(speaker?: string, explicitVoice?: string): string {
  const requested = explicitVoice?.trim();
  if (requested && requested.includes('-')) return requested;
  if (speaker && speaker.includes('ผู้เชี่ยวชาญ')) return EXPERT_EDGE_VOICE;
  return DEFAULT_EDGE_VOICE;
}

export type EdgeTtsSynthesizer = (text: string, voice: string) => Promise<Uint8Array | null>;

export interface SynthesizeSpeechResult {
  bytes: Uint8Array;
  contentType: 'audio/mpeg';
  engine: 'edge' | 'google_translate';
}

export interface SynthesizeSpeechOutcome {
  result: SynthesizeSpeechResult | null;
  error?: string;
}

export interface SynthesizeSpeechOptions {
  text: string;
  voiceName?: string;
  timeoutMs?: number;
  edgeTtsSynthesize?: EdgeTtsSynthesizer;
  fetchImpl?: typeof fetch;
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

export async function synthesizeEdgeSpeechMp3WithReason(
  options: SynthesizeSpeechOptions
): Promise<{ bytes: Uint8Array | null; error?: string }> {
  const trimmed = normalizeThaiTtsText(options.text).slice(0, MAX_TTS_CHARS);
  if (!trimmed) return { bytes: null, error: 'empty_text' };

  const requestedVoice = options.voiceName?.trim();
  const voice = requestedVoice && requestedVoice.includes('-') ? requestedVoice : DEFAULT_EDGE_VOICE;
  const timeoutMs = options.timeoutMs ?? DEFAULT_TTS_TIMEOUT_MS;

  try {
    if (options.edgeTtsSynthesize) {
      const custom = await runWithTimeout(options.edgeTtsSynthesize(trimmed, voice), timeoutMs);
      return custom && custom.byteLength > 0
        ? { bytes: custom }
        : { bytes: null, error: 'empty_audio' };
    }

    const tts = new EdgeTTS();
    await runWithTimeout(tts.synthesize(trimmed, voice), timeoutMs);
    const buffer = tts.toBuffer();
    if (!buffer || buffer.byteLength === 0) {
      return { bytes: null, error: 'empty_audio' };
    }
    return { bytes: new Uint8Array(buffer.buffer, buffer.byteOffset, buffer.byteLength) };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error('[sparkstep-tts] EdgeTTS error:', message);
    return { bytes: null, error: message };
  }
}

/**
 * Generates MP3 audio via Microsoft Edge TTS (no API key required).
 * Defaults to th-TH-PremwadeeNeural for natural Thai narration.
 */
export async function synthesizeEdgeSpeechMp3(
  options: SynthesizeSpeechOptions
): Promise<Uint8Array | null> {
  const { bytes } = await synthesizeEdgeSpeechMp3WithReason(options);
  return bytes;
}

function splitTextChunks(text: string, maxLen = 180): string[] {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  if (clean.length <= maxLen) return [clean];

  const chunks: string[] = [];
  let remaining = clean;
  while (remaining.length > maxLen) {
    let cut = remaining.lastIndexOf(' ', maxLen);
    if (cut < Math.floor(maxLen * 0.4)) {
      cut = maxLen;
    }
    chunks.push(remaining.slice(0, cut).trim());
    remaining = remaining.slice(cut).trim();
  }
  if (remaining) {
    chunks.push(remaining);
  }
  return chunks.filter(Boolean);
}

/**
 * Free HTTPS fallback via Google Translate TTS (tl=th) when Edge TTS WebSocket is blocked on serverless IPs.
 */
export async function synthesizeGoogleTranslateMp3(
  options: Pick<SynthesizeSpeechOptions, 'text' | 'timeoutMs' | 'fetchImpl'>
): Promise<{ bytes: Uint8Array | null; error?: string }> {
  const trimmed = options.text.trim().slice(0, MAX_TTS_CHARS);
  if (!trimmed) return { bytes: null, error: 'empty_text' };

  const chunks = splitTextChunks(trimmed, 180);
  if (chunks.length === 0) return { bytes: null, error: 'empty_text' };

  const fetchImpl = options.fetchImpl ?? fetch;
  const timeoutMs = options.timeoutMs ?? DEFAULT_TTS_TIMEOUT_MS;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const buffers: Uint8Array[] = [];
    for (const chunk of chunks) {
      const url = `https://translate.google.com/translate_tts?ie=UTF-8&q=${encodeURIComponent(
        chunk
      )}&tl=th&client=tw-ob`;
      const res = await fetchImpl(url, {
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'
        },
        signal: controller.signal
      });
      if (!res.ok) {
        return { bytes: null, error: `google_tts_http_${res.status}` };
      }
      const arr = new Uint8Array(await res.arrayBuffer());
      if (arr.byteLength === 0) {
        return { bytes: null, error: 'google_tts_empty' };
      }
      buffers.push(arr);
    }

    const totalLen = buffers.reduce((sum, b) => sum + b.byteLength, 0);
    const merged = new Uint8Array(totalLen);
    let offset = 0;
    for (const b of buffers) {
      merged.set(b, offset);
      offset += b.byteLength;
    }
    return { bytes: merged };
  } catch (err) {
    return { bytes: null, error: err instanceof Error ? err.message : String(err) };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Generates speech audio using Microsoft Edge TTS first, with free Google Translate TTS fallback.
 */
export async function synthesizeSpeechAudio(
  options: SynthesizeSpeechOptions
): Promise<SynthesizeSpeechResult | null> {
  const { result } = await synthesizeSpeechAudioWithReason(options);
  return result;
}

export async function synthesizeSpeechAudioWithReason(
  options: SynthesizeSpeechOptions
): Promise<SynthesizeSpeechOutcome> {
  const edge = await synthesizeEdgeSpeechMp3WithReason(options);
  if (edge.bytes) {
    return {
      result: {
        bytes: edge.bytes,
        contentType: 'audio/mpeg',
        engine: 'edge'
      }
    };
  }

  const google = await synthesizeGoogleTranslateMp3(options);
  if (google.bytes) {
    return {
      result: {
        bytes: google.bytes,
        contentType: 'audio/mpeg',
        engine: 'google_translate'
      }
    };
  }

  return {
    result: null,
    error: [edge.error ? `edge:${edge.error}` : null, google.error ? `google:${google.error}` : null]
      .filter(Boolean)
      .join(' | ')
  };
}

function concatUint8Arrays(chunks: Uint8Array[]): Uint8Array {
  const totalLen = chunks.reduce((sum, b) => sum + b.byteLength, 0);
  const merged = new Uint8Array(totalLen);
  let offset = 0;
  for (const b of chunks) {
    merged.set(b, offset);
    offset += b.byteLength;
  }
  return merged;
}

/**
 * Synthesizes multi-speaker dialogue turns into a single seamless MP3 stream.
 * Uses th-TH-PremwadeeNeural for เพื่อนคู่เรียน and th-TH-NiwatNeural for ผู้เชี่ยวชาญ.
 */
export async function synthesizeDialogueAudioWithReason(options: {
  turns: DialogueTurn[];
  timeoutMs?: number;
  edgeTtsSynthesize?: EdgeTtsSynthesizer;
  fetchImpl?: typeof fetch;
}): Promise<SynthesizeSpeechOutcome> {
  const cleanTurns = options.turns
    .map((t) => ({
      text: normalizeThaiTtsText(t.text).slice(0, 600),
      speaker: t.speaker
    }))
    .filter((t) => t.text.length > 0)
    .slice(0, 12);

  if (cleanTurns.length === 0) {
    return { result: null, error: 'empty_turns' };
  }

  const results = await Promise.all(
    cleanTurns.map((turn) =>
      synthesizeSpeechAudioWithReason({
        text: turn.text,
        voiceName: resolveEdgeVoiceForSpeaker(turn.speaker),
        timeoutMs: options.timeoutMs,
        edgeTtsSynthesize: options.edgeTtsSynthesize,
        fetchImpl: options.fetchImpl
      })
    )
  );

  const validBytes = results
    .map((r) => r.result?.bytes)
    .filter((b): b is Uint8Array => Boolean(b && b.byteLength > 0));

  if (validBytes.length === 0) {
    const firstErr = results.find((r) => r.error)?.error ?? 'dialogue_tts_unavailable';
    return { result: null, error: firstErr };
  }

  const usedGoogle = results.some((r) => r.result?.engine === 'google_translate');
  return {
    result: {
      bytes: concatUint8Arrays(validBytes),
      contentType: 'audio/mpeg',
      engine: usedGoogle ? 'google_translate' : 'edge'
    }
  };
}
