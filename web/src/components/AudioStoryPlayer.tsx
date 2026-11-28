'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Headphones,
  Loader2,
  Pause,
  Play,
  Sparkles,
  Square,
  Volume2,
} from 'lucide-react';
import type { AudioScript } from '@/lib/api';
import {
  buildDialogueTurns,
  buildGetTtsUrl,
  getCachedTtsAudioUrl,
  SILENT_WAV_DATA_URI,
} from '@/lib/tts-client';

export interface AudioStoryPlayerProps {
  title: string;
  analogy?: string;
  audioScript?: AudioScript;
  fallbackText: string;
  defaultCollapsed?: boolean;
  label?: string;
}

const WAVE_HEIGHTS = [40, 75, 55, 95, 65, 85, 45, 70];

export function AudioStoryPlayer({
  title,
  analogy,
  audioScript,
  fallbackText,
  defaultCollapsed = false,
  label = 'ฟังแทนอ่าน · Voice Buddy',
}: AudioStoryPlayerProps) {
  const [expanded, setExpanded] = useState(!defaultCollapsed);
  const [status, setStatus] = useState<'idle' | 'loading' | 'playing' | 'paused'>('idle');
  const [speed, setSpeed] = useState<1 | 1.25>(1);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const dialogueTurns = useMemo(
    () =>
      buildDialogueTurns({
        title,
        analogy,
        audioScript,
        fallbackText,
      }),
    [title, analogy, audioScript, fallbackText]
  );

  const stopPlayback = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    setStatus('idle');
  };

  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
      }
    };
  }, []);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = speed;
    }
  }, [speed]);

  const handlePlayPause = async () => {
    setErrorMsg(null);
    if (!expanded) setExpanded(true);

    const audio = audioRef.current;
    if (!audio) return;

    if (status === 'playing') {
      audio.pause();
      setStatus('paused');
      return;
    }

    if (status === 'paused' && audio.src) {
      audio.playbackRate = speed;
      try {
        await audio.play();
        setStatus('playing');
      } catch {
        setStatus('idle');
        setErrorMsg('ไม่สามารถเล่นเสียงต่อได้ กรุณากดฟังใหม่อีกครั้ง');
      }
      return;
    }

    const bindHandlers = () => {
      audio.onplaying = () => {
        setStatus('playing');
      };
      audio.onended = () => {
        setStatus('idle');
      };
      audio.onerror = () => {
        setStatus('idle');
        setErrorMsg('ไม่สามารถเล่นไฟล์เสียง Edge TTS ได้ กรุณาลองกดฟังใหม่อีกครั้ง');
      };
    };

    const directGetUrl = buildGetTtsUrl(dialogueTurns);
    if (directGetUrl) {
      try {
        setStatus('loading');
        bindHandlers();
        if (!audio.src || !audio.src.endsWith(directGetUrl)) {
          audio.src = directGetUrl;
        } else if (audio.error) {
          audio.src = directGetUrl;
        }
        audio.playbackRate = speed;
        await audio.play();
        setStatus('playing');
        return;
      } catch {
        setStatus('idle');
        setErrorMsg('ไม่สามารถเล่นเสียง Edge TTS บนเบราว์เซอร์นี้ได้ กรุณาลองกดฟังใหม่อีกครั้ง');
        return;
      }
    }

    // Long text fallback: unlock audio synchronously on user tap for iOS/LINE WebView, then load data URL via POST.
    setStatus('loading');
    try {
      audio.src = SILENT_WAV_DATA_URI;
      await audio.play().catch(() => {});
    } catch {
      // Ignore unlock failure
    }

    const dataUrl = await getCachedTtsAudioUrl(dialogueTurns);
    if (dataUrl) {
      try {
        bindHandlers();
        audio.src = dataUrl;
        audio.playbackRate = speed;
        await audio.play();
        setStatus('playing');
        return;
      } catch {
        // Handled below
      }
    }

    setStatus('idle');
    setErrorMsg('ไม่สามารถโหลดเสียง Edge TTS ได้ กรุณาลองกดฟังใหม่อีกครั้ง');
  };

  const toggleSpeed = () => {
    const next: 1 | 1.25 = speed === 1 ? 1.25 : 1;
    setSpeed(next);
  };

  return (
    <section className="rounded-2xl border border-line bg-white shadow-xs overflow-hidden">
      <audio ref={audioRef} playsInline preload="none" className="hidden" />
      {/* Header / Controls Bar */}
      <div className="bg-surface px-4 py-3 flex items-center justify-between gap-2 border-b border-line/70">
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          className="flex items-center gap-2 min-w-0 text-left cursor-pointer"
        >
          <div className="w-8 h-8 rounded-xl bg-accent/15 text-accent-icon flex items-center justify-center shrink-0">
            <Headphones className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-bold text-ink truncate">{label}</p>
            <p className="text-[10px] text-muted truncate">
              {status === 'loading'
                ? 'กำลังเตรียมเสียง...'
                : status === 'playing'
                  ? 'กำลังเล่นเสียง Edge TTS'
                  : 'กดฟังสรุปสไตล์เพื่อนเล่าให้ฟัง'}
            </p>
          </div>
        </button>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={toggleSpeed}
            aria-label="เปลี่ยนความเร็วเสียง"
            className="rounded-lg border border-line bg-white px-2 py-1 text-[11px] font-bold text-ink hover:border-accent transition-colors cursor-pointer"
          >
            {speed}x
          </button>

          <button
            type="button"
            disabled={status === 'loading'}
            onClick={handlePlayPause}
            aria-label={status === 'playing' ? 'หยุดชั่วคราว' : 'เล่นเสียง'}
            className="inline-flex items-center gap-1.5 rounded-xl bg-brand hover:bg-brand-strong disabled:opacity-60 text-white px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer"
          >
            {status === 'loading' ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>เตรียมเสียง</span>
              </>
            ) : status === 'playing' ? (
              <>
                <Pause className="w-3.5 h-3.5 fill-current" />
                <span>พัก</span>
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>ฟัง</span>
              </>
            )}
          </button>

          {(status === 'playing' || status === 'paused') && (
            <button
              type="button"
              onClick={stopPlayback}
              aria-label="หยุดเล่น"
              className="w-7 h-7 rounded-lg border border-line bg-white flex items-center justify-center text-muted-strong hover:text-red-600 cursor-pointer"
            >
              <Square className="w-3 h-3 fill-current" />
            </button>
          )}

          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            aria-label={expanded ? 'ย่อบทฟัง' : 'ขยายบทฟัง'}
            className="w-7 h-7 rounded-lg flex items-center justify-center text-muted-strong hover:bg-line/50 cursor-pointer"
          >
            {expanded ? (
              <ChevronUp className="w-4 h-4" />
            ) : (
              <ChevronDown className="w-4 h-4" />
            )}
          </button>
        </div>
      </div>

      {/* Soundwave Visualizer Bar */}
      {(status === 'playing' || status === 'loading') && (
        <div className="bg-brand/8 px-4 py-2 flex items-center justify-between border-b border-brand/15">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-brand-strong">
            <Volume2 className="w-3.5 h-3.5" />
            <span>
              {status === 'loading' ? 'กำลังเตรียมเสียง...' : 'กำลังเล่าให้ฟัง'}
            </span>
          </div>
          <div className="flex items-end gap-1 h-4" aria-hidden="true">
            {WAVE_HEIGHTS.map((h, idx) => (
              <span
                key={idx}
                style={{
                  height: `${h}%`,
                  animationDelay: `${idx * 90}ms`,
                }}
                className={`w-1 rounded-full bg-brand ${
                  status === 'playing' ? 'animate-soundwave' : 'opacity-40'
                }`}
              />
            ))}
          </div>
        </div>
      )}

      {/* Dialogue Script Body */}
      {expanded && (
        <div className="p-4 space-y-3">
          {analogy && (
            <div className="rounded-xl bg-accent-tint/60 border border-accent-line p-3 flex items-start gap-2 text-xs text-accent-ink-strong leading-relaxed">
              <Sparkles className="w-4 h-4 text-brand shrink-0 mt-0.5" />
              <div>
                <span className="font-bold block text-accent-ink">
                  เปรียบเทียบให้เห็นภาพใน 10 วิ
                </span>
                <span>{analogy}</span>
              </div>
            </div>
          )}

          {audioScript ? (
            <div className="space-y-2.5">
              {audioScript.intro && (
                <p className="text-xs text-muted-strong leading-relaxed italic">
                  “{audioScript.intro}”
                </p>
              )}

              <div className="space-y-2">
                {audioScript.segments.map((seg, idx) => {
                  const isBuddy = seg.speaker === 'เพื่อนคู่เรียน';
                  return (
                    <div
                      key={`${idx}-${seg.keyWord}`}
                      className={`rounded-xl border p-3 space-y-1.5 ${
                        isBuddy
                          ? 'bg-surface border-line'
                          : 'bg-brand-tint/50 border-brand-line'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                            isBuddy
                              ? 'bg-brand text-white'
                              : 'bg-brand text-white'
                          }`}
                        >
                          {seg.speaker}
                        </span>
                        {seg.keyWord && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-accent/15 text-accent-ink border border-accent-line">
                            {seg.keyWord}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-ink leading-relaxed">
                        {seg.text}
                      </p>
                    </div>
                  );
                })}
              </div>

              {audioScript.outro && (
                <p className="text-xs font-medium text-brand-strong bg-brand/8 rounded-xl px-3 py-2">
                  {audioScript.outro}
                </p>
              )}
            </div>
          ) : (
            <p className="text-xs text-muted-strong leading-relaxed">
              {fallbackText}
            </p>
          )}

          {errorMsg && (
            <p className="text-[11px] text-ink bg-accent-tint border border-accent-line rounded-xl px-3 py-2">
              {errorMsg}
            </p>
          )}
        </div>
      )}
    </section>
  );
}
