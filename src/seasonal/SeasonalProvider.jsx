import { useEffect, useState } from "react"
import { useLocation } from "react-router-dom"
import { events } from "./events"
import { preferenceKey, readFlag, saveFlag, selectEvent } from "./calendar"
import { ResultContext, SeasonalContext } from "./context"
import "./seasonal.css"

const preview = import.meta.env.DEV
  ? new URLSearchParams(window.location.search).get("previewEvent")
  : null

function currentSeason() {
  return selectEvent(events, new Date(), preview)
}

function useSeason() {
  const [season, setSeason] = useState(currentSeason)
  useEffect(() => {
    let timer
    function refresh() {
      clearTimeout(timer)
      if (document.hidden) return
      const next = currentSeason()
      setSeason(previous => previous?.key === next?.key &&
        previous?.autoDialog === next?.autoDialog ? previous : next)
      // Align to minute boundaries, including local midnight.
      timer = setTimeout(refresh, 60000 - Date.now() % 60000)
    }
    refresh()
    document.addEventListener("visibilitychange", refresh)
    window.addEventListener("pageshow", refresh)
    return () => {
      clearTimeout(timer)
      document.removeEventListener("visibilitychange", refresh)
      window.removeEventListener("pageshow", refresh)
    }
  }, [])
  return season
}

function Welcome({ children, season, manual }) {
  const [alreadyShown] = useState(() => !season.preview && readFlag(season.key))
  const [ready, setReady] = useState(false)
  // Count an actual opening, even if the user reloads before dismissing it.
  useEffect(() => {
    if (ready && !season.preview && !alreadyShown) saveFlag(season.key, true)
  }, [ready, season, alreadyShown])
  useEffect(() => {
    if (alreadyShown && !manual) return
    function check() {
      const blocked = document.querySelector('dialog[open], [role="dialog"], [role="alertdialog"], [aria-modal="true"], .fixed.inset-0')
      if (blocked || document.hidden) return
      observer.disconnect()
      setReady(true)
    }
    const observer = new MutationObserver(check)
    observer.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ["open"] })
    document.addEventListener("visibilitychange", check)
    check()
    return () => {
      observer.disconnect()
      document.removeEventListener("visibilitychange", check)
    }
  }, [alreadyShown, manual])
  return ready && children
}

export default function SeasonalProvider({ children }) {
  const season = useSeason()
  const { pathname } = useLocation()
  const [result, setResult] = useState(false)
  const [enabled, setEnabled] = useState(() => readFlag(preferenceKey, true))
  const [seen, setSeen] = useState(new Set())
  const [replay, setReplay] = useState(null)
  const { event, key } = season ?? {}
  const path = pathname.toLowerCase().replace(/\/+$/, "")
  const studying = (path === "/review-session" && !result) ||
    ["/kaiwa/questions/practice", "/kaiwa/dialogue", "/vocab-study"].includes(path)
  const active = enabled && !studying && event
  const showCard = active?.dialog && (replay === key ||
    (season.autoDialog && !seen.has(key)))

  function toggle() {
    saveFlag(preferenceKey, !enabled)
    setEnabled(!enabled)
    setReplay(null)
  }

  function dismiss() {
    setSeen(previous => new Set(previous).add(key))
    setReplay(null)
  }

  return (
    <ResultContext.Provider value={setResult}>
      <SeasonalContext.Provider value={{ enabled, toggle, event, active, replay: () => setReplay(key) }}>
        {children}
        {active && event.effects?.map((Effect, index) => <Effect key={key + index} />)}
        {showCard && (
          <Welcome key={key} season={season} manual={replay === key}>
            <event.dialog onDismiss={dismiss} />
          </Welcome>
        )}
      </SeasonalContext.Provider>
    </ResultContext.Provider>
  )
}
