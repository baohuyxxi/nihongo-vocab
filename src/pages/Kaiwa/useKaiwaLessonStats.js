import { getQuestionStats } from "../../services/kaiwaApi";
import { availableLessonStats, textbooks } from "./lessonRange";
import useKaiwaResource from "./useKaiwaResource";

async function loadStats(signal) {
  const books = await Promise.all(textbooks.map((textbook) => getQuestionStats(textbook, signal)));
  return availableLessonStats(books);
}

export default function useKaiwaLessonStats() {
  return useKaiwaResource("kaiwa-lesson-stats", loadStats);
}
