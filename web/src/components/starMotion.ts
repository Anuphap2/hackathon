import { type StarAct, type StarMood } from './starActs';

/**
 * How น้องดาว moves. Every rig control is a small spring, so parts overshoot, settle and drag
 * behind each other instead of stopping together. An act is a list of beats that move the
 * springs' targets; jumps follow a real arc. Nothing here touches the DOM (see useStarMotion.ts).
 *
 * Units: degrees for turns (clockwise is positive), drawing units for distances (the drawing is
 * 400 wide, y points down), and a fraction for sq, mouthX, mouthY, fx and fxB.
 */

/** [swings per second, damping]. Lower damping jiggles longer. */
const SPRINGS = {
  x: [2.3, 0.75],
  rot: [1.8, 0.5],
  /** Squash and stretch of the whole star: -0.08 is 8% shorter and a little wider. */
  sq: [3.1, 0.34],
  bodyRot: [2.3, 0.5],
  headRot: [2, 0.44],
  headY: [2.9, 0.42],
  /** Past 70 the left elbow folds and the hand goes to the eye, which it reaches at 162. */
  armL: [2.4, 0.42],
  armR: [2.4, 0.42],
  /** Pushes a raised hand out from behind the head. */
  outL: [3, 0.8],
  outR: [3, 0.8],
  footL: [4.2, 0.55],
  footR: [4.2, 0.55],
  stepL: [4.2, 0.8],
  stepR: [4.2, 0.8],
  lookX: [5, 0.85],
  lookY: [5, 0.85],
  lid: [9, 1],
  mouthX: [3.8, 0.45],
  mouthY: [3.8, 0.45],
  brow: [3.4, 0.45],
  fx: [2.4, 0.36],
  fxB: [2.9, 0.36],
  // Never aimed by an act: these only react to the movement of the parts above.
  tipX: [2.7, 0.26],
  tipY: [3, 0.28],
  bendL: [3.3, 0.32],
  bendR: [3.3, 0.32],
} as const;

export type Channel = keyof typeof SPRINGS;
type Pose = Partial<Record<Channel, number>>;
const CHANNELS = Object.keys(SPRINGS) as Channel[];

/** `walk` is only for the loading screen, so it is not one of the moods. */
export type MotionMood = StarMood | 'walk';

/** Resting pose of each mood. The same poses are in globals.css for the first paint. */
const BASE: Record<MotionMood, Pose> = {
  idle: {},
  celebrate: { armL: 84, armR: -84, outL: 8, outR: 8 },
  thinking: { armL: -12, headRot: 8 },
  encourage: {},
  sleepy: { headRot: 6, lid: 1 },
  listening: { armR: -84, outR: 8 },
  walk: {},
};

interface Beat {
  at: number;
  /** New targets, measured from the mood's resting pose. */
  to?: Pose;
  /** Seconds the targets take to get there. Long for calm moves, short for snappy ones. */
  over?: number;
  /** A push: changes speed, not the target. */
  kick?: Pose;
  hop?: { height: number; air: number; flip?: boolean };
  blink?: boolean;
  /** Dust behind a foot. */
  puff?: 'a' | 'b';
}

interface Act {
  /** The springs then settle for up to a second, so an act stays under 5 seconds. */
  dur: number;
  /** Starts over without a pause. Every sway must fit a whole number of times into dur. */
  loop?: boolean;
  beats: Beat[];
  /** Slow waves on top of the beats: [amount, times per second, phase from 0 to 1]. */
  sway?: Partial<Record<Channel, [number, number, number?]>>;
}

