export const textbooks = ["minna_1", "minna_2"];
export function availableLessonStats(books) {
  return books.map(({ textbook, lessons, totalQuestions }) => {
    if (!Array.isArray(lessons)) throw new Error("Invalid catalog");
    const rows = lessons
      .filter(
        (r) =>
          Number.isSafeInteger(r.lesson) && r.lesson > 0 && Number.isInteger(r.total) && r.total > 0,
      )
      .sort((a, b) => a.lesson - b.lesson);
    return { textbook, rows, v2: Number.isInteger(totalQuestions) };
  });
}
export function selectionFor(book, config) {
  const rows = book?.rows ?? [];
  const min = rows[0]?.lesson,
    max = rows.at(-1)?.lesson;
  const clamp = (n) => Math.min(max, Math.max(min, n));
  const start = clamp(config.startLesson ?? min),
    end = Math.max(start, clamp(config.endLesson ?? max));
  const selected = rows.filter((r) => r.lesson >= start && r.lesson <= end);
  const total = selected.reduce((sum, r) => sum + r.total, 0);
  const options = [5, 10, 15, 20, 30, 50].filter((n) => n <= total).map(String);
  if (total && total <= (book.v2 ? 1000 : 50)) options.push("all");
  const limit = options.includes(config.limit) ? config.limit : options.at(-1);
  const lessons =
    selected.length > 50 && rows.length === selected.length ? "all" : selected.map((r) => r.lesson);
  return {
    min,
    max,
    start,
    end,
    lessons,
    total,
    options,
    limit,
    valid: !!limit && (lessons === "all" || lessons.length <= 50),
  };
}
