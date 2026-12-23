import { test } from "node:test"
import assert from "node:assert/strict"
import { acceptsAnswer, adaptSession, getLessons, getStats, scopeKey, YASASHI_KANJI_CURRICULUM } from "../adapters/yasashiKanji.js"
import { YASASHI_KANJI_CHAPTERS } from "../constants/yasashiN3.js"
import { saveFlashcards, restoreFlashcards, reconcile, recordAnswer, readSnapshot } from "./yasashiKanjiStorage.js"
import { getTypingProgressKey } from "./typingSession.js"

const request = {
  curriculum: YASASHI_KANJI_CURRICULUM, contentType: "vocabulary",
  selections: [{ chapter: 1, lesson: 2 }, { chapter: 2, lesson: 3 }],
  mode: "flashcard", directions: ["jp_vi", "vi_jp"], limit: 1,
}
const cards = request.directions.map((direction, i) => ({
  id: "q" + i, direction, itemType: "vocabulary", itemId: "word",
  front: i ? "lần sau" : "次回", back: { word: "次回", meaning: "lần sau", hiragana: "じかい" },
}))
const response = {
  ...request, success: true, reviewId: "session", expiresAt: "2026-12-30T00:00:00Z",
  progress: { total: 2, remaining: 2, selectedVocabs: 1, reviewedVocabs: 0, completed: false },
  data: { mode: request.mode, total: 2, cards },
}

function storage(t) {
  const values = new Map()
  const original = Object.getOwnPropertyDescriptor(globalThis, "localStorage")
  Object.defineProperty(globalThis, "localStorage", { configurable: true, value: {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  } })
  t.after(() => {
    if (original) Object.defineProperty(globalThis, "localStorage", original)
    else delete globalThis.localStorage
  })
}

test("only available pairs, including future chapters, and distinct direct words", () => {
  assert.throws(() => getLessons({ success: true, data: [{ week: 1, days: [] }] }))
  assert.deepEqual([...getLessons({ success: true, data: [{ chapter: 9, lessons: [
    { lesson: 1, vocabularyCount: 0 }, { lesson: 2, vocabularyCount: 3 },
  ] }] })], ["9.2"])
  const entry = { kanjiId: { _id: "k" }, vocabularyIds: [{ _id: "a" }] }
  const stats = getStats({ success: true, total: 2, data: ["a", "b"].map(_id =>
    ({ _id, word: "回", meaning: "lần" })) }, { success: true, data: [entry, entry] })
  assert.deepEqual([stats.kanji, stats.direct, stats.total], [1, 1, 2])
})

test("scope ignores pair order but preserves direction order and limit", () => {
  assert.equal(scopeKey(request), scopeKey({ ...request, selections: request.selections.toReversed() }))
  assert.notEqual(scopeKey(request), scopeKey({ ...request, directions: request.directions.toReversed() }))
  assert.notEqual(scopeKey(request), scopeKey({ ...request, limit: 10 }))
})

test("server-managed answer bookkeeping counts unique words across directions", t => {
  storage(t)
  const session = adaptSession(response, request)
  assert.deepEqual(session.cards.map(q => q.back), ["lần sau", "次回"])
  assert.throws(() => adaptSession({ ...response, data: {} }, request))
  const pending = new Map(cards.map(q => [q.id, q.itemId]))
  localStorage.setItem(scopeKey(request), JSON.stringify({ reviewId: session.reviewId }))
  const save = (i, remaining) => recordAnswer({ success: true, data: {
    reviewId: session.reviewId, itemId: "word", itemType: "vocabulary", completed: true, remaining,
  } }, request, session, cards[i], pending)
  assert.throws(() => save(0, 0))
  assert.equal(pending.size, 2)
  assert.equal(save(0, 1).reviewedVocabs, 0)
  assert.equal(save(0, 1).completed, false)
  assert.equal(save(1, 0).reviewedVocabs, 1)
  assert.equal(readSnapshot(scopeKey(request)).progress.completed, true)
})

