'use client';

import React, { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  AlertTriangle,
  BookOpen,
  Check,
  Flame,
  Home,
  Loader2,
  Lock,
  Play,
  RefreshCw,
} from 'lucide-react';
import { BottomNavBar } from '@/components/BottomNavBar';
import { SparkLoadingScreen } from '@/components/SparkLoadingScreen';
import { StarCharacter } from '@/components/StarCharacter';
import {
  attachRoadmapContextToMission,
  buildPlayUrl,
  extractBaseRoadmapTitle,
  fetchRoadmap,
  generateMission,
  getUser,
  loadActiveRoadmapContext,
  saveActiveRoadmapContext,
  type LearningRoadmap,
  type RoadmapStep,
  type UserProfile,
} from '@/lib/api';
import {
  getStoredUserHash,
  initLiff,
  loadActiveMission,
  saveActiveMission,
} from '@/lib/liff-client';
import {
  getContiguousPassedCount,
  saveActiveLevelContext,
} from '@/lib/level-progress';
import { playSfx } from '@/lib/sfx-client';

const ROADMAP_TOPIC_KEY = 'sparkstep_roadmap_topic';

interface MapPoint {
  x: number;
  y: number;
}

/**
 * Computes winding S-curve node coordinates in a 360x420 SVG coordinate space
 * from bottom-left (Lv.1) up to the finish flag at top-right.
 * Works dynamically for any number of steps returned by the backend.
 */
function buildMapLayout(stepCount: number): {
  nodes: MapPoint[];
  goal: MapPoint;
  roadPath: string;
} {
  const goal: MapPoint = { x: 282, y: 58 };

  if (stepCount <= 0) {
    return { nodes: [], goal, roadPath: '' };
  }

  // Hand-tuned winding adventure path matching the 4-level game map reference
  if (stepCount === 4) {
    const nodes: MapPoint[] = [
      { x: 100, y: 368 }, // Lv.1 bottom-left
      { x: 100, y: 274 }, // Lv.2 mid-left
      { x: 272, y: 222 }, // Lv.3 mid-right
      { x: 176, y: 128 }, // Lv.4 upper-center
    ];
    const roadPath =
      'M 100 368 ' +
      'C 22 368, 22 274, 100 274 ' +
      'C 202 274, 344 268, 326 226 ' +
      'C 314 198, 236 226, 174 196 ' +
      'C 104 162, 118 128, 176 128 ' +
      'C 238 128, 282 104, 282 58';
    return { nodes, goal, roadPath };
  }

  // General fallback for any dynamic step count (1..N)
  const bottomY = 368;
  const topY = 128;
  const nodes: MapPoint[] = [];
  for (let i = 0; i < stepCount; i++) {
    const t = stepCount === 1 ? 0.5 : i / (stepCount - 1);
    const y = Math.round(bottomY - t * (bottomY - topY));
    const isEven = i % 2 === 0;
    const x = i === stepCount - 1 ? 176 : isEven ? 100 : 268;
    nodes.push({ x, y });
  }

  const allPoints = [...nodes, goal];
  let roadPath = `M ${allPoints[0].x} ${allPoints[0].y}`;
  for (let i = 0; i < allPoints.length - 1; i++) {
    const p1 = allPoints[i];
    const p2 = allPoints[i + 1];
    const midY = Math.round((p1.y + p2.y) / 2);
    roadPath += ` C ${p1.x} ${midY}, ${p2.x} ${midY}, ${p2.x} ${p2.y}`;
  }

  return { nodes, goal, roadPath };
}

function RoadmapPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [user, setUser] = useState<UserProfile | null>(null);
  const [userHash, setUserHash] = useState<string>('');
  const [roadmap, setRoadmap] = useState<LearningRoadmap | null>(null);
  const [streakCount, setStreakCount] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [startingStep, setStartingStep] = useState<number | null>(null);

  const loadRoadmapData = useCallback(async () => {
    const active = loadActiveMission();
    const activeCtx = loadActiveRoadmapContext();
    let storedTopic: { topicId?: string; topicTitle?: string } | null = null;
    if (typeof window !== 'undefined') {
      try {
        const raw = window.localStorage.getItem(ROADMAP_TOPIC_KEY);
        if (raw) storedTopic = JSON.parse(raw) as { topicId?: string; topicTitle?: string };
      } catch {
        storedTopic = null;
      }
    }

    const queryTopicId = searchParams.get('topicId')?.trim() || undefined;
    const queryTopicTitle = searchParams.get('topicTitle')?.trim() || undefined;

    let topicIdParam = queryTopicId;
    let topicTitleParam = queryTopicTitle;

    if (!topicIdParam && !topicTitleParam) {
      if (activeCtx?.topicId || activeCtx?.topicTitle) {
        topicIdParam = activeCtx.topicId;
        topicTitleParam = activeCtx.topicTitle;
      } else if (active?.topicId && !active.topicId.startsWith('custom-')) {
        topicIdParam = active.topicId;
        topicTitleParam = active.roadmapTopicTitle;
      } else if (storedTopic?.topicId || storedTopic?.topicTitle) {
        topicIdParam =
          storedTopic.topicId && !storedTopic.topicId.startsWith('custom-')
            ? storedTopic.topicId
            : undefined;
        topicTitleParam = storedTopic.topicTitle;
      } else if (active?.tags?.['[[TOPIC_TITLE]]']) {
        topicTitleParam = extractBaseRoadmapTitle(active.tags['[[TOPIC_TITLE]]']);
      } else {
        topicIdParam = 'personal-finance-503020';
      }
    }

    setLoading(true);
    setLoadError(null);
    try {
      const liffRes = await initLiff().catch(() => ({
        userHash: '',
        displayName: '',
        isMock: true,
        redirecting: false,
      }));

      // Keep loading screen while browser redirects to LINE Login
      if ('redirecting' in liffRes && liffRes.redirecting) {
        return;
      }

      const demoFallbackHash = getStoredUserHash();
      const safeDemoHash = demoFallbackHash.startsWith('u_demo_')
        ? demoFallbackHash
        : 'u_demo_guest';
      const hash = liffRes.userHash || safeDemoHash;
      setUserHash(hash);

      let profileRes: UserProfile | null = null;
      let roadmapRes;

      try {
        const [prof, rm] = await Promise.all([
          getUser(hash).catch(() => null),
          fetchRoadmap({
            topicId: topicIdParam,
            topicTitle: topicTitleParam,
            userHash: hash,
          }),
        ]);
        profileRes = prof;
        roadmapRes = rm;
      } catch (firstErr) {
        if (liffRes.userHash) {
          // Try refreshing LIFF tokens once before failing so authenticated users never silently lose progress to u_demo_guest
          const refreshed = await initLiff().catch(() => null);
          const retryHash = refreshed?.userHash || liffRes.userHash;
          const [prof, rm] = await Promise.all([
            getUser(retryHash).catch(() => null),
            fetchRoadmap({
              topicId: topicIdParam,
              topicTitle: topicTitleParam,
              userHash: retryHash,
            }),
          ]).catch(() => {
            throw firstErr;
          });
          profileRes = prof;
          roadmapRes = rm;
        } else {
          // Fallback cleanly to demo userHash if LIFF session is unavailable in external browser
          setUserHash(safeDemoHash);
          roadmapRes = await fetchRoadmap({
            topicId: topicIdParam,
            topicTitle: topicTitleParam,
            userHash: safeDemoHash,
          });
        }
      }

      if (profileRes) {
        setUser(profileRes);
      }
      setRoadmap(roadmapRes.roadmap);
      setStreakCount(roadmapRes.streakCount ?? profileRes?.streakCount ?? 0);
      if (typeof window !== 'undefined' && roadmapRes.roadmap) {
        try {
          window.localStorage.setItem(
            ROADMAP_TOPIC_KEY,
            JSON.stringify({
              topicId: roadmapRes.roadmap.topicId,
              topicTitle: roadmapRes.roadmap.topicTitle,
            })
          );
        } catch {
          // Ignore storage quota errors
        }
      }
      setLoading(false);
    } catch (err) {
      setLoadError(
        err instanceof Error
          ? err.message
          : 'ไม่สามารถโหลดแผนการเรียนรู้ได้ กรุณาลองใหม่อีกครั้ง'
      );
      setLoading(false);
    }
  }, [searchParams]);

  useEffect(() => {
    loadRoadmapData();
  }, [loadRoadmapData]);

  const handleStartStep = async (step: RoadmapStep) => {
    if (step.status === 'locked' || startingStep !== null || !roadmap) return;
    playSfx('step');
    setActionError(null);
    setStartingStep(step.step);
    try {
      const varkMode = user?.varkMode ?? 'V';
      const activeUserHash = userHash || getStoredUserHash() || 'u_demo_guest';
      const previousSteps = steps
        .filter((s) => s.step < step.step)
        .map((s) => ({
          step: s.step,
          title: s.title,
          goal: s.goal,
        }));

      const mission = await generateMission({
        userHash: activeUserHash,
        topicId: roadmap.topicId,
        customTopic: roadmap.topicTitle,
        roadmapTopicId: roadmap.topicId,
        roadmapTopicTitle: roadmap.topicTitle,
        roadmapStep: step.step,
        roadmapStepTitle: step.title,
        roadmapStepGoal: step.goal,
        previousSteps,
        searchQuery: roadmap.topicTitle,
        varkMode,
      });

      if (!mission.safetyPassed) {
        setActionError(
          mission.safetyReason || 'ไม่สามารถเปิดภารกิจขั้นนี้ได้ กรุณาลองใหม่'
        );
        return;
      }

      const roadmapCtx = {
        topicId: roadmap.topicId,
        topicTitle: roadmap.topicTitle,
        step: step.step,
        stepTitle: step.title,
        stepGoal: step.goal,
      };
      const enrichedMission = attachRoadmapContextToMission(mission, roadmapCtx);
      saveActiveRoadmapContext(roadmapCtx);
      saveActiveLevelContext({
        roadmapTopicId: roadmap.topicId,
        roadmapTopicTitle: roadmap.topicTitle,
        step: step.step,
        totalSteps: steps.length || 4,
        stepTitle: step.title,
        missionId: mission.missionId,
        passed: step.status === 'done',
      });
      saveActiveMission(enrichedMission);
      router.push(buildPlayUrl(enrichedMission, roadmapCtx));
    } catch (err) {
      setActionError(
        err instanceof Error
          ? err.message
          : 'ไม่สามารถเริ่มภารกิจได้ กรุณาลองใหม่อีกครั้ง'
      );
    } finally {
      setStartingStep(null);
    }
  };

  const handleBack = () => {
    if (typeof window !== 'undefined' && window.history.length > 1) {
      router.back();
    } else {
      router.push('/mission');
    }
  };

  // Enforce strictly ascending checkpoints (Lv.1 -> Lv.2 -> Lv.3 -> Lv.4)
  const steps: RoadmapStep[] = useMemo(() => {
    const raw = [...(roadmap?.steps ?? [])].sort((a, b) => a.step - b.step);
    if (raw.length === 0) return [];
    let serverContiguousDone = 0;
    for (const s of raw) {
      if (s.status === 'done' && s.step === serverContiguousDone + 1) {
        serverContiguousDone = s.step;
      } else {
        break;
      }
    }
    const localContiguousDone = roadmap?.topicTitle
      ? getContiguousPassedCount(roadmap.topicTitle)
      : 0;
    const effectiveDone = Math.min(
      raw.length,
      Math.max(serverContiguousDone, localContiguousDone)
    );
    return raw.map((s, idx) => {
      const lv = idx + 1;
      const status: RoadmapStep['status'] =
        lv <= effectiveDone
          ? 'done'
          : lv === effectiveDone + 1
            ? 'current'
            : 'locked';
      return { ...s, step: lv, status };
    });
  }, [roadmap]);
  const totalSteps = steps.length;
  const doneCount = steps.filter((s) => s.status === 'done').length;
  const remainingSteps = Math.max(0, totalSteps - doneCount);
  const progressPct = totalSteps > 0 ? Math.round((doneCount / totalSteps) * 100) : 0;

  const currentStepObj =
    steps.find((s) => s.status === 'current') ??
    steps.find((s) => s.status !== 'locked') ??
    null;

  const allCompleted = totalSteps > 0 && doneCount >= totalSteps;

  const layout = useMemo(() => buildMapLayout(totalSteps), [totalSteps]);

  if (loading) {
    return (
      <SparkLoadingScreen
        phase="loading"
        progress={55}
        title="กำลังเปิดแผนการเรียนรู้..."
        statusLine1="กำลังโหลดแผนที่ผจญภัยของคุณ"
        statusLine2="เตรียมด่านถัดไปให้พร้อมลุย"
      />
    );
  }

  if (loadError) {
    return (
      <main className="min-h-dvh w-full bg-[#F5F3FF] flex items-center justify-center p-5">
        <div className="w-full max-w-sm rounded-3xl bg-white border-2 border-[#E2DCFB] p-6 text-center space-y-4 shadow-sm">
          <div className="mx-auto w-12 h-12 rounded-2xl bg-[#FFF9D6] border border-[#F5E07A] flex items-center justify-center">
            <AlertTriangle className="w-6 h-6 text-[#D97706]" aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <h1 className="text-base font-extrabold text-[#1E1642]">
              โหลดแผนการเรียนรู้ไม่สำเร็จ
            </h1>
            <p className="text-xs text-[#52525B] leading-relaxed">{loadError}</p>
          </div>
          <button
            type="button"
            onClick={loadRoadmapData}
            className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#3A00F8] hover:bg-[#2B00C9] text-white font-extrabold text-sm py-3.5 px-5 shadow-[0_4px_0_#2400A8] transition-colors cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" aria-hidden="true" />
            <span>ลองใหม่อีกครั้ง</span>
          </button>
        </div>
      </main>
    );
  }

  if (!roadmap || totalSteps === 0) {
    return (
      <main className="min-h-dvh w-full bg-[#F5F3FF] flex items-center justify-center p-5">
        <div className="w-full max-w-sm rounded-3xl bg-white border-2 border-[#E2DCFB] p-6 text-center space-y-4 shadow-sm">
          <p className="text-sm font-bold text-[#1E1642]">
            ยังไม่มีด่านในแผนการเรียนรู้นี้
          </p>
          <Link
            href="/mission"
            className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#3A00F8] hover:bg-[#2B00C9] text-white font-extrabold text-sm py-3.5 px-5 shadow-[0_4px_0_#2400A8] transition-colors"
          >
            <span>กลับไปเลือก Episode</span>
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-dvh w-full bg-[#F3F0FF] text-[#1E1642] overflow-x-hidden relative">
      {/* Subtle Sky Cloud Backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 max-w-[460px] mx-auto overflow-hidden"
      >
        <svg
          viewBox="0 0 430 900"
          preserveAspectRatio="none"
          className="w-full h-full opacity-70"
        >
          <path
            d="M0 120 Q80 90 155 125 T320 115 T430 130 L430 0 L0 0 Z"
            fill="#FFFFFF"
            opacity="0.65"
          />
          <path
            d="M0 780 Q95 735 195 770 T370 748 T430 765 L430 900 L0 900 Z"
            fill="#EAE4FF"
            opacity="0.85"
          />
        </svg>
      </div>

      <div className="relative z-10 max-w-[430px] mx-auto min-h-dvh flex flex-col px-4 pt-3 pb-28 gap-3.5">
        {/* A. Compact Game-Style Header */}
        <header className="flex items-center justify-between gap-2 pt-1">
          <button
            type="button"
            onClick={() => router.push('/mission')}
            aria-label="หน้าหลัก"
            className="w-10 h-10 rounded-2xl bg-white border-2 border-[#E2DCFB] shadow-[0_3px_0_#E8E2FF] flex items-center justify-center text-[#1E1642] hover:border-[#3A00F8] active:translate-y-0.5 transition-all cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3A00F8]"
          >
            <Home className="w-5 h-5" aria-hidden="true" />
          </button>

          <div className="inline-flex items-center gap-1.5 min-w-0">
            <svg
              viewBox="0 0 26 24"
              className="w-5 h-5 shrink-0"
              aria-hidden="true"
            >
              <line
                x1="15"
                y1="3"
                x2="19"
                y2="10"
                stroke="#FFF839"
                strokeWidth="3.5"
                strokeLinecap="round"
              />
              <line
                x1="6"
                y1="8"
                x2="13"
                y2="14"
                stroke="#FACC15"
                strokeWidth="3.5"
                strokeLinecap="round"
              />
              <line
                x1="3"
                y1="17"
                x2="11"
                y2="18"
                stroke="#FFF839"
                strokeWidth="3.5"
                strokeLinecap="round"
              />
            </svg>
            <h1 className="text-lg font-extrabold tracking-tight text-[#1E1642] truncate">
              แผนการเรียนรู้
            </h1>
          </div>

          <div className="inline-flex items-center gap-1.5 rounded-full bg-[#FFF9D6] border-2 border-[#F3DF7C] px-3 py-1.5 text-xs font-extrabold text-[#1E1642] shadow-[0_2px_0_#F2E29B] shrink-0">
            <Flame
              className="w-4 h-4 text-[#F97316] fill-[#FDBA74]"
              aria-hidden="true"
            />
            <span>{streakCount} วันติด</span>
          </div>
        </header>

        {/* B. Current Episode Banner */}
        <section
          aria-label="Episode ปัจจุบัน"
          className="relative overflow-hidden rounded-[22px] bg-white border-2 border-[#E2DCFB] px-4 py-3.5 shadow-[0_4px_0_#E8E2FF]"
        >
          {/* Decorative soft lavender cloud in bottom-right corner */}
          <svg
            viewBox="0 0 120 48"
            className="pointer-events-none absolute right-0 bottom-0 w-28 h-12 opacity-90"
            aria-hidden="true"
          >
            <path
              d="M15 48 C18 33 34 26 48 34 C54 18 76 14 88 26 C96 14 114 14 120 24 L120 48 Z"
              fill="#DDD4FF"
            />
            <path
              d="M35 48 C40 36 58 34 68 42 C74 30 94 28 106 38 C111 32 117 32 120 36 L120 48 Z"
              fill="#C7B9FF"
              opacity="0.7"
            />
          </svg>

          <div className="relative z-10 flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#F0ECFF] text-[#3A00F8] flex items-center justify-center shrink-0 mt-0.5">
              <BookOpen className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="min-w-0 space-y-0.5 pr-4">
              <p className="text-[11px] font-bold text-[#3A00F8]">
                Episode ปัจจุบัน
              </p>
              <h2 className="text-[15px] font-extrabold text-[#1E1642] leading-snug break-words">
                {roadmap.topicTitle}
              </h2>
            </div>
          </div>
        </section>

        {/* C + D. Mascot Encouragement & Winding Adventure Game Map */}
        <section
          aria-label="แผนที่ด่านการเรียนรู้"
          className="relative flex-1 flex flex-col justify-center"
        >
          {/* Mascot + Speech Bubble Row overlapping top-left of adventure map */}
          <div className="relative z-20 flex items-center gap-2 -mb-8 pl-0.5 pr-12">
            {/* Original 1st-ep Star Mascot (reused directly, never redrawn) */}
            <div className="relative shrink-0">
              <svg
                viewBox="0 0 40 30"
                className="pointer-events-none absolute -top-2 right-0 w-9 h-7"
                aria-hidden="true"
              >
                <line
                  x1="12"
                  y1="20"
                  x2="14"
                  y2="6"
                  stroke="#FFF839"
                  strokeWidth="4.5"
                  strokeLinecap="round"
                />
                <line
                  x1="22"
                  y1="22"
                  x2="30"
                  y2="11"
                  stroke="#FACC15"
                  strokeWidth="4.5"
                  strokeLinecap="round"
                />
                <line
                  x1="27"
                  y1="27"
                  x2="37"
                  y2="23"
                  stroke="#FFF839"
                  strokeWidth="4.5"
                  strokeLinecap="round"
                />
              </svg>
              <StarCharacter
                mood={allCompleted ? 'celebrate' : 'idle'}
                size="md"
              />
            </div>

            {/* Speech Bubble */}
            <div className="relative rounded-[22px] bg-white border-2 border-[#6B57F5] px-4 py-2.5 shadow-[0_4px_0_#E3DCFF] max-w-[215px]">
              {/* Left speech tail pointing to mascot */}
              <span
                aria-hidden="true"
                className="absolute -left-2 top-1/2 -translate-y-1/2 w-3.5 h-3.5 bg-white border-l-2 border-b-2 border-[#6B57F5] rotate-45 rounded-[2px]"
              />
              <p className="relative z-10 text-xs font-extrabold text-[#1E1642] leading-snug">
                {allCompleted
                  ? 'ผ่านครบทุกด่านแล้ว!'
                  : 'ไปให้ถึงด่านสุดท้ายกัน!'}
              </p>
              <p className="relative z-10 text-[11px] font-semibold text-[#3B3363] leading-snug mt-0.5">
                {allCompleted
                  ? 'แตะด่านไหนเพื่อทบทวนได้เลย ✨'
                  : `อีก ${remainingSteps} ขั้นก็จบแล้ว ✨`}
              </p>
            </div>
          </div>

          {/* Winding Game Map Canvas */}
          <div className="relative w-full aspect-[360/420] select-none">
            {/* Scenery + Winding Road + Finish Flag SVG */}
            <svg
              viewBox="0 0 360 420"
              className="w-full h-full block overflow-visible"
              aria-hidden="true"
            >
              {/* Soft Meadow Grass Patches & Bushes */}
              {/* Left-mid bush */}
              <g transform="translate(-8, 175)">
                <path
                  d="M0 32 C6 14 20 8 32 14 C38 2 56 4 62 18 C72 16 80 24 78 32 Z"
                  fill="#7DC64E"
                />
                <circle cx="34" cy="21" r="2.2" fill="#B8EC8E" />
                <circle cx="42" cy="18" r="1.8" fill="#B8EC8E" />
              </g>

              {/* Right-top bush */}
              <g transform="translate(306, 108)">
                <path
                  d="M0 24 C6 10 18 6 28 11 C35 2 50 4 56 16 L56 24 Z"
                  fill="#7DC64E"
                />
                <circle cx="28" cy="15" r="2" fill="#B8EC8E" />
              </g>

              {/* Right-bottom bush */}
              <g transform="translate(290, 294)">
                <path
                  d="M4 34 C8 16 22 10 34 15 C42 2 62 4 68 18 C74 17 78 24 78 34 Z"
                  fill="#7DC64E"
                />
                <circle cx="36" cy="22" r="2.2" fill="#B8EC8E" />
                <circle cx="46" cy="19" r="1.8" fill="#B8EC8E" />
              </g>

              {/* Grass tufts */}
              <g stroke="#7DC64E" strokeWidth="3.2" strokeLinecap="round">
                <line x1="26" y1="242" x2="22" y2="233" />
                <line x1="30" y1="242" x2="30" y2="231" />
                <line x1="34" y1="242" x2="38" y2="234" />

                <line x1="176" y1="388" x2="172" y2="379" />
                <line x1="180" y1="388" x2="180" y2="376" />
                <line x1="184" y1="388" x2="188" y2="380" />

                <line x1="224" y1="330" x2="221" y2="323" />
                <line x1="228" y1="330" x2="228" y2="321" />
                <line x1="232" y1="330" x2="235" y2="324" />

                <line x1="312" y1="158" x2="309" y2="151" />
                <line x1="316" y1="158" x2="316" y2="149" />
                <line x1="320" y1="158" x2="323" y2="152" />
              </g>

              {/* Cute Pebbles / Rocks */}
              <path
                d="M272 349 C272 337 284 332 294 335 C304 338 308 346 306 351 C304 355 272 355 272 349 Z"
                fill="#A7A0C9"
              />
              <ellipse cx="284" cy="341" rx="5" ry="2.5" fill="#C9C3E3" />
              <ellipse cx="72" cy="206" rx="6" ry="3.5" fill="#B8B0DC" />

              {/* Winding Purple Adventure Road */}
              <path
                d={layout.roadPath}
                fill="none"
                stroke="#C5B8FF"
                strokeWidth="46"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d={layout.roadPath}
                fill="none"
                stroke="#B1A0FF"
                strokeWidth="38"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {/* White Dashed Center Line */}
              <path
                d={layout.roadPath}
                fill="none"
                stroke="#FFFFFF"
                strokeWidth="3.5"
                strokeDasharray="10 10"
                strokeLinecap="round"
                strokeLinejoin="round"
              />

              {/* Finish Flag Goal Platform (Top-Right Destination) */}
              <g transform={`translate(${layout.goal.x}, ${layout.goal.y})`}>
                {/* Sparkle bursts next to flag */}
                <g stroke="#FFF839" strokeWidth="4.5" strokeLinecap="round">
                  <line x1="46" y1="-44" x2="54" y2="-50" />
                  <line x1="50" y1="-30" x2="62" y2="-30" />
                  <line x1="46" y1="-16" x2="56" y2="-12" />
                </g>
                {/* Ground shadow */}
                <ellipse cx="0" cy="18" rx="34" ry="12" fill="#3A00F8" opacity="0.16" />
                {/* 3D Golden Platform Base */}
                <path
                  d="M-28 0 L-28 10 C-28 18 -15 24 0 24 C15 24 28 18 28 10 L28 0 Z"
                  fill="#F4B624"
                  stroke="#3A00F8"
                  strokeWidth="2.8"
                  strokeLinejoin="round"
                />
                <ellipse
                  cx="0"
                  cy="0"
                  rx="28"
                  ry="11"
                  fill="#FFF839"
                  stroke="#3A00F8"
                  strokeWidth="2.8"
                />
                {/* Purple Flagpole */}
                <rect
                  x="-3"
                  y="-54"
                  width="6"
                  height="54"
                  rx="3"
                  fill="#3A00F8"
                  stroke="#1E1642"
                  strokeWidth="2.2"
                />
                {/* Yellow Waving Flag with Star */}
                <path
                  d="M3 -52 C14 -55 24 -47 36 -51 L30 -37 L36 -25 C24 -22 14 -29 3 -26 Z"
                  fill="#FFF839"
                  stroke="#1E1642"
                  strokeWidth="2.5"
                  strokeLinejoin="round"
                />
                <path
                  d="M19 -44 L21 -39.5 L25.5 -39 L22 -36 L23 -31.5 L19 -33.8 L15 -31.5 L16 -36 L12.5 -39 L17 -39.5 Z"
                  fill="#FFFFFF"
                  stroke="#1E1642"
                  strokeWidth="1.5"
                  strokeLinejoin="round"
                />
              </g>
            </svg>

            {/* Interactive Level Platform Nodes (Positioned in % over SVG space) */}
            {steps.map((step, index) => {
              const pt = layout.nodes[index];
              if (!pt) return null;

              const isDone = step.status === 'done';
              const isCurrent = step.status === 'current';
              const isLocked = step.status === 'locked';
              const isBusy = startingStep === step.step;

              const leftPct = (pt.x / 360) * 100;
              const topPct = (pt.y / 420) * 100;

              return (
                <div
                  key={step.step}
                  style={{ left: `${leftPct}%`, top: `${topPct}%` }}
                  className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center z-10"
                >
                  {/* Attention sparkles beside current playable level */}
                  {isCurrent && (
                    <svg
                      viewBox="0 0 34 34"
                      className="pointer-events-none absolute -right-8 -top-3 w-8 h-8 motion-safe:animate-pulse"
                      aria-hidden="true"
                    >
                      <line
                        x1="6"
                        y1="14"
                        x2="12"
                        y2="4"
                        stroke="#FACC15"
                        strokeWidth="4.2"
                        strokeLinecap="round"
                      />
                      <line
                        x1="12"
                        y1="20"
                        x2="24"
                        y2="12"
                        stroke="#FFF839"
                        strokeWidth="4.2"
                        strokeLinecap="round"
                      />
                      <line
                        x1="14"
                        y1="27"
                        x2="26"
                        y2="27"
                        stroke="#FACC15"
                        strokeWidth="4.2"
                        strokeLinecap="round"
                      />
                    </svg>
                  )}

                  <button
                    type="button"
                    disabled={isLocked || startingStep !== null}
                    aria-disabled={isLocked}
                    aria-label={
                      isLocked
                        ? `Lv.${step.step} ${step.title} (ล็อกอยู่)`
                        : isDone
                          ? `Lv.${step.step} ${step.title} (ผ่านแล้ว แตะเพื่อทบทวน)`
                          : `Lv.${step.step} ${step.title} (ด่านปัจจุบัน แตะเพื่อเริ่ม)`
                    }
                    onClick={() => handleStartStep(step)}
                    className={`group relative flex items-center justify-center rounded-full transition-transform focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#3A00F8]/35 ${
                      isCurrent
                        ? 'w-[76px] h-[54px] cursor-pointer active:translate-y-1 motion-safe:hover:-translate-y-0.5'
                        : isDone
                          ? 'w-[68px] h-[48px] cursor-pointer active:translate-y-0.5 motion-safe:hover:-translate-y-0.5'
                          : 'w-[66px] h-[46px] cursor-not-allowed opacity-90'
                    }`}
                  >
                    {/* Attention pulse halo for Current Level */}
                    {isCurrent && (
                      <span
                        aria-hidden="true"
                        className="absolute -inset-2 rounded-full bg-[#FFF839]/45 ring-2 ring-[#3A00F8]/25 motion-safe:animate-ping"
                        style={{ animationDuration: '2.2s' }}
                      />
                    )}

                    {/* 3D Platform Rim (Bottom Extrusion) */}
                    <span
                      aria-hidden="true"
                      className={`absolute inset-x-0 bottom-0 h-[84%] rounded-full border-2 ${
                        isCurrent
                          ? 'bg-[#F4B624] border-[#3A00F8] shadow-[0_6px_12px_rgba(58,0,248,0.22)]'
                          : isDone
                            ? 'bg-[#2400A8] border-[#1E1642] shadow-[0_5px_10px_rgba(58,0,248,0.18)]'
                            : 'bg-[#B4B8C4] border-[#666B7A] shadow-[0_4px_8px_rgba(30,22,66,0.1)]'
                      }`}
                    />

                    {/* 3D Platform Top Surface */}
                    <span
                      className={`relative z-10 w-full h-[80%] -mt-2 rounded-full border-2 flex items-center justify-center ${
                        isCurrent
                          ? 'bg-[#FFF839] border-[#3A00F8] text-[#3A00F8]'
                          : isDone
                            ? 'bg-[#3A00F8] border-[#1E1642] text-white'
                            : 'bg-[#ECEEF2] border-[#666B7A] text-[#525866]'
                      }`}
                    >
                      {isBusy ? (
                        <Loader2
                          className="w-5 h-5 animate-spin"
                          aria-hidden="true"
                        />
                      ) : isDone ? (
                        <Check
                          className="w-6 h-6 stroke-[3]"
                          aria-hidden="true"
                        />
                      ) : isCurrent ? (
                        <Play
                          className="w-6 h-6 ml-0.5 stroke-[2.5] fill-[#FFFFFF]/40"
                          aria-hidden="true"
                        />
                      ) : (
                        <Lock className="w-5 h-5 stroke-[2.4]" aria-hidden="true" />
                      )}
                    </span>
                  </button>

                  {/* Level Pill Badge */}
                  <span
                    className={`-mt-1.5 relative z-20 px-3 py-0.5 rounded-full text-xs font-extrabold tracking-tight shadow-xs ${
                      isCurrent
                        ? 'bg-[#3A00F8] text-white'
                        : isDone
                          ? 'bg-[#EBE5FF] text-[#3A00F8] border border-[#C6B8FF]'
                          : 'bg-white text-[#525866] border border-[#D4D6DF]'
                    }`}
                  >
                    Lv.{step.step}
                  </span>
                </div>
              );
            })}
          </div>
        </section>

        {/* E. Progress Section */}
        <section
          aria-label="ความคืบหน้า"
          className="rounded-[20px] bg-white border-2 border-[#E2DCFB] px-4 py-3.5 shadow-[0_4px_0_#E8E2FF] space-y-2"
        >
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-extrabold text-[#1E1642]">ความคืบหน้า</span>
            <span className="font-extrabold text-[#3A00F8]">
              {doneCount}/{totalSteps} ขั้น ({progressPct}%)
            </span>
          </div>

          <div
            role="progressbar"
            aria-valuenow={progressPct}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={`ความคืบหน้า ${doneCount} จาก ${totalSteps} ขั้น`}
            className="h-3 w-full rounded-full bg-[#ECEAF4] overflow-hidden"
          >
            <div
              className="h-full rounded-full bg-[#3A00F8] transition-all duration-500"
              style={{ width: `${Math.max(progressPct > 0 ? 10 : 6, progressPct)}%` }}
            />
          </div>

          {currentStepObj && !allCompleted && (
            <p className="text-[11px] font-semibold text-[#5A5478] truncate">
              Lv.{currentStepObj.step}: {currentStepObj.title}
            </p>
          )}
        </section>

        {/* Error banner if launching a level fails */}
        {actionError && (
          <div
            role="alert"
            className="rounded-2xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs font-semibold text-rose-700"
          >
            {actionError}
          </div>
        )}

        {/* F. ONE Prominent Primary CTA Button */}
        {currentStepObj && (
          <div className="relative pt-1">
            {/* Decorative yellow sparkles at top-right of main CTA */}
            <svg
              viewBox="0 0 36 32"
              className="pointer-events-none absolute -top-3.5 right-0 w-9 h-8"
              aria-hidden="true"
            >
              <line
                x1="8"
                y1="14"
                x2="13"
                y2="4"
                stroke="#FACC15"
                strokeWidth="4.2"
                strokeLinecap="round"
              />
              <line
                x1="15"
                y1="19"
                x2="26"
                y2="11"
                stroke="#FFF839"
                strokeWidth="4.2"
                strokeLinecap="round"
              />
              <line
                x1="18"
                y1="26"
                x2="30"
                y2="25"
                stroke="#FACC15"
                strokeWidth="4.2"
                strokeLinecap="round"
              />
            </svg>

            <button
              type="button"
              disabled={startingStep !== null}
              onClick={() => handleStartStep(currentStepObj)}
              className="w-full inline-flex items-center justify-center gap-2.5 rounded-full bg-[#3A00F8] hover:bg-[#2B00C9] active:translate-y-0.5 disabled:opacity-70 text-white font-extrabold text-base py-4 px-6 shadow-[0_6px_0_#2400A8] transition-all cursor-pointer min-h-[54px] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#3A00F8]/35"
            >
              {startingStep !== null ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
                  <span>กำลังเปิด Lv.{startingStep}...</span>
                </>
              ) : (
                <>
                  <Play
                    className="w-5 h-5 fill-current shrink-0"
                    aria-hidden="true"
                  />
                  <span>
                    {allCompleted
                      ? `ทบทวน Lv.${currentStepObj.step} อีกครั้ง`
                      : `เริ่ม Lv.${currentStepObj.step} เลย!`}
                  </span>
                </>
              )}
            </button>
          </div>
        )}
      </div>

      <BottomNavBar />
    </main>
  );
}

export default function RoadmapPage() {
  return (
    <Suspense
      fallback={
        <SparkLoadingScreen
          phase="loading"
          progress={35}
          title="กำลังเปิดแผนการเรียนรู้..."
          statusLine1="กำลังโหลดแผนที่ผจญภัยของคุณ"
          statusLine2="รอสักครู่..."
        />
      }
    >
      <RoadmapPageContent />
    </Suspense>
  );
}
