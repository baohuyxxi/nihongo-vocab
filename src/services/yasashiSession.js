import { adaptSession, requireData, validTypingDirections } from "../adapters/yasashiKanji"
import { getRelatedWords, openKanjiSession } from "./kanjiCurriculum.service"
import {
  latestSession, readSnapshot, replaceSession, restoreSession, sessionKey,
} from "../utils/yasashiKanjiStorage"
import { migrateKanjiSessions } from "../utils/migrateKanjiSessions"

export async function loadYasashiSession({ reviewId, ...request }, navigationKey, signal) {
  migrateKanjiSessions()
  const key = sessionKey(request.mode)
  const saved = readSnapshot(key)
  const reload = saved && saved.navigationKey === navigationKey
  if (request.mode === "writing") {
    const session=latestSession("writing",true)
    if (!session || session.reviewId!==reviewId) throw new Error("Phiên viết đã hết hạn hoặc được thay thế.")
    return session
  }
  if (reviewId || reload) {
    const session = latestSession(request.mode, reload)
    if (!session || (reviewId && session.reviewId !== reviewId)) {
      throw new Error("Phiên đã hết hạn hoặc được thay thế. Hãy quay lại chọn bài.")
    }
    return session
  }

  // Start never sends an old reviewId or changes the selected scope.
  if (request.mode === "typing" && !validTypingDirections(request.directions)) {
    throw new Error("Hướng ôn Điền từ không hợp lệ. Hãy chọn lại hướng ôn.")
  }
  const response = await openKanjiSession(request, signal)
  if (signal?.aborted) return
  if (response?.success && (response.reviewId === saved?.reviewId ||
      response.progress?.completed || response.progress?.remaining < response.progress?.total ||
      response.progress?.reviewedVocabs > 0)) {
    throw new Error("Máy chủ trả lại phiên cũ và chưa hỗ trợ tạo phiên mới cho cấu hình này. Phiên đã lưu được giữ nguyên.")
  }
  let words = []
  if (request.mode === "quiz") {
    const related = await getRelatedWords(request.curriculum, request.selections, signal)
    if (signal?.aborted) return
    requireData(related?.success && Array.isArray(related.data))
    words = related.data
  }
  const { reviewId: id, expiresAt, progress, cards, questions } = adaptSession(response, request, words)
  const snapshot = { request, reviewId: id, expiresAt, progress, cards, questions,
    navigationKey, updatedAt: Date.now() }
  const session = restoreSession(snapshot, null)
  requireData(session)
  if (readSnapshot(key)?.reviewId !== saved?.reviewId) {
    throw new Error("Phiên đã thay đổi trong lúc tải. Hãy quay lại chọn bài.")
  }
  replaceSession(snapshot)
  return session
}
