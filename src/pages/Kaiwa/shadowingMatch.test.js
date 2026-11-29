import assert from "node:assert/strict";
import { test } from "node:test";
import { nextUnassessedIndex } from "./kaiwaState.js";
import { shadowingMatch } from "./shadowingMatch.js";

test("shadowing normalizes punctuation, Unicode and kana while retaining word differences", () => {
  assert.deepEqual(shadowingMatch({ jp: "ｶﾞｯｺｳ です。" }, "がっこうです！"), { percent: 100, edits: 0 });
  assert.deepEqual(shadowingMatch({ jp: "この町は。" }, "この町わ！"), { percent: 75, edits: 1 });
  assert.deepEqual(shadowingMatch({ jp: "この町は静かです。" }, "この町は"), { percent: 50, edits: 4 });
  assert.notEqual(shadowingMatch({ jp: "コーヒー" }, "こおひい").percent, 100);
  assert.equal(shadowingMatch({ jp: "はい" }, " … "), null);
  assert.equal(shadowingMatch({ jp: "。" }, "はい"), null);
});

test("a supplied kana reading supports kana-only results without replacing the written reference", () => {
  const question = { jp: "この町は。", reading: "このまちは。" };
  assert.equal(shadowingMatch(question, "コノマチハ").percent, 100);
  assert.equal(shadowingMatch(question, "この町は").percent, 100);
  assert.equal(shadowingMatch(question, "このまち").percent, 80);
  assert.notEqual(shadowingMatch({ ...question, reading: "この町は" }, "このまちは").percent, 100);
});

test("auto-advance skips assessed questions, wraps on resume and reports completion", () => {
  const ids = ["a", "b", "c", "d"];
  assert.equal(nextUnassessedIndex(ids, new Set(["a", "b"]), 0), 2);
  assert.equal(nextUnassessedIndex(ids, new Set(["b", "c", "d"]), 2), 0);
  assert.equal(nextUnassessedIndex(ids, new Set(ids), 0), -1);
});
