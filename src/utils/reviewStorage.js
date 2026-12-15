// utils/reviewStorage.js

export const REVIEW_CONFIG_KEY = "reviewConfig"
export const REVIEW_CURRICULUM_TAB_KEY = "reviewCurriculumTab"
export const REVIEW_SESSION_KEY = "reviewSessionData"
export const FLASHCARD_PROGRESS_KEY = "flashcardProgress"

export const N3_REVIEW_CONFIG_KEY = "n3ReviewConfig"
export const N3_REVIEW_SESSION_KEY = "n3ReviewSessionData"
export const N3_FLASHCARD_PROGRESS_KEY = "n3FlashcardProgress"

const VALID_CURRICULUM_TABS = ["minna", "n3", "mixed"]
const VALID_N3_SOURCES = ["mimi-kara", "sou-matome-kanji", "yasashi"]
export const EXAM_DURATION_OPTIONS = [10, 20, 30, 60]

const parseLocalStorageValue = (value, fallback = null) => {
  if (value === null || value === undefined) return fallback

  try {
    const parsed = JSON.parse(value)
    return parsed ?? fallback
  } catch {
    return fallback
  }
}

const normalizeKanjiPairs = (pairs) => {
  if (!Array.isArray(pairs)) return []

  const seen = new Set()
  const normalized = []

  for (const pair of pairs) {
    const week = Number(pair?.week)
    const day = Number(pair?.day)

    if (!Number.isInteger(week) || week <= 0 || !Number.isInteger(day) || day <= 0) {
      continue
    }

    const key = `${week}-${day}`

    if (seen.has(key)) continue

    seen.add(key)
    normalized.push({ week, day })
  }

  return normalized.sort((a, b) => a.week - b.week || a.day - b.day)
}

const normalizeN3Source = (value) => {
  if (VALID_N3_SOURCES.includes(value)) {
    return value
  }

  return null
}

const normalizeYasashiPairs = (pairs) => {
  if (!Array.isArray(pairs)) return []

  const seen = new Set()
  return pairs
    .map((pair) => ({
      chapter: Number(pair?.chapter),
      lesson: Number(pair?.lesson),
    }))
    .filter(({ chapter, lesson }) => {
      if (!Number.isInteger(chapter) || chapter <= 0 ||
        !Number.isInteger(lesson) || lesson <= 0) return false
      const key = `${chapter}-${lesson}`
      if (seen.has(key)) return false
      seen.add(key)
      return true
    })
    .sort((a, b) => a.chapter - b.chapter || a.lesson - b.lesson)
}

const sortedStrings = (values) =>
  [...new Set(Array.isArray(values) ? values.filter(Boolean) : [])].sort()

export const getYasashiReviewIdentity = (config = {}) => JSON.stringify({
  source: "yasashi",
  selections: normalizeYasashiPairs(config.yasashiPairs),
  mode: config.mode || "flashcard",
  typingMode: config.typingMode === "exam" ? "exam" : "practice",
  directions: sortedStrings(config.directions),
  partsOfSpeech: sortedStrings(config.partsOfSpeech),
  limit: config.limit ?? null,
  examDurationMinutes: config.examDurationMinutes ?? 30,
})

const yasashiStorageKey = (kind, config) =>
  `yasashi:${kind}:${encodeURIComponent(getYasashiReviewIdentity(config))}`

export const getYasashiReviewSessionKey = (config) =>
  yasashiStorageKey("reviewSession", config)

export const getYasashiFlashcardProgressKey = (config) =>
  yasashiStorageKey("flashcardProgress", config)

export const getYasashiQuizProgressKey = (config) =>
  yasashiStorageKey("quizProgress", config)

export const getYasashiReviewSession = (config) => {
  try {
    return parseLocalStorageValue(
      localStorage.getItem(getYasashiReviewSessionKey(config)),
    )
  } catch {
    return null
  }
}

export const isYasashiReviewSessionResumable = (snapshot, config) => {
  const session = snapshot?.session
  if (!session) return false

  try {
    if (session.mode === "flashcard") {
      const progress = parseLocalStorageValue(
        localStorage.getItem(getYasashiFlashcardProgressKey(config)),
      )
      return progress?.completed !== true
    }

    if (session.mode === "quiz") {
      const progress = parseLocalStorageValue(
        localStorage.getItem(getYasashiQuizProgressKey(config)),
      )
      return Number(progress?.index ?? 0) < (session.questions?.length ?? 0)
    }

    if (session.mode === "typing") {
      if (session.exam?.examSessionId) {
        const progress = parseLocalStorageValue(
          localStorage.getItem(`typingExam:${session.exam.examSessionId}`),
        )
        return progress?.status !== "submitted"
      }

      const progress = parseLocalStorageValue(
        localStorage.getItem(`typingReviewProgress_v7:${session.typingSessionId}`),
      )
      return progress?.completed !== true
    }
  } catch {
    return false
  }

  return false
}

