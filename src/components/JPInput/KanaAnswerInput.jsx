
import { committedText, distributeKana, isCommitEcho } from "./kanaCommit";
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

import {
  toHiragana,
  toKatakana,
} from "wanakana";

// ======================================
// CONFIG
// ======================================

const KANA_REGEX =
  /^[\u3040-\u309F\u30A0-\u30FFー]+$/u;

const hasLatinAccents = text => /[đĐ]|\p{Script=Latin}\p{M}/u.test(text.normalize("NFD"));

const SHORTCUTS = {
  ms: "ます",
  sms: "します",
};

const MODES = [
  "auto",
  "hiragana",
  "katakana",

];

const SHORTCUT_PREFIXES = [
  "s",
  "sm",
  "m",
];

function splitConverted(text) {
  const chars = [];
  let pending = "";

  for (const char of Array.from(text)) {
    if (!pending && KANA_REGEX.test(char)) {
      chars.push(char);
    } else {
      pending += char;
    }
  }

  return { chars, pending };
}

// ======================================
// COMPONENT
// ======================================

export default function KanaAnswerInput({
  cells = [],
  answerCells = [],
  hints = [],

  onChange,
  onHint,
  onCheck,

  allowPartial = false, canCheck = false,
  canHint = true,
  disabled = false,
  showActions = true,

  compactMobile = false,
  resetKey,
}) {
  const inputRefs = useRef([]);
  const rowRef = useRef(null);
  const [rowWidth, setRowWidth] = useState(0);

  useLayoutEffect(() => {
    if (!compactMobile) return;
    const row = rowRef.current;
    const observer = new ResizeObserver(([entry]) => setRowWidth(entry.contentRect.width - 48));
    observer.observe(row);
    return () => observer.disconnect();
  }, [compactMobile]);

  // Reserve only the left side for the script switch. Balance the last row.
  const gap = 4, minWidth = 36, maxWidth = 48;
  const capacity = rowWidth ? Math.max(1, Math.floor((rowWidth + gap) / (minWidth + gap))) : 4;
  const rows = Math.max(1, Math.ceil(cells.length / capacity));
  const columns = Math.max(1, Math.ceil(cells.length / rows));

  const composingRef = useRef(null);
  const lastCommit = useRef(null);
  const [showKeyboardTip, setShowKeyboardTip] = useState(false);

  const draftRef = useRef("");

  const cellsRef = useRef(cells);
  const hintsRef = useRef(hints);

  const selectedRef = useRef(0);
  const scriptRef = useRef("auto");

  const [selected, setSelected] = useState(0);
  const [draft, setDraft] = useState("");

  const [script, setScript] = useState("auto");

  const [isFocused, setIsFocused] = useState(false);

  const [choosingHint, setChoosingHint] = useState(false);

  const total = cells.length;


  useLayoutEffect(() => {
    cellsRef.current = cells;
    hintsRef.current = hints;
  }, [cells, hints]);

  // Uncontrolled inputs let the platform own the selection and marked text.
  // Only sync cells that are not currently being edited by the IME.
  useLayoutEffect(() => {
    cells.forEach((cell, index) => {
      const input = inputRefs.current[index];
      if (!input || composingRef.current?.index === index) return;
      const value = isFocused && selected === index && draft ? draft : cell || "";
      if (input.value !== value) input.value = value;
    });
  });

  const isDesktopKeyboard = () => {
    if (typeof window === "undefined") return false;

    return (
      window.matchMedia(
        "(min-width: 768px) and (hover: hover) and (pointer: fine)"
      ).matches &&
      (!navigator.maxTouchPoints || navigator.maxTouchPoints === 0)
    );
  };

  // ======================================
  // HELPERS
  // ======================================

  const isHint = (index) => {
    return hintsRef.current.includes(index);
  };

  const findEditable = (start, step = 1) => {
    let index = start;

    while (
      index >= 0 &&
      index < cellsRef.current.length
    ) {
      if (!isHint(index)) {
        return index;
      }

      index += step;
    }

    return -1;
  };

  const setActive = (index) => {
    selectedRef.current = index;
    setSelected(index);
  };

  const clearDraft = () => {
    draftRef.current = "";
    setDraft("");
  };

  // ======================================
  // FOCUS
  //
  // Focus trực tiếp input thật.
  // Không scrollIntoView.
  // Không window.scrollTo.
  // ======================================

  const focusCell = (index, preventScroll = true) => {
    if (
      disabled || composingRef.current ||
      index < 0 ||
      index >= total ||
      isHint(index)
    ) {
      return;
    }

    setActive(index);

    const input = inputRefs.current[index];

    if (!input) return;

    if (document.activeElement !== input) {
      input.focus({
        preventScroll,
      });
    }
  };

  // ======================================
  // RESET QUESTION
  // ======================================

  useEffect(() => {
    const first = cellsRef.current.findIndex(
      (_, index) => !hintsRef.current.includes(index)
    );

    // Keep the active cell and transient input state in sync with the question reset.
    setActive(first >= 0 ? first : 0);

    clearDraft();

    composingRef.current = null;
    lastCommit.current = null;

    setChoosingHint(false);
    setIsFocused(false);

    scriptRef.current = "auto";
    setScript("auto");

    if (
      inputRefs.current.some(
        (input) => input === document.activeElement
      )
    ) {
      document.activeElement.blur();
    }
    // Chỉ tự focus trên máy tính.
    // Không mở bàn phím ảo trên điện thoại/iPad.
    if (!isDesktopKeyboard() || first < 0) return;

    const frame = requestAnimationFrame(() => {
      focusCell(first, true);
    });

    return () => cancelAnimationFrame(frame);

    // The question reset must not run for a new render of the same inputs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resetKey, total]);
  // ======================================
  // DISABLED
  // ======================================

  useEffect(() => {
    if (!disabled) return;

    composingRef.current = null;
    lastCommit.current = null;
    // Disabling an input clears its uncommitted composition and blurs the DOM field.
    clearDraft();
    setChoosingHint(false);
    setIsFocused(false);

    const active = document.activeElement;

    if (inputRefs.current.includes(active)) {
      active.blur();
    }
  }, [disabled]);

  // ======================================
  // WRITE CHARACTERS
  // ======================================

  const writeCharacters = (
    characters,
    pending = ""
  ) => {
    if (composingRef.current) return;
    const { next, position } = distributeKana(
      characters, cellsRef.current, answerCells, hintsRef.current, selectedRef.current
    );
    cellsRef.current = next;
    onChange?.(next);

    const nextPosition = findEditable(position);

    draftRef.current = pending;
    setDraft(pending);

    if (nextPosition >= 0) {
      setActive(nextPosition);

      // Chuyển giữa các input thật.
      // Không tạo input mới.
      // Không cuộn trang bằng JS.
      const input = inputRefs.current[nextPosition];

      input?.focus({
        preventScroll: true,
      });

    } else {
      clearDraft();

      // Máy tính: giữ focus ở ô cuối để có thể nhấn Enter.
      if (isDesktopKeyboard()) {
        const lastEditable = findEditable(
          cellsRef.current.length - 1,
          -1
        );

        if (lastEditable >= 0) {
          setActive(lastEditable);
          setIsFocused(true);

          inputRefs.current[lastEditable]?.focus({
            preventScroll: true,
          });
        }

        return;
      }

      // Điện thoại/iPad: giữ nguyên hành vi cũ.
      const active = document.activeElement;

      if (inputRefs.current.includes(active)) {
        active.blur();
      }

      setIsFocused(false);
    }
  };

  // ======================================
  // PROCESS ROMAJI / KANA
  // ======================================

  const processText = (value) => {
    if (disabled || choosingHint) return;

    const raw = String(value || "").normalize("NFKC");

    draftRef.current = raw;
    setDraft(raw);

    if (!raw) return;

    // Kana trực tiếp từ bàn phím Nhật

    if (KANA_REGEX.test(raw)) {
      writeCharacters(committedText(raw, scriptRef.current));
      return;
    }

    const lower = raw.toLowerCase();

    const useKatakana =
      scriptRef.current === "katakana" ||
      (
        scriptRef.current === "auto" &&
        /[A-Z]/.test(raw)
      );

    // SHORTCUT ms / sms

    if (SHORTCUTS[lower]) {
      const kana = SHORTCUTS[lower];

      const output = useKatakana
        ? toKatakana(kana)
        : kana;

      writeCharacters(output);
      return;
    }

    // Giữ các tiền tố shortcut

    if (SHORTCUT_PREFIXES.includes(lower)) {
      return;
    }

    // ROMAJI -> KANA

    const converted = useKatakana
      ? toKatakana(raw, { IMEMode: true })
      : toHiragana(raw, { IMEMode: true });

    const { chars, pending } =
      splitConverted(converted);

    if (chars.length > 0) {
      writeCharacters(chars.join(""), pending);
    }
  };

  // ======================================
  // INPUT CHANGE
  // ======================================

  const handleInput = (index, event) => {
    if (disabled || choosingHint || isHint(index)) return;
    const input = event.currentTarget;
    const native = event.nativeEvent;
    const previous = lastCommit.current;
    lastCommit.current = null;

    // Some browsers emit a final input after compositionend, even after
    // focus has advanced. Restore the distributed cell instead of writing twice.
    if (isCommitEcho(previous, index, input.value, native)) {
      input.value = cellsRef.current[index] || "";
      return;
    }

    if (composingRef.current || native.isComposing) return;
    setActive(index);
    if (!input.value && !draftRef.current && cellsRef.current[index]) {
      handleBackspace(index);
      return;
    }
    const value = cellsRef.current[index] && !draftRef.current && native.data
      ? native.data : input.value;
    if (hasLatinAccents(value)) setShowKeyboardTip(true);
    processText(value);
  };

  const handleCompositionStart = (index, event) => {
    if (disabled || choosingHint || isHint(index)) return;
    lastCommit.current = null;
    composingRef.current = { index, initial: event.currentTarget.value };
  };

  const handleCompositionEnd = (index, event) => {
    const composition = composingRef.current;
    if (composition?.index !== index) return;
    composingRef.current = null;
    if (disabled || choosingHint || isHint(index)) return;

    const input = event.currentTarget;
    const text = event.data || (input.value === composition.initial ? "" : input.value);
    if (!text) {
      input.value = composition.initial;
      return;
    }
    lastCommit.current = { index, text };
    setActive(index);
    if (hasLatinAccents(text)) setShowKeyboardTip(true);
    writeCharacters(committedText(text, scriptRef.current));
  };

  // ======================================
  // BACKSPACE
  // ======================================

  const handleBackspace = (index) => {
    if (draftRef.current) {
      const next = draftRef.current.slice(0, -1);

      draftRef.current = next;
      setDraft(next);
      return;
    }

    const next = [...cellsRef.current];

    if (next[index] && !isHint(index)) {
      next[index] = "";

      cellsRef.current = next;
      onChange?.(next);

      return;
    }

    const previous = findEditable(index - 1, -1);

    if (previous >= 0) {
      next[previous] = "";

      cellsRef.current = next;
      onChange?.(next);

      focusCell(previous);
    }
  };

  // ======================================
  // CHECK
  // ======================================

  const submitAnswer = () => {
    if (composingRef.current || disabled || !showActions) return;

    // Đọc dữ liệu mới nhất trực tiếp từ ref.
    // Tránh trường hợp state React chưa kịp cập nhật.
    const latestCells = cellsRef.current;

    const isComplete =
      latestCells.length > 0 &&
      latestCells.every((cell) => cell.trim());

    if (!isComplete && !allowPartial) return;

    clearDraft();

    const active = document.activeElement;

    if (inputRefs.current.includes(active)) {
      active.blur();
    }

    setIsFocused(false);

    onCheck?.([...latestCells]);
  };

  // ======================================
  // KEYDOWN
  // ======================================

  const handleKeyDown = (index, event) => {
    if (
      disabled ||
      composingRef.current ||
      event.nativeEvent?.isComposing ||
      event.nativeEvent?.keyCode === 229 ||
      event.keyCode === 229
    ) {
      return;
    }

    lastCommit.current = null;
    if (event.key === "Enter") {
      event.preventDefault();
      if (showActions) submitAnswer();
      return;
    }

    if (event.key === "ArrowLeft") {
      event.preventDefault();

      clearDraft();

      const previous = findEditable(
        index - 1,
        -1
      );

      if (previous >= 0) {
        focusCell(previous);
      }

      return;
    }

    if (event.key === "ArrowRight") {
      event.preventDefault();

      clearDraft();

      const next = findEditable(index + 1);

      if (next >= 0) {
        focusCell(next);
      }

      return;
    }

    if (event.key === "Backspace") {
      event.preventDefault();

      handleBackspace(index);
    }
  };

  // ======================================
  // SCRIPT TOGGLE
  // ======================================

  const toggleScript = () => {
    if (composingRef.current) return;
    const currentIndex = MODES.indexOf(
      scriptRef.current
    );

    const next = MODES[
      (currentIndex + 1) % MODES.length
    ];

    scriptRef.current = next;
    setScript(next);

    clearDraft();
  };

  // ======================================
  // HINT
  // ======================================

  const handleHintButton = () => {
    if (composingRef.current || !canHint || disabled) return;

    clearDraft();

    const active = document.activeElement;

    if (inputRefs.current.includes(active)) {
      active.blur();
    }

    setIsFocused(false);

    setChoosingHint((previous) => !previous);
  };

  const handleHintCell = (index) => {
    if (
      disabled ||
      !choosingHint ||
      isHint(index)
    ) {
      return;
    }

    clearDraft();

    onHint?.(index);

    setChoosingHint(false);
  };

  // ======================================
  // RENDER
  // ======================================

  return (
    <div className="w-full">

      {/* INPUT CELLS */}

      <div ref={rowRef} className="
        relative flex min-h-[76px]
        items-center justify-center
      ">

        {/* SCRIPT BUTTON */}

        <button
          type="button"
          disabled={disabled}
          onClick={toggleScript}
          className="
            absolute left-0 top-1/2 z-10
            flex h-11 w-11
            -translate-y-1/2
            items-center justify-center
            typing-control rounded-xl text-xl font-bold
            sm:h-12 sm:w-12
          "
        >
          {script === "hiragana"
            ? "あ"
            : script === "katakana"
              ? "ア"
              : "アあ"}
        </button>

        <div
          className={`flex flex-wrap items-center justify-center sm:gap-3 sm:px-14 ${
            compactMobile ? "max-sm:w-full max-sm:max-w-[var(--row-max)] max-sm:gap-[4px] max-sm:pl-12" : "gap-2.5 px-12"
          }`}
          style={compactMobile ? {
            "--row-max": `calc(3rem + ${columns * (maxWidth + gap) - gap}px)`,
            "--kana-width": `calc((100% + ${gap}px) / ${columns} - ${gap}px)`,
          } : undefined}
        >

          {cells.map((value, index) => {
            const hinted = hints.includes(index);

            const active =
              isFocused &&
              selected === index &&
              !disabled &&
              !choosingHint &&
              !hinted;

            return (
              <div
                key={index}
                className={`relative shrink-0 sm:h-16 sm:w-14 ${
                  compactMobile ? "h-12 w-[var(--kana-width)]" : "h-14 w-12"
                }`}
              >

                {/* REAL INPUT */}

                <input
                  ref={(element) => {
                    inputRefs.current[index] = element;
                  }}
                  type="text"
                  disabled={
                    disabled ||
                    hinted ||
                    choosingHint
                  }
                  onFocus={() => {
                    setActive(index);
                    setIsFocused(true);
                  }}
                  onBlur={() => {
                    if (
                      selectedRef.current === index
                    ) {
                      setIsFocused(false);
                    }
                  }}
                  onInput={(event) => handleInput(index, event)}
                  onCompositionStart={(event) => handleCompositionStart(index, event)}
                  onCompositionUpdate={(event) => {
                    if (!composingRef.current) handleCompositionStart(index, event);
                  }}
                  onCompositionEnd={(event) =>
                    handleCompositionEnd(index, event)
                  }
                  onKeyDown={(event) =>
                    handleKeyDown(index, event)
                  }
                  onClick={() => {
                    setActive(index);
                  }}
                  autoComplete="off"
                  autoCorrect="off"
                  autoCapitalize="off"
                  spellCheck={false}
                  lang="ja"
                  enterKeyHint="done"
                  inputMode="text"
                  className={`
                    h-full w-full
                    rounded-xl border-2
                    bg-white px-1
                    text-center text-2xl
                    font-bold text-slate-800
                    outline-none
                    transition-colors
                    sm:text-3xl

                    ${hinted
                      ? "border-amber-400 bg-amber-50 text-amber-700"
                      : active
                        ? "border-blue-500 bg-blue-50 text-blue-800"
                        : "border-slate-200 bg-white text-slate-800"
                    }

                    disabled:opacity-100
                  `}
                  style={{
                    fontSize: "max(16px, 1.5rem)",
                    WebkitAppearance: "none",
                  }}
                />

                {/* HINT SELECTION OVERLAY */}

                {choosingHint && !hinted && (
                  <button
                    type="button"
                    onClick={() =>
                      handleHintCell(index)
                    }
                    className="
                      absolute inset-0 z-10
                      flex items-start
                      justify-end
                      rounded-xl border-2
                      border-amber-400
                      bg-[var(--color-warning-surface)]
                      p-1 text-xs
                      font-bold text-amber-700
                    "
                  >
                    ?
                  </button>
                )}

              </div>
            );
          })}

        </div>
      </div>

      {showActions && showKeyboardTip && (
        <p className="theme-muted mt-2 text-center text-sm" role="status">
          <strong>Lưu ý về bộ gõ</strong> Nếu bạn đang sử dụng bàn phím tiếng Việt Telex,
          hãy chuyển sang bàn phím English hoặc Japanese IME để nhập tiếng Nhật chính xác hơn.
        </p>
      )}

      {/* ACTIONS */}

      {showActions && <div className="
        mt-3 flex items-center
        justify-center gap-2.5
      ">

        <button
          type="button"
          onClick={handleHintButton}
          disabled={disabled || !canHint}
          className={`
            min-h-11 rounded-full
            border px-5 py-2
            text-sm font-semibold
            transition-colors

            ${choosingHint
              ? "border-amber-500 bg-[var(--color-warning-surface)] text-[color:var(--color-warning)] ring-1 ring-amber-500"
              : "border-amber-200 bg-amber-50 text-amber-700"
            }

            enabled:hover:border-amber-500 enabled:active:brightness-90 disabled:opacity-40
          `}
        >
          {choosingHint
            ? "Hủy gợi ý"
            : "💡 Gợi ý"}
        </button>

        <button
          type="button"
          onClick={submitAnswer}
          disabled={!canCheck || disabled}
          className="
            min-h-11 rounded-full
            bg-blue-600 px-7 py-2
            text-sm font-bold text-white
            transition-colors
            enabled:hover:bg-blue-700 enabled:active:bg-blue-800
            disabled:opacity-40
          "
        >
          Kiểm tra
        </button>

      </div>}

    </div>
  );
}
