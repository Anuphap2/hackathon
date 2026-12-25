export interface PuzzlePair {
  term: string;
  meaning: string;
}

export interface PuzzleWord {
  word: string;
  hint: string;
}

const MIN_THAI_LETTERS = 3;
const MAX_THAI_LETTERS = 8;
const THAI_WORD = /^[\u0E01-\u0E2E\u0E30-\u0E3A\u0E40-\u0E4E]+$/;
const ENGLISH_WORD = /^[A-Za-z]{3,12}$/;

function segment(text: string, granularity: 'grapheme' | 'word'): string[] {
  if (typeof Intl !== 'undefined' && 'Segmenter' in Intl) {
    const segmenter = new Intl.Segmenter('th', { granularity });
    return Array.from(segmenter.segment(text), (part) => part.segment);
  }
  return Array.from(text);
}

/** Letters as a reader sees them: Thai vowels and tone marks stay with their consonant. */
export function splitGraphemes(text: string): string[] {
  return segment(text.replace(/\s+/g, ''), 'grapheme');
}

/** Shorten text at a word boundary, so Thai is never cut inside a word. */
export function clipText(text: string, maxLetters: number): string {
  const trimmed = text.trim();
  if (segment(trimmed, 'grapheme').length <= maxLetters) return trimmed;
  let clipped = '';
  let used = 0;
  for (const word of segment(trimmed, 'word')) {
    const size = segment(word, 'grapheme').length;
    if (used + size > maxLetters) break;
    clipped += word;
    used += size;
  }
  if (!clipped) clipped = segment(trimmed, 'grapheme').slice(0, maxLetters).join('');
  return `${clipped.trimEnd()}…`;
}

function isThaiPuzzleWord(text: string): boolean {
  if (!THAI_WORD.test(text)) return false;
  const letters = splitGraphemes(text).length;
  return letters >= MIN_THAI_LETTERS && letters <= MAX_THAI_LETTERS;
}

/**
 * Pick a word for the guessing game: a whole Thai term first (the Thai name in
 * brackets counts, as in "Melatonin (เมลาโทนิน)"), then a term that is one
 * English word. A phrase is never cut down to one of its words.
 */
export function pickPuzzleWord(pairs: PuzzlePair[]): PuzzleWord | null {
  const terms = pairs.map(({ term, meaning }) => ({
    name: term.replace(/\([^)]*\)/g, ' ').trim(),
    bracketed: (term.match(/\(([^)]*)\)/)?.[1] ?? '').trim(),
    hint: meaning,
  }));

  for (const { name, bracketed, hint } of terms) {
    if (isThaiPuzzleWord(name)) return { word: name, hint };
    if (isThaiPuzzleWord(bracketed)) return { word: bracketed, hint };
  }
  for (const { name, hint } of terms) {
    if (ENGLISH_WORD.test(name)) return { word: name.toUpperCase(), hint };
  }
  return null;
}