/** Crouch, push off, land. The crouch is what makes a jump look heavy enough to be real. */
function jump(
  at: number,
  height: number,
  air: number,
  { crouch, up, land, flip }: { crouch?: Pose; up?: Pose; land?: Pose; flip?: boolean } = {},
): Beat[] {
  const off = at + 0.2;
  return [
    { at, to: { sq: -0.07, headY: 4, ...crouch }, over: 0.13 },
    { at: off, to: { sq: 0, headY: 0, ...up }, over: 0.06, hop: { height, air, flip }, kick: { fx: 9 } },
    { at: off + air * 0.5, kick: { fxB: 11 } },
    { at: off + air, to: land, over: 0.1 },
  ];
}

/** One channel going back and forth between two values. */
function shake(channel: Channel, at: number, every: number, values: number[]): Beat[] {
  return values.map((value, i) => ({ at: at + i * every, to: { [channel]: value }, over: every * 0.6 }));
}

/** Seconds for one step of the walk. */
const WALK_STEP = 0.48;

const HOME: Pose = Object.fromEntries(CHANNELS.map((c) => [c, 0]));

const ACTS: Record<MotionMood, Act[]> = {
  idle: [
    // Breathe and glance around. The eyes lead, the head follows.
    {
      dur: 3.9,
      sway: { sq: [0.014, 0.5, 0], armL: [3, 0.5, 0.15], armR: [-3, 0.5, 0.15] },
      beats: [
        { at: 0.35, to: { lookX: 8, lookY: -2 }, over: 0.05, blink: true },
        { at: 0.45, to: { headRot: 6, rot: 1, bodyRot: 1 }, over: 0.2 },
        { at: 1.4, to: { lookX: -8, lookY: 1 }, over: 0.05, blink: true },
        { at: 1.5, to: { headRot: -6, rot: -1, bodyRot: -1 }, over: 0.25 },
        { at: 2.4, to: { lookX: 0, lookY: 0 }, over: 0.05, blink: true },
        { at: 2.48, to: { headRot: 0, rot: 0, bodyRot: 0, sq: -0.04, headY: 3 }, over: 0.16 },
        { at: 2.72, to: { sq: 0.03, headY: -3, mouthY: 0.35, mouthX: 0.1, armL: 16, armR: -16 }, over: 0.08 },
        { at: 3.2, to: HOME, over: 0.25 },
      ],
    },
    // Wave hello.
    {
      dur: 2.9,
      beats: [
        { at: 0, to: { armR: 14, headRot: -4, sq: -0.045, headY: 3, bodyRot: -1.5 }, over: 0.14 },
        {
          at: 0.2,
          to: { armR: -62, outR: 15, armL: 10, headRot: 7, headY: -2, bodyRot: 2, rot: 2, sq: 0.025, mouthY: 0.35 },
          over: 0.14,
          blink: true,
        },
        ...shake('armR', 0.56, 0.21, [-40, -74, -40, -74, -40, -70]),
        ...shake('headRot', 0.66, 0.42, [5, 9, 5]),
        { at: 1.9, to: { armR: 0, outR: 0, armL: 0, headRot: -2, sq: -0.02 }, over: 0.22, blink: true },
        { at: 2.2, to: HOME, over: 0.25 },
      ],
    },
    // Little hops from side to side.
    {
      dur: 2.6,
      beats: [
        ...jump(0.05, 20, 0.34, {
          crouch: { rot: 3, lookX: -7 },
          up: { x: -15, rot: -5, armL: 26, armR: -8, footR: 5, mouthY: 0.25 },
          land: { rot: -1, armL: 6, armR: 0, footR: 0 },
        }),
        ...jump(0.72, 24, 0.38, {
          crouch: { rot: -4, lookX: 7 },
          up: { x: 15, rot: 5, armR: -26, armL: 8, footL: 5, mouthY: 0.35 },
          land: { rot: 1, armR: -6, armL: 0, footL: 0 },
        }),
        ...jump(1.44, 16, 0.32, {
          crouch: { rot: 3, lookX: 0 },
          up: { x: 0, rot: 0, armL: 20, armR: -20 },
          land: HOME,
        }),
        { at: 1.98, blink: true },
      ],
    },
  ],
  celebrate: [
    // Three jumps, each smaller than the last.
    {
      dur: 2.6,
      beats: [
        ...jump(0, 46, 0.5, {
          crouch: { armL: -44, armR: 44, mouthY: -0.2 },
          up: { armL: -10, armR: 10, outL: 8, outR: 8, mouthY: 0.3, mouthX: 0.08 },
          land: { armL: -14, armR: 14, headRot: 5 },
        }),
        ...jump(0.8, 32, 0.42, {
          crouch: { armL: -30, armR: 30, headRot: 5 },
          up: { armL: -10, armR: 10, headRot: -5 },
          land: { armL: -12, armR: 12 },
        }),
        ...jump(1.52, 14, 0.28, {
          crouch: { armL: -14, armR: 14, sq: -0.05 },
          up: { armL: -8, armR: 8, headRot: 3 },
          land: HOME,
        }),
      ],
    },
    // A flip, a wobbly landing, then a proud little bow.
    {
      dur: 2.7,
      beats: [
        ...jump(0, 54, 0.64, {
          crouch: { armL: -52, armR: 52, sq: -0.085, headY: 6, rot: -3 },
          up: { armL: -20, armR: 20, rot: 0, mouthY: 0.3 },
          land: { armL: -6, armR: 6, outL: 6, outR: 6, rot: 4 },
          flip: true,
        }),
        { at: 1.1, to: { rot: -3, headRot: -5, armL: 0, armR: 0 }, over: 0.12 },
        { at: 1.34, to: { rot: 0, headRot: 0 }, over: 0.12 },
        { at: 1.62, to: { sq: -0.045, headY: 6, headRot: 5, armL: -24, armR: 24 }, over: 0.2 },
        { at: 1.98, to: HOME, over: 0.1, kick: { sq: 0.7, fx: 9, fxB: 9 } },
      ],
    },
    // Fist pumps, left and right, then both.
    {
      dur: 2.7,
      beats: [
        { at: 0, to: { armL: -34, armR: 34, sq: -0.05, headY: 4 }, over: 0.12 },
        ...[0, 1, 2, 3].flatMap((i): Beat[] => {
          const s = i % 2 ? -1 : 1;
          return [
            {
              at: 0.2 + i * 0.32,
              to: {
                armL: s > 0 ? 0 : -52,
                armR: s > 0 ? 52 : 0,
                outL: 6,
                outR: 6,
                headRot: 7 * s,
                bodyRot: 2 * s,
                x: 5 * s,
                sq: 0.03,
                headY: -2,
              },
              over: 0.08,
              kick: { fx: 4, fxB: 4 },
            },
            { at: 0.36 + i * 0.32, to: { sq: -0.03, headY: 3 }, over: 0.08 },
          ];
        }),
        ...jump(1.52, 20, 0.34, {
          crouch: { armL: -40, armR: 40, headRot: 0, bodyRot: 0, x: 0 },
          up: { armL: -8, armR: 8, mouthY: 0.3 },
          land: HOME,
        }),
      ],
    },
  ],
  thinking: [
    // Tap the chin, looking from one corner to the other.
    {
      dur: 3.9,
      sway: { rot: [1.2, 0.4, 0], fx: [0.16, 0.7, 0], sq: [0.01, 0.5, 0.2] },
      beats: [
        { at: 0.15, to: { lookX: -6, lookY: -8 }, over: 0.06, blink: true },
        { at: 0.24, to: { headRot: 4, bodyRot: 1.5 }, over: 0.3 },
        ...shake('armR', 0.65, 0.15, [-10, 0, -10, 0]),
        { at: 1.75, to: { lookX: 7, lookY: -8 }, over: 0.06, blink: true },
        { at: 1.84, to: { headRot: -9, bodyRot: -1.5 }, over: 0.3 },
        ...shake('armR', 2.2, 0.15, [-10, 0, -10, 0]),
        { at: 3.1, to: HOME, over: 0.35, blink: true },
      ],
    },
    // Look up, tap, then "oh!".
    {
      dur: 3.5,
      sway: { fx: [0.16, 0.7, 0], sq: [0.01, 0.5, 0] },
      beats: [
        { at: 0.1, to: { lookX: -4, lookY: -11 }, over: 0.08 },
        { at: 0.2, to: { headRot: -15, bodyRot: -2.5, headY: -2 }, over: 0.4 },
        ...shake('armR', 0.85, 0.16, [-9, 0, -9, 0, -9, 0]),
        { at: 1.9, to: { sq: -0.05, headY: 4, headRot: -8, lookX: 0, lookY: 2 }, over: 0.14, blink: true },
        {
          at: 2.12,
          to: { sq: 0.035, headY: -4, headRot: -4, bodyRot: 0, mouthX: 0.4, mouthY: 0.5, lookY: -2, armL: 26 },
          over: 0.07,
          kick: { fx: 11 },
        },
        { at: 2.75, to: HOME, over: 0.3, blink: true },
      ],
    },
    // Pace back and forth, two steps each way.
    {
      dur: 3.6,
      sway: { fx: [0.16, 0.7, 0] },
      beats: [
        { at: 0, to: { lookX: -8 }, over: 0.06 },
        ...[-8, -16, -8, 0, 8, 16, 8, 0].flatMap((x, i, all): Beat[] => {
          const way = x > (all[i - 1] ?? 0) ? 1 : -1;
          const left = i % 2 === 0;
          const at = 0.12 + i * 0.32 + (i > 1 ? 0.14 : 0) + (i > 5 ? 0.14 : 0);
          return [
            {
              at,
              to: { x, footL: left ? 9 : 0, footR: left ? 0 : 9, rot: left ? 2.4 : -2.4, sq: 0.022, headY: -2 },
              over: 0.14,
            },
            {
              at: at + 0.17,
              to: { footL: 0, footR: 0, sq: -0.028, headY: 3, headRot: way * 3, lookX: (i === 1 || i > 4 ? -way : way) * 8 },
              over: 0.08,
            },
          ];
        }),
        { at: 3.0, to: HOME, over: 0.25, blink: true },
      ],
    },
  ],
  encourage: [
    // Tilt the head and nod: "it's ok".
    {
      dur: 3.1,
      sway: { sq: [0.01, 0.5, 0], fx: [0.18, 1.1, 0] },
      beats: [
        { at: 0, to: { headRot: 3, sq: -0.02 }, over: 0.14 },
        { at: 0.2, to: { headRot: -10, bodyRot: -2, rot: -1, armL: 10, armR: -10, brow: -3, sq: 0 }, over: 0.28, blink: true },
        { at: 0.75, to: { headY: 8, sq: -0.025, lookY: 3 }, over: 0.14 },
        { at: 0.97, to: { headY: -1, sq: 0.01, lookY: 0 }, over: 0.14 },
        { at: 1.25, to: { headY: 8, sq: -0.025, lookY: 3 }, over: 0.14 },
        { at: 1.47, to: { headY: 0, sq: 0, lookY: 0 }, over: 0.16, kick: { fx: 7 } },
        { at: 2.2, to: HOME, over: 0.35, blink: true },
      ],
    },
    // Thumbs up.
    {
      dur: 2.8,
      sway: { fx: [0.18, 1.1, 0] },
      beats: [
        { at: 0, to: { armR: 20, sq: -0.055, headY: 4, headRot: -4, bodyRot: -2 }, over: 0.14 },
        {
          at: 0.22,
          to: { armR: -76, outR: 14, armL: 8, sq: 0.02, headY: -2, headRot: 8, bodyRot: 2, brow: -4 },
          over: 0.1,
          kick: { fx: 8 },
          blink: true,
        },
        { at: 0.95, to: { armR: -54, sq: -0.035, headY: 4 }, over: 0.12 },
        { at: 1.13, to: { armR: -78, sq: 0.015, headY: -1 }, over: 0.08, kick: { fx: 8 } },
        { at: 1.85, to: { ...HOME, sq: -0.02 }, over: 0.25, blink: true },
        { at: 2.1, to: { sq: 0 }, over: 0.15 },
      ],
    },
    // Both fists: "you can do it".
    {
      dur: 2.7,
      sway: { fx: [0.18, 1.1, 0] },
      beats: [
        { at: 0, to: { armL: -14, armR: 14, sq: -0.055, headY: 5 }, over: 0.14 },
        { at: 0.2, to: { armL: 74, armR: -74, outL: 14, outR: 14, sq: 0.025, headY: -2, brow: -4 }, over: 0.12, blink: true },
        { at: 0.62, to: { armL: 40, armR: -40, sq: -0.05, headY: 6 }, over: 0.12 },
        { at: 0.8, to: { armL: 76, armR: -76, sq: 0.02, headY: -2 }, over: 0.08, kick: { fx: 7 } },
        ...jump(1.12, 14, 0.28, {
          crouch: { armL: 38, armR: -38 },
          up: { armL: 78, armR: -78 },
          land: { armL: 72, armR: -72 },
        }),
        { at: 2.0, to: HOME, over: 0.28, blink: true },
      ],
    },
  ],
  sleepy: [
    // A long yawn, then rub an eye.
    {
      dur: 4.1,
      sway: { fx: [0.22, 0.6, 0], fxB: [0.26, 0.6, 0.35] },
      beats: [
        {
          at: 0.1,
          to: { sq: 0.045, headRot: -13, headY: -4, mouthX: 0.7, mouthY: 2.4, armL: 24, armR: -24 },
          over: 0.75,
        },
        { at: 1.3, to: { sq: -0.045, headRot: 5, headY: 6, mouthX: 0, mouthY: 0, armL: -4, armR: 4 }, over: 0.3 },
        { at: 1.72, to: { armL: 162, headRot: -4, headY: 2, sq: -0.01, armR: 0 }, over: 0.34 },
        ...shake('armL', 2.2, 0.13, [172, 156, 172, 156, 172]),
        ...shake('headRot', 2.24, 0.26, [-7, -3, -7]),
        { at: 2.95, to: { armL: 0, headRot: 0, headY: 0, sq: 0 }, over: 0.36 },
        { at: 3.25, to: { lid: -1 }, over: 0.04 },
        { at: 3.55, blink: true },
        { at: 3.8, to: { lid: 0 }, over: 0.06 },
      ],
    },
    // Doze off, catch yourself, pretend nothing happened.
    {
      dur: 3.8,
      sway: { fx: [0.22, 0.6, 0], fxB: [0.26, 0.6, 0.35] },
      beats: [
        { at: 0.1, to: { headRot: 6, headY: 3, sq: -0.01 }, over: 0.5 },
        { at: 0.75, to: { headRot: 17, headY: 8, bodyRot: 4, rot: 1.5, sq: -0.03, armL: -6, armR: 8 }, over: 0.8 },
        {
          at: 1.72,
          to: { headRot: -9, headY: -4, bodyRot: -1, rot: 0, sq: 0.03, lid: -1, armL: 34, armR: -34, mouthX: 0.3, mouthY: 0.7 },
          over: 0.06,
          kick: { fx: -4, fxB: -4 },
        },
        { at: 2.05, to: { lookX: -8, headRot: -12, armL: 6, armR: -6, sq: 0, headY: 0, mouthX: 0, mouthY: 0 }, over: 0.07 },
        { at: 2.45, to: { lookX: 8, headRot: 2 }, over: 0.07, blink: true },
        { at: 2.85, to: { lookX: 0 }, over: 0.05 },
        { at: 2.95, to: { ...HOME, headY: 2 }, over: 0.45 },
        { at: 3.45, to: { headY: 0 }, over: 0.2 },
      ],
    },
    // Wake up, hop, wave.
    {
      dur: 3.4,
      beats: [
        { at: 0, to: { fx: -1, fxB: -1 }, over: 0.12 },
        ...jump(0.05, 24, 0.38, {
          crouch: { headRot: -2 },
          up: { lid: -1, headRot: -8, armL: 40, armR: -40, mouthX: 0.35, mouthY: 1.2 },
          land: { headRot: -4, armL: 10, armR: 12, mouthX: 0.4, mouthY: 0.3 },
        }),
        { at: 0.95, to: { armR: -62, outR: 15, headRot: 0, sq: 0.015 }, over: 0.14, blink: true },
        ...shake('armR', 1.25, 0.21, [-40, -74, -40, -74, -44]),
        { at: 2.3, to: { armR: 0, outR: 0, armL: 0, headRot: -4 }, over: 0.25, blink: true },
        { at: 2.65, to: HOME, over: 0.3 },
      ],
    },
  ],
  listening: [
    // Eyes closed, swaying with the voice. Hips lead, head and free hand trail behind.
    {
      dur: 4,
      sway: {
        rot: [2, 0.5, 0],
        bodyRot: [2.2, 0.5, -0.06],
        headRot: [6.5, 0.5, -0.14],
        armL: [9, 0.5, -0.24],
        armR: [5, 0.5, -0.24],
        sq: [0.02, 1, 0.1],
        headY: [2.4, 1, 0],
      },
      beats: [
        { at: 0.22, to: { lid: 1, mouthX: 0.12, mouthY: 0.12 }, over: 0.05 },
        ...[0.5, 1.5, 2.5, 3.2].flatMap((at): Beat[] => [
          { at, to: { footL: 8 }, over: 0.08 },
          { at: at + 0.16, to: { footL: 0 }, over: 0.05 },
        ]),
        { at: 3.6, to: HOME, over: 0.05 },
        { at: 3.85, blink: true },
      ],
    },
  ],
  walk: [
    // Small bouncy steps, leaning into the walk. Runs for as long as something is loading.
    {
      dur: WALK_STEP * 8,
      loop: true,
      sway: {
        stepL: [11, 0.5 / WALK_STEP, -0.25],
        stepR: [11, 0.5 / WALK_STEP, 0.25],
        armL: [30, 0.5 / WALK_STEP, -0.2],
        armR: [30, 0.5 / WALK_STEP, -0.2],
        rot: [1.8, 0.5 / WALK_STEP, -0.1],
        headRot: [2.6, 0.5 / WALK_STEP, 0.3],
      },
      beats: [
        { at: 0, to: { bodyRot: 4 }, over: 0.3 },
        ...[0, 1, 2, 3, 4, 5, 6, 7].flatMap((i): Beat[] => {
          const foot = i % 2 ? 'footR' : 'footL';
          const at = i * WALK_STEP;
          return [
            { at, to: { [foot]: 13 }, over: 0.1, hop: { height: 10, air: 0.3 }, blink: i === 3 },
            { at: at + 0.2, to: { [foot]: 0 }, over: 0.08 },
            { at: at + 0.3, puff: i % 2 ? 'b' : 'a' },
          ];
        }),
      ],
    },
  ],
};

