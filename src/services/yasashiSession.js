import { adaptSession, scopeKey, requireData } from "../adapters/yasashiKanji"
import { getRelatedWords, openKanjiSession } from "./kanjiCurriculum.service"
import { invalidate, readSnapshot, reconcile, restoreFlashcards, storeFlashcardValue } from "../utils/yasashiKanjiStorage"

export async function loadYasashiSession({ reviewId, ...request }, navigationKey, signal) {
  const key = scopeKey(request)
  const saved = readSnapshot(key)
  const flashcard = request.mode === "flashcard"
  const matches = saved?.reviewId && saved.progress && (!reviewId || saved.reviewId === reviewId)
  if (matches && flashcard && saved.deckKey &&
      (!saved.progress.completed || saved.navigationKey === navigationKey)) {
    const cards = readSnapshot(saved.deckKey)
    const restored = cards?.length === saved.progress.total && restoreFlashcards(saved, cards)
    if (restored) {
      const { deckKey, expiresAt, progress } = saved
      return { mode: request.mode, cards, restored, reviewId: saved.reviewId, progress, expiresAt,
        typingSessionId: key, flashMeta: { request, reviewId: saved.reviewId, expiresAt, deckKey, navigationKey } }
    }
  }
  if (reviewId && (saved?.reviewId !== reviewId || Date.parse(saved.expiresAt) <= Date.now())) {
    invalidate(request, reviewId)
    throw new Error("Phiên không còn hiệu lực. Hãy mở lại từ cấu hình.")
  }
  if (!flashcard && matches && saved.questions?.length && !saved.progress.completed &&
      Date.parse(saved.expiresAt) > Date.now()) {
    const typingSessionId = request.curriculum + ":" + saved.reviewId
    const history = request.mode === "quiz" ? readSnapshot(typingSessionId)?.history ?? [] : []
    const questions = [...history, ...saved.questions]
    const completed = new Set(saved.completedIds)
    const pending = saved.questions.filter(q => !completed.has(q.id))
    if (pending.length === saved.progress.remaining) {
      return { ...saved, mode: request.mode, typingSessionId, questions,
        pending: pending.map(q => [q.id, q.itemId]) }
    }
  }
  let words = []
  if (request.mode === "quiz") {
    const response = await getRelatedWords(request.curriculum, request.selections, signal)
    requireData(response?.success && Array.isArray(response.data))
    words = response.data
  }
  const body = reviewId ? { ...request, reviewId } : request
  const response = await openKanjiSession(body, signal)
  if (signal?.aborted) return
  const session = adaptSession(response, body, words)
  const { expiresAt, progress } = session
  const snapshot = { request, reviewId: session.reviewId, expiresAt, progress }
  if (progress.completed) {
    localStorage.setItem(key, JSON.stringify(snapshot))
    throw new Error("Phiên này đã hoàn thành. Máy chủ chưa hỗ trợ tạo lại cùng cấu hình. Hãy chọn phạm vi khác hoặc chờ phiên hết hạn.")
  }
  if (flashcard) {
    const deckKey = session.typingSessionId + ":cards"
    const stored = storeFlashcardValue(deckKey, session.cards)
    session.flashMeta = { request, reviewId: session.reviewId, expiresAt, deckKey, navigationKey }
    session.storageFailed = !stored
    if (saved?.reviewId === session.reviewId && !saved.progress.completed && !saved.deckKey) {
      // Migrate the old full-card queue after the server has reconciled known cards.
      const legacy = readSnapshot(session.typingSessionId)
      if (legacy?.list?.length) {
        const ids = new Set(session.cards.map(card => card.id))
        const queue = legacy.list.map(card => card.id).filter(id => ids.delete(id))
        queue.push(...ids)
        session.restored = restoreFlashcards({ ...legacy, queue, progress }, session.cards)
      }
    }
    session.typingSessionId = key
    return session
  }
  session.pending = session.questions.map(q => [q.id, q.itemId])
  reconcile(session, saved?.reviewId === session.reviewId ? saved : null)
  if (session.mode === "typing") {
    snapshot.questions = session.questions
    const pending = new Set(session.pending.map(([id]) => id))
    snapshot.completedIds = session.questions.filter(q => !pending.has(q.id)).map(q => q.id)
  }
  if (session.mode === "quiz") snapshot.questions = session.questions.filter(q => !q.selected)
  localStorage.setItem(key, JSON.stringify(snapshot))
  return session
}

