import { useCallback, useEffect, useLayoutEffect, useRef, type RefObject } from 'react';

import { type StarAct } from './starActs';
import { StarSim, actCount, type MotionMood, type StarFrame } from './starMotion';

type Bend = (x: number, y: number) => [number, number];
type Part = { el: SVGElement; draw: (f: StarFrame) => string };
type Outline = { el: SVGPathElement; draw: (f: StarFrame) => string };

/** Moves every point of a path. Paths here use absolute M, L, C, Q, A and Z only. */
export function bendPath(d: string, bend: Bend): string {
  return d.replace(/([MLCQAZ])([^MLCQAZ]*)/g, (_, command: string, rest: string) => {
    const n = rest.trim().split(/[\s,]+/).filter(Boolean).map(Number);
    const fixed = command === 'A' ? n.splice(0, 5) : [];
    const moved: number[] = [];
    for (let i = 0; i < n.length; i += 2) moved.push(...bend(n[i]!, n[i + 1]!));
    return `${command} ${[...fixed, ...moved.map((v) => Math.round(v * 10) / 10)].join(' ')} `;
  });
}

const upTo1 = (v: number) => Math.min(1, Math.max(0, v));

/** The points of the star are soft: the further out, the more they trail behind the middle. */
function softHead({ value: { tipX, tipY } }: StarFrame): Bend {
  return (x, y) => {
    const side = Math.sign(x - 200);
    const top = upTo1((175 - y) / 125) ** 2;
    const wing = y < 205 ? upTo1((Math.abs(x - 200) - 60) / 75) ** 2 : 0;
    const leg = upTo1((y - 205) / 80) ** 2;
    return [
      x + tipX * (top - 0.25 * leg) + side * tipY * 0.35 * leg,
      y + tipY * (0.75 * top + wing + 0.35 * leg) + side * tipX * 0.3 * wing,
    ];
  };
}

/** An arm curls from the shoulder (122, 236) to the hand. */
function softArm(degrees: number): Bend {
  return (x, y) => {
    const dx = x - 122;
    const dy = y - 236;
    const angle = (degrees * Math.PI * upTo1(Math.hypot(dx, dy) / 33) ** 1.5) / 180;
    return [
      122 + dx * Math.cos(angle) - dy * Math.sin(angle),
      236 + dx * Math.sin(angle) + dy * Math.cos(angle),
    ];
  };
}

/** How far the left forearm is folded up to the eye: 0 is not at all, 1 is all the way. */
const foldL = (f: StarFrame) => Math.min(1.12, Math.max(0, (f.value.armL - 70) / 92));

/** The forearm grows out of the elbow (98, 258), wherever the bend of the upper arm puts it. */
function softForearm(degrees: number, reach: number, follow: Bend = (x, y) => [x, y]): Bend {
  const [elbowX, elbowY] = softArm(degrees)(98, 258);
  return (x, y) => {
    const [toX, toY] = follow(x, y);
    const far = upTo1(Math.hypot(x - 98, y - 258) / 65);
    return [
      elbowX + reach * (x - 98 + far * (toX - x)),
      elbowY + reach * (y - 258 + far * (toY - y)),
    ];
  };
}

/** Where a point on the chin goes when the head moves away from its resting tilt of 8 degrees.
 * The right arm is a mirrored drawing, so x runs the other way here. */
function chin({ value: { headRot, headY } }: StarFrame): Bend {
  const angle = ((headRot - 8) * Math.PI) / 180;
  return (x, y) => {
    const dx = 200 - x;
    const dy = y - 235;
    return [
      200 - (dx * Math.cos(angle) - dy * Math.sin(angle)),
      235 + headY + dx * Math.sin(angle) + dy * Math.cos(angle),
    ];
  };
}

const armTransform = (turn: number, push: number, side: 1 | -1) =>
  `rotate(${turn.toFixed(2)}deg) translate(${(-side * push).toFixed(2)}px, ${push.toFixed(2)}px)`;

