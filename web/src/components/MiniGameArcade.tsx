'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Eye,
  Gamepad2,
  HelpCircle,
  Layers,
  ListOrdered,
  RotateCcw,
  Sparkles,
  Timer,
  Trophy,
  XCircle,
} from 'lucide-react';
import type { MissionTagPayload } from '@/lib/api';
import { playSfx } from '@/lib/sfx-client';

export type MiniGameId =
  | 'memory'
  | 'flashcards'
  | 'hangman'
  | 'sequence'
  | 'reveal'
  | 'timed-quiz';

interface MiniGameArcadeProps {
  mission: MissionTagPayload;
  defaultGame?: MiniGameId;
}

interface LessonPair {
  id: string;
  term: string;
  meaning: string;
}

interface SequenceItem {
  id: string;
  order: number;
  label: string;
  detail: string;
}

interface TimedQuestion {
  id: string;
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

interface WordPuzzleData {
  answer: string;
  clusters: string[];
  hint: string;
  pool: string[];
}

interface RevealPuzzleData {
  clues: string[];
  question: string;
  options: string[];
  correctIndex: number;
  answerLabel: string;
}

const GAME_META: Array<{
  id: MiniGameId;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'memory', label: 'จับคู่ความจำ', shortLabel: 'จับคู่ไพ่', icon: Gamepad2 },
  { id: 'flashcards', label: 'บัตรคำพลิกหน้า-หลัง', shortLabel: 'บัตรคำ', icon: Layers },
  { id: 'hangman', label: 'ทายคำ / เติมตัวอักษร', shortLabel: 'ทายคำ', icon: HelpCircle },
  { id: 'sequence', label: 'เรียงลำดับขั้นตอน', shortLabel: 'เรียงลำดับ', icon: ListOrdered },
  { id: 'reveal', label: 'เปิดแผ่นป้ายทายคำตอบ', shortLabel: 'เปิดป้าย', icon: Eye },
  { id: 'timed-quiz', label: 'ควิซจับเวลาสั้นๆ', shortLabel: 'ควิซจับเวลา', icon: Timer },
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

/**
 * Splits Thai or English text into visual grapheme clusters so Thai tone marks
 * and combining vowels stay attached to their base character.
 */
function splitGraphemes(text: string): string[] {
  const cleaned = text.replace(/\s+/g, '').trim();
  if (typeof Intl !== 'undefined' && 'Segmenter' in Intl) {
    const seg = new Intl.Segmenter('th', { granularity: 'grapheme' });
    return Array.from(seg.segment(cleaned), (s) => s.segment);
  }
  return Array.from(cleaned);
}

function extractLessonGameData(mission: MissionTagPayload): {
  pairs: LessonPair[];
  sequence: SequenceItem[];
  wordPuzzle: WordPuzzleData;
  revealPuzzle: RevealPuzzleData;
  timedQuestions: TimedQuestion[];
} {
  const tags = mission.tags;
  const topicTitle = tags['[[TOPIC_TITLE]]'] || 'บทเรียน 3 นาที';
  const subtitle = tags['[[TOPIC_SUBTITLE]]'] || '';

  // 1. Extract real term <-> meaning pairs from available lesson tags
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
      rawPairs.push({
        id: `vd_${node.id}`,
        term: node.label,
        meaning: node.detail,
      });
    }
  }

  if (rawPairs.length < 3 && tags['[[ANIMATION_STEPS]]']?.length) {
    for (const step of tags['[[ANIMATION_STEPS]]']) {
      if (rawPairs.length >= 4) break;
      rawPairs.push({
        id: `as_${step.step}`,
        term: step.title,
        meaning: step.caption,
      });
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
    const lines = [cs.line1, cs.line2, cs.line3].filter(Boolean);
    lines.forEach((line, idx) => {
      if (rawPairs.length >= 4) return;
      const parts = line.split(/[:：-]/);
      const term =
        parts.length >= 2 && parts[0].trim().length <= 36
          ? parts[0].replace(/^\d+\.\s*/, '').trim()
          : `แก่นข้อ ${idx + 1}`;
      const meaning =
        parts.length >= 2 ? parts.slice(1).join(':').trim() : line.trim();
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

  // 2. Extract ordered sequence steps
  let sequence: SequenceItem[] = [];
  if (tags['[[ANIMATION_STEPS]]'] && tags['[[ANIMATION_STEPS]]'].length >= 3) {
    sequence = tags['[[ANIMATION_STEPS]]'].slice(0, 4).map((s, idx) => ({
      id: `seq_anim_${idx}`,
      order: idx,
      label: s.title,
      detail: s.caption,
    }));
  } else if (tags['[[VISUAL_DIAGRAM]]']?.nodes && tags['[[VISUAL_DIAGRAM]]'].nodes.length >= 3) {
    sequence = tags['[[VISUAL_DIAGRAM]]'].nodes.slice(0, 4).map((n, idx) => ({
      id: `seq_vd_${idx}`,
      order: idx,
      label: n.label,
      detail: n.detail,
    }));
  } else if (tags['[[EXPERIENCE_BEATS]]'] && tags['[[EXPERIENCE_BEATS]]'].length >= 3) {
    sequence = tags['[[EXPERIENCE_BEATS]]'].slice(0, 4).map((b, idx) => ({
      id: `seq_beat_${idx}`,
      order: idx,
      label: b.title,
      detail: b.prompt,
    }));
  } else if (tags['[[CHEAT_SHEET]]']) {
    const cs = tags['[[CHEAT_SHEET]]'];
    sequence = [cs.line1, cs.line2, cs.line3].map((line, idx) => ({
      id: `seq_cs_${idx}`,
      order: idx,
      label: `ขั้นที่ ${idx + 1}`,
      detail: line.replace(/^\d+\.\s*/, ''),
    }));
  } else {
    sequence = pairs.slice(0, 4).map((p, idx) => ({
      id: `seq_p_${idx}`,
      order: idx,
      label: p.term,
      detail: p.meaning,
    }));
  }

  // 3. Build Word Guess / Hangman puzzle from a real key term in this lesson
  const candidateWords: Array<{ word: string; hint: string }> = [];
  for (const p of pairs) {
    const engMatch = p.term.match(/[A-Za-z]{4,10}/);
    if (engMatch) {
      candidateWords.push({ word: engMatch[0].toUpperCase(), hint: p.meaning });
    }
    const thaiClean = p.term
      .replace(/\([^)]*\)/g, '')
      .replace(/[^ก-๙]/g, '')
      .trim();
    const thaiClusters = splitGraphemes(thaiClean);
    if (thaiClusters.length >= 3 && thaiClusters.length <= 8) {
      candidateWords.push({ word: thaiClean, hint: p.meaning });
    }
  }
  const chosenWord = candidateWords[0] ?? {
    word: 'SPARK',
    hint: subtitle || `คำสำคัญจากเรื่อง ${topicTitle}`,
  };
  const clusters = splitGraphemes(chosenWord.word);
  const isEnglish = /^[A-Z]+$/.test(chosenWord.word);
  const decoySource = isEnglish
    ? ['A', 'E', 'I', 'O', 'R', 'S', 'T', 'N', 'L', 'P', 'K', 'M']
    : ['ก', 'ข', 'ค', 'ง', 'จ', 'ต', 'น', 'ป', 'ม', 'ร', 'ล', 'ส', 'ห', 'อ'];
  const uniqueTarget = Array.from(new Set(clusters));
  const decoys = decoySource
    .filter((d) => !uniqueTarget.includes(d))
    .slice(0, Math.max(4, 10 - uniqueTarget.length));
  const pool = shuffleWithSeed([...uniqueTarget, ...decoys], mission.missionId + chosenWord.word);

  const wordPuzzle: WordPuzzleData = {
    answer: chosenWord.word,
    clusters,
    hint: chosenWord.hint,
    pool,
  };

  // 4. Build 6-Tile Reveal Puzzle
  const targetPair = pairs[0];
  const rawClues = [
    `หัวข้อ: ${topicTitle.slice(0, 46)}`,
    targetPair.meaning.slice(0, 72),
    tags['[[ELI12_ANALOGY]]']?.slice(0, 72) || subtitle.slice(0, 72),
    pairs[1]?.meaning.slice(0, 72) || `เกี่ยวข้องกับ ${pairs[1]?.term ?? topicTitle}`,
    tags['[[CHEAT_SHEET]]']?.line1?.slice(0, 72) ||
      tags['[[AUDIO_SCRIPT]]']?.segments?.[0]?.text?.slice(0, 72) ||
      `คำสำคัญขึ้นต้นด้วย "${splitGraphemes(targetPair.term)[0] || ''}"`,
    `เฉลยคำใบ้: เกี่ยวข้องโดยตรงกับ "${targetPair.term.slice(0, 12)}..."`,
  ];
  const revealOptionsRaw = [
    targetPair.term,
    pairs[1]?.term || 'การท่องจำแบบไม่เข้าใจ',
    pairs[2]?.term || 'การทำตามโดยไม่วิเคราะห์',
  ];
  const revealOptions = shuffleWithSeed(revealOptionsRaw, mission.missionId + 'reveal');
  const revealPuzzle: RevealPuzzleData = {
    clues: rawClues,
    question: 'จากคำใบ้ที่เปิดเจอ แนวคิดหลักข้อนี้คืออะไร?',
    options: revealOptions,
    correctIndex: revealOptions.indexOf(targetPair.term),
    answerLabel: targetPair.term,
  };

  // 5. Build Timed Recall Quiz (3 rapid-fire questions)
  const timedQuestions: TimedQuestion[] = [];
  if (tags['[[GAME_CHALLENGES]]'] && tags['[[GAME_CHALLENGES]]'].length > 0) {
    tags['[[GAME_CHALLENGES]]'].slice(0, 3).forEach((gc, idx) => {
      timedQuestions.push({
        id: gc.id || `tq_gc_${idx}`,
        prompt: gc.scenario,
        options: gc.options,
        correctIndex: gc.correctIndex,
        explanation: gc.explanation,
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
      distractors.push('ไม่เกี่ยวข้องกับหัวข้อนี้โดยตรง');
    }
    const opts = shuffleWithSeed(
      [p.meaning, ...distractors],
      mission.missionId + `tq_${i}`
    );
    timedQuestions.push({
      id: `tq_pair_${i}`,
      prompt: `"${p.term}" ในบทเรียนนี้หมายถึงข้อใด?`,
      options: opts,
      correctIndex: opts.indexOf(p.meaning),
      explanation: `${p.term}: ${p.meaning}`,
    });
  }

  return { pairs, sequence, wordPuzzle, revealPuzzle, timedQuestions };
}

/* ============================================================================
   1. MEMORY / MATCHING GAME
   ============================================================================ */
function MemoryMatchGame({
  pairs,
  seed,
}: {
  pairs: LessonPair[];
  seed: string;
}) {
  const deck = useMemo(() => {
    const activePairs = pairs.slice(0, 3);
    const cards = activePairs.flatMap((p) => [
      { uid: `${p.id}_term`, pairId: p.id, kind: 'คำศัพท์', text: p.term },
      { uid: `${p.id}_mean`, pairId: p.id, kind: 'ความหมาย', text: p.meaning },
    ]);
    return shuffleWithSeed(cards, seed + 'mem');
  }, [pairs, seed]);

  const [flipped, setFlipped] = useState<string[]>([]);
  const [matched, setMatched] = useState<string[]>([]);
  const [moves, setMoves] = useState(0);
  const [locked, setLocked] = useState(false);

  const allMatched = matched.length === deck.length / 2;

  const handleFlip = (uid: string, pairId: string) => {
    if (locked || flipped.includes(uid) || matched.includes(pairId)) return;
    const nextFlipped = [...flipped, uid];
    setFlipped(nextFlipped);

    if (nextFlipped.length === 2) {
      setMoves((m) => m + 1);
      const first = deck.find((c) => c.uid === nextFlipped[0]);
      const second = deck.find((c) => c.uid === nextFlipped[1]);
      if (first && second && first.pairId === second.pairId) {
        const nextMatched = [...matched, first.pairId];
        setMatched(nextMatched);
        setFlipped([]);
        playSfx(nextMatched.length === deck.length / 2 ? 'celebrate' : 'correct');
      } else {
        playSfx('wrong');
        setLocked(true);
        window.setTimeout(() => {
          setFlipped([]);
          setLocked(false);
        }, 750);
      }
    }
  };

  const reset = () => {
    setFlipped([]);
    setMatched([]);
    setMoves(0);
    setLocked(false);
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-xs">
        <span className="font-bold text-[#3A00F8]">
          จับคู่ได้ {matched.length}/{deck.length / 2} คู่ · เปิดแล้ว {moves} ครั้ง
        </span>
        <button
          type="button"
          onClick={reset}
          className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#5A5478] hover:text-[#3A00F8] cursor-pointer"
        >
          <RotateCcw className="w-3 h-3" />
          เริ่มใหม่
        </button>
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        {deck.map((card) => {
          const isOpen = flipped.includes(card.uid) || matched.includes(card.pairId);
          const isDone = matched.includes(card.pairId);
          return (
            <button
              key={card.uid}
              type="button"
              data-sfx="none"
              onClick={() => handleFlip(card.uid, card.pairId)}
              className={`min-h-[86px] rounded-2xl border-2 p-2.5 text-left transition-all cursor-pointer flex flex-col justify-center ${
                isDone
                  ? 'bg-[#EBE5FF] border-[#3A00F8] text-[#1E1642]'
                  : isOpen
                    ? 'bg-[#FFF9D6] border-[#F4B624] text-[#1E1642]'
                    : 'bg-[#3A00F8] border-[#2400A8] text-white items-center shadow-[0_3px_0_#2400A8] active:translate-y-0.5'
              }`}
            >
              {isOpen ? (
                <>
                  <span className="text-[9px] font-extrabold uppercase tracking-wide text-[#3A00F8] mb-0.5">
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

      {allMatched && (
        <div className="rounded-2xl bg-[#FFF9D6] border-2 border-[#F4B624] p-3 text-center text-xs font-extrabold text-[#1E1642]">
          🎉 จับคู่ความจำครบทุกคู่ใน {moves} ครั้ง!
        </div>
      )}
    </div>
  );
}

/* ============================================================================
   2. FLASHCARDS (FLIP FRONT / BACK)
   ============================================================================ */
function FlashcardsGame({ pairs }: { pairs: LessonPair[] }) {
  const [index, setIndex] = useState(0);
  const [showBack, setShowBack] = useState(false);
  const [mastered, setMastered] = useState<string[]>([]);

  const current = pairs[index] ?? pairs[0];
  const allMastered = mastered.length >= pairs.length;

  const handleMark = (known: boolean) => {
    if (known) {
      if (!mastered.includes(current.id)) {
        const next = [...mastered, current.id];
        setMastered(next);
        playSfx(next.length >= pairs.length ? 'celebrate' : 'correct');
      } else {
        playSfx('step');
      }
    } else {
      playSfx('step');
    }
    setShowBack(false);
    setIndex((prev) => (prev + 1) % pairs.length);
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-xs">
        <span className="font-bold text-[#3A00F8]">
          ใบที่ {index + 1}/{pairs.length} · จำได้แล้ว {mastered.length}/{pairs.length}
        </span>
        <span className="text-[11px] text-[#5A5478]">แตะการ์ดเพื่อพลิก</span>
      </div>

      <button
        type="button"
        onClick={() => {
          setShowBack((b) => !b);
          playSfx('step');
        }}
        data-sfx="none"
        className={`w-full min-h-[144px] rounded-3xl border-2 p-5 text-center transition-all cursor-pointer flex flex-col items-center justify-center gap-2 shadow-[0_4px_0_#E3DCFF] ${
          showBack
            ? 'bg-[#FFF9D6] border-[#F4B624] text-[#1E1642]'
            : 'bg-white border-[#3A00F8] text-[#1E1642]'
        }`}
      >
        <span
          className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${
            showBack
              ? 'bg-[#3A00F8] text-white'
              : 'bg-[#EBE5FF] text-[#3A00F8]'
          }`}
        >
          {showBack ? 'คำตอบ / คำอธิบาย' : 'คำศัพท์ / ประเด็นหลัก'}
        </span>
        <p className="text-sm font-extrabold leading-relaxed">
          {showBack ? current.meaning : current.term}
        </p>
        <span className="text-[10px] text-[#5A5478]">
          {showBack ? 'แตะอีกครั้งเพื่อกลับด้านหน้า' : 'แตะเพื่อพลิกดูคำตอบ'}
        </span>
      </button>

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          data-sfx="none"
          onClick={() => handleMark(false)}
          className="rounded-full border-2 border-[#E2DCFB] bg-white py-2.5 text-xs font-bold text-[#5A5478] hover:border-[#3A00F8] cursor-pointer"
        >
          ทวนอีกรอบ
        </button>
        <button
          type="button"
          data-sfx="none"
          onClick={() => handleMark(true)}
          className="rounded-full bg-[#3A00F8] hover:bg-[#2B00C9] text-white py-2.5 text-xs font-bold shadow-[0_3px_0_#2400A8] cursor-pointer"
        >
          จำได้แล้ว ✓
        </button>
      </div>

      {allMastered && (
        <div className="rounded-2xl bg-[#EBE5FF] border border-[#C6B8FF] p-2.5 text-center text-xs font-bold text-[#3A00F8]">
          ⭐ ทบทวนบัตรคำครบทุกใบแล้ว!
        </div>
      )}
    </div>
  );
}

/* ============================================================================
   3. WORD GUESS / HANGMAN (THAI & ENGLISH SUPPORT)
   ============================================================================ */
function WordGuessGame({ puzzle }: { puzzle: WordPuzzleData }) {
  const [guessed, setGuessed] = useState<string[]>([]);
  const maxLives = 5;

  const wrongGuesses = guessed.filter((ch) => !puzzle.clusters.includes(ch));
  const livesLeft = Math.max(0, maxLives - wrongGuesses.length);
  const solved = puzzle.clusters.every((ch) => guessed.includes(ch));
  const failed = livesLeft === 0 && !solved;

  const handleGuess = (ch: string) => {
    if (guessed.includes(ch) || solved || failed) return;
    const next = [...guessed, ch];
    setGuessed(next);
    if (puzzle.clusters.includes(ch)) {
      const nowSolved = puzzle.clusters.every((c) => next.includes(c));
      playSfx(nowSolved ? 'celebrate' : 'correct');
    } else {
      playSfx('wrong');
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-xs">
        <span className="font-bold text-[#3A00F8]">
          โอกาสเหลือ: {'❤️'.repeat(livesLeft)}{'🤍'.repeat(maxLives - livesLeft)}
        </span>
        <button
          type="button"
          onClick={() => setGuessed([])}
          className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#5A5478] hover:text-[#3A00F8] cursor-pointer"
        >
          <RotateCcw className="w-3 h-3" />
          เล่นใหม่
        </button>
      </div>

      <div className="rounded-2xl bg-[#F3F0FF] border border-[#DCD4FF] p-3 text-xs text-[#1E1642]">
        <span className="font-bold text-[#3A00F8]">คำใบ้: </span>
        <span>{puzzle.hint}</span>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-1.5 py-2">
        {puzzle.clusters.map((ch, idx) => {
          const revealed = guessed.includes(ch) || failed;
          return (
            <span
              key={`${ch}_${idx}`}
              className={`min-w-[34px] h-10 px-2 rounded-xl border-2 flex items-center justify-center text-sm font-extrabold ${
                revealed
                  ? solved
                    ? 'bg-[#FFF839] border-[#3A00F8] text-[#1E1642]'
                    : 'bg-white border-[#3A00F8] text-[#3A00F8]'
                  : 'bg-white border-[#D5CDF8] text-transparent'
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

      {(solved || failed) && (
        <div
          className={`rounded-2xl p-3 text-center text-xs font-extrabold ${
            solved
              ? 'bg-[#FFF9D6] border-2 border-[#F4B624] text-[#1E1642]'
              : 'bg-rose-50 border border-rose-200 text-rose-700'
          }`}
        >
          {solved
            ? `🎉 ทายถูกแล้ว! คำตอบคือ "${puzzle.answer}"`
            : `เฉลยคือ "${puzzle.answer}" — กดเล่นใหม่เพื่อลองอีกครั้งนะ`}
        </div>
      )}
    </div>
  );
}

/* ============================================================================
   4. SEQUENCE / ORDERING GAME
   ============================================================================ */
function SequenceOrderingGame({
  items,
  seed,
}: {
  items: SequenceItem[];
  seed: string;
}) {
  const initialOrder = useMemo(() => {
    const shuffled = shuffleWithSeed(items, seed + 'seq');
    // Guarantee it doesn't start already solved if > 1 item
    if (
      shuffled.length > 1 &&
      shuffled.every((item, idx) => item.order === idx)
    ) {
      [shuffled[0], shuffled[1]] = [shuffled[1], shuffled[0]];
    }
    return shuffled;
  }, [items, seed]);

  const [list, setList] = useState<SequenceItem[]>(initialOrder);
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    setList(initialOrder);
    setChecked(false);
  }, [initialOrder]);

  const move = (idx: number, dir: -1 | 1) => {
    const nextIdx = idx + dir;
    if (nextIdx < 0 || nextIdx >= list.length) return;
    const copy = [...list];
    [copy[idx], copy[nextIdx]] = [copy[nextIdx], copy[idx]];
    setList(copy);
    setChecked(false);
    playSfx('pop');
  };

  const isCorrect = list.every((item, idx) => item.order === idx);

  const handleCheck = () => {
    setChecked(true);
    playSfx(isCorrect ? 'celebrate' : 'wrong');
  };

  return (
    <div className="space-y-3">
      <p className="text-xs font-semibold text-[#5A5478]">
        กดลูกศร ขึ้น / ลง เพื่อเรียงลำดับขั้นตอนจาก <strong className="text-[#3A00F8]">1 → {list.length}</strong> ให้ถูกต้อง:
      </p>

      <div className="space-y-2">
        {list.map((item, idx) => {
          const rightSpot = checked && item.order === idx;
          const wrongSpot = checked && item.order !== idx;
          return (
            <div
              key={item.id}
              className={`rounded-2xl border-2 p-3 flex items-center gap-2.5 transition-colors ${
                rightSpot
                  ? 'bg-[#EBE5FF] border-[#3A00F8]'
                  : wrongSpot
                    ? 'bg-rose-50 border-rose-300'
                    : 'bg-white border-[#E2DCFB]'
              }`}
            >
              <span className="w-7 h-7 rounded-full bg-[#3A00F8] text-white text-xs font-extrabold flex items-center justify-center shrink-0">
                {idx + 1}
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-[#1E1642] leading-snug">
                  {item.label}
                </p>
                <p className="text-[11px] text-[#5A5478] line-clamp-2 mt-0.5">
                  {item.detail}
                </p>
              </div>
              <div className="flex flex-col gap-1 shrink-0">
                <button
                  type="button"
                  data-sfx="none"
                  disabled={idx === 0}
                  onClick={() => move(idx, -1)}
                  aria-label="เลื่อนขึ้น"
                  className="w-7 h-7 rounded-lg border border-[#DCD4FF] bg-[#F8F6FF] flex items-center justify-center text-[#3A00F8] disabled:opacity-30 cursor-pointer"
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  data-sfx="none"
                  disabled={idx === list.length - 1}
                  onClick={() => move(idx, 1)}
                  aria-label="เลื่อนลง"
                  className="w-7 h-7 rounded-lg border border-[#DCD4FF] bg-[#F8F6FF] flex items-center justify-center text-[#3A00F8] disabled:opacity-30 cursor-pointer"
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <button
        type="button"
        data-sfx="none"
        onClick={handleCheck}
        className="w-full rounded-full bg-[#3A00F8] hover:bg-[#2B00C9] text-white py-3 text-xs font-extrabold shadow-[0_4px_0_#2400A8] cursor-pointer"
      >
        ตรวจลำดับคำตอบ
      </button>

      {checked && (
        <div
          className={`rounded-2xl p-3 text-center text-xs font-extrabold ${
            isCorrect
              ? 'bg-[#FFF9D6] border-2 border-[#F4B624] text-[#1E1642]'
              : 'bg-rose-50 border border-rose-200 text-rose-700'
          }`}
        >
          {isCorrect
            ? '🎉 เรียงลำดับขั้นตอนได้ถูกต้องเป๊ะ 100%!'
            : 'ยังมีบางขั้นสลับที่กันอยู่ ลองปรับกรอบสีแดงแล้วตรวจอีกครั้งนะ'}
        </div>
      )}
    </div>
  );
}

/* ============================================================================
   5. TILE REVEAL PUZZLE (เปิดแผ่นป้ายทายคำตอบ)
   ============================================================================ */
function TileRevealGame({ puzzle }: { puzzle: RevealPuzzleData }) {
  const [opened, setOpened] = useState<number[]>([0]);
  const [selectedOpt, setSelectedOpt] = useState<number | null>(null);

  const isCorrect = selectedOpt === puzzle.correctIndex;
  const stars = Math.max(1, 4 - Math.floor(opened.length / 2));

  const openTile = (idx: number) => {
    if (opened.includes(idx) || selectedOpt !== null) return;
    setOpened([...opened, idx]);
    playSfx('step');
  };

  const pickAnswer = (idx: number) => {
    if (selectedOpt !== null) return;
    setSelectedOpt(idx);
    playSfx(idx === puzzle.correctIndex ? 'celebrate' : 'wrong');
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-xs">
        <span className="font-bold text-[#3A00F8]">
          เปิดป้ายแล้ว {opened.length}/6 ช่อง (เปิดน้อยยิ่งได้ดาวเยอะ!)
        </span>
        <button
          type="button"
          onClick={() => {
            setOpened([0]);
            setSelectedOpt(null);
          }}
          className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#5A5478] hover:text-[#3A00F8] cursor-pointer"
        >
          <RotateCcw className="w-3 h-3" />
          เล่นใหม่
        </button>
      </div>

      <div className="grid grid-cols-2 gap-2">
        {puzzle.clues.map((clue, idx) => {
          const isOpen = opened.includes(idx) || selectedOpt !== null;
          return (
            <button
              key={idx}
              type="button"
              data-sfx="none"
              onClick={() => openTile(idx)}
              className={`min-h-[70px] rounded-2xl border-2 p-2.5 text-left transition-all cursor-pointer flex items-center justify-center ${
                isOpen
                  ? 'bg-[#F8F6FF] border-[#C6B8FF] text-[#1E1642]'
                  : 'bg-[#3A00F8] border-[#2400A8] text-[#FFF839] font-extrabold text-sm shadow-[0_3px_0_#2400A8]'
              }`}
            >
              {isOpen ? (
                <span className="text-[11px] font-medium leading-snug">{clue}</span>
              ) : (
                <span>เปิดป้าย #{idx + 1}</span>
              )}
            </button>
          );
        })}
      </div>

      <div className="space-y-1.5 pt-1">
        <p className="text-xs font-extrabold text-[#1E1642]">{puzzle.question}</p>
        {puzzle.options.map((opt, idx) => {
          const picked = selectedOpt === idx;
          const right = selectedOpt !== null && idx === puzzle.correctIndex;
          return (
            <button
              key={opt}
              type="button"
              data-sfx="none"
              disabled={selectedOpt !== null}
              onClick={() => pickAnswer(idx)}
              className={`w-full rounded-xl border-2 px-3 py-2.5 text-left text-xs font-bold transition-colors cursor-pointer ${
                right
                  ? 'bg-[#EBE5FF] border-[#3A00F8] text-[#3A00F8]'
                  : picked
                    ? 'bg-rose-50 border-rose-300 text-rose-700'
                    : 'bg-white border-[#E2DCFB] text-[#1E1642] hover:border-[#3A00F8]'
              }`}
            >
              {opt}
            </button>
          );
        })}
      </div>

      {selectedOpt !== null && (
        <div
          className={`rounded-2xl p-3 text-center text-xs font-extrabold ${
            isCorrect
              ? 'bg-[#FFF9D6] border-2 border-[#F4B624] text-[#1E1642]'
              : 'bg-rose-50 border border-rose-200 text-rose-700'
          }`}
        >
          {isCorrect
            ? `${'⭐'.repeat(stars)} ตอบถูก! เปิดเพียง ${opened.length} ป้าย`
            : `คำตอบที่ถูกคือ "${puzzle.answerLabel}"`}
        </div>
      )}
    </div>
  );
}

/* ============================================================================
   6. TIMED RECALL QUIZ (ควิซจับเวลาสั้นๆ 15 วินาที/ข้อ)
   ============================================================================ */
function TimedRecallQuizGame({ questions }: { questions: TimedQuestion[] }) {
  const SECONDS_PER_Q = 15;
  const [started, setStarted] = useState(false);
  const [qIdx, setQIdx] = useState(0);
  const [timeLeft, setTimeLeft] = useState(SECONDS_PER_Q);
  const [picked, setPicked] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [finished, setFinished] = useState(false);

  const current = questions[qIdx];

  useEffect(() => {
    if (!started || finished || picked !== null) return;
    if (timeLeft <= 0) {
      setPicked(-1);
      playSfx('wrong');
      return;
    }
    const timer = window.setTimeout(() => setTimeLeft((t) => t - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [started, finished, picked, timeLeft]);

  const startQuiz = () => {
    setStarted(true);
    setQIdx(0);
    setTimeLeft(SECONDS_PER_Q);
    setPicked(null);
    setScore(0);
    setFinished(false);
    playSfx('step');
  };

  const handleAnswer = (optIdx: number) => {
    if (picked !== null || !current) return;
    setPicked(optIdx);
    if (optIdx === current.correctIndex) {
      setScore((s) => s + 1);
      playSfx('correct');
    } else {
      playSfx('wrong');
    }
  };

  const nextQuestion = () => {
    if (qIdx + 1 >= questions.length) {
      setFinished(true);
      playSfx('celebrate');
    } else {
      setQIdx((i) => i + 1);
      setPicked(null);
      setTimeLeft(SECONDS_PER_Q);
      playSfx('step');
    }
  };

  if (!started) {
    return (
      <div className="rounded-2xl bg-[#F3F0FF] border-2 border-[#DCD4FF] p-5 text-center space-y-3">
        <div className="w-12 h-12 rounded-2xl bg-[#3A00F8] text-[#FFF839] mx-auto flex items-center justify-center">
          <Timer className="w-6 h-6" />
        </div>
        <div className="space-y-1">
          <p className="text-sm font-extrabold text-[#1E1642]">
            ควิซจับเวลาสั้นๆ ({questions.length} ข้อ)
          </p>
          <p className="text-xs text-[#5A5478]">
            ตอบให้ทันภายใน {SECONDS_PER_Q} วินาทีต่อข้อ เพื่อกระตุ้นความจำให้ไวขึ้น!
          </p>
        </div>
        <button
          type="button"
          data-sfx="none"
          onClick={startQuiz}
          className="w-full rounded-full bg-[#3A00F8] hover:bg-[#2B00C9] text-white py-3 text-xs font-extrabold shadow-[0_4px_0_#2400A8] cursor-pointer"
        >
          เริ่มจับเวลาเลย!
        </button>
      </div>
    );
  }

  if (finished) {
    return (
      <div className="rounded-2xl bg-[#FFF9D6] border-2 border-[#F4B624] p-5 text-center space-y-3">
        <Trophy className="w-8 h-8 text-[#3A00F8] mx-auto" />
        <p className="text-sm font-extrabold text-[#1E1642]">
          จบควิซจับเวลา! ได้ {score}/{questions.length} คะแนน
        </p>
        <button
          type="button"
          data-sfx="none"
          onClick={startQuiz}
          className="inline-flex items-center gap-1.5 rounded-full bg-[#3A00F8] text-white px-5 py-2.5 text-xs font-extrabold cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          เล่นอีกรอบ
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-xs font-extrabold">
        <span className="text-[#3A00F8]">
          ข้อ {qIdx + 1}/{questions.length} · คะแนน {score}
        </span>
        <span
          className={`px-2.5 py-0.5 rounded-full ${
            timeLeft <= 5
              ? 'bg-rose-100 text-rose-700'
              : 'bg-[#FFF9D6] text-[#1E1642]'
          }`}
        >
          ⏱ {timeLeft} วิ
        </span>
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

      <div className="space-y-2">
        {current.options.map((opt, idx) => {
          const isPicked = picked === idx;
          const isRight = picked !== null && idx === current.correctIndex;
          return (
            <button
              key={`${current.id}_${idx}`}
              type="button"
              data-sfx="none"
              disabled={picked !== null}
              onClick={() => handleAnswer(idx)}
              className={`w-full rounded-xl border-2 p-3 text-left text-xs font-semibold transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                isRight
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
          <div className="rounded-xl bg-[#F3F0FF] border border-[#DCD4FF] p-3 text-[11px] text-[#1E1642] leading-relaxed">
            {picked === -1 && <strong className="text-rose-600 block mb-0.5">หมดเวลา!</strong>}
            {current.explanation}
          </div>
          <button
            type="button"
            data-sfx="none"
            onClick={nextQuestion}
            className="w-full rounded-full bg-[#3A00F8] text-white py-2.5 text-xs font-extrabold cursor-pointer"
          >
            {qIdx + 1 >= questions.length ? 'ดูสรุปคะแนน' : 'ข้อถัดไป ›'}
          </button>
        </div>
      )}
    </div>
  );
}

/* ============================================================================
   MAIN UNIFIED MINI-GAME ARCADE COMPONENT (ALL 6 GAMES)
   ============================================================================ */
export function MiniGameArcade({
  mission,
  defaultGame = 'memory',
}: MiniGameArcadeProps) {
  const [activeGame, setActiveGame] = useState<MiniGameId>(defaultGame);

  const data = useMemo(() => extractLessonGameData(mission), [mission]);

  return (
    <section
      aria-label="มินิเกมทบทวนบทเรียน"
      className="rounded-3xl bg-white border-2 border-[#E2DCFB] p-4 shadow-[0_4px_0_#E8E2FF] space-y-3.5"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="w-8 h-8 rounded-xl bg-[#3A00F8] text-[#FFF839] flex items-center justify-center shrink-0">
            <Gamepad2 className="w-4 h-4" />
          </span>
          <div>
            <h3 className="text-sm font-extrabold text-[#1E1642] leading-tight">
              มินิเกมทบทวน (6 โหมด)
            </h3>
            <p className="text-[11px] text-[#5A5478]">
              เลือกเล่นเกมที่ชอบเพื่อย้ำความเข้าใจจากบทเรียนนี้
            </p>
          </div>
        </div>
      </div>

      {/* 6-Game Selector Pills */}
      <div className="flex gap-1.5 overflow-x-auto pb-1 -mx-1 px-1">
        {GAME_META.map((g) => {
          const Icon = g.icon;
          const active = activeGame === g.id;
          return (
            <button
              key={g.id}
              type="button"
              onClick={() => setActiveGame(g.id)}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-bold whitespace-nowrap transition-all shrink-0 cursor-pointer ${
                active
                  ? 'bg-[#3A00F8] text-white shadow-xs'
                  : 'bg-[#F3F0FF] text-[#3B3363] hover:bg-[#E7E1FF]'
              }`}
            >
              <Icon className={`w-3.5 h-3.5 ${active ? 'text-[#FFF839]' : 'text-[#3A00F8]'}`} />
              <span>{g.shortLabel}</span>
            </button>
          );
        })}
      </div>

      {/* Active Game Stage */}
      <div className="pt-1">
        {activeGame === 'memory' && (
          <MemoryMatchGame pairs={data.pairs} seed={mission.missionId} />
        )}
        {activeGame === 'flashcards' && <FlashcardsGame pairs={data.pairs} />}
        {activeGame === 'hangman' && <WordGuessGame puzzle={data.wordPuzzle} />}
        {activeGame === 'sequence' && (
          <SequenceOrderingGame items={data.sequence} seed={mission.missionId} />
        )}
        {activeGame === 'reveal' && <TileRevealGame puzzle={data.revealPuzzle} />}
        {activeGame === 'timed-quiz' && (
          <TimedRecallQuizGame questions={data.timedQuestions} />
        )}
      </div>
    </section>
  );
}