export const saveYasashiReviewSession = (session, config = session?.config) => {
  localStorage.setItem(
    getYasashiReviewSessionKey(config),
    JSON.stringify(session),
  )
}

export const clearYasashiReviewSession = (config) => {
  localStorage.removeItem(getYasashiReviewSessionKey(config))
}

export const clearYasashiReviewProgress = (config) => {
  localStorage.removeItem(getYasashiFlashcardProgressKey(config))
  localStorage.removeItem(getYasashiQuizProgressKey(config))
}

export const getYasashiReviewProgress = (config, total) => {
  const snapshot = getYasashiReviewSession(config)
  const session = snapshot?.session
  if (!session) return { reviewedVocabs: 0, total, completed: false }

  let reviewedVocabs = 0
  let completed = false
  try {
    if (session.mode === "flashcard") {
      const progress = parseLocalStorageValue(
        localStorage.getItem(getYasashiFlashcardProgressKey(config)),
      )
      if (Array.isArray(progress?.list)) {
        reviewedVocabs = Math.max(0, (session.cards?.length ?? total) - progress.list.length)
        completed = progress.completed === true
      } else if (progress?.completed === true) {
        reviewedVocabs = total
        completed = true
      }
    } else if (session.mode === "quiz") {
      const progress = parseLocalStorageValue(
        localStorage.getItem(getYasashiQuizProgressKey(config)),
      )
      reviewedVocabs = Math.min(total, progress?.history?.length ?? 0)
      completed = Number(progress?.index) >= (session.questions?.length ?? total)
    } else if (session.mode === "typing") {
      const progressKey = session.exam?.examSessionId
        ? `typingExam:${session.exam.examSessionId}`
        : session.typingSessionId
          ? `typingReviewProgress_v7:${session.typingSessionId}`
          : null
      const progress = parseLocalStorageValue(
        progressKey ? localStorage.getItem(progressKey) : null,
      )
      if (session.exam?.examSessionId) {
        reviewedVocabs = Object.values(progress?.answers ?? {})
          .filter((cells) => Array.isArray(cells) && cells.some((cell) => String(cell).trim()))
          .length
        completed = progress?.status === "submitted"
      } else {
        reviewedVocabs = Object.values(progress?.entries ?? {})
          .filter((entry) => entry?.submitted === true)
          .length
        completed = progress?.completed === true
      }
    }
  } catch {
    return { reviewedVocabs: 0, total, completed: false }
  }

  return { reviewedVocabs: Math.min(total, reviewedVocabs), total, completed }
}

const normalizeDirections = (directions) => {
  if (!Array.isArray(directions) || directions.length === 0) {
    return ["jp_vi"]
  }

  const uniqueDirections = [...new Set(directions.filter(Boolean))]
  return uniqueDirections.length > 0 ? uniqueDirections : ["jp_vi"]
}

export const getSavedCurriculumTab = () => {
  try {
    const raw = localStorage.getItem(REVIEW_CURRICULUM_TAB_KEY)
    const parsed = parseLocalStorageValue(raw, null)

    return parsed && VALID_CURRICULUM_TABS.includes(parsed)
      ? parsed
      : null
  } catch {
    return null
  }
}

