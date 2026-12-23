import useYasashiKanji from "./useYasashiKanji"
import { YASASHI_CHAPTERS } from "../constants/yasashiN3"

import {
  useEffect,
  useMemo,
  useState,
} from "react"

import {
  getReviewConfig,
  getSavedCurriculumTab,
  getYasashiReviewProgress,
  saveReviewConfig,
} from "../utils/reviewStorage"
import { getCurriculumStats } from "../services/vocab.service"
import {
  beginYasashiRequest,
  dedupeYasashiRequest,
  isLatestYasashiRequest,
  readYasashiCache,
  writeYasashiCache,
} from "../utils/yasashiKanjiCache"

const VALID_N3_SOURCES = ["mimi-kara", "sou-matome-kanji", "yasashi"]
const VALID_REVIEW_MODES = ["flashcard", "quiz", "typing"]
const VALID_YASASHI_PAIRS = new Set(
  YASASHI_CHAPTERS.flatMap(({ items }) =>
    items.map(({ chapter, lesson }) => `${chapter}-${lesson}`)),
)

const normalizeKanjiPairs = (pairs = []) => {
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

  normalized.sort((a, b) => a.week - b.week || a.day - b.day)
  return normalized
}

export default function useReviewConfig(preset) {
  const [initial] = useState(() => {
    const saved = getReviewConfig() ?? {};
    if (preset === "exam") return { ...saved, mode: "typing", typingMode: "exam" };
    if (VALID_N3_SOURCES.includes(preset)) {
      return {
        ...saved,
        curriculumTab: "n3",
        n3Source: preset,
        n3Tab: preset === "yasashi" ? "yasashi_n3" : preset,
      };
    }
    return saved;
  });
  const [selectedLessons, setSelectedLessons] = useState(initial.lessons ?? [])
  const [selectedTopics, setSelectedTopics] = useState(initial.topics ?? [])
  const [curriculumTab, setCurriculumTab] = useState(initial.curriculumTab ?? getSavedCurriculumTab() ?? "minna")
  const [selectedUnits, setSelectedUnits] = useState(initial.units ?? [])
  const [selectedN3Topics, setSelectedN3Topics] = useState(initial.n3Topics ?? [])
  const [selectedKanjiPairs, setSelectedKanjiPairs] = useState(() => normalizeKanjiPairs(initial.n3KanjiPairs))
  const [n3Source, setN3Source] = useState(initial.n3Source ??
    (initial.n3Tab === "yasashi_n3" ? "yasashi" : null))
  const [n3Tab, setN3Tab] = useState(() =>
    initial.n3Tab === "yasashi_n3" || initial.n3Source === "yasashi"
      ? "yasashi_n3"
      : ["mimi-kara", "sou-matome-kanji"].includes(initial.n3Tab)
        ? initial.n3Tab
        : initial.n3Source ?? "mimi-kara")
  const [yasashiPairs, setYasashiPairs] = useState(() =>
    YASASHI_CHAPTERS.flatMap(({ items }) => items).filter(({ chapter, lesson }) =>
      Array.isArray(initial.yasashiPairs) && initial.yasashiPairs.some(
        (pair) => pair?.chapter === chapter && pair?.lesson === lesson)))
  const [selectedPartsOfSpeech, setSelectedPartsOfSpeech] = useState(initial.partsOfSpeech ?? [])
  const [mode, setMode] = useState(initial.mode ?? "flashcard")
  const [typingMode, setTypingMode] = useState(initial.typingMode ?? "practice")
  const [examDurationMinutes, setExamDurationMinutes] = useState(initial.examDurationMinutes ?? 30)
  const [directions, setDirections] = useState(initial.directions ?? ["jp_vi"])
  const [showFurigana, setShowFurigana] = useState(initial.showFurigana ?? true)
  const [reviewLimit, setReviewLimit] = useState(initial.limit ?? null)
  const [yasashiStatsState, setYasashiStatsState] = useState({ status: "idle", rows: [], error: null })
  const isYasashi = curriculumTab === "n3" && n3Tab === "yasashi_n3"
  const kanjiBook = useYasashiKanji(isYasashi)
  const vocabActive = isYasashi && !kanjiBook.active
  const effectiveN3Source = isYasashi
    ? "yasashi"
    : n3Source === "yasashi" ? null : n3Source

  useEffect(() => {
    if (!vocabActive) return undefined

    const controller = new AbortController()
    const key = "overview:yasashi-vocabulary-stats:v1"
    const requestId = beginYasashiRequest(key)
    const startedAt = Date.now()
    readYasashiCache(key).then(snapshot => {
      if (controller.signal.aborted || snapshot?.version !== 1 || !Array.isArray(snapshot.value)) return
      setYasashiStatsState(current => JSON.stringify(current.rows) === JSON.stringify(snapshot.value)
        ? current
        : { status: "loaded", rows: snapshot.value, error: null })
    })

    dedupeYasashiRequest(key, () =>
      getCurriculumStats({ source: "yasashi" }))
      .then((response) => {
        if (controller.signal.aborted || !isLatestYasashiRequest(key, requestId)) return
        const rows = response?.data
        if (!Array.isArray(rows)) {
          throw new Error("API thống kê Yasashi trả về dữ liệu không hợp lệ.")
        }
        setYasashiStatsState(current => JSON.stringify(current.rows) === JSON.stringify(rows)
          ? current
          : { status: "loaded", rows, error: null })
        writeYasashiCache(key, rows, "yasashi", null, startedAt)
      })
      .catch((error) => {
        if (controller.signal.aborted || error?.code === "ERR_CANCELED") return
        setYasashiStatsState({
          status: "error",
          rows: [],
          error: error?.response?.data?.message || error.message || "Không tải được số lượng từ Yasashi.",
        })
      })

    return () => controller.abort()
  }, [vocabActive])

  const config = useMemo(() => ({
    lessons: selectedLessons, topics: selectedTopics, units: selectedUnits,
    n3Topics: selectedN3Topics, n3KanjiPairs: selectedKanjiPairs, n3Source: effectiveN3Source,
    n3Tab, yasashiPairs,
    partsOfSpeech: selectedPartsOfSpeech, curriculumTab, mode, typingMode,
    examDurationMinutes, directions, showFurigana, limit: reviewLimit,
  }), [
    selectedLessons, selectedTopics, selectedUnits, selectedN3Topics,
    selectedKanjiPairs, effectiveN3Source, n3Tab, yasashiPairs, selectedPartsOfSpeech,
    curriculumTab, mode, typingMode, examDurationMinutes, directions,
    showFurigana, reviewLimit,
  ]);

  const draft = config

  useEffect(() => {
    try { saveReviewConfig(draft) } catch { /* The draft remains usable in memory. */ }
  }, [draft]);

  const saveConfig = () => {
    saveReviewConfig(draft)
  }

  const yasashiVocabCount = useMemo(() => {
    if (!Array.isArray(yasashiStatsState.rows)) return 0
    const selected = new Set(yasashiPairs.map(({ chapter, lesson }) => `${chapter}-${lesson}`))
    return yasashiStatsState.rows.reduce((total, row) =>
      selected.has(`${row.chapter}-${row.lesson}`) ? total + Number(row.count || 0) : total, 0)
  }, [yasashiStatsState.rows, yasashiPairs])

  const yasashiProgress = isYasashi && yasashiStatsState.status === "loaded"
    ? getYasashiReviewProgress(config, yasashiVocabCount)
    : null
  const canStart = !isYasashi || (
    yasashiPairs.some(({ chapter, lesson }) =>
      VALID_YASASHI_PAIRS.has(`${chapter}-${lesson}`)) &&
    (yasashiStatsState.status !== "loaded" || yasashiVocabCount > 0) &&
    VALID_REVIEW_MODES.includes(mode) &&
    Array.isArray(directions) &&
    directions.length > 0
  )
  return {
    selectedLessons,
    setSelectedLessons,
    selectedTopics,
    setSelectedTopics,
    selectedUnits,
    setSelectedUnits,
    selectedN3Topics,
    setSelectedN3Topics,
    selectedKanjiPairs,
    setSelectedKanjiPairs,
    selectedPartsOfSpeech,
    setSelectedPartsOfSpeech,
    curriculumTab,
    setCurriculumTab,
    n3Source,
    setN3Source,
    n3Tab, setN3Tab, yasashiPairs, setYasashiPairs,
    isYasashi,
    yasashiVocabCount,
    yasashiStatsLoading: isYasashi && yasashiStatsState.status === "idle",
    yasashiStatsError: isYasashi ? yasashiStatsState.error : null,
    yasashiProgress,
    canStart,
    mode,
    setMode,
    typingMode,
    setTypingMode,
    examDurationMinutes,
    setExamDurationMinutes,
    directions,
    setDirections,
    showFurigana,
    setShowFurigana,
    reviewLimit,
    setReviewLimit,
    config,
    saveConfig, kanjiBook,
    ...(kanjiBook.active && kanjiBook.options),
  }
}
