import FlashcardFront from "./FlashcardFront"
import FlashcardBack from "./FlashcardBack"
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
                w-full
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

            onClick={onFlip}

            {...touchHandlers}
        >

            <div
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

        </div>
    )
}
