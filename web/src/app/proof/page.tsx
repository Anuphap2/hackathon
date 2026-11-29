'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Award,
  ShieldCheck,
  AlertTriangle,
  Send,
  Sparkles,
  CheckCircle2,
  Clock,
  ArrowRight,
  HelpCircle,
  FileCheck2,
  Loader2,
} from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { playSfx } from '@/lib/sfx-client';
import { NextCuriosityCard } from '@/components/NextCuriosityCard';
import { StarCharacter } from '@/components/StarCharacter';
import {
  loadActiveMission,
  saveActiveMission,
  initLiff,
  getStoredUserHash,
  sendLiffMessages,
  closeLiffWindow,
} from '@/lib/liff-client';
import {
  attachRoadmapContextToMission,
  buildPlayFallbackGeneratePayload,
  buildRoadmapUrl,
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

const VARK_LABELS: Record<VarkMode, string> = {
  V: 'V · สายดูภาพ',
  A: 'A · สายฟังเล่า',
  R: 'R · สายอ่านสรุป',
  K: 'K · สายลองทำจริง',
};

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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!summaryText.trim()) return;

    setIsSubmitting(true);
    setErrorMsg(null);

    const activeUserHash = userHash || getStoredUserHash() || 'u_demo_guest';
    const missionId = mission?.missionId || `m_${Date.now()}`;
    const topicTitle =
      mission?.tags?.['[[TOPIC_TITLE]]'] || 'Micro-Learning Skill Proof';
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
      setArtifact(res);
      playSfx('celebrate');
    } catch (err: unknown) {
      console.error('Failed to submit proof', err);
      const msg = err instanceof Error ? err.message : 'ไม่สามารถส่งสรุปผลได้';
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
          ? 'ส่งการ์ดเก็บไว้ในแชท LINE เรียบร้อยแล้ว!'
          : 'ส่งการ์ดเก็บไว้ในแชท LINE จำลองเรียบร้อยแล้ว!'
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
        setErrorMsg(nextMission.safetyReason || 'ไม่สามารถเปิด Episode ใหม่ได้');
        return;
      }
      saveActiveRoadmapContext(null);
      saveActiveMission(nextMission);
      router.push(nextMission.route);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'ไม่สามารถเปิด Episode ถัดไปได้'
      );
    } finally {
      setExploringTitle(null);
    }
  };

  const activeRoadmapStep = roadmapCtx?.step ?? mission?.roadmapStep;
  const activeRoadmapCtx = extractMissionRoadmapContext(mission, roadmapCtx);
  const topicTitle = mission?.tags?.['[[TOPIC_TITLE]]'] || '04 Spark · สรุปสิ่งที่เพิ่งค้นพบ';
  const topicSubtitle = mission?.tags?.['[[TOPIC_SUBTITLE]]'] || '';
  const quizPrompt =
    mission?.tags?.['[[QUIZ_PROMPT]]'] ||
    'เขียนสรุปสิ่งที่เพิ่ง "อ๋อ!" หรือคำถามที่คุณอยากไปค้นต่อ 1 บรรทัด';

  return (
    <AppShell title="04 Spark · สิ่งที่ค้นพบ & ไปต่อ" backHref="/mission">
      <div className="space-y-4">
        {/* Mission Context Bar */}
        <div className="bg-white rounded-2xl p-4 shadow-2xs">
          <div className="flex items-center justify-between text-xs text-muted mb-1.5">
            <span className="font-semibold text-ink flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-brand" />
              04 Spark (2:30–3:00)
              {activeRoadmapStep !== undefined && (
                <span className="inline-flex items-center rounded-full bg-brand/10 px-2 py-0.5 text-[10px] font-bold text-brand-strong">
                  Level {activeRoadmapStep}
                </span>
              )}
            </span>
            <span className="inline-flex items-center gap-1 font-medium bg-surface-2 px-2.5 py-0.5 rounded-full">
              <Clock className="w-3 h-3 text-brand" />
              30 วินาทีสุดท้าย
            </span>
          </div>
          <h1 className="text-sm font-bold text-ink leading-snug">{topicTitle}</h1>
          {topicSubtitle && (
            <p className="text-xs text-muted mt-1 leading-relaxed">{topicSubtitle}</p>
          )}
        </div>

        {/* Success Toast */}
        {sentSuccessToast && (
          <div className="rounded-2xl bg-brand text-white p-3.5 text-xs font-bold flex items-center justify-between shadow-md">
            <span className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 text-accent" />
              {sentSuccessToast}
            </span>
          </div>
        )}

        {/* Input Form (if not yet submitted) */}
        {!artifact ? (
          <div className="bg-white rounded-2xl p-4.5 shadow-2xs space-y-4">
            {/* Guiding Question / Prompt */}
            <div className="bg-brand-tint/60 rounded-xl p-3.5 space-y-1">
              <div className="flex items-center gap-1.5 text-xs font-bold text-brand-strong">
                <HelpCircle className="w-4 h-4 text-brand" />
                <span>คำถามชวนคิดเพื่อการสรุปผล</span>
              </div>
              <p className="text-xs text-ink leading-relaxed font-medium">
                {quizPrompt}
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3.5">
              <div>
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <label htmlFor="summary" className="font-bold text-ink">
                    สิ่งที่คุณเพิ่งค้นพบ หรือคำถามที่อยากรู้ต่อ (1 บรรทัด)
                  </label>
                  <span
                    className={`text-[11px] font-medium tabular-nums ${
                      summaryText.length > 140 ? 'text-rose-500' : 'text-muted'
                    }`}
                  >
                    {summaryText.length} / 140 ตัวอักษร
                  </span>
                </div>
                <textarea
                  id="summary"
                  rows={3}
                  maxLength={200}
                  value={summaryText}
                  onChange={(e) => setSummaryText(e.target.value)}
                  placeholder="เช่น ต้องกำหนดบทบาทและเป้าหมายให้ชัดก่อน จะได้ไม่ต้องแก้คำตอบหลายรอบ"
                  className="w-full rounded-xl bg-surface p-3 text-xs text-ink placeholder:text-subtle focus:outline-none focus:ring-2 focus:ring-brand/25 leading-relaxed resize-none"
                  required
                />
              </div>

              {/* PDPA & PII Demonstration Hint */}
              <div className="rounded-xl bg-accent-tint/75 p-3 flex items-start gap-2.5 text-[11px] text-accent-ink">
                <AlertTriangle className="w-4 h-4 text-accent-icon shrink-0 mt-0.5" />
                <div className="space-y-0.5">
                  <span className="font-bold block">ซ่อนเบอร์โทร/อีเมลให้อัตโนมัติเพื่อความปลอดภัย</span>
                  <span className="text-accent-ink-soft leading-relaxed block">
                    หากเผลอพิมพ์เบอร์โทร (เช่น 0812345678), อีเมล หรือเลขบัตรประชาชน ระบบจะซ่อนให้อัตโนมัติก่อนบันทึก
                  </span>
                </div>
              </div>

              {errorMsg && (
                <div className="space-y-2">
                  <div className="px-1">
                    <StarCharacter
                      mood="encourage"
                      size="sm"
                      speech="ไม่เป็นไร ปรับข้อความนิดเดียวแล้วส่งใหม่ได้เลย"
                    />
                  </div>
                  <div className="rounded-xl bg-rose-50 p-3 text-xs text-rose-700 font-medium">
                    {errorMsg}
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={isSubmitting || !summaryText.trim()}
                className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-brand text-white py-3.5 px-4 text-xs font-bold hover:bg-brand-strong transition-all cursor-pointer shadow-xs disabled:opacity-50 disabled:cursor-not-allowed min-h-[44px]"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>กำลังบันทึก Spark & เตรียม Next Curiosity...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4 text-accent" />
                    <span>ปิดตอน & ดู Next Curiosity ของคุณ</span>
                  </>
                )}
              </button>
            </form>
          </div>
        ) : (
          /* Learning record card view */
          <div className="space-y-4 animate-in fade-in zoom-in-95 duration-200">
            {/* Unified Result + AI Review Card (One Card, No Duplication, Borderless) */}
            <div className="bg-white rounded-3xl p-5 shadow-2xs space-y-4">
              <div className="flex flex-col items-center text-center space-y-2">
                <StarCharacter
                  mood={errorMsg ? 'encourage' : 'celebrate'}
                  size="md"
                  speech={
                    errorMsg
                      ? 'ส่งเข้าแชท LINE ยังไม่สำเร็จ ลองกดส่งใหม่อีกครั้งได้เลยนะ'
                      : artifact.redactedPiiTypes && artifact.redactedPiiTypes.length > 0
                        ? 'ซ่อนข้อมูลส่วนตัวให้เรียบร้อยแล้ว! ดูสรุปและคำแนะนำด้านล่างได้เลย'
                        : 'เรียนจบแล้ว! ดูสรุปและคำแนะนำด้านล่างได้เลย'
                  }
                />
                <div className="space-y-0.5 pt-1">
                  <span className="inline-flex items-center gap-1 rounded-full bg-brand-tint px-2.5 py-0.5 text-[10px] font-bold text-brand-strong">
                    <Award className="w-3 h-3" />
                    บันทึกสำเร็จ · #{artifact.id.slice(-6)}
                  </span>
                  <h3 className="text-base font-extrabold text-ink leading-snug pt-1">
                    {artifact.topicTitle}
                  </h3>
                  <p className="text-[11px] text-muted">
                    {VARK_LABELS[artifact.varkMode] || artifact.varkMode} ·{' '}
                    {TEMPLATE_LABELS[artifact.templateType] || artifact.templateType}
                  </p>
                </div>
              </div>

              {/* PII Redacted Notice (only if triggered) */}
              {artifact.redactedPiiTypes && artifact.redactedPiiTypes.length > 0 && (
                <div className="rounded-xl bg-accent-tint/85 p-3 flex items-start gap-2 text-xs text-accent-ink">
                  <ShieldCheck className="w-4 h-4 text-accent-icon shrink-0 mt-0.5" />
                  <p className="text-[11px] leading-relaxed">
                    <strong>ซ่อนข้อมูลส่วนตัวอัตโนมัติ (PDPA):</strong>{' '}
                    {artifact.redactedPiiTypes.join(', ')}
                  </p>
                </div>
              )}

              {/* Your Saved Spark */}
              <div>
                <span className="text-[11px] font-bold text-muted block mb-1.5">
                  Spark ที่คุณบันทึกไว้
                </span>
                <p className="text-xs font-semibold text-ink bg-surface p-3 rounded-xl leading-relaxed">
                  &ldquo;{artifact.sanitizedSummary}&rdquo;
                </p>
              </div>

              {/* AI Review & Advice (Shown Once) */}
              {artifact.auditorFeedback && (
                <div>
                  <span className="text-[11px] font-bold text-brand mb-1.5 flex items-center gap-1">
                    <FileCheck2 className="w-3.5 h-3.5" />
                    รีวิวและคำแนะนำจาก AI เพื่อนคู่เรียน
                  </span>
                  <p className="text-xs text-ink-hover leading-relaxed bg-brand-tint/45 p-3.5 rounded-xl">
                    {artifact.auditorFeedback}
                  </p>
                </div>
              )}
            </div>

            {/* Your Next Curiosity — Continue learning beyond the app */}
            <NextCuriosityCard
              mission={mission}
              onExploreTopic={handleExploreNextPath}
              exploringTitle={exploringTitle}
            />

            {/* One Primary Action + Secondary White Button + Text Link */}
            {errorMsg && (
              <div className="rounded-2xl bg-rose-50 p-3 text-xs text-rose-700 font-medium">
                {errorMsg}
              </div>
            )}
            <div className="space-y-2.5 pt-1">
              <button
                type="button"
                onClick={handleSendToLine}
                disabled={sendingLine}
                className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-brand text-white py-3.5 px-4 text-xs font-bold hover:bg-brand-strong transition-all cursor-pointer shadow-sm disabled:opacity-50 min-h-[44px]"
              >
                {sendingLine ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Send className="w-4 h-4 text-accent" />
                )}
                <span>เก็บเป็น Skill Proof ในแชท LINE</span>
              </button>

              <Link
                href={buildRoadmapUrl(
                  {
                    topicId:
                      artifact.roadmapTopicId ||
                      artifact.topicId ||
                      activeRoadmapCtx?.topicId,
                    topicTitle:
                      artifact.roadmapTopicTitle ||
                      activeRoadmapCtx?.topicTitle ||
                      extractBaseRoadmapTitle(artifact.topicTitle),
                    step: artifact.roadmapStep ?? activeRoadmapCtx?.step,
                  },
                  extractBaseRoadmapTitle(artifact.topicTitle)
                )}
                className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-white shadow-2xs text-ink py-3 px-4 text-xs font-bold hover:bg-surface-2 hover:text-brand transition-colors min-h-[44px]"
              >
                <span>เรียน Episode ถัดไป</span>
                <ArrowRight className="w-4 h-4 text-brand" />
              </Link>

              <div className="text-center pt-1">
                <Link
                  href="/portfolio"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-muted hover:text-brand transition-colors"
                >
                  <span>ดูคลังความอยากรู้ทั้งหมด</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}