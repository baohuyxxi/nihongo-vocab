import { toHiragana } from "wanakana";

function normalize(text) {
  return toHiragana((text ?? "").normalize("NFKC").replace(/[\p{White_Space}\p{P}]/gu, ""), {
    passRomaji: true,
    convertLongVowelMark: false,
  });
}

const kanaOnly = /^[\p{Script=Hiragana}ー]+$/u;

function compare(reference, spoken) {
  const expected = Array.from(reference);
  let costs = Array.from({ length: expected.length + 1 }, (_, index) => index);
  let row = 0;
  for (const character of spoken) {
    const next = [++row];
    for (let column = 1; column <= expected.length; column++) {
      next[column] = Math.min(costs[column] + 1, next[column - 1] + 1,
        costs[column - 1] + Number(character !== expected[column - 1]));
    }
    costs = next;
  }
  const edits = costs[expected.length];
  const percent = Math.max(0, Math.round((1 - edits / expected.length) * 100));
  return { percent: edits ? Math.min(99, percent) : 100, edits };
}

export function shadowingMatch(question, transcript) {
  const written = normalize(question.jp);
  const spoken = normalize(transcript);
  if (!written || !spoken) return null;
  const score = compare(written, spoken);
  if (kanaOnly.test(written) || !kanaOnly.test(spoken)) return score;

  const reading = normalize(question.hiragana || question.reading);
  if (!kanaOnly.test(reading)) return score;
  const readingScore = compare(reading, spoken);
  return readingScore.percent > score.percent ? readingScore : score;
}
