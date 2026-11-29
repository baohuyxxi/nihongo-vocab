import assert from "node:assert/strict";
import { test } from "node:test";
import { prepareSuggestedAnswer } from "./suggestedAnswerForm.js";

test("suggestion form trims text, preserves Vietnamese and omits an empty translation", () => {
  const answer = { jp: " はい、静かです。 ", reading: " はい、しずかです。 ", vi: " Vâng, yên tĩnh. " };
  assert.deepEqual(prepareSuggestedAnswer(answer), {
    errors: {},
    body: { jp: "はい、静かです。", reading: "はい、しずかです。", vi: "Vâng, yên tĩnh." },
  });
  assert.equal("vi" in prepareSuggestedAnswer({ ...answer, vi: " " }).body, false);
});

test("suggestion form rejects missing Japanese and readings that are not Hiragana", () => {
  const invalid = prepareSuggestedAnswer({ jp: " ", reading: "ハイ", vi: "" });
  assert.ok(invalid.errors.jp);
  assert.ok(invalid.errors.reading);
});
