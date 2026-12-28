import { observeTextSize } from "../../utils/observeTextSize";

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

      // Measure the unbroken word, excluding horizontal padding.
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

    return observeTextSize(wrapper, fitText);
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
            px-2
            text-center
            font-normal
          "
        >
          {japaneseText}
        </span>
      </div>
    </div>
  );
}
