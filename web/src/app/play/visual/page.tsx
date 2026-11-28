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
import { SparkLoadingScreen } from '@/components/SparkLoadingScreen';
import { AudioStoryPlayer } from '@/components/AudioStoryPlayer';
import { MissionSourcesCard } from '@/components/MissionSourcesCard';
import { StarCharacter } from '@/components/StarCharacter';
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
  const [loadingSample, setLoadingSample] = useState(true);
  const [loadStep, setLoadStep] = useState<1 | 2>(1);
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
      leftNode: 'จุดเริ่มต้น',
      actionLabel: 'ส่งสัญญาณประมวลผล',
      rightNode: 'ระบบประเมินผล',
      highlightRatio: 25,
      badge: 'ขั้นที่ 1: เริ่มต้น',
    },
    {
      step: 2,
      title: 'ปรับสมดุลสัดส่วน',
      caption: 'ระบบจัดสรรทรัพยากรตามค่าที่ผู้ใช้กำหนด',
      leftNode: 'ระบบประเมินผล',
      actionLabel: 'กระจายสัดส่วนตามสูตร',
      rightNode: 'โครงสร้างหลัก',
      highlightRatio: 50,
      badge: 'ขั้นที่ 2: ปรับสมดุล',
    },
    {
      step: 3,
      title: 'ตรวจสอบจุดสมดุล',
      caption: 'สังเกตค่าเบี่ยงเบนและผลกระทบต่อภาพรวม',
      leftNode: 'โครงสร้างหลัก',
      actionLabel: 'ตรวจวัดประสิทธิภาพ',
      rightNode: 'จุดวิกฤต/โอกาส',
      highlightRatio: 75,
      badge: 'ขั้นที่ 3: ตรวจสอบ',
    },
    {
      step: 4,
      title: 'ผลลัพธ์ที่ปรับแต่งแล้ว',
      caption: 'ระบบพร้อมทำงานได้อย่างมีเสถียรภาพและยั่งยืน',
      leftNode: 'แผนการที่เลือก',
      actionLabel: 'บันทึกเป็นแนวปฏิบัติ',
      rightNode: 'เป้าหมายสำเร็จ',
      highlightRatio: 100,
      badge: 'ขั้นที่ 4: ผลลัพธ์',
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
            : 'กำลังเตรียมแผนภาพและแอนิเมชัน'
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
      <AppShell title="ดูภาพประกอบและลองปรับค่า" backHref="/mission">
        <div className="space-y-6 pt-6">
          <div className="bg-white rounded-2xl p-6 border border-line text-center shadow-xs">
            <div className="w-12 h-12 rounded-2xl bg-brand/15 text-brand flex items-center justify-center mx-auto mb-3">
              <Eye className="w-6 h-6" />
            </div>
            <h2 className="text-base font-bold text-ink mb-1">
              กำลังเตรียมภาพประกอบ...
            </h2>
            <p className="text-xs text-muted leading-relaxed mb-5">
              คุณสามารถโหลดตัวอย่างภาพประกอบแบบลองปรับค่าได้ หรือกลับไปเลือกหัวข้อที่ต้องการ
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
                <span>โหลดตัวอย่าง (การแบ่งเงิน 50/30/20)</span>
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

  const topicTitle = mission.tags?.['[[TOPIC_TITLE]]'] || 'ดูภาพประกอบและลองปรับค่า';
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
        <div className="bg-white rounded-2xl p-4 border border-line shadow-xs">
          <div className="flex items-center justify-between text-xs text-muted mb-1.5">
            <span className="font-semibold text-ink flex items-center gap-1.5">
              <Activity className="w-4 h-4 text-brand" />
              ดูภาพประกอบและลองปรับค่า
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

          {/* ELI12 10-Second Analogy Card */}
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

        {/* Collapsible Audio Story Player */}
        <AudioStoryPlayer
          title={topicTitle}
          analogy={analogyText}
          audioScript={audioScript}
          fallbackText={analogyText || topicSubtitle || topicTitle}
          defaultCollapsed={true}
          label="ฟังเสียงเพื่อนคู่เรียนอธิบายภาพ"
        />

        {/* FEATURE 1: Animated Step-by-Step Visual Explainer */}
        <div className="bg-white rounded-2xl p-4 border border-line shadow-xs space-y-3">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-ink flex items-center gap-1.5">
              <Eye className="w-4 h-4 text-brand" />
              ภาพจำลองลำดับขั้นตอน
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setIsPlayingAnim((prev) => !prev)}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-line bg-surface text-[10px] font-bold text-ink hover:border-ink cursor-pointer"
              >
                {isPlayingAnim ? (
                  <>
                    <Pause className="w-3 h-3 text-brand" />
                    <span>หยุดชั่วคราว</span>
                  </>
                ) : (
                  <>
                    <Play className="w-3 h-3 text-brand" />
                    <span>เล่นอัตโนมัติ</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* SVG Animated Flow Canvas */}
          <div className="bg-surface rounded-xl border border-line p-3.5 space-y-3 relative overflow-hidden">
            <div className="flex items-center justify-between">
              <span className="inline-block text-[10px] font-bold px-2 py-0.5 rounded-full bg-brand text-white">
                {currentStep.badge}
              </span>
              <span className="text-[11px] font-bold text-brand">
                {currentStep.title}
              </span>
            </div>

            {/* Dynamic Diagram Node Flow */}
            <div className="flex items-center justify-between gap-2 py-3 px-1">
              {/* Left Node */}
              <div className="flex-1 bg-white border border-line rounded-xl p-2.5 text-center shadow-xs transition-all duration-300 transform">
                <span className="text-[10px] text-muted block font-medium">ต้นทาง</span>
                <span className="text-xs font-bold text-ink line-clamp-2 mt-0.5">
                  {currentStep.leftNode}
                </span>
              </div>

              {/* Animated Center Arrow & Pulse */}
              <div className="flex flex-col items-center justify-center shrink-0 w-20 px-1">
                <span className="text-[9px] font-bold text-brand-strong text-center leading-tight mb-1 truncate max-w-[76px]">
                  {currentStep.actionLabel}
                </span>
                <div className="relative w-full flex items-center justify-center">
                  <div className="w-full h-1 bg-brand/20 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-brand rounded-full transition-all duration-500 animate-pulse"
                      style={{ width: `${currentStep.highlightRatio}%` }}
                    />
                  </div>
                  <div className="absolute right-0 w-2 h-2 rounded-full bg-brand animate-ping" />
                </div>
              </div>

              {/* Right Node */}
              <div className="flex-1 bg-white border border-brand/40 rounded-xl p-2.5 text-center shadow-xs transition-all duration-300">
                <span className="text-[10px] text-brand-strong block font-medium">ปลายทาง</span>
                <span className="text-xs font-bold text-ink line-clamp-2 mt-0.5">
                  {currentStep.rightNode}
                </span>
              </div>
            </div>

            {/* Caption */}
            <p className="text-xs text-muted-strong text-center leading-relaxed font-medium bg-white/80 p-2.5 rounded-lg border border-line">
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
                className="w-7 h-7 rounded-lg border border-line bg-white flex items-center justify-center text-ink hover:border-ink cursor-pointer"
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
                        ? 'w-6 bg-brand'
                        : 'w-2 bg-line hover:bg-muted'
                    }`}
                  />
                ))}
              </div>

              <button
                type="button"
                onClick={() =>
                  setCurrentStepIdx((prev) => (prev + 1) % animationSteps.length)
                }
                className="w-7 h-7 rounded-lg border border-line bg-white flex items-center justify-center text-ink hover:border-ink cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* FEATURE 2: Interactive Parameter Slider Lab */}
        <div className="bg-white rounded-2xl p-4 border border-line shadow-xs space-y-4">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-ink flex items-center gap-1.5">
              <Sliders className="w-4 h-4 text-brand" />
              ลองปรับค่าดูผลลัพธ์: {preset.paramName}
            </span>
            <span className="font-bold text-brand bg-brand/10 px-2.5 py-0.5 rounded-full">
              {sliderValue} {preset.paramUnit}
            </span>
          </div>

          {/* SVG Diagram Canvas */}
          <div className="relative bg-surface rounded-xl border border-line p-3 flex flex-col items-center justify-center min-h-[175px]">
            <svg
              className="w-full h-40 max-w-[320px] transition-all duration-200"
              viewBox="0 0 300 160"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              <defs>
                <pattern id="grid" width="20" height="20" patternUnits="userSpaceOnUse">
                  <circle cx="2" cy="2" r="1" style={{ fill: 'var(--color-line)' }} />
                </pattern>
                <linearGradient id="primaryGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" style={{ stopColor: 'var(--color-brand)' }} />
                  <stop offset="100%" style={{ stopColor: 'var(--color-brand-strong)' }} />
                </linearGradient>
                <linearGradient id="amberGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" style={{ stopColor: 'var(--color-accent)' }} />
                  <stop offset="100%" style={{ stopColor: 'var(--color-accent-line)' }} />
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
                style={{ fill: 'var(--color-ink)' }}
                fontSize="11"
                fontWeight="bold"
              >
                {leftPercent}%
              </text>
              <text x="85" y="153" textAnchor="middle" style={{ fill: 'var(--color-muted)' }} fontSize="10">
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
                style={{ stroke: 'var(--color-ink)', strokeWidth: 1.5 }}
                className="transition-all duration-150"
              />
              <text
                x="215"
                y={Math.max(25, 130 - Math.max(24, Math.round((1 - normalizedRatio) * 140)))}
                textAnchor="middle"
                style={{ fill: 'var(--color-ink)' }}
                fontSize="11"
                fontWeight="bold"
              >
                {rightPercent}%
              </text>
              <text x="215" y="153" textAnchor="middle" style={{ fill: 'var(--color-muted)' }} fontSize="10">
                สัดส่วนที่เหลือ
              </text>

              {/* Connecting Balance Beam */}
              <line
                x1="85"
                y1={140 - barHeight}
                x2="215"
                y2={140 - Math.max(24, Math.round((1 - normalizedRatio) * 140))}
                style={{ stroke: 'var(--color-ink)' }}
                strokeWidth="2"
                strokeDasharray="4 4"
                opacity="0.4"
              />
            </svg>

            <div className="w-full flex items-center justify-between text-[11px] text-muted mt-2 px-1">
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
              className="w-full h-2 bg-line rounded-lg appearance-none cursor-pointer accent-brand"
            />
            <div className="flex justify-between text-[11px] text-muted font-medium">
              <span>ต่ำสุด ({minVal}{preset.paramUnit})</span>
              <span>ลากเพื่อดูการเปลี่ยนรูปทรงและสัดส่วน</span>
              <span>สูงสุด ({maxVal}{preset.paramUnit})</span>
            </div>
          </div>

          {/* Comparison Toggle */}
          <div className="grid grid-cols-2 gap-2 p-1 bg-surface rounded-xl border border-line mt-2">
            <button
              type="button"
              onClick={() => setComparisonSide('left')}
              className={`py-2 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                comparisonSide === 'left'
                  ? 'bg-white text-ink shadow-xs border border-line'
                  : 'text-muted hover:text-ink'
              }`}
            >
              {preset.leftLabel || 'มุมมองมาตรฐาน'}
            </button>
            <button
              type="button"
              onClick={() => setComparisonSide('right')}
              className={`py-2 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                comparisonSide === 'right'
                  ? 'bg-white text-ink shadow-xs border border-line'
                  : 'text-muted hover:text-ink'
              }`}
            >
              {preset.rightLabel || 'มุมมองปรับแต่ง'}
            </button>
          </div>
        </div>

        {/* 3 Visual Takeaways List */}
        <div className="bg-white rounded-2xl p-4 border border-line shadow-xs space-y-3">
          <div className="text-xs font-bold text-ink flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 text-brand" />
            3 ประเด็นสำคัญจากภาพ
          </div>

          <div className="space-y-2">
            {preset.takeaways?.map((point: string, idx: number) => (
              <div
                key={idx}
                className="flex items-start gap-2.5 p-2.5 rounded-xl bg-surface border border-line/70 text-xs text-ink-hover"
              >
                <span className="w-5 h-5 rounded-full bg-brand/15 text-brand-strong font-bold text-[11px] flex items-center justify-center shrink-0">
                  {idx + 1}
                </span>
                <span className="leading-relaxed">{point}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Quiz Prompt & Reflection */}
        <div className="bg-accent-tint/80 rounded-2xl p-4 border border-accent-line shadow-xs space-y-3">
          <div className="flex items-start gap-2.5">
            <HelpCircle className="w-5 h-5 text-accent-icon shrink-0 mt-0.5" />
            <div>
              <div className="text-xs font-bold text-accent-ink">คำถามชวนคิดก่อนสรุป</div>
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
            <span>เข้าใจแล้ว ไปเขียนสรุป 1 บรรทัดรับการ์ดสรุปการเรียน</span>
            <ArrowRight className="w-4 h-4 text-accent" />
          </Link>
        </div>
      </div>
    </AppShell>
  );
}