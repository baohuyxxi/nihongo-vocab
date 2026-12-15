import assert from "node:assert/strict";
import test from "node:test";
import {
  getYasashiReviewIdentity,
  resolveReviewConfig,
} from "./reviewStorage.js";
import { resolveExamConfig } from "./typingExam.js";

test("normalizes Yasashi source and lesson selections in saved configs", () => {
  const config = resolveReviewConfig({
    curriculumTab: "n3",
    n3Source: "yasashi",
    n3Tab: "yasashi_n3",
    yasashiPairs: [
      { chapter: "1", lesson: "2" },
      { chapter: 1, lesson: 1 },
      null,
      { chapter: 1, lesson: 2 },
      { chapter: 0, lesson: 1 },
    ],
  });

  assert.equal(config.n3Source, "yasashi");
  assert.deepEqual(config.yasashiPairs, [
    { chapter: 1, lesson: 1 },
    { chapter: 1, lesson: 2 },
  ]);
});

test("identifies Yasashi sessions by source, lessons and review configuration", () => {
  const base = {
    yasashiPairs: [{ chapter: 1, lesson: 1 }, { chapter: 1, lesson: 2 }],
    mode: "flashcard",
    directions: ["jp_vi"],
    partsOfSpeech: [],
    limit: null,
  };
  assert.equal(
    getYasashiReviewIdentity(base),
    getYasashiReviewIdentity({
      ...base,
      yasashiPairs: [...base.yasashiPairs].reverse(),
    }),
  );
  assert.notEqual(
    getYasashiReviewIdentity(base),
    getYasashiReviewIdentity({ ...base, yasashiPairs: [{ chapter: 1, lesson: 1 }] }),
  );
  assert.notEqual(
    getYasashiReviewIdentity(base),
    getYasashiReviewIdentity({ ...base, mode: "quiz" }),
  );
});

test("preserves Yasashi as the source for Typing Exam", () => {
  const config = resolveExamConfig({
    curriculumTab: "n3",
    n3Source: "yasashi",
    n3Tab: "yasashi_n3",
    mode: "typing",
    typingMode: "exam",
    directions: ["vi_jp"],
  });
  assert.equal(config.n3Source, "yasashi");
  assert.deepEqual(config.directions, ["vi_jp"]);
});
