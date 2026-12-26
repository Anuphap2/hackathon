'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Check,
  ChevronDown,
  Heart,
  Lightbulb,
  RotateCcw,
  Timer,
  X,
} from 'lucide-react';
import {
  PRIMARY_BUTTON,
  SECONDARY_BUTTON,
  TEXT_BUTTON,
} from '@/components/LessonStages';
import { StarCharacter, type StarMood } from '@/components/StarCharacter';
import type { MissionTagPayload } from '@/lib/api';
import {
  loadActiveLevelContext,
  markLevelPassed,
  type ActiveLevelContext,
} from '@/lib/level-progress';
import { playSfx } from '@/lib/sfx-client';
import { clipText, pickPuzzleWord, splitGraphemes } from '@/lib/word-puzzle';

export type ChallengeGameId = 'hangman' | 'memory' | 'timed-quiz';

interface LevelChallengeGateProps {
  mission: MissionTagPayload;
  defaultGame?: ChallengeGameId;
  proofHref?: string;
  roadmapStep?: number;
  roadmapTopicTitle?: string;
  /** False while the game stage is hidden, so the quiz clock waits. */
  active?: boolean;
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

interface GameProps {
  /** The learner already won a game, so the way on is the primary action. */
  gatePassed: boolean;
  onReact: (mood: StarMood, speech: string) => void;
  onComplete: (passed: boolean, scorePct: number) => void;
}

const PASS_THRESHOLD_PCT = 60;
const MAX_LIVES = 5;
const SECONDS_PER_QUESTION = 15;
const PASS_KEY_PREFIX = 'lesson_game_pass_';

const GAME_TABS: Array<{
  id: ChallengeGameId;
  label: string;
  intro: string;
}> = [
  { id: 'hangman', label: 'ทายคำ', intro: 'เลือกตัวอักษรทีละตัวให้ครบคำ แล้วไปเขียนสรุปกัน' },
  { id: 'memory', label: 'จับคู่', intro: 'เปิดไพ่ทีละสองใบ หาคำกับความหมายที่คู่กัน' },
  { id: 'timed-quiz', label: 'ตอบไว', intro: 'ตอบคำถามสั้นๆ ก่อนหมดเวลา ขอคำใบ้ได้ทุกข้อ' },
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

function extractChallengeData(mission: MissionTagPayload): {
  pairs: LessonPair[];
  wordPuzzle: WordPuzzleData | null;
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

  // 2. Word game: only when the lesson has a whole word to guess
  const picked = pickPuzzleWord(pairs);
  let wordPuzzle: WordPuzzleData | null = null;
  if (picked) {
    const clusters = splitGraphemes(picked.word);
    const decoyPool = /^[A-Z]+$/.test(picked.word)
      ? ['A', 'E', 'I', 'O', 'R', 'S', 'T', 'N', 'L', 'P', 'K', 'M']
      : ['ก', 'ข', 'ค', 'ง', 'จ', 'ต', 'น', 'ป', 'ม', 'ร', 'ล', 'ส', 'ห', 'อ'];
    const uniqueTarget = Array.from(new Set(clusters));
    const decoys = decoyPool
      .filter((letter) => !uniqueTarget.includes(letter))
      .slice(0, Math.max(4, 10 - uniqueTarget.length));
    wordPuzzle = {
      answer: picked.word,
      clusters,
      hint: picked.hint,
      pool: shuffleWithSeed([...uniqueTarget, ...decoys], mission.missionId + picked.word),
    };
  }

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
        hint: clipText(gc.explanation, 58),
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
      prompt: `"${p.term}" หมายถึงข้อใด`,
      options: opts,
      correctIndex: opts.indexOf(p.meaning),
      explanation: `${p.term}: ${p.meaning}`,
      hint: `คำตอบขึ้นต้นด้วย "${clipText(p.meaning, 24)}"`,
    });
  }

  return { pairs, wordPuzzle, timedQuestions };
}

