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
import { AudioStoryPlayer } from '@/components/AudioStoryPlayer';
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
  const [loadingSample, setLoadingSample] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const initPageMission = async () => {
      const loaded = loadActiveMission();
      const topicParam = typeof window !== 'undefined'
        ? new URLSearchParams(window.location.search).get('topicId')
        : null;

      if (loaded && (!topicParam || loaded.topicId === topicParam)) {
        if (!cancelled) setMission(loaded);
        return;
      }

      setLoadingSample(true);
      try {
        const liffRes = await initLiff();
        const activeUserHash = liffRes.userHash || getStoredUserHash();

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
          topicId: topicParam || 'ai-prompting',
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
        topicId: 'ai-prompting',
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

  if (!mission) {
    return (
      <AppShell title="ภารกิจฟังแทนอ่าน · Voice Buddy" backHref="/mission">
        <div className="space-y-6 pt-6">
          <div className="bg-white rounded-2xl p-6 border border-[#E7E1D4] text-center shadow-xs">
            <div className="w-12 h-12 rounded-2xl bg-[#06C755]/15 text-[#06C755] flex items-center justify-center mx-auto mb-3">
              <Headphones className="w-6 h-6" />
            </div>
            <h2 className="text-base font-bold text-[#18181B] mb-1">
              กำลังเตรียม Voice Buddy...
            </h2>
            <p className="text-xs text-[#71717A] leading-relaxed mb-5">
              คุณสามารถโหลดตัวอย่างบทเรียนเสียงสำหรับสายฟัง หรือกลับไปเลือกหัวข้อที่ต้องการ
            </p>
            <div className="space-y-2.5">
              <button
                type="button"
                onClick={handleLoadSample}
                disabled={loadingSample}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#06C755] text-white py-3 px-4 text-xs font-bold hover:bg-[#05A847] transition-all cursor-pointer shadow-xs disabled:opacity-50"
              >
                {loadingSample ? (
                  <RotateCcw className="w-4 h-4 animate-spin" />
                ) : (
                  <Sparkles className="w-4 h-4" />
                )}
                <span>โหลดภารกิจตัวอย่าง (AI Prompting · Voice)</span>
              </button>
              <Link
                href="/mission"
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-[#E7E1D4] bg-white text-[#18181B] py-2.5 px-4 text-xs font-semibold hover:border-[#18181B] transition-colors"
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
        <div className="bg-white rounded-2xl p-4 border border-[#E7E1D4] shadow-xs">
          <div className="flex items-center justify-between text-xs text-[#71717A] mb-1.5">
            <span className="font-semibold text-[#18181B] flex items-center gap-1.5">
              <Volume2 className="w-4 h-4 text-[#06C755]" />
              ฟังแทนอ่าน (Listen-First Voice Buddy)
            </span>
            <span className="inline-flex items-center gap-1 font-medium bg-[#FAF8F5] px-2 py-0.5 rounded-md border border-[#E7E1D4]">
              <Clock className="w-3 h-3 text-[#F59E0B]" />
              {estimatedMin} นาที
            </span>
          </div>
          <h1 className="text-sm font-bold text-[#18181B] leading-snug">{topicTitle}</h1>
          {topicSubtitle && (
            <p className="text-xs text-[#71717A] mt-1 leading-relaxed">{topicSubtitle}</p>
          )}

          {/* ELI12 10-Second Analogy Highlight Card */}
          {analogyText && (
            <div className="mt-3 bg-amber-50/70 border border-[#F59E0B]/30 rounded-xl p-3 flex items-start gap-2.5">
              <Lightbulb className="w-4 h-4 text-[#D97706] shrink-0 mt-0.5" />
              <div className="min-w-0">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#92400E] block">
                  เข้าใจง่ายๆ ใน 10 วิ (ELI12)
                </span>
                <p className="text-xs text-[#78350F] font-medium leading-relaxed mt-0.5">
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
          label="กดเพื่อฟังเสียงคู่เรียน (Gemini TTS / Voice Buddy)"
        />

        {/* Key Takeaways Card (from Cheat Sheet if present) */}
        {sheet && (
          <div className="bg-white rounded-2xl p-4.5 border border-[#E7E1D4] shadow-xs space-y-3">
            <div className="text-xs font-bold text-[#18181B] flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-[#06C755]" />
              3 ประเด็นสำคัญที่ควรจำจากการฟัง
            </div>

            <div className="space-y-2.5">
              <div className="flex items-start gap-2.5 p-2.5 rounded-xl bg-[#FAF8F5] border border-[#E7E1D4]/70 text-xs text-[#27272A]">
                <span className="w-5 h-5 rounded-full bg-[#18181B] text-white font-bold text-[11px] flex items-center justify-center shrink-0">
                  1
                </span>
                <span className="leading-relaxed">{sheet.line1}</span>
              </div>
              <div className="flex items-start gap-2.5 p-2.5 rounded-xl bg-[#FAF8F5] border border-[#E7E1D4]/70 text-xs text-[#27272A]">
                <span className="w-5 h-5 rounded-full bg-[#06C755] text-white font-bold text-[11px] flex items-center justify-center shrink-0">
                  2
                </span>
                <span className="leading-relaxed">{sheet.line2}</span>
              </div>
              <div className="flex items-start gap-2.5 p-2.5 rounded-xl bg-[#FAF8F5] border border-[#E7E1D4]/70 text-xs text-[#27272A]">
                <span className="w-5 h-5 rounded-full bg-[#F59E0B] text-white font-bold text-[11px] flex items-center justify-center shrink-0">
                  3
                </span>
                <span className="leading-relaxed">{sheet.line3}</span>
              </div>
            </div>
          </div>
        )}

        {/* Quiz Prompt & Reflection */}
        <div className="bg-amber-50/80 rounded-2xl p-4 border border-[#F59E0B]/30 shadow-xs space-y-3">
          <div className="flex items-start gap-2.5">
            <HelpCircle className="w-5 h-5 text-[#D97706] shrink-0 mt-0.5" />
            <div>
              <div className="text-xs font-bold text-[#92400E]">คำถามทบทวนจากการฟัง (Micro-Check)</div>
              <p className="text-xs text-[#78350F] mt-1 leading-relaxed font-medium">
                {quizPrompt}
              </p>
            </div>
          </div>
          <p className="text-[11px] text-[#92400E]/80 italic">
            &ldquo;{cheerText}&rdquo;
          </p>
        </div>

        {/* Verified Grounded Source & Crew Trace */}
        {(mission.sources?.length || mission.tags?.['[[SOURCE_URL]]']) && (
          <div className="bg-white rounded-2xl p-3.5 border border-[#E7E1D4] shadow-xs space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-[#18181B] flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-[#06C755]" />
                แหล่งอ้างอิงที่ตรวจสอบแล้ว (Verified Source)
              </span>
              <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#06C755]/10 text-[#05A847]">
                {mission.source === 'crew_grounded'
                  ? 'AI Crew · ข้อมูลจริง'
                  : mission.source === 'groq'
                  ? 'Groq AI'
                  : mission.source === 'gemini'
                  ? 'Gemini AI'
                  : 'Curated'}
              </span>
            </div>

            {mission.tags?.['[[SOURCE_URL]]'] && (
              <a
                href={mission.tags['[[SOURCE_URL]]']}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs text-[#05A847] hover:underline font-medium break-all"
              >
                <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {mission.tags['[[SOURCE_TITLE]]'] || mission.tags['[[SOURCE_URL]]']}
                </span>
              </a>
            )}

            {mission.crewTrace && mission.crewTrace.length > 0 && (
              <div className="pt-1 text-[10px] text-[#71717A] border-t border-[#E7E1D4]/60">
                <span className="font-medium text-[#18181B]">Agent Workflow: </span>
                {mission.crewTrace.join(' → ')}
              </div>
            )}
          </div>
        )}

        {/* CTA to Proof */}
        <div className="pt-2">
          <Link
            href="/proof"
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#18181B] text-white py-3.5 px-4 text-xs font-bold hover:bg-[#27272A] transition-all cursor-pointer shadow-sm"
          >
            <span>ฟังเข้าใจแล้ว ไปสรุป 1 บรรทัดรับ Skill Proof</span>
            <ArrowRight className="w-4 h-4 text-[#06C755]" />
          </Link>
        </div>
      </div>
    </AppShell>
  );
}