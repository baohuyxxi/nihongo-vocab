import { test } from "node:test"
import assert from "node:assert/strict"
import { validTypingDirections, acceptsAnswer, adaptSession, getLessons, getStats, scopeKey, YASASHI_KANJI_CURRICULUM } from "../adapters/yasashiKanji.js"
import { YASASHI_KANJI_CHAPTERS } from "../constants/yasashiN3.js"
import { saveFlashcards, restoreFlashcards, latestSession, sessionKey, progressKey, replaceSession, recordAnswer, readSnapshot } from "./yasashiKanjiStorage.js"
import { migrateKanjiSessions } from "./migrateKanjiSessions.js"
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
  const values = {}
  const original = Object.getOwnPropertyDescriptor(globalThis, "localStorage")
  Object.defineProperties(values, {
    getItem: { value: key => values[key] ?? null },
    setItem: { writable: true, value: (key, value) => { values[key] = value } },
    removeItem: { value: key => { delete values[key] } },
  })
  Object.defineProperty(globalThis, "localStorage", { configurable: true, value: values })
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
  localStorage.setItem(sessionKey(request.mode), JSON.stringify({ reviewId: session.reviewId }))
  const save = (i, remaining) => recordAnswer({ success: true, data: {
    reviewId: session.reviewId, itemId: "word", itemType: "vocabulary", completed: true, remaining,
  } }, request, session, cards[i], pending)
  assert.throws(() => save(0, 0))
  assert.equal(pending.size, 2)
  assert.equal(save(0, 1).reviewedVocabs, 0)
  assert.equal(save(0, 1).completed, false)
  assert.equal(save(1, 0).reviewedVocabs, 1)
  assert.equal(readSnapshot(sessionKey(request.mode)).progress.completed, true)
})

const expiresAt = "2099-01-01T00:00:00Z"
const questions = cards.map(q => ({ ...q, question: q.front, correct: q.back.meaning, questionId: q.id }))

test("migration picks latest valid deck, preserves face and repeat order, and isolates other sources", t => {
  storage(t)
  const other = ["typingReviewProgress_v7:other", "n3ReviewSessionData", "yasashi:reviewSession:1",
    "reviewSessionData", "flashcardProgress", "yasashi-n3-kanji:enabled"]
  for (const key of other) localStorage.setItem(key, "true")
  for (const limit of [2, 1, 3]) {
    const config = { ...request, limit }
    const reviewId = String(limit).repeat(24)
    const deckKey = request.curriculum + ":" + reviewId + ":cards"
    localStorage.setItem(deckKey, JSON.stringify(adaptSession(response, request).cards))
    localStorage.setItem(scopeKey(config), JSON.stringify({
      reviewId, request: config, expiresAt, deckKey, updatedAt: limit,
      progress: response.progress, queue: [limit === 3 ? "invalid" : "q1", "q0"],
      repeatMap: { q1: 2 }, index: 1, showAnswer: true,
    }))
  }
  localStorage.setItem(getTypingProgressKey(request.curriculum + ":" + "a".repeat(24)), "{}")
  migrateKanjiSessions()
  migrateKanjiSessions()
  const session = latestSession("flashcard")
  assert.equal(session.request.limit, 2)
  assert.equal(session.restored.list[session.restored.index].id, "q0")
  assert.ok(session.restored.showAnswer)
  assert.equal(session.restored.repeatMap.q1, 2)
  assert.equal(Object.keys(localStorage).length, other.length + 2)
  for (const key of other) assert.equal(localStorage.getItem(key), "true")
})

