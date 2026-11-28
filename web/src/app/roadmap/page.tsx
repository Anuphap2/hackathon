'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Compass,
  Flame,
  Loader2,
  Lock,
  Play,
} from 'lucide-react';
import { StarCharacter } from '@/components/StarCharacter';
import {
  fetchRoadmap,
  generateMission,
  getUser,
  type LearningRoadmap,
  type RoadmapStep,
  type UserProfile,
} from '@/lib/api';
import {
  initLiff,
  loadActiveMission,
  saveActiveMission,
} from '@/lib/liff-client';

function RoadmapPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [user, setUser] = useState<UserProfile | null>(null);
  const [userHash, setUserHash] = useState<string>('');
  const [roadmap, setRoadmap] = useState<LearningRoadmap | null>(null);
  const [streakCount, setStreakCount] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  const [startingStep, setStartingStep] = useState<number | null>(null);

  useEffect(() => {
    const active = loadActiveMission();
    const topicIdParam =
      searchParams.get('topicId') || active?.topicId || 'personal-finance-503020';
    const topicTitleParam = searchParams.get('topicTitle') || undefined;

    let cancelled = false;
    async function load() {
      setLoading(true);
      try {
        const liffRes = await initLiff();
        if (cancelled) return;
        const hash = liffRes.userHash || '';
        setUserHash(hash);

        const [profileRes, roadmapRes] = await Promise.all([
          hash ? getUser(hash).catch(() => null) : Promise.resolve(null),
          fetchRoadmap({
            topicId: topicTitleParam ? undefined : topicIdParam,
            topicTitle: topicTitleParam,
            userHash: hash || undefined,
          }),
        ]);
        if (cancelled) return;
        if (profileRes) {
          setUser(profileRes);
        }
        setRoadmap(roadmapRes.roadmap);
        setStreakCount(roadmapRes.streakCount ?? profileRes?.streakCount ?? 0);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [searchParams]);

  const handleStartStep = async (step: RoadmapStep) => {
    if (step.status === 'locked' || startingStep !== null || !roadmap) return;
    setStartingStep(step.step);
    try {
      const varkMode = user?.varkMode ?? 'V';
      const mission = await generateMission({
        userHash: userHash || 'u_demo_local',
        varkMode,
        customTopic: `${roadmap.topicTitle} - ${step.title}`,
      });
      saveActiveMission(mission);
      router.push(mission.route);
    } finally {
      setStartingStep(null);
    }
  };

  const doneCount = roadmap
    ? roadmap.steps.filter((s) => s.status === 'done').length
    : 0;
  const totalSteps = roadmap ? roadmap.steps.length : 0;
  const currentStepObj = roadmap?.steps.find((s) => s.status === 'current');
  const progressPct = totalSteps > 0 ? Math.round((doneCount / totalSteps) * 100) : 0;

  return (
    <main className="min-h-screen bg-surface text-ink pb-16">
      <header className="sticky top-0 z-20 bg-surface/95 backdrop-blur border-b border-line">
        <div className="max-w-xl mx-auto px-4 h-14 flex items-center justify-between">
          <Link
            href="/mission"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-strong hover:text-ink min-h-[44px] px-1 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>ภารกิจ</span>
          </Link>
          <span className="text-xs font-bold tracking-wide text-brand">
            แผนการเรียนทีละขั้น
          </span>
          <div className="inline-flex items-center gap-1 rounded-full bg-accent-tint text-ink px-2.5 py-1 text-xs font-bold">
            <Flame className="w-3.5 h-3.5 text-amber-600" aria-hidden="true" />
            <span>{streakCount} วันติด</span>
          </div>
        </div>
      </header>

      <div className="max-w-xl mx-auto px-4 pt-6 space-y-5">
        {loading || !roadmap ? (
          <div className="rounded-2xl border border-line bg-white p-8 flex flex-col items-center gap-3 text-xs text-muted">
            <Loader2 className="w-6 h-6 animate-spin text-brand" />
            <span>กำลังจัดเตรียมแผนการเรียนทีละขั้น...</span>
          </div>
        ) : (
          <>
            <div className="px-1">
              <StarCharacter
                mood={doneCount >= totalSteps ? 'celebrate' : 'idle'}
                streakCount={streakCount}
                size="md"
                speech={
                  currentStepObj
                    ? `ขั้นที่ ${currentStepObj.step}/${totalSteps}: ${currentStepObj.title} — ${currentStepObj.goal}`
                    : `สุดยอด! คุณเรียนครบทุกขั้นของ "${roadmap.topicTitle}" แล้ว`
                }
              />
            </div>

            <section className="rounded-2xl border border-line bg-white p-4 shadow-xs">
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-ink">
                    <Compass className="w-4 h-4 text-brand" aria-hidden="true" />
                    <span className="truncate">{roadmap.topicTitle}</span>
                  </div>
                  <span className="text-xs font-bold text-brand shrink-0">
                    {doneCount}/{totalSteps} ขั้น ({progressPct}%)
                  </span>
                </div>
                <div
                  role="progressbar"
                  aria-valuenow={progressPct}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label="ความคืบหน้าแผนการเรียน"
                  className="h-2.5 w-full rounded-full bg-surface-2 overflow-hidden"
                >
                  <div
                    className="h-full rounded-full bg-brand transition-all duration-300"
                    style={{ width: `${Math.max(8, progressPct)}%` }}
                  />
                </div>
              </div>
            </section>

            <section aria-label="ขั้นตอนการเรียน" className="space-y-3">
              {roadmap.steps.map((step) => {
                const isDone = step.status === 'done';
                const isCurrent = step.status === 'current';
                const isLocked = step.status === 'locked';

                return (
                  <div
                    key={step.step}
                    className={`rounded-2xl border p-4 transition-colors ${
                      isCurrent
                        ? 'border-brand bg-white shadow-sm ring-1 ring-brand/20'
                        : isDone
                          ? 'border-brand-line bg-brand-tint/40'
                          : 'border-line bg-surface opacity-75'
                    }`}
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <div
                        className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-extrabold shrink-0 ${
                          isDone
                            ? 'bg-brand text-white'
                            : isCurrent
                              ? 'bg-brand/15 text-brand-strong border border-brand'
                              : 'bg-line text-muted'
                        }`}
                      >
                        {isDone ? (
                          <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                        ) : isLocked ? (
                          <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                        ) : (
                          step.step
                        )}
                      </div>
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-[11px] font-bold text-muted">
                            ขั้นที่ {step.step} · ~3 นาที
                          </span>
                          {isCurrent && (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-brand/15 text-brand-strong">
                              ขั้นปัจจุบัน
                            </span>
                          )}
                          {isDone && (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-brand-tint text-brand-strong">
                              ผ่านแล้ว
                            </span>
                          )}
                        </div>
                        <h2 className="text-sm font-bold text-ink">
                          {step.title}
                        </h2>
                        <p className="text-xs text-muted-strong leading-relaxed">
                          {step.goal}
                        </p>
                      </div>
                    </div>

                    {!isLocked && (
                      <div className="mt-3 pt-3 border-t border-line/70 flex justify-end">
                        <button
                          type="button"
                          disabled={startingStep !== null}
                          onClick={() => handleStartStep(step)}
                          className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 min-h-[44px] text-xs font-bold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand ${
                            isCurrent
                              ? 'bg-brand hover:bg-brand-strong text-white'
                              : 'bg-white border border-line hover:border-brand text-ink'
                          }`}
                        >
                          {startingStep === step.step ? (
                            <>
                              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                              <span>กำลังเปิดภารกิจ...</span>
                            </>
                          ) : (
                            <>
                              <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                              <span>{isDone ? 'ทบทวนขั้นนี้' : 'เริ่มภารกิจขั้นนี้'}</span>
                            </>
                          )}
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </section>

            <div className="pt-2 flex items-center justify-between gap-3">
              <Link
                href="/mission"
                className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border border-line bg-white hover:border-brand px-4 py-3 min-h-[44px] text-xs font-bold text-ink transition-colors"
              >
                <span>เปลี่ยนหัวข้อใหม่</span>
              </Link>
              <Link
                href="/portfolio"
                className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border border-line bg-white hover:border-brand px-4 py-3 min-h-[44px] text-xs font-bold text-ink transition-colors"
              >
                <span>คลังสรุปการเรียน</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </Link>
            </div>
          </>
        )}
      </div>
    </main>
  );
}

export default function RoadmapPage() {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen bg-surface flex items-center justify-center text-xs text-muted">
          กำลังโหลดแผนการเรียน...
        </main>
      }
    >
      <RoadmapPageContent />
    </Suspense>
  );
}
