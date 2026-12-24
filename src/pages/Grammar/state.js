import { useRef, useCallback, createContext, useState, useEffect, useContext } from "react"
import { subscribe, cached } from "../../services/grammarV2.service"
import { read, write } from "./model"
export const Library = createContext(null)
export function useStored(key, initial) {
  const [value, set] = useState(() => read(key, initial))
  const [failed, fail] = useState(false)
  const current = useRef(value)
  const change = useCallback(
    (update) => {
      const next = typeof update === "function" ? update(current.current) : update
      current.current = next
      set(next)
      fail(!write(key, next))
    },
    [key],
  )
  return [value, change, failed]
}
export function useData(path, delay = 0, onLoad) {
  const library = useContext(Library)
  const [attempt, set] = useState(0)
  const [result, update] = useState({})
  const reload = library?.reload
  useEffect(() => {
    if (!path) return
    let active = true,
      job
    const timer = setTimeout(() => {
      job = subscribe(path, attempt > 0)
      job.promise
        .then((body) => {
          if (active) {
            onLoad?.(body.data)
            update({ path, attempt, body })
          }
        })
        .catch((error) => {
          if (!active) return
          if (error.status === 503) reload?.()
          const status = error.response?.status || error.status
          const body = !status ? cached(path)?.body : null
          if (body) onLoad?.(body.data)
          update({ path, attempt, error: status || "network", body })
        })
    }, delay)
    return () => {
      active = false
      clearTimeout(timer)
      job?.release()
    }
  }, [path, attempt, delay, reload, onLoad])
  const current = result.path === path && result.attempt === attempt ? result : {}
  return {
    ...current,
    data: current.body?.data,
    loading: Boolean(path && !current.path),
    retry: useCallback(() => set((x) => x + 1), []),
  }
}
