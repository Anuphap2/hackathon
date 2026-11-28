'use client';

import React, { useEffect, useState, useMemo } from 'react';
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
import { AudioStoryPlayer } from '@/components/AudioStoryPlayer';
import { FlashcardDeck } from '@/components/FlashcardDeck';
import { MissionSourcesCard } from '@/components/MissionSourcesCard';
import { StarCharacter } from '@/components/StarCharacter';
import { loadActiveMission, saveActiveMission, initLiff, getStoredUserHash } from '@/lib/liff-client';
import {
  generateMission,
  getActiveMission,
  type MatchPair,
  type MissionTagPayload,
  type GameChallenge,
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
  const [loadingSample, setLoadingSample] = useState(false);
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
  const [lastMatchedTime, setLastMatchedTime] = useState<number>(0);

  // Stage 2 Boss Challenges
  const [challengeIndex, setChallengeIndex] = useState<number>(0);
  const [selectedOptions, setSelectedOptions] = useState<Record<number, number>>({});
  const [challengeScore, setChallengeScore] = useState<number>(0);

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
          preferredTemplate: 'matching',
        });
        if (!cancelled) {
          saveActiveMission(generated);
          setMission(generated);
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
      setStreak(0);
      setMistakes((prev) => prev + 1);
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
      setChallengeScore((prev) => prev + 1);
      setScore((prev) => prev + 150);
    }
  };

  const handleLoadSample = async () => {
    setLoadingSample(true);
    try {
      const res = await generateMission({
        userHash: 'u_demo_matching',
        topicId: 'ai-prompting',
        preferredTemplate: 'matching',
      });
      saveActiveMission(res);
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

  if (!mission) {
    return (
      <AppShell title="เกมจับคู่คำศัพท์และทายโจทย์" backHref="/mission">
        <div className="space-y-6 pt-6">
          <div className="bg-white rounded-2xl p-6 border border-[#E7E1D4] text-center shadow-xs">
            <div className="w-12 h-12 rounded-2xl bg-[#06C755]/15 text-[#06C755] flex items-center justify-center mx-auto mb-3">
              <Layers className="w-6 h-6" />
            </div>
            <h2 className="text-base font-bold text-[#18181B] mb-1">
              กำลังเตรียมเกมทดสอบ...
            </h2>
            <p className="text-xs text-[#71717A] leading-relaxed mb-5">
              คุณสามารถโหลดตัวอย่างภารกิจจับคู่คำศัพท์ 4 คู่ หรือกลับไปเลือกหัวข้อที่ต้องการในหน้าภารกิจ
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
                <span>ลองเล่นตัวอย่าง (การสั่งงาน AI)</span>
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

  const topicTitle = mission.tags?.['[[TOPIC_TITLE]]'] || 'ภารกิจจับคู่คำศัพท์';
  const topicSubtitle = mission.tags?.['[[TOPIC_SUBTITLE]]'] || '';
  const estimatedMin = mission.tags?.['[[ESTIMATED_MIN]]'] || 3;
  const analogyText = mission.tags?.['[[ELI12_ANALOGY]]'] || '';
  const audioScript = mission.tags?.['[[AUDIO_SCRIPT]]'];
  const cheerText =
    mission.tags?.['[[CHARACTER_CHEER]]'] || 'ยอดเยี่ยมมาก! คุณจับคู่คำศัพท์และพิชิตโจทย์ท้าทายครบแล้ว';

  const currentChallenge = challenges[challengeIndex];

  return (
    <AppShell title={topicTitle} subtitle={topicSubtitle} backHref="/mission">
      <div className="space-y-4">
        {/* Mission Info Bar */}
        <div className="bg-white rounded-2xl p-4 border border-[#E7E1D4] shadow-xs">
          <div className="flex items-center justify-between text-xs text-[#71717A] mb-1.5">
            <span className="font-semibold text-[#18181B] flex items-center gap-1.5">
              <Swords className="w-4 h-4 text-[#06C755]" />
              เกม 2 ด่าน (จับคู่ + ทายโจทย์จริง)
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
                  เปรียบเทียบให้เห็นภาพใน 10 วิ
                </span>
                <p className="text-xs text-[#78350F] font-medium leading-relaxed mt-0.5">
                  &ldquo;{analogyText}&rdquo;
                </p>
              </div>
            </div>
          )}

          {/* Progress Bar & Combo Streak */}
          <div className="mt-3 pt-2.5 border-t border-[#E7E1D4]/70">
            <div className="flex items-center justify-between text-[11px] mb-1">
              <div className="flex items-center gap-1.5">
                <span className="text-[#71717A] font-medium">ด่าน 1: จับคู่คำศัพท์</span>
                {streak >= 2 && (
                  <span className="inline-flex items-center gap-1 font-bold text-[#D97706] bg-amber-100/80 px-1.5 py-0.2 rounded-md text-[10px] animate-pulse">
                    <Zap className="w-3 h-3 fill-amber-500 text-amber-500" />
                    ต่อเนื่อง x{streak}!
                  </span>
                )}
              </div>
              <span className="font-bold text-[#06C755]">
                {score} คะแนน · {completedCount}/{totalPairs} คู่
              </span>
            </div>
            <div className="w-full bg-[#E7E1D4]/60 h-2 rounded-full overflow-hidden">
              <div
                className="bg-[#06C755] h-full transition-all duration-300 rounded-full"
                style={{ width: `${(completedCount / totalPairs) * 100}%` }}
              />
            </div>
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
          className="grid grid-cols-2 gap-1.5 rounded-2xl bg-[#F3EFE6] p-1 border border-[#E7E1D4]"
        >
          <button
            type="button"
            role="tab"
            aria-selected={playTab === 'flashcard'}
            onClick={() => setPlayTab('flashcard')}
            className={`inline-flex items-center justify-center gap-1.5 rounded-xl py-2.5 px-3 min-h-[44px] text-xs font-bold transition-all cursor-pointer ${
              playTab === 'flashcard'
                ? 'bg-white text-[#18181B] shadow-xs'
                : 'text-[#52525B] hover:text-[#18181B]'
            }`}
          >
            <Layers className="w-3.5 h-3.5 text-[#06C755]" />
            <span>1. การ์ดคำศัพท์</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={playTab === 'matching'}
            onClick={() => setPlayTab('matching')}
            className={`inline-flex items-center justify-center gap-1.5 rounded-xl py-2.5 px-3 min-h-[44px] text-xs font-bold transition-all cursor-pointer ${
              playTab === 'matching'
                ? 'bg-white text-[#18181B] shadow-xs'
                : 'text-[#52525B] hover:text-[#18181B]'
            }`}
          >
            <Swords className="w-3.5 h-3.5 text-[#F59E0B]" />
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
            <div className="bg-[#FAF8F5] border border-[#E7E1D4] rounded-xl px-3.5 py-2 text-xs text-[#71717A] flex items-center justify-between">
              <span>แตะคำศัพท์ซ้าย แล้วแตะคำอธิบายขวาที่คู่กัน</span>
              <button
                type="button"
                onClick={() => setupGame(pairs)}
                title="เริ่มสลับใหม่"
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#18181B] hover:text-[#06C755] cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>สลับการ์ด</span>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {/* Terms Column (Left) */}
              <div className="space-y-2">
                <div className="text-[11px] font-bold tracking-wide uppercase text-[#71717A] px-1">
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
                          ? 'bg-[#06C755]/10 border-[#06C755]/40 text-[#05A847] opacity-80 cursor-default'
                          : isShaking
                          ? 'bg-rose-50 border-rose-400 text-rose-700 animate-shake'
                          : isSelected
                          ? 'bg-[#18181B] border-[#18181B] border-b-[4px] text-white shadow-sm ring-2 ring-[#06C755]/40'
                          : 'bg-white border-[#E7E1D4] border-b-[4px] text-[#18181B] hover:border-[#06C755]/60 active:translate-y-[1px] shadow-xs'
                      }`}
                    >
                      <span className="line-clamp-2 leading-tight">{item.text}</span>
                      {isMatched && <CheckCircle2 className="w-4 h-4 text-[#06C755] shrink-0" />}
                    </button>
                  );
                })}
              </div>

              {/* Meanings Column (Right) */}
              <div className="space-y-2">
                <div className="text-[11px] font-bold tracking-wide uppercase text-[#71717A] px-1">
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
                          ? 'bg-[#06C755]/10 border-[#06C755]/40 text-[#05A847] opacity-80 cursor-default'
                          : isShaking
                          ? 'bg-rose-50 border-rose-400 text-rose-700 animate-shake'
                          : isSelected
                          ? 'bg-[#18181B] border-[#18181B] border-b-[4px] text-white shadow-sm ring-2 ring-[#06C755]/40 font-medium'
                          : 'bg-white border-[#E7E1D4] border-b-[4px] text-[#27272A] hover:border-[#06C755]/60 active:translate-y-[1px] shadow-xs'
                      }`}
                    >
                      <span className="line-clamp-3 leading-snug">{item.text}</span>
                      {isMatched && <CheckCircle2 className="w-4 h-4 text-[#06C755] shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* STAGE 2: Boss Challenges (Unlocked after matching complete) */}
        {playTab === 'matching' && isStage1Finished && challenges.length > 0 && (
          <div className="bg-white rounded-2xl p-4.5 border border-[#E7E1D4] shadow-xs space-y-4 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between pb-2 border-b border-[#E7E1D4]">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-[#F59E0B]/15 text-[#B45309] flex items-center justify-center font-bold text-xs">
                  <Trophy className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-xs font-bold text-[#18181B]">ด่าน 2: ทายโจทย์สถานการณ์จริง</h3>
                  <span className="text-[10px] text-[#71717A]">
                    ข้อที่ {challengeIndex + 1} จาก {totalChallenges}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-1 text-[11px] font-bold text-[#B45309]">
                <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                <span>{challengeScore}/{totalChallenges} คะแนน</span>
              </div>
            </div>

            {currentChallenge && (
              <div className="space-y-3">
                <p className="text-xs font-bold text-[#18181B] leading-relaxed">
                  {currentChallenge.scenario}
                </p>

                <div className="space-y-2">
                  {currentChallenge.options.map((optText, optIdx) => {
                    const selected = selectedOptions[challengeIndex];
                    const isPicked = selected === optIdx;
                    const isAnswered = selected !== undefined;
                    const isCorrect = optIdx === currentChallenge.correctIndex;

                    let btnClass = 'bg-[#FAF8F5] border-[#E7E1D4] text-[#18181B] hover:border-[#18181B]/40';
                    if (isAnswered) {
                      if (isCorrect) {
                        btnClass = 'bg-[#06C755]/15 border-[#06C755] text-[#05A847] font-bold';
                      } else if (isPicked) {
                        btnClass = 'bg-rose-50 border-rose-400 text-rose-700 font-bold';
                      } else {
                        btnClass = 'bg-[#FAF8F5]/60 border-[#E7E1D4]/60 text-[#71717A] opacity-60';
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
                          <CheckCircle2 className="w-4 h-4 text-[#06C755] shrink-0" />
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Explanation feedback */}
                {selectedOptions[challengeIndex] !== undefined && (
                  <div className="p-3 rounded-xl bg-[#FAF8F5] border border-[#E7E1D4] text-xs space-y-1 animate-in fade-in">
                    <span className="text-[10px] font-bold text-[#71717A] uppercase tracking-wider block">
                      เฉลยและคำอธิบาย
                    </span>
                    <p className="text-xs text-[#27272A] leading-relaxed">
                      {currentChallenge.explanation}
                    </p>

                    {challengeIndex < totalChallenges - 1 && (
                      <div className="pt-2 flex justify-end">
                        <button
                          type="button"
                          onClick={() => setChallengeIndex((prev) => prev + 1)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#18181B] text-white text-[11px] font-bold hover:bg-[#27272A] cursor-pointer"
                        >
                          <span>ข้อถัดไป</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Completion Card & Next Step */}
        {playTab === 'matching' && isStage1Finished && isStage2Finished ? (
          <div className="bg-[#06C755]/10 border border-[#06C755]/30 rounded-2xl p-4.5 space-y-3.5 shadow-xs animate-in fade-in zoom-in-95 duration-200">
            <StarCharacter
              mood="celebrate"
              size="sm"
              speech={cheerText}
            />
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[10px] font-bold text-[#05A847] bg-white border border-[#06C755]/30 px-2.5 py-0.5 rounded-full">
                คะแนนรวม: {score}
              </span>
              <span className="text-[10px] font-bold text-[#92400E] bg-[#F59E0B]/20 px-2.5 py-0.5 rounded-full">
                ถูกต่อเนื่องสูงสุด: x{Math.max(1, maxStreak)}
              </span>
              <span className="text-[10px] font-bold text-[#18181B] bg-white border border-[#E7E1D4] px-2.5 py-0.5 rounded-full">
                แม่นยำ {Math.round((totalPairs / Math.max(totalPairs, totalPairs + mistakes)) * 100)}%
              </span>
            </div>

            <div className="pt-1 border-t border-[#06C755]/20 flex items-center gap-2">
              <Link
                href="/proof"
                className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-[#18181B] text-white py-3 px-4 text-xs font-bold hover:bg-[#27272A] transition-all cursor-pointer shadow-sm"
              >
                <span>ไปเขียนสรุป 1 บรรทัดรับการ์ดสรุปการเรียน</span>
                <ArrowRight className="w-4 h-4 text-[#06C755]" />
              </Link>
            </div>
          </div>
        ) : null}

        <MissionSourcesCard mission={mission} />
      </div>
    </AppShell>
  );
}