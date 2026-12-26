/** Decides when the star travels along the map, and where the levels sit on the road. */

export interface TravelPlan {
  /** Stops are levels in order, followed by the finish flag. */
  from: number;
  to: number;
}

export interface RoadPoint {
  x: number;
  y: number;
}

const SHOWN_KEY = 'sparkstep_roadmap_shown';
const MS_PER_LEVEL = 700;
const MAX_TRAVEL_MS = 1800;

type ReadStore = Pick<Storage, 'getItem'>;
type WriteStore = Pick<Storage, 'getItem' | 'setItem'>;

function readShown(store: ReadStore): Record<string, unknown> {
  try {
    const parsed: unknown = JSON.parse(store.getItem(SHOWN_KEY) || '{}');
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : {};
  } catch {
    return {};
  }
}

export function loadShownCount(store: ReadStore, topicId: string): number | undefined {
  const shown = readShown(store);
  const value = Object.hasOwn(shown, topicId) ? shown[topicId] : undefined;
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 ? value : undefined;
}

export function saveShownCount(store: WriteStore, topicId: string, doneCount: number): void {
  try {
    store.setItem(SHOWN_KEY, JSON.stringify({ ...readShown(store), [topicId]: doneCount }));
  } catch {
    // Storage can be full or blocked; the map still works without the motion.
  }
}

/** Null on a first visit, when nothing changed, or when progress went backwards. */
export function planTravel(
  lastShown: number | undefined,
  doneCount: number,
  totalSteps: number
): TravelPlan | null {
  if (lastShown === undefined || totalSteps <= 0) return null;
  const to = Math.min(doneCount, totalSteps);
  return lastShown < to ? { from: lastShown, to } : null;
}

export function travelDurationMs(plan: TravelPlan): number {
  return Math.min(MAX_TRAVEL_MS, (plan.to - plan.from) * MS_PER_LEVEL);
}

/**
 * Index of the road sample closest to each stop. Every search starts at the
 * previous stop, so the order always follows the road even where it bends back.
 */
export function locateStops(samples: RoadPoint[], stops: RoadPoint[]): number[] {
  let start = 0;
  return stops.map((stop) => {
    let best = start;
    let bestDistance = Infinity;
    for (let i = start; i < samples.length; i += 1) {
      const distance = (samples[i].x - stop.x) ** 2 + (samples[i].y - stop.y) ** 2;
      if (distance < bestDistance) {
        best = i;
        bestDistance = distance;
      }
    }
    start = best;
    return best;
  });
}
