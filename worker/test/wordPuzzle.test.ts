import assert from 'node:assert/strict';
import test from 'node:test';

const { clipText, pickPuzzleWord, splitGraphemes } = await import(
  '../../web/src/lib/word-puzzle.js'
);

const pair = (term: string, meaning = 'ความหมาย') => ({ term, meaning });

test('word puzzle never uses part of a phrase', () => {
  assert.equal(pickPuzzleWord([pair('Pay Yourself First')]), null);
  assert.equal(pickPuzzleWord([pair('20% Savings (ออมและลงทุน)')]), null);
  assert.equal(pickPuzzleWord([pair('Wind-down 30 นาที')]), null);
  assert.equal(pickPuzzleWord([pair('ออม ก่อนใช้')]), null);
  assert.equal(pickPuzzleWord([pair('Pomodoro technique')]), null);
  assert.equal(pickPuzzleWord([]), null);
});

test('word puzzle prefers a whole Thai term over an earlier English one', () => {
  assert.deepEqual(
    pickPuzzleWord([
      pair('Validation', 'รับรองความรู้สึก'),
      pair('Pay Yourself First'),
      pair('ออมก่อนใช้', 'กันเงินทันทีที่เงินเข้า'),
    ]),
    { word: 'ออมก่อนใช้', hint: 'กันเงินทันทีที่เงินเข้า' }
  );
});

test('word puzzle accepts a Thai name in brackets', () => {
  assert.equal(pickPuzzleWord([pair('Melatonin (เมลาโทนิน)')])?.word, 'เมลาโทนิน');
});

test('word puzzle falls back to a term that is one English word', () => {
  assert.equal(pickPuzzleWord([pair('Pay Yourself First'), pair('Pomodoro (25/5)')])?.word, 'POMODORO');
});

test('word puzzle counts Thai letters as readers see them', () => {
  assert.deepEqual(splitGraphemes('ก่อนใช้'), ['ก่', 'อ', 'น', 'ใ', 'ช้']);
  assert.equal(pickPuzzleWord([pair('น้ำ')]), null);
  assert.equal(pickPuzzleWord([pair('ความสุขส่วนตัว')]), null);
  assert.equal(pickPuzzleWord([pair('งบ'), pair('เงินออม')])?.word, 'เงินออม');
});

test('clipText cuts at a word boundary', () => {
  assert.equal(clipText('ออมก่อน', 20), 'ออมก่อน');
  const clipped = clipText('กันเงินออมทันทีที่เงินเดือนเข้า', 12);
  assert.ok(clipped.endsWith('…'));
  assert.ok(splitGraphemes(clipped).length <= 13);
});
