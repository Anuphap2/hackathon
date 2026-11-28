'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Sparkles,
  ArrowRight,
  Eye,
  Sliders,
  CheckCircle2,
  Clock,
  RotateCcw,
  Layers,
  HelpCircle,
  ExternalLink,
  ShieldCheck,
  Play,
  Pause,
  ChevronLeft,
  ChevronRight,
  Activity,
  Lightbulb,
} from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { AudioStoryPlayer } from '@/components/AudioStoryPlayer';
import { loadActiveMission, saveActiveMission, initLiff, getStoredUserHash } from '@/lib/liff-client';
import {
  generateMission,
  getActiveMission,
  type MissionTagPayload,
  type VisualPreset,
  type AnimationStep,
} from '@/lib/api';

export default function VisualPlayPage() {
  const [mission, setMission] = useState<MissionTagPayload | null>(null);
  const [loadingSample, setLoadingSample] = useState(false);
  const [sliderValue, setSliderValue] = useState<number>(50);
  const [comparisonSide, setComparisonSide] = useState<'left' | 'right'>('left');

  // Animated Explainer State
  const [currentStepIdx, setCurrentStepIdx] = useState<number>(0);
  const [isPlayingAnim, setIsPlayingAnim] = useState<boolean>(true);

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
          const preset = loaded.tags?.['[[VISUAL_PRESET]]'];
          if (preset && typeof preset.defaultValue === 'number') {
            setSliderValue(preset.defaultValue);
          }
        }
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
            const preset = serverMission.tags?.['[[VISUAL_PRESET]]'];
            if (preset && typeof preset.defaultValue === 'number') {
              setSliderValue(preset.defaultValue);
            }
            setLoadingSample(false);
            return;
          }
        }

        const generated = await generateMission({
          userHash: activeUserHash,
          topicId: topicParam || 'personal-finance-503020',
          preferredTemplate: 'visual',
        });
        if (!cancelled) {
          saveActiveMission(generated);
          setMission(generated);
          const preset = generated.tags?.['[[VISUAL_PRESET]]'];
          if (preset && typeof preset.defaultValue === 'number') {
            setSliderValue(preset.defaultValue);
          }
        }
      } catch (err) {
        console.error('Failed to auto-load visual mission', err);
      } finally {
        if (!cancelled) setLoadingSample(false);
      }
    };

    initPageMission();
    return () => {
      cancelled = true;
    };
  }, []);

  const animationSteps: AnimationStep[] = mission?.tags?.['[[ANIMATION_STEPS]]'] || [
    {
      step: 1,
      title: 'เริ่มต้นการวิเคราะห์',
      caption: 'กำหนดตัวแปรต้นเพื่อสังเกตแนวโน้มของระบบ',
      leftNode: 'จุดเริ่มต้น (Input)',
      actionLabel: 'ส่งสัญญาณประมวลผล',
      rightNode: 'ระบบประเมินผล',
      highlightRatio: 25,
      badge: 'Step 1: Input',
    },
    {
      step: 2,
      title: 'ปรับสมดุลสัดส่วน',
      caption: 'ระบบจัดสรรทรัพยากรตามค่าที่ผู้ใช้กำหนด',
      leftNode: 'ระบบประเมินผล',
      actionLabel: 'กระจายสัดส่วนตามสูตร',
      rightNode: 'โครงสร้างหลัก',
      highlightRatio: 50,
      badge: 'Step 2: Balance',
    },
    {
      step: 3,
      title: 'ตรวจสอบจุดสมดุล',
      caption: 'สังเกตค่าเบี่ยงเบนและผลกระทบต่อภาพรวม',
      leftNode: 'โครงสร้างหลัก',
      actionLabel: 'ตรวจวัดประสิทธิภาพ',
      rightNode: 'จุดวิกฤต/โอกาส',
      highlightRatio: 75,
      badge: 'Step 3: Evaluate',
    },
    {
      step: 4,
      title: 'ผลลัพธ์ที่ปรับแต่งแล้ว',
      caption: 'ระบบพร้อมทำงานได้อย่างมีเสถียรภาพและยั่งยืน',
      leftNode: 'แผนการที่เลือก',
      actionLabel: 'บันทึกเป็นแนวปฏิบัติ',
      rightNode: 'เป้าหมายสำเร็จ (Success)',
      highlightRatio: 100,
      badge: 'Step 4: Output',
    },
  ];

  // Auto-advance animation timer
  useEffect(() => {
    if (!isPlayingAnim || animationSteps.length === 0) return;
    const interval = setInterval(() => {
      setCurrentStepIdx((prev) => (prev + 1) % animationSteps.length);
    }, 3500);
    return () => clearInterval(interval);
  }, [isPlayingAnim, animationSteps.length]);

  const handleLoadSample = async () => {
    setLoadingSample(true);
    try {
      const res = await generateMission({
        userHash: 'u_demo_visual',
        topicId: 'personal-finance-503020',
        preferredTemplate: 'visual',
      });
      saveActiveMission(res);
      setMission(res);
      const preset = res.tags?.['[[VISUAL_PRESET]]'];
      if (preset && typeof preset.defaultValue === 'number') {
        setSliderValue(preset.defaultValue);
      }
    } catch (err) {
      console.error('Failed to load visual sample', err);
    } finally {
      setLoadingSample(false);
    }
  };

  if (!mission) {
    return (
      <AppShell title="ภารกิจแผนภาพ Interactive & Animation" backHref="/mission">
        <div className="space-y-6 pt-6">
          <div className="bg-white rounded-2xl p-6 border border-[#E7E1D4] text-center shadow-xs">
            <div className="w-12 h-12 rounded-2xl bg-[#06C755]/15 text-[#06C755] flex items-center justify-center mx-auto mb-3">
              <Eye className="w-6 h-6" />
            </div>
            <h2 className="text-base font-bold text-[#18181B] mb-1">
              กำลังเตรียมแอนิเมชัน...
            </h2>
            <p className="text-xs text-[#71717A] leading-relaxed mb-5">
              คุณสามารถโหลดตัวอย่างแผนภาพ Interactive สำหรับสายภาพ หรือกลับไปเลือกหัวข้อที่ต้องการ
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
                <span>โหลดภารกิจตัวอย่าง (Personal Finance 50/30/20)</span>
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

  const topicTitle = mission.tags?.['[[TOPIC_TITLE]]'] || 'ภารกิจแผนภาพ Interactive & Animation';
  const topicSubtitle = mission.tags?.['[[TOPIC_SUBTITLE]]'] || '';
  const estimatedMin = mission.tags?.['[[ESTIMATED_MIN]]'] || 3;
  const analogyText = mission.tags?.['[[ELI12_ANALOGY]]'] || '';
  const audioScript = mission.tags?.['[[AUDIO_SCRIPT]]'];
  const quizPrompt = mission.tags?.['[[QUIZ_PROMPT]]'] || 'คุณสังเกตเห็นการเปลี่ยนแปลงอย่างไรเมื่อปรับค่า?';
  const cheerText = mission.tags?.['[[CHARACTER_CHEER]]'] || 'ยอดเยี่ยมมาก! คุณเข้าใจความสัมพันธ์ผ่านภาพชัดเจนแล้ว';

  const preset: VisualPreset = mission.tags?.['[[VISUAL_PRESET]]'] || {
    presetId: 'default-preset',
    mode: 'slider',
    leftLabel: 'แบบมาตรฐาน',
    rightLabel: 'แบบปรับแต่ง',
    paramName: 'สัดส่วนหลัก',
    paramUnit: '%',
    min: 10,
    max: 90,
    defaultValue: 50,
    takeaways: [
      'โครงสร้างพื้นฐานส่งผลต่อภาพรวมทันทีที่ปรับสัดส่วน',
      'การจัดสรรที่สมดุลช่วยลดความเสี่ยงและความผิดพลาด',
      'เห็นผลลัพธ์แบบเรียลไทม์ไม่ต้องคำนวณในใจ',
    ],
  };

  const minVal = preset.min ?? 0;
  const maxVal = preset.max ?? 100;
  const normalizedRatio = Math.max(0, Math.min(1, (sliderValue - minVal) / (maxVal - minVal || 1)));

  const leftPercent = Math.round(normalizedRatio * 100);
  const rightPercent = 100 - leftPercent;
  const barHeight = Math.max(24, Math.round(normalizedRatio * 140));

  const currentStep = animationSteps[currentStepIdx] || animationSteps[0];

  return (
    <AppShell title={topicTitle} subtitle={topicSubtitle} backHref="/mission">
      <div className="space-y-4">
        {/* Mission Info Bar */}
        <div className="bg-white rounded-2xl p-4 border border-[#E7E1D4] shadow-xs">
          <div className="flex items-center justify-between text-xs text-[#71717A] mb-1.5">
            <span className="font-semibold text-[#18181B] flex items-center gap-1.5">
              <Activity className="w-4 h-4 text-[#06C755]" />
              Animation Explainer & Live Lab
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

          {/* ELI12 10-Second Analogy Card */}
          {analogyText && (
            <div className="mt-3 bg-amber-50/70 border border-[#F59E0B]/30 rounded-xl p-3 flex items-start gap-2.5">
              <Lightbulb className="w-4 h-4 text-[#D97706] shrink-0 mt-0.5" />
              <div className="min-w-0">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#92400E] block">
                  เปรียบเทียบให้เห็นภาพใน 10 วิ (ELI12)
                </span>
                <p className="text-xs text-[#78350F] font-medium leading-relaxed mt-0.5">
                  &ldquo;{analogyText}&rdquo;
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Collapsible Audio Story Player */}
        <AudioStoryPlayer
          title={topicTitle}
          analogy={analogyText}
          audioScript={audioScript}
          fallbackText={analogyText || topicSubtitle || topicTitle}
          defaultCollapsed={true}
          label="ฟังคำอธิบายประกอบแอนิเมชัน · Voice Buddy"
        />

        {/* FEATURE 1: Animated Step-by-Step Visual Explainer */}
        <div className="bg-white rounded-2xl p-4 border border-[#E7E1D4] shadow-xs space-y-3">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-[#18181B] flex items-center gap-1.5">
              <Eye className="w-4 h-4 text-[#06C755]" />
              แอนิเมชันจำลองลำดับขั้นตอน (Animated Flow)
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setIsPlayingAnim((prev) => !prev)}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-[#E7E1D4] bg-[#FAF8F5] text-[10px] font-bold text-[#18181B] hover:border-[#18181B] cursor-pointer"
              >
                {isPlayingAnim ? (
                  <>
                    <Pause className="w-3 h-3 text-[#F59E0B]" />
                    <span>หยุดชั่วคราว</span>
                  </>
                ) : (
                  <>
                    <Play className="w-3 h-3 text-[#06C755]" />
                    <span>เล่นอัตโนมัติ</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* SVG Animated Flow Canvas */}
          <div className="bg-[#FAF8F5] rounded-xl border border-[#E7E1D4] p-3.5 space-y-3 relative overflow-hidden">
            <div className="flex items-center justify-between">
              <span className="inline-block text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#18181B] text-white">
                {currentStep.badge}
              </span>
              <span className="text-[11px] font-bold text-[#06C755]">
                {currentStep.title}
              </span>
            </div>

            {/* Dynamic Diagram Node Flow */}
            <div className="flex items-center justify-between gap-2 py-3 px-1">
              {/* Left Node */}
              <div className="flex-1 bg-white border border-[#E7E1D4] rounded-xl p-2.5 text-center shadow-xs transition-all duration-300 transform">
                <span className="text-[10px] text-[#71717A] block font-medium">ต้นทาง</span>
                <span className="text-xs font-bold text-[#18181B] line-clamp-2 mt-0.5">
                  {currentStep.leftNode}
                </span>
              </div>

              {/* Animated Center Arrow & Pulse */}
              <div className="flex flex-col items-center justify-center shrink-0 w-20 px-1">
                <span className="text-[9px] font-bold text-[#05A847] text-center leading-tight mb-1 truncate max-w-[76px]">
                  {currentStep.actionLabel}
                </span>
                <div className="relative w-full flex items-center justify-center">
                  <div className="w-full h-1 bg-[#06C755]/20 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#06C755] rounded-full transition-all duration-500 animate-pulse"
                      style={{ width: `${currentStep.highlightRatio}%` }}
                    />
                  </div>
                  <div className="absolute right-0 w-2 h-2 rounded-full bg-[#06C755] animate-ping" />
                </div>
              </div>

              {/* Right Node */}
              <div className="flex-1 bg-white border border-[#06C755]/40 rounded-xl p-2.5 text-center shadow-xs transition-all duration-300">
                <span className="text-[10px] text-[#05A847] block font-medium">ปลายทาง</span>
                <span className="text-xs font-bold text-[#18181B] line-clamp-2 mt-0.5">
                  {currentStep.rightNode}
                </span>
              </div>
            </div>

            {/* Caption */}
            <p className="text-xs text-[#52525B] text-center leading-relaxed font-medium bg-white/80 p-2.5 rounded-lg border border-[#E7E1D4]">
              {currentStep.caption}
            </p>

            {/* Navigation Dots & Buttons */}
            <div className="flex items-center justify-between pt-1">
              <button
                type="button"
                onClick={() =>
                  setCurrentStepIdx((prev) =>
                    prev === 0 ? animationSteps.length - 1 : prev - 1
                  )
                }
                className="w-7 h-7 rounded-lg border border-[#E7E1D4] bg-white flex items-center justify-center text-[#18181B] hover:border-[#18181B] cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <div className="flex items-center gap-1.5">
                {animationSteps.map((_, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setCurrentStepIdx(idx)}
                    className={`h-2 rounded-full transition-all cursor-pointer ${
                      currentStepIdx === idx
                        ? 'w-6 bg-[#06C755]'
                        : 'w-2 bg-[#E7E1D4] hover:bg-[#71717A]'
                    }`}
                  />
                ))}
              </div>

              <button
                type="button"
                onClick={() =>
                  setCurrentStepIdx((prev) => (prev + 1) % animationSteps.length)
                }
                className="w-7 h-7 rounded-lg border border-[#E7E1D4] bg-white flex items-center justify-center text-[#18181B] hover:border-[#18181B] cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* FEATURE 2: Interactive Parameter Slider Lab */}
        <div className="bg-white rounded-2xl p-4 border border-[#E7E1D4] shadow-xs space-y-4">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-[#18181B] flex items-center gap-1.5">
              <Sliders className="w-4 h-4 text-[#F59E0B]" />
              ห้องทดลองปรับค่าจริง: {preset.paramName}
            </span>
            <span className="font-bold text-[#06C755] bg-[#06C755]/10 px-2.5 py-0.5 rounded-full">
              {sliderValue} {preset.paramUnit}
            </span>
          </div>

          {/* SVG Diagram Canvas */}
          <div className="relative bg-[#FAF8F5] rounded-xl border border-[#E7E1D4] p-3 flex flex-col items-center justify-center min-h-[175px]">
            <svg
              className="w-full h-40 max-w-[320px] transition-all duration-200"
              viewBox="0 0 300 160"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              <defs>
                <pattern id="grid" width="20" height="20" patternUnits="userSpaceOnUse">
                  <circle cx="2" cy="2" r="1" fill="#E7E1D4" />
                </pattern>
                <linearGradient id="primaryGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#06C755" />
                  <stop offset="100%" stopColor="#05A847" />
                </linearGradient>
                <linearGradient id="amberGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#F59E0B" />
                  <stop offset="100%" stopColor="#D97706" />
                </linearGradient>
              </defs>
              <rect width="300" height="160" fill="url(#grid)" rx="8" />

              {/* Dynamic Bar 1 */}
              <rect
                x="45"
                y={140 - barHeight}
                width="80"
                height={barHeight}
                rx="6"
                fill="url(#primaryGrad)"
                className="transition-all duration-150"
              />
              <text
                x="85"
                y={Math.max(25, 130 - barHeight)}
                textAnchor="middle"
                fill="#18181B"
                fontSize="11"
                fontWeight="bold"
              >
                {leftPercent}%
              </text>
              <text x="85" y="153" textAnchor="middle" fill="#71717A" fontSize="10">
                {comparisonSide === 'left' ? 'ฝั่งหลัก' : 'ปรับเปลี่ยน'}
              </text>

              {/* Dynamic Bar 2 */}
              <rect
                x="175"
                y={140 - Math.max(24, Math.round((1 - normalizedRatio) * 140))}
                width="80"
                height={Math.max(24, Math.round((1 - normalizedRatio) * 140))}
                rx="6"
                fill="url(#amberGrad)"
                className="transition-all duration-150"
              />
              <text
                x="215"
                y={Math.max(25, 130 - Math.max(24, Math.round((1 - normalizedRatio) * 140)))}
                textAnchor="middle"
                fill="#18181B"
                fontSize="11"
                fontWeight="bold"
              >
                {rightPercent}%
              </text>
              <text x="215" y="153" textAnchor="middle" fill="#71717A" fontSize="10">
                สัดส่วนที่เหลือ
              </text>

              {/* Connecting Balance Beam */}
              <line
                x1="85"
                y1={140 - barHeight}
                x2="215"
                y2={140 - Math.max(24, Math.round((1 - normalizedRatio) * 140))}
                stroke="#18181B"
                strokeWidth="2"
                strokeDasharray="4 4"
                opacity="0.4"
              />
            </svg>

            <div className="w-full flex items-center justify-between text-[11px] text-[#71717A] mt-2 px-1">
              <span>{preset.leftLabel}: {leftPercent}%</span>
              <span>{preset.rightLabel}: {rightPercent}%</span>
            </div>
          </div>

          {/* Range Slider Control */}
          <div className="space-y-1.5 pt-1">
            <input
              type="range"
              min={minVal}
              max={maxVal}
              value={sliderValue}
              onChange={(e) => setSliderValue(Number(e.target.value))}
              className="w-full h-2 bg-[#E7E1D4] rounded-lg appearance-none cursor-pointer accent-[#06C755]"
            />
            <div className="flex justify-between text-[11px] text-[#71717A] font-medium">
              <span>ต่ำสุด ({minVal}{preset.paramUnit})</span>
              <span>ลากเพื่อดูการเปลี่ยนรูปทรงและสัดส่วน</span>
              <span>สูงสุด ({maxVal}{preset.paramUnit})</span>
            </div>
          </div>

          {/* Comparison Toggle */}
          <div className="grid grid-cols-2 gap-2 p-1 bg-[#FAF8F5] rounded-xl border border-[#E7E1D4] mt-2">
            <button
              type="button"
              onClick={() => setComparisonSide('left')}
              className={`py-2 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                comparisonSide === 'left'
                  ? 'bg-white text-[#18181B] shadow-xs border border-[#E7E1D4]'
                  : 'text-[#71717A] hover:text-[#18181B]'
              }`}
            >
              {preset.leftLabel || 'มุมมองมาตรฐาน'}
            </button>
            <button
              type="button"
              onClick={() => setComparisonSide('right')}
              className={`py-2 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                comparisonSide === 'right'
                  ? 'bg-white text-[#18181B] shadow-xs border border-[#E7E1D4]'
                  : 'text-[#71717A] hover:text-[#18181B]'
              }`}
            >
              {preset.rightLabel || 'มุมมองปรับแต่ง'}
            </button>
          </div>
        </div>

        {/* 3 Visual Takeaways List */}
        <div className="bg-white rounded-2xl p-4 border border-[#E7E1D4] shadow-xs space-y-3">
          <div className="text-xs font-bold text-[#18181B] flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 text-[#06C755]" />
            3 ประเด็นสำคัญจากภาพ (Takeaways)
          </div>

          <div className="space-y-2">
            {preset.takeaways?.map((point: string, idx: number) => (
              <div
                key={idx}
                className="flex items-start gap-2.5 p-2.5 rounded-xl bg-[#FAF8F5] border border-[#E7E1D4]/70 text-xs text-[#27272A]"
              >
                <span className="w-5 h-5 rounded-full bg-[#06C755]/15 text-[#05A847] font-bold text-[11px] flex items-center justify-center shrink-0">
                  {idx + 1}
                </span>
                <span className="leading-relaxed">{point}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Quiz Prompt & Reflection */}
        <div className="bg-amber-50/80 rounded-2xl p-4 border border-[#F59E0B]/30 shadow-xs space-y-3">
          <div className="flex items-start gap-2.5">
            <HelpCircle className="w-5 h-5 text-[#D97706] shrink-0 mt-0.5" />
            <div>
              <div className="text-xs font-bold text-[#92400E]">คำถามชวนคิดก่อนสรุป (Micro-Check)</div>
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
            <span>เข้าใจแล้ว ไปสรุป 1 บรรทัดรับ Skill Proof</span>
            <ArrowRight className="w-4 h-4 text-[#06C755]" />
          </Link>
        </div>
      </div>
    </AppShell>
  );
}