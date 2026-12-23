import { adaptSession, scopeKey, requireData } from "../adapters/yasashiKanji"
import { getRelatedWords, openKanjiSession } from "./kanjiCurriculum.service"
import { invalidate, readSnapshot, reconcile } from "../utils/yasashiKanjiStorage"

export async function loadYasashiSession({ reviewId, ...request }) {
  const key = scopeKey(request)
  const saved = readSnapshot(key)
  if (reviewId && (saved?.reviewId !== reviewId || Date.parse(saved.expiresAt) <= Date.now())) {
    invalidate(request, reviewId)
    throw new Error("Phiên không còn hiệu lực. Hãy mở lại từ cấu hình.")
  }
  let words = []
  if (request.mode === "quiz") {
    const response = await getRelatedWords(request.curriculum, request.selections)
    requireData(response?.success && Array.isArray(response.data))
    words = response.data
  }
  const body = reviewId ? { ...request, reviewId } : request
  const session = adaptSession(await openKanjiSession(body), body, words)
  const { expiresAt, progress } = session
  const snapshot = { request, reviewId: session.reviewId, expiresAt, progress }
  if (progress.completed) {
    localStorage.setItem(key, JSON.stringify(snapshot))
    throw new Error("Phiên này đã hoàn thành. Máy chủ chưa hỗ trợ tạo lại cùng cấu hình. Hãy chọn phạm vi khác hoặc chờ phiên hết hạn.")
  }
  session.pending = (session.cards || session.questions).map(q => [q.id, q.itemId])
  reconcile(session, saved?.reviewId === session.reviewId ? saved : null)
  if (session.mode === "typing") snapshot.questions = session.questions
  if (session.mode === "quiz") snapshot.questions = session.questions.filter(q => !q.selected)
  localStorage.setItem(key, JSON.stringify(snapshot))
  return session
}

