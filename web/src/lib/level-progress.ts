'use client';

export interface ActiveLevelContext {
  roadmapTopicId: string;
  roadmapTopicTitle: string;
  step: number;
  totalSteps: number;
  stepTitle: string;
  missionId?: string;
  passed: boolean;
  scorePct?: number;
}

const ACTIVE_LEVEL_KEY = 'sparkstep_active_level';
const PASSED_LEVELS_KEY = 'sparkstep_passed_levels';

export function saveActiveLevelContext(ctx: ActiveLevelContext): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(ACTIVE_LEVEL_KEY, JSON.stringify(ctx));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadActiveLevelContext(): ActiveLevelContext | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(ACTIVE_LEVEL_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as ActiveLevelContext;
  } catch {
    return null;
  }
}

export function markLevelPassed(
  roadmapTopicTitle: string,
  step: number,
  scorePct: number
): void {
  if (typeof window === 'undefined') return;
  try {
    const current = loadActiveLevelContext();
    if (current && current.step === step) {
      saveActiveLevelContext({ ...current, passed: true, scorePct });
    }
    const raw = window.localStorage.getItem(PASSED_LEVELS_KEY);
    const map: Record<string, number[]> = raw ? (JSON.parse(raw) as Record<string, number[]>) : {};
    const key = roadmapTopicTitle.trim().toLowerCase();
    const list = Array.isArray(map[key]) ? map[key] : [];
    if (!list.includes(step)) {
      list.push(step);
      list.sort((a, b) => a - b);
    }
    map[key] = list;
    window.localStorage.setItem(PASSED_LEVELS_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors
  }
}

/**
 * Returns the highest contiguous passed level (strictly ascending: 1 -> 2 -> 3 -> 4).
 */
export function getContiguousPassedCount(roadmapTopicTitle: string): number {
  if (typeof window === 'undefined') return 0;
  try {
    const raw = window.localStorage.getItem(PASSED_LEVELS_KEY);
    if (!raw) return 0;
    const map = JSON.parse(raw) as Record<string, number[]>;
    const key = roadmapTopicTitle.trim().toLowerCase();
    const list = Array.isArray(map[key]) ? map[key] : [];
    let count = 0;
    while (list.includes(count + 1)) {
      count += 1;
    }
    return count;
  } catch {
    return 0;
  }
}