export const actCount = (mood: MotionMood) => ACTS[mood].length;

const STEP = 1 / 240;
const BLINK = 0.17;
const PUFF = 0.5;
const smooth = (t: number) => {
  const u = Math.min(1, Math.max(0, t));
  return u * u * (3 - 2 * u);
};
const clamp = (v: number, low: number, high: number) => Math.min(high, Math.max(low, v));

interface Spring {
  x: number;
  v: number;
  from: number;
  to: number;
  at: number;
  over: number;
}

export interface StarFrame {
  value: Record<Channel, number>;
  /** Height above the ground, negative while in the air. */
  y: number;
  flip: number;
  /** 1 is open, 0 is shut. */
  open: number;
  /** Age of each dust puff: 0 is new, 1 is gone. */
  puff: { a: number; b: number };
}

export class StarSim {
  private springs = {} as Record<Channel, Spring>;
  private base: Pose;
  private act: Act | null = null;
  private clock = 0;
  private actStart = 0;
  private swayStart = 0;
  private nextBeat = 0;
  private y = 0;
  private vy = 0;
  private hop: { start: number; air: number; gravity: number; flip: boolean } | null = null;
  private blinkStart = -1;
  private puffStart = { a: -PUFF, b: -PUFF };
  private leftover = 0;

  constructor(private mood: MotionMood) {
    this.base = BASE[mood];
    for (const c of CHANNELS) {
      const x = this.base[c] ?? 0;
      this.springs[c] = { x, v: 0, from: x, to: x, at: 0, over: 0 };
    }
  }

