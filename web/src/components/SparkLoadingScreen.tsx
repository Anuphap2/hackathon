'use client';

import React, { useRef } from 'react';
import { RefreshCw } from 'lucide-react';
import { PRIMARY_BUTTON } from '@/components/LessonStages';
import { StarDefs, StarFigure } from '@/components/starArt';
import { useStarMotion } from '@/components/useStarMotion';
import '@/app/lesson.css';

export interface SparkLoadingScreenProps {
  phase?: 'loading' | 'ready' | 'error';
  title?: string;
  statusLine1?: string;
  statusLine2?: string;
  progress?: number;
  errorDetail?: string | null;
  onRetry?: () => void;
}

export function SparkLoadingScreen({
  phase = 'loading',
  title,
  statusLine1,
  statusLine2,
  progress,
  errorDetail,
  onRetry,
}: SparkLoadingScreenProps) {
  const isReady = phase === 'ready';
  const isError = phase === 'error';

  // Walking means loading, so it never stops by itself. The other two play one act and rest.
  const starRef = useRef<SVGSVGElement>(null);
  const mood = isReady ? 'celebrate' : isError ? 'encourage' : 'idle';
  const isWalking = mood === 'idle';
  useStarMotion(starRef, { mood: isWalking ? 'walk' : mood, motion: isWalking ? 'loop' : 'once' });

  const resolvedTitle =
    title ??
    (isReady
      ? 'พร้อมแล้ว'
      : isError
        ? 'เชื่อมต่อไม่สำเร็จ'
        : 'กำลังเตรียมให้อยู่');

  const resolvedLine1 =
    statusLine1 ??
    (isReady
      ? 'เชื่อมต่อกับ LINE แล้ว'
      : isError
        ? 'ยังเข้าสู่ระบบ LINE ไม่ได้'
        : 'กำลังเชื่อมต่อกับ LINE');

  const resolvedLine2 =
    statusLine2 ??
    (isReady ? 'มาเริ่มกันเลย' : isError ? 'ลองใหม่อีกครั้งนะ' : 'รอสักครู่นะ');

  const clampedProgress = Math.max(
    6,
    Math.min(100, progress ?? (isReady ? 100 : isError ? 25 : 42))
  );

  return (
    <main className="flex min-h-dvh w-full justify-center bg-white text-ink">
      <div className="flex w-full max-w-md flex-col md:border-x md:border-line">
        <div className="flex flex-col items-center rounded-b-[28px] bg-brand px-6 pb-10 pt-[max(3.5rem,env(safe-area-inset-top))]">
          <p className="-rotate-3 text-6xl font-bold leading-none text-white">1st-ep</p>
          <svg viewBox="0 0 120 12" width="168" height="17" className="mt-3 block -rotate-3" aria-hidden="true">
            <path d="M4 9 C 32 3, 78 2, 116 5" fill="none" stroke="var(--color-accent)" strokeWidth="6" strokeLinecap="round" />
          </svg>
        </div>

        <svg
          ref={starRef}
          xmlns="http://www.w3.org/2000/svg"
          viewBox="195 255 360 300"
          className={`star-svg star-${mood} mx-auto mt-10 block h-auto w-56 select-none overflow-visible`}
          aria-hidden="true"
          focusable="false"
        >
          <defs>
            <StarDefs id="loading" />
          </defs>

          <g transform="translate(203, 232) scale(0.86)">
            {isWalking && (
              <g fill="#3A00F8">
                <circle className="puff-a" cx="145" cy="342" r="9" />
                <circle className="puff-b" cx="162" cy="346" r="7" />
              </g>
            )}
            {isReady && (
              <g>
                <circle className="fx-b" cx="40" cy="196" r="8" fill="#3A00F8" />
                <circle className="fx-a" cx="360" cy="192" r="9" fill="#3A00F8" />
                <g transform="rotate(25 120 48)">
                  <rect
                    className="fx-a"
                    x="114"
                    y="42"
                    width="12"
                    height="12"
                    rx="3"
                    fill="#FFF839"
                    stroke="#3A00F8"
                    strokeWidth="3"
                  />
                </g>
                <g transform="rotate(-22 284 46)">
                  <rect className="fx-b" x="278" y="40" width="12" height="12" rx="3" fill="#3A00F8" />
                </g>
              </g>
            )}
            <StarFigure id="loading" mood={mood} lookX={isWalking ? 5 : 0} />
          </g>
        </svg>

        <div className="mt-6 px-6 text-center">
          <h1 className="text-2xl font-bold leading-[1.35]">{resolvedTitle}</h1>
          <p role="status" className="mt-2 text-[15px] leading-[1.65] text-ink-2">
            {resolvedLine1}
            <br />
            {resolvedLine2}
          </p>
          {!isError && (
            <div aria-hidden="true" className="mx-auto mt-5 h-2.5 w-56 overflow-hidden rounded-full bg-line">
              <div
                className="lesson-bar h-full w-full origin-left bg-brand"
                style={{ transform: `scaleX(${clampedProgress / 100})` }}
              />
            </div>
          )}
        </div>

        {isError && (
          <div className="mt-6 w-full space-y-3 px-6 pb-8">
            {errorDetail && (
              <p className="text-center text-sm leading-relaxed text-ink-2 break-words">
                {errorDetail}
              </p>
            )}
            {onRetry && (
              <button
                type="button"
                onClick={onRetry}
                className={PRIMARY_BUTTON}
              >
                <RefreshCw className="w-5 h-5 shrink-0" aria-hidden="true" />
                <span>ลองใหม่</span>
              </button>
            )}
          </div>
        )}
      </div>
    </main>
  );
}
