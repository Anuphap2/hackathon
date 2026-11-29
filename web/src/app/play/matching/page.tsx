'use client';

import React, { useEffect, useRef, useState, useMemo } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Sparkles,
  CheckCircle2,
  ArrowRight,
  RotateCcw,
  Clock,
  Layers,
  HeartHandshake,
  ExternalLink,
  ShieldCheck,
  Zap,
  HelpCircle,
  Trophy,
  Star,
  Swords,
  Lightbulb,
} from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { SparkLoadingScreen } from '@/components/SparkLoadingScreen';
import { AudioStoryPlayer } from '@/components/AudioStoryPlayer';
import { EpisodeExperienceHeader } from '@/components/EpisodeExperienceHeader';
import { FlashcardDeck } from '@/components/FlashcardDeck';
import { MissionSourcesCard } from '@/components/MissionSourcesCard';
import { LevelChallengeGate } from '@/components/LevelChallengeGate';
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

export default function MatchingPlayPage() {
  const router = useRouter();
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

  // Game Tab: Flashcard vs Matching Arena
  const [playTab, setPlayTab] = useState<'flashcard' | 'matching'>('flashcard');

  // Stage 1 Combo Streak & Score
  const [streak, setStreak] = useState<number>(0);
  const [maxStreak, setMaxStreak] = useState<number>(0);
  const [score, setScore] = useState<number>(0);
  const [mistakes, setMistakes] = useState<number>(0);
  // mascot switches to "encourage" for a moment after a wrong match
  const [oops, setOops] = useState(false);
  const oopsTimer = useRef<number | null>(null);
  const [lastMatchedTime, setLastMatchedTime] = useState<number>(0);

  useEffect(() => {
    return () => {
      if (oopsTimer.current) window.clearTimeout(oopsTimer.current);
    };
  }, []);

  // Stage 2 Boss Challenges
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
    if (matchedPairIds.includes(item.pairId)) return;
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
    if (matchedPairIds.includes(item.pairId)) return;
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
      setLastMatchedTime(Date.now());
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

  const totalPairs = pairs.length || 4;
  const completedCount = matchedPairIds.length;
  const isStage1Finished = totalPairs > 0 && completedCount === totalPairs;

  const totalChallenges = challenges.length;
  const answeredChallengesCount = Object.keys(selectedOptions).length;
  const isStage2Finished = totalChallenges === 0 || answeredChallengesCount >= totalChallenges;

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
            : 'กำลังเตรียมเกมทดสอบจับคู่'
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
      <AppShell title="เกมจับคู่คำศัพท์และทายโจทย์" backHref="/mission">
        <div className="space-y-6 pt-6">
          <div className="bg-white rounded-2xl p-6 border border-line text-center shadow-xs">
            <div className="w-12 h-12 rounded-2xl bg-brand/15 text-brand flex items-center justify-center mx-auto mb-3">
              <Layers className="w-6 h-6" />
            </div>
            <h2 className="text-base font-bold text-ink mb-1">
              กำลังเตรียมเกมทดสอบ...
            </h2>
            <p className="text-xs text-muted leading-relaxed mb-5">
              คุณสามารถโหลดตัวอย่างภารกิจจับคู่คำศัพท์ 4 คู่ หรือกลับไปเลือกหัวข้อที่ต้องการในหน้าภารกิจ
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
                <span>ลองเล่นตัวอย่าง (การสั่งงาน AI)</span>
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

  const topicTitle = mission.tags?.['[[TOPIC_TITLE]]'] || 'ภารกิจจับคู่คำศัพท์';
  const topicSubtitle = mission.tags?.['[[TOPIC_SUBTITLE]]'] || '';
  const analogyText = mission.tags?.['[[ELI12_ANALOGY]]'] || '';
  const audioScript = mission.tags?.['[[AUDIO_SCRIPT]]'];
  const cheerText =
    mission.tags?.['[[CHARACTER_CHEER]]'] || 'ยอดเยี่ยมมาก! คุณจับคู่คำศัพท์และพิชิตโจทย์ท้าทายครบแล้ว';

  const currentChallenge = challenges[challengeIndex];
  const activeBeat =
    playTab === 'matching' && isStage1Finished && isStage2Finished
      ? 'spark'
      : playTab === 'matching'
        ? 'challenge'
        : 'explore';
  const roadmapStep = roadmapCtx?.step ?? mission.roadmapStep;
  const roadmapTopicTitle = roadmapCtx?.topicTitle || mission.roadmapTopicTitle;
  const roadmapStepTitle = roadmapCtx?.stepTitle || mission.roadmapStepTitle;
  const proofHref = buildProofUrl(mission, roadmapCtx);

  return (
    <AppShell title={topicTitle} subtitle={topicSubtitle} backHref="/mission">
      <div className="space-y-4">
        {roadmapStep !== undefined && (
          <div className="flex items-center justify-between gap-2 rounded-xl bg-brand-tint/70 border border-brand-line px-3 py-1.5 text-[11px]">
            <span className="inline-flex items-center gap-1.5 font-bold text-brand-strong min-w-0">
              <span className="rounded-full bg-brand text-white px-2 py-0.5 text-[10px] shrink-0">
                Level {roadmapStep}
              </span>
              {roadmapTopicTitle && (
                <span className="truncate">{roadmapTopicTitle}</span>
              )}
            </span>
            {roadmapStepTitle && (
              <span className="text-[10px] font-semibold text-muted-strong truncate shrink-0 max-w-[140px]">
                {roadmapStepTitle}
              </span>
            )}
          </div>
        )}
        <EpisodeExperienceHeader
          mission={mission}
          activeBeat={activeBeat}
          icon={<Swords className="w-3.5 h-3.5 text-brand" />}
          modeLabel="เกม 2 ด่าน (จับคู่ + ทายโจทย์)"
        />

        {/* Progress Bar & Combo Streak */}
        <div className="bg-white rounded-2xl px-4 py-3 border border-line shadow-xs">
          <div className="flex items-center justify-between text-[11px] mb-1">
            <div className="flex items-center gap-1.5">
              <span className="text-muted font-medium">ด่าน 1: จับคู่คำศัพท์</span>
              {streak >= 2 && (
                <span className="inline-flex items-center gap-1 font-bold text-accent-icon bg-accent-tint/80 px-1.5 py-0.2 rounded-md text-[10px] animate-pulse">
                  <Zap className="w-3 h-3 fill-amber-500 text-amber-500" />
                  ต่อเนื่อง x{streak}!
                </span>
              )}
            </div>
            <span className="font-bold text-brand">
              {score} คะแนน · {completedCount}/{totalPairs} คู่
            </span>
          </div>
          <div className="w-full bg-line/60 h-2 rounded-full overflow-hidden">
            <div
              className="bg-brand h-full transition-all duration-300 rounded-full"
              style={{ width: `${(completedCount / totalPairs) * 100}%` }}
            />
          </div>
        </div>

        {/* Collapsible Audio Story Player (Voice Buddy) */}
        <AudioStoryPlayer
          title={topicTitle}
          analogy={analogyText}
          audioScript={audioScript}
          fallbackText={analogyText || topicSubtitle || topicTitle}
          defaultCollapsed={true}
          label="ฟังเสียงเพื่อนคู่เรียนประกอบเกม"
        />

        {/* Mode Switcher: Flashcard vs Matching Game */}
        <div
          role="tablist"
          aria-label="เลือกโหมดการเล่น"
          className="grid grid-cols-2 gap-1.5 rounded-2xl bg-surface-2 p-1 border border-line"
        >
          <button
            type="button"
            role="tab"
            aria-selected={playTab === 'flashcard'}
            onClick={() => setPlayTab('flashcard')}
            className={`inline-flex items-center justify-center gap-1.5 rounded-xl py-2.5 px-3 min-h-[44px] text-xs font-bold transition-all cursor-pointer ${
              playTab === 'flashcard'
                ? 'bg-white text-ink shadow-xs'
                : 'text-muted-strong hover:text-ink'
            }`}
          >
            <Layers className="w-3.5 h-3.5 text-brand" />
            <span>1. การ์ดคำศัพท์</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={playTab === 'matching'}
            onClick={() => setPlayTab('matching')}
            className={`inline-flex items-center justify-center gap-1.5 rounded-xl py-2.5 px-3 min-h-[44px] text-xs font-bold transition-all cursor-pointer ${
              playTab === 'matching'
                ? 'bg-white text-ink shadow-xs'
                : 'text-muted-strong hover:text-ink'
            }`}
          >
            <Swords className="w-3.5 h-3.5 text-brand" />
            <span>2. เกมจับคู่ + ทายโจทย์</span>
          </button>
        </div>

        {/* FLASHCARD MODE */}
        {playTab === 'flashcard' && (
          <FlashcardDeck
            pairs={pairs}
            onStartMatchingGame={() => setPlayTab('matching')}
          />
        )}

        {/* STAGE 1: Interactive Matching Game Arena */}
        {playTab === 'matching' && !isStage1Finished && (
          <div className="space-y-3">
            <div className="px-1">
              <StarCharacter
                mood={oops ? 'encourage' : 'idle'}
                size="sm"
                speech={
                  oops
                    ? 'ไม่เป็นไร คู่นี้ยังไม่ใช่ ลองอ่านคำอธิบายอีกทีแล้วจับคู่ใหม่นะ'
                    : 'แตะคำศัพท์ทางซ้าย แล้วแตะคำอธิบายทางขวาที่คู่กัน'
                }
              />
            </div>
            <div className="bg-surface border border-line rounded-xl px-3.5 py-2 text-xs text-muted flex items-center justify-between">
              <span>แตะคำศัพท์ซ้าย แล้วแตะคำอธิบายขวาที่คู่กัน</span>
              <button
                type="button"
                onClick={() => setupGame(pairs)}
                title="เริ่มสลับใหม่"
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-ink hover:text-brand cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>สลับการ์ด</span>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {/* Terms Column (Left) */}
              <div className="space-y-2">
                <div className="text-[11px] font-bold tracking-wide uppercase text-muted px-1">
                  คำศัพท์ / หลักการ
                </div>
                {termItems.map((item) => {
                  const isMatched = matchedPairIds.includes(item.pairId);
                  const isSelected = selectedTermId === item.id;
                  const isShaking = shakeTermId === item.id;

                  return (
                    <button
                      key={item.id}
                      type="button"
                      disabled={isMatched}
                      onClick={() => handleSelectTerm(item)}
                      className={`w-full text-left p-3 rounded-xl border text-xs font-semibold transition-all duration-150 cursor-pointer flex items-center justify-between gap-1.5 min-h-[64px] ${
                        isMatched
                          ? 'bg-brand/10 border-brand/40 text-brand-strong opacity-80 cursor-default'
                          : isShaking
                          ? 'bg-rose-50 border-rose-400 text-rose-700 animate-shake'
                          : isSelected
                          ? 'bg-brand border-brand border-b-[4px] text-white shadow-sm ring-2 ring-accent'
                          : 'bg-white border-line border-b-[4px] text-ink hover:border-brand/60 active:translate-y-[1px] shadow-xs'
                      }`}
                    >
                      <span className="line-clamp-2 leading-tight">{item.text}</span>
                      {isMatched && <CheckCircle2 className="w-4 h-4 text-brand shrink-0" />}
                    </button>
                  );
                })}
              </div>

              {/* Meanings Column (Right) */}
              <div className="space-y-2">
                <div className="text-[11px] font-bold tracking-wide uppercase text-muted px-1">
                  ความหมาย / หน้าที่
                </div>
                {meaningItems.map((item) => {
                  const isMatched = matchedPairIds.includes(item.pairId);
                  const isSelected = selectedMeaningId === item.id;
                  const isShaking = shakeMeaningId === item.id;

                  return (
                    <button
                      key={item.id}
                      type="button"
                      disabled={isMatched}
                      onClick={() => handleSelectMeaning(item)}
                      className={`w-full text-left p-3 rounded-xl border text-xs font-normal transition-all duration-150 cursor-pointer flex items-center justify-between gap-1.5 min-h-[64px] ${
                        isMatched
                          ? 'bg-brand/10 border-brand/40 text-brand-strong opacity-80 cursor-default'
                          : isShaking
                          ? 'bg-rose-50 border-rose-400 text-rose-700 animate-shake'
                          : isSelected
                          ? 'bg-brand border-brand border-b-[4px] text-white shadow-sm ring-2 ring-accent font-medium'
                          : 'bg-white border-line border-b-[4px] text-ink-hover hover:border-brand/60 active:translate-y-[1px] shadow-xs'
                      }`}
                    >
                      <span className="line-clamp-3 leading-snug">{item.text}</span>
                      {isMatched && <CheckCircle2 className="w-4 h-4 text-brand shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* STAGE 2: Boss Challenges (Unlocked after matching complete) */}
        {playTab === 'matching' && isStage1Finished && challenges.length > 0 && (
          <div className="bg-white rounded-2xl p-4.5 border border-line shadow-xs space-y-4 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between pb-2 border-b border-line">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-accent/15 text-accent-ink-soft flex items-center justify-center font-bold text-xs">
                  <Trophy className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-xs font-bold text-ink">ด่าน 2: ทายโจทย์สถานการณ์จริง</h3>
                  <span className="text-[10px] text-muted">
                    ข้อที่ {challengeIndex + 1} จาก {totalChallenges}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-1 text-[11px] font-bold text-accent-ink-soft">
                <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                <span>{challengeScore}/{totalChallenges} คะแนน</span>
              </div>
            </div>

            {currentChallenge && (
              <div className="space-y-3">
                <p className="text-xs font-bold text-ink leading-relaxed">
                  {currentChallenge.scenario}
                </p>

                <div className="space-y-2">
                  {currentChallenge.options.map((optText, optIdx) => {
                    const selected = selectedOptions[challengeIndex];
                    const isPicked = selected === optIdx;
                    const isAnswered = selected !== undefined;
                    const isCorrect = optIdx === currentChallenge.correctIndex;

                    let btnClass = 'bg-surface border-line text-ink hover:border-ink/40';
                    if (isAnswered) {
                      if (isCorrect) {
                        btnClass = 'bg-brand/15 border-brand text-brand-strong font-bold';
                      } else if (isPicked) {
                        btnClass = 'bg-rose-50 border-rose-400 text-rose-700 font-bold';
                      } else {
                        btnClass = 'bg-surface/60 border-line/60 text-muted opacity-60';
                      }
                    }

                    return (
                      <button
                        key={optIdx}
                        type="button"
                        disabled={isAnswered}
                        onClick={() => handleSelectChallengeOption(optIdx)}
                        className={`w-full text-left p-3 rounded-xl border text-xs transition-all cursor-pointer flex items-center justify-between gap-2 ${btnClass}`}
                      >
                        <span className="leading-snug">{optText}</span>
                        {isAnswered && isCorrect && (
                          <CheckCircle2 className="w-4 h-4 text-brand shrink-0" />
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Explanation feedback */}
                {selectedOptions[challengeIndex] !== undefined && (() => {
                  const isChallengeCorrect =
                    selectedOptions[challengeIndex] === currentChallenge.correctIndex;
                  return (
                    <div className="p-3 rounded-xl bg-surface border border-line text-xs space-y-2.5 animate-in fade-in">
                      <StarCharacter
                        mood={isChallengeCorrect ? 'celebrate' : 'encourage'}
                        size="sm"
                        speech={
                          isChallengeCorrect
                            ? 'ตอบถูกเป๊ะ! เก็บหลักการนี้ไปใช้จริงได้เลย'
                            : 'ไม่เป็นไรเลย มาดูเหตุผลของข้อนี้กันนะ'
                        }
                      />
                      <div className="space-y-1">
                        <span className="text-[10px] font-bold text-muted uppercase tracking-wider block">
                          เฉลยและคำอธิบาย
                        </span>
                        <p className="text-xs text-ink-hover leading-relaxed">
                          {currentChallenge.explanation}
                        </p>
                      </div>

                      {challengeIndex < totalChallenges - 1 && (
                        <div className="pt-1 flex justify-end">
                          <button
                            type="button"
                            onClick={() => setChallengeIndex((prev) => prev + 1)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-brand text-white text-[11px] font-bold hover:bg-brand-strong cursor-pointer"
                          >
                            <span>ข้อถัดไป</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })()}
              </div>
            )}
          </div>
        )}

        {/* Completion Summary Card */}
        {playTab === 'matching' && isStage1Finished && isStage2Finished ? (
          <div className="space-y-3">
            <div className="bg-brand/10 border border-brand/30 rounded-2xl p-4 space-y-2.5 shadow-xs animate-in fade-in zoom-in-95 duration-200">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[10px] font-bold text-brand-strong bg-white border border-brand/30 px-2.5 py-0.5 rounded-full">
                  คะแนนรวม: {score}
                </span>
                <span className="text-[10px] font-bold text-accent-ink bg-accent/20 px-2.5 py-0.5 rounded-full">
                  ถูกต่อเนื่องสูงสุด: x{Math.max(1, maxStreak)}
                </span>
                <span className="text-[10px] font-bold text-ink bg-white border border-line px-2.5 py-0.5 rounded-full">
                  แม่นยำ {Math.round((totalPairs / Math.max(totalPairs, totalPairs + mistakes)) * 100)}%
                </span>
              </div>
              <p className="text-[11px] font-semibold text-brand-strong">
                ผ่านมินิเกมทดสอบด้านล่างให้ได้ ≥ 60% เพื่อปลดล็อกด่านถัดไปเลย!
              </p>
            </div>
          </div>
        ) : null}

        <MissionSourcesCard mission={mission} />

        {/* Level Mini-Game Challenge Gate (Hangman / Memory / Timed Quiz + Mascot + SFX + Pass >= 60%) */}
        <div className="pt-1">
          <LevelChallengeGate
            mission={mission}
            defaultGame="memory"
            proofHref={proofHref}
            roadmapStep={roadmapStep}
            roadmapTopicTitle={roadmapTopicTitle}
            roadmapStepTitle={roadmapStepTitle}
          />
        </div>
      </div>
    </AppShell>
  );
}