function GameToolbar({ status, hintLabel, hintDisabled = false, onHint }: {
  status: React.ReactNode;
  hintLabel: string;
  hintDisabled?: boolean;
  onHint: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-2">
      <div className="text-[13px] font-semibold text-ink">{status}</div>
      <button type="button" data-sfx="none" disabled={hintDisabled} onClick={onHint} className={`${TEXT_BUTTON} -mr-3`}>
        <Lightbulb className="h-4 w-4" aria-hidden="true" />
        <span>{hintLabel}</span>
      </button>
    </div>
  );
}

function PlayAgainButton({ gatePassed, onClick }: { gatePassed: boolean; onClick: () => void }) {
  return (
    <div className="text-center">
      <button type="button" data-sfx="none" onClick={onClick} className={gatePassed ? TEXT_BUTTON : PRIMARY_BUTTON}>
        <RotateCcw className={gatePassed ? 'h-4 w-4' : 'h-5 w-5 shrink-0'} aria-hidden="true" />
        <span>เล่นอีกรอบ</span>
      </button>
    </div>
  );
}

function HintLine({ text }: { text: string }) {
  return (
    <p className="lesson-fade rounded-2xl bg-accent-tint px-4 py-3 text-[15px] leading-[1.65] text-ink">
      <strong className="font-semibold">คำใบ้: </strong>
      {text}
    </p>
  );
}

