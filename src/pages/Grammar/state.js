import { useRef, useCallback, createContext, useState, useEffect, useContext } from "react"
import { subscribe, stale, hydrate, watch } from "../../services/grammarV2.service"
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
export function useData(path, delay = 0) {
  const { revision, reload, checking } = useContext(Library) || {}
  const [attempt, retry] = useState(0)
  const [result, update] = useState({})
  const current = result.path === path ? result : {}
  const body = stale(path)?.body || current.body
  const settled = current.attempt === attempt && current.revision === revision && current.done
  useEffect(() => {
    if (!path) return
    let active = true,
      job,
      timer
    const publish = (values) => {
      if (active) update({ path, attempt, revision, ...values })
    }
    const unwatch = watch(path, () => {
      if (active) update((previous) => ({ ...previous, path, body: stale(path)?.body }))
    })
    hydrate(path).then((entry) => {
      if (!active) return
      if (entry) publish({ body: entry.body })
      function start() {
        job = subscribe(path, attempt > 0)
        job.promise
          .then((body) => publish({ body, done: true }))
          .catch((error) => {
            if (!active) return
            if (error.status === 503) reload?.("mismatch")
            publish({
              body: stale(path)?.body || entry?.body,
              error: error.response?.status || error.status || "network",
              done: true,
            })
          })
      }
      if (delay) timer = setTimeout(start, delay)
      else start()
    })
    return () => {
      active = false
      unwatch()
      clearTimeout(timer)
      job?.release()
    }
  }, [path, delay, attempt, revision, reload])
  return {
    body,
    data: body?.data,
    error: settled && !body ? current.error : null,
    isLoading: Boolean(path && !body && !settled),
    isValidating: Boolean(path && body && (!settled || checking)),
    retry: useCallback(() => retry((x) => x + 1), []),
  }
}
