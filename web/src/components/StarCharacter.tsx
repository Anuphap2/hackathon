'use client';

import React, { useId, useRef } from 'react';

import { type StarAct, type StarMood } from './starActs';
import { STAR_INK, StarDefs, StarFigure } from './starArt';
import { useStarMotion } from './useStarMotion';

export type { StarAct, StarMood } from './starActs';

export interface StarCharacterProps {
  mood?: StarMood;
  speech?: string;
  streakCount?: number;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  /** Pin one act (e.g. for the dev gallery). Omit to rotate through them. */
  act?: StarAct;
  /**
   * once: one act under 5 seconds, then rest until tapped, so nothing keeps moving beside the text.
   * loop: only while something is running. still: resting pose.
   */
  motion?: 'once' | 'loop' | 'still';
  /** false: the words stand beside the star without a drawn bubble. */
  bubble?: boolean;
}

function getGrowthBadge(streakCount?: number): string | null {
  if (typeof streakCount !== 'number' || streakCount <= 0) return null;
  if (streakCount >= 5) return `Lv.3 ดาวนักปราชญ์ · ${streakCount} วันติด`;
  if (streakCount >= 2) return `Lv.2 ดาวไฟแรง · ${streakCount} วันติด`;
  return `Lv.1 ดาวน้อย · ${streakCount} วันติด`;
}

export function StarCharacter({
  mood = 'idle',
  speech,
  streakCount,
  size = 'md',
  className = '',
  act,
  motion = 'once',
  bubble = true,
}: StarCharacterProps) {
  const uid = useId().replace(/:/g, '');
  const svgRef = useRef<SVGSVGElement>(null);
  const poke = useStarMotion(svgRef, { mood, motion, pinned: act, cue: speech });

  const sizeClass =
    size === 'sm' ? 'w-16 h-16' : size === 'lg' ? 'w-32 h-32' : 'w-24 h-24';

  const growthBadge = getGrowthBadge(streakCount);

  return (
    <div className={`flex items-center gap-3 ${className}`}>
      <button
        type="button"
        onClick={poke}
        aria-label="แตะน้องดาวเพื่อนคู่เรียน"
        className="shrink-0 cursor-pointer"
      >
        <svg
          ref={svgRef}
          className={`star-svg overflow-visible ${sizeClass} star-${mood}`}
          viewBox="0 0 400 400"
          xmlns="http://www.w3.org/2000/svg"
          role="img"
          aria-label="น้องดาวเพื่อนคู่เรียน 1st-ep"
        >
          <defs>
            <StarDefs id={uid} />
          </defs>

          <g id="fx-layer">
            {mood === 'celebrate' && (
              <g id="fx-celebrate">
                <path
                  className="fx-a"
                  d="M 78 74 L 84 58 L 90 74 L 106 80 L 90 86 L 84 102 L 78 86 L 62 80 Z"
                  fill="#3A00F8"
                />
                <path
                  className="fx-b"
                  d="M 316 76 L 321 62 L 326 76 L 340 81 L 326 86 L 321 100 L 316 86 L 302 81 Z"
                  fill="#FFF839"
                  stroke={STAR_INK}
                  strokeWidth="2.5"
                  strokeLinejoin="round"
                />
                <circle className="fx-b" cx="46" cy="196" r="7" fill="#3A00F8" />
                <circle className="fx-a" cx="354" cy="194" r="8" fill="#3A00F8" />
              </g>
            )}
            {mood === 'thinking' && (
              <g id="fx-thinking" className="fx-a">
                <circle cx="322" cy="70" r="22" fill="#3A00F8" />
                <text
                  x="322"
                  y="79"
                  textAnchor="middle"
                  fill="#FFF839"
                  fontWeight="900"
                  fontSize="26"
                >
                  ?
                </text>
                <circle cx="298" cy="98" r="6" fill="#3A00F8" />
              </g>
            )}
            {mood === 'encourage' && (
              <g id="fx-encourage" className="fx-a">
                <path
                  d="M 298 68 C 298 56 314 52 318 64 C 322 52 338 56 338 68 C 338 82 318 92 318 96 C 318 92 298 82 298 68 Z"
                  fill="#3A00F8"
                />
              </g>
            )}
            {mood === 'sleepy' && (
              <g id="fx-sleepy" fontWeight="900" fill="#3A00F8">
                <text className="fx-a" x="292" y="96" fontSize="30">Z</text>
                <text className="fx-b" x="320" y="66" fontSize="22">z</text>
              </g>
            )}
          </g>

          <StarFigure id={uid} mood={mood} />
        </svg>
      </button>

      {(speech || growthBadge) && (
        <div
          key={speech}
          className={`star-bubble relative min-w-0 flex-1 space-y-1 ${
            bubble ? 'rounded-2xl border border-line bg-white px-3.5 py-2.5' : ''
          }`}
        >
          {bubble && (
            <span
              aria-hidden="true"
              className="absolute -left-[7px] top-1/2 -translate-y-1/2 h-3 w-3 rotate-45 border-b border-l border-line bg-white"
            />
          )}
          {growthBadge && (
            <span className="relative block text-[13px] font-bold text-brand-strong">
              {growthBadge}
            </span>
          )}
          {speech && (
            <p className="relative text-[15px] leading-[1.6] text-ink text-pretty">
              {speech}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
