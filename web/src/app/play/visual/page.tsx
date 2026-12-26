'use client';

import React, { useEffect, useState } from 'react';
import { AppShell } from '@/components/AppShell';
import { SparkLoadingScreen } from '@/components/SparkLoadingScreen';
import { ListenInstead } from '@/components/AudioStoryPlayer';
import { MissionSourcesCard } from '@/components/MissionSourcesCard';
import {
  Disclosure,
  LessonExtras,
  LessonFlow,
  LessonIntro,
  LessonLoadFailed,
  NumberedPoints,
} from '@/components/LessonStages';
import { LevelChallengeGate } from '@/components/LevelChallengeGate';
import { getLessonDiagram, LessonDiagram } from '@/components/LessonDiagram';
import { loadActiveMission, saveActiveMission, initLiff, getStoredUserHash } from '@/lib/liff-client';
import {
  buildProofUrl,
  generateMission,
  resolvePlayMission,
  saveActiveRoadmapContext,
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
            ? 'กำลังเปิดข้อมูลของคุณ'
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

  const diagram = getLessonDiagram(mission);
  const roadmapStep = roadmapCtx?.step ?? mission.roadmapStep;
  const roadmapTopicTitle = roadmapCtx?.topicTitle || mission.roadmapTopicTitle;
  const roadmapStepTitle = roadmapCtx?.stepTitle || mission.roadmapStepTitle;
  const proofHref = buildProofUrl(mission, roadmapCtx);

  return (
    <AppShell title={roadmapStepTitle || topicTitle} backHref="/mission" focus>
      <LessonFlow
        key={mission.missionId}
        learnTitle={diagram.title}
        learnIntro={<LessonIntro step={roadmapStep} topicTitle={roadmapTopicTitle} subtitle={topicSubtitle} />}
        learn={
          <>
            <LessonDiagram diagram={diagram} />

            {preset.takeaways && preset.takeaways.length > 0 && (
              <section aria-labelledby="visual-points" className="space-y-3">
                <h3 id="visual-points" className="text-base font-bold leading-normal text-ink">
                  ข้อที่ควรจำ
                </h3>
                <NumberedPoints points={preset.takeaways.map((text) => ({ text }))} />
              </section>
            )}

            <LessonExtras>
              <ListenInstead
                title={topicTitle}
                analogy={analogyText}
                audioScript={audioScript}
                fallbackText={analogyText || topicSubtitle || topicTitle}
              />
              <Disclosure title={`ลองปรับ${preset.paramName}`}>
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
              <MissionSourcesCard mission={mission} />
            </LessonExtras>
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
