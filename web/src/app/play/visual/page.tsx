'use client';

import React, { useEffect, useState } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight, Pause, Play, Sliders, Workflow } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { SparkLoadingScreen } from '@/components/SparkLoadingScreen';
import { AudioStoryPlayer } from '@/components/AudioStoryPlayer';
import { EpisodeExperienceHeader } from '@/components/EpisodeExperienceHeader';
import { MissionSourcesCard } from '@/components/MissionSourcesCard';
import {
  Disclosure,
  LESSON_CARD,
  LessonFlow,
  LessonLoadFailed,
  NumberedPoints,
  RoadmapStepLine,
  TEXT_BUTTON,
  ThinkPrompt,
} from '@/components/LessonStages';
import { LevelChallengeGate } from '@/components/LevelChallengeGate';
import { VisualDiagramCard } from '@/components/VisualDiagramCard';
import { loadActiveMission, saveActiveMission, initLiff, getStoredUserHash } from '@/lib/liff-client';
import {
  buildProofUrl,
  generateMission,
  resolvePlayMission,
  saveActiveRoadmapContext,
  type AnimationStep,
  type MissionTagPayload,
  type RoadmapStepContext,
  type VisualPreset,
} from '@/lib/api';
import '@/app/lesson.css';

export default function VisualPlayPage() {
  const [mission, setMission] = useState<MissionTagPayload | null>(null);
  const [roadmapCtx, setRoadmapCtx] = useState<RoadmapStepContext | null>(null);
  const [loadingSample, setLoadingSample] = useState(true);
  const [loadStep, setLoadStep] = useState<1 | 2>(1);
  const [sliderValue, setSliderValue] = useState<number>(50);

  // Step-by-step picture: plays through once, only when asked
  const [currentStepIdx, setCurrentStepIdx] = useState<number>(0);
  const [isPlayingAnim, setIsPlayingAnim] = useState<boolean>(false);

  useEffect(() => {
    let cancelled = false;
    const initPageMission = async () => {
      setLoadingSample(true);
      setLoadStep(1);
      try {
        const { mission: resolvedMission, roadmapContext } = await resolvePlayMission({
          search: typeof window !== 'undefined' ? window.location.search : '',
          defaultTopicId: 'personal-finance-503020',
          preferredTemplate: 'visual',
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
          const preset = resolvedMission.tags?.['[[VISUAL_PRESET]]'];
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

  const lastStepIdx = animationSteps.length - 1;

  useEffect(() => {
    if (!isPlayingAnim) return;
    if (currentStepIdx >= lastStepIdx) {
      setIsPlayingAnim(false);
      return;
    }
    const timer = window.setTimeout(() => setCurrentStepIdx(currentStepIdx + 1), 3500);
    return () => window.clearTimeout(timer);
  }, [isPlayingAnim, currentStepIdx, lastStepIdx]);

  const toggleAnimation = () => {
    if (!isPlayingAnim && currentStepIdx >= lastStepIdx) setCurrentStepIdx(0);
    setIsPlayingAnim(!isPlayingAnim);
  };

  const showStep = (idx: number) => {
    setIsPlayingAnim(false);
    setCurrentStepIdx(Math.max(0, Math.min(lastStepIdx, idx)));
  };

  const handleLoadSample = async () => {
    setLoadingSample(true);
    try {
      const res = await generateMission({
        userHash: getStoredUserHash() || 'u_demo_guest',
        topicId: 'personal-finance-503020',
        preferredTemplate: 'visual',
      });
      saveActiveRoadmapContext(null);
      saveActiveMission(res);
      setRoadmapCtx(null);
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
        progress={loadStep === 1 ? 38 : 82}
        statusLine1={
          loadStep === 1
            ? 'กำลังเชื่อมต่อกับ LINE'
            : 'กำลังเตรียมแผนภาพ'
        }
        statusLine2="รอสักครู่นะ"
      />
    );
  }

  if (!mission) {
    return (
      <AppShell title="เรียนจากภาพ" backHref="/mission">
        <LessonLoadFailed loading={loadingSample} onLoadSample={handleLoadSample} sampleTopic="การแบ่งเงิน 50/30/20" />
      </AppShell>
    );
  }

  const topicTitle = mission.tags?.['[[TOPIC_TITLE]]'] || 'ดูภาพประกอบและลองปรับค่า';
  const topicSubtitle = mission.tags?.['[[TOPIC_SUBTITLE]]'] || '';
  const analogyText = mission.tags?.['[[ELI12_ANALOGY]]'] || '';
  const audioScript = mission.tags?.['[[AUDIO_SCRIPT]]'];
  const quizPrompt = mission.tags?.['[[QUIZ_PROMPT]]'] || 'คุณสังเกตเห็นการเปลี่ยนแปลงอย่างไรเมื่อปรับค่า?';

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
  const suggestedValue = preset.defaultValue ?? Math.round((minVal + maxVal) / 2);
  const toRatio = (value: number) =>
    Math.max(0, Math.min(1, (value - minVal) / (maxVal - minVal || 1)));

  const currentStep = animationSteps[currentStepIdx] || animationSteps[0];
  const roadmapStep = roadmapCtx?.step ?? mission.roadmapStep;
  const roadmapTopicTitle = roadmapCtx?.topicTitle || mission.roadmapTopicTitle;
  const roadmapStepTitle = roadmapCtx?.stepTitle || mission.roadmapStepTitle;
  const proofHref = buildProofUrl(mission, roadmapCtx);

  return (
    <AppShell title={roadmapStepTitle || topicTitle} backHref="/mission">
      <LessonFlow
        key={mission.missionId}
        learnTitle="ดูภาพรวม"
        learn={
          <>
            <RoadmapStepLine step={roadmapStep} topicTitle={roadmapTopicTitle} />
            <EpisodeExperienceHeader mission={mission} modeLabel="ดูภาพและลองปรับ" />

            <VisualDiagramCard mission={mission} animationSteps={animationSteps} />

            {preset.takeaways && preset.takeaways.length > 0 && (
              <section aria-labelledby="visual-points" className={LESSON_CARD}>
                <h3 id="visual-points" className="mb-3 text-base font-semibold leading-normal text-ink">
                  ข้อที่ควรจำ
                </h3>
                <NumberedPoints points={preset.takeaways.map((text) => ({ text }))} />
              </section>
            )}

            <Disclosure
              title={`ลองปรับ${preset.paramName}`}
              icon={<Sliders className="h-5 w-5 shrink-0 text-brand" aria-hidden="true" />}
            >
              <div className="space-y-4">
                {[
                  { label: 'ที่คุณเลือก', value: sliderValue, fill: 'bg-brand' },
                  { label: 'ค่าแนะนำ', value: suggestedValue, fill: 'bg-brand-soft-line' },
                ].map((row) => (
                  <div key={row.label}>
                    <p className="flex items-baseline justify-between gap-3 text-[13px] text-muted-strong">
                      <span>{row.label}</span>
                      <span className="font-semibold text-ink">
                        {row.value} {preset.paramUnit}
                      </span>
                    </p>
                    <div aria-hidden="true" className="mt-1 h-3 overflow-hidden rounded-full bg-brand-tint">
                      <div
                        className={`lesson-bar h-full origin-left ${row.fill}`}
                        style={{ transform: `scaleX(${toRatio(row.value)})` }}
                      />
                    </div>
                  </div>
                ))}

                <input
                  type="range"
                  aria-label={preset.paramName}
                  aria-valuetext={`${sliderValue} ${preset.paramUnit}`}
                  min={minVal}
                  max={maxVal}
                  value={sliderValue}
                  onChange={(e) => setSliderValue(Number(e.target.value))}
                  className="h-11 w-full cursor-pointer accent-brand"
                />
                <p className="flex justify-between text-xs text-muted-strong">
                  <span>{minVal}</span>
                  <span>{maxVal}</span>
                </p>

                <div className="grid gap-2">
                  {[
                    { label: preset.leftLabel, value: minVal },
                    { label: preset.rightLabel, value: suggestedValue },
                  ].map((option) => (
                    <button
                      key={option.label}
                      type="button"
                      aria-pressed={sliderValue === option.value}
                      onClick={() => setSliderValue(option.value)}
                      className={`pressable min-h-[44px] rounded-2xl border-[1.5px] px-4 py-2 text-left text-[13px] font-semibold leading-normal cursor-pointer ${
                        sliderValue === option.value
                          ? 'border-brand bg-brand text-white'
                          : 'border-line bg-white text-ink hover:border-brand-soft-line'
                      }`}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              </div>
            </Disclosure>

            <Disclosure
              title="ดูทีละขั้น"
              icon={<Workflow className="h-5 w-5 shrink-0 text-brand" aria-hidden="true" />}
            >
              <div key={currentStepIdx} className="lesson-fade" aria-live={isPlayingAnim ? 'off' : 'polite'}>
                <p className="text-[13px] font-semibold text-brand-strong">{currentStep.badge}</p>
                <h3 className="text-base font-semibold leading-normal text-ink">{currentStep.title}</h3>
                <div className="mt-3 flex items-center gap-2 text-center text-[13px] font-semibold leading-normal text-ink">
                  <span className="flex-1 rounded-2xl bg-brand-tint px-2 py-3">{currentStep.leftNode}</span>
                  <ArrowRight className="h-5 w-5 shrink-0 text-brand" aria-hidden="true" />
                  <span className="flex-1 rounded-2xl bg-brand-tint px-2 py-3">{currentStep.rightNode}</span>
                </div>
                <p className="mt-2 text-center text-[13px] text-muted-strong">{currentStep.actionLabel}</p>
                <p className="mt-2 text-[15px] leading-[1.65] text-ink">{currentStep.caption}</p>
              </div>

              <div className="mt-3 flex items-center justify-between">
                <button
                  type="button"
                  disabled={currentStepIdx === 0}
                  onClick={() => showStep(currentStepIdx - 1)}
                  aria-label="ขั้นก่อนหน้า"
                  className="pressable flex h-11 w-11 items-center justify-center rounded-[14px] text-brand cursor-pointer disabled:text-subtle disabled:cursor-not-allowed"
                >
                  <ChevronLeft className="h-5 w-5" aria-hidden="true" />
                </button>
                <button type="button" onClick={toggleAnimation} className={TEXT_BUTTON}>
                  {isPlayingAnim ? (
                    <Pause className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Play className="h-4 w-4" aria-hidden="true" />
                  )}
                  <span>
                    {isPlayingAnim ? 'หยุด' : 'เล่นต่อเนื่อง'} ({currentStepIdx + 1}/{animationSteps.length})
                  </span>
                </button>
                <button
                  type="button"
                  disabled={currentStepIdx === lastStepIdx}
                  onClick={() => showStep(currentStepIdx + 1)}
                  aria-label="ขั้นถัดไป"
                  className="pressable flex h-11 w-11 items-center justify-center rounded-[14px] text-brand cursor-pointer disabled:text-subtle disabled:cursor-not-allowed"
                >
                  <ChevronRight className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>
            </Disclosure>

            <AudioStoryPlayer
              title={topicTitle}
              analogy={analogyText}
              audioScript={audioScript}
              fallbackText={analogyText || topicSubtitle || topicTitle}
              defaultCollapsed
              label="ฟังคำอธิบายภาพ"
            />
            <ThinkPrompt text={quizPrompt} />
            <MissionSourcesCard mission={mission} />
          </>
        }
        renderPlay={(active) => (
          <LevelChallengeGate
            mission={mission}
            defaultGame="hangman"
            proofHref={proofHref}
            roadmapStep={roadmapStep}
            roadmapTopicTitle={roadmapTopicTitle}
            active={active}
          />
        )}
      />
    </AppShell>
  );
}
