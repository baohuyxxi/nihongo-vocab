import { requireData, scopeKey, YASASHI_KANJI_CURRICULUM } from "../adapters/yasashiKanji.js"
import { getTypingProgressKey } from "./typingSession.js"

export function readSnapshot(key) {
  try { return JSON.parse(localStorage.getItem(key)) } catch { return null }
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
  if (session.mode === "quiz" && snapshot.questions) {
    snapshot.questions = snapshot.questions.filter(q => q.id !== question.id)
  }
  if (progress.completed) delete snapshot.questions
  localStorage.setItem(key, JSON.stringify(snapshot))
  pending.delete(question.id)
  return progress
}

export const isKanjiBook = config => config?.curriculum === YASASHI_KANJI_CURRICULUM
