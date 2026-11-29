'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  CheckCircle2,
  Flag,
  Gamepad2,
  HelpCircle,
  Lightbulb,
  Lock,
  RotateCcw,
  Sparkles,
  Timer,
  Trophy,
  XCircle,
} from 'lucide-react';
import { StarCharacter, type StarMood } from '@/components/StarCharacter';
import type { MissionTagPayload } from '@/lib/api';
import {
  loadActiveLevelContext,
  markLevelPassed,
  type ActiveLevelContext,
} from '@/lib/level-progress';
import { playSfx } from '@/lib/sfx-client';

export type ChallengeGameId = 'hangman' | 'memory' | 'timed-quiz';

interface LevelChallengeGateProps {
  mission: MissionTagPayload;
  defaultGame?: ChallengeGameId;
  proofHref?: string;
  roadmapStep?: number;
  roadmapTopicTitle?: string;
  roadmapStepTitle?: string;
}

interface LessonPair {
  id: string;
  term: string;
  meaning: string;
}

interface WordPuzzleData {
  answer: string;
  clusters: string[];
  hint: string;
  category: string;
  pool: string[];
}

interface TimedQuestion {
  id: string;
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  hint: string;
}

const PASS_THRESHOLD_PCT = 60;

const GAME_TABS: Array<{
  id: ChallengeGameId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'hangman', label: '1. ทายคำแฮงแมน', icon: HelpCircle },
  { id: 'memory', label: '2. จับคู่ความจำ', icon: Gamepad2 },
  { id: 'timed-quiz', label: '3. ควิซจับเวลา', icon: Timer },
];

