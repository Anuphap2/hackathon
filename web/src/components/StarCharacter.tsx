'use client';

import React, { useCallback, useEffect, useId, useState } from 'react';

import { STAR_ACT_NAMES, type StarAct, type StarMood } from './starActs';
import { STAR_INK, StarArm, StarBody, StarDefs, StarFoot, StarHead, StarHeadphones } from './starArt';

export type { StarAct, StarMood } from './starActs';

/** Every act ends within 5 seconds, so nothing keeps moving beside the text. */
const LOOPS_PER_ACT: Record<StarMood, number> = {
  idle: 1,
  celebrate: 3,
  thinking: 1,
  encourage: 1,
  sleepy: 1,
  listening: 1,
};

export interface StarCharacterProps {
  mood?: StarMood;
  speech?: string;
  streakCount?: number;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  /** Pin one act (e.g. for the dev gallery). Omit to rotate through them. */
  act?: StarAct;
  /** once: one act, then rest until tapped. loop: only while something is running. still: base pose. */
  motion?: 'once' | 'loop' | 'still';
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
}: StarCharacterProps) {
  const uid = useId().replace(/:/g, '');
  const [booping, setBooping] = useState(false);
  const [autoAct, setAutoAct] = useState<StarAct>(1);
  const [loops, setLoops] = useState(0);
  const [reduceMotion, setReduceMotion] = useState(false);
  const [actDone, setActDone] = useState(false);
  const resting = !act && (motion === 'still' || (motion === 'once' && actDone));

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setReduceMotion(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  // a new mood always starts from its first act, and so does a change from still to once
  useEffect(() => {
    setAutoAct(1);
    setLoops(0);
    setActDone(false);
  }, [mood, speech, motion]);

  // pick a different act at random so the order does not feel scripted
  const pickNextAct = useCallback(() => {
    setAutoAct((cur) => {
      const options = STAR_ACT_NAMES[mood].map((_, i) => (i + 1) as StarAct).filter((a) => a !== cur);
      return options[Math.floor(Math.random() * options.length)] ?? cur;
    });
  }, [mood]);

  const handleLoop = useCallback(
    (e: React.AnimationEvent<SVGSVGElement>) => {
      if (act || reduceMotion || booping) return;
      if ((e.target as Element).id !== 'character-root') return;
      const next = loops + 1;
      if (next < LOOPS_PER_ACT[mood]) {
        setLoops(next);
        return;
      }
      setLoops(0);
      if (motion === 'loop') pickNextAct();
      else setActDone(true);
    },
    [act, reduceMotion, booping, loops, mood, motion, pickNextAct],
  );

  const currentAct: StarAct = act ?? autoAct;
  const handOnChin = mood === 'thinking';

  const sizeClass =
    size === 'sm' ? 'w-16 h-16' : size === 'lg' ? 'w-32 h-32' : 'w-24 h-24';

  const animClass = `anim-${mood}`;

  const growthBadge = getGrowthBadge(streakCount);

  const handleBoop = () => {
    setBooping(true);
    setLoops(0);
    setActDone(false);
    window.setTimeout(() => {
      setBooping(false);
      pickNextAct();
    }, 450);
  };

  return (
    <div className={`flex items-center gap-3 ${className}`}>
      <button
        type="button"
        onClick={handleBoop}
        aria-label="แตะน้องดาวเพื่อนคู่เรียน"
        className="shrink-0 cursor-pointer"
      >
        <svg
          className={`star-svg overflow-visible ${sizeClass} ${animClass} act-${currentAct} ${booping ? 'boop-active' : resting ? 'is-resting' : ''}`}
          onAnimationIteration={handleLoop}
          data-act={currentAct}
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
                  className="fx-pop"
                  d="M 78 74 L 84 58 L 90 74 L 106 80 L 90 86 L 84 102 L 78 86 L 62 80 Z"
                  fill="#3A00F8"
                />
                <path
                  className="fx-pop-delay"
                  d="M 316 76 L 321 62 L 326 76 L 340 81 L 326 86 L 321 100 L 316 86 L 302 81 Z"
                  fill="#FFF839"
                  stroke={STAR_INK}
                  strokeWidth="2.5"
                  strokeLinejoin="round"
                />
                <circle className="fx-pop-delay" cx="46" cy="196" r="7" fill="#3A00F8" />
                <circle className="fx-pop" cx="354" cy="194" r="8" fill="#3A00F8" />
              </g>
            )}
            {mood === 'thinking' && (
              <g id="fx-thinking" className="fx-float">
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
              <g id="fx-encourage" className="fx-float">
                <path
                  d="M 298 68 C 298 56 314 52 318 64 C 322 52 338 56 338 68 C 338 82 318 92 318 96 C 318 92 298 82 298 68 Z"
                  fill="#3A00F8"
                />
              </g>
            )}
            {mood === 'sleepy' && (
              <g id="fx-sleepy" fontWeight="900" fill="#3A00F8">
                <text className="fx-zz" x="292" y="96" fontSize="30">Z</text>
                <text className="fx-zz fx-zz-2" x="320" y="66" fontSize="22">z</text>
              </g>
            )}
          </g>

          <ellipse id="ground-shadow" cx="200" cy="350" rx="68" ry="11" fill="#3A00F8" fillOpacity="0.14" />

          <g id="character-root">
            <g id="left-foot">
              <StarFoot side="left" />
            </g>
            <g id="right-foot">
              <StarFoot side="right" />
            </g>

            <g id="upper-body">
              <g id="left-arm">
                <StarArm side="left" />
              </g>
              {!handOnChin && (
                <g id="right-arm">
                  <StarArm side="right" />
                </g>
              )}
              <StarBody id={uid} />
              <g id="star-head-group">
                <StarHead id={uid} mood={mood} />
                {mood === 'listening' && <StarHeadphones />}
              </g>
              {handOnChin && (
                <g transform="translate(-10 0)">
                  <g id="right-arm">
                    <StarArm side="right" />
                  </g>
                </g>
              )}
              {/* Shown only while the hand is at the eye; the arm behind the head does the rest. */}
              {mood === 'sleepy' && currentAct === 1 && (
                <g transform="translate(10 0)">
                  <g id="left-arm-front">
                    <StarArm side="left" />
                  </g>
                </g>
              )}
            </g>
          </g>
        </svg>
      </button>

      {(speech || growthBadge) && (
        <div
          key={speech}
          className="star-bubble relative min-w-0 flex-1 rounded-2xl border border-line bg-white px-3.5 py-2.5 space-y-1"
        >
          <span
            aria-hidden="true"
            className="absolute -left-[7px] top-1/2 -translate-y-1/2 h-3 w-3 rotate-45 border-b border-l border-line bg-white"
          />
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
