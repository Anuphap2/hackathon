'use client';

import React, { useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, RotateCw, Volume2 } from 'lucide-react';
import type { MatchPair } from '@/lib/api';
import { buildGetTtsUrl } from '@/lib/tts-client';
import { SECONDARY_BUTTON, TEXT_BUTTON } from '@/components/LessonStages';

export interface FlashcardDeckProps {
  pairs: MatchPair[];
  onStartMatchingGame?: () => void;
}

const ARROW_BUTTON =
  'pressable flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-[14px] border-[1.5px] border-brand-soft-line bg-white text-brand cursor-pointer';

export function FlashcardDeck({ pairs, onStartMatchingGame }: FlashcardDeckProps) {
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [masteredIds, setMasteredIds] = useState<string[]>([]);
  const [speaking, setSpeaking] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  if (pairs.length === 0) return null;

  const safeIndex = Math.min(index, pairs.length - 1);
  const card = pairs[safeIndex];
  const isMastered = masteredIds.includes(card.id);
  const allMastered = pairs.every((pair) => masteredIds.includes(pair.id));

  const goTo = (nextIdx: number) => {
    audioRef.current?.pause();
    setFlipped(false);
    setIndex((nextIdx + pairs.length) % pairs.length);
  };

  const handleMastered = () => {
    if (!isMastered) setMasteredIds((prev) => [...prev, card.id]);
    if (safeIndex < pairs.length - 1) {
      goTo(safeIndex + 1);
    } else {
      setFlipped(false);
    }
  };

  const handleSpeak = () => {
    const audio = audioRef.current;
    if (!audio) return;
    const url = buildGetTtsUrl(flipped ? `${card.term}: ${card.meaning}` : card.term);
    if (!url) return;
    setSpeaking(true);
    audio.src = url;
    audio.play().catch(() => setSpeaking(false));
  };

  return (
    <div className="space-y-3">
      <audio
        ref={audioRef}
        playsInline
        preload="none"
        className="hidden"
        onPause={() => setSpeaking(false)}
        onEnded={() => setSpeaking(false)}
        onError={() => setSpeaking(false)}
      />

      <div className="flex items-center justify-between gap-2 text-[13px] text-muted-strong">
        <span>
          การ์ด {safeIndex + 1} จาก {pairs.length}
        </span>
        <span className="font-semibold text-brand-strong">จำได้ {masteredIds.length} คำ</span>
      </div>

      <button
        type="button"
        onClick={() => setFlipped((prev) => !prev)}
        className={`pressable w-full rounded-[20px] border-[1.5px] cursor-pointer ${
          flipped ? 'border-brand-soft-line bg-brand-tint' : 'border-line bg-white'
        }`}
      >
        <span
          key={`${card.id}_${flipped ? 'back' : 'front'}`}
          className="lesson-flip flex min-h-[184px] flex-col items-center justify-center gap-3 p-5 text-center"
        >
          {flipped ? (
            <>
              <span className="text-[13px] font-semibold text-brand-strong">{card.term}</span>
              <span className="text-[15px] leading-[1.65] text-ink">{card.meaning}</span>
            </>
          ) : (
            <span className="text-xl font-bold leading-[1.35] text-ink">{card.term}</span>
          )}
          <span className="inline-flex items-center gap-1.5 text-[13px] text-muted-strong">
            <RotateCw className="h-4 w-4" aria-hidden="true" />
            {flipped ? 'แตะเพื่อดูคำ' : 'แตะเพื่อดูความหมาย'}
          </span>
        </span>
      </button>

      <div className="flex items-center gap-2">
        <button type="button" onClick={() => goTo(safeIndex - 1)} aria-label="การ์ดก่อนหน้า" className={ARROW_BUTTON}>
          <ArrowLeft className="h-5 w-5" aria-hidden="true" />
        </button>
        <button type="button" onClick={handleMastered} className={SECONDARY_BUTTON}>
          <Check className="h-5 w-5 shrink-0" aria-hidden="true" />
          <span>{isMastered ? 'จำได้แล้ว' : 'จำคำนี้ได้'}</span>
        </button>
        <button type="button" onClick={() => goTo(safeIndex + 1)} aria-label="การ์ดถัดไป" className={ARROW_BUTTON}>
          <ArrowRight className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-x-2">
        <button type="button" onClick={handleSpeak} className={TEXT_BUTTON}>
          <Volume2 className="h-4 w-4" aria-hidden="true" />
          <span>{speaking ? 'กำลังอ่าน' : 'ฟังการ์ดนี้'}</span>
        </button>
        {onStartMatchingGame && (
          <button type="button" onClick={onStartMatchingGame} className={TEXT_BUTTON}>
            {allMastered ? 'จำครบแล้ว ลองจับคู่' : 'ลองจับคู่คำ'}
          </button>
        )}
      </div>
    </div>
  );
}
