import React from 'react';

import { type StarMood } from './starActs';

/**
 * The one drawing of น้องดาว, used by StarCharacter and SparkLoadingScreen.
 * It follows the logo: puffy points, dark purple outline, pink cheeks and big shiny eyes.
 * Drawn for a 400 x 400 view box. Arms turn around (122, 236) and (278, 236), feet around (164, 320) and (236, 320).
 * useStarMotion.ts bends the soft-head, soft-arm and soft-forearm paths, so those use absolute commands only.
 */
export const STAR_INK = '#2A0F55';
const YELLOW = '#FFF839';

const HEAD_PATH =
  'M 179.9 58.9 A 24 24 0 0 1 220.1 58.9 C 233.4 79.4 237.2 90.2 241.6 101.2 Q 247.1 113.3 261.8 114.5 ' +
  'C 275.4 114.6 290.3 114.5 318.1 119.5 A 24 24 0 0 1 330.9 160 C 312 179 300.6 186.4 290 193.9 ' +
  'Q 279 202.5 282.2 216.7 C 286 228.5 290.3 240.2 293.6 265.5 A 24 24 0 0 1 260.1 290.6 ' +
  'C 234.9 279.5 223.2 271.4 212.1 264 Q 200 256.5 187.9 264 C 176.8 271.4 165.1 279.5 139.9 290.6 ' +
  'A 24 24 0 0 1 106.4 265.5 C 109.7 240.2 114 228.5 117.8 216.7 Q 121 202.5 110 193.9 ' +
  'C 99.4 186.4 88 179 69.1 160 A 24 24 0 0 1 81.9 119.5 C 109.7 114.5 124.6 114.6 138.2 114.5 ' +
  'Q 152.9 113.3 158.4 101.2 C 162.8 90.2 166.6 79.4 179.9 58.9 Z';
const ARM_PATH = 'M 122 236 C 109 239 101 247 98 258';
/** Both start at the end of ARM_PATH, which is the elbow when the hand is on the face. */
const FOREARM = {
  chin: { d: 'M 98 258 Q 132 274 168 250', finger: 'M 162 250 L 170 230' },
  eye: { d: 'M 98 258 Q 106 226 146 200', finger: undefined },
};

type Side = 'left' | 'right';
const mirror = (side: Side) => (side === 'right' ? 'matrix(-1 0 0 1 400 0)' : undefined);