test("resume removes confirmed cards and preserves current face and repetition", t => {
  storage(t)
  const session = adaptSession(response, request)
  const key = session.typingSessionId
  localStorage.setItem(key, JSON.stringify({ list: cards, index: 1, showAnswer: true, repeatMap: { q1: 2 } }))
  session.cards.shift()
  reconcile(session)
  const saved = readSnapshot(key)
  assert.deepEqual(saved.list.map(q => q.id), ["q1"])
  assert.equal(saved.index, 0)
  assert.equal(saved.showAnswer, true)
  assert.equal(saved.repeatMap.q1, 2)
})

test("resume keeps fresh choices and only confirmed history", t => {
  storage(t)
  const session = { mode: "quiz", typingSessionId: "quiz", questions: [{ id: "q1", choices: ["new"] }] }
  localStorage.setItem("quiz", JSON.stringify({ history: cards }))
  reconcile(session)
  assert.equal(readSnapshot("quiz").index, 1)
  assert.deepEqual(session.questions[1].choices, ["new"])
})

test("typing restores by id, retaining hints and drafts", t => {
  storage(t)
  const key = getTypingProgressKey("typing")
  localStorage.setItem(key, JSON.stringify({ index: 1, entries: {
    q0: { submitted: true }, q1: { hints: [0], cells: ["じ"] },
  } }))
  const session = { mode: "typing", typingSessionId: "typing", questions: [cards[1]] }
  reconcile(session, { questions: cards })
  assert.equal(readSnapshot(key).index, 1)
  assert.deepEqual(readSnapshot(key).entries.q1, { hints: [0], cells: ["じ"] })
})

test("typing accepts kana alternatives without splitting Vietnamese meanings", () => {
  const q = { direction: "vi_jp", acceptedAnswers: ["次回", "じかい"] }
  assert.ok(acceptsAnswer(q, "〜ジ・カ イ。．.～"))
  assert.ok(!acceptsAnswer(q, "じか"))
  assert.ok(!acceptsAnswer({ direction: "jp_vi", acceptedAnswers: ["lầnsau,lầntới"] }, "lần sau"))
})

test("Kanji outline is fixed and independent of imported chapters", () => {
  assert.deepEqual(YASASHI_KANJI_CHAPTERS.map(c => c.items.length), [3,3,3,3,3,3,3,3,2])
})

test("local flashcards restore order, position, repeat queue and completion by ID", t => {
  storage(t)
  const session = adaptSession(response, request)
  const meta = { request, reviewId: session.reviewId, deckKey: "deck" }
  const state = {
    list: [...session.cards].reverse(), index: 1, repeatMap: { q0: 1 },
    showAnswer: true, listening: true,
    progress: { reviewedVocabs: 0, total: 2, completed: false },
  }
  assert.ok(saveFlashcards(meta, state))
  const saved = readSnapshot(scopeKey(request))
  assert.equal(saved.list, undefined)
  assert.deepEqual(saved.repeatIds, ["q0"])
  assert.equal(saved.progress.unknown, 1)
  assert.ok(saved.updatedAt)
  const restored = restoreFlashcards(saved, session.cards)
  assert.equal(restored.list[restored.index], session.cards[0])
  assert.ok(restored.showAnswer && restored.listening)
  assert.equal(restoreFlashcards(saved, []), null)
  assert.equal(restoreFlashcards({ ...saved, index: 2 }, session.cards), null)
  saveFlashcards(meta, { ...state, list: [], index: 0,
    progress: { reviewedVocabs: 2, total: 2, completed: true } })
  const done = restoreFlashcards(readSnapshot(scopeKey(request)), session.cards)
  assert.deepEqual(done.list, [])
  assert.equal(done.progress.unknown, 0)
  assert.equal(done.progress.completed, true)
})

test("quota failure keeps the queue in memory and reports a non-durable write", t => {
  storage(t)
  const meta = { request: { ...request, limit: 50 }, reviewId: "quota" }
  localStorage.setItem = () => { throw new Error("quota") }
  assert.equal(saveFlashcards(meta, { list: cards, index: 0, repeatMap: {} }), false)
  assert.deepEqual(readSnapshot(scopeKey(meta.request)).queue, ["q0", "q1"])
})
