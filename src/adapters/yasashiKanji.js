export const YASASHI_KANJI_CURRICULUM = "yasashi-n3-kanji"
export const WRITING_DIRECTIONS = [
  { key: "meaning", label: "Nghĩa tiếng Việt → Viết Kanji" },
  { key: "reading", label: "Cách đọc → Viết Kanji" },
  { key: "combined", label: "Nghĩa và cách đọc → Viết Kanji" },
]
export const YASASHI_TYPING_DIRECTIONS = [
  { key: "vi_jp", label: "Việt → Nhật" },
  { key: "kanji", label: "Kanji → Cách đọc" },
]

export function validTypingDirections(directions) {
  return Array.isArray(directions) && directions.length > 0 &&
    directions.every(key => YASASHI_TYPING_DIRECTIONS.some(option => option.key === key))
}
export const pairKey = ({ chapter, lesson }) => chapter + "." + lesson
export const scopeKey = ({ selections, mode, directions, limit }) =>
  [YASASHI_KANJI_CURRICULUM, "vocabulary", selections.map(pairKey).sort().join(","), mode, directions.join(","), limit].join(":")

export function requireData(valid) {
  if (!valid) throw new Error("Dữ liệu API không hợp lệ. Kiểm tra phiên bản backend Yasashi Kanji.")
}

export function errorText(error) {
  const messages = {
    400: "Cấu hình không hợp lệ, không khớp phiên hoặc không có câu phù hợp.",
    404: "Không tìm thấy dữ liệu hoặc phiên ôn. Hãy mở lại từ cấu hình.",
    409: "Không khôi phục được câu hỏi. Hãy tải lại dữ liệu.",
    410: "Phiên đã hết hạn. Hãy mở lại sau khi máy chủ dọn phiên cũ.",
    500: "Máy chủ gặp lỗi. Vui lòng thử lại.",
  }
  return messages[error.response?.status] || (error.isAxiosError
    ? "Không thể kết nối hoặc đã quá thời gian chờ. Vui lòng thử lại."
    : error.message)
}

export function getLessons(response, writing = false) {
  requireData(response?.success && Array.isArray(response.data))
  const available = new Set()
  for (const group of response.data) {
    requireData(Number.isInteger(group?.chapter) && Array.isArray(group.lessons))
    for (const row of group.lessons) {
      requireData(Number.isInteger(row?.lesson) && Number.isInteger(row.vocabularyCount))
      if ((writing ? row.kanjiCount : row.vocabularyCount) > 0) available.add(pairKey({ chapter: group.chapter, lesson: row.lesson }))
    }
  }
  return available
}

export function getStats(words, entries) {
  requireData(words?.success && entries?.success && Array.isArray(entries.data) &&
    Array.isArray(words.data) && words.total === words.data.length &&
    words.data.every(w => w?._id && w.word && w.meaning) &&
    entries.data.every(e => Array.isArray(e?.vocabularyIds)))
  return {
    words: words.data,
    total: words.total,
    kanji: new Set(entries.data.map(e => e.kanjiId?._id).filter(Boolean)).size,
    direct: new Set(entries.data.flatMap(e => e.vocabularyIds.map(w => w?._id)).filter(Boolean)).size,
    image: words.data.some(w => w.image?.trim()),
    reading: words.data.some(w => w.hiragana || w.katakana || w.readings?.length),
  }
}

export function acceptsAnswer(q, input) {
  const normalize = value => value.normalize("NFC").replace(/[\s。．・.]/gu, "")
    .replace(/[ァ-ヶ]/gu, c => String.fromCharCode(c.charCodeAt(0) - 96))
    .replace(/[〜～]/gu, c => q.direction === "jp_vi" ? c : "")
  return q.acceptedAnswers.some(answer => normalize(answer) === normalize(input))
}

export function adaptSession(res, request, words = []) {
  const { data, progress, reviewId, expiresAt } = res || {}
  const { mode } = request
  const items = mode === "flashcard" ? data?.cards : data?.questions
  requireData(res?.success && reviewId && (!request.reviewId || request.reviewId === reviewId) &&
    res.curriculum === YASASHI_KANJI_CURRICULUM && res.contentType === "vocabulary" &&
    Array.isArray(res.selections) && Array.isArray(res.directions) && scopeKey(res) === scopeKey(request) &&
    Number.isFinite(Date.parse(expiresAt)) && data?.mode === mode && Array.isArray(items) &&
    progress && [progress.remaining, progress.total, progress.selectedVocabs, progress.reviewedVocabs]
      .every(n => Number.isInteger(n) && n >= 0) &&
    progress.total >= progress.remaining && progress.selectedVocabs >= progress.reviewedVocabs &&
    progress.remaining === items.length && data.total === items.length &&
    progress.completed === !items.length && new Set(items.map(q => q?.id)).size === items.length)
  const byId = new Map(words.map(w => [w._id, w]))
  const normalized = items.map(q => {
    requireData(q?.id && q.itemType === "vocabulary" && q.itemId && request.directions.includes(q.direction))
    const image = q.direction === "image"
    if (mode === "flashcard") {
      const b = q.back
      requireData(q.front && b?.word && b.meaning)
      return { ...q, ...b, id: q.id, itemId: q.itemId, itemType: q.itemType, direction: q.direction,
        kanji: b.word, front: image ? { type: "image", value: q.front } : q.front,
        back: q.direction === "jp_vi" ? b.meaning : q.direction === "vi_jp" ? b.word : { ...b, kanji: b.word } }
    }
    requireData(q.question && q.correct && Array.isArray(q.acceptedAnswers) && q.acceptedAnswers.length &&
      q.acceptedAnswers.every(a => typeof a === "string" && a.length))
    if (mode === "quiz") {
      requireData(Array.isArray(q.choices) && q.choices.length === 4 && q.choices.includes(q.correct))
      const word = byId.get(q.itemId)
      return { ...q, kanji: word?.word, hiragana: word?.hiragana, hanViet: word?.hanViet,
        question: image ? { type: "image", value: q.question } : q.question }
    }
    requireData(q.questionId === q.id && Array.isArray(q.answerCells) && q.cellCount === q.answerCells.length)
    return { ...q, freeText: q.direction === "jp_vi",
      inputLength: Math.max(q.cellCount, ...q.acceptedAnswers.map(a => Array.from(a).length)) }
  })
  return { reviewId, expiresAt, progress, mode, typingSessionId: YASASHI_KANJI_CURRICULUM + ":" + reviewId,
    [mode === "flashcard" ? "cards" : "questions"]: normalized }
}
