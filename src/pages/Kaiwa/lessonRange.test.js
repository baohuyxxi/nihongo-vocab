import test from "node:test";
import assert from "node:assert/strict";
import { availableLessonStats, selectionFor } from "./lessonRange.js";
import { isExpired, nextUnassessedIndex } from "./kaiwaState.js";
const [book] = availableLessonStats([
  {
    textbook: "minna_1",
    totalQuestions: 66,
    lessons: [
      { lesson: 80, total: 6 },
      { lesson: 2, total: 60 },
      { lesson: 4, total: 0 },
    ],
  },
]);
test("scope comes from active rows, including gaps and future lessons", () => {
  assert.deepEqual(selectionFor(book, { limit: "all" }).lessons, [2, 80]);
  assert.equal(selectionFor(book, { startLesson: 4, endLesson: 4 }).valid, false);
  assert.equal(selectionFor(undefined, {}).valid, false);
  const range = selectionFor(book, { startLesson: 80, limit: "50" });
  assert.equal(range.total, 6);
  assert.deepEqual(range.options, ["5", "all"]);
  assert.equal(range.limit, "all");
});
test("limits follow service capacity and legacy stats", () => {
  assert.equal(selectionFor({ ...book, v2: false }, { limit: "all" }).limit, "50");
  const rows = Array.from({ length: 55 }, (_, i) => ({ lesson: i + 1, total: 30 }));
  const all = selectionFor({ ...book, rows }, { limit: "all" });
  assert.equal(all.lessons, "all");
  assert.equal(all.limit, "50");
  assert.equal(selectionFor({ ...book, rows }, { endLesson: 51 }).valid, false);
});
test("resume expiry and navigation wrap", () => {
  assert.equal(isExpired({ startedAt: new Date(0) }, 30 * 86400000), true);
  assert.equal(nextUnassessedIndex(["a", "b"], new Set(["b"]), 1), 0);
});
