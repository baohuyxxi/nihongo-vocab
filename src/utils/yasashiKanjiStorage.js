import { requireData, scopeKey, YASASHI_KANJI_CURRICULUM } from "../adapters/yasashiKanji.js"
import { getTypingProgressKey } from "./typingSession.js"

// Keep a failed write available across in-app navigation, without claiming durability.
const volatile = new Map()

export function storeFlashcardValue(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
    volatile.delete(key)
    return true
  } catch {
    volatile.set(key, value)
    return false
  }
}

export function readSnapshot(key) {
  if (volatile.has(key)) return volatile.get(key)
  try { return JSON.parse(localStorage.getItem(key)) } catch { return null }
}

export function restoreFlashcards(saved, cards) {
  if (!Array.isArray(saved?.queue) || !Array.isArray(cards) ||
      cards.some(card => !card?.id || !card.front || !card.back)) return null
  const byId = new Map(cards.map(card => [card.id, card]))
  const list = saved.queue.map(id => byId.get(id))
  if (list.some(card => !card) || list.length !== saved.progress?.remaining ||
      new Set(saved.queue).size !== list.length || !Number.isInteger(saved.index) ||
      saved.index < 0 || saved.index >= Math.max(1, list.length)) return null
  return { ...saved, list }
}

export function saveFlashcards(meta, state) {
  const { list, ...settings } = state
  const queue = list.map(card => card.id)
  const repeatIds = queue.filter(id => state.repeatMap[id])
  return storeFlashcardValue(scopeKey(meta.request), {
    ...meta, ...settings, queue, repeatIds, updatedAt: Date.now(),
    progress: { ...state.progress, remaining: queue.length, unknown: repeatIds.length },
  })
}

export function invalidate(request, reviewId) {
  const key = scopeKey(request)
  if (readSnapshot(key)?.reviewId === reviewId) localStorage.removeItem(key)
}

export function reconcile(session, previous) {
  const key = session.typingSessionId
  if (session.cards) {
    const saved = readSnapshot(key)
    if (!saved?.list?.length) return
    const pending = new Map(session.cards.map(q => [q.id, q]))
    const list = []
    for (const { id } of saved.list) {
      if (pending.has(id)) list.push(pending.get(id))
      pending.delete(id)
    }
    list.push(...pending.values())
    const index = list.findIndex(q => q.id === saved.list[saved.index]?.id)
    localStorage.setItem(key, JSON.stringify({ ...saved, list, index: Math.max(index, 0),
      showAnswer: index >= 0 && saved.showAnswer }))
    return
  }

  const pending = new Set(session.questions.map(q => q.id))
  if (session.mode === "quiz") {
    const history = readSnapshot(key)?.history?.filter(q => !pending.has(q.id)) ?? []
    session.questions = [...history, ...session.questions]
    localStorage.setItem(key, JSON.stringify({ sessionKey: key, history, index: history.length }))
    return
  }

  const typingKey = getTypingProgressKey(key)
  const saved = readSnapshot(typingKey)
  if (!saved?.entries || !previous?.questions) return
  const currentId = previous.questions[saved.index]?.id
  const done = previous.questions.filter(q => !pending.has(q.id) && saved.entries[q.id]?.submitted)
  for (const id of pending) {
    if (saved.entries[id]?.submitted) delete saved.entries[id]
  }
  const index = session.questions.findIndex(q => q.id === currentId)
  session.questions = [...done, ...session.questions]
  localStorage.setItem(typingKey, JSON.stringify({ ...saved, completed: false, index: done.length + Math.max(0, index) }))
}

export function recordAnswer(response, request, session, question, pending) {
  const { data } = response || {}
  requireData(response?.success && data?.completed === true && data.reviewId === session.reviewId &&
    data.itemId === question.itemId && data.itemType === question.itemType &&
    Number.isInteger(data.remaining) && data.remaining >= 0)
  const key = scopeKey(request)
  const saved = readSnapshot(key)
  requireData(saved?.reviewId === session.reviewId)
  const next = new Map(pending)
  next.delete(question.id)
  if (next.size !== data.remaining) {
    throw new Error("Tiến độ trên máy chủ đã thay đổi. Hãy tải lại phiên để đồng bộ.")
  }
  const progress = { ...session.progress, remaining: data.remaining, completed: data.remaining === 0,
    reviewedVocabs: session.progress.selectedVocabs - new Set(next.values()).size }
  const snapshot = { ...saved, progress }
  if (session.mode === "typing") {
    snapshot.completedIds = [...(saved.completedIds ?? []), question.id]
  }
  if (session.mode === "quiz" && snapshot.questions) {
    snapshot.questions = snapshot.questions.filter(q => q.id !== question.id)
  }
  if (progress.completed) delete snapshot.questions
  localStorage.setItem(key, JSON.stringify(snapshot))
  pending.delete(question.id)
  return progress
}

export const isKanjiBook = config => config?.curriculum === YASASHI_KANJI_CURRICULUM
