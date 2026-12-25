'use client';

import React, { useEffect, useRef, useState, useMemo } from 'react';
import { Check, RotateCcw } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { SparkLoadingScreen } from '@/components/SparkLoadingScreen';
import { AudioStoryPlayer } from '@/components/AudioStoryPlayer';
import { EpisodeExperienceHeader } from '@/components/EpisodeExperienceHeader';
import { FlashcardDeck } from '@/components/FlashcardDeck';
import { MissionSourcesCard } from '@/components/MissionSourcesCard';
import {
  LESSON_CARD,
  LessonFlow,
  LessonLoadFailed,
  RoadmapStepLine,
  TEXT_BUTTON,
} from '@/components/LessonStages';
import { AnswerOption, LevelChallengeGate } from '@/components/LevelChallengeGate';
import { StarCharacter } from '@/components/StarCharacter';
import { playSfx } from '@/lib/sfx-client';
import { loadActiveMission, saveActiveMission, initLiff, getStoredUserHash } from '@/lib/liff-client';
import {
  buildProofUrl,
  generateMission,
  resolvePlayMission,
  saveActiveRoadmapContext,
  type GameChallenge,
  type MatchPair,
  type MissionTagPayload,
  type RoadmapStepContext,
} from '@/lib/api';
import '@/app/lesson.css';

interface TermCardItem {
  id: string;
  text: string;
  pairId: string;
}

interface MeaningCardItem {
  id: string;
  text: string;
  pairId: string;
}

function MatchTile({ text, matched, selected, wrong, onClick }: {
  text: string;
  matched: boolean;
  selected: boolean;
  wrong: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      data-sfx="none"
      disabled={matched}
      aria-pressed={selected}
      onClick={onClick}
      className={`pressable flex min-h-[64px] w-full items-center justify-between gap-1.5 rounded-2xl border-[1.5px] p-3 text-left text-[13px] font-semibold leading-normal cursor-pointer disabled:cursor-not-allowed ${
        matched
          ? 'lesson-right border-brand-tint bg-brand-tint text-brand-strong'
          : wrong
            ? 'lesson-wrong border-rose-300 bg-rose-50 text-rose-700'
            : selected
              ? 'border-brand bg-brand text-white'
              : 'border-line bg-white text-ink hover:border-brand-soft-line'
      }`}
    >
      <span className="min-w-0">{text}</span>
      {(matched || (selected && !wrong)) && <Check className="h-4 w-4 shrink-0" aria-hidden="true" />}
      {matched && <span className="sr-only">จับคู่แล้ว</span>}
    </button>
  );
}