function WordGame({ puzzle, gatePassed, onReact, onComplete }: GameProps & { puzzle: WordPuzzleData }) {
  const [guessed, setGuessed] = useState<string[]>([]);
  const [showTextHint, setShowTextHint] = useState(false);
  const [hintsUsed, setHintsUsed] = useState(0);

  const wrongCount = guessed.filter((letter) => !puzzle.clusters.includes(letter)).length;
  const livesLeft = Math.max(0, MAX_LIVES - wrongCount);
  const solved = puzzle.clusters.every((letter) => guessed.includes(letter));
  const failed = livesLeft === 0 && !solved;

  const finishIfSolved = (nextGuessed: string[], hints: number): boolean => {
    if (!puzzle.clusters.every((letter) => nextGuessed.includes(letter))) return false;
    const pct = Math.max(PASS_THRESHOLD_PCT, Math.round((livesLeft / MAX_LIVES) * 100) - hints * 5);
    playSfx('celebrate');
    onReact('celebrate', `ครบคำแล้ว คำนี้คือ "${puzzle.answer}"`);
    onComplete(true, pct);
    return true;
  };

  const handleGuess = (letter: string) => {
    if (guessed.includes(letter) || solved || failed) return;
    const next = [...guessed, letter];
    setGuessed(next);

    if (puzzle.clusters.includes(letter)) {
      if (finishIfSolved(next, hintsUsed)) return;
      playSfx('correct');
      onReact('celebrate', `ถูกแล้ว มี "${letter}" ในคำนี้`);
      return;
    }

    playSfx('wrong');
    if (livesLeft - 1 === 0) {
      onReact('encourage', `คำนี้คือ "${puzzle.answer}" ลองใหม่อีกรอบได้เลย`);
      onComplete(false, 20);
    } else {
      onReact('encourage', `ยังไม่มี "${letter}" ในคำนี้ พลาดได้อีก ${livesLeft - 1} ครั้ง`);
    }
  };

  const handleHint = () => {
    if (solved || failed) return;
    playSfx('step');
    setHintsUsed((count) => count + 1);
    if (!showTextHint) {
      setShowTextHint(true);
      onReact('thinking', 'อ่านคำใบ้แล้วลองทายดูนะ');
      return;
    }
    const letter = puzzle.clusters.find((cluster) => !guessed.includes(cluster));
    if (!letter) return;
    const next = [...guessed, letter];
    setGuessed(next);
    if (!finishIfSolved(next, hintsUsed + 1)) {
      onReact('thinking', `เปิด "${letter}" ให้แล้ว ลองเติมตัวที่เหลือ`);
    }
  };

  const reset = () => {
    setGuessed([]);
    setShowTextHint(false);
    setHintsUsed(0);
    onReact('thinking', 'เริ่มคำนี้ใหม่กัน');
  };

  return (
    <div className="space-y-6">
      {showTextHint && <HintLine text={puzzle.hint} />}

      <div className="flex flex-wrap items-center justify-center gap-2 py-2">
        {puzzle.clusters.map((letter, idx) => {
          const revealed = guessed.includes(letter) || failed;
          return (
            <span
              key={`${idx}_${revealed}`}
              className={`flex h-12 min-w-9 items-center justify-center px-2 text-xl font-bold ${
                revealed
                  ? solved
                    ? 'lesson-right rounded-xl bg-brand text-white'
                    : failed
                      ? 'rounded-xl bg-surface-2 text-ink'
                      : 'lesson-right rounded-xl bg-brand-tint text-brand-strong'
                  : 'border-b-[3px] border-brand'
              }`}
            >
              {revealed ? letter : <span className="sr-only">ยังไม่รู้</span>}
            </span>
          );
        })}
      </div>

      {solved || failed ? (
        <PlayAgainButton gatePassed={gatePassed} onClick={reset} />
      ) : (
        <>
          <div className="flex flex-wrap justify-center gap-2">
            {puzzle.pool.map((letter) => {
              const used = guessed.includes(letter);
              const isHit = used && puzzle.clusters.includes(letter);
              return (
                <button
                  key={letter}
                  type="button"
                  data-sfx="none"
                  disabled={used}
                  aria-label={used ? `${letter} ${isHit ? 'มีในคำนี้' : 'ไม่มีในคำนี้'}` : letter}
                  onClick={() => handleGuess(letter)}
                  className={`pressable h-12 min-w-12 rounded-2xl border-[1.5px] px-3 text-base font-bold cursor-pointer disabled:cursor-not-allowed ${
                    isHit
                      ? 'border-brand-tint bg-brand-tint text-brand-strong'
                      : used
                        ? 'lesson-wrong border-line bg-surface-2 text-muted line-through'
                        : 'border-line bg-white text-ink hover:border-brand-soft-line'
                  }`}
                >
                  {letter}
                </button>
              );
            })}
          </div>
          <GameToolbar
            status={
              <span role="img" aria-label={`พลาดได้อีก ${livesLeft} ครั้ง`} className="flex items-center gap-1">
                {Array.from({ length: MAX_LIVES }, (_, idx) => (
                  <Heart
                    key={idx}
                    aria-hidden="true"
                    className={`h-5 w-5 ${idx < livesLeft ? 'fill-current text-brand' : 'text-line-strong'}`}
                  />
                ))}
              </span>
            }
            hintLabel={showTextHint ? 'เปิด 1 ตัว' : 'ขอคำใบ้'}
            onHint={handleHint}
          />
        </>
      )}
    </div>
  );
}

