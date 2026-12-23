// Older browsers can still remeasure on rotation and window resizing.
export function observeTextSize(element, measure) {
  if (typeof ResizeObserver !== "function") {
    window.addEventListener("resize", measure)
    return () => window.removeEventListener("resize", measure)
  }
  const observer = new ResizeObserver(measure)
  observer.observe(element)
  return () => observer.disconnect()
}
