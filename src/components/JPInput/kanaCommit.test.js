import assert from "node:assert/strict";
import test from "node:test";
import { committedText, distributeKana, isCommitEcho } from "./kanaCommit.js";
import { getAnswerCells } from "../../utils/typingAnswers.js";

test("IME preserves full Japanese readings and the question's cell count", () => {
  for (const answer of ["きょう", "しゃしん", "ちょっと", "がっこう", "しょうひんけん", "かんじょうてき", "コーヒー"]) {
    const layout = getAnswerCells({ answer });
    const { next, position } = distributeKana(answer, layout.map(() => ""), layout, [], 0);
    assert.deepEqual(next, layout);
    assert.equal(position, layout.length);
  }
});

test("explicit compound cells and locked hints work with full or partial commits", () => {
  const layout = ["きょ", "う", "と"];
  const cells = ["", "う", ""];
  for (const text of ["きょうと", "きょと"]) {
    assert.deepEqual(distributeKana(text, cells, layout, [1], 0).next, layout);
  }
  assert.deepEqual(cells, ["", "う", ""]);
  assert.deepEqual(distributeKana("きょうと", ["きょ", "", ""], layout, [0], 1).next, layout);
  assert.deepEqual(distributeKana("と", ["きょ", "う", ""], layout, [1], 2).next, layout);
});

test("only the final input on the composition owner is an echo", () => {
  const previous = { index: 0, text: "きょう" };
  for (const inputType of ["insertFromComposition", "insertCompositionText", "insertText"]) {
    const event = { inputType, data: "きょう" };
    assert.equal(isCommitEcho(previous, 0, "きょう", event), true);
    assert.equal(isCommitEcho(previous, 1, "きょう", event), false);
    assert.equal(isCommitEcho(null, 0, "きょう", event), false);
  }
  assert.equal(isCommitEcho(previous, 0, "", { inputType: "deleteContentBackward" }), false);
  assert.equal(isCommitEcho(previous, 0, "あ", { inputType: "insertText", data: "あ" }), false);
});

test("committed text respects script and does not run shortcuts or Romaji conversion", () => {
  assert.equal(committedText("キョウ", "hiragana"), "きょう");
  assert.equal(committedText("きょう", "katakana"), "キョウ");
  assert.equal(committedText("コーヒー", "hiragana"), "こーひー");
  assert.equal(committedText("ｶﾞｯｺｳ", "auto"), "ガッコウ");
  assert.equal(committedText("がっコウ", "auto"), "がっコウ");
  for (const script of ["auto", "hiragana", "katakana"]) {
    for (const text of ["ms", "sms", "学校"]) assert.equal(committedText(text, script), text);
  }
});
