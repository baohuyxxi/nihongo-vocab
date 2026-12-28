import { latestSession, replaceSession } from "../utils/yasashiKanjiStorage.js"
import { openKanjiSession, saveKanjiAnswer } from "./kanjiCurriculum.service.js"
import { requireData, pairKey } from "../adapters/yasashiKanji.js"

export function sameWritingScope(a, b) {
  const key = (r) =>
    JSON.stringify([
      r.curriculum,
      r.selections.map(pairKey).sort(),
      r.limit,
      r.directions,
      [...r.kanjiIds].sort(),
    ])
  return a?.mode === "writing" && b?.mode === "writing" && key(a) === key(b)
}

function persist(snapshot) {
  try {
    replaceSession(snapshot)
  } catch {
    throw new Error("Không thể lưu tiến độ trên thiết bị. Kiểm tra dung lượng và quyền lưu trữ.")
  }
}

function storeResponse(response, request) {
  const { reviewId, expiresAt, progress, data } = response
  requireData(
    response.success &&
      reviewId &&
      data?.mode === "writing" &&
      Array.isArray(data.questions) &&
      Array.isArray(data.results) &&
      data.questions.length === progress.remaining &&
      Number.isInteger(data.revision),
  )
  const prior = latestSession("writing", true)
  const deck = data.deck ?? data.questions
  const cursor =
    prior?.reviewId === reviewId && prior.revision === data.revision ? prior.index : undefined
  const index = deck[cursor]
    ? cursor
    : Math.max(
        0,
        deck.findIndex((q) => q.id === data.questions[0]?.id),
      )
  const snapshot = {
    index,
    request,
    reviewId,
    expiresAt,
    progress,
    ...data,
    remote: true,
    updatedAt: Date.now(),
  }
  persist(snapshot)
  return snapshot
}

export async function startWriting(request) {
  const existing = latestSession("writing")
  if (sameWritingScope(existing?.request, request)) return existing.reviewId
  const key = "yasashi-n3-kanji:writing:client"
  const clientId = localStorage.getItem(key) || crypto.randomUUID()
  localStorage.setItem(key, clientId)
  const response = await openKanjiSession({ ...request, clientId })
  return storeResponse(response, request).reviewId
}

export async function resumeWriting(reviewId, request, signal) {
  const saved = latestSession("writing", true)
  if (!reviewId || (saved && saved.reviewId !== reviewId))
    throw new Error("Phiên viết đã hết hạn hoặc được thay thế.")
  // Older device-only sessions keep their original IDs and progress.
  if (saved && !saved.remote) return saved
  const response = await openKanjiSession({ reviewId }, signal)
  if (signal?.aborted) return
  const latest = latestSession("writing", true)
  if (latest && (latest.reviewId !== reviewId || latest.revision > response.data.revision))
    throw new Error("Phiên đã thay đổi. Hãy tải lại.")
  requireData(response.reviewId === reviewId && sameWritingScope(response, request))
  return storeResponse(response, request)
}

function checkedSnapshot(current) {
  const saved = latestSession("writing")
  if (saved?.reviewId !== current.reviewId || saved.revision !== current.revision)
    throw new Error("Phiên đã thay đổi. Hãy tải lại.")
  return saved
}

export function moveWriting(current, index) {
  const saved = checkedSnapshot(current)
  const next = {
    ...saved,
    ...(!saved.remote && { deck: current.deck }),
    index,
    updatedAt: Date.now(),
  }
  persist(next)
  return { ...next, deck: current.deck }
}

export async function saveWriting(current, question, action, assessment, elapsed) {
  const saved = checkedSnapshot(current)
  const deck = current.deck
  const seconds = Math.max(0, elapsed)
  const previous = saved.results.find((r) => r.kanjiId === question.id)
  const checking = action === "check"
  const known = new Set(deck.map((q) => q.id))
  for (const q of saved.questions) known.delete(q.id)
  if (action === "known") known.add(question.id)
  if (action === "retry") known.delete(question.id)
  const done = known.has(question.id)
  const {
    grade = "ungraded",
    order = false,
    direction = false,
    shape = false,
  } = assessment ?? previous ?? {}
  let result
  if (saved.remote) {
    // Never send a self-rating to an older server that treats a grade as completion.
    if (!saved.deck) throw new Error("Máy chủ chưa hỗ trợ tự đánh giá V1.1. Hãy cập nhật backend.")
    const { data } = await saveKanjiAnswer({
      reviewId: saved.reviewId,
      itemId: question.id,
      revision: saved.revision,
      action,
      seconds,
      ...(checking && { grade, order, direction, shape }),
    })
    checkedSnapshot(current)
    requireData(
      data.reviewId === saved.reviewId &&
        data.revision === saved.revision + 1 &&
        data.result?.kanjiId === question.id &&
        data.completed === done,
    )
    result = data.result
  } else {
    result = {
      kanjiId: question.id,
      grade,
      order,
      direction,
      shape,
      attempts: (previous?.attempts ?? 0) + Number(checking && grade !== "ungraded"),
      completions: Number(grade === "good"),
      memory: checking ? previous?.memory : action,
      seconds: (previous?.seconds ?? 0) + seconds,
      needsPractice: !done,
    }
  }
  const results = [...saved.results.filter((r) => r.kanjiId !== question.id), result]
  const questions = deck.filter((q) => !known.has(q.id))
  const progress = {
    ...saved.progress,
    remaining: questions.length,
    reviewedVocabs: saved.progress.total - questions.length,
    completed: !questions.length,
  }
  let index = current.index
  if (!checking && questions.length) {
    for (let step = 1; step <= deck.length; step++) {
      const candidate = (current.index + step) % deck.length
      if (!known.has(deck[candidate].id)) {
        index = candidate
        break
      }
    }
  }
  const next = {
    ...saved,
    revision: saved.revision + 1,
    updatedAt: Date.now(),
    index,
    results,
    questions,
    progress,
    ...((saved.deck || !saved.remote) && { deck }),
  }
  persist(next)
  return next
}
