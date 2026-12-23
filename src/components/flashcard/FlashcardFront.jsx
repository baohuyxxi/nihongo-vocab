import { Volume2 } from "lucide-react";
import { useRef } from "react";
import VietnameseTextAutoFit from "../VietnameseTextAutoFit";
import FlashcardJapaneseText from "./FlashcardJapaneseText";
import KanjiText from "./KanjiText";

export default function FlashcardFront({
  segments, text, isJP, isKanji, isImage, onSpeak, kanji, hiragana, showFurigana = true,
  hidden = false, listening = false,
}) {
  const speakerPulse = useRef(null);

  function speak(event) {
    event.stopPropagation();
    speakerPulse.current?.cancel();
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      speakerPulse.current = event.currentTarget.animate?.(
        [{ transform: "scale(1)" }, { transform: "scale(1.12)" }, { transform: "scale(1)" }],
        { duration: 280, easing: "ease-in-out" },
      );
    }
    onSpeak?.();
  }

  return <div inert={hidden} className="absolute inset-0 flashcard-front rounded-2xl shadow-lg backface-hidden sm:rounded-3xl sm:shadow-xl">
    <div className="relative flex h-full w-full min-w-0 items-center justify-center px-3 py-3 sm:px-6 sm:py-5 md:px-8">
      {listening ? (
        <div className="relative grid justify-items-center">
          <button type="button" onClick={speak} disabled={!onSpeak} aria-label="Nghe phát âm từ hiện tại"
            className="flashcard-control flashcard-speaker grid size-[104px] place-items-center rounded-full border shadow-sm">
            <Volume2 size={48} aria-hidden="true" />
          </button>
          <span className="theme-muted absolute left-1/2 top-full mt-2 -translate-x-1/2 whitespace-nowrap text-sm">Nhấn để nghe lại</span>
        </div>
      ) : isImage ? (
        <img src={text} alt="" className="block max-h-full max-w-full rounded-xl object-contain" />
      ) : isKanji ? (
        <div className="flex max-w-full origin-center items-center justify-center gap-1 scale-[0.55] sm:scale-[0.75] md:scale-90 lg:scale-100">
          <KanjiText text={text} />
        </div>
      ) : isJP ? (
        <>
          <FlashcardJapaneseText segments={segments} text={kanji || text} hiragana={hiragana} showFurigana={showFurigana} />
          {onSpeak && <button type="button" onClick={speak} aria-label="Phát âm tiếng Nhật"
            className="flashcard-control flashcard-speaker absolute right-3 top-3 grid size-11 place-items-center rounded-full border shadow-sm sm:right-5 sm:top-5">
            <Volume2 size={23} aria-hidden="true" />
          </button>}
        </>
      ) : (
        <div className="flex h-full w-full min-h-0 min-w-0 items-center justify-center">
          <VietnameseTextAutoFit text={text} />
        </div>
      )}
    </div>
  </div>;
}
