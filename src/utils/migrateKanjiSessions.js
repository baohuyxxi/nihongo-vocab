import { scopeKey, YASASHI_KANJI_CURRICULUM as book } from "../adapters/yasashiKanji.js"
import { getTypingProgressKey } from "./typingSession.js"
import {
  progressKey, readSnapshot, replaceSession, restoreSession, sessionKey,
} from "./yasashiKanjiStorage.js"

const modes = ["flashcard", "quiz", "typing"]

function candidate(saved) {
  const { request, reviewId, expiresAt } = saved
  const { mode } = request
  const oldKey = book + ":" + reviewId
  let detail = readSnapshot(mode === "typing" ? getTypingProgressKey(oldKey) : oldKey)
  const updatedAt = saved.updatedAt || detail?.updatedAt || detail?.startTime || Date.parse(expiresAt) - 7 * 86400000
  const snapshot = { request, reviewId, expiresAt, updatedAt, progress: saved.progress }
  if (mode === "flashcard") {
    if (saved.deckKey === oldKey + ":cards") {
      snapshot.cards = readSnapshot(saved.deckKey)
      const { index, queue, repeatIds, repeatMap, showAnswer, listening, startTime, totalTime, progress } = saved
      detail = { reviewId, index, queue, repeatIds, repeatMap, showAnswer, listening, startTime, totalTime, progress, updatedAt }
    } else if (Array.isArray(detail?.list)) {
      const { list, ...settings } = detail
      snapshot.cards = list
      snapshot.progress = { completed: false, total: list.length, remaining: list.length, reviewedVocabs: 0 }
      detail = { ...settings, reviewId, queue: list.map(q => q.id), progress: snapshot.progress }
    }
  } else {
    snapshot.questions = saved.questions
    if (mode === "quiz" && detail) {
      const key = progressKey(mode)
      detail = { ...detail, sessionKey: key, progressStorageKey: key, index: detail.history?.length ?? 0 }
    }
    if (mode === "typing") {
      snapshot.completedIds = saved.completedIds ?? saved.questions?.filter(q =>
        detail?.entries?.[q.id]?.submitted).map(q => q.id)
    }
  }
  return restoreSession(snapshot, detail) ? { snapshot, detail } : null
}

export function migrateKanjiSessions() {
  let keys
  try { keys = Object.keys(localStorage) } catch { return }
  const groups = new Map()
  const orphan = new Set(keys.filter(key =>
    /^(?:yasashi-n3-kanji:[a-f0-9]{24}(?::cards)?|typingReviewProgress_v7:yasashi-n3-kanji:[a-f0-9]{24})$/i.test(key)))
  for (const key of keys) {
    if (!key.startsWith(book + ":vocabulary:")) continue
    const saved = readSnapshot(key)
    const mode = saved?.request?.mode
    if (saved?.request?.curriculum !== book || !modes.includes(mode) || !saved.reviewId) continue
    const oldKey = book + ":" + saved.reviewId
    const companion = mode === "typing" ? getTypingProgressKey(oldKey) : oldKey
    orphan.delete(companion)
    orphan.delete(oldKey + ":cards")
    try {
      if (scopeKey(saved.request) !== key) continue
      const group = groups.get(mode) ?? { keys: [], latest: null }
      const entry = candidate(saved)
      if (entry && (!group.latest || entry.snapshot.updatedAt > group.latest.snapshot.updatedAt)) {
        group.latest = entry
      }
      group.keys.push(key)
      if (/^[a-f0-9]{24}$/i.test(saved.reviewId)) {
        group.keys.push(companion)
        if (mode === "flashcard") group.keys.push(oldKey + ":cards")
      }
      groups.set(mode, group)
    } catch {
      // Leave an unrecognized record untouched.
    }
  }
  try {
    for (const key of orphan) localStorage.removeItem(key)
  } catch {
    return
  }
  for (const [mode, { latest, keys: obsolete }] of groups) {
    try {
      const current = readSnapshot(sessionKey(mode))
      const currentDetail = readSnapshot(progressKey(mode))
      const updatedAt = currentDetail?.updatedAt ?? current?.updatedAt ?? 0
      if (latest && (!restoreSession(current, currentDetail, true) || latest.snapshot.updatedAt > updatedAt)) {
        replaceSession(latest.snapshot, latest.detail)
      }
      for (const key of obsolete) localStorage.removeItem(key)
    } catch {
      // Keep the original snapshot and progress available for a later retry.
    }
  }
}