/** Finds the parts of one drawing and returns a function that poses them. */
export function bindStar(svg: SVGSVGElement) {
  const parts: Part[] = [];
  const outlines: Outline[] = [];
  const add = (selector: string, draw: Part['draw']) =>
    svg.querySelectorAll<SVGElement>(selector).forEach((el) => parts.push({ el, draw }));
  const soften = (selector: string, bend: (f: StarFrame) => Bend) =>
    svg.querySelectorAll<SVGPathElement>(selector).forEach((el) => {
      const d = (el.dataset.d ??= el.getAttribute('d') ?? '');
      outlines.push({ el, draw: (f) => bendPath(d, bend(f)) });
    });

  add('#character-root', ({ value: v, y, flip }) => {
    const tall = 1 + v.sq;
    const spin = flip ? ` translate(0px, -125px) rotate(${flip.toFixed(1)}deg) translate(0px, 125px)` : '';
    return `translate(${v.x.toFixed(2)}px, ${y.toFixed(2)}px)${spin} rotate(${v.rot.toFixed(2)}deg) scale(${(1 - 0.75 * v.sq).toFixed(4)}, ${tall.toFixed(4)})`;
  });
  add('#ground-shadow', ({ value: v, y }) => {
    const width = Math.max(0.5, 1 + y / 110) - v.sq * 0.9;
    return `translate(${v.x.toFixed(2)}px, 0px) scale(${width.toFixed(3)}, ${Math.max(0.5, 1 + y / 110).toFixed(3)})`;
  });
  add('#upper-body', ({ value: v }) => `rotate(${v.bodyRot.toFixed(2)}deg)`);
  add('#star-head-group', ({ value: v }) => `translate(0px, ${v.headY.toFixed(2)}px) rotate(${v.headRot.toFixed(2)}deg)`);
  add('#left-arm, #left-forearm', (f) => {
    const { armL, outL } = f.value;
    return armTransform(armL > 70 ? 70 * (1 - upTo1(foldL(f))) : armL, outL, 1);
  });
  add('#right-arm, #right-forearm', ({ value: v }) => armTransform(v.armR, v.outR, -1));
  // Feet hang down a little in the air.
  const foot = (f: StarFrame, step: number, lift: number, side: 1 | -1) => {
    const dangle = Math.max(0, f.value.tipY) * 0.45 * upTo1(-f.y / 10);
    return `translate(${step.toFixed(2)}px, ${(dangle - lift).toFixed(2)}px) rotate(${(side * lift * 1.2).toFixed(2)}deg)`;
  };
  add('#left-foot', (f) => foot(f, f.value.stepL, f.value.footL, 1));
  add('#right-foot', (f) => foot(f, f.value.stepR, f.value.footR, -1));
  // The face slides a little further than the head turns, which reads as a round head.
  add('.star-face', ({ value: v }) =>
    `translate(${(v.lookX * 0.45 + v.headRot * 0.12 - v.tipX * 0.12).toFixed(2)}px, ${(v.lookY * 0.35 + v.headY * 0.25).toFixed(2)}px)`);
  add('.star-look', ({ value: v }) => `translate(${v.lookX.toFixed(2)}px, ${v.lookY.toFixed(2)}px)`);
  add('.star-pupils', ({ open }) => `scale(${(1 + (1 - open) * 0.12).toFixed(3)}, ${open.toFixed(3)})`);
  add('.star-mouth', ({ value: v }) => `scale(${Math.max(0.6, 1 + v.mouthX).toFixed(3)}, ${Math.max(0.5, 1 + v.mouthY).toFixed(3)})`);
  add('.star-brows', ({ value: v }) => `translate(0px, ${v.brow.toFixed(2)}px)`);
  const pop = (n: number) =>
    `translate(0px, ${(-n * 16).toFixed(2)}px) rotate(${(n * 14).toFixed(2)}deg) scale(${Math.max(0, 1 + n * 0.9).toFixed(3)})`;
  add('.fx-a', ({ value: v }) => pop(v.fx));
  add('.fx-b', ({ value: v }) => pop(v.fxB));
  const drift = (age: number) => `translate(${(-28 * age).toFixed(2)}px, ${(-18 * age).toFixed(2)}px) scale(${(0.4 + 1.2 * age).toFixed(3)})`;
  add('.puff-a', ({ puff }) => drift(puff.a));
  add('.puff-b', ({ puff }) => drift(puff.b));

  soften('.soft-head', softHead);
  soften('#left-arm .soft-arm', (f) => softArm(f.value.bendL));
  soften('#right-arm .soft-arm', (f) => softArm(-f.value.bendR));
  soften('#left-forearm .soft-forearm', (f) => softForearm(f.value.bendL, foldL(f)));
  soften('#right-forearm .soft-forearm', (f) => softForearm(-f.value.bendR, 1, chin(f)));

  const lids = svg.querySelectorAll<SVGElement>('.star-lid');
  const puffs = svg.querySelectorAll<SVGElement>('.puff-a, .puff-b');
  const rubArm = svg.querySelector<SVGElement>('#left-forearm');

  return {
    draw(frame: StarFrame) {
      for (const { el, draw } of parts) el.style.transform = draw(frame);
      for (const { el, draw } of outlines) el.setAttribute('d', draw(frame));
      lids.forEach((el) => (el.style.opacity = frame.open < 0.45 ? '1' : '0'));
      puffs.forEach((el) => {
        const age = el.classList.contains('puff-a') ? frame.puff.a : frame.puff.b;
        el.style.opacity = (0.85 * (1 - age)).toFixed(2);
      });
      if (rubArm) rubArm.style.opacity = foldL(frame) > 0 ? '1' : '0';
    },
    /** Back to the drawing as it is in the markup and globals.css. */
    clear() {
      for (const { el } of parts) el.style.transform = '';
      for (const { el } of outlines) el.setAttribute('d', el.dataset.d ?? '');
      [...lids, ...puffs].forEach((el) => (el.style.opacity = ''));
      if (rubArm) rubArm.style.opacity = '';
    },
  };
}

const useBrowserLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;
const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)');

interface StarMotionOptions {
  mood: MotionMood;
  motion: 'once' | 'loop' | 'still';
  /** Repeat only this act. */
  pinned?: StarAct;
  /** A new value plays the first act again. */
  cue?: string;
}

/** Plays the acts on one drawing. Returns what a tap does. */
export function useStarMotion(
  svgRef: RefObject<SVGSVGElement | null>,
  { mood, motion, pinned, cue }: StarMotionOptions,
) {
  const sim = useRef<StarSim | null>(null);
  const rig = useRef<ReturnType<typeof bindStar> | null>(null);
  const raf = useRef(0);
  const last = useRef(0);
  const current = useRef<StarAct>(1);
  const pokeTimer = useRef(0);
  const options = useRef({ motion, pinned });

  // Another mood swaps some of the drawing, so find the parts again before it is painted.
  useBrowserLayoutEffect(() => {
    options.current = { motion, pinned };
    if (!svgRef.current) return;
    rig.current = bindStar(svgRef.current);
    if (!sim.current) sim.current = new StarSim(mood);
    else sim.current.setMood(mood);
    if (!reducedMotion().matches) rig.current.draw(sim.current.frame());
  }, [svgRef, mood, motion, pinned]);

  const nextAct = useCallback(() => {
    const count = actCount(mood);
    const others = ([1, 2, 3] as StarAct[]).filter((a) => a <= count && a !== current.current);
    current.current = options.current.pinned ?? others[Math.floor(Math.random() * others.length)] ?? 1;
    sim.current?.play(current.current);
  }, [mood]);

  const run = useCallback(() => {
    if (raf.current || reducedMotion().matches) return;
    const tick = (now: number) => {
      const star = sim.current;
      if (!star || !rig.current) {
        raf.current = 0;
        return;
      }
      star.step(Math.min(0.05, (now - last.current) / 1000));
      last.current = now;
      rig.current.draw(star.frame());
      const repeat = options.current.pinned || options.current.motion === 'loop';
      if (repeat && !star.playing) nextAct();
      raf.current = star.settled ? 0 : requestAnimationFrame(tick);
    };
    last.current = performance.now();
    raf.current = requestAnimationFrame(tick);
  }, [nextAct]);

  useEffect(() => {
    current.current = pinned ?? 1;
    if (motion === 'still' && !pinned) sim.current?.stop();
    else sim.current?.play(current.current);
    run();

    const query = reducedMotion();
    const onChange = () => {
      if (query.matches) {
        cancelAnimationFrame(raf.current);
        raf.current = 0;
        rig.current?.clear();
      } else run();
    };
    query.addEventListener('change', onChange);
    return () => {
      query.removeEventListener('change', onChange);
      window.clearTimeout(pokeTimer.current);
      cancelAnimationFrame(raf.current);
      raf.current = 0;
    };
  }, [mood, motion, pinned, cue, run]);

  return useCallback(() => {
    sim.current?.poke();
    run();
    window.clearTimeout(pokeTimer.current);
    if (options.current.motion === 'still' && !options.current.pinned) return;
    pokeTimer.current = window.setTimeout(() => {
      nextAct();
      run();
    }, 340);
  }, [nextAct, run]);
}
