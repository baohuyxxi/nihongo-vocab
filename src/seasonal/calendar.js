function localDay(now, timeZone) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone, year: "numeric", month: "numeric", day: "numeric",
  }).formatToParts(now)
  return Object.fromEntries(parts.map(({ type, value }) => [type, Number(value)]))
}

const dayNumber = ({ month, day }) => month * 100 + day
const fullDate = date => date.year * 10000 + dayNumber(date)

export function selectEvent(events, now = new Date(), previewId) {
  const preview = events.find(event => event.enabled && event.id === previewId)
  if (preview) return { event: preview, key: "preview:" + preview.id, preview: true, autoDialog: true }

  for (const event of events.filter(e => e.enabled).sort((a, b) => b.priority - a.priority)) {
    const today = localDay(now, event.timezone)
    const { start, endExclusive: end } = event
    let year = start.year
    if (event.recurring === "yearly") {
      const day = dayNumber(today)
      const from = dayNumber(start)
      const until = dayNumber(end)
      const wraps = from > until
      if (!(wraps ? day >= from || day < until : day >= from && day < until)) continue
      year = today.year - Number(wraps && day < until)
    } else if (!(fullDate(today) >= fullDate(start) && fullDate(today) < fullDate(end))) {
      continue
    }
    const autoDialog = !event.autoDialogOnStartDayOnly ||
      (today.year === year && dayNumber(today) === dayNumber(start))
    return { event, key: `seasonal:${event.id}:${year}:dismissed`, autoDialog }
  }
  return null
}

export const preferenceKey = "seasonal:enabled"

export function readFlag(key, fallback = false) {
  try {
    const value = window.localStorage.getItem(key)
    return value === null ? fallback : value === "true"
  } catch {
    return fallback
  }
}

export function saveFlag(key, value) {
  try {
    window.localStorage.setItem(key, String(value))
  } catch {
    // State in the provider still works for this visit.
  }
}
