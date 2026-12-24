import test from "node:test"
import assert from "node:assert/strict"
import { tableScope, blankWord, wordBatches, wordPayload, fields, visibility, souRows, updateField } from "./vocabTable.js"

const scope = query => tableScope(new URLSearchParams(query))
test("Yasashi ignores legacy units and only accepts lessons in the chosen chapter", () => {
  for (let chapter = 1; chapter <= 9; chapter++) {
    const lesson = chapter === 9 ? 2 : 3
    const query = "source=yasashi&chapter=" + chapter
    assert.deepEqual(scope(query + "&lesson=" + lesson), { source: "yasashi", chapter, lesson })
    assert.equal(scope(query + "&lesson=" + (lesson + 1)).lesson, 1)
    assert.equal(scope(query + "&unit=2&n3Order=5").lesson, 1)
  }
  assert.deepEqual(scope("unit=3"), { source: "mimi_kara", lesson: 3 })
  assert.deepEqual(scope("source=sou_matome&week=4&day=5"), { source: "sou_matome", week: 4, day: 5 })
  assert.deepEqual(scope("lesson=7"), { source: "minna", lesson: 7 })
})

test("shared preferences preserve false, recover malformed values and add missing columns", () => {
  for (const bad of [null, [], "oops", { kana: "false" }]) {
    assert.deepEqual(visibility(bad), Object.fromEntries(fields.map(key => [key, true])))
  }
  const saved = visibility({ romaji: false, kana: true, obsolete: true })
  assert.equal(saved.romaji, false)
  assert.equal(saved["example.jp"], true)
  assert.equal("obsolete" in saved, false)
})

test("hidden fields, nested media and examples survive edits without legacy keys", () => {
  const row = blankWord(scope("source=yasashi&chapter=2&lesson=3"), [{ order: 7 }])
  const initial = { ...row, unit: 1, n3Topic: "abc", n3Order: 5, romaji: "kai",
    video: { url: "link", public_id: "id" }, example: { jp: "会", vi: "hội" } }
  const data = wordPayload(updateField(initial, "example.vi", "gặp"))
  assert.equal(data.source, "yasashi")
  assert.deepEqual([data.chapter, data.lesson, data.order], [2, 3, 8])
  assert.ok(["unit", "n3Order", "n3Topic", "_dirty", "_new"].every(k => !(k in data)))
  assert.deepEqual(data.video, initial.video)
  assert.equal(data.romaji, "kai")
  assert.deepEqual(data.example, { jp: "会", vi: "gặp" })
  assert.equal(initial.example.vi, "hội")
})

test("Sou Matome deduplicates links and preserves additional examples and readings", () => {
  const word = { _id: "a", word: "日", examples: [{ jp: "日", hiragana: "ひ" }, { jp: "日々" }] }
  const rows = souRows([{ vocabularyIds: [word] }, { vocabularyIds: [word] }])
  assert.equal(rows.length, 1)
  const saved = wordPayload(updateField(rows[0], "example.vi", "ngày"), true)
  assert.equal(saved.examples[0].hiragana, "ひ")
  assert.equal(saved.examples[1].jp, "日々")
  assert.equal(saved.word, "日")
})

test("large multilingual saves respect the byte limit and preserve row identity", () => {
  const rows = Array.from({ length: 1000 }, (_, i) => ({ _key: i, meaning: "雨".repeat(40) }))
  const batches = wordBatches(rows)
  assert.ok(batches.length > 1)
  assert.deepEqual(batches.flatMap(b => b.rows), rows)
  assert.ok(batches.every(b => new TextEncoder().encode(JSON.stringify(b.payload)).length <= 90 * 1024))
  assert.throws(() => wordBatches(rows, false, 20))
})
