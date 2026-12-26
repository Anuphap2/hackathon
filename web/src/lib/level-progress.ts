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

/** Marks the open level's mini-game as passed. Levels unlock on the server, not here. */
export function markLevelPassed(
  roadmapTopicTitle: string,
  step: number,
  scorePct: number
): void {
  const current = loadActiveLevelContext();
  if (
    current?.step === step &&
    current.roadmapTopicTitle.trim().toLowerCase() === roadmapTopicTitle.trim().toLowerCase()
  ) {
    saveActiveLevelContext({ ...current, passed: true, scorePct });
  }
}
