import { observeTextSize } from "../../utils/observeTextSize";
import { useLayoutEffect, useRef, useState } from "react";
import JapaneseRubyText from "../JapaneseRubyText";
import "./flashcardJapaneseText.css";

export default function FlashcardJapaneseText({ segments, text, hiragana, showFurigana }) {
  const area = useRef(null);
  const ruler = useRef(null);
  const [fontSize, setFontSize] = useState(null);

  useLayoutEffect(() => {
    const container = area.current;
    const measure = ruler.current;
    let frame;
    let disposed = false;

    function fit() {
      const available = container.clientWidth;
      if (!available) return;
      const base = parseFloat(getComputedStyle(container).fontSize);
      measure.style.fontSize = base + "px";
      const width = measure.getBoundingClientRect().width;
      const size = width > available ? Math.floor(base * available / width * 10) / 10 : base;
      setFontSize(size);
    }

    function schedule() {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(fit);
    }

    const stopObserving = observeTextSize(container, schedule);
    fit();
    document.fonts?.ready?.then(() => { if (!disposed) schedule(); });

    return () => {
      disposed = true;
      stopObserving();
      cancelAnimationFrame(frame);
    };
  }, [text, hiragana]);

  return <div ref={area} className="flashcard-jp-fit">
    <span className="flashcard-jp-ruler" aria-hidden="true">
      <span ref={ruler} className="flashcard-jp-measure">
        <JapaneseRubyText segments={segments} kanji={text} hiragana={hiragana} className="flashcard-jp-word" />
      </span>
    </span>
    <span style={{ fontSize }}>
      <JapaneseRubyText segments={segments} kanji={text} hiragana={hiragana} showFurigana={showFurigana}
        className="flashcard-jp-word" />
    </span>
  </div>;
}