/** Gradients and eye clips. `id` keeps them apart when several stars share a page. */
export function StarDefs({ id }: { id: string }) {
  return (
    <>
      <linearGradient id={`star-head-${id}`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="78%" stopColor={YELLOW} />
        <stop offset="100%" stopColor="#FFE42B" />
      </linearGradient>
      <linearGradient id={`star-overalls-${id}`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#4A17FF" />
        <stop offset="100%" stopColor="#3300DB" />
      </linearGradient>
      <clipPath id={`star-eye-l-${id}`}>
        <circle cx="157" cy="184" r="30" />
      </clipPath>
      <clipPath id={`star-eye-r-${id}`}>
        <circle cx="243" cy="184" r="30" />
      </clipPath>
    </>
  );
}

export function StarFoot({ side }: { side: Side }) {
  return (
    <rect
      x="139"
      y="318"
      width="50"
      height="33"
      rx="16.5"
      transform={mirror(side)}
      fill={YELLOW}
      stroke={STAR_INK}
      strokeWidth="5.5"
    />
  );
}

export function StarArm({ side }: { side: Side }) {
  return (
    <g fill="none" strokeLinecap="round" transform={mirror(side)}>
      <path className="soft-arm" d={ARM_PATH} stroke={STAR_INK} strokeWidth="38" />
      <path className="soft-arm" d={ARM_PATH} stroke={YELLOW} strokeWidth="27" />
      <path d="M 128 233 L 121 237" stroke={YELLOW} strokeWidth="30" />
      <path className="soft-arm" d="M 91 254 Q 92 249 95 246" stroke="#FFFFFF" strokeWidth="4.5" />
    </g>
  );
}

/** The lower half of an arm whose hand is on the face. It is drawn over the head, while the upper
 * half (StarArm) stays behind it, so the elbow sticks out at the side. */
function StarForearm({ side, to }: { side: Side; to: keyof typeof FOREARM }) {
  const { d, finger } = FOREARM[to];
  return (
    <g fill="none" strokeLinecap="round" transform={mirror(side)}>
      {finger && <path className="soft-forearm" d={finger} stroke={STAR_INK} strokeWidth="23" />}
      <path className="soft-forearm" d={d} stroke={STAR_INK} strokeWidth="38" />
      <path className="soft-forearm" d={d} stroke={YELLOW} strokeWidth="27" />
      {finger && <path className="soft-forearm" d={finger} stroke={YELLOW} strokeWidth="12" />}
    </g>
  );
}

export function StarBody({ id }: { id: string }) {
  return (
    <g stroke={STAR_INK} strokeLinejoin="round">
      <rect x="150" y="240" width="100" height="44" rx="10" fill={YELLOW} strokeWidth="5.5" />
      <path d="M 158 244 L 160 282 M 242 244 L 240 282" fill="none" strokeWidth="25" />
      <path d="M 158 240 L 160 284 M 242 240 L 240 284" fill="none" stroke="#4A17FF" strokeWidth="14.5" />
      <path
        d="M 141 278 C 170 284 230 284 259 278 C 272 296 270 318 258 329 C 246 337 220 337 210 333 C 204 330 203 325 200 325 C 197 325 196 330 190 333 C 180 337 154 337 142 329 C 130 318 128 296 141 278 Z"
        fill={`url(#star-overalls-${id})`}
        strokeWidth="5.5"
      />
      <path
        d="M 180 296 H 220 C 220 312 212 318 200 318 C 188 318 180 312 180 296 Z"
        fill="#5A2BFF"
        strokeWidth="4.5"
      />
      <circle cx="160" cy="287" r="6.5" fill={YELLOW} strokeWidth="4" />
      <circle cx="240" cy="287" r="6.5" fill={YELLOW} strokeWidth="4" />
    </g>
  );
}

function StarEye({ side, id, mood, lookX }: { side: Side; id: string; mood: StarMood; lookX: number }) {
  const cx = side === 'left' ? 157 : 243;
  const pupil = cx + (side === 'left' ? 4 : -4) + lookX;
  return (
    <>
      <circle cx={cx} cy="184" r="31" fill="#FFFFFF" />
      <g clipPath={`url(#star-eye-${side === 'left' ? 'l' : 'r'}-${id})`}>
        {mood === 'celebrate' ? (
          <path
            d={`M ${cx - 17} 191 Q ${cx} 165 ${cx + 17} 191`}
            fill="none"
            stroke={STAR_INK}
            strokeWidth="7.5"
            strokeLinecap="round"
          />
        ) : (
          <g className="star-look">
            <g className="star-pupils">
              <ellipse cx={pupil} cy="186" rx="22" ry="24" fill={STAR_INK} />
              <path
                d={`M ${pupil - 15} 194 A 18 19 0 0 0 ${pupil + 15} 194 A 19 12 0 0 1 ${pupil - 15} 194 Z`}
                fill="#8A60FF"
              />
              <circle cx={pupil - 7} cy="177" r="8" fill="#FFFFFF" />
              <circle cx={pupil + 9} cy="193" r="3.6" fill="#FFFFFF" />
            </g>
          </g>
        )}
        {/* The closed eye. It covers the open one, for blinks too. */}
        {mood !== 'celebrate' && (
          <g className="star-lid">
            <circle cx={cx} cy="184" r="31" fill="#FFFFFF" />
            <path
              d={
                mood === 'listening'
                  ? `M ${cx - 17} 191 Q ${cx} 165 ${cx + 17} 191`
                  : `M ${cx - 17} 183 Q ${cx} 204 ${cx + 17} 183`
              }
              fill="none"
              stroke={STAR_INK}
              strokeWidth="7"
              strokeLinecap="round"
            />
          </g>
        )}
      </g>
      <circle cx={cx} cy="184" r="31" fill="none" stroke={STAR_INK} strokeWidth="5" />
    </>
  );
}

function StarCheek({ cx }: { cx: number }) {
  return (
    <>
      <ellipse cx={cx} cy="217" rx="14.5" ry="8.5" fill="#FF9DAE" />
      <path
        d={`M ${cx - 7} 220 l 2 -6 M ${cx - 1} 220 l 2 -6 M ${cx + 5} 220 l 2 -6`}
        fill="none"
        stroke="#FF6F8B"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </>
  );
}

function StarMouth({ mood }: { mood: StarMood }) {
  if (mood === 'celebrate') {
    return (
      <>
        <path
          d="M 183 207 Q 200 212 217 207 C 218 226 210 235 200 235 C 190 235 182 226 183 207 Z"
          fill={STAR_INK}
          stroke={STAR_INK}
          strokeWidth="4"
          strokeLinejoin="round"
        />
        <path d="M 189 226 Q 200 217 211 226 Q 207 233 200 233 Q 193 233 189 226 Z" fill="#FF7B93" />
      </>
    );
  }
  if (mood === 'thinking') return <ellipse cx="202" cy="213" rx="5.5" ry="6" fill={STAR_INK} />;
  if (mood === 'sleepy') return <ellipse cx="200" cy="213" rx="6" ry="4.5" fill={STAR_INK} />;
  if (mood === 'listening') {
    return (
      <path d="M 188 209 Q 200 221 212 209" fill="none" stroke={STAR_INK} strokeWidth="5" strokeLinecap="round" />
    );
  }
  if (mood === 'encourage') {
    return (
      <path
        d="M 186 208 Q 193 217 200 209 Q 207 217 214 208"
        fill="none"
        stroke={STAR_INK}
        strokeWidth="5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    );
  }
  return (
    <>
      <path
        d="M 188 208 Q 200 212 212 208 C 212 220 207 226 200 226 C 193 226 188 220 188 208 Z"
        fill={STAR_INK}
        stroke={STAR_INK}
        strokeWidth="4"
        strokeLinejoin="round"
      />
      <path d="M 193 221 Q 200 215 207 221 Q 204 225 200 225 Q 196 225 193 221 Z" fill="#FF7B93" />
    </>
  );
}

/** Drawn over the head, inside the same group, so it turns with the head. The band crosses below
 * the top point, which keeps the star outline readable. */
export function StarHeadphones() {
  const band = 'M 105 160 C 112 90 288 90 295 160';
  return (
    <g strokeLinecap="round" strokeLinejoin="round">
      <path className="soft-head" d={band} fill="none" stroke={STAR_INK} strokeWidth="19" />
      <path className="soft-head" d={band} fill="none" stroke="#4A17FF" strokeWidth="9" />
      {(['left', 'right'] as const).map((side) => (
        <g key={side} transform={mirror(side)} stroke={STAR_INK} strokeWidth="5.5">
          <rect x="104" y="157" width="15" height="42" rx="7.5" fill="#8A60FF" />
          <rect x="84" y="151" width="27" height="54" rx="13.5" fill="#4A17FF" />
          <path d="M 92.5 169 q 0 -6 4 -8.5" fill="none" stroke="#FFFFFF" strokeWidth="4.5" />
        </g>
      ))}
    </g>
  );
}

/** Head and face. `lookX` turns the eyes sideways, for walking. */
export function StarHead({ id, mood, lookX = 0 }: { id: string; mood: StarMood; lookX?: number }) {
  return (
    <>
      <path
        className="soft-head"
        d={HEAD_PATH}
        fill={`url(#star-head-${id})`}
        stroke={STAR_INK}
        strokeWidth="6"
        strokeLinejoin="round"
      />
      <g fill="none" stroke="#FFFFFF" strokeLinecap="round">
        <path className="soft-head" d="M 187 83 Q 178 95 173 108" strokeWidth="9" />
        <path className="soft-head" d="M 168 121 L 167 124" strokeWidth="8" />
        <path className="soft-head" d="M 84 148 Q 95 141 108 139" strokeWidth="8" />
        <path className="soft-head" d="M 296 139 Q 306 140 315 145" strokeWidth="7" />
      </g>
      <g className="star-face">
        <StarEye side="left" id={id} mood={mood} lookX={lookX} />
        <StarEye side="right" id={id} mood={mood} lookX={lookX} />
        {mood === 'encourage' && (
          <g className="star-brows" fill="none" stroke={STAR_INK} strokeWidth="5" strokeLinecap="round">
            <path d="M 138 146 Q 151 136 167 134" />
            <path d="M 233 134 Q 249 136 262 146" />
          </g>
        )}
        <StarCheek cx={129} />
        <StarCheek cx={271} />
        <g className="star-mouth">
          <StarMouth mood={mood} />
        </g>
      </g>
    </>
  );
}

/** The whole star with its shadow. The ids are the parts that useStarMotion.ts moves; their pivots
 * are in globals.css under .star-svg, which the surrounding <svg> needs. */
export function StarFigure({ id, mood, lookX = 0 }: { id: string; mood: StarMood; lookX?: number }) {
  return (
    <>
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
          <g id="right-arm">
            <StarArm side="right" />
          </g>
          <StarBody id={id} />
          <g id="star-head-group">
            <StarHead id={id} mood={mood} lookX={lookX} />
            {mood === 'listening' && <StarHeadphones />}
          </g>
          {mood === 'thinking' && (
            <g id="right-forearm">
              <StarForearm side="right" to="chin" />
            </g>
          )}
          {/* Shown only while the star rubs its eye. */}
          {mood === 'sleepy' && (
            <g id="left-forearm">
              <StarForearm side="left" to="eye" />
            </g>
          )}
        </g>
      </g>
    </>
  );
}