  setMood(mood: MotionMood) {
    if (mood === this.mood) return;
    this.mood = mood;
    this.base = BASE[mood];
    this.stop();
    // The heart, question mark or sparkles of the new mood pop in from nothing.
    for (const c of ['fx', 'fxB'] as const) this.springs[c].x = -1;
  }

  play(act: StarAct) {
    this.stop();
    this.act = ACTS[this.mood][act - 1] ?? ACTS[this.mood][0];
    this.actStart = this.swayStart = this.clock;
    this.nextBeat = 0;
  }

  /** Drop the act and let every spring settle back into the resting pose. */
  stop() {
    this.act = null;
    this.aim(HOME, 0.2);
  }

  /** A finger poking something soft. */
  poke() {
    this.stop();
    this.push({ sq: -2.3, headY: 40, armL: 260, armR: -260, tipY: 90, mouthY: 4, fx: 8, fxB: 8 });
    this.blinkStart = this.clock;
  }

  get playing() {
    return this.act !== null;
  }

  get settled() {
    if (this.act || this.hop || this.blinkStart >= 0) return false;
    if (this.clock < Math.max(this.puffStart.a, this.puffStart.b) + PUFF) return false;
    return CHANNELS.every((c) => {
      const s = this.springs[c];
      const size = c === 'sq' || c === 'lid' || c.startsWith('mouth') || c.startsWith('fx') ? 0.004 : 0.25;
      return this.clock > s.at + s.over && Math.abs(s.x - s.to) < size && Math.abs(s.v) < size * 14;
    });
  }

