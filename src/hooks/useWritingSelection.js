import { useEffect, useState } from "react"
import { getCurriculumEntries } from "../services/kanjiCurriculum.service"
import { YASASHI_KANJI_CURRICULUM as curriculum, errorText } from "../adapters/yasashiKanji"
import useLocalStorage from "./useLocalStorage"

export function useWritingSelection(enabled, selections, direction) {
  const [data, setData] = useState({})
  const [retry, setRetry] = useState(0)
  const [choice, choose] = useLocalStorage(curriculum + ":writing:choice", null)
  const scope = enabled && selections.length ? JSON.stringify(selections) : ""
  useEffect(() => {
    if (!scope) return
    const controller = new AbortController()
    getCurriculumEntries({ curriculum, selections: scope }, controller.signal)
      .then((response) => {
        if (!response.success || !Array.isArray(response.data))
          throw new Error("Không đọc được danh sách Kanji.")
        const items = new Map()
        for (const row of response.data) {
          const k = row.kanjiId
          if (k?._id && k.status !== "inactive")
            items.set(k._id, {
              ...k,
              examples: row.vocabularyIds
                .filter((v) => v.status !== "inactive")
                .slice(0, 3)
                .map(({ word, hiragana, meaning }) => ({ word, hiragana, meaning })),
            })
        }
        if (!controller.signal.aborted) setData({ scope, retry, items: [...items.values()] })
      })
      .catch((error) => {
        if (!controller.signal.aborted) setData({ scope, retry, error: errorText(error) })
      })
    return () => controller.abort()
  }, [scope, retry])
  const ready = data.scope === scope && data.retry === retry
  const items = ready
    ? (data.items || []).filter(
        (k) =>
          (direction === "reading" || k.meanings?.length) &&
          (direction === "meaning" || k.onyomi?.length || k.kunyomi?.length),
      )
    : []
  const ids = items.map((k) => k._id)
  const selected =
    choice?.scope === scope && Array.isArray(choice.ids)
      ? ids.filter((id) => choice.ids.includes(id))
      : ids
  return {
    items,
    selected,
    loading: !!scope && !ready,
    error: ready && data.error,
    retry: () => setRetry((n) => n + 1),
    choose: (ids) => choose({ scope, ids }),
  }
}
