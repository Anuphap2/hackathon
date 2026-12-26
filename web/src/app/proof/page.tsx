'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, CheckCircle2, Loader2, Send, ShieldCheck } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { playSfx } from '@/lib/sfx-client';
import {
  DISABLED_BUTTON,
  LESSON_CARD,
  LessonStepper,
  PRIMARY_BUTTON,
  RoadmapStepLine,
  SECONDARY_BUTTON,
  TEXT_BUTTON,
} from '@/components/LessonStages';
import { NextCuriosityCard } from '@/components/NextCuriosityCard';
import { StarCharacter } from '@/components/StarCharacter';
import {
  loadActiveMission,
  saveActiveMission,
  initLiff,
  getStoredUserHash,
  sendLiffMessages,
  canSendToLine,
  closeLiffWindow,
} from '@/lib/liff-client';
import {
  attachRoadmapContextToMission,
  buildPlayFallbackGeneratePayload,
  buildRoadmapUrl,
  displaySummary,
  extractBaseRoadmapTitle,
  extractMissionRoadmapContext,
  generateMission,
  getActiveMission,
  loadActiveRoadmapContext,
  parsePlayQueryParams,
  saveActiveRoadmapContext,
  shouldReuseLoadedMission,
  submitProof,
  type MissionTagPayload,
  type NextCuriosityPath,
  type ProofArtifact,
  type RoadmapStepContext,
  type TemplateType,
  type VarkMode,
} from '@/lib/api';
import { loadActiveLevelContext } from '@/lib/level-progress';
import '@/app/lesson.css';

const VARK_LABELS: Record<VarkMode, string> = {
  V: 'สายดูภาพ',
  A: 'สายฟังเล่า',
  R: 'สายอ่านสรุป',
  K: 'สายลองทำจริง',
};

const MAX_SUMMARY_LENGTH = 200;

const TEMPLATE_LABELS: Record<TemplateType, string> = {
  matching: 'เกมจับคู่',
  visual: 'ภาพเคลื่อนไหว',
  read: 'สรุปอ่านง่าย',
  audio: 'ฟังเล่าเรื่อง',
};

