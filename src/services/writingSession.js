import { latestSession, replaceSession } from "../utils/yasashiKanjiStorage.js"
import { createTypingSessionId } from "../utils/typingSession.js"
import { shuffle } from "../utils/shuffle.js"
import { WRITING_DIRECTIONS, requireData, pairKey } from "../adapters/yasashiKanji.js"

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

// Build the compact question deck from the already populated curriculum entries.
// Only one local Writing snapshot is retained, independently of other modes.
export function startWriting(request, items) {
  const existing = latestSession("writing")
  if (sameWritingScope(existing?.request, request)) return existing.reviewId
  const [direction] = request.directions
  requireData(WRITING_DIRECTIONS.some((d) => d.key === direction))
  const byId = new Map(items.map((k) => [k._id, k]))
  const questions = shuffle(request.kanjiIds)
    .slice(0, request.limit ?? request.kanjiIds.length)
    .map((id) => {
      const k = byId.get(id)
      requireData(k && /^\p{Script=Han}$/u.test(k.kanji))
      return {
        id,
        kanji: k.kanji,
        direction,
        meanings: k.meanings,
        hanViet: k.hanViet ?? [],
        on: k.onyomi.map((r) => r.reading),
        kun: k.kunyomi.map((r) => r.reading),
        examples: k.examples,
      }
    })
  const total = questions.length
  requireData(total > 0)
  const reviewId = createTypingSessionId()
  persist({
    request,
    reviewId,
    questions,
    results: [],
    revision: 0,
    updatedAt: Date.now(),
    expiresAt: new Date(Date.now() + 7 * 86400000).toISOString(),
    progress: {
      total,
      remaining: total,
      reviewedVocabs: 0,
      selectedVocabs: total,
      completed: false,
    },
  })
  return reviewId
}

export function saveWriting(current, question, assessment, seconds) {
  const saved = latestSession("writing")
  if (
    saved?.reviewId !== current.reviewId ||
    saved.revision !== current.revision ||
    saved.questions[0]?.id !== question.id
  )
    throw new Error("Phiên đã hết hạn hoặc thay đổi ở tab khác. Hãy mở lại từ cấu hình.")
  const { grade, order, direction, shape } = assessment
  const done = grade === "good" || grade === "ungraded"
  const previous = saved.results.find((r) => r.kanjiId === question.id)
  const result = {
    kanjiId: question.id,
    grade,
    order,
    direction,
    shape,
    seconds: (previous?.seconds ?? 0) + Math.max(0, seconds),
    attempts: (previous?.attempts ?? 0) + Number(grade !== "ungraded"),
    completions: Number(grade === "good"),
    needsPractice: grade !== "good",
  }
  const results = [...saved.results.filter((r) => r.kanjiId !== question.id), result]
  const questions = done ? saved.questions.slice(1) : saved.questions
  const progress = {
    ...saved.progress,
    remaining: questions.length,
    reviewedVocabs: saved.progress.total - questions.length,
    completed: !questions.length,
  }
  const next = {
    ...saved,
    updatedAt: Date.now(),
    revision: saved.revision + 1,
    questions,
    results,
    progress,
  }
  persist(next)
  return next
}
