
import {
  useEffect,
  useMemo,
  useState,
} from "react"

import {
  getReviewConfig,
  getSavedCurriculumTab,
  saveReviewConfig,
} from "../utils/reviewStorage"

const VALID_N3_SOURCES = ["mimi-kara", "sou-matome-kanji"]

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
      return { ...saved, curriculumTab: "n3", n3Source: preset };
    }
    return saved;
  });
  const [selectedLessons, setSelectedLessons] = useState(initial.lessons ?? [])
  const [selectedTopics, setSelectedTopics] = useState(initial.topics ?? [])
  const [curriculumTab, setCurriculumTab] = useState(initial.curriculumTab ?? getSavedCurriculumTab() ?? "minna")
  const [selectedUnits, setSelectedUnits] = useState(initial.units ?? [])
  const [selectedN3Topics, setSelectedN3Topics] = useState(initial.n3Topics ?? [])
  const [selectedKanjiPairs, setSelectedKanjiPairs] = useState(() => normalizeKanjiPairs(initial.n3KanjiPairs))
  const [n3Source, setN3Source] = useState(initial.n3Source ?? null)
  const [selectedPartsOfSpeech, setSelectedPartsOfSpeech] = useState(initial.partsOfSpeech ?? [])
  const [mode, setMode] = useState(initial.mode ?? "flashcard")
  const [typingMode, setTypingMode] = useState(initial.typingMode ?? "practice")
  const [examDurationMinutes, setExamDurationMinutes] = useState(initial.examDurationMinutes ?? 30)
  const [directions, setDirections] = useState(initial.directions ?? ["jp_vi"])
  const [showFurigana, setShowFurigana] = useState(initial.showFurigana ?? true)
  const [reviewLimit, setReviewLimit] = useState(initial.limit ?? null)

  const config = useMemo(() => ({
    lessons: selectedLessons, topics: selectedTopics, units: selectedUnits,
    n3Topics: selectedN3Topics, n3KanjiPairs: selectedKanjiPairs, n3Source,
    partsOfSpeech: selectedPartsOfSpeech, curriculumTab, mode, typingMode,
    examDurationMinutes, directions, showFurigana, limit: reviewLimit,
  }), [
    selectedLessons, selectedTopics, selectedUnits, selectedN3Topics,
    selectedKanjiPairs, n3Source, selectedPartsOfSpeech, curriculumTab, mode,
    typingMode, examDurationMinutes, directions, showFurigana, reviewLimit,
  ]);

  useEffect(() => {
    try { saveReviewConfig(config) } catch { /* The draft remains usable in memory. */ }
  }, [config]);

  const saveConfig = () => {
    saveReviewConfig(config)
  }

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
    saveConfig,
  }
}