export default function ProofPage() {
  const router = useRouter();
  const [mission, setMission] = useState<MissionTagPayload | null>(null);
  const [roadmapCtx, setRoadmapCtx] = useState<RoadmapStepContext | null>(null);
  const [userHash, setUserHash] = useState<string>('');
  const [summaryText, setSummaryText] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [artifact, setArtifact] = useState<ProofArtifact | null>(null);
  /** Hint from the last summary that did not pass yet. */
  const [retryHint, setRetryHint] = useState<string | null>(null);
  const [totalSteps, setTotalSteps] = useState(4);
  const retryHeadingRef = useRef<HTMLHeadingElement | null>(null);
  const passHeadingRef = useRef<HTMLHeadingElement | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [sendingLine, setSendingLine] = useState<boolean>(false);
  const [sentSuccessToast, setSentSuccessToast] = useState<string | null>(null);
  const [exploringTitle, setExploringTitle] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const initPage = async () => {
      const loaded = loadActiveMission();
      const storedCtx = loadActiveRoadmapContext();
      const query =
        typeof window !== 'undefined'
          ? parsePlayQueryParams(window.location.search)
          : {};
      const queryCtx: RoadmapStepContext | null =
        query.topicId || query.topicTitle || query.step !== undefined
          ? {
              topicId: query.topicId,
              topicTitle: query.topicTitle
                ? extractBaseRoadmapTitle(query.topicTitle)
                : undefined,
              step: query.step,
            }
          : null;
      const canReuseLoaded = Boolean(loaded && shouldReuseLoadedMission(loaded, query));

      if (loaded && canReuseLoaded) {
        const resolvedCtx = extractMissionRoadmapContext(
          loaded,
          queryCtx || storedCtx
        );
        const enriched = attachRoadmapContextToMission(loaded, resolvedCtx);
        if (!cancelled) {
          setMission(enriched);
          setRoadmapCtx(resolvedCtx);
        }
      } else if (queryCtx || storedCtx) {
        if (!cancelled) {
          setRoadmapCtx(queryCtx || storedCtx);
        }
      }

      try {
        const liffRes = await initLiff();
        const activeHash =
          liffRes.userHash || getStoredUserHash() || 'u_demo_guest';
        if (!cancelled) setUserHash(activeHash);

        if (!canReuseLoaded) {
          if (!query.topicId && !query.topicTitle && query.step === undefined) {
            const serverMission = await getActiveMission(activeHash);
            if (serverMission && !cancelled) {
              const resolvedCtx = extractMissionRoadmapContext(
                serverMission,
                storedCtx
              );
              const enriched = attachRoadmapContextToMission(
                serverMission,
                resolvedCtx
              );
              saveActiveRoadmapContext(resolvedCtx);
              saveActiveMission(enriched);
              setMission(enriched);
              setRoadmapCtx(resolvedCtx);
              return;
            }
          }

          const fallback = await generateMission(
            buildPlayFallbackGeneratePayload({
              userHash: activeHash,
              query,
              defaultTopicId: 'personal-finance-503020',
              preferredTemplate: 'matching',
            })
          );
          if (!cancelled) {
            const resolvedCtx = extractMissionRoadmapContext(
              fallback,
              queryCtx || storedCtx
            );
            const enriched = attachRoadmapContextToMission(
              fallback,
              resolvedCtx
            );
            saveActiveRoadmapContext(resolvedCtx);
            saveActiveMission(enriched);
            setMission(enriched);
            setRoadmapCtx(resolvedCtx);
          }
        }
      } catch (err) {
        console.error('Failed to init proof mission context', err);
      }
    };

    initPage();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const total = loadActiveLevelContext()?.totalSteps;
    if (total) setTotalSteps(total);
  }, []);

  useEffect(() => {
    if (!artifact) return;
    passHeadingRef.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [artifact]);

  useEffect(() => {
    if (retryHint && !isSubmitting) retryHeadingRef.current?.focus();
  }, [retryHint, isSubmitting]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!summaryText.trim()) return;

    setIsSubmitting(true);
    setErrorMsg(null);

    const activeUserHash = userHash || getStoredUserHash() || 'u_demo_guest';
    const missionId = mission?.missionId || `m_${Date.now()}`;
    const topicTitle =
      mission?.tags?.['[[TOPIC_TITLE]]'] || 'บทเรียน 3 นาที';
    const templateType = mission?.templateType || 'matching';
    const varkMode = mission?.varkMode || 'V';
    const activeCtx = extractMissionRoadmapContext(
      mission,
      roadmapCtx || loadActiveRoadmapContext()
    );

    try {
      const res = await submitProof({
        userHash: activeUserHash,
        missionId,
        topicTitle,
        templateType,
        varkMode,
        summaryText: summaryText.trim(),
        topicId: activeCtx?.topicId || mission?.topicId,
        roadmapTopicId:
          activeCtx?.topicId || mission?.roadmapTopicId || mission?.topicId,
        roadmapTopicTitle:
          activeCtx?.topicTitle || mission?.roadmapTopicTitle,
        roadmapStep: activeCtx?.step ?? mission?.roadmapStep,
      });
      // Older servers send no verdict: treat that as passed.
      if (res.passed === false) {
        setRetryHint((res.auditorFeedback && displaySummary(res.auditorFeedback)) || 'ลองเล่าเพิ่มอีกนิดว่าเรื่องนี้คืออะไร และจะเอาไปใช้อย่างไร');
        return;
      }
      setRetryHint(null);
      setArtifact(res);
      playSfx('celebrate');
    } catch (err: unknown) {
      console.error('Failed to submit proof', err);
      const msg = err instanceof Error ? err.message : 'ยังส่งสรุปไม่ได้ ลองอีกครั้ง';
      setErrorMsg(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSendToLine = async () => {
    if (!artifact?.flexMessage) return;
    setSendingLine(true);
    setErrorMsg(null);
    try {
      const res = await sendLiffMessages([artifact.flexMessage]);
      if (!res.ok) {
        setErrorMsg(res.error || 'กรุณาเปิดผ่านแอป LINE เพื่อส่งการ์ดเข้าห้องแชท');
        return;
      }
      setSentSuccessToast(
        res.mode === 'liff'
          ? 'ส่งการ์ดเก็บไว้ในแชท LINE แล้ว'
          : 'ส่งการ์ดเก็บไว้ในแชท LINE จำลองแล้ว'
      );
      setTimeout(() => {
        closeLiffWindow();
      }, 1400);
    } catch (err) {
      console.error('Failed to send LIFF message', err);
      setErrorMsg('เกิดข้อผิดพลาดในการส่งข้อความ LINE');
    } finally {
      setSendingLine(false);
    }
  };

  const handleExploreNextPath = async (path: NextCuriosityPath) => {
    if (exploringTitle) return;
    setExploringTitle(path.title);
    setErrorMsg(null);
    try {
      const activeUserHash = userHash || getStoredUserHash() || 'u_demo_guest';
      const cleanTopic = (path.searchQuery || path.title).trim().slice(0, 160);
      const nextMission = await generateMission({
        userHash: activeUserHash,
        topicId: undefined,
        customTopic: cleanTopic,
        searchQuery: cleanTopic,
      });
      if (!nextMission.safetyPassed) {
        setErrorMsg(nextMission.safetyReason || 'ยังเปิดบทเรียนนี้ไม่ได้');
        return;
      }
      saveActiveRoadmapContext(null);
      saveActiveMission(nextMission);
      router.push(nextMission.route);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'ยังเปิดบทเรียนนี้ไม่ได้'
      );
    } finally {
      setExploringTitle(null);
    }
  };

  const activeRoadmapStep = roadmapCtx?.step ?? mission?.roadmapStep;
  const activeRoadmapCtx = extractMissionRoadmapContext(mission, roadmapCtx);
  const topicTitle = mission?.tags?.['[[TOPIC_TITLE]]'] || 'เขียนสรุป';
  const quizPrompt =
    mission?.tags?.['[[QUIZ_PROMPT]]'] || 'วันนี้ได้เรียนรู้อะไร และจะเอาไปใช้อย่างไร';
  const lessonHrefs = mission?.route
    ? { learn: mission.route, play: `${mission.route}#play` }
    : undefined;
  const canSubmit = !isSubmitting && Boolean(summaryText.trim());

  if (artifact) {
    const step = artifact.roadmapStep ?? activeRoadmapCtx?.step;
    const hasNextLevel = step !== undefined && step < totalSteps;
    const redacted = artifact.redactedPiiTypes ?? [];
    return (
      <AppShell title={mission?.roadmapStepTitle || topicTitle} backHref="/mission">
        <div className="space-y-4">
          <LessonStepper current="recap" complete />

          <div className="lesson-pass space-y-4">
            <StarCharacter
              mood={errorMsg ? 'encourage' : 'celebrate'}
              size="md"
              speech={errorMsg ? 'ยังไม่สำเร็จ ลองอีกครั้งได้เลย' : 'สรุปได้ดีเลย เก็บไว้ให้แล้วนะ'}
            />
            <h2
              ref={passHeadingRef}
              tabIndex={-1}
              className="flex items-center gap-2 text-xl font-bold leading-[1.35] text-ink outline-none"
            >
              <CheckCircle2 className="h-6 w-6 shrink-0 text-brand" aria-hidden="true" />
              {step !== undefined ? `ผ่านด่าน ${step} แล้ว` : 'ผ่านบทเรียนนี้แล้ว'}
            </h2>

            <section aria-label="สรุปของคุณ" className={LESSON_CARD}>
              <h3 className="text-[13px] font-semibold text-muted-strong">สรุปของคุณ</h3>
              <p className="mt-1 break-words text-base font-semibold leading-[1.65] text-ink">
                {displaySummary(artifact.sanitizedSummary)}
              </p>
              {artifact.auditorFeedback && (
                <div className="mt-3 border-t border-line pt-3">
                  <h3 className="text-[13px] font-semibold text-brand-strong">คำแนะนำ</h3>
                  <p className="mt-1 text-[15px] leading-[1.65] text-ink-2">{displaySummary(artifact.auditorFeedback)}</p>
                </div>
              )}
              {redacted.length > 0 && (
                <p className="mt-3 flex items-start gap-2 text-[13px] leading-relaxed text-muted-strong">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
                  ซ่อนข้อมูลส่วนตัวให้แล้ว
                </p>
              )}
              <p className="mt-3 text-xs text-muted-strong">
                {VARK_LABELS[artifact.varkMode] || artifact.varkMode} ·{' '}
                {TEMPLATE_LABELS[artifact.templateType] || artifact.templateType}
              </p>
            </section>
          </div>

          <Link
            href={buildRoadmapUrl(
              {
                topicId: artifact.roadmapTopicId || artifact.topicId || activeRoadmapCtx?.topicId,
                topicTitle:
                  artifact.roadmapTopicTitle ||
                  activeRoadmapCtx?.topicTitle ||
                  extractBaseRoadmapTitle(artifact.topicTitle),
                step,
              },
              extractBaseRoadmapTitle(artifact.topicTitle)
            )}
            className={PRIMARY_BUTTON}
          >
            <span>{hasNextLevel ? `ไปด่าน ${step + 1}` : 'ดูเส้นทางเรียน'}</span>
            <ArrowRight className="h-5 w-5 shrink-0" aria-hidden="true" />
          </Link>

          {canSendToLine() && (
            <button type="button" onClick={handleSendToLine} disabled={sendingLine} className={SECONDARY_BUTTON}>
              {sendingLine ? (
                <Loader2 className="h-5 w-5 shrink-0 animate-spin" aria-hidden="true" />
              ) : (
                <Send className="h-5 w-5 shrink-0" aria-hidden="true" />
              )}
              <span>{sendingLine ? 'กำลังส่ง' : 'เก็บสรุปไว้ในแชท LINE'}</span>
            </button>
          )}
          <p role="status" className="text-center text-[13px] font-semibold text-brand-strong empty:hidden">
            {sentSuccessToast}
          </p>
          {errorMsg && (
            <p role="alert" className="rounded-2xl bg-rose-50 px-4 py-3 text-[13px] leading-relaxed text-rose-700">
              {errorMsg}
            </p>
          )}

          <NextCuriosityCard
            mission={mission}
            onExploreTopic={handleExploreNextPath}
            exploringTitle={exploringTitle}
          />

          <div className="text-center">
            <Link href="/portfolio" className={TEXT_BUTTON}>
              ดูสรุปทั้งหมดของฉัน
            </Link>
          </div>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell title={mission?.roadmapStepTitle || topicTitle} backHref="/mission" focus>
      <div className="space-y-4">
        <LessonStepper current="recap" hrefs={lessonHrefs} />

        <div className="lesson-stage space-y-4">
          <h2 className="text-xl font-bold leading-[1.35] text-ink">สรุปด้วยคำของคุณ</h2>
          <RoadmapStepLine
            step={activeRoadmapStep}
            topicTitle={activeRoadmapCtx?.topicTitle}
          />

          {retryHint && (
            <section aria-labelledby="retry-title" className="lesson-fade space-y-3 rounded-[20px] bg-accent-tint p-4">
              <h3
                id="retry-title"
                ref={retryHeadingRef}
                tabIndex={-1}
                className="scroll-mt-28 text-base font-semibold leading-normal text-ink outline-none"
              >
                อีกนิดเดียว ลองเติมแล้วส่งใหม่
              </h3>
              <p className="text-[15px] leading-[1.65] text-ink">{retryHint}</p>
              <p className="text-[13px] leading-relaxed text-muted-strong">ข้อความเดิมยังอยู่ แก้ต่อได้เลย</p>
            </section>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="summary" className="block text-base font-semibold leading-[1.65] text-ink">
                {quizPrompt}
              </label>
              <textarea
                id="summary"
                rows={4}
                maxLength={MAX_SUMMARY_LENGTH}
                value={summaryText}
                onChange={(e) => setSummaryText(e.target.value)}
                aria-describedby="summary-help summary-count"
                placeholder="เขียนสั้น ๆ 1-2 ประโยค ว่าจำอะไรได้ หรือจะลองทำอะไร"
                className="mt-2 w-full resize-none rounded-[14px] border-2 border-line bg-white p-4 text-base leading-[1.65] text-ink placeholder:text-muted focus:border-brand focus:outline-none focus:ring-[3px] focus:ring-brand-tint"
                required
              />
              <div className="mt-1 flex items-start justify-between gap-3 text-xs leading-relaxed text-muted-strong">
                <p id="summary-help">เบอร์โทร อีเมล และเลขบัตรจะถูกซ่อนให้ก่อนบันทึก</p>
                <p id="summary-count" className="shrink-0 tabular-nums">
                  {summaryText.length}/{MAX_SUMMARY_LENGTH}
                </p>
              </div>
            </div>

            {errorMsg && (
              <p role="alert" className="rounded-2xl bg-rose-50 px-4 py-3 text-[13px] leading-relaxed text-rose-700">
                {errorMsg}
              </p>
            )}

            <button type="submit" disabled={!canSubmit} className={canSubmit ? PRIMARY_BUTTON : DISABLED_BUTTON}>
              {isSubmitting && <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />}
              <span>{isSubmitting ? 'กำลังอ่านสรุปของคุณ' : retryHint ? 'ส่งอีกครั้ง' : 'ส่งสรุป'}</span>
            </button>
          </form>
        </div>
      </div>
    </AppShell>
  );
}