test("migrates quiz history and typing drafts, replaces only the requested mode", t => {
  storage(t)
  for (const mode of ["quiz", "typing"]) {
    const config = { ...request, mode }
    const reviewId = (mode === "quiz" ? "a" : "b").repeat(24)
    const oldKey = request.curriculum + ":" + reviewId
    localStorage.setItem(scopeKey(config), JSON.stringify({ request: config, reviewId, expiresAt,
      questions: mode === "quiz" ? questions.slice(1) : questions,
      progress: { ...response.progress, remaining: 1 } }))
    if (mode === "quiz") localStorage.setItem(oldKey, JSON.stringify({ history: [questions[0]] }))
    else localStorage.setItem(getTypingProgressKey(oldKey), JSON.stringify({ index: 1, entries: {
      q0: { submitted: true }, q1: { hints: [0], cells: ["じ"] },
    } }))
  }
  migrateKanjiSessions()
  assert.equal(Object.keys(localStorage).length, 4)
  assert.equal(latestSession("quiz").questions.length, 2)
  assert.equal(readSnapshot(progressKey("quiz")).index, 1)
  assert.equal(latestSession("typing").pending[0][0], "q1")
  assert.deepEqual(readSnapshot(progressKey("typing")).entries.q1, { hints: [0], cells: ["じ"] })
  replaceSession({ request: { ...request, mode: "typing" }, reviewId: "new", expiresAt, questions, progress: response.progress })
  assert.equal(readSnapshot(progressKey("typing")), null)
  assert.equal(latestSession("typing").reviewId, "new")
  assert.equal(latestSession("quiz").questions.length, 2)
})

test("failed replacement preserves snapshot, completed and expired sessions cannot continue", t => {
  storage(t)
  const snapshot = { request, reviewId: "old", expiresAt, cards, progress: response.progress }
  replaceSession(snapshot)
  const original = localStorage.setItem
  localStorage.setItem = (key, value) => {
    if (key === progressKey("flashcard")) throw new Error("quota")
    original(key, value)
  }
  assert.throws(() => replaceSession({ ...snapshot, reviewId: "new" }, {}))
  assert.equal(latestSession("flashcard").reviewId, "old")
  replaceSession({ ...snapshot, expiresAt: "2000-01-01" })
  assert.equal(latestSession("flashcard"), null)
  replaceSession({ ...snapshot, progress: { ...response.progress, completed: true } })
  assert.equal(latestSession("flashcard"), null)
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
  const saved = readSnapshot(progressKey(request.mode))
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
  const done = restoreFlashcards(readSnapshot(progressKey(request.mode)), session.cards)
  assert.deepEqual(done.list, [])
  assert.equal(done.progress.unknown, 0)
  assert.equal(done.progress.completed, true)
})

test("quota failure keeps the queue in memory and reports a non-durable write", t => {
  storage(t)
  const meta = { request: { ...request, limit: 50 }, reviewId: "quota" }
  localStorage.setItem = () => { throw new Error("quota") }
  assert.equal(saveFlashcards(meta, { list: cards, index: 0, repeatMap: {} }), false)
  assert.deepEqual(readSnapshot(progressKey(request.mode)).queue, ["q0", "q1"])
})

test("Yasashi typing limits new directions and keeps readings tied to each vocabulary item", () => {
  for (const keys of [[], ["image"], ["jp_vi"], ["vi_jp", "jp_vi"], ["kanji", "image"]]) {
    assert.equal(validTypingDirections(keys), false)
  }
  const directions = ["vi_jp", "kanji"]
  const mode = "typing"
  const scope = { ...request, mode, directions }
  assert.ok(validTypingDirections(directions))
  const questions = directions.map((direction, i) => {
    assert.ok(validTypingDirections([direction]))
    const correct = i ? "じかい" : "次回"
    return {
      id: "q" + i, questionId: "q" + i, itemType: "vocabulary", itemId: "word", direction,
      question: i ? "次回" : "lần sau", correct, answer: correct,
      answerCells: Array.from(correct), cellCount: correct.length,
      acceptedAnswers: i ? ["じかい"] : ["次回", "じかい"],
    }
  })
  const { questions: [vi, reading] } = adaptSession({
    ...response, ...scope, data: { mode, questions, total: 2 },
  }, scope)
  assert.equal(vi.inputLength, 3)
  assert.ok(acceptsAnswer(vi, "次回"))
  assert.ok(acceptsAnswer(vi, "じかい"))
  assert.ok(acceptsAnswer(reading, "ジカイ"))
  assert.ok(!acceptsAnswer(reading, "次回"))
  assert.ok(!acceptsAnswer(reading, "こんかい"))
})
