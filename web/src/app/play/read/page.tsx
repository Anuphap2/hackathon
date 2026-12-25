'use client';

import React, { useEffect, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { SparkLoadingScreen } from '@/components/SparkLoadingScreen';
import { AudioStoryPlayer } from '@/components/AudioStoryPlayer';
import { EpisodeExperienceHeader } from '@/components/EpisodeExperienceHeader';
import { MissionSourcesCard } from '@/components/MissionSourcesCard';
import {
  LESSON_CARD,
  LessonFlow,
  LessonLoadFailed,
  NumberedPoints, withoutLeadingNumber,
  RoadmapStepLine,
  TEXT_BUTTON,
  ThinkPrompt,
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

export default function ReadPlayPage() {
  const [mission, setMission] = useState<MissionTagPayload | null>(null);
  const [roadmapCtx, setRoadmapCtx] = useState<RoadmapStepContext | null>(null);
  const [loadingSample, setLoadingSample] = useState(true);
  const [loadStep, setLoadStep] = useState<1 | 2>(1);
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'failed'>('idle');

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

  const copyCheatSheet = async () => {
    if (!sheet) return;
    const lines = [sheet.line1, sheet.line2, sheet.line3].map((line, idx) => `${idx + 1}. ${withoutLeadingNumber(line)}`);
    const text = [topicTitle, ...lines, `ตัวอย่าง: ${sheet.example}`].join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopyState('copied');
    } catch (err) {
      console.error('Failed to copy summary', err);
      setCopyState('failed');
    }
    setTimeout(() => setCopyState('idle'), 3000);
  };

  if (!mission && loadingSample) {
    return (
      <SparkLoadingScreen
        phase="loading"
        progress={loadStep === 1 ? 38 : 82}
        statusLine1={
          loadStep === 1
            ? 'กำลังเชื่อมต่อกับ LINE'
            : 'กำลังเตรียมสรุปสั้น 3 ข้อ'
        }
        statusLine2="รอสักครู่นะ"
      />
    );
  }

  if (!mission) {
    return (
      <AppShell title="สรุปสั้น" backHref="/mission">
        <LessonLoadFailed loading={loadingSample} onLoadSample={handleLoadSample} sampleTopic="การโฟกัสแบบ Pomodoro" />
      </AppShell>
    );
  }

  const topicTitle = mission.tags?.['[[TOPIC_TITLE]]'] || 'สรุปสั้น 1 หน้า';
  const analogyText = mission.tags?.['[[ELI12_ANALOGY]]'] || '';
  const audioScript = mission.tags?.['[[AUDIO_SCRIPT]]'];
  const quizPrompt = mission.tags?.['[[QUIZ_PROMPT]]'] || 'ลองทบทวน 3 ข้อนี้ว่าคุณจะนำไปประยุกต์ใช้อย่างไร?';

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
    <AppShell title={roadmapStepTitle || topicTitle} backHref="/mission">
      <LessonFlow
        key={mission.missionId}
        learnTitle="จำ 3 ข้อนี้"
        learn={
          <>
            <RoadmapStepLine step={roadmapStep} topicTitle={roadmapTopicTitle} />
            <EpisodeExperienceHeader mission={mission} modeLabel="อ่านสรุปสั้น" />

            <section aria-label="สรุป 3 ข้อ" className={LESSON_CARD}>
              <NumberedPoints
                points={[
                  { label: 'แก่นหลัก', text: sheet.line1 },
                  { label: 'วิธีทำ', text: sheet.line2 },
                  { label: 'ข้อควรระวัง', text: sheet.line3 },
                ]}
              />
              {sheet.example && (
                <div className="mt-4 border-t border-line pt-4">
                  <h3 className="text-[13px] font-semibold text-brand-strong">ตัวอย่างใช้จริง</h3>
                  <p className="mt-1 text-[15px] leading-[1.65] text-ink">{sheet.example}</p>
                </div>
              )}
              <button type="button" onClick={copyCheatSheet} className={`${TEXT_BUTTON} -ml-3 mt-2`}>
                {copyState === 'copied' ? (
                  <Check className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Copy className="h-4 w-4" aria-hidden="true" />
                )}
                <span aria-live="polite">{copyState === 'copied'
                    ? 'คัดลอกแล้ว'
                    : copyState === 'failed'
                      ? 'คัดลอกไม่ได้ กดค้างที่ข้อความแทนได้'
                      : 'คัดลอกสรุป'}</span>
              </button>
            </section>

            <AudioStoryPlayer
              title={topicTitle}
              analogy={analogyText}
              audioScript={audioScript}
              fallbackText={`${sheet.line1} ${sheet.line2} ${sheet.line3}`}
              defaultCollapsed
              label="ฟังแทนอ่าน"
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
