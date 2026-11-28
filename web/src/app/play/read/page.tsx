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
import { AudioStoryPlayer } from '@/components/AudioStoryPlayer';
import { loadActiveMission, saveActiveMission, initLiff, getStoredUserHash } from '@/lib/liff-client';
import {
  generateMission,
  getActiveMission,
  type MissionTagPayload,
  type ReadSheet,
} from '@/lib/api';

export default function ReadPlayPage() {
  const [mission, setMission] = useState<MissionTagPayload | null>(null);
  const [loadingSample, setLoadingSample] = useState(false);
  const [copied, setCopied] = useState(false);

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
          topicId: topicParam || 'git-branching',
          preferredTemplate: 'read',
        });
        if (!cancelled) {
          saveActiveMission(generated);
          setMission(generated);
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
        userHash: 'u_demo_read',
        topicId: 'git-branching',
        preferredTemplate: 'read',
      });
      saveActiveMission(res);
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

  if (!mission) {
    return (
      <AppShell title="ภารกิจ Cheat Sheet 1 การ์ด" backHref="/mission">
        <div className="space-y-6 pt-6">
          <div className="bg-white rounded-2xl p-6 border border-[#E7E1D4] text-center shadow-xs">
            <div className="w-12 h-12 rounded-2xl bg-[#06C755]/15 text-[#06C755] flex items-center justify-center mx-auto mb-3">
              <BookOpen className="w-6 h-6" />
            </div>
            <h2 className="text-base font-bold text-[#18181B] mb-1">
              กำลังเตรียม Cheat Sheet...
            </h2>
            <p className="text-xs text-[#71717A] leading-relaxed mb-5">
              คุณสามารถโหลดตัวอย่าง Cheat Sheet 1 การ์ดกระชับสำหรับสายอ่าน หรือกลับไปเลือกหัวข้อที่ต้องการ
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
                <span>โหลดภารกิจตัวอย่าง (Git Branching)</span>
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

  const topicTitle = mission.tags?.['[[TOPIC_TITLE]]'] || 'ภารกิจ Cheat Sheet 1 การ์ด';
  const topicSubtitle = mission.tags?.['[[TOPIC_SUBTITLE]]'] || '';
  const estimatedMin = mission.tags?.['[[ESTIMATED_MIN]]'] || 3;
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

  return (
    <AppShell title={topicTitle} subtitle={topicSubtitle} backHref="/mission">
      <div className="space-y-4">
        {/* Mission Info Bar */}
        <div className="bg-white rounded-2xl p-4 border border-[#E7E1D4] shadow-xs">
          <div className="flex items-center justify-between text-xs text-[#71717A] mb-1.5">
            <span className="font-semibold text-[#18181B] flex items-center gap-1.5">
              <BookOpen className="w-4 h-4 text-[#06C755]" />
              1-Card Cheat Sheet & Voice Buddy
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

        {/* PROMINENT AudioStoryPlayer: ไม่สะดวกอ่าน? กดฟังได้เลย */}
        <AudioStoryPlayer
          title={topicTitle}
          analogy={analogyText}
          audioScript={audioScript}
          fallbackText={`${sheet.line1} ${sheet.line2} ${sheet.line3}`}
          defaultCollapsed={false}
          label="ไม่สะดวกอ่าน? กดฟังได้เลย · Voice Buddy"
        />

        {/* 1-Card Cheat Sheet Card */}
        <div className="bg-white rounded-2xl p-5 border border-[#E7E1D4] shadow-sm space-y-4 relative overflow-hidden">
          {/* Top accent badge */}
          <div className="flex items-center justify-between pb-3 border-b border-[#E7E1D4]">
            <div className="flex items-center gap-2">
              <span className="w-7 h-7 rounded-lg bg-[#06C755]/15 text-[#06C755] flex items-center justify-center font-bold text-xs">
                3
              </span>
              <span className="text-xs font-bold text-[#18181B]">สูตรลัด 3 บรรทัดจำง่าย</span>
            </div>
            <button
              type="button"
              onClick={copyCheatSheet}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#71717A] hover:text-[#18181B] transition-colors cursor-pointer px-2 py-1 rounded-md border border-[#E7E1D4] bg-[#FAF8F5]"
            >
              {copied ? (
                <>
                  <Check className="w-3 h-3 text-[#06C755]" />
                  <span className="text-[#06C755]">คัดลอกแล้ว</span>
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
              <span className="w-6 h-6 rounded-full bg-[#18181B] text-white font-bold text-xs flex items-center justify-center shrink-0 mt-0.5 shadow-xs">
                1
              </span>
              <div className="min-w-0">
                <span className="text-[11px] font-bold text-[#71717A] uppercase tracking-wider block">
                  แก่นหลัก / จุดเริ่มต้น
                </span>
                <p className="text-xs font-semibold text-[#18181B] leading-relaxed mt-0.5">
                  {sheet.line1}
                </p>
              </div>
            </div>

            {/* Line 2 */}
            <div className="flex items-start gap-3">
              <span className="w-6 h-6 rounded-full bg-[#06C755] text-white font-bold text-xs flex items-center justify-center shrink-0 mt-0.5 shadow-xs">
                2
              </span>
              <div className="min-w-0">
                <span className="text-[11px] font-bold text-[#71717A] uppercase tracking-wider block">
                  วิธีการลงมือทำ
                </span>
                <p className="text-xs font-semibold text-[#18181B] leading-relaxed mt-0.5">
                  {sheet.line2}
                </p>
              </div>
            </div>

            {/* Line 3 */}
            <div className="flex items-start gap-3">
              <span className="w-6 h-6 rounded-full bg-[#F59E0B] text-white font-bold text-xs flex items-center justify-center shrink-0 mt-0.5 shadow-xs">
                3
              </span>
              <div className="min-w-0">
                <span className="text-[11px] font-bold text-[#71717A] uppercase tracking-wider block">
                  ผลลัพธ์หรือข้อพึงระวัง
                </span>
                <p className="text-xs font-semibold text-[#18181B] leading-relaxed mt-0.5">
                  {sheet.line3}
                </p>
              </div>
            </div>
          </div>

          {/* Real Example Box */}
          {sheet.example && (
            <div className="mt-4 pt-3 border-t border-[#E7E1D4]">
              <div className="bg-[#FAF8F5] rounded-xl p-3 border border-[#E7E1D4] space-y-1">
                <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#B45309]">
                  <Lightbulb className="w-3.5 h-3.5" />
                  <span>ตัวอย่างใช้งานจริง (Real Example)</span>
                </div>
                <p className="text-xs text-[#27272A] leading-relaxed font-mono bg-white p-2.5 rounded-lg border border-[#E7E1D4]/80">
                  {sheet.example}
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Quiz Prompt & Reflection */}
        <div className="bg-[#06C755]/10 rounded-2xl p-4 border border-[#06C755]/30 shadow-xs space-y-3">
          <div className="flex items-start gap-2.5">
            <HelpCircle className="w-5 h-5 text-[#06C755] shrink-0 mt-0.5" />
            <div>
              <div className="text-xs font-bold text-[#05A847]">ทบทวนความเข้าใจ (Micro-Check)</div>
              <p className="text-xs text-[#18181B] mt-1 leading-relaxed font-medium">
                {quizPrompt}
              </p>
            </div>
          </div>
          <p className="text-[11px] text-[#05A847]/80 italic">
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
            <span>เข้าใจแล้ว ไปสรุป 1 บรรทัดรับ Skill Proof</span>
            <ArrowRight className="w-4 h-4 text-[#06C755]" />
          </Link>
        </div>
      </div>
    </AppShell>
  );
}