export const resolveReviewConfig = (config) => {
  if (!config || typeof config !== "object") {
    return null
  }

  const nextConfig = {
    ...config,
    lessons: Array.isArray(config.lessons) ? config.lessons : [],
    topics: Array.isArray(config.topics) ? config.topics : [],
    units: Array.isArray(config.units) ? config.units : [],
    n3Topics: Array.isArray(config.n3Topics) ? config.n3Topics : [],
    n3KanjiPairs: normalizeKanjiPairs(config.n3KanjiPairs),
    partsOfSpeech: Array.isArray(config.partsOfSpeech) ? config.partsOfSpeech : [],
    curriculumTab: VALID_CURRICULUM_TABS.includes(config.curriculumTab)
      ? config.curriculumTab
      : getSavedCurriculumTab() || "minna",
    n3Source: normalizeN3Source(config.n3Source),
    n3Tab: config.n3Tab || null,
    yasashiPairs: normalizeYasashiPairs(config.yasashiPairs),
    mode: config.mode || "flashcard",
    typingMode: config.typingMode === "exam" ? "exam" : "practice",
    examDurationMinutes: EXAM_DURATION_OPTIONS.includes(config.examDurationMinutes)
      ? config.examDurationMinutes
      : 30,
    directions: normalizeDirections(config.directions),
    showFurigana:
      typeof config.showFurigana === "boolean"
        ? config.showFurigana
        : true,
    limit: config.limit ?? null,
  }

  return nextConfig
}

export const getReviewConfig = () => {
  try {
    const data = localStorage.getItem(REVIEW_CONFIG_KEY)

    if (!data) {
      const legacyTab = getSavedCurriculumTab()
      return legacyTab ? resolveReviewConfig({ curriculumTab: legacyTab }) : null
    }

    const parsed = parseLocalStorageValue(data, null)
    return parsed ? resolveReviewConfig(parsed) : null
  } catch {
    return null
  }
}

export const saveReviewConfig = (config) => {
  if (!config || typeof config !== "object") return

  const normalized = resolveReviewConfig(config)

  if (!normalized) return

  localStorage.setItem(REVIEW_CONFIG_KEY, JSON.stringify(normalized))

  if (normalized.curriculumTab) {
    localStorage.setItem(
      REVIEW_CURRICULUM_TAB_KEY,
      JSON.stringify(normalized.curriculumTab),
    )
  }
}

export const getReviewSession = () => {
  try {
    const data = localStorage.getItem(REVIEW_SESSION_KEY)
    return data ? parseLocalStorageValue(data, null) : null
  } catch {
    return null
  }
}

export const saveReviewSession = (session) => {
  localStorage.setItem(REVIEW_SESSION_KEY, JSON.stringify(session))
}

export const clearReviewSession = () => {
  localStorage.removeItem(REVIEW_SESSION_KEY)
}

export const getN3ReviewConfig = () => {
  try {
    const data = localStorage.getItem(N3_REVIEW_CONFIG_KEY)
    return data ? parseLocalStorageValue(data, null) : null
  } catch {
    return null
  }
}

export const saveN3ReviewConfig = (config) => {
  if (!config || typeof config !== "object") return

  const normalized = resolveReviewConfig(config)
  if (!normalized) return

  localStorage.setItem(N3_REVIEW_CONFIG_KEY, JSON.stringify(normalized))
}

export const getN3ReviewSession = () => {
  try {
    const data = localStorage.getItem(N3_REVIEW_SESSION_KEY)
    return data ? parseLocalStorageValue(data, null) : null
  } catch {
    return null
  }
}

export const saveN3ReviewSession = (session) => {
  localStorage.setItem(N3_REVIEW_SESSION_KEY, JSON.stringify(session))
}

export const clearN3ReviewSession = () => {
  localStorage.removeItem(N3_REVIEW_SESSION_KEY)
}

export const getFlashcardProgress = () => {
  try {
    const data = localStorage.getItem(FLASHCARD_PROGRESS_KEY)
    return data ? parseLocalStorageValue(data, null) : null
  } catch {
    return null
  }
}

export const saveFlashcardProgress = (progress) => {
  localStorage.setItem(FLASHCARD_PROGRESS_KEY, JSON.stringify(progress))
}

export const getN3FlashcardProgress = () => {
  try {
    const data = localStorage.getItem(N3_FLASHCARD_PROGRESS_KEY)
    return data ? parseLocalStorageValue(data, null) : null
  } catch {
    return null
  }
}

export const saveN3FlashcardProgress = (progress) => {
  localStorage.setItem(N3_FLASHCARD_PROGRESS_KEY, JSON.stringify(progress))
}

export const clearFlashcardProgress = () => {
  localStorage.removeItem(FLASHCARD_PROGRESS_KEY)
}

export const clearN3FlashcardProgress = () => {
  localStorage.removeItem(N3_FLASHCARD_PROGRESS_KEY)
}

export const reviewResumeState = (snapshot, resumeN3Kanji, resumeYasashi = false) => ({
  resumeN3Kanji,
  resumeYasashi,
  resumeExamId: snapshot?.examSessionId,
});
