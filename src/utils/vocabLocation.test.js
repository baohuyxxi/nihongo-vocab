import test from 'node:test'
import assert from 'node:assert/strict'
import { vocabLocation } from './vocabLocation.js'

for (const [input, book, location] of [
  [{ source: 'minna', lesson: 3 }, 'Minna no Nihongo', 'Bài 3'],
  [{ source: 'mimi_kara', lesson: 3, unit: 4 }, 'Mimi Kara Oboeru N3', 'Bài 3'],
  [{ source: 'mimi_kara', unit: 12, n3Order: 880 }, 'Mimi Kara Oboeru N3', 'Bài 12'],
  [{ unit: '2' }, 'Mimi Kara Oboeru N3', 'Bài 2'],
  [{ source: 'yasashi', chapter: 7, lesson: 2, section: '名詞' }, 'Yasashi Sensei N3', 'Chương 7 · Bài 2'],
  [{ source: 'yasashi', chapter: 9, lesson: 3 }, 'Yasashi Sensei N3', 'Chương 9'],
  [{ curriculum: 'sou-matome-n3-kanji', week: 1, day: 6 }, 'Sou Matome Kanji N3', 'Tuần 1 · Ngày 6'],
  [{ source: 'sou_matome', lesson: 3, order: 5 }, 'Sou Matome Kanji N3', ''],
  [{ source: 'custom', unit: 2, lesson: 3 }, 'Từ vựng cá nhân', ''],
  [{ source: 'minna', lesson: 0 }, 'Minna no Nihongo', ''],
  [{ source: 'yasashi', order: 5 }, 'Yasashi Sensei N3', ''],
  [{ topic: 'Du lịch' }, 'Chủ đề: Du lịch', ''],
]) {
  test(JSON.stringify(input), () => assert.deepEqual(vocabLocation(input), { book, location }))
}

test('does not guess a textbook from lesson or order', () => {
  for (const row of [{}, { lesson: 3 }, { order: 4 }, { source: 'unknown', unit: 2 }]) {
    assert.equal(vocabLocation(row), null)
  }
})
