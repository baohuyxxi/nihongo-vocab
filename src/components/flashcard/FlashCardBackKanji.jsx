import { observeTextSize } from "../../utils/observeTextSize";
import { speakerEvents } from "./speakerEvents";

import { useLayoutEffect, useRef } from "react";

import VietnameseTextAutoFit from "../VietnameseTextAutoFit";

const MAX_SIZE = 82;
const STEP = 2;

const getText = (...values) => {
  for (const value of values) {
    if (
      typeof value === "string" &&
      value.trim() &&
      !["null", "undefined"].includes(
        value.trim().toLowerCase()
      )
    ) {
      return value.trim();
    }
  }

  return "";
};

export default function FlashCardBackKanji({
  back,
  onSpeak,
}) {
  const jpRef = useRef(null);
  const wrapperRef = useRef(null);

  const japaneseText = getText(
    back?.hiragana,
    back?.word,
    back?.jp
  );

  const hanVietText = getText(
    back?.hanViet,
    back?.hanviet
  );

  const meaningText = getText(
    back?.meaning,
    back?.meaningText
  );

  useLayoutEffect(() => {
    const el = jpRef.current;
    const wrapper = wrapperRef.current;

    if (!el || !wrapper) return;

    const fitText = () => {
      const available = wrapper.clientWidth;
      if (!available) return;

      // Measure the unbroken word, excluding the space reserved for the speaker.
      el.style.fontSize = `${MAX_SIZE}px`;
      const style = getComputedStyle(el);
      const padding = parseFloat(style.paddingLeft) + parseFloat(style.paddingRight);
      const width = el.offsetWidth - padding;
      const room = available - padding;
      if (room <= 0 || width <= 0) return;

      const fitWidth = MAX_SIZE * room / width;
      let size = Math.min(MAX_SIZE, Math.floor(fitWidth / STEP) * STEP);
      if (size < 30) size = MAX_SIZE * (room - 1) / width;
      el.style.fontSize = `${size}px`;

      // Preserve the existing height constraint without forcing a 30px minimum.
      while (size > STEP && (el.scrollHeight > wrapper.clientHeight || el.offsetWidth > available)) {
        size = Math.ceil(size / STEP) * STEP - STEP;
        el.style.fontSize = `${size}px`;
      }
    };

    fitText();

    const stop = observeTextSize(wrapper, fitText);
    document.fonts?.addEventListener("loadingdone", fitText);
    return () => {
      stop();
      document.fonts?.removeEventListener("loadingdone", fitText);
    };
  }, [japaneseText]);

  if (!back) return null;

  const capitalize = (value) =>
    value
      ? value.charAt(0).toLocaleUpperCase("vi-VN") +
        value.slice(1)
      : "";

  return (
    <div
      className="
        flashcard-japanese
        flex h-full w-full
        flex-col items-center justify-center
        gap-3 sm:gap-4 md:gap-5
        overflow-hidden px-3 py-3
        sm:px-5 md:px-7 text-center
      "
    >
      {/* HÁN VIỆT + NGHĨA */}

      {(hanVietText || meaningText) && (
        <VietnameseTextAutoFit
          aboveText={hanVietText}
          text={capitalize(meaningText)}
          maxLines={4}
          maxFont={48}
          mobileMaxFont={22}
          tabletMaxFont={34}
        />
      )}

      {/* JAPANESE */}

      <div
        ref={wrapperRef}
        className="
          relative
          flex min-h-[58px] w-full
          items-center justify-center
          overflow-hidden
          sm:min-h-[72px]
          md:min-h-[90px]
        "
      >
        <span
          ref={jpRef}
          lang="ja"
          style={{ lineHeight: 1.2, WebkitTextSizeAdjust: "100%" }}
          className="
            w-max shrink-0 whitespace-nowrap
            px-8 sm:px-12
            text-center
            font-normal
          "
        >
          {japaneseText}
        </span>

        {onSpeak && (
          <button
            {...speakerEvents}
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              onSpeak?.(japaneseText);
            }}
            className="
              absolute right-0 top-1/2 z-10
              after:absolute after:right-0 after:top-1/2
              after:h-11 after:w-8 sm:after:w-11 after:-translate-y-1/2
              -translate-y-1/2
              text-xl
              transition
              hover:scale-110
              active:scale-95
              sm:text-2xl
            "
            aria-label="Đọc từ"
          >
            🔊
          </button>
        )}
      </div>
    </div>
  );
}
