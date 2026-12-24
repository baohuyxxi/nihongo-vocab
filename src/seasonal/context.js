import { createContext, useContext, useLayoutEffect } from "react"

export const SeasonalContext = createContext(null)
export const ResultContext = createContext(null)

export function useSeasonalEvent() {
  return useContext(SeasonalContext)
}

export function useReviewResult() {
  const setResult = useContext(ResultContext)
  useLayoutEffect(() => {
    setResult?.(true)
    return () => setResult?.(false)
  }, [setResult])
}
