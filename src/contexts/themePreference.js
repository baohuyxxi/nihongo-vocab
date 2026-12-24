export const themeKey = "nihongo-vocab-theme"
export const previousKey = "nihongo-vocab-theme:before-christmas"
export const modes = ["light", "dark", "system"]

export function readPreference() {
  try {
    const saved = window.localStorage.getItem(themeKey)
    const previous = window.localStorage.getItem(previousKey)
    return {
      selected: modes.includes(saved) ? saved : null,
      fallback: modes.includes(previous) ? previous : "system",
    }
  } catch {
    return { selected: null, fallback: "system" }
  }
}

export function displayMode({ selected, fallback }, christmas) {
  return selected ?? (christmas ? "dark" : fallback)
}
