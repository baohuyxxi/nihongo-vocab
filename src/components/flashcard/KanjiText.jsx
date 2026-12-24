import { useLayoutEffect, useRef } from "react"
import { observeTextSize } from "../../utils/observeTextSize"

export default function KanjiText({ text }) {
  const area = useRef(null)
  const word = useRef(null)
  const baseSize = Math.max(36, Math.min(110, 180 / Math.sqrt(text?.length || 1)))

  useLayoutEffect(() => {
    const container = area.current
    const label = word.current

    function fit() {
      const available = container.clientWidth
      if (!available) return

      // Measure at the responsive font size before fitting long words.
      label.style.removeProperty("font-size")
      const width = label.offsetWidth
      if (width > available) {
        const size = parseFloat(getComputedStyle(label).fontSize)
        label.style.fontSize = `${size * (available - 1) / width}px`
      }
    }

    fit()
    return observeTextSize(container, fit)
  }, [text])

  return (
    <div
      ref={area}
      className="flashcard-japanese flex w-full min-w-0 items-center justify-center
        [--word-scale:0.55] sm:[--word-scale:0.75] md:[--word-scale:0.9] lg:[--word-scale:1]"
      style={{ fontSize: `calc(${baseSize}px * var(--word-scale))` }}
    >
      <span
        ref={word}
        lang="ja"
        className="shrink-0 whitespace-pre font-light leading-tight"
        style={{ fontFamily: '"Yu Mincho", "Hiragino Mincho ProN", "MS Mincho", serif' }}
      >
        {text}
      </span>
    </div>
  )
}
