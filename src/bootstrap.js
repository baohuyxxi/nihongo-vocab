import { selectEvent, readFlag, preferenceKey } from "./seasonal/calendar.js"
import { christmas } from "./seasonal/schedules.js"
import { displayMode, modes, previousKey, readPreference, themeKey } from "./contexts/themePreference.js"

const flag = "app:migrations:clear-legacy-storage:2026-12-24"
const festive = Boolean(selectEvent([christmas]))
try {
  const storage = window.localStorage
  if (storage.getItem(flag) === null) {
    const original = storage.getItem(themeKey)
    storage.clear()
    // Keep the old preference separate so a deliberate selection always wins.
    if (modes.includes(original)) storage.setItem(festive ? previousKey : themeKey, original)
    storage.setItem(flag, "1")
  }
} catch (error) {
  console.warn("Unable to complete the legacy storage migration.", error)
}

const mode = displayMode(readPreference(), festive && readFlag(preferenceKey, true))
const dark = mode === "dark" || (mode === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches)
document.documentElement.dataset.theme = dark ? "dark" : "light"
document.documentElement.style.colorScheme = document.documentElement.dataset.theme
