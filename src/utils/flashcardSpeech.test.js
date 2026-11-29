import { test } from "node:test";
import assert from "node:assert/strict";
import { resolveFlashcardSpeech } from "./flashcardSpeech.js";

test("Flashcard speaks stored kana for Minna and Mimi without reading the written Kanji", () => {
  for (const [front, hiragana] of [
    ["話します", "はなします"], ["行きます", "いきます"], ["人気", "にんき"],
    ["大人", "おとな"], ["今日", "きょう"],
  ]) {
    assert.equal(resolveFlashcardSpeech({ direction: "jp_vi", front, hiragana }), hiragana);
  }
  assert.equal(resolveFlashcardSpeech({
    direction: "jp_vi", defaultScript: "katakana", hiragana: "てれび", katakana: "テレビ",
  }), "テレビ");
});

test("Flashcard reads the API shape for reversed, image and Sou Matome cards", () => {
  assert.equal(resolveFlashcardSpeech({ direction: "vi_jp", back: "たべます" }), "たべます");
  assert.equal(resolveFlashcardSpeech({
    direction: "image", back: { jp: "コンピューター", hiragana: "こんぴゅーたー" },
  }), "コンピューター");
  assert.equal(resolveFlashcardSpeech({
    direction: "jp_vi", front: "駐車場", back: { jp: "駐車場", hiragana: "ちゅうしゃじょう" },
  }), "ちゅうしゃじょう");
  assert.equal(resolveFlashcardSpeech({
    direction: "kanji", front: "話", back: { onyomi: ["ワ"], kunyomi: ["はなす"] },
  }), "ワ");
});

test("Flashcard rejects romaji and falls back to Kanji only without a Japanese reading", () => {
  assert.equal(resolveFlashcardSpeech({ direction: "jp_vi", front: "話", hiragana: "hanashi" }), "話");
  assert.equal(resolveFlashcardSpeech({ direction: "jp_vi", front: "hanashi", phoneticVi: "ha na shi" }), "");
});
