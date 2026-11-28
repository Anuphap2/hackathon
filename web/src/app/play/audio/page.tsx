'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Headphones,
  ArrowRight,
  Clock,
  Sparkles,
  RotateCcw,
  HelpCircle,
  Lightbulb,
  ExternalLink,
  ShieldCheck,
  CheckCircle2,
  Volume2,
} from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { SparkLoadingScreen } from '@/components/SparkLoadingScreen';
import { AudioStoryPlayer } from '@/components/AudioStoryPlayer';
import { MissionSourcesCard } from '@/components/MissionSourcesCard';
import { StarCharacter } from '@/components/StarCharacter';
import { loadActiveMission, saveActiveMission, initLiff, getStoredUserHash } from '@/lib/liff-client';
import {
  generateMission,
  getActiveMission,
  type MissionTagPayload,
  type ReadSheet,
  type AudioScript,
} from '@/lib/api';

export default function AudioPlayPage() {
  const [mission, setMission] = useState<MissionTagPayload | null>(null);
  const [loadingSample, setLoadingSample] = useState(true);
  const [loadStep, setLoadStep] = useState<1 | 2>(1);

  useEffect(() => {
    let cancelled = false;
    const initPageMission = async () => {
      const loaded = loadActiveMission();
      const topicParam = typeof window !== 'undefined'
        ? new URLSearchParams(window.location.search).get('topicId')
        : null;

      if (loaded && (!topicParam || loaded.topicId === topicParam)) {
        if (!cancelled) {
          setMission(loaded);
          setLoadingSample(false);
        }
        return;
      }

      setLoadingSample(true);
      setLoadStep(1);
      try {
        const liffRes = await initLiff();
        const activeUserHash = liffRes.userHash || getStoredUserHash();
        if (!cancelled) setLoadStep(2);

        if (!topicParam) {
          const serverMission = await getActiveMission(activeUserHash);
          if (serverMission && !cancelled) {
            saveActiveMission(serverMission);
            setMission(serverMission);
            setLoadingSample(false);
            return;
          }
        }

        const generated = await generateMission({
          userHash: activeUserHash,
          topicId: topicParam || 'sleep-quality-101',
          preferredTemplate: 'audio',
        });
        if (!cancelled) {
          saveActiveMission(generated);
          setMission(generated);
        }
      } catch (err) {
        console.error('Failed to auto-load audio mission', err);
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
        userHash: 'u_demo_audio',
        topicId: 'sleep-quality-101',
        preferredTemplate: 'audio',
      });
      saveActiveMission(res);
      setMission(res);
    } catch (err) {
      console.error('Failed to load audio sample', err);
    } finally {
      setLoadingSample(false);
    }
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
            : 'กำลังเตรียม Voice Buddy และสคริปต์เสียง'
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
      <AppShell title="ฟังแทนอ่าน" backHref="/mission">
        <div className="space-y-6 pt-6">
          <div className="bg-white rounded-2xl p-6 border border-line text-center shadow-xs">
            <div className="w-12 h-12 rounded-2xl bg-brand/15 text-brand flex items-center justify-center mx-auto mb-3">
              <Headphones className="w-6 h-6" />
            </div>
            <h2 className="text-base font-bold text-ink mb-1">
              กำลังเตรียมเสียงเพื่อนคู่เรียน...
            </h2>
            <p className="text-xs text-muted leading-relaxed mb-5">
              คุณสามารถโหลดตัวอย่างบทเรียนเสียงสำหรับสายฟัง หรือกลับไปเลือกหัวข้อที่ต้องการ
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
                <span>โหลดตัวอย่างแบบฟัง (การสั่งงาน AI)</span>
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

  const topicTitle = mission.tags?.['[[TOPIC_TITLE]]'] || 'ภารกิจฟังแทนอ่าน';
  const topicSubtitle = mission.tags?.['[[TOPIC_SUBTITLE]]'] || '';
  const estimatedMin = mission.tags?.['[[ESTIMATED_MIN]]'] || 3;
  const analogyText = mission.tags?.['[[ELI12_ANALOGY]]'] || '';
  const audioScript = mission.tags?.['[[AUDIO_SCRIPT]]'];
  const sheet: ReadSheet | undefined = mission.tags?.['[[CHEAT_SHEET]]'];
  const quizPrompt = mission.tags?.['[[QUIZ_PROMPT]]'] || 'หลังจากฟังจบ คุณคิดว่าจะนำประเด็นไหนไปปรับใช้ก่อน?';
  const cheerText = mission.tags?.['[[CHARACTER_CHEER]]'] || 'ยอดเยี่ยมมาก! คุณฟังและจับแก่นสำคัญได้ครบใน 3 นาที';

  return (
    <AppShell title={topicTitle} subtitle={topicSubtitle} backHref="/mission">
      <div className="space-y-4">
        {/* Mission Info Bar */}
        <div className="bg-white rounded-2xl p-4 border border-line shadow-xs">
          <div className="flex items-center justify-between text-xs text-muted mb-1.5">
            <span className="font-semibold text-ink flex items-center gap-1.5">
              <Volume2 className="w-4 h-4 text-brand" />
              ฟังแทนอ่าน
            </span>
            <span className="inline-flex items-center gap-1 font-medium bg-surface px-2 py-0.5 rounded-md border border-line">
              <Clock className="w-3 h-3 text-brand" />
              {estimatedMin} นาที
            </span>
          </div>
          <h1 className="text-sm font-bold text-ink leading-snug">{topicTitle}</h1>
          {topicSubtitle && (
            <p className="text-xs text-muted mt-1 leading-relaxed">{topicSubtitle}</p>
          )}

          {/* ELI12 10-Second Analogy Highlight Card */}
          {analogyText && (
            <div className="mt-3 bg-accent-tint/70 border border-accent-line rounded-xl p-3 flex items-start gap-2.5">
              <Lightbulb className="w-4 h-4 text-accent-icon shrink-0 mt-0.5" />
              <div className="min-w-0">
                <span className="text-[10px] font-bold uppercase tracking-wider text-accent-ink block">
                  เปรียบเทียบให้เห็นภาพใน 10 วิ
                </span>
                <p className="text-xs text-accent-ink-strong font-medium leading-relaxed mt-0.5">
                  &ldquo;{analogyText}&rdquo;
                </p>
              </div>
            </div>
          )}
        </div>

        {/* FEATURE 1: AudioStoryPlayer Front-and-Center */}
        <AudioStoryPlayer
          title={topicTitle}
          analogy={analogyText}
          audioScript={audioScript}
          fallbackText={
            analogyText ||
            (sheet ? `${sheet.line1} ${sheet.line2} ${sheet.line3}` : topicSubtitle) ||
            topicTitle
          }
          defaultCollapsed={false}
          label="กดเพื่อฟังเสียงเพื่อนคู่เรียน"
        />

        {/* Key Takeaways Card (from Cheat Sheet if present) */}
        {sheet && (
          <div className="bg-white rounded-2xl p-4.5 border border-line shadow-xs space-y-3">
            <div className="text-xs font-bold text-ink flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-brand" />
              3 ประเด็นสำคัญที่ควรจำจากการฟัง
            </div>

            <div className="space-y-2.5">
              <div className="flex items-start gap-2.5 p-2.5 rounded-xl bg-surface border border-line/70 text-xs text-ink-hover">
                <span className="w-5 h-5 rounded-full bg-brand text-white font-bold text-[11px] flex items-center justify-center shrink-0">
                  1
                </span>
                <span className="leading-relaxed">{sheet.line1}</span>
              </div>
              <div className="flex items-start gap-2.5 p-2.5 rounded-xl bg-surface border border-line/70 text-xs text-ink-hover">
                <span className="w-5 h-5 rounded-full bg-brand text-white font-bold text-[11px] flex items-center justify-center shrink-0">
                  2
                </span>
                <span className="leading-relaxed">{sheet.line2}</span>
              </div>
              <div className="flex items-start gap-2.5 p-2.5 rounded-xl bg-surface border border-line/70 text-xs text-ink-hover">
                <span className="w-5 h-5 rounded-full bg-accent text-ink font-bold text-[11px] flex items-center justify-center shrink-0">
                  3
                </span>
                <span className="leading-relaxed">{sheet.line3}</span>
              </div>
            </div>
          </div>
        )}

        {/* Quiz Prompt & Reflection */}
        <div className="bg-accent-tint/80 rounded-2xl p-4 border border-accent-line shadow-xs space-y-3">
          <div className="flex items-start gap-2.5">
            <HelpCircle className="w-5 h-5 text-accent-icon shrink-0 mt-0.5" />
            <div>
              <div className="text-xs font-bold text-accent-ink">คำถามทบทวนจากการฟัง</div>
              <p className="text-xs text-accent-ink-strong mt-1 leading-relaxed font-medium">
                {quizPrompt}
              </p>
            </div>
          </div>
        </div>

        <div className="px-1">
          <StarCharacter mood="idle" size="sm" speech={cheerText} />
        </div>

        <MissionSourcesCard mission={mission} />

        {/* CTA to Proof */}
        <div className="pt-2">
          <Link
            href="/proof"
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-brand text-white py-3.5 px-4 text-xs font-bold hover:bg-brand-strong transition-all cursor-pointer shadow-sm"
          >
            <span>ฟังเข้าใจแล้ว ไปเขียนสรุป 1 บรรทัดรับการ์ดสรุปการเรียน</span>
            <ArrowRight className="w-4 h-4 text-accent" />
          </Link>
        </div>
      </div>
    </AppShell>
  );
}