function MemoryGame({ pairs, seed, gatePassed, onReact, onComplete }: GameProps & {
  pairs: LessonPair[];
  seed: string;
}) {
  const deck = useMemo(() => {
    const cards = pairs.slice(0, 3).flatMap((pair) => [
      { uid: `${pair.id}_term`, pairId: pair.id, kind: 'คำ', text: pair.term },
      { uid: `${pair.id}_mean`, pairId: pair.id, kind: 'ความหมาย', text: pair.meaning },
    ]);
    return shuffleWithSeed(cards, seed + 'mem_gate');
  }, [pairs, seed]);

  const [flipped, setFlipped] = useState<string[]>([]);
  const [matched, setMatched] = useState<string[]>([]);
  const [moves, setMoves] = useState(0);
  const [mismatched, setMismatched] = useState(false);
  const [hintPairId, setHintPairId] = useState<string | null>(null);
  const closeTimer = useRef<number | undefined>(undefined);
  const hintTimer = useRef<number | undefined>(undefined);

  useEffect(
    () => () => {
      window.clearTimeout(closeTimer.current);
      window.clearTimeout(hintTimer.current);
    },
    []
  );

  const totalPairs = deck.length / 2;
  const finished = matched.length === totalPairs;

  const closeMismatch = () => {
    window.clearTimeout(closeTimer.current);
    setFlipped([]);
    setMismatched(false);
  };

  const handleFlip = (uid: string, pairId: string) => {
    if (mismatched) {
      closeMismatch();
      return;
    }
    if (flipped.includes(uid) || matched.includes(pairId)) return;
    const nextFlipped = [...flipped, uid];
    setFlipped(nextFlipped);
    if (nextFlipped.length < 2) {
      playSfx('pop');
      return;
    }

    const nextMoves = moves + 1;
    setMoves(nextMoves);
    const first = deck.find((card) => card.uid === nextFlipped[0]);
    if (first?.pairId !== pairId) {
      playSfx('wrong');
      onReact('encourage', 'สองใบนี้ยังไม่คู่กัน จำตำแหน่งไว้แล้วลองใหม่');
      setMismatched(true);
      closeTimer.current = window.setTimeout(closeMismatch, 2400);
      return;
    }

    const nextMatched = [...matched, pairId];
    setMatched(nextMatched);
    setFlipped([]);
    setHintPairId(null);
    if (nextMatched.length < totalPairs) {
      playSfx('correct');
      onReact('celebrate', `คู่นี้ถูกแล้ว ได้ ${nextMatched.length} จาก ${totalPairs} คู่`);
      return;
    }

    const pct = Math.max(30, Math.min(100, 100 - Math.max(0, nextMoves - 4) * 12));
    if (pct >= PASS_THRESHOLD_PCT) {
      playSfx('celebrate');
      onReact('celebrate', `จับคู่ครบใน ${nextMoves} ครั้ง`);
      onComplete(true, pct);
    } else {
      playSfx('wrong');
      onReact('encourage', `จับคู่ครบแล้ว รอบหน้าลองเปิดไม่เกิน 7 ครั้งนะ`);
      onComplete(false, pct);
    }
  };

  const handleHint = () => {
    const remaining = deck.find((card) => !matched.includes(card.pairId));
    if (!remaining) return;
    playSfx('step');
    setHintPairId(remaining.pairId);
    onReact('thinking', 'ไพ่สองใบที่มีกรอบสีม่วงคู่กันนะ');
    window.clearTimeout(hintTimer.current);
    hintTimer.current = window.setTimeout(() => setHintPairId(null), 4000);
  };

  const reset = () => {
    closeMismatch();
    setMatched([]);
    setMoves(0);
    setHintPairId(null);
    onReact('thinking', 'เริ่มจับคู่ใหม่กัน');
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2">
        {deck.map((card, idx) => {
          const isDone = matched.includes(card.pairId);
          const isFlipped = flipped.includes(card.uid);
          const isHinted = hintPairId === card.pairId && !isDone;
          return (
            <button
              key={card.uid}
              type="button"
              data-sfx="none"
              disabled={isDone}
              aria-label={
                isDone || isFlipped
                  ? `${card.kind}: ${card.text}${isDone ? ' จับคู่แล้ว' : ''}`
                  : `ไพ่ใบที่ ${idx + 1} ยังไม่เปิด${isHinted ? ' ใบ้ว่าใบนี้มีคู่' : ''}`
              }
              onClick={() => handleFlip(card.uid, card.pairId)}
              className={`pressable min-h-[120px] rounded-2xl border-[1.5px] p-3 cursor-pointer disabled:cursor-not-allowed ${
                isDone
                  ? 'lesson-right border-line bg-white text-muted-strong'
                  : isFlipped
                    ? mismatched
                      ? 'lesson-wrong border-rose-300 bg-rose-50 text-ink'
                      : 'border-brand bg-white text-ink'
                    : isHinted
                      ? 'border-brand bg-brand-tint ring-2 ring-brand'
                      : 'border-brand-tint bg-brand-tint'
              }`}
            >
              {isDone || isFlipped ? (
                <span className="lesson-flip block text-left">
                  <span className="flex items-center gap-1 text-xs text-muted-strong">
                    {card.kind}
                    {isDone && <Check className="h-4 w-4 text-brand" aria-hidden="true" />}
                  </span>
                  <span className="mt-1 block text-[13px] font-semibold leading-normal">{card.text}</span>
                </span>
              ) : (
                <span className="block text-center text-2xl font-bold text-brand" aria-hidden="true">{idx + 1}</span>
              )}
            </button>
          );
        })}
      </div>

      {finished ? (
        <PlayAgainButton gatePassed={gatePassed} onClick={reset} />
      ) : (
        <GameToolbar
          status={`ได้ ${matched.length} จาก ${totalPairs} คู่ · เปิด ${moves} ครั้ง`}
          hintLabel="ขอคำใบ้"
          onHint={handleHint}
        />
      )}
    </div>
  );
}

