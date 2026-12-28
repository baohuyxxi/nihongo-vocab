import { useRef } from "react"

import FlashcardFront from "./FlashcardFront"
import FlashcardBack from "./FlashcardBack"

function AnswerSpeaker({ onSpeak }) {
    const lastTap = useRef(-Infinity)
    return (
        <button
            type="button"
            aria-label="Đọc từ"
            title="Phát âm tiếng Nhật"
            className="flashcard-control flashcard-speaker absolute right-3 top-2 z-20 grid size-11 place-items-center rounded-full bg-white/90 text-xl shadow-sm active:scale-95 sm:right-5 sm:top-3 sm:size-12 sm:text-2xl"
            onTouchEnd={(event) => {
                if (event.touches.length || event.changedTouches.length !== 1) return
                const { clientX, clientY } = event.changedTouches[0]
                const rect = event.currentTarget.getBoundingClientRect()
                if (clientX < rect.left || clientX > rect.right ||
                    clientY < rect.top || clientY > rect.bottom) return
                lastTap.current = performance.now()
                onSpeak()
            }}
            onClick={(event) => {
                // Ignore the compatibility click after a tap, but keep keyboard activation.
                if (event.detail && performance.now() - lastTap.current < 700) return
                onSpeak()
            }}
        >
            🔊
        </button>
    )
}

export default function Flashcard({
    segments, front,
    back,
    showAnswer,
    onFlip,
    onSpeak,
    touchHandlers,
    direction,
    listening = false,
    listeningReading = "",
    kanji,
    hiragana,
    hanViet,
    showFurigana = true,
}) {
    const frontText =
        direction === "image"
            ? front?.value
            : front


    return (

        <div
            className="
                relative w-full
                max-w-[95vw]
                sm:max-w-2xl
                md:max-w-3xl
                lg:max-w-4xl
                h-[clamp(220px,32vh,360px)]
                min-h-[220px]
                max-h-[360px]
                px-1
                sm:px-2
                md:h-[clamp(260px,35vh,420px)]
                md:max-h-[420px]
                lg:h-[clamp(300px,38vh,460px)]
                lg:max-h-[460px]
            "

        >

            <div
                onClick={onFlip}
                {...touchHandlers}
                className={`
                    relative
                    w-full
                    h-full

                    transition-transform
                    duration-500

                    transform-style-preserve-3d
                    cursor-pointer

                    ${
                        showAnswer
                            ? "rotate-x-180"
                            : ""
                    }
                `}
            >

                {/* =========================
                    FRONT
                ========================= */}

                <FlashcardFront segments={segments}
                    text={frontText}
                    hidden={showAnswer}
                    listening={listening}
                    kanji={kanji}
                    hiragana={hiragana}
                    showFurigana={showFurigana}

                    isJP={
                        direction === "jp_vi"
                    }

                    isKanji={
                        direction === "kanji"
                    }

                    isImage={
                        direction === "image"
                    }

                    onSpeak={onSpeak}
                />


                {/* =========================
                    BACK
                ========================= */}

                <FlashcardBack
                    back={back}
                    hidden={!showAnswer}
                    front={frontText}
                    listeningReading={listeningReading}
                    kanji={kanji}
                    hanViet={hanViet}
                    hiragana={hiragana}
                    showFurigana={showFurigana}

                    isKanji={
                        direction === "kanji"
                    }

                    isImage={
                        direction === "image"
                    }

                    onSpeak={onSpeak}

                    isJP={
                        direction === "vi_jp"
                    }
                />

            </div>
            {showAnswer && onSpeak && (direction === "kanji" || direction === "vi_jp") && (
                <AnswerSpeaker onSpeak={onSpeak} />
            )}
        </div>
    )
}
