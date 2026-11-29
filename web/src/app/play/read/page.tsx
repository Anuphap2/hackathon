'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  BookOpen,
  ArrowRight,
  Clock,
  Sparkles,
  RotateCcw,
  HelpCircle,
  Copy,
  Check,
  Lightbulb,
  ExternalLink,
  ShieldCheck,
  Headphones,
} from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { SparkLoadingScreen } from '@/components/SparkLoadingScreen';
import { AudioStoryPlayer } from '@/components/AudioStoryPlayer';
import { EpisodeExperienceHeader } from '@/components/EpisodeExperienceHeader';
import { MissionSourcesCard } from '@/components/MissionSourcesCard';
import { StarCharacter } from '@/components/StarCharacter';
import { loadActiveMission, saveActiveMission, initLiff, getStoredUserHash } from '@/lib/liff-client';
import {
  buildProofUrl,
  generateMission,
  resolvePlayMission,
  saveActiveRoadmapContext,
  type MissionTagPayload,
  type ReadSheet,
  type RoadmapStepContext,
} from '@/lib/api';

export default function ReadPlayPage() {
  const [mission, setMission] = useState<MissionTagPayload | null>(null);
  const [roadmapCtx, setRoadmapCtx] = useState<RoadmapStepContext | null>(null);
  const [loadingSample, setLoadingSample] = useState(true);
  const [loadStep, setLoadStep] = useState<1 | 2>(1);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const initPageMission = async () => {
      setLoadingSample(true);
      setLoadStep(1);
      try {
        const { mission: resolvedMission, roadmapContext } = await resolvePlayMission({
          search: typeof window !== 'undefined' ? window.location.search : '',
          defaultTopicId: 'focus-pomodoro',
          preferredTemplate: 'read',
          loadCachedMission: loadActiveMission,
          saveCachedMission: saveActiveMission,
          resolveUserHash: async () => {
            const liffRes = await initLiff();
            return liffRes.userHash || getStoredUserHash() || 'u_demo_guest';
          },
          onStage: (stage) => {
            if (!cancelled) setLoadStep(stage);
          },
        });
        if (!cancelled) {
          setMission(resolvedMission);
          setRoadmapCtx(roadmapContext);
        }
      } catch (err) {
        console.error('Failed to auto-load read mission', err);
      } finally {
        if (!cancelled) setLoadingSample(false);
      }
    };

    initPageMission();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleLoadSample = async () => {
    setLoadingSample(true);
    try {
      const res = await generateMission({
        userHash: getStoredUserHash() || 'u_demo_guest',
        topicId: 'focus-pomodoro',
        preferredTemplate: 'read',
      });
      saveActiveRoadmapContext(null);
      saveActiveMission(res);
      setRoadmapCtx(null);
      setMission(res);
    } catch (err) {
      console.error('Failed to load read sample', err);
    } finally {
      setLoadingSample(false);
    }
  };

  const copyCheatSheet = () => {
    if (!sheet) return;
    const text = `${topicTitle}\n1. ${sheet.line1}\n2. ${sheet.line2}\n3. ${sheet.line3}\nตัวอย่าง: ${sheet.example}`;
    navigator.clipboard?.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (!mission && loadingSample) {
    return (
      <SparkLoadingScreen
        phase="loading"
        stepCurrent={loadStep}
        stepTotal={2}
        progress={loadStep === 1 ? 38 : 82}
        statusLine1={
          loadStep === 1
            ? 'กำลังเชื่อมต่อ LINE ID และโปรไฟล์'
            : 'กำลังเตรียมสรุป Cheat Sheet 3 บรรทัด'
        }
        statusLine2={
          loadStep === 1
            ? 'ขั้นตอนที่ 1 จาก 2'
            : 'ขั้นตอนที่ 2 จาก 2 · รอสักครู่...'
        }
      />
    );
  }

  if (!mission) {
    return (
      <AppShell title="สรุปสั้น 1 หน้า" backHref="/mission">
        <div className="space-y-6 pt-6">
          <div className="bg-white rounded-2xl p-6 border border-line text-center shadow-xs">
            <div className="w-12 h-12 rounded-2xl bg-brand/15 text-brand flex items-center justify-center mx-auto mb-3">
              <BookOpen className="w-6 h-6" />
            </div>
            <h2 className="text-base font-bold text-ink mb-1">
              กำลังเตรียมสรุปสั้น 1 หน้า...
            </h2>
            <p className="text-xs text-muted leading-relaxed mb-5">
              คุณสามารถโหลดตัวอย่างสรุปสั้น 1 หน้าสำหรับสายอ่าน หรือกลับไปเลือกหัวข้อที่ต้องการ
            </p>
            <div className="space-y-2.5">
              <button
                type="button"
                onClick={handleLoadSample}
                disabled={loadingSample}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-brand text-white py-3 px-4 text-xs font-bold hover:bg-brand-strong transition-all cursor-pointer shadow-xs disabled:opacity-50"
              >
                {loadingSample ? (
                  <RotateCcw className="w-4 h-4 animate-spin" />
                ) : (
                  <Sparkles className="w-4 h-4" />
                )}
                <span>โหลดตัวอย่าง (การแตกสาขาโค้ด Git)</span>
              </button>
              <Link
                href="/mission"
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-line bg-white text-ink py-2.5 px-4 text-xs font-semibold hover:border-ink transition-colors"
              >
                กลับไปเลือกหัวข้อภารกิจ
              </Link>
            </div>
          </div>
        </div>
      </AppShell>
    );
  }

  const topicTitle = mission.tags?.['[[TOPIC_TITLE]]'] || 'สรุปสั้น 1 หน้า';
  const topicSubtitle = mission.tags?.['[[TOPIC_SUBTITLE]]'] || '';
  const analogyText = mission.tags?.['[[ELI12_ANALOGY]]'] || '';
  const audioScript = mission.tags?.['[[AUDIO_SCRIPT]]'];
  const quizPrompt = mission.tags?.['[[QUIZ_PROMPT]]'] || 'ลองทบทวน 3 ข้อนี้ว่าคุณจะนำไปประยุกต์ใช้อย่างไร?';
  const cheerText = mission.tags?.['[[CHARACTER_CHEER]]'] || 'ยอดเยี่ยมมาก! อ่านจบใน 3 นาทีพร้อมสรุปความจำสั้น';

  const sheet: ReadSheet = mission.tags?.['[[CHEAT_SHEET]]'] || {
    line1: 'เข้าใจบทบาทหลักและหน้าที่ของหัวข้อนี้อย่างชัดเจน',
    line2: 'ลำดับขั้นตอนการปฏิบัติหรือข้อควรจำสำคัญ 3 สเต็ป',
    line3: 'ระวังจุดตกหล่นและวิธีแก้ปัญหาที่พบบ่อย',
    example: 'ตัวอย่างการใช้งานจริงที่นำไปทำตามได้ทันทีในชีวิตประจำวัน',
  };
  const roadmapStep = roadmapCtx?.step ?? mission.roadmapStep;
  const roadmapTopicTitle = roadmapCtx?.topicTitle || mission.roadmapTopicTitle;
  const roadmapStepTitle = roadmapCtx?.stepTitle || mission.roadmapStepTitle;
  const proofHref = buildProofUrl(mission, roadmapCtx);

  return (
    <AppShell title={topicTitle} subtitle={topicSubtitle} backHref="/mission">
      <div className="space-y-4">
        {roadmapStep !== undefined && (
          <div className="flex items-center justify-between gap-2 rounded-xl bg-brand-tint/70 border border-brand-line px-3 py-1.5 text-[11px]">
            <span className="inline-flex items-center gap-1.5 font-bold text-brand-strong min-w-0">
              <span className="rounded-full bg-brand text-white px-2 py-0.5 text-[10px] shrink-0">
                Level {roadmapStep}
              </span>
              {roadmapTopicTitle && (
                <span className="truncate">{roadmapTopicTitle}</span>
              )}
            </span>
            {roadmapStepTitle && (
              <span className="text-[10px] font-semibold text-muted-strong truncate shrink-0 max-w-[140px]">
                {roadmapStepTitle}
              </span>
            )}
          </div>
        )}
        <EpisodeExperienceHeader
          mission={mission}
          activeBeat="explore"
          icon={<BookOpen className="w-3.5 h-3.5 text-brand" />}
          modeLabel="อ่านสรุปกระชับ (พร้อมเสียงเล่า)"
        />

        {/* PROMINENT AudioStoryPlayer: ไม่สะดวกอ่าน? กดฟังได้เลย */}
        <AudioStoryPlayer
          title={topicTitle}
          analogy={analogyText}
          audioScript={audioScript}
          fallbackText={`${sheet.line1} ${sheet.line2} ${sheet.line3}`}
          defaultCollapsed={false}
          label="ไม่สะดวกอ่าน? กดเพื่อฟังเสียงเพื่อนคู่เรียน"
        />

        {/* 1-Card Cheat Sheet Card */}
        <div className="bg-white rounded-2xl p-5 border border-line shadow-sm space-y-4 relative overflow-hidden">
          {/* Top accent badge */}
          <div className="flex items-center justify-between pb-3 border-b border-line">
            <div className="flex items-center gap-2">
              <span className="w-7 h-7 rounded-lg bg-brand/15 text-brand flex items-center justify-center font-bold text-xs">
                3
              </span>
              <span className="text-xs font-bold text-ink">สูตรลัด 3 บรรทัดจำง่าย</span>
            </div>
            <button
              type="button"
              onClick={copyCheatSheet}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-muted hover:text-ink transition-colors cursor-pointer px-2 py-1 rounded-md border border-line bg-surface"
            >
              {copied ? (
                <>
                  <Check className="w-3 h-3 text-brand" />
                  <span className="text-brand">คัดลอกแล้ว</span>
                </>
              ) : (
                <>
                  <Copy className="w-3 h-3" />
                  <span>คัดลอกสรุป</span>
                </>
              )}
            </button>
          </div>

          {/* Numbered Clarity Badges & Lines */}
          <div className="space-y-3.5">
            {/* Line 1 */}
            <div className="flex items-start gap-3">
              <span className="w-6 h-6 rounded-full bg-brand text-white font-bold text-xs flex items-center justify-center shrink-0 mt-0.5 shadow-xs">
                1
              </span>
              <div className="min-w-0">
                <span className="text-[11px] font-bold text-muted uppercase tracking-wider block">
                  แก่นหลัก / จุดเริ่มต้น
                </span>
                <p className="text-xs font-semibold text-ink leading-relaxed mt-0.5">
                  {sheet.line1}
                </p>
              </div>
            </div>

            {/* Line 2 */}
            <div className="flex items-start gap-3">
              <span className="w-6 h-6 rounded-full bg-brand text-white font-bold text-xs flex items-center justify-center shrink-0 mt-0.5 shadow-xs">
                2
              </span>
              <div className="min-w-0">
                <span className="text-[11px] font-bold text-muted uppercase tracking-wider block">
                  วิธีการลงมือทำ
                </span>
                <p className="text-xs font-semibold text-ink leading-relaxed mt-0.5">
                  {sheet.line2}
                </p>
              </div>
            </div>

            {/* Line 3 */}
            <div className="flex items-start gap-3">
              <span className="w-6 h-6 rounded-full bg-accent text-ink font-bold text-xs flex items-center justify-center shrink-0 mt-0.5 shadow-xs">
                3
              </span>
              <div className="min-w-0">
                <span className="text-[11px] font-bold text-muted uppercase tracking-wider block">
                  ผลลัพธ์หรือข้อพึงระวัง
                </span>
                <p className="text-xs font-semibold text-ink leading-relaxed mt-0.5">
                  {sheet.line3}
                </p>
              </div>
            </div>
          </div>

          {/* Real Example Box */}
          {sheet.example && (
            <div className="mt-4 pt-3 border-t border-line">
              <div className="bg-surface rounded-xl p-3 border border-line space-y-1">
                <div className="flex items-center gap-1.5 text-[11px] font-bold text-accent-ink-soft">
                  <Lightbulb className="w-3.5 h-3.5" />
                  <span>ตัวอย่างใช้งานจริง</span>
                </div>
                <p className="text-xs text-ink-hover leading-relaxed font-mono bg-white p-2.5 rounded-lg border border-line/80">
                  {sheet.example}
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Quiz Prompt & Reflection */}
        <div className="bg-brand/10 rounded-2xl p-4 border border-brand/30 shadow-xs space-y-3">
          <div className="flex items-start gap-2.5">
            <HelpCircle className="w-5 h-5 text-brand shrink-0 mt-0.5" />
            <div>
              <div className="text-xs font-bold text-brand-strong">ทบทวนความเข้าใจสั้นๆ</div>
              <p className="text-xs text-ink mt-1 leading-relaxed font-medium">
                {quizPrompt}
              </p>
            </div>
          </div>
        </div>

        <div className="px-1">
          <StarCharacter mood="idle" size="sm" speech={cheerText} />
        </div>

        <MissionSourcesCard mission={mission} />

        {/* CTA to Spark & Next Curiosity */}
        <div className="pt-2">
          <Link
            href={proofHref}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-brand text-white py-3.5 px-4 text-xs font-bold hover:bg-brand-strong transition-all cursor-pointer shadow-sm min-h-[44px]"
          >
            <span>ไปต่อ 04 Spark: บันทึกสิ่งที่ค้นพบ & Next Curiosity</span>
            <ArrowRight className="w-4 h-4 text-accent" />
          </Link>
        </div>
      </div>
    </AppShell>
  );
}