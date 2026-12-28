// Refit after a font switch even when the container itself hasn't resized.
export function observeTextSize(element, measure) {
  const observer = typeof ResizeObserver === "function" ? new ResizeObserver(measure) : null
  if (observer) observer.observe(element)
  else window.addEventListener("resize", measure)
  window.addEventListener("japanese-font-change", measure)
  document.fonts?.addEventListener?.("loadingdone", measure)
  return () => {
    observer?.disconnect()
    window.removeEventListener("resize", measure)
    window.removeEventListener("japanese-font-change", measure)
    document.fonts?.removeEventListener?.("loadingdone", measure)
  }
}