  step(seconds: number) {
    this.leftover += seconds;
    while (this.leftover >= STEP) {
      this.leftover -= STEP;
      this.tick();
    }
  }

  frame(): StarFrame {
    const value = {} as Record<Channel, number>;
    for (const c of CHANNELS) value[c] = this.springs[c].x;
    value.sq = clamp(value.sq, -0.1, 0.09);
    value.headY = clamp(value.headY, -7, 10);
    value.tipX = clamp(value.tipX, -13, 13);
    value.tipY = clamp(value.tipY, -11, 13);
    value.bendL = clamp(value.bendL, -42, 42);
    value.bendR = clamp(value.bendR, -42, 42);
    const spin = this.hop?.flip ? smooth((this.clock - this.hop.start) / this.hop.air) * 360 : 0;
    const shut = this.blinkStart < 0 ? 0 : Math.sin((Math.PI * (this.clock - this.blinkStart)) / BLINK);
    const age = (start: number) => clamp((this.clock - start) / PUFF, 0, 1);
    return {
      value,
      y: this.y,
      flip: spin,
      open: 1 - clamp(Math.max(shut * 1.25, value.lid), 0, 0.94),
      puff: { a: age(this.puffStart.a), b: age(this.puffStart.b) },
    };
  }

  private aim(pose: Pose, over: number) {
    for (const c of Object.keys(pose) as Channel[]) {
      const s = this.springs[c];
      s.from = this.target(s);
      s.to = (this.base[c] ?? 0) + (pose[c] ?? 0);
      s.at = this.clock;
      s.over = over;
    }
  }

