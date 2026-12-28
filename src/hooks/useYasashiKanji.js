import { useWritingSelection } from "./useWritingSelection"
import { useEffect, useMemo, useState } from "react"
import useLocalStorage from "./useLocalStorage"
import { YASASHI_KANJI_LESSONS as lessons } from "../constants/yasashiN3"
import { getCurriculum } from "../services/kanjiCurriculum.service"
import { WRITING_DIRECTIONS, validTypingDirections, errorText, getLessons, pairKey, YASASHI_KANJI_CURRICULUM as curriculum } from "../adapters/yasashiKanji"

import { migrateKanjiSessions } from "../utils/migrateKanjiSessions"
import { latestSession } from "../utils/yasashiKanjiStorage"
import {
  beginYasashiRequest,
  dedupeYasashiRequest,
  isLatestYasashiRequest,
  readYasashiCache,
  writeYasashiCache,
} from "../utils/yasashiKanjiCache"

const overviewKey = "overview:" + curriculum + ":v1"
const freshness = 5 * 60_000

export default function useYasashiKanji(isYasashi) {
  const [enabled, toggle] = useLocalStorage(curriculum + ":enabled", false)
  const active = enabled && isYasashi
  const [pairs, setPairs] = useLocalStorage(curriculum + ":pairs", [])
  const [mode, setMode] = useLocalStorage(curriculum + ":mode", "flashcard")
  const generalDirections = useLocalStorage(curriculum + ":directions", ["jp_vi"])
  const typingDirections = useLocalStorage(curriculum + ":typing:directions", ["vi_jp"])
  const writing = mode === "writing"
  const writingDirections = useLocalStorage(curriculum + ":writing:directions", ["combined"])
  const [directions, setDirections] = writing ? writingDirections : mode === "typing" ? typingDirections : generalDirections
  const [limit, setReviewLimit] = useLocalStorage(curriculum + ":limit", null)
  const [attempt, setAttempt] = useState(0)
  const [overview, setOverview] = useState(null)

  useEffect(() => {
    if (!active) return
    const controller = new AbortController()
    const { signal } = controller
    const id = beginYasashiRequest(overviewKey)
    const current = () => !signal.aborted && isLatestYasashiRequest(overviewKey, id)

    let timer
    const schedule = delay => {
      timer = setTimeout(() => setAttempt(n => n + 1), delay)
    }
    async function refresh() {
      const cache = await readYasashiCache(overviewKey)
      if (!current()) return
      if (cache?.version === 1) {
        try {
          const available = getLessons({ success: true, data: cache.value })
          setOverview({ available, writing: getLessons({ success: true, data: cache.value }, true) })
          const age = Date.now() - cache.timestamp
          if (age >= 0 && age < freshness) return schedule(freshness - age)
        } catch {
          // Invalid cache entries are replaced by the live overview.
        }
      }
      const started = Date.now()
      const response = await dedupeYasashiRequest(overviewKey, () => getCurriculum(curriculum, signal))
      if (!current()) return
      setOverview({ available: getLessons(response), writing: getLessons(response, true) })
      schedule(freshness)
      writeYasashiCache(overviewKey, response.data, curriculum, null, started)
    }

    refresh().catch(error => {
      if (current()) setOverview(previous => ({ ...previous, error: errorText(error) }))
    })
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [active, attempt])

  const selections = useMemo(() => lessons.filter(p =>
    pairs.some(q => pairKey(p) === pairKey(q))
  ), [pairs])
  const selection = useWritingSelection(active && writing, selections, directions[0])
  const request = { curriculum, selections, mode, directions, limit,
    ...(writing ? { contentType:"kanji", kanjiIds:selection.selected } : {contentType:"vocabulary"}) }
  const [latest, setLatest] = useState(null)
  const saved = latest?.mode === mode ? latest : null
  useEffect(() => {
    if (!active) return
    migrateKanjiSessions()
    let timer
    const refresh = event => {
      if (event?.key && !event.key.includes(curriculum)) return
      clearTimeout(timer)
      const session = latestSession(mode)
      if (!session) return setLatest(null)
      const { request, reviewId, progress, expiresAt } = session
      setLatest({ mode, request, reviewId, progress })
      timer = setTimeout(refresh, Math.min(2147483647, Date.parse(expiresAt) - Date.now() + 1))
    }
    refresh()
    window.addEventListener("storage", refresh)
    return () => {
      clearTimeout(timer)
      window.removeEventListener("storage", refresh)
    }
  }, [active, mode])
  const canStart = writing ? Boolean(selection.selected.length && directions.length===1 &&
    WRITING_DIRECTIONS.some(d=>d.key===directions[0])) : Boolean(selections.length && (mode === "typing"
    ? validTypingDirections(directions)
    : directions.length && directions.every(d => ["jp_vi", "vi_jp", "kanji", "image"].includes(d))))
  return {
    active, toggle, request, saved, selection,
    error: overview?.error,
    retry: () => setAttempt(n => n + 1),
    disabled: item => !(writing ? overview?.writing : overview?.available)?.has(pairKey(item)) &&
      !selections.some(p => pairKey(p) === pairKey(item)),
    options: {
      mode, setMode, directions, setDirections, reviewLimit: limit, setReviewLimit,
      typingMode: "practice", yasashiPairs: selections, setYasashiPairs: setPairs, canStart,
      yasashiProgress: saved?.progress ? { ...saved.progress, total: saved.mode === "flashcard" ? saved.progress.total : saved.progress.selectedVocabs } : null,
    },
  }
}
