const kana = (value) => typeof value === "string" &&
  /[\p{Script=Hiragana}\p{Script=Katakana}]/u.test(value) &&
  !/[\p{Script=Han}\p{Script=Latin}]/u.test(value) ? value.trim() : "";

export function resolveFlashcardSpeech(card) {
  if (!card) return "";
  const { back, front, direction } = card;
  const sources = [card, back].filter((value) => value && typeof value === "object");
  const defaultScript = card.defaultScript ?? back?.defaultScript;
  const fields = defaultScript === "katakana" ? ["katakana", "hiragana"] : ["hiragana", "katakana"];
  const jp = direction === "jp_vi" || direction === "jp_kanji" ? front : back;
  const written = [jp, back?.jp, back?.word, back?.kanji, card.kanji,
    direction === "kanji" ? front : null];
  // Minna/Mimi image cards already expose their preferred script in back.jp.
  if (!defaultScript && direction === "image" && kana(back?.jp)) return kana(back.jp);
  for (const field of [...fields, "reading", "kana"]) {
    for (const source of sources) {
      const reading = kana(source[field]);
      if (reading) return reading;
    }
  }
  for (const value of written) {
    const reading = kana(value);
    if (reading) return reading;
  }
  for (const source of sources) {
    const values = [source.readings, source.onyomi, source.kunyomi].flat();
    const reading = values.map(kana).find(Boolean);
    if (reading) return reading;
  }
  return written.find((value) => typeof value === "string" && /\p{Script=Han}/u.test(value))?.trim() ?? "";
}
