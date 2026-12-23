import { useEffect, useMemo, useState } from "react"
import useLocalStorage from "./useLocalStorage"
import { YASASHI_CHAPTERS } from "../constants/yasashiN3"
import { getCurriculum, getKanjiScope } from "../services/kanjiCurriculum.service"
import { errorText, getLessons, getStats, pairKey, scopeKey, YASASHI_KANJI_CURRICULUM as curriculum } from "../adapters/yasashiKanji"

import { readSnapshot } from "../utils/yasashiKanjiStorage"
import {
  beginYasashiRequest,
  dedupeYasashiRequest,
  isLatestYasashiRequest,
  readYasashiCache,
  writeYasashiCache,
  yasashiSelectionsKey,
} from "../utils/yasashiKanjiCache"

const lessons = YASASHI_CHAPTERS.flatMap(group => group.items)

export default function useYasashiKanji(isYasashi) {
  const [enabled, toggle] = useLocalStorage(curriculum + ":enabled", false)
  const active = enabled && isYasashi
  const [pairs, setPairs] = useLocalStorage(curriculum + ":pairs", [])
  const [mode, setMode] = useLocalStorage(curriculum + ":mode", "flashcard")
  const [directions, setDirections] = useLocalStorage(curriculum + ":directions", ["jp_vi"])
  const [limit, setReviewLimit] = useLocalStorage(curriculum + ":limit", null)
  const [attempt, setAttempt] = useState(0)
  const [overview, setOverview] = useState(null)
  const [result, setResult] = useState(null)

  useEffect(() => {
    if (!active) return
    const controller = new AbortController()
    const { signal } = controller
    const key = `overview:${curriculum}:v1`
    const requestId = beginYasashiRequest(key)
    const startedAt = Date.now()
    let cachedApplied = false

    readYasashiCache(key).then(snapshot => {
      if (signal.aborted || snapshot?.version !== 1 || !snapshot?.value) return
      const available = getLessons({ success: true, data: snapshot.value })
      cachedApplied = true
      setOverview(current => {
        const next = { available }
        return JSON.stringify([...available]) === JSON.stringify([...(current?.available || [])])
          ? current
          : next
      })
    })

    dedupeYasashiRequest(key, () => getCurriculum(curriculum))
      .then(response => {
        if (signal.aborted || !isLatestYasashiRequest(key, requestId)) return
        const available = getLessons(response)
        setOverview(current => {
          if (JSON.stringify([...available].sort()) === JSON.stringify([...(current?.available || [])].sort())) {
            return current
          }
          return { available }
        })
        return writeYasashiCache(key, response.data, curriculum, null, startedAt)
      })
      .catch(e => {
        if (!signal.aborted && !cachedApplied) setOverview({ error: errorText(e) })
      })
    return () => {
      controller.abort()
    }
  }, [active, attempt])

  const selections = useMemo(() => lessons.filter(p =>
    overview?.available?.has(pairKey(p)) && pairs.some(q => pairKey(p) === pairKey(q))
  ), [overview, pairs])

  useEffect(() => {
    if (!active || !selections.length) return
    const controller = new AbortController()
    const { signal } = controller
    const key = `scope:${curriculum}:${yasashiSelectionsKey(selections)}:v1`
    const requestId = beginYasashiRequest(key)
    const startedAt = Date.now()
    const timer = setTimeout(() => {
      readYasashiCache(key).then(snapshot => {
        if (signal.aborted || snapshot?.version !== 1 || !snapshot?.value) return
        const stats = getStats(snapshot.value.words, snapshot.value.entries)
        setResult(current => {
          if (current?.selections === selections &&
            JSON.stringify(current.stats) === JSON.stringify(stats)) return current
          return { selections, stats }
        })
      })

      dedupeYasashiRequest(key, () => getKanjiScope(curriculum, selections))
        .then(args => {
          if (signal.aborted || !isLatestYasashiRequest(key, requestId)) return null
          const stats = getStats(...args)
          setResult(current => {
            if (current?.selections === selections &&
              JSON.stringify(current.stats) === JSON.stringify(stats)) return current
            return { selections, stats }
          })
          return writeYasashiCache(key, {
            words: args[0],
            entries: args[1],
          }, curriculum, selections, startedAt)
        })
        .catch(e => {
          if (!signal.aborted) setResult(current => current?.selections === selections
            ? current
            : { selections, error: errorText(e) })
        })
    }, 180)
    return () => { clearTimeout(timer); controller.abort() }
  }, [active, selections])

  const current = result?.selections === selections ? result : null
  const stats = current?.stats
  const request = { curriculum, contentType: "vocabulary", selections, mode, directions, limit }
  const saved = active && selections.length ? readSnapshot(scopeKey(request)) : null
  const status = overview?.error || current?.error || (!overview ? "Đang tải các bài Kanji…"
    : !selections.length ? "Chọn bài có dữ liệu để xem số từ."
    : !stats ? "Đang tải thống kê…"
    : [selections.length + " bài", stats.kanji + " Kanji", stats.direct + " từ gắn trực tiếp",
      stats.total + " từ liên quan"].join(" · "))
  const canStart = Boolean(stats?.total && directions.length && directions.every(d =>
    d === "jp_vi" || d === "vi_jp" || (d === "kanji" && (mode === "flashcard" || stats.reading)) ||
    (d === "image" && stats.image)))
  return {
    active, toggle, stats, request, saved, status,
    retry: overview?.error || current?.error ? () => setAttempt(n => n + 1) : null,
    disabled: item => !overview?.available?.has(pairKey(item)),
    options: {
      mode, setMode, directions, setDirections, reviewLimit: limit, setReviewLimit,
      typingMode: "practice", yasashiPairs: selections, setYasashiPairs: setPairs, canStart,
      yasashiProgress: saved?.progress ? { ...saved.progress, total: saved.progress.selectedVocabs } : null,
    },
  }
}
