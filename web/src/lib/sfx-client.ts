'use client';

export type SfxType = 'pop' | 'step' | 'correct' | 'wrong' | 'celebrate';

const STORAGE_KEY = 'sparkstep_sfx_enabled';

let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const Ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!Ctor) return null;
    audioCtx = new Ctor();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {
      // Ignore autoplay policy rejections before first user gesture
    });
  }
  return audioCtx;
}

export function isSfxEnabled(): boolean {
  if (typeof window === 'undefined') return true;
  const saved = window.localStorage.getItem(STORAGE_KEY);
  return saved !== 'false';
}

export function setSfxEnabled(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(STORAGE_KEY, enabled ? 'true' : 'false');
}

function playTone(
  ctx: AudioContext,
  opts: {
    freq: number;
    endFreq?: number;
    startOffset?: number;
    duration: number;
    gain: number;
    type?: OscillatorType;
  }
) {
  const now = ctx.currentTime + (opts.startOffset ?? 0);
  const osc = ctx.createOscillator();
  const gainNode = ctx.createGain();

  osc.type = opts.type ?? 'sine';
  osc.frequency.setValueAtTime(opts.freq, now);
  if (opts.endFreq && opts.endFreq !== opts.freq) {
    osc.frequency.exponentialRampToValueAtTime(opts.endFreq, now + opts.duration);
  }

  gainNode.gain.setValueAtTime(0.0001, now);
  gainNode.gain.linearRampToValueAtTime(opts.gain, now + 0.012);
  gainNode.gain.exponentialRampToValueAtTime(0.0001, now + opts.duration);

  osc.connect(gainNode);
  gainNode.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + opts.duration + 0.02);
}

/**
 * Duolingo / Cute Pop Web Audio SFX Engine (0 external files, works offline & in LINE LIFF).
 */
export function playSfx(type: SfxType): void {
  if (!isSfxEnabled()) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  switch (type) {
    case 'pop': {
      // Soft cute wooden-bubble pop
      playTone(ctx, {
        freq: 480,
        endFreq: 760,
        duration: 0.065,
        gain: 0.08,
        type: 'sine',
      });
      break;
    }
    case 'step': {
      // Light ascending chime
      playTone(ctx, {
        freq: 587.33, // D5
        duration: 0.09,
        gain: 0.09,
        type: 'triangle',
      });
      playTone(ctx, {
        freq: 880, // A5
        startOffset: 0.06,
        duration: 0.14,
        gain: 0.09,
        type: 'sine',
      });
      break;
    }
    case 'correct': {
      // Bright Duolingo-style rising ding-dong
      playTone(ctx, {
        freq: 587.33, // D5
        duration: 0.11,
        gain: 0.12,
        type: 'triangle',
      });
      playTone(ctx, {
        freq: 880, // A5
        startOffset: 0.08,
        duration: 0.18,
        gain: 0.13,
        type: 'sine',
      });
      playTone(ctx, {
        freq: 1174.66, // D6 sparkle
        startOffset: 0.14,
        duration: 0.22,
        gain: 0.08,
        type: 'sine',
      });
      break;
    }
    case 'wrong': {
      // Soft friendly boop (never harsh)
      playTone(ctx, {
        freq: 310,
        endFreq: 240,
        duration: 0.14,
        gain: 0.1,
        type: 'triangle',
      });
      playTone(ctx, {
        freq: 230,
        endFreq: 185,
        startOffset: 0.11,
        duration: 0.18,
        gain: 0.09,
        type: 'sine',
      });
      break;
    }
    case 'celebrate': {
      // Joyful 4-note ascending fanfare (C5 -> E5 -> G5 -> C6)
      const notes = [
        { freq: 523.25, offset: 0, dur: 0.11 },
        { freq: 659.25, offset: 0.09, dur: 0.11 },
        { freq: 783.99, offset: 0.18, dur: 0.13 },
        { freq: 1046.5, offset: 0.28, dur: 0.36 },
      ];
      for (const n of notes) {
        playTone(ctx, {
          freq: n.freq,
          startOffset: n.offset,
          duration: n.dur,
          gain: 0.12,
          type: 'triangle',
        });
      }
      playTone(ctx, {
        freq: 1318.5, // E6 soft top harmonic
        startOffset: 0.3,
        duration: 0.32,
        gain: 0.06,
        type: 'sine',
      });
      break;
    }
  }
}
