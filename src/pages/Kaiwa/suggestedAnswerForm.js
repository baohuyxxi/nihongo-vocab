export const emptySuggestedAnswer = { jp: "", reading: "", vi: "" };
export const suggestedAnswerFields = [
  { name: "jp", label: "Câu tiếng Nhật", limit: 1000 },
  { name: "reading", label: "Cách đọc Hiragana", limit: 1000 },
  { name: "vi", label: "Nghĩa tiếng Việt", limit: 1500 },
];

export function prepareSuggestedAnswer(input) {
  const errors = {};
  const body = {};
  for (const { name, label, limit } of suggestedAnswerFields) {
    const value = input[name].trim();
    if (!value && name !== "vi") errors[name] = "Hãy nhập " + label.toLowerCase() + ".";
    else if (value.length > limit) errors[name] = `Tối đa ${limit} ký tự.`;
    if (value) body[name] = value;
  }
  if (body.jp && !/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(body.jp)) {
    errors.jp = "Hãy nhập câu có chữ tiếng Nhật.";
  }
  if (body.reading) {
    const kana = body.reading.normalize("NFC");
    if (!/\p{Script=Hiragana}/u.test(kana) || /[^\p{Script=Hiragana}\p{P}\p{White_Space}ー]/u.test(kana)) {
      errors.reading = "Chỉ dùng Hiragana, khoảng trắng và dấu câu.";
    }
  }
  return { errors, body };
}