export default function MatchingPlayPage() {
  const [mission, setMission] = useState<MissionTagPayload | null>(null);
  const [roadmapCtx, setRoadmapCtx] = useState<RoadmapStepContext | null>(null);
  const [loadingSample, setLoadingSample] = useState(true);
  const [loadStep, setLoadStep] = useState<1 | 2>(1);
  const [selectedTermId, setSelectedTermId] = useState<string | null>(null);
  const [selectedMeaningId, setSelectedMeaningId] = useState<string | null>(null);
  const [matchedPairIds, setMatchedPairIds] = useState<string[]>([]);
  const [shakeTermId, setShakeTermId] = useState<string | null>(null);
  const [shakeMeaningId, setShakeMeaningId] = useState<string | null>(null);
  const [termItems, setTermItems] = useState<TermCardItem[]>([]);
  const [meaningItems, setMeaningItems] = useState<MeaningCardItem[]>([]);

  const [playTab, setPlayTab] = useState<'flashcard' | 'matching'>('flashcard');

  const [streak, setStreak] = useState<number>(0);
  const [maxStreak, setMaxStreak] = useState<number>(0);
  const [score, setScore] = useState<number>(0);
  const [mistakes, setMistakes] = useState<number>(0);
  // mascot switches to "encourage" for a moment after a wrong match
  const [oops, setOops] = useState(false);
  const oopsTimer = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (oopsTimer.current) window.clearTimeout(oopsTimer.current);
    };
  }, []);

  const [challengeIndex, setChallengeIndex] = useState<number>(0);
  const [selectedOptions, setSelectedOptions] = useState<Record<number, number>>({});
  const [challengeScore, setChallengeScore] = useState<number>(0);

  useEffect(() => {
    let cancelled = false;
    const initPageMission = async () => {
      setLoadingSample(true);
      setLoadStep(1);
      try {
        const { mission: resolvedMission, roadmapContext } = await resolvePlayMission({
          search: typeof window !== 'undefined' ? window.location.search : '',
          defaultTopicId: 'active-listening',
          preferredTemplate: 'matching',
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
        console.error('Failed to auto-load matching mission', err);
      } finally {
        if (!cancelled) setLoadingSample(false);
      }
    };

    initPageMission();
    return () => {
      cancelled = true;
    };
  }, []);

  const pairs: MatchPair[] = useMemo(() => {
    if (!mission?.tags) return [];
    const t = mission.tags;
    const list: MatchPair[] = [];
    if (t['[[MATCH_PAIR_1]]']) list.push(t['[[MATCH_PAIR_1]]']);
    if (t['[[MATCH_PAIR_2]]']) list.push(t['[[MATCH_PAIR_2]]']);
    if (t['[[MATCH_PAIR_3]]']) list.push(t['[[MATCH_PAIR_3]]']);
    if (t['[[MATCH_PAIR_4]]']) list.push(t['[[MATCH_PAIR_4]]']);
    return list;
  }, [mission]);

  const challenges: GameChallenge[] = useMemo(() => {
    return mission?.tags?.['[[GAME_CHALLENGES]]'] || [];
  }, [mission]);

  // Shuffle terms and meanings independently when pairs change
  const setupGame = (items: MatchPair[]) => {
    if (items.length === 0) return;
    const terms = items.map((p, idx) => ({
      id: `t_${p.id || idx}`,
      text: p.term,
      pairId: p.id || `pair_${idx}`,
    }));
    const meanings = items.map((p, idx) => ({
      id: `m_${p.id || idx}`,
      text: p.meaning,
      pairId: p.id || `pair_${idx}`,
    }));

    setTermItems([...terms].sort(() => Math.random() - 0.5));
    setMeaningItems([...meanings].sort(() => Math.random() - 0.5));
    setMatchedPairIds([]);
    setSelectedTermId(null);
    setSelectedMeaningId(null);
    setShakeTermId(null);
    setShakeMeaningId(null);
    setStreak(0);
    setMaxStreak(0);
    setScore(0);
    setMistakes(0);
    setSelectedOptions({});
    setChallengeScore(0);
    setChallengeIndex(0);
  };

  useEffect(() => {
    if (pairs.length > 0) {
      setupGame(pairs);
    }
  }, [pairs]);

  const handleSelectTerm = (item: TermCardItem) => {
    if (shakeTermId || matchedPairIds.includes(item.pairId)) return;
    if (selectedTermId === item.id) {
      setSelectedTermId(null);
      return;
    }
    setSelectedTermId(item.id);

    if (selectedMeaningId) {
      const selectedMeaning = meaningItems.find((m) => m.id === selectedMeaningId);
      if (selectedMeaning) {
        checkMatch(item, selectedMeaning);
      }
    }
  };

  const handleSelectMeaning = (item: MeaningCardItem) => {
    if (shakeTermId || matchedPairIds.includes(item.pairId)) return;
    if (selectedMeaningId === item.id) {
      setSelectedMeaningId(null);
      return;
    }
    setSelectedMeaningId(item.id);

    if (selectedTermId) {
      const selectedTerm = termItems.find((t) => t.id === selectedTermId);
      if (selectedTerm) {
        checkMatch(selectedTerm, item);
      }
    }
  };

  const checkMatch = (term: TermCardItem, meaning: MeaningCardItem) => {
    if (term.pairId === meaning.pairId) {
      // Match success!
      playSfx('correct');
      setMatchedPairIds((prev) => [...prev, term.pairId]);
      setSelectedTermId(null);
      setSelectedMeaningId(null);

      // Streak combo calculation
      const nextStreak = streak + 1;
      setStreak(nextStreak);
      if (nextStreak > maxStreak) setMaxStreak(nextStreak);
      setScore((prev) => prev + 100 * nextStreak);
    } else {
      // Mismatch: reset streak & trigger shake
      playSfx('wrong');
      setStreak(0);
      setMistakes((prev) => prev + 1);
      setOops(true);
      if (oopsTimer.current) window.clearTimeout(oopsTimer.current);
      oopsTimer.current = window.setTimeout(() => setOops(false), 2600);
      setShakeTermId(term.id);
      setShakeMeaningId(meaning.id);
      setTimeout(() => {
        setShakeTermId(null);
        setShakeMeaningId(null);
        setSelectedTermId(null);
        setSelectedMeaningId(null);
      }, 650);
    }
  };

  const handleSelectChallengeOption = (optIndex: number) => {
    if (selectedOptions[challengeIndex] !== undefined) return;
    setSelectedOptions((prev) => ({ ...prev, [challengeIndex]: optIndex }));

    const currentChallenge = challenges[challengeIndex];
    if (currentChallenge && optIndex === currentChallenge.correctIndex) {
      playSfx('correct');
      setChallengeScore((prev) => prev + 1);
      setScore((prev) => prev + 150);
    } else {
      playSfx('wrong');
    }
  };

  const handleLoadSample = async () => {
    setLoadingSample(true);
    try {
      const res = await generateMission({
        userHash: getStoredUserHash() || 'u_demo_guest',
        topicId: 'active-listening',
        preferredTemplate: 'matching',
      });
      saveActiveRoadmapContext(null);
      saveActiveMission(res);
      setRoadmapCtx(null);
      setMission(res);
    } catch (err) {
      console.error('Failed to load sample mission', err);
    } finally {
      setLoadingSample(false);
    }
  };

  const totalPairs = pairs.length;
  const completedCount = matchedPairIds.length;
  const isStage1Finished = totalPairs > 0 && completedCount === totalPairs;

  const totalChallenges = challenges.length;
  const isStage2Finished = Object.keys(selectedOptions).length >= totalChallenges;

  if (!mission && loadingSample) {
    return (
      <SparkLoadingScreen
        phase="loading"
        progress={loadStep === 1 ? 38 : 82}
        statusLine1={
          loadStep === 1
            ? 'กำลังเชื่อมต่อกับ LINE'
            : 'กำลังเตรียมคำศัพท์'
        }
        statusLine2="รอสักครู่นะ"
      />
    );
  }

  if (!mission) {
    return (
      <AppShell title="จับคู่คำ" backHref="/mission">
        <LessonLoadFailed loading={loadingSample} onLoadSample={handleLoadSample} sampleTopic="การฟังอย่างตั้งใจ" />
      </AppShell>
    );
  }

  const topicTitle = mission.tags?.['[[TOPIC_TITLE]]'] || 'ภารกิจจับคู่คำศัพท์';
  const topicSubtitle = mission.tags?.['[[TOPIC_SUBTITLE]]'] || '';
  const analogyText = mission.tags?.['[[ELI12_ANALOGY]]'] || '';
  const audioScript = mission.tags?.['[[AUDIO_SCRIPT]]'];

  const currentChallenge = challenges[challengeIndex];
  const pickedOption = selectedOptions[challengeIndex];
  const roadmapStep = roadmapCtx?.step ?? mission.roadmapStep;
  const roadmapTopicTitle = roadmapCtx?.topicTitle || mission.roadmapTopicTitle;
  const roadmapStepTitle = roadmapCtx?.stepTitle || mission.roadmapStepTitle;
  const proofHref = buildProofUrl(mission, roadmapCtx);

  return (
    <AppShell title={roadmapStepTitle || topicTitle} backHref="/mission">
      <LessonFlow
        key={mission.missionId}
        learnTitle="รู้จักคำสำคัญ"
        learn={
          <>
            <RoadmapStepLine step={roadmapStep} topicTitle={roadmapTopicTitle} />
            <EpisodeExperienceHeader mission={mission} modeLabel="จำคำและจับคู่" />

            <div role="group" aria-label="เลือกวิธีฝึก" className="grid grid-cols-2 gap-2">
              {(
                [
                  { id: 'flashcard', label: 'การ์ดคำ' },
                  { id: 'matching', label: 'ฝึกจับคู่' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  aria-pressed={playTab === tab.id}
                  onClick={() => setPlayTab(tab.id)}
                  className={`pressable min-h-[44px] rounded-[14px] px-4 text-[15px] font-semibold cursor-pointer ${
                    playTab === tab.id
                      ? 'bg-brand-tint text-brand-strong'
                      : 'text-muted-strong hover:bg-surface-2'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div hidden={playTab !== 'flashcard'} className="lesson-fade">
              <FlashcardDeck pairs={pairs} onStartMatchingGame={() => setPlayTab('matching')} />
            </div>

            {playTab === 'matching' && !isStage1Finished && (
              <div className="lesson-fade space-y-3">
                <div aria-live="polite">
                  <StarCharacter
                    mood={oops ? 'encourage' : 'idle'}
                    size="sm"
                    speech={
                      oops
                        ? 'คู่นี้ยังไม่ใช่ อ่านความหมายอีกทีแล้วลองใหม่'
                        : 'แตะคำทางซ้าย แล้วแตะความหมายที่คู่กัน'
                    }
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[13px] font-semibold text-ink">
                      ได้ {completedCount} จาก {totalPairs} คู่
                      {streak >= 2 && ` · ถูกติดกัน ${streak} คู่`}
                    </p>
                    <button type="button" onClick={() => setupGame(pairs)} className={TEXT_BUTTON}>
                      <RotateCcw className="h-4 w-4" aria-hidden="true" />
                      <span>เริ่มใหม่</span>
                    </button>
                  </div>
                  <div aria-hidden="true" className="h-3 overflow-hidden rounded-full bg-brand-tint">
                    <div
                      className="lesson-bar h-full origin-left bg-brand"
                      style={{ transform: `scaleX(${totalPairs ? completedCount / totalPairs : 0})` }}
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-2">
                    <h3 className="text-[13px] font-semibold text-muted-strong">คำ</h3>
                    {termItems.map((item) => (
                      <MatchTile
                        key={item.id}
                        text={item.text}
                        matched={matchedPairIds.includes(item.pairId)}
                        selected={selectedTermId === item.id}
                        wrong={shakeTermId === item.id}
                        onClick={() => handleSelectTerm(item)}
                      />
                    ))}
                  </div>
                  <div className="space-y-2">
                    <h3 className="text-[13px] font-semibold text-muted-strong">ความหมาย</h3>
                    {meaningItems.map((item) => (
                      <MatchTile
                        key={item.id}
                        text={item.text}
                        matched={matchedPairIds.includes(item.pairId)}
                        selected={selectedMeaningId === item.id}
                        wrong={shakeMeaningId === item.id}
                        onClick={() => handleSelectMeaning(item)}
                      />
                    ))}
                  </div>
                </div>
              </div>
            )}

            {playTab === 'matching' && isStage1Finished && (
              <div className="lesson-pass flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-base font-semibold leading-normal text-ink">จับคู่ครบแล้ว</h3>
                  <p className="text-[13px] leading-relaxed text-muted-strong">
                    {score} คะแนน · ถูกติดกันสูงสุด {maxStreak} คู่ · แม่นยำ{' '}
                    {Math.round((totalPairs / (totalPairs + mistakes)) * 100)}%
                  </p>
                </div>
                <button type="button" onClick={() => setupGame(pairs)} className={`${TEXT_BUTTON} shrink-0`}>
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                  <span>เล่นใหม่</span>
                </button>
              </div>
            )}

            {playTab === 'matching' && isStage1Finished && currentChallenge && (
              <section aria-labelledby="challenge-title" className={`${LESSON_CARD} space-y-3`}>
                <p className="text-[13px] text-muted-strong">
                  ลองใช้กับเรื่องจริง ข้อ {challengeIndex + 1} จาก {totalChallenges}
                </p>
                <h3 id="challenge-title" className="text-base font-semibold leading-[1.65] text-ink">
                  {currentChallenge.scenario}
                </h3>
                <div key={challengeIndex} className="space-y-2">
                  {currentChallenge.options.map((option, optIdx) => (
                    <AnswerOption
                      key={optIdx}
                      text={option}
                      answered={pickedOption !== undefined}
                      picked={pickedOption === optIdx}
                      correct={optIdx === currentChallenge.correctIndex}
                      onClick={() => handleSelectChallengeOption(optIdx)}
                    />
                  ))}
                </div>
                {pickedOption !== undefined && (
                  <div role="status" className="lesson-fade">
                    <p className="text-[15px] leading-[1.65] text-ink-2">
                      <strong className="font-semibold text-ink">
                        {pickedOption === currentChallenge.correctIndex ? 'ถูกแล้ว ' : 'ยังไม่ใช่ '}
                      </strong>
                      {currentChallenge.explanation}
                    </p>
                    {isStage2Finished && (
                      <p className="mt-2 text-[13px] font-semibold text-brand-strong">
                        ตอบถูก {challengeScore} จาก {totalChallenges} ข้อ
                      </p>
                    )}
                  </div>
                )}
                {pickedOption !== undefined && challengeIndex < totalChallenges - 1 && (
                  <button
                    type="button"
                    onClick={() => setChallengeIndex((prev) => prev + 1)}
                    className={`${TEXT_BUTTON} -ml-3`}
                  >
                    ไปข้อถัดไป
                  </button>
                )}
              </section>
            )}

            <AudioStoryPlayer
              title={topicTitle}
              analogy={analogyText}
              audioScript={audioScript}
              fallbackText={analogyText || topicSubtitle || topicTitle}
              defaultCollapsed
              label="ฟังเรื่องนี้"
            />
            <MissionSourcesCard mission={mission} />
          </>
        }
        renderPlay={(active) => (
          <LevelChallengeGate
            mission={mission}
            defaultGame="memory"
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
