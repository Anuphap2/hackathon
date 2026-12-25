'use client';

import React, { useCallback, useEffect, useId, useState } from 'react';

import { type StarAct, type StarMood } from './starActs';

export type { StarAct, StarMood } from './starActs';

/** Every act ends within 5 seconds, so nothing keeps moving beside the text. */
const LOOPS_PER_ACT: Record<StarMood, number> = { idle: 1, celebrate: 3, thinking: 1, encourage: 1, sleepy: 1 };

export interface StarCharacterProps {
  mood?: StarMood;
  speech?: string;
  streakCount?: number;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  /** Pin one act (e.g. for the dev gallery). Omit to rotate through all 3. */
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

  // a new mood always starts from its first act
  useEffect(() => {
    setAutoAct(1);
    setLoops(0);
    setActDone(false);
  }, [mood, speech]);

  // pick a different act at random so the order does not feel scripted
  const pickNextAct = useCallback(() => {
    setAutoAct((cur) => {
      const options = ([1, 2, 3] as StarAct[]).filter((a) => a !== cur);
      return options[Math.floor(Math.random() * options.length)];
    });
  }, []);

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
          className={`star-svg ${sizeClass} ${animClass} act-${currentAct} ${booping ? 'boop-active' : resting ? 'is-resting' : ''}`}
          onAnimationIteration={handleLoop}
          data-act={currentAct}
          viewBox="0 0 400 400"
          xmlns="http://www.w3.org/2000/svg"
          role="img"
          aria-label="น้องดาวเพื่อนคู่เรียน 1st-ep"
        >
          <defs>
            <clipPath id={`clip-l-${uid}`}>
              <circle cx="152" cy="186" r="34.5" />
            </clipPath>
            <clipPath id={`clip-r-${uid}`}>
              <circle cx="248" cy="186" r="34.5" />
            </clipPath>
            <linearGradient id={`star-grad-${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#FFF839" />
              <stop offset="82%" stopColor="#FFF839" />
              <stop offset="100%" stopColor="#F2E718" />
            </linearGradient>
            <linearGradient id={`overalls-grad-${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#3A00F8" />
              <stop offset="80%" stopColor="#3A00F8" />
              <stop offset="100%" stopColor="#2D00C9" />
            </linearGradient>
          </defs>

          <g id="fx-layer">
            {mood === 'celebrate' && (
              <g id="fx-celebrate">
                <path
                  className="fx-pop"
                  d="M 78 96 L 84 80 L 90 96 L 106 102 L 90 108 L 84 124 L 78 108 L 62 102 Z"
                  fill="#3A00F8"
                />
                <path
                  className="fx-pop-delay"
                  d="M 316 86 L 321 72 L 326 86 L 340 91 L 326 96 L 321 110 L 316 96 L 302 91 Z"
                  fill="#FFF839"
                  stroke="#18181B"
                  strokeWidth="2.5"
                  strokeLinejoin="round"
                />
                <circle className="fx-pop-delay" cx="62" cy="180" r="7" fill="#3A00F8" />
                <circle className="fx-pop" cx="342" cy="175" r="8" fill="#3A00F8" />
              </g>
            )}
            {mood === 'thinking' && (
              <g id="fx-thinking" className="fx-float">
                <circle cx="310" cy="108" r="22" fill="#3A00F8" />
                <text
                  x="310"
                  y="117"
                  textAnchor="middle"
                  fill="#FFF839"
                  fontWeight="900"
                  fontSize="26"
                >
                  ?
                </text>
                <circle cx="286" cy="136" r="6" fill="#3A00F8" />
              </g>
            )}
            {mood === 'encourage' && (
              <g id="fx-encourage" className="fx-float">
                <path
                  d="M 318 120 C 318 108 334 104 338 116 C 342 104 358 108 358 120 C 358 134 338 144 338 148 C 338 144 318 134 318 120 Z"
                  fill="#3A00F8"
                />
              </g>
            )}
            {mood === 'sleepy' && (
              <g id="fx-sleepy" fontWeight="900" fill="#3A00F8">
                <text className="fx-zz" x="300" y="122" fontSize="30">Z</text>
                <text className="fx-zz fx-zz-2" x="328" y="92" fontSize="22">z</text>
              </g>
            )}
          </g>

          <ellipse id="ground-shadow" cx="200" cy="350" rx="68" ry="11" fill="#3A00F8" fillOpacity="0.14" />

          <g id="character-root">
            <g id="left-foot">
              <path
                d="M 150 315 L 150 330 C 142 332 140 345 154 347 L 176 347 C 186 347 187 334 182 328 L 182 315 Z"
                fill="#FFF839"
                stroke="#18181B"
                strokeWidth="5.5"
                strokeLinejoin="round"
              />
            </g>
            <g id="right-foot">
              <path
                d="M 218 315 L 218 328 C 213 334 214 347 224 347 L 246 347 C 260 345 258 332 250 330 L 250 315 Z"
                fill="#FFF839"
                stroke="#18181B"
                strokeWidth="5.5"
                strokeLinejoin="round"
              />
            </g>

            <g id="upper-body">
              <g id="left-arm">
                <path
                  d="M 136 226 C 110 226 88 250 92 272 C 95 288 114 290 123 276 C 128 267 132 256 144 252 Z"
                  fill="#FFF839"
                  stroke="#18181B"
                  strokeWidth="5.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </g>
              <g id="right-arm">
                <path
                  d="M 264 226 C 290 226 312 250 308 272 C 305 288 286 290 277 276 C 272 267 268 256 256 252 Z"
                  fill="#FFF839"
                  stroke="#18181B"
                  strokeWidth="5.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </g>

              <rect x="160" y="236" width="80" height="36" rx="14" fill="#FFF839" />

              <g id="overalls">
                <rect x="155" y="242" width="19" height="30" rx="5" fill="#3A00F8" stroke="#18181B" strokeWidth="5" />
                <rect x="226" y="242" width="19" height="30" rx="5" fill="#3A00F8" stroke="#18181B" strokeWidth="5" />
                <path
                  d="M 142 266 L 258 266 C 264 282 262 308 252 320 C 246 326 218 326 210 322 C 205 318 203 313 200 313 C 197 313 195 318 190 322 C 182 326 154 326 148 320 C 138 308 136 282 142 266 Z"
                  fill={`url(#overalls-grad-${uid})`}
                  stroke="#18181B"
                  strokeWidth="5.5"
                  strokeLinejoin="round"
                />
                <circle cx="164.5" cy="274" r="4.5" fill="#FFF839" stroke="#18181B" strokeWidth="3" />
                <circle cx="235.5" cy="274" r="4.5" fill="#FFF839" stroke="#18181B" strokeWidth="3" />
                <path
                  d="M 181 284 L 219 284 C 219 301 212 308 200 308 C 188 308 181 301 181 284 Z"
                  fill="#3100D6"
                  stroke="#18181B"
                  strokeWidth="4.5"
                  strokeLinejoin="round"
                />
              </g>

              <g id="star-head-group">
                <path
                  d="M 200 66 C 214 66 229 107 242 130 C 267 135 318 140 324 156 C 330 171 292 200 278 216 C 285 241 298 282 285 292 C 272 302 225 256 200 256 C 175 256 128 302 115 292 C 102 282 115 241 122 216 C 108 200 70 171 76 156 C 82 140 133 135 158 130 C 171 107 186 66 200 66 Z"
                  fill={`url(#star-grad-${uid})`}
                  stroke="#18181B"
                  strokeWidth="6"
                  strokeLinejoin="round"
                />
                <path
                  d="M 197 82 C 190 92 183 108 178 119"
                  fill="none"
                  stroke="#F9F9F9"
                  strokeWidth="5.5"
                  strokeLinecap="round"
                  opacity="0.65"
                />

                <g id="face-group">
                  <path d="M 186 184 Q 200 175 214 184" fill="none" stroke="#18181B" strokeWidth="5.5" strokeLinecap="round" />
                  <circle cx="152" cy="186" r="35.5" fill="#F9F9F9" />
                  <circle cx="248" cy="186" r="35.5" fill="#F9F9F9" />

                  <g clipPath={`url(#clip-l-${uid})`}>
                    {mood === 'celebrate' ? (
                      <path d="M 134 192 Q 152 168 170 192" fill="none" stroke="#18181B" strokeWidth="7.5" strokeLinecap="round" />
                    ) : (
                      <g className="star-look">
                        <g className="star-pupils">
                          <ellipse cx="158" cy="188" rx="17" ry="20" fill="#18181B" />
                          <circle cx="152" cy="179" r="6" fill="#F9F9F9" />
                          <circle cx="164" cy="195" r="2.8" fill="#F9F9F9" />
                        </g>
                      </g>
                    )}
                    {mood === 'sleepy' && (
                      <g className="star-lid">
                        <rect x="114" y="148" width="76" height="40" fill="#FFF839" />
                        <line x1="114" y1="188" x2="190" y2="188" stroke="#18181B" strokeWidth="5" strokeLinecap="round" />
                      </g>
                    )}
                  </g>

                  <g clipPath={`url(#clip-r-${uid})`}>
                    {mood === 'celebrate' ? (
                      <path d="M 230 192 Q 248 168 266 192" fill="none" stroke="#18181B" strokeWidth="7.5" strokeLinecap="round" />
                    ) : (
                      <g className="star-look">
                        <g className="star-pupils">
                          <ellipse cx="242" cy="188" rx="17" ry="20" fill="#18181B" />
                          <circle cx="236" cy="179" r="6" fill="#F9F9F9" />
                          <circle cx="248" cy="195" r="2.8" fill="#F9F9F9" />
                        </g>
                      </g>
                    )}
                    {mood === 'sleepy' && (
                      <g className="star-lid">
                        <rect x="210" y="148" width="76" height="40" fill="#FFF839" />
                        <line x1="210" y1="188" x2="286" y2="188" stroke="#18181B" strokeWidth="5" strokeLinecap="round" />
                      </g>
                    )}
                  </g>

                  <circle cx="152" cy="186" r="35.5" fill="none" stroke="#18181B" strokeWidth="5.5" />
                  <circle cx="248" cy="186" r="35.5" fill="none" stroke="#18181B" strokeWidth="5.5" />
                  {mood === 'encourage' && (
                    <g fill="none" stroke="#18181B" strokeWidth="5" strokeLinecap="round">
                      <path d="M 130 140 Q 146 134 164 138" />
                      <path d="M 236 138 Q 254 134 270 140" />
                    </g>
                  )}

                  <ellipse cx="122" cy="224" rx="10" ry="5.5" fill="#FF9E66" opacity="0.55" />
                  <ellipse cx="278" cy="224" rx="10" ry="5.5" fill="#FF9E66" opacity="0.55" />

                  {mood === 'celebrate' ? (
                    <g>
                      <path
                        d="M 186 202 Q 200 202 214 202 C 214 218 207 224 200 224 C 193 224 186 218 186 202 Z"
                        fill="#18181B"
                        stroke="#18181B"
                        strokeWidth="3.5"
                        strokeLinejoin="round"
                      />
                      <path d="M 192 216 Q 200 212 208 216 Q 200 223 192 216 Z" fill="#FF6B8B" />
                    </g>
                  ) : mood === 'thinking' ? (
                    <circle cx="204" cy="208" r="5.5" fill="#18181B" />
                  ) : mood === 'encourage' ? (
                    <path d="M 188 204 Q 200 216 212 204" fill="none" stroke="#18181B" strokeWidth="5" strokeLinecap="round" />
                  ) : mood === 'sleepy' ? (
                    <ellipse className="star-mouth" cx="200" cy="210" rx="6" ry="4" fill="#18181B" />
                  ) : (
                    <ellipse cx="200" cy="206" rx="8.5" ry="6.5" fill="#FFB800" stroke="#18181B" strokeWidth="4" />
                  )}
                </g>
              </g>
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
