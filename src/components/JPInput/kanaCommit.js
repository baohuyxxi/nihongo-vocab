import { toHiragana, toKatakana } from "wanakana";

export function isCommitEcho(previous, index, value, { inputType, data }) {
  if (previous?.index !== index) return false;
  if (inputType === "insertFromComposition" || inputType === "insertCompositionText") return true;
  return (inputType === "insertText" || !inputType) &&
    (data === previous.text || (data == null && value === previous.text));
}

// The IME has already resolved the keystrokes. Never run Romaji shortcuts here.
export function committedText(text, script) {
  const value = text.normalize("NFKC");
  if (script === "katakana") return toKatakana(value, { passRomaji: true });
  if (script === "hiragana") {
    return toHiragana(value, { passRomaji: true, convertLongVowelMark: false });
  }
  return value;
}

// Respect compound cells supplied by the question. The default answer layout
// uses separate cells for small kana, っ and ー.
export function distributeKana(text, cells, layout, hints, start) {
  const next = [...cells];
  const chars = Array.from(text.normalize("NFKC"));
  const widths = cells.map((_, i) =>
    Math.max(1, Array.from(String(layout[i] ?? "").normalize("NFKC")).length)
  );
  let position = start;
  // The first editable input can follow one or more revealed cells.
  if (start > 0 && chars.length === widths.reduce((sum, width) => sum + width, 0) &&
      widths.slice(0, start).every((_, i) => hints.includes(i))) {
    position = 0;
  }
  let remaining = widths.slice(position).reduce((n, width, i) =>
    n + (hints.includes(position + i) ? 0 : width), 0);
  let cursor = 0;
  while (position < cells.length && cursor < chars.length) {
    const width = widths[position];
    const part = chars.slice(cursor, cursor + width).join("");
    if (hints.includes(position)) {
      // A full-word commit may include a locked hint. A partial one may omit it.
      if (chars.length - cursor > remaining && toHiragana(part) === toHiragana(cells[position])) {
        cursor += width;
      }
    } else {
      next[position] = part;
      cursor += width;
      remaining -= width;
    }
    position++;
  }
  return { next, position };
}
