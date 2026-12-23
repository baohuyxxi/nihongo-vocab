import { useEffect, useMemo, useState } from "react"
import useLocalStorage from "./useLocalStorage"
import { YASASHI_KANJI_LESSONS as lessons } from "../constants/yasashiN3"
import { getCurriculum } from "../services/kanjiCurriculum.service"
import { errorText, getLessons, pairKey, scopeKey, YASASHI_KANJI_CURRICULUM as curriculum } from "../adapters/yasashiKanji"

import { readSnapshot } from "../utils/yasashiKanjiStorage"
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
  const [enabled, toggle] = useState(false)
  const active = enabled && isYasashi
  const [pairs, setPairs] = useLocalStorage(curriculum + ":pairs", [])
  const [mode, setMode] = useLocalStorage(curriculum + ":mode", "flashcard")
  const [directions, setDirections] = useLocalStorage(curriculum + ":directions", ["jp_vi"])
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
          setOverview({ available })
          const age = Date.now() - cache.timestamp
          if (age >= 0 && age < freshness) return schedule(freshness - age)
        } catch {
          // Invalid cache entries are replaced by the live overview.
        }
      }
      const started = Date.now()
      const response = await dedupeYasashiRequest(overviewKey, () => getCurriculum(curriculum, signal))
      if (!current()) return
      setOverview({ available: getLessons(response) })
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
  const request = { curriculum, contentType: "vocabulary", selections, mode, directions, limit }
  const key = active && selections.length ? scopeKey(request) : null
  const saved = useMemo(() => key ? readSnapshot(key) : null, [key])
  const canStart = Boolean(selections.length && directions.length &&
    directions.every(d => ["jp_vi", "vi_jp", "kanji", "image"].includes(d)))
  return {
    active, toggle, request, saved,
    error: overview?.error,
    retry: () => setAttempt(n => n + 1),
    disabled: item => !overview?.available?.has(pairKey(item)) &&
      !selections.some(p => pairKey(p) === pairKey(item)),
    options: {
      mode, setMode, directions, setDirections, reviewLimit: limit, setReviewLimit,
      typingMode: "practice", yasashiPairs: selections, setYasashiPairs: setPairs, canStart,
      yasashiProgress: saved?.progress ? { ...saved.progress, total: saved.deckKey ? saved.progress.total : saved.progress.selectedVocabs } : null,
    },
  }
}