function QuizGame({ questions, active, gatePassed, onReact, onComplete }: GameProps & {
  questions: TimedQuestion[];
  active: boolean;
}) {
  const [started, setStarted] = useState(false);
  const [qIdx, setQIdx] = useState(0);
  const [timeLeft, setTimeLeft] = useState(SECONDS_PER_QUESTION);
  const [picked, setPicked] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [finished, setFinished] = useState(false);
  const [eliminatedIdx, setEliminatedIdx] = useState<number | null>(null);

  const current = questions[qIdx];
  const mainButton = gatePassed ? SECONDARY_BUTTON : PRIMARY_BUTTON;

  useEffect(() => {
    if (!active || !started || finished || picked !== null) return;
    if (timeLeft <= 0) {
      setPicked(-1);
      playSfx('wrong');
      onReact('encourage', 'หมดเวลาข้อนี้แล้ว อ่านเฉลยแล้วไปต่อกัน');
      return;
    }
    const timer = window.setTimeout(() => setTimeLeft((seconds) => seconds - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [active, started, finished, picked, timeLeft, onReact]);

  const openQuestion = (idx: number) => {
    setQIdx(idx);
    setTimeLeft(SECONDS_PER_QUESTION);
    setPicked(null);
    setEliminatedIdx(null);
    playSfx('step');
  };

  const startQuiz = () => {
    setStarted(true);
    setFinished(false);
    setScore(0);
    openQuestion(0);
    onReact('thinking', 'เริ่มจับเวลาแล้ว ค่อยๆ อ่านแล้วเลือกคำตอบ');
  };

  const handleHint = () => {
    if (picked !== null || eliminatedIdx !== null) return;
    playSfx('step');
    setEliminatedIdx(current.options.findIndex((_, idx) => idx !== current.correctIndex));
    onReact('thinking', 'ตัดข้อที่ผิดออกให้หนึ่งข้อแล้ว');
  };

  const handleAnswer = (optIdx: number) => {
    if (picked !== null) return;
    setPicked(optIdx);
    if (optIdx === current.correctIndex) {
      setScore((prev) => prev + 1);
      playSfx('correct');
      onReact('celebrate', 'ถูกแล้ว ไปข้อต่อไปกัน');
    } else {
      playSfx('wrong');
      onReact('encourage', 'ข้อนี้ยังไม่ใช่ อ่านเหตุผลด้านล่างก่อนนะ');
    }
  };

  const goNext = () => {
    if (qIdx + 1 < questions.length) {
      openQuestion(qIdx + 1);
      onReact('thinking', `ข้อ ${qIdx + 2} จาก ${questions.length}`);
      return;
    }
    const pct = Math.round((score / Math.max(1, questions.length)) * 100);
    const passed = pct >= PASS_THRESHOLD_PCT;
    setFinished(true);
    playSfx(passed ? 'celebrate' : 'wrong');
    onReact(
      passed ? 'celebrate' : 'encourage',
      passed
        ? `ตอบถูก ${score} จาก ${questions.length} ข้อ`
        : `ตอบถูก ${score} จาก ${questions.length} ข้อ ลองอีกรอบได้เลย`
    );
    onComplete(passed, pct);
  };

  if (!started) {
    return (
      <div className="space-y-4 text-center">
        <p className="text-[15px] leading-[1.65] text-ink">
          {questions.length} ข้อ ข้อละ {SECONDS_PER_QUESTION} วินาที ตอบถูก {PASS_THRESHOLD_PCT}% ขึ้นไปถือว่าผ่าน
        </p>
        <button type="button" data-sfx="none" onClick={startQuiz} className={mainButton}>
          <Timer className="h-5 w-5 shrink-0" aria-hidden="true" />
          <span>เริ่มจับเวลา</span>
        </button>
      </div>
    );
  }

  if (finished) {
    return (
      <div className="space-y-4 text-center">
        <p className="text-xl font-bold leading-[1.35] text-ink">
          ถูก {score} จาก {questions.length} ข้อ
        </p>
        <PlayAgainButton gatePassed={gatePassed} onClick={startQuiz} />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <GameToolbar
        status={`ข้อ ${qIdx + 1} จาก ${questions.length} · เหลือ ${timeLeft} วินาที`}
        hintLabel="ขอคำใบ้"
        hintDisabled={picked !== null || eliminatedIdx !== null}
        onHint={handleHint}
      />
      <div aria-hidden="true" className="h-1.5 overflow-hidden rounded-full bg-brand-tint">
        <div
          key={qIdx}
          className={`lesson-timer h-full origin-left ${timeLeft <= 5 ? 'bg-rose-500' : 'bg-brand'}`}
          style={{ transform: `scaleX(${timeLeft / SECONDS_PER_QUESTION})` }}
        />
      </div>

      <p className="text-base font-semibold leading-[1.65] text-ink">{current.prompt}</p>
      {eliminatedIdx !== null && picked === null && <HintLine text={current.hint} />}

      <div className="space-y-2">
        {current.options.map((option, idx) => (
          <AnswerOption
            key={`${current.id}_${idx}`}
            text={option}
            answered={picked !== null}
            picked={picked === idx}
            correct={idx === current.correctIndex}
            eliminated={eliminatedIdx === idx && picked === null}
            onClick={() => handleAnswer(idx)}
          />
        ))}
      </div>

      {picked !== null && (
        <div className="lesson-fade space-y-4">
          <p className="text-[15px] leading-[1.65] text-ink-2">{current.explanation}</p>
          <button type="button" data-sfx="none" onClick={goNext} className={mainButton}>
            {qIdx + 1 < questions.length ? 'ไปข้อถัดไป' : 'ดูคะแนน'}
          </button>
        </div>
      )}
    </div>
  );
}

export function AnswerOption({ text, answered, picked, correct, eliminated = false, onClick }: {
  text: string;
  answered: boolean;
  picked: boolean;
  correct: boolean;
  eliminated?: boolean;
  onClick: () => void;
}) {
  const showRight = answered && correct;
  const showWrong = answered && picked && !correct;
  return (
    <button
      type="button"
      data-sfx="none"
      disabled={answered || eliminated}
      onClick={onClick}
      className={`pressable flex min-h-[52px] w-full items-center justify-between gap-3 rounded-2xl border-[1.5px] px-4 py-3 text-left text-[15px] leading-normal cursor-pointer disabled:cursor-not-allowed ${
        showRight
          ? `border-brand bg-brand-tint font-semibold text-brand-strong ${picked ? 'lesson-right' : ''}`
          : showWrong
            ? 'lesson-wrong border-rose-300 bg-rose-50 text-rose-700'
            : eliminated
              ? 'border-line bg-surface-2 text-muted line-through'
              : answered
                ? 'border-line bg-white text-muted-strong'
                : 'border-line bg-white text-ink hover:border-brand-soft-line'
      }`}
    >
      <span className="min-w-0">{text}</span>
      {showRight && (
        <span className="shrink-0">
          <Check className="h-5 w-5" aria-hidden="true" />
          <span className="sr-only">คำตอบที่ถูก</span>
        </span>
      )}
      {showWrong && (
        <span className="shrink-0">
          <X className="h-5 w-5" aria-hidden="true" />
          <span className="sr-only">ยังไม่ถูก</span>
        </span>
      )}
    </button>
  );
}

/** Stage 2: win any one game to go on and write the summary. */
export function LevelChallengeGate({
  mission,
  defaultGame,
  proofHref = '/proof',
  roadmapStep,
  roadmapTopicTitle,
  active = true,
}: LevelChallengeGateProps) {
  const [levelCtx, setLevelCtx] = useState<ActiveLevelContext | null>(null);
  const [result, setResult] = useState<{ passed: boolean; scorePct: number } | null>(null);
  const passKey = `${PASS_KEY_PREFIX}${mission.missionId}`;

  useEffect(() => {
    setLevelCtx(loadActiveLevelContext());
    let savedScore: string | null = null;
    try {
      savedScore = window.sessionStorage.getItem(passKey);
    } catch {
      // Storage can be blocked; the learner just plays again.
    }
    setResult(savedScore === null ? null : { passed: true, scorePct: Number(savedScore) });
  }, [passKey]);

  const levelNumber = useMemo(() => {
    if (typeof roadmapStep === 'number' && roadmapStep >= 1) return roadmapStep;
    if (levelCtx?.step) return levelCtx.step;
    if (typeof mission.roadmapStep === 'number' && mission.roadmapStep >= 1) return mission.roadmapStep;
    const match = mission.tags?.['[[TOPIC_TITLE]]']?.match(/Lv\.?\s*(\d+)/i);
    return match ? Number(match[1]) : 1;
  }, [roadmapStep, levelCtx, mission.roadmapStep, mission.tags]);

  const roadmapTitle =
    roadmapTopicTitle ||
    levelCtx?.roadmapTopicTitle ||
    mission.roadmapTopicTitle ||
    mission.tags?.['[[TOPIC_TITLE]]'] ||
    '';

  const data = useMemo(() => extractChallengeData(mission), [mission]);
  const games = GAME_TABS.filter((game) => game.id !== 'hangman' || data.wordPuzzle);
  const [chosenGame, setChosenGame] = useState<ChallengeGameId | null>(null);
  const preferredGame = chosenGame ?? defaultGame ?? 'hangman';
  const activeGame: ChallengeGameId = games.some((game) => game.id === preferredGame)
    ? preferredGame
    : 'memory';

  const otherGames = games.filter((game) => game.id !== activeGame);
  const [choosingGame, setChoosingGame] = useState(false);
  const chooseGameRef = useRef<HTMLButtonElement | null>(null);

  const [reaction, setReaction] = useState<{ mood: StarMood; speech: string } | null>(null);
  const mood = reaction?.mood ?? 'thinking';
  const speech = reaction?.speech ?? games.find((game) => game.id === activeGame)?.intro;

  const handleReact = useCallback((nextMood: StarMood, nextSpeech: string) => {
    setReaction({ mood: nextMood, speech: nextSpeech });
  }, []);

  const switchGame = (id: ChallengeGameId) => {
    setChosenGame(id);
    setReaction(null);
    setChoosingGame(false);
    // The list that was tapped is gone and the new game starts at the top.
    chooseGameRef.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: 'instant' });
  };

  const handleComplete = (passed: boolean, scorePct: number) => {
    // A later lost round never takes away a win.
    const best = result?.passed
      ? { passed: true, scorePct: passed ? Math.max(result.scorePct, scorePct) : result.scorePct }
      : { passed, scorePct };
    setResult(best);
    if (!passed) return;
    try {
      window.sessionStorage.setItem(passKey, String(best.scorePct));
    } catch {
      // See above.
    }
    if (roadmapTitle) markLevelPassed(roadmapTitle, levelNumber, best.scorePct);
  };

  const gatePassed = Boolean(result?.passed);
  const gameProps = { gatePassed, onReact: handleReact, onComplete: handleComplete };

  return (
    <div className="space-y-6">
      <div aria-live="polite">
        <StarCharacter mood={mood} size="sm" speech={speech} bubble={false} />
      </div>

      {/* All games stay mounted so switching between them keeps each one's progress. */}
      {data.wordPuzzle && (
        <div key={`word_${mission.missionId}`} hidden={activeGame !== 'hangman'} className="lesson-fade">
          <WordGame puzzle={data.wordPuzzle} {...gameProps} />
        </div>
      )}
      <div key={`memory_${mission.missionId}`} hidden={activeGame !== 'memory'} className="lesson-fade">
        <MemoryGame pairs={data.pairs} seed={mission.missionId} {...gameProps} />
      </div>
      <div key={`quiz_${mission.missionId}`} hidden={activeGame !== 'timed-quiz'} className="lesson-fade">
        <QuizGame
          questions={data.timedQuestions}
          active={active && activeGame === 'timed-quiz'}
          {...gameProps}
        />
      </div>

      {gatePassed ? (
        <div className="lesson-pass space-y-3 text-center">
          <p className="text-[15px] font-semibold leading-[1.65] text-ink text-balance">
            ผ่านเกมแล้ว ได้ {result?.scorePct}% ต่อไปลองเขียนสรุปด้วยคำของคุณ
          </p>
          <Link href={proofHref} className={PRIMARY_BUTTON}>
            <span>เขียนสรุป</span>
            <ArrowRight className="h-5 w-5 shrink-0" aria-hidden="true" />
          </Link>
        </div>
      ) : (
        result && (
          <p className="text-center text-[13px] leading-relaxed text-muted-strong">
            รอบนี้ได้ {result.scorePct}% ต้องได้ {PASS_THRESHOLD_PCT}% ขึ้นไป
          </p>
        )
      )}

      <div className="text-center">
        <button
          ref={chooseGameRef}
          type="button"
          aria-expanded={choosingGame}
          onClick={() => setChoosingGame((open) => !open)}
          className={TEXT_BUTTON}
        >
          <span>เปลี่ยนเป็นเกมอื่น</span>
          <ChevronDown className={`lesson-chevron h-4 w-4 ${choosingGame ? 'rotate-180' : ''}`} aria-hidden="true" />
        </button>
        {choosingGame && (
          <div className="lesson-fade mt-2">
            <ul className="divide-y divide-line border-y border-line">
              {otherGames.map((game) => (
                <li key={game.id}>
                  <button
                    type="button"
                    onClick={() => switchGame(game.id)}
                    className="pressable w-full py-3 text-left cursor-pointer"
                  >
                    <span className="block text-base font-semibold leading-normal text-ink">{game.label}</span>
                    <span className="block text-[13px] leading-relaxed text-muted-strong">{game.intro}</span>
                  </button>
                </li>
              ))}
            </ul>
            {!gatePassed && (
              <p className="mt-2 text-[13px] leading-relaxed text-muted-strong">
                ชนะเกมไหนก็ได้หนึ่งเกมก็ไปต่อได้
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
