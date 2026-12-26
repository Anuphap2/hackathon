'use client';

import React, { useEffect, useState } from 'react';
import { AppShell } from '@/components/AppShell';
import { SparkLoadingScreen } from '@/components/SparkLoadingScreen';
import { AudioStoryPlayer, AudioTranscript } from '@/components/AudioStoryPlayer';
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
import '@/app/lesson.css';

export default function AudioPlayPage() {
  const [mission, setMission] = useState<MissionTagPayload | null>(null);
  const [roadmapCtx, setRoadmapCtx] = useState<RoadmapStepContext | null>(null);
  const [loadingSample, setLoadingSample] = useState(true);
  const [loadStep, setLoadStep] = useState<1 | 2>(1);

  useEffect(() => {
    let cancelled = false;
    const initPageMission = async () => {
      setLoadingSample(true);
      setLoadStep(1);
      try {
        const { mission: resolvedMission, roadmapContext } = await resolvePlayMission({
          search: typeof window !== 'undefined' ? window.location.search : '',
          defaultTopicId: 'sleep-quality-101',
          preferredTemplate: 'audio',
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
        userHash: getStoredUserHash() || 'u_demo_guest',
        topicId: 'sleep-quality-101',
        preferredTemplate: 'audio',
      });
      saveActiveRoadmapContext(null);
      saveActiveMission(res);
      setRoadmapCtx(null);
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
        progress={loadStep === 1 ? 38 : 82}
        statusLine1={
          loadStep === 1
            ? 'กำลังเปิดข้อมูลของคุณ'
            : 'กำลังเตรียมบทเสียง'
        }
        statusLine2="รอสักครู่นะ"
      />
    );
  }

  if (!mission) {
    return (
      <AppShell title="ฟังแทนอ่าน" backHref="/mission">
        <LessonLoadFailed loading={loadingSample} onLoadSample={handleLoadSample} sampleTopic="การนอนให้หลับดี" />
      </AppShell>
    );
  }

  const topicTitle = mission.tags?.['[[TOPIC_TITLE]]'] || 'ภารกิจฟังแทนอ่าน';
  const topicSubtitle = mission.tags?.['[[TOPIC_SUBTITLE]]'] || '';
  const analogyText = mission.tags?.['[[ELI12_ANALOGY]]'] || '';
  const audioScript = mission.tags?.['[[AUDIO_SCRIPT]]'];
  const sheet: ReadSheet | undefined = mission.tags?.['[[CHEAT_SHEET]]'];
  const fallbackText =
    analogyText ||
    (sheet ? `${sheet.line1} ${sheet.line2} ${sheet.line3}` : topicSubtitle) ||
    topicTitle;
  const roadmapStep = roadmapCtx?.step ?? mission.roadmapStep;
  const roadmapTopicTitle = roadmapCtx?.topicTitle || mission.roadmapTopicTitle;
  const roadmapStepTitle = roadmapCtx?.stepTitle || mission.roadmapStepTitle;
  const proofHref = buildProofUrl(mission, roadmapCtx);

  return (
    <AppShell title={roadmapStepTitle || topicTitle} backHref="/mission" focus>
      <LessonFlow
        key={mission.missionId}
        learnTitle="ฟังเรื่องนี้ก่อน"
        learnIntro={<LessonIntro step={roadmapStep} topicTitle={roadmapTopicTitle} subtitle={topicSubtitle} />}
        learn={
          <>
            <AudioStoryPlayer
              title={topicTitle}
              analogy={analogyText}
              audioScript={audioScript}
              fallbackText={fallbackText}
              label="ฟังเพื่อนคู่เรียนเล่า"
              withStar
            />

            {sheet && (
              <section aria-labelledby="audio-points" className="space-y-3">
                <h3 id="audio-points" className="text-base font-bold leading-normal text-ink">
                  จำ 3 ข้อนี้
                </h3>
                <NumberedPoints
                  points={[{ text: sheet.line1 }, { text: sheet.line2 }, { text: sheet.line3 }]}
                />
              </section>
            )}
            <LessonExtras>
              <Disclosure title="อ่านบทแทนการฟัง">
                <AudioTranscript analogy={analogyText} audioScript={audioScript} fallbackText={fallbackText} />
              </Disclosure>
              <MissionSourcesCard mission={mission} />
            </LessonExtras>
          </>
        }
        renderPlay={(active) => (
          <LevelChallengeGate
            mission={mission}
            defaultGame="timed-quiz"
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