  private push(kick: Pose) {
    for (const c of Object.keys(kick) as Channel[]) this.springs[c].v += kick[c] ?? 0;
  }

  private target(s: Spring) {
    return s.over > 0 ? s.from + (s.to - s.from) * smooth((this.clock - s.at) / s.over) : s.to;
  }

  private tick() {
    this.clock += STEP;
    const s = this.springs;
    const act = this.act;
    const t = this.clock - this.actStart;

    if (act) {
      while (this.nextBeat < act.beats.length) {
        const beat = act.beats[this.nextBeat]!;
        if (beat.at > t) break;
        this.nextBeat++;
        if (beat.to) this.aim(beat.to, beat.over ?? 0.1);
        if (beat.kick) this.push(beat.kick);
        if (beat.blink) this.blinkStart = this.clock;
        if (beat.puff) this.puffStart[beat.puff] = this.clock;
        if (beat.hop) {
          const { height, air, flip = false } = beat.hop;
          this.hop = { start: this.clock, air, gravity: (8 * height) / (air * air), flip };
          this.vy = (-4 * height) / air;
          this.push({ sq: 0.9 });
        }
      }
      if (t >= act.dur) {
        if (act.loop) {
          this.actStart += act.dur;
          this.nextBeat = 0;
        } else this.stop();
      }
    }
    if (this.blinkStart >= 0 && this.clock - this.blinkStart > BLINK) this.blinkStart = -1;

    const before = {
      vy: this.vy,
      vx: s.x.v,
      lean: s.rot.v + s.bodyRot.v,
      head: s.rot.v + s.bodyRot.v + s.headRot.v,
      armL: s.armL.v,
      armR: s.armR.v,
    };

    if (this.hop) {
      this.vy += this.hop.gravity * STEP;
      this.y += this.vy * STEP;
      if (this.y >= 0) {
        s.sq.v -= this.vy * 0.0068;
        this.y = 0;
        this.vy = 0;
        this.hop = null;
      }
    }

    const fadeOut = act && !act.loop ? smooth((act.dur - t) / 0.6) : 1;
    const fade = act ? smooth((this.clock - this.swayStart) / 0.5) * fadeOut : 0;
    for (const c of CHANNELS) {
      const spring = s[c];
      const [hz, damping] = SPRINGS[c];
      const w = 2 * Math.PI * hz;
      let goal = this.target(spring);
      const wave = act?.sway?.[c];
      if (wave) goal += wave[0] * fade * Math.sin(2 * Math.PI * (wave[1] * t + (wave[2] ?? 0)));
      if (c === 'sq') goal += Math.abs(this.vy) * 0.00015;
      spring.v += (w * w * (goal - spring.x) - 2 * damping * w * spring.v) * STEP;
      spring.x += spring.v * STEP;
    }

    // Loose parts keep their old speed for a moment when the part they hang from changes speed.
    const dvy = this.vy - before.vy;
    const dvx = s.x.v - before.vx;
    const dLean = s.rot.v + s.bodyRot.v - before.lean;
    const dHead = s.rot.v + s.bodyRot.v + s.headRot.v - before.head;
    s.tipY.v -= dvy * 0.8;
    s.tipX.v -= dvx * 0.5 + dHead * 1.5;
    s.headY.v -= dvy * 0.24;
    s.headRot.v -= dLean * 0.45 + dvx * 0.25;
    s.armL.v += dvy * 0.62 - dLean * 0.5;
    s.armR.v -= dvy * 0.62 + dLean * 0.5;
    s.bendL.v -= (s.armL.v - before.armL) * 0.6;
    s.bendR.v -= (s.armR.v - before.armR) * 0.6;
  }
}
