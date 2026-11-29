export const textbooks = ["minna_1", "minna_2"];

export function textbookForLesson(lesson) {
  return lesson <= 25 ? textbooks[0] : textbooks[1];
}

export function availableLessonStats(books) {
  return books.flatMap(({ textbook, lessons }) => lessons.filter(({ lesson, total }) =>
    Number.isInteger(lesson) && lesson >= 1 && lesson <= 50 &&
    textbook === textbookForLesson(lesson) && Number.isInteger(total) && total > 0,
  )).sort((a, b) => a.lesson - b.lesson);
}

export function selectedLessonStats(stats, start, end) {
  const lessons = stats.filter(({ lesson }) => lesson >= start && lesson <= end);
  const textbooks = new Set(lessons.map(({ lesson }) => textbookForLesson(lesson)));
  return {
    lessons: lessons.map(({ lesson }) => lesson),
    total: lessons.reduce((sum, { total }) => sum + total, 0),
    textbook: textbooks.size === 1 ? textbooks.values().next().value : null,
    crossesTextbooks: textbooks.size > 1,
  };
}
