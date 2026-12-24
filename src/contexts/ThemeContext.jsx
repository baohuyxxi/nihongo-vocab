import { useCallback, useEffect, useLayoutEffect, useMemo, useState, useSyncExternalStore } from "react"
import { ThemeContext } from "./theme-context"
import { displayMode, modes, readPreference, themeKey } from "./themePreference"
import { useSeasonalEvent } from "../seasonal/context"
import { christmas } from "../seasonal/schedules"

const media = window.matchMedia("(prefers-color-scheme: dark)")
function subscribe(listener) {
  media.addEventListener("change", listener)
  return () => media.removeEventListener("change", listener)
}

export function ThemeProvider({ children }) {
  const { enabled, event } = useSeasonalEvent()
  const [preference, setPreference] = useState(readPreference)
  const theme = displayMode(preference, enabled && event?.id === christmas.id)
  const dark = useSyncExternalStore(subscribe, () => media.matches)
  const effectiveTheme = theme === "system" ? (dark ? "dark" : "light") : theme

  useLayoutEffect(() => {
    document.documentElement.dataset.theme = effectiveTheme
    document.documentElement.style.colorScheme = effectiveTheme
  }, [effectiveTheme])

  const setTheme = useCallback((nextTheme) => {
    if (!modes.includes(nextTheme)) throw new Error("Unsupported theme mode: " + nextTheme)
    try {
      window.localStorage.setItem(themeKey, nextTheme)
    } catch (error) {
      console.error("Unable to save the theme preference.", error)
    }
    setPreference(previous => ({ ...previous, selected: nextTheme }))
  }, [])

  useEffect(() => {
    function sync(event) {
      if (event.key === themeKey || event.key === null) setPreference(readPreference())
    }
    window.addEventListener("storage", sync)
    return () => window.removeEventListener("storage", sync)
  }, [])

  const value = useMemo(
    () => ({ theme, setTheme, effectiveTheme }),
    [theme, setTheme, effectiveTheme],
  )
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}
