'use client';

import React, { useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  RotateCw,
  Sparkles,
  Volume2,
} from 'lucide-react';
import type { MatchPair } from '@/lib/api';
import { buildGetTtsUrl } from '@/lib/tts-client';

export interface FlashcardDeckProps {
  pairs: MatchPair[];
  onStartMatchingGame?: () => void;
}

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
  const allMastered = masteredIds.length >= pairs.length;

  const goTo = (nextIdx: number) => {
    setFlipped(false);
    setIndex((nextIdx + pairs.length) % pairs.length);
  };

  const handleMastered = () => {
    if (!isMastered) {
      setMasteredIds((prev) => [...prev, card.id]);
    }
    if (safeIndex < pairs.length - 1) {
      goTo(safeIndex + 1);
    } else {
      setFlipped(false);
    }
  };

  const handleSpeak = (e: React.MouseEvent) => {
    e.stopPropagation();
    const audio = audioRef.current;
    if (!audio) return;
    const text = flipped ? `${card.term}: ${card.meaning}` : card.term;
    const url = buildGetTtsUrl(text);
    if (!url) return;
    setSpeaking(true);
    audio.src = url;
    audio.onended = () => setSpeaking(false);
    audio.onerror = () => setSpeaking(false);
    audio.play().catch(() => setSpeaking(false));
  };

  return (
    <div className="space-y-3.5">
      <audio ref={audioRef} playsInline preload="none" className="hidden" />

      {/* Progress Dots */}
      <div className="flex items-center justify-between gap-2 px-1">
        <span className="text-xs font-bold text-[#18181B]">
          การ์ดคำศัพท์ {safeIndex + 1} / {pairs.length}
        </span>
        <div className="flex items-center gap-1.5">
          {pairs.map((p, idx) => {
            const done = masteredIds.includes(p.id);
            const active = idx === safeIndex;
            return (
              <button
                key={p.id}
                type="button"
                aria-label={`การ์ดที่ ${idx + 1}`}
                onClick={() => goTo(idx)}
                className={`h-2.5 rounded-full transition-all cursor-pointer ${
                  active
                    ? 'w-6 bg-[#06C755]'
                    : done
                      ? 'w-2.5 bg-[#06C755]/50'
                      : 'w-2.5 bg-[#E7E1D4]'
                }`}
              />
            );
          })}
        </div>
        <span className="text-[11px] font-bold text-[#05A847]">
          จำได้ {masteredIds.length}/{pairs.length}
        </span>
      </div>

      {/* Tactile Flip Card */}
      <div
        role="button"
        tabIndex={0}
        onClick={() => setFlipped((prev) => !prev)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            setFlipped((prev) => !prev);
          }
        }}
        aria-label={flipped ? 'แสดงด้านหน้าคำศัพท์' : 'พลิกดูคำอธิบาย'}
        className={`relative w-full min-h-[200px] rounded-3xl border-2 border-b-[6px] p-5 flex flex-col justify-between transition-all duration-200 cursor-pointer select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#06C755] ${
          flipped
            ? 'bg-emerald-50/70 border-[#06C755] text-[#18181B]'
            : 'bg-white border-[#E7E1D4] hover:border-[#06C755]/60 text-[#18181B]'
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <span
            className={`text-[10px] font-bold px-2.5 py-1 rounded-full ${
              flipped
                ? 'bg-[#06C755] text-white'
                : 'bg-[#FAF8F5] border border-[#E7E1D4] text-[#52525B]'
            }`}
          >
            {flipped ? 'คำอธิบาย / หน้าที่' : 'คำศัพท์ / หลักการ'}
          </span>

          <button
            type="button"
            onClick={handleSpeak}
            aria-label="ฟังเสียงอ่านการ์ดนี้"
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1.5 min-h-[36px] text-[11px] font-bold border transition-colors cursor-pointer ${
              speaking
                ? 'bg-[#06C755] text-white border-[#06C755]'
                : 'bg-[#FAF8F5] text-[#18181B] border-[#E7E1D4] hover:border-[#06C755]'
            }`}
          >
            <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{speaking ? 'กำลังอ่าน...' : 'ฟัง'}</span>
          </button>
        </div>

        <div className="py-4 text-center space-y-2">
          {!flipped ? (
            <p className="text-lg font-extrabold text-[#18181B] leading-snug">
              {card.term}
            </p>
          ) : (
            <>
              <p className="text-xs font-bold text-[#05A847]">{card.term}</p>
              <p className="text-sm font-semibold text-[#18181B] leading-relaxed">
                {card.meaning}
              </p>
            </>
          )}
        </div>

        <div className="flex items-center justify-center gap-1.5 text-[11px] text-[#71717A] font-medium">
          <RotateCw className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{flipped ? 'แตะเพื่อพลิกกลับ' : 'แตะการ์ดเพื่อดูความหมาย'}</span>
        </div>
      </div>

      {/* Controls */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => goTo(safeIndex - 1)}
          aria-label="การ์ดก่อนหน้า"
          className="w-11 h-11 rounded-xl border border-[#E7E1D4] border-b-[3px] bg-white flex items-center justify-center text-[#18181B] hover:border-[#18181B]/40 active:translate-y-[1px] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={handleMastered}
          className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#06C755] hover:bg-[#05A847] border border-[#05A847] border-b-[3px] text-white py-2.5 px-4 min-h-[44px] text-xs font-bold active:translate-y-[1px] transition-all cursor-pointer"
        >
          <CheckCircle2 className="w-4 h-4" />
          <span>{isMastered ? 'จำได้แล้ว · ถัดไป' : 'จำได้แล้ว!'}</span>
        </button>

        <button
          type="button"
          onClick={() => goTo(safeIndex + 1)}
          aria-label="การ์ดถัดไป"
          className="w-11 h-11 rounded-xl border border-[#E7E1D4] border-b-[3px] bg-white flex items-center justify-center text-[#18181B] hover:border-[#18181B]/40 active:translate-y-[1px] cursor-pointer"
        >
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>

      {onStartMatchingGame && (
        <button
          type="button"
          onClick={onStartMatchingGame}
          className={`w-full inline-flex items-center justify-center gap-2 rounded-xl py-3 px-4 min-h-[44px] text-xs font-bold transition-all cursor-pointer ${
            allMastered
              ? 'bg-[#18181B] text-white hover:bg-zinc-800 shadow-sm'
              : 'bg-[#FAF8F5] border border-[#E7E1D4] text-[#52525B] hover:border-[#18181B]/40'
          }`}
        >
          <Sparkles className="w-4 h-4 text-[#F59E0B]" />
          <span>{allMastered ? 'จำครบแล้ว! ลุยเกมจับคู่เลย' : 'ข้ามไปเล่นเกมจับคู่เลย'}</span>
        </button>
      )}
    </div>
  );
}
