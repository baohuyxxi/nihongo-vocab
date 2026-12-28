import { requireData, YASASHI_KANJI_CURRICULUM } from "../adapters/yasashiKanji.js"
import { getTypingProgressKey } from "./typingSession.js"

export const sessionKey = mode => YASASHI_KANJI_CURRICULUM + ":session:" + mode
export const progressKey = mode => mode === "typing"
  ? getTypingProgressKey(YASASHI_KANJI_CURRICULUM)
  : YASASHI_KANJI_CURRICULUM + ":progress:" + mode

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
  const key = progressKey("flashcard")
  const current = readSnapshot(key)
  if (current && current.reviewId !== meta.reviewId) return false
  return storeFlashcardValue(key, {
    ...meta, ...settings, queue, repeatIds, updatedAt: Date.now(),
    progress: { ...state.progress, remaining: queue.length, unknown: repeatIds.length },
  })
}

// Commit the validated replacement before resetting its companion progress.
// Roll back a partial migration if the second write exceeds the storage quota.
export function replaceSession(snapshot, progress = null) {
  const { mode } = snapshot.request
  const key = sessionKey(mode)
  const companion = progressKey(mode)
  const previous = localStorage.getItem(key)
  localStorage.setItem(key, JSON.stringify(snapshot))
  try {
    if (progress) localStorage.setItem(companion, JSON.stringify(progress))
    else localStorage.removeItem(companion)
    volatile.delete(companion)
  } catch (error) {
    if (previous === null) localStorage.removeItem(key)
    else localStorage.setItem(key, previous)
    throw error
  }
}

export function invalidate(request, reviewId) {
  const key = sessionKey(request.mode)
  if (readSnapshot(key)?.reviewId !== reviewId) return
  localStorage.removeItem(key)
  localStorage.removeItem(progressKey(request.mode))
}

export function restoreSession(snapshot, detail, allowCompleted = false) {
  const { request, reviewId, expiresAt, progress } = snapshot ?? {}
  if (!isKanjiBook(request) || !reviewId || !request.selections?.length ||
      !request.directions?.length || !progress || !(Date.parse(expiresAt) > Date.now())) return null
  const { mode } = request
  if(mode==="writing"){
    const {questions,results,revision}=snapshot
    if(!Array.isArray(request.kanjiIds)||!Array.isArray(questions)||!Array.isArray(results)||
       !Number.isInteger(revision)||questions.length!==progress.remaining||
       progress.completed!==!questions.length||(progress.completed&&!allowCompleted)||
       questions.some(q=>!q?.id||!q.kanji||!Array.isArray(q.examples)||
        ![q.meanings,q.hanViet,q.on,q.kun].every(Array.isArray)))return null
    return {...snapshot,mode}
  }
  if (mode === "flashcard") {
    const { cards, navigationKey } = snapshot
    if (!Array.isArray(cards) || !cards.length || cards.length !== progress.total ||
        (!detail && cards.some(card => !card?.id || !card.front || !card.back))) return null
    const restored = detail && restoreFlashcards(detail, cards)
    if (detail && (detail.reviewId !== reviewId || !restored)) return null
    const current = restored?.progress ?? progress
    if (current.completed !== (current.remaining === 0) || (current.completed && !allowCompleted)) return null
    return { ...snapshot, progress: current, mode, restored, typingSessionId: progressKey(mode),
      flashMeta: { reviewId, navigationKey } }
  }
  const { questions } = snapshot
  if (!Array.isArray(questions) || !questions.length || progress.completed ||
      !questions.every(q => q?.id && q.itemId && q.question && q.correct)) return null
  if (snapshot.completedIds && !Array.isArray(snapshot.completedIds)) return null
  const completed = new Set(snapshot.completedIds)
  const pending = questions.filter(q => !completed.has(q.id)).map(q => [q.id, q.itemId])
  if (pending.length !== progress.remaining || !pending.length || detail?.completed) return null
  const history = mode === "quiz" ? detail?.history ?? [] : []
  if (!Array.isArray(history) || history.some(q => !q?.id)) return null
  return { ...snapshot, mode, questions: history.concat(questions), pending,
    typingSessionId: mode === "typing" ? YASASHI_KANJI_CURRICULUM : progressKey(mode) }
}

export function latestSession(mode, allowCompleted = false) {
  const snapshot = readSnapshot(sessionKey(mode))
  if (snapshot?.request?.mode !== mode) return null
  return restoreSession(snapshot, readSnapshot(progressKey(mode)), allowCompleted)
}

export function recordAnswer(response, request, session, question, pending) {
  const { data } = response || {}
  requireData(response?.success && data?.completed === true && data.reviewId === session.reviewId &&
    data.itemId === question.itemId && data.itemType === question.itemType &&
    Number.isInteger(data.remaining) && data.remaining >= 0)
  const key = sessionKey(request.mode)
  const saved = readSnapshot(key)
  requireData(saved?.reviewId === session.reviewId)
  const next = new Map(pending)
  next.delete(question.id)
  if (next.size !== data.remaining) {
    throw new Error("Tiến độ trên máy chủ đã thay đổi. Hãy tải lại phiên để đồng bộ.")
  }
  const progress = { ...session.progress, remaining: data.remaining, completed: data.remaining === 0,
    reviewedVocabs: session.progress.selectedVocabs - new Set(next.values()).size }
  const snapshot = { ...saved, progress, updatedAt: Date.now() }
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