function shuffleWithSeed<T>(items: T[], seedStr: string): T[] {
  const arr = [...items];
  let seed = 0;
  for (let i = 0; i < seedStr.length; i += 1) {
    seed = (seed * 31 + seedStr.charCodeAt(i)) >>> 0;
  }
  for (let i = arr.length - 1; i > 0; i -= 1) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const j = seed % (i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function splitGraphemes(text: string): string[] {
  const cleaned = text.replace(/\s+/g, '').trim();
  if (typeof Intl !== 'undefined' && 'Segmenter' in Intl) {
    const seg = new Intl.Segmenter('th', { granularity: 'grapheme' });
    return Array.from(seg.segment(cleaned), (s) => s.segment);
  }
  return Array.from(cleaned);
}

function extractChallengeData(mission: MissionTagPayload): {
  pairs: LessonPair[];
  wordPuzzle: WordPuzzleData;
  timedQuestions: TimedQuestion[];
} {
  const tags = mission.tags;
  const topicTitle = tags['[[TOPIC_TITLE]]'] || 'บทเรียน 3 นาที';
  const subtitle = tags['[[TOPIC_SUBTITLE]]'] || '';

  // 1. Extract real lesson pairs
  const rawPairs: LessonPair[] = [];
  const matchPairs = [
    tags['[[MATCH_PAIR_1]]'],
    tags['[[MATCH_PAIR_2]]'],
    tags['[[MATCH_PAIR_3]]'],
    tags['[[MATCH_PAIR_4]]'],
  ].filter((p): p is NonNullable<typeof p> => Boolean(p));

  for (const p of matchPairs) {
    rawPairs.push({ id: p.id, term: p.term, meaning: p.meaning });
  }

  if (rawPairs.length < 3 && tags['[[VISUAL_DIAGRAM]]']?.nodes?.length) {
    for (const node of tags['[[VISUAL_DIAGRAM]]'].nodes) {
      if (rawPairs.length >= 4) break;
      rawPairs.push({ id: `vd_${node.id}`, term: node.label, meaning: node.detail });
    }
  }

  if (rawPairs.length < 3 && tags['[[ANIMATION_STEPS]]']?.length) {
    for (const step of tags['[[ANIMATION_STEPS]]']) {
      if (rawPairs.length >= 4) break;
      rawPairs.push({ id: `as_${step.step}`, term: step.title, meaning: step.caption });
    }
  }

  if (rawPairs.length < 3 && tags['[[AUDIO_SCRIPT]]']?.segments?.length) {
    tags['[[AUDIO_SCRIPT]]'].segments.forEach((seg, idx) => {
      if (rawPairs.length >= 4) return;
      rawPairs.push({
        id: `au_${idx}`,
        term: seg.keyWord || `ประเด็น ${idx + 1}`,
        meaning: seg.text,
      });
    });
  }

  if (rawPairs.length < 3 && tags['[[CHEAT_SHEET]]']) {
    const cs = tags['[[CHEAT_SHEET]]'];
    [cs.line1, cs.line2, cs.line3].filter(Boolean).forEach((line, idx) => {
      if (rawPairs.length >= 4) return;
      const parts = line.split(/[:：-]/);
      const term =
        parts.length >= 2 && parts[0].trim().length <= 36
          ? parts[0].replace(/^\d+\.\s*/, '').trim()
          : `แก่นข้อ ${idx + 1}`;
      const meaning = parts.length >= 2 ? parts.slice(1).join(':').trim() : line.trim();
      rawPairs.push({ id: `cs_${idx}`, term, meaning });
    });
  }

  if (rawPairs.length < 3 && tags['[[VISUAL_PRESET]]']?.takeaways?.length) {
    tags['[[VISUAL_PRESET]]'].takeaways.forEach((t, idx) => {
      if (rawPairs.length >= 4) return;
      const parts = t.split(/[:：]/);
      rawPairs.push({
        id: `vp_${idx}`,
        term: parts.length >= 2 ? parts[0].trim() : `ข้อสังเกต ${idx + 1}`,
        meaning: parts.length >= 2 ? parts.slice(1).join(':').trim() : t,
      });
    });
  }

  while (rawPairs.length < 3) {
    const idx = rawPairs.length + 1;
    rawPairs.push({
      id: `fb_${idx}`,
      term: `ประเด็นที่ ${idx}`,
      meaning: subtitle || topicTitle,
    });
  }

  const pairs = rawPairs.slice(0, 4);

  // 2. Word Guess / Hangman puzzle
  const candidates: Array<{ word: string; hint: string }> = [];
  for (const p of pairs) {
    const eng = p.term.match(/[A-Za-z]{4,9}/);
    if (eng) {
      candidates.push({ word: eng[0].toUpperCase(), hint: p.meaning });
    }
    const thaiClean = p.term
      .replace(/\([^)]*\)/g, '')
      .replace(/[^ก-๙]/g, '')
      .trim();
    const clusters = splitGraphemes(thaiClean);
    if (clusters.length >= 3 && clusters.length <= 8) {
      candidates.push({ word: thaiClean, hint: p.meaning });
    }
  }
  const chosen = candidates[0] ?? {
    word: 'SPARK',
    hint: subtitle || `คำสำคัญของบทเรียน ${topicTitle}`,
  };
  const clusters = splitGraphemes(chosen.word);
  const isEng = /^[A-Z]+$/.test(chosen.word);
  const decoyPool = isEng
    ? ['A', 'E', 'I', 'O', 'R', 'S', 'T', 'N', 'L', 'P', 'K', 'M']
    : ['ก', 'ข', 'ค', 'ง', 'จ', 'ต', 'น', 'ป', 'ม', 'ร', 'ล', 'ส', 'ห', 'อ'];
  const uniqueTarget = Array.from(new Set(clusters));
  const decoys = decoyPool
    .filter((d) => !uniqueTarget.includes(d))
    .slice(0, Math.max(4, 10 - uniqueTarget.length));

  const wordPuzzle: WordPuzzleData = {
    answer: chosen.word,
    clusters,
    hint: chosen.hint,
    category: topicTitle.slice(0, 42),
    pool: shuffleWithSeed([...uniqueTarget, ...decoys], mission.missionId + chosen.word),
  };

  // 3. Timed Recall Quiz (3 questions with hints)
  const timedQuestions: TimedQuestion[] = [];
  if (tags['[[GAME_CHALLENGES]]'] && tags['[[GAME_CHALLENGES]]'].length > 0) {
    tags['[[GAME_CHALLENGES]]'].slice(0, 3).forEach((gc, idx) => {
      timedQuestions.push({
        id: gc.id || `tq_gc_${idx}`,
        prompt: gc.scenario,
        options: gc.options,
        correctIndex: gc.correctIndex,
        explanation: gc.explanation,
        hint: `สังเกตคำตอบที่ตรงกับหลักการ: ${gc.explanation.slice(0, 58)}...`,
      });
    });
  }
  for (let i = 0; i < pairs.length && timedQuestions.length < 3; i += 1) {
    const p = pairs[i];
    const distractors = pairs
      .filter((other) => other.id !== p.id)
      .slice(0, 2)
      .map((other) => other.meaning);
    while (distractors.length < 2) {
      distractors.push('ไม่เกี่ยวข้องกับเนื้อหาของบทเรียนนี้');
    }
    const opts = shuffleWithSeed(
      [p.meaning, ...distractors],
      mission.missionId + `tq_${i}`
    );
    timedQuestions.push({
      id: `tq_pair_${i}`,
      prompt: `ข้อใดอธิบายความหมายของ "${p.term}" ได้ถูกต้องที่สุด?`,
      options: opts,
      correctIndex: opts.indexOf(p.meaning),
      explanation: `${p.term}: ${p.meaning}`,
      hint: `คำตอบที่ถูกขึ้นต้นด้วย "${p.meaning.slice(0, 24)}..."`,
    });
  }

  return { pairs, wordPuzzle, timedQuestions };
}

/* ============================================================================
   GAME 1: HANGMAN / WORD GUESS WITH HINT & MASCOT REACTIONS
   ============================================================================ */
function HangmanChallenge({
  puzzle,
  onReact,
  onComplete,
}: {
  puzzle: WordPuzzleData;
  onReact: (mood: StarMood, speech: string) => void;
  onComplete: (passed: boolean, scorePct: number) => void;
}) {
  const maxLives = 5;
  const [guessed, setGuessed] = useState<string[]>([]);
  const [showTextHint, setShowTextHint] = useState(false);
  const [hintsUsed, setHintsUsed] = useState(0);

  const wrongCount = guessed.filter((ch) => !puzzle.clusters.includes(ch)).length;
  const livesLeft = Math.max(0, maxLives - wrongCount);
  const solved = puzzle.clusters.every((ch) => guessed.includes(ch));
  const failed = livesLeft === 0 && !solved;

  const handleGuess = (ch: string) => {
    if (guessed.includes(ch) || solved || failed) return;
    const next = [...guessed, ch];
    setGuessed(next);

    if (puzzle.clusters.includes(ch)) {
      const nowSolved = puzzle.clusters.every((c) => next.includes(c));
      if (nowSolved) {
        const pct = Math.max(60, Math.round((livesLeft / maxLives) * 100) - hintsUsed * 5);
        playSfx('celebrate');
        onReact('celebrate', `เย้!! ทายคำว่า "${puzzle.answer}" ถูกแล้ว เก่งสุดๆ เลย! 🎉`);
        onComplete(pct >= PASS_THRESHOLD_PCT, pct);
      } else {
        playSfx('correct');
        onReact('celebrate', `ถูกต้อง! มีตัว "${ch}" อยู่ในคำนี้ด้วย ไปต่อเลย! ✨`);
      }
    } else {
      const nextLives = Math.max(0, maxLives - (wrongCount + 1));
      playSfx('wrong');
      if (nextLives === 0) {
        onReact(
          'encourage',
          `ไม่เป็นไรนะ! คำตอบคือ "${puzzle.answer}" กดลองแก้มืออีกรอบได้เลย น้องดาวเชียร์อยู่ 💛`
        );
        onComplete(false, 20);
      } else {
        onReact(
          'encourage',
          `อุ๊ย ยังไม่มีตัว "${ch}" นะ ไม่เป็นไร! เหลืออีก ${nextLives} หัวใจ กด 💡 ดูคำใบ้ได้นะ`
        );
      }
    }
  };

  const handleHint = () => {
    if (solved || failed) return;
    playSfx('step');
    if (!showTextHint) {
      setShowTextHint(true);
      setHintsUsed((h) => h + 1);
      onReact('thinking', 'เปิดคำใบ้ให้แล้วนะ ลองอ่านความหมายแล้วทายตัวอักษรดูสิ!');
      return;
    }
    const unrevealed = puzzle.clusters.find((c) => !guessed.includes(c));
    if (unrevealed) {
      setHintsUsed((h) => h + 1);
      const next = [...guessed, unrevealed];
      setGuessed(next);
      const nowSolved = puzzle.clusters.every((c) => next.includes(c));
      if (nowSolved) {
        const pct = Math.max(60, Math.round((livesLeft / maxLives) * 100) - 10);
        playSfx('celebrate');
        onReact('celebrate', `เฉลยครบแล้ว! คำตอบคือ "${puzzle.answer}" 🎉`);
        onComplete(pct >= PASS_THRESHOLD_PCT, pct);
      } else {
        onReact('thinking', `น้องดาวแอบเปิดตัว "${unrevealed}" ให้แล้วนะ ลองเติมตัวที่เหลือเลย!`);
      }
    }
  };

  const reset = () => {
    setGuessed([]);
    setShowTextHint(false);
    setHintsUsed(0);
    onReact('thinking', 'มาเริ่มทายคำกันใหม่นะ! กดปุ่ม 💡 ขอคำใบ้ได้ทุกเมื่อเลย');
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="font-bold text-[#3A00F8]">
          {'❤️'.repeat(livesLeft)}
          {'🤍'.repeat(maxLives - livesLeft)}
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            data-sfx="none"
            disabled={solved || failed}
            onClick={handleHint}
            className="inline-flex items-center gap-1 rounded-full bg-[#FFF9D6] border border-[#F3DF7C] px-2.5 py-1 text-[11px] font-bold text-[#1E1642] hover:bg-[#FFF839] disabled:opacity-40 cursor-pointer"
          >
            <Lightbulb className="w-3.5 h-3.5 text-[#D97706]" />
            <span>{showTextHint ? 'ใบ้เปิด 1 ตัว' : 'ขอคำใบ้'}</span>
          </button>
          <button
            type="button"
            onClick={reset}
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#5A5478] hover:text-[#3A00F8] cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
            เริ่มใหม่
          </button>
        </div>
      </div>

      <p className="text-[11px] font-semibold text-[#5A5478]">
        หมวดหมู่: <strong className="text-[#1E1642]">{puzzle.category}</strong>
      </p>

      {showTextHint && (
        <div className="rounded-xl bg-[#FFF9D6] border border-[#F3DF7C] p-2.5 text-xs text-[#1E1642]">
          <strong className="text-[#3A00F8]">💡 คำใบ้: </strong>
          {puzzle.hint}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-center gap-1.5 py-2">
        {puzzle.clusters.map((ch, idx) => {
          const revealed = guessed.includes(ch) || failed;
          return (
            <span
              key={`${ch}_${idx}`}
              className={`min-w-[34px] h-10 px-2 rounded-xl border-2 flex items-center justify-center text-sm font-extrabold transition-all ${
                revealed
                  ? solved
                    ? 'bg-[#FFF839] border-[#3A00F8] text-[#1E1642]'
                    : 'bg-white border-[#3A00F8] text-[#3A00F8]'
                  : 'bg-[#F8F6FF] border-[#D5CDF8] text-transparent'
              }`}
            >
              {revealed ? ch : '_'}
            </span>
          );
        })}
      </div>

      <div className="flex flex-wrap justify-center gap-1.5">
        {puzzle.pool.map((ch) => {
          const used = guessed.includes(ch);
          const isHit = used && puzzle.clusters.includes(ch);
          return (
            <button
              key={ch}
              type="button"
              data-sfx="none"
              disabled={used || solved || failed}
              onClick={() => handleGuess(ch)}
              className={`min-w-[38px] h-9 px-2.5 rounded-xl border-2 text-xs font-extrabold transition-all cursor-pointer disabled:cursor-default ${
                isHit
                  ? 'bg-[#3A00F8] border-[#2400A8] text-white'
                  : used
                    ? 'bg-zinc-100 border-zinc-200 text-zinc-400 line-through'
                    : 'bg-white border-[#DCD4FF] text-[#1E1642] hover:border-[#3A00F8]'
              }`}
            >
              {ch}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* ============================================================================
   GAME 2: MEMORY / MATCHING GAME WITH HINT & MASCOT REACTIONS
   ============================================================================ */
function MemoryChallenge({
  pairs,
  seed,
  onReact,
  onComplete,
}: {
  pairs: LessonPair[];
  seed: string;
  onReact: (mood: StarMood, speech: string) => void;
  onComplete: (passed: boolean, scorePct: number) => void;
}) {
  const deck = useMemo(() => {
    const activePairs = pairs.slice(0, 3);
    const cards = activePairs.flatMap((p) => [
      { uid: `${p.id}_term`, pairId: p.id, kind: 'คำศัพท์', text: p.term },
      { uid: `${p.id}_mean`, pairId: p.id, kind: 'ความหมาย', text: p.meaning },
    ]);
    return shuffleWithSeed(cards, seed + 'mem_gate');
  }, [pairs, seed]);

  const [flipped, setFlipped] = useState<string[]>([]);
  const [matched, setMatched] = useState<string[]>([]);
  const [moves, setMoves] = useState(0);
  const [locked, setLocked] = useState(false);
  const [hintPairId, setHintPairId] = useState<string | null>(null);

  const totalPairs = deck.length / 2;

  const handleFlip = (uid: string, pairId: string) => {
    if (locked || flipped.includes(uid) || matched.includes(pairId)) return;
    playSfx('pop');
    const nextFlipped = [...flipped, uid];
    setFlipped(nextFlipped);

    if (nextFlipped.length === 2) {
      const nextMoves = moves + 1;
      setMoves(nextMoves);
      const first = deck.find((c) => c.uid === nextFlipped[0]);
      const second = deck.find((c) => c.uid === nextFlipped[1]);
      if (first && second && first.pairId === second.pairId) {
        const nextMatched = [...matched, first.pairId];
        setMatched(nextMatched);
        setFlipped([]);
        setHintPairId(null);

        if (nextMatched.length === totalPairs) {
          // 3-5 moves = 100%, 6 moves = 85%, 7 moves = 70%, 8 moves = 60%, >8 moves = <60%
          const pct = Math.max(30, Math.min(100, 100 - Math.max(0, nextMoves - 4) * 12));
          if (pct >= PASS_THRESHOLD_PCT) {
            playSfx('celebrate');
            onReact(
              'celebrate',
              `จับคู่ครบใน ${nextMoves} ครั้ง (${pct}%) สุดยอดเลย! พร้อมไปด่านถัดไปแล้ว 🎉`
            );
            onComplete(true, pct);
          } else {
            playSfx('wrong');
            onReact(
              'encourage',
              `จับคู่ครบแล้วแต่เปิดไป ${nextMoves} ครั้ง (${pct}%) ลองเล่นอีกรอบให้เปิดไม่เกิน 7 ครั้งนะ สู้ๆ! 💛`
            );
            onComplete(false, pct);
          }
        } else {
          playSfx('correct');
          onReact('celebrate', `จับคู่ถูกแล้ว! (${nextMatched.length}/${totalPairs} คู่) เก่งมาก ✨`);
        }
      } else {
        playSfx('wrong');
        onReact('encourage', 'ยังไม่ตรงคู่นะ ไม่เป็นไร! จำตำแหน่งไว้แล้วลองเปิดใหม่อีกที 💛');
        setLocked(true);
        window.setTimeout(() => {
          setFlipped([]);
          setLocked(false);
        }, 720);
      }
    }
  };

  const triggerHint = () => {
    const remaining = deck.find((c) => !matched.includes(c.pairId));
    if (!remaining) return;
    playSfx('step');
    setHintPairId(remaining.pairId);
    onReact('thinking', 'น้องดาวทำกรอบสีเหลืองใบ้คู่ที่ตรงกันให้แล้วนะ รีบแตะเปิดเลย! 💡');
    window.setTimeout(() => setHintPairId(null), 2000);
  };

  const reset = () => {
    setFlipped([]);
    setMatched([]);
    setMoves(0);
    setLocked(false);
    setHintPairId(null);
    onReact('thinking', 'มาเริ่มจับคู่ไพ่ความจำกันใหม่นะ! ลองเปิดไพ่ 2 ใบที่คู่กันเลย');
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="font-bold text-[#3A00F8]">
          ได้ {matched.length}/{totalPairs} คู่ · เปิด {moves} ครั้ง
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            data-sfx="none"
            disabled={matched.length === totalPairs}
            onClick={triggerHint}
            className="inline-flex items-center gap-1 rounded-full bg-[#FFF9D6] border border-[#F3DF7C] px-2.5 py-1 text-[11px] font-bold text-[#1E1642] hover:bg-[#FFF839] disabled:opacity-40 cursor-pointer"
          >
            <Lightbulb className="w-3.5 h-3.5 text-[#D97706]" />
            <span>ขอคำใบ้</span>
          </button>
          <button
            type="button"
            onClick={reset}
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#5A5478] hover:text-[#3A00F8] cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
            เริ่มใหม่
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        {deck.map((card) => {
          const isOpen = flipped.includes(card.uid) || matched.includes(card.pairId);
          const isDone = matched.includes(card.pairId);
          const isHinted = hintPairId === card.pairId && !isDone;
          return (
            <button
              key={card.uid}
              type="button"
              data-sfx="none"
              onClick={() => handleFlip(card.uid, card.pairId)}
              className={`min-h-[84px] rounded-2xl border-2 p-2.5 text-left transition-all cursor-pointer flex flex-col justify-center ${
                isDone
                  ? 'bg-[#EBE5FF] border-[#3A00F8] text-[#1E1642]'
                  : isOpen
                    ? 'bg-[#FFF9D6] border-[#F4B624] text-[#1E1642]'
                    : isHinted
                      ? 'bg-[#3A00F8] border-[#FFF839] ring-4 ring-[#FFF839]/70 text-white items-center'
                      : 'bg-[#3A00F8] border-[#2400A8] text-white items-center shadow-[0_3px_0_#2400A8] active:translate-y-0.5'
              }`}
            >
              {isOpen ? (
                <>
                  <span className="text-[9px] font-extrabold text-[#3A00F8] mb-0.5">
                    {card.kind}
                  </span>
                  <span className="text-[11px] font-bold leading-snug line-clamp-3">
                    {card.text}
                  </span>
                </>
              ) : (
                <Sparkles className="w-6 h-6 text-[#FFF839]" />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* ============================================================================
   GAME 3: TIMED RECALL QUIZ WITH PER-QUESTION HINT & MASCOT REACTIONS
   ============================================================================ */
function TimedQuizChallenge({
  questions,
  onReact,
  onComplete,
}: {
  questions: TimedQuestion[];
  onReact: (mood: StarMood, speech: string) => void;
  onComplete: (passed: boolean, scorePct: number) => void;
}) {
  const SECONDS_PER_Q = 15;
  const [started, setStarted] = useState(false);
  const [qIdx, setQIdx] = useState(0);
  const [timeLeft, setTimeLeft] = useState(SECONDS_PER_Q);
  const [picked, setPicked] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [finished, setFinished] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [eliminatedIdx, setEliminatedIdx] = useState<number | null>(null);

  const current = questions[qIdx];

  useEffect(() => {
    if (!started || finished || picked !== null) return;
    if (timeLeft <= 0) {
      setPicked(-1);
      playSfx('wrong');
      onReact('encourage', 'หมดเวลาข้อนี้แล้ว! ไม่เป็นไรนะ อ่านเฉลยสั้นๆ แล้วลุยข้อต่อไปเลย 💛');
      return;
    }
    const timer = window.setTimeout(() => setTimeLeft((t) => t - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [started, finished, picked, timeLeft, onReact]);

  const startQuiz = () => {
    setStarted(true);
    setQIdx(0);
    setTimeLeft(SECONDS_PER_Q);
    setPicked(null);
    setScore(0);
    setFinished(false);
    setShowHint(false);
    setEliminatedIdx(null);
    playSfx('step');
    onReact('thinking', 'เริ่มจับเวลาแล้ว! ตั้งสติแล้วเลือกคำตอบที่ใช่ กด 💡 ขอคำใบ้ได้ทุกข้อนะ');
  };

  const handleHint = () => {
    if (!current || picked !== null || showHint) return;
    playSfx('step');
    setShowHint(true);
    // Eliminate 1 wrong option (50/50 helper)
    const wrongIdx = current.options.findIndex((_, idx) => idx !== current.correctIndex);
    if (wrongIdx >= 0) setEliminatedIdx(wrongIdx);
    onReact('thinking', 'น้องดาวตัดตัวเลือกผิดออกให้ 1 ข้อ พร้อมคำใบ้แล้วนะ! 💡');
  };

  const handleAnswer = (optIdx: number) => {
    if (picked !== null || !current) return;
    setPicked(optIdx);
    if (optIdx === current.correctIndex) {
      setScore((s) => s + 1);
      playSfx('correct');
      onReact('celebrate', 'ตอบถูกเป๊ะเลย!! ความจำดีมาก ✨');
    } else {
      playSfx('wrong');
      onReact('encourage', 'ข้อนี้ยังไม่ใช่นะ ไม่เป็นไรเลย! อ่านคำอธิบายด้านล่างแล้วไปต่อกัน 💛');
    }
  };

  const nextQuestion = () => {
    if (qIdx + 1 >= questions.length) {
      const pct = Math.round((score / Math.max(1, questions.length)) * 100);
      setFinished(true);
      if (pct >= PASS_THRESHOLD_PCT) {
        playSfx('celebrate');
        onReact('celebrate', `เย้!! ได้ ${score}/${questions.length} (${pct}%) ผ่านด่านนี้เรียบร้อย! 🎉`);
        onComplete(true, pct);
      } else {
        playSfx('wrong');
        onReact(
          'encourage',
          `ได้ ${score}/${questions.length} (${pct}%) ยังไม่ถึงเกณฑ์ 60% ไม่เป็นไรนะ กดแก้มืออีกรอบได้เลย 💛`
        );
        onComplete(false, pct);
      }
    } else {
      setQIdx((i) => i + 1);
      setPicked(null);
      setTimeLeft(SECONDS_PER_Q);
      setShowHint(false);
      setEliminatedIdx(null);
      playSfx('step');
      onReact('thinking', `มาต่อข้อ ${qIdx + 2}/${questions.length} กันเลย! คิดดีๆ นะ`);
    }
  };

  if (!started) {
    return (
      <div className="rounded-2xl bg-[#F3F0FF] border-2 border-[#DCD4FF] p-4 text-center space-y-3">
        <div className="w-11 h-11 rounded-2xl bg-[#3A00F8] text-[#FFF839] mx-auto flex items-center justify-center">
          <Timer className="w-5 h-5" />
        </div>
        <div className="space-y-0.5">
          <p className="text-sm font-extrabold text-[#1E1642]">
            ควิซจับเวลา ({questions.length} ข้อ · ข้อละ {SECONDS_PER_Q} วิ)
          </p>
          <p className="text-[11px] text-[#5A5478]">
            ต้องตอบถูกอย่างน้อย 60% เพื่อผ่านด่าน (มีปุ่ม 💡 Hint ช่วยตัดช้อยส์ทุกข้อ)
          </p>
        </div>
        <button
          type="button"
          data-sfx="none"
          onClick={startQuiz}
          className="w-full rounded-full bg-[#3A00F8] hover:bg-[#2B00C9] text-white py-3 text-xs font-extrabold shadow-[0_4px_0_#2400A8] cursor-pointer"
        >
          เริ่มควิซจับเวลาเลย!
        </button>
      </div>
    );
  }

  if (finished) {
    const pct = Math.round((score / Math.max(1, questions.length)) * 100);
    return (
      <div className="rounded-2xl bg-[#FFF9D6] border-2 border-[#F4B624] p-4 text-center space-y-2.5">
        <Trophy className="w-7 h-7 text-[#3A00F8] mx-auto" />
        <p className="text-sm font-extrabold text-[#1E1642]">
          คะแนนควิซจับเวลา: {score}/{questions.length} ({pct}%)
        </p>
        <button
          type="button"
          data-sfx="none"
          onClick={startQuiz}
          className="inline-flex items-center gap-1.5 rounded-full bg-white border-2 border-[#3A00F8] text-[#3A00F8] px-4 py-2 text-xs font-extrabold cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          เล่นอีกรอบ
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2 text-xs font-extrabold">
        <span className="text-[#3A00F8]">
          ข้อ {qIdx + 1}/{questions.length} · ถูก {score}
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            data-sfx="none"
            disabled={picked !== null || showHint}
            onClick={handleHint}
            className="inline-flex items-center gap-1 rounded-full bg-[#FFF9D6] border border-[#F3DF7C] px-2.5 py-0.5 text-[11px] font-bold text-[#1E1642] disabled:opacity-40 cursor-pointer"
          >
            <Lightbulb className="w-3 h-3 text-[#D97706]" />
            <span>Hint 50/50</span>
          </button>
          <span
            className={`px-2.5 py-0.5 rounded-full ${
              timeLeft <= 5 ? 'bg-rose-100 text-rose-700' : 'bg-[#EBE5FF] text-[#3A00F8]'
            }`}
          >
            ⏱ {timeLeft} วิ
          </span>
        </div>
      </div>

      <div className="h-2 w-full rounded-full bg-[#ECEAF4] overflow-hidden">
        <div
          className={`h-full transition-all duration-1000 ${
            timeLeft <= 5 ? 'bg-rose-500' : 'bg-[#3A00F8]'
          }`}
          style={{ width: `${(timeLeft / SECONDS_PER_Q) * 100}%` }}
        />
      </div>

      <p className="text-xs font-extrabold text-[#1E1642] leading-relaxed">
        {current.prompt}
      </p>

      {showHint && (
        <div className="rounded-xl bg-[#FFF9D6] border border-[#F3DF7C] p-2.5 text-[11px] text-[#1E1642]">
          <strong className="text-[#3A00F8]">💡 คำใบ้: </strong>
          {current.hint}
        </div>
      )}

      <div className="space-y-2">
        {current.options.map((opt, idx) => {
          const isEliminated = eliminatedIdx === idx && picked === null;
          const isPicked = picked === idx;
          const isRight = picked !== null && idx === current.correctIndex;
          return (
            <button
              key={`${current.id}_${idx}`}
              type="button"
              data-sfx="none"
              disabled={picked !== null || isEliminated}
              onClick={() => handleAnswer(idx)}
              className={`w-full rounded-xl border-2 p-3 text-left text-xs font-semibold transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                isEliminated
                  ? 'bg-zinc-100 border-zinc-200 text-zinc-400 line-through opacity-50 cursor-not-allowed'
                  : isRight
                    ? 'bg-[#EBE5FF] border-[#3A00F8] text-[#1E1642]'
                    : isPicked
                      ? 'bg-rose-50 border-rose-300 text-rose-700'
                      : 'bg-white border-[#E2DCFB] text-[#1E1642] hover:border-[#3A00F8]'
              }`}
            >
              <span className="leading-snug">{opt}</span>
              {isRight && <CheckCircle2 className="w-4 h-4 text-[#3A00F8] shrink-0" />}
              {isPicked && !isRight && <XCircle className="w-4 h-4 text-rose-500 shrink-0" />}
            </button>
          );
        })}
      </div>

      {picked !== null && (
        <div className="space-y-2">
          <div className="rounded-xl bg-[#F3F0FF] border border-[#DCD4FF] p-2.5 text-[11px] text-[#1E1642] leading-relaxed">
            {picked === -1 && <strong className="text-rose-600 block mb-0.5">หมดเวลา!</strong>}
            {current.explanation}
          </div>
          <button
            type="button"
            data-sfx="none"
            onClick={nextQuestion}
            className="w-full rounded-full bg-[#3A00F8] text-white py-2.5 text-xs font-extrabold cursor-pointer"
          >
            {qIdx + 1 >= questions.length ? 'สรุปคะแนนด่านนี้' : 'ข้อถัดไป ›'}
          </button>
        </div>
      )}
    </div>
  );
}

/* ============================================================================
   MAIN LEVEL CHALLENGE GATE (LEVEL INDICATOR + MASCOT + 3 GAMES + PASS GATE)
   ============================================================================ */
export function LevelChallengeGate({
  mission,
  defaultGame,
  proofHref = '/proof',
  roadmapStep,
  roadmapTopicTitle,
  roadmapStepTitle,
}: LevelChallengeGateProps) {
  const [levelCtx, setLevelCtx] = useState<ActiveLevelContext | null>(null);

  useEffect(() => {
    setLevelCtx(loadActiveLevelContext());
  }, [mission.missionId]);

  // Infer level number from explicit roadmapStep prop, active context, mission field, or title ("Lv.2 ...")
  const inferredLv = useMemo(() => {
    if (typeof roadmapStep === 'number' && roadmapStep >= 1) return roadmapStep;
    if (levelCtx?.step) return levelCtx.step;
    if (typeof mission.roadmapStep === 'number' && mission.roadmapStep >= 1) {
      return mission.roadmapStep;
    }
    const match = mission.tags?.['[[TOPIC_TITLE]]']?.match(/Lv\.?\s*(\d+)/i);
    return match ? Number(match[1]) : 1;
  }, [roadmapStep, levelCtx, mission.roadmapStep, mission.tags]);

  const totalSteps = levelCtx?.totalSteps ?? 4;
  const roadmapTitle =
    roadmapTopicTitle ||
    levelCtx?.roadmapTopicTitle ||
    mission.roadmapTopicTitle ||
    mission.tags?.['[[TOPIC_TITLE]]'] ||
    '';
  const stepLabelTitle =
    roadmapStepTitle ||
    levelCtx?.stepTitle ||
    mission.roadmapStepTitle ||
    '';

  const initialGame: ChallengeGameId = useMemo(() => {
    if (defaultGame) return defaultGame;
    const cycle: ChallengeGameId[] = ['hangman', 'memory', 'timed-quiz'];
    return cycle[(Math.max(1, inferredLv) - 1) % cycle.length];
  }, [defaultGame, inferredLv]);

  const [activeGame, setActiveGame] = useState<ChallengeGameId>(initialGame);
  const [mascotMood, setMascotMood] = useState<StarMood>('thinking');
  const [mascotSpeech, setMascotSpeech] = useState<string>(
    `กำลังลุย Lv.${inferredLv}/${totalSteps}! ผ่านมินิเกมให้ได้ ≥ ${PASS_THRESHOLD_PCT}% เพื่อปลดล็อกด่านถัดไปนะ`
  );
  const [hasInteracted, setHasInteracted] = useState(false);
  const [challengeResult, setChallengeResult] = useState<{
    passed: boolean;
    scorePct: number;
  } | null>(null);

  useEffect(() => {
    if (!hasInteracted) {
      setMascotSpeech(
        `กำลังลุย Lv.${inferredLv}/${totalSteps}! ผ่านมินิเกมให้ได้ ≥ ${PASS_THRESHOLD_PCT}% เพื่อปลดล็อกด่านถัดไปนะ`
      );
    }
  }, [inferredLv, totalSteps, hasInteracted]);

  const data = useMemo(() => extractChallengeData(mission), [mission]);

  const handleReact = (mood: StarMood, speech: string) => {
    setHasInteracted(true);
    setMascotMood(mood);
    setMascotSpeech(speech);
  };

  const handleComplete = (passed: boolean, scorePct: number) => {
    setHasInteracted(true);
    setChallengeResult({ passed, scorePct });
    if (passed && roadmapTitle) {
      markLevelPassed(roadmapTitle, inferredLv, scorePct);
    }
  };

  const isPassed = Boolean(challengeResult?.passed);

  return (
    <section
      aria-label="ภารกิจมินิเกมประจำด่าน"
      className="space-y-3.5"
    >
      {/* Current Level + Strictly Ascending Checkpoints Banner */}
      <div className="rounded-3xl bg-white border-2 border-[#E2DCFB] p-4 shadow-[0_4px_0_#E8E2FF] space-y-3.5">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2 min-w-0">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#3A00F8] text-white px-3 py-1 text-xs font-extrabold shadow-xs shrink-0">
              <Flag className="w-3.5 h-3.5 text-[#FFF839]" />
              <span>
                กำลังทำภารกิจ Lv.{inferredLv} / {totalSteps}
              </span>
            </span>
            {stepLabelTitle && (
              <span className="text-[11px] font-bold text-[#5A5478] truncate max-w-[140px]">
                {stepLabelTitle}
              </span>
            )}
          </div>

          {/* Ascending Checkpoint Dots 1 -> 4 */}
          <div className="flex items-center gap-1" aria-label="จุดเช็กพอยต์จากน้อยไปมาก">
            {Array.from({ length: totalSteps }, (_, idx) => {
              const lv = idx + 1;
              const done = lv < inferredLv || (lv === inferredLv && isPassed);
              const current = lv === inferredLv && !isPassed;
              return (
                <span
                  key={lv}
                  className={`w-6 h-6 rounded-full text-[10px] font-extrabold flex items-center justify-center border ${
                    done
                      ? 'bg-[#3A00F8] border-[#2400A8] text-[#FFF839]'
                      : current
                        ? 'bg-[#FFF839] border-[#3A00F8] text-[#3A00F8]'
                        : 'bg-[#F3F0FF] border-[#DCD4FF] text-[#8E88A8]'
                  }`}
                >
                  {done ? '✓' : lv}
                </span>
              );
            })}
          </div>
        </div>

        {/* Live Reactive Star Mascot */}
        <div className="rounded-2xl bg-[#F8F6FF] border border-[#E6E0FF] p-3">
          <StarCharacter mood={mascotMood} size="sm" speech={mascotSpeech} />
        </div>

        {/* 3 Mini-Game Selector */}
        <div className="grid grid-cols-3 gap-1.5">
          {GAME_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeGame === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setActiveGame(tab.id);
                  setMascotMood('thinking');
                  setMascotSpeech(
                    `มาลองโหมด "${tab.label}" กัน! ตอบให้ได้ ≥ ${PASS_THRESHOLD_PCT}% นะ กด 💡 ดูคำใบ้ได้ตลอด`
                  );
                }}
                className={`flex flex-col items-center justify-center gap-1 rounded-2xl py-2 px-1.5 text-[10px] font-extrabold transition-all cursor-pointer ${
                  active
                    ? 'bg-[#3A00F8] text-white shadow-[0_2px_0_#2400A8]'
                    : 'bg-[#F3F0FF] text-[#3B3363] hover:bg-[#E7E1FF]'
                }`}
              >
                <Icon className={`w-4 h-4 ${active ? 'text-[#FFF839]' : 'text-[#3A00F8]'}`} />
                <span className="truncate max-w-full">{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Active Mini-Game */}
        <div className="pt-1">
          {activeGame === 'hangman' && (
            <HangmanChallenge
              puzzle={data.wordPuzzle}
              onReact={handleReact}
              onComplete={handleComplete}
            />
          )}
          {activeGame === 'memory' && (
            <MemoryChallenge
              pairs={data.pairs}
              seed={mission.missionId}
              onReact={handleReact}
              onComplete={handleComplete}
            />
          )}
          {activeGame === 'timed-quiz' && (
            <TimedQuizChallenge
              questions={data.timedQuestions}
              onReact={handleReact}
              onComplete={handleComplete}
            />
          )}
        </div>
      </div>

      {/* Pass / Lock Gate CTA */}
      {challengeResult && !challengeResult.passed && (
        <div className="rounded-2xl bg-rose-50 border-2 border-rose-200 p-3.5 text-center space-y-1">
          <p className="text-xs font-extrabold text-rose-700">
            คะแนนได้ {challengeResult.scorePct}% (ยังไม่ถึงเกณฑ์ {PASS_THRESHOLD_PCT}%)
          </p>
          <p className="text-[11px] text-rose-600">
            ยังไม่สามารถผ่านไป Lv.{Math.min(totalSteps, inferredLv + 1)} ได้ กรุณากดเล่นมินิเกมอีกรอบนะ!
          </p>
        </div>
      )}

      {isPassed ? (
        <Link
          href={proofHref}
          className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#3A00F8] hover:bg-[#2B00C9] text-white py-3.5 px-5 text-xs font-extrabold shadow-[0_5px_0_#2400A8] transition-all min-h-[48px]"
        >
          <span>
            ผ่าน Lv.{inferredLv} แล้ว ({challengeResult?.scorePct}%) · บันทึกผลงาน & ปลดล็อกด่านถัดไป
          </span>
          <ArrowRight className="w-4 h-4 text-[#FFF839] shrink-0" />
        </Link>
      ) : (
        <button
          type="button"
          disabled
          aria-disabled="true"
          className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#E5E3F0] text-[#6E6887] py-3.5 px-5 text-xs font-extrabold cursor-not-allowed min-h-[48px]"
        >
          <Lock className="w-4 h-4 shrink-0" />
          <span>
            ผ่านมินิเกม Lv.{inferredLv} (≥ {PASS_THRESHOLD_PCT}%) เพื่อปลดล็อกด่านถัดไป
          </span>
        </button>
      )}
    </section>
  );
}
