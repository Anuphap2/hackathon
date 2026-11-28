'use client';

import React, { useEffect, useState, useMemo } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Sparkles,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  RotateCcw,
  Clock,
  Layers,
  HeartHandshake,
  ExternalLink,
  ShieldCheck,
} from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { loadActiveMission, saveActiveMission, initLiff, getStoredUserHash } from '@/lib/liff-client';
import { generateMission, getActiveMission, type MatchPair, type MissionTagPayload } from '@/lib/api';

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

    // Deterministic/light shuffle
    setTermItems([...terms].sort(() => Math.random() - 0.5));
    setMeaningItems([...meanings].sort(() => Math.random() - 0.5));
    setMatchedPairIds([]);
    setSelectedTermId(null);
    setSelectedMeaningId(null);
    setShakeTermId(null);
    setShakeMeaningId(null);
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
    } else {
      // Mismatch: trigger shake and reset selection
      setShakeTermId(term.id);
      setShakeMeaningId(meaning.id);
      setTimeout(() => {
        setShakeTermId(null);
        setShakeMeaningId(null);
        setSelectedTermId(null);
        setSelectedMeaningId(null);
      }, 700);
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
  const isFinished = totalPairs > 0 && completedCount === totalPairs;

  if (!mission) {
    return (
      <AppShell title="ภารกิจจับคู่คำศัพท์" backHref="/mission">
        <div className="space-y-6 pt-6">
          <div className="bg-white rounded-2xl p-6 border border-[#E7E1D4] text-center shadow-xs">
            <div className="w-12 h-12 rounded-2xl bg-[#06C755]/15 text-[#06C755] flex items-center justify-center mx-auto mb-3">
              <Layers className="w-6 h-6" />
            </div>
            <h2 className="text-base font-bold text-[#18181B] mb-1">
              ยังไม่มีภารกิจที่กำลังเล่นอยู่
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
                <span>โหลดภารกิจตัวอย่าง (AI Prompting)</span>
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
  const cheerText =
    mission.tags?.['[[CHARACTER_CHEER]]'] || 'ยอดเยี่ยมมาก! คุณจับคู่คำศัพท์และเข้าใจแก่นสำคัญได้ครบแล้ว';

  return (
    <AppShell title={topicTitle} subtitle={topicSubtitle} backHref="/mission">
      <div className="space-y-4">
        {/* Mission Info Bar */}
        <div className="bg-white rounded-2xl p-4 border border-[#E7E1D4] shadow-xs">
          <div className="flex items-center justify-between text-xs text-[#71717A] mb-1.5">
            <span className="font-semibold text-[#18181B]">โหมดจับคู่ 4 คู่ความหมาย</span>
            <span className="inline-flex items-center gap-1 font-medium bg-[#FAF8F5] px-2 py-0.5 rounded-md border border-[#E7E1D4]">
              <Clock className="w-3 h-3 text-[#F59E0B]" />
              {estimatedMin} นาที
            </span>
          </div>
          <h1 className="text-sm font-bold text-[#18181B] leading-snug">{topicTitle}</h1>
          {topicSubtitle && (
            <p className="text-xs text-[#71717A] mt-1 leading-relaxed">{topicSubtitle}</p>
          )}

          {/* Progress Bar */}
          <div className="mt-3">
            <div className="flex items-center justify-between text-[11px] mb-1">
              <span className="text-[#71717A] font-medium">ความคืบหน้าการจับคู่</span>
              <span className="font-bold text-[#06C755]">
                {completedCount} / {totalPairs} คู่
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

        {/* Guidance Prompt */}
        {!isFinished && (
          <div className="bg-[#FAF8F5] border border-[#E7E1D4] rounded-xl px-3.5 py-2 text-xs text-[#71717A] flex items-center justify-between">
            <span>แตะคำศัพท์ซ้าย แล้วแตะคำอธิบายขวาที่ตรงกัน</span>
            <button
              type="button"
              onClick={() => setupGame(pairs)}
              title="เริ่มสลับใหม่"
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#18181B] hover:text-[#06C755] cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>สับเปลี่ยน</span>
            </button>
          </div>
        )}

        {/* Interactive Game Arena */}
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
                      ? 'bg-rose-50 border-rose-400 text-rose-700 animate-bounce'
                      : isSelected
                      ? 'bg-[#18181B] border-[#18181B] text-white shadow-sm ring-2 ring-[#06C755]/40'
                      : 'bg-white border-[#E7E1D4] text-[#18181B] hover:border-[#18181B]/40 shadow-xs'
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
                      ? 'bg-rose-50 border-rose-400 text-rose-700 animate-bounce'
                      : isSelected
                      ? 'bg-[#18181B] border-[#18181B] text-white shadow-sm ring-2 ring-[#06C755]/40 font-medium'
                      : 'bg-white border-[#E7E1D4] text-[#27272A] hover:border-[#18181B]/40 shadow-xs'
                  }`}
                >
                  <span className="line-clamp-3 leading-snug">{item.text}</span>
                  {isMatched && <CheckCircle2 className="w-4 h-4 text-[#06C755] shrink-0" />}
                </button>
              );
            })}
          </div>
        </div>

        {/* Completion Card & Next Step */}
        {isFinished ? (
          <div className="bg-[#06C755]/10 border border-[#06C755]/30 rounded-2xl p-4.5 space-y-3.5 shadow-xs animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-[#06C755] text-white flex items-center justify-center shrink-0 shadow-xs">
                <HeartHandshake className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h3 className="text-xs font-bold text-[#05A847]">สำเร็จภารกิจจับคู่ครบ 4 คู่!</h3>
                <p className="text-xs text-[#18181B] mt-0.5 leading-relaxed">{cheerText}</p>
              </div>
            </div>

            <div className="pt-1 border-t border-[#06C755]/20 flex items-center gap-2">
              <Link
                href="/proof"
                className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-[#18181B] text-white py-3 px-4 text-xs font-bold hover:bg-[#27272A] transition-all cursor-pointer shadow-sm"
              >
                <span>ไปสรุป 1 บรรทัดรับ Skill Proof</span>
                <ArrowRight className="w-4 h-4 text-[#06C755]" />
              </Link>
            </div>
          </div>
        ) : (
          <div className="text-center pt-2">
            <p className="text-[11px] text-[#71717A]">
              จับคู่ถูกครบทั้ง 4 คู่เพื่อปลดล็อกการสร้าง Verified Micro-Artifact
            </p>
          </div>
        )}

        {/* Verified Grounded Source & Crew Trace */}
        {(mission.sources?.length || mission.tags?.['[[SOURCE_URL]]']) && (
          <div className="bg-white rounded-2xl p-3.5 border border-[#E7E1D4] shadow-xs space-y-2 mt-2">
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
      </div>
    </AppShell>
  );
}