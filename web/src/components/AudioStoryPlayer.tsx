'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Loader2, Pause, Play } from 'lucide-react';
import type { AudioScript } from '@/lib/api';
import { Disclosure, TEXT_BUTTON } from '@/components/LessonStages';
import { StarCharacter } from '@/components/StarCharacter';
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
  label?: string;
  /** Show น้องดาว listening along. For the lesson where the audio is the main content. */
  withStar?: boolean;
}

const WAVE_HEIGHTS = [40, 75, 55, 95, 65, 85, 45, 70];

export function AudioStoryPlayer({
  title,
  analogy,
  audioScript,
  fallbackText,
  label = 'ฟังแทนอ่าน',
  withStar = false,
}: AudioStoryPlayerProps) {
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
        setErrorMsg('ไม่สามารถเล่นเสียงได้ในขณะนี้ กรุณาลองกดฟังใหม่อีกครั้ง');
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
        setErrorMsg('ไม่สามารถเล่นเสียงบนเบราว์เซอร์นี้ได้ กรุณาลองกดฟังใหม่อีกครั้ง');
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
    setErrorMsg('ไม่สามารถโหลดเสียงได้ในขณะนี้ กรุณาลองกดฟังใหม่อีกครั้ง');
  };

  const toggleSpeed = () => {
    const next: 1 | 1.25 = speed === 1 ? 1.25 : 1;
    setSpeed(next);
  };

  const statusText =
    status === 'loading'
      ? 'กำลังเตรียมเสียง'
      : status === 'playing'
        ? 'กำลังเล่าให้ฟัง'
        : status === 'paused'
          ? 'พักไว้ กดฟังต่อได้'
          : 'เพื่อนคู่เรียนเล่าให้ฟัง';

  const isPlaying = status === 'playing';
  const soundwave = (
    <div className={`flex h-5 items-end gap-1 ${isPlaying ? '' : 'invisible'}`} aria-hidden="true">
      {WAVE_HEIGHTS.map((height, idx) => (
        <span
          key={idx}
          style={{ height: `${height}%`, animationDelay: `${idx * 90}ms` }}
          className="w-1 rounded-full bg-brand animate-soundwave"
        />
      ))}
    </div>
  );

  const playLabel =
    status === 'loading'
      ? 'รอสักครู่'
      : status === 'playing'
        ? 'พักเสียง'
        : status === 'paused'
          ? 'ฟังต่อ'
          : 'ฟังเสียง';
  const PlayIcon = status === 'loading' ? Loader2 : status === 'playing' ? Pause : Play;

  return (
    <section aria-label={label} className="space-y-3">
      {/* The page can pause this audio when the learner moves on to the game. */}
      <audio
        ref={audioRef}
        playsInline
        preload="none"
        className="hidden"
        onPause={() => setStatus((prev) => (prev === 'playing' ? 'paused' : prev))}
      />

      {withStar ? (
        <div className="flex items-center gap-4">
          <StarCharacter mood="listening" size="lg" motion={isPlaying ? 'once' : 'still'} />
          <div className="min-w-0 flex-1">
            <h3 className="text-base font-semibold leading-normal text-ink">{label}</h3>
            <p role="status" className="text-[13px] text-muted-strong">{statusText}</p>
            {/* Beside the star there is no room at 360px, so the bars sit under the text and keep their space. */}
            <div className="mt-1.5">{soundwave}</div>
          </div>
        </div>
      ) : (
        <p role="status" className="sr-only">{statusText}</p>
      )}

      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={status === 'loading'}
          onClick={handlePlayPause}
          className={`pressable inline-flex items-center justify-center gap-2 rounded-[14px] font-bold cursor-pointer disabled:cursor-wait ${
            withStar
              ? 'min-h-[52px] flex-1 bg-brand px-6 text-base text-white'
              : 'min-h-[44px] border-[1.5px] border-brand-soft-line bg-white px-5 text-[15px] text-brand'
          }`}
        >
          <PlayIcon
            className={`${withStar ? 'h-5 w-5 text-accent' : 'h-4 w-4'} ${
              status === 'loading' ? 'animate-spin' : 'fill-current'
            }`}
            aria-hidden="true"
          />
          <span>{playLabel}</span>
        </button>
        <button
          type="button"
          onClick={toggleSpeed}
          aria-label={`ความเร็วเสียง ${speed} เท่า แตะเพื่อเปลี่ยน`}
          className={TEXT_BUTTON}
        >
          {speed}x
        </button>
        {!withStar && soundwave}
      </div>

      {errorMsg && (
        <p role="alert" className="text-[13px] leading-relaxed text-rose-700">{errorMsg}</p>
      )}
    </section>
  );
}

type AudioTranscriptProps = Pick<AudioStoryPlayerProps, 'analogy' | 'audioScript' | 'fallbackText'>;

export function AudioTranscript({ analogy, audioScript, fallbackText }: AudioTranscriptProps) {
  return (
    <div className="space-y-3 text-[15px] leading-[1.65] text-ink">
      {analogy && (
        <p>
          <span className="block text-[13px] font-semibold text-brand-strong">เปรียบเทียบให้เห็นภาพ</span>
          {analogy}
        </p>
      )}
      {audioScript ? (
        <>
          {audioScript.intro && <p>{audioScript.intro}</p>}
          {audioScript.segments.map((seg, idx) => (
            <p key={`${idx}-${seg.keyWord}`}>
              <span className="block text-[13px] font-semibold text-brand-strong">
                {seg.speaker}
                {seg.keyWord && <span className="font-normal text-muted-strong"> · {seg.keyWord}</span>}
              </span>
              {seg.text}
            </p>
          ))}
          {audioScript.outro && <p>{audioScript.outro}</p>}
        </>
      ) : (
        fallbackText !== analogy && <p>{fallbackText}</p>
      )}
    </div>
  );
}

/** For lessons where listening is an extra: one row that opens to the player and its words. */
export function ListenInstead(props: Omit<AudioStoryPlayerProps, 'label' | 'withStar'>) {
  return (
    <Disclosure title="ฟังเสียงแทน">
      <div className="space-y-4">
        <AudioStoryPlayer {...props} label="ฟังเสียงแทน" />
        <AudioTranscript {...props} />
      </div>
    </Disclosure>
  );
}
