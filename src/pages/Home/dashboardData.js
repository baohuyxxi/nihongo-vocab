import {
  getReviewSession, getN3ReviewSession, getFlashcardProgress,
  getN3FlashcardProgress, reviewResumeState, resolveReviewConfig,
} from "../../utils/reviewStorage";
import { countAnswered, EXAM_SNAPSHOT_PREFIX, readExam, readExamSnapshot } from "../../utils/typingExam";
import { getTypingProgressKey } from "../../utils/typingSession";
import { createSessionKey, readSavedProgress } from "../../utils/quizProgress";

const modes = { flashcard: "Flashcard", quiz: "Quiz", typing: "Typing" };

function sourceName(value) {
  const config = resolveReviewConfig(value);
  if (config?.n3Source === "sou-matome-kanji") return "Sou Matome Kanji";
  if (config?.curriculumTab === "mixed") return "Minna no Nihongo & Mimi Kara Oboeru";
  if (config?.n3Source === "mimi-kara" || config?.curriculumTab === "n3" || config?.units.length) {
    return "Mimi Kara Oboeru";
  }
  return "Minna no Nihongo";
}

function readTypingProgress(id) {
  if (!id) return null;
  try {
    return JSON.parse(localStorage.getItem(getTypingProgressKey(id)));
  } catch {
    return null;
  }
}

function reviewEntry(snapshot, n3) {
  const session = snapshot?.session;
  if (!session || snapshot.progress?.completed) return null;
  const mode = session.mode ?? snapshot.config?.mode;
  const items = mode === "flashcard" ? session.cards : session.questions;
  if (!Object.hasOwn(modes, mode) || !Array.isArray(items) || !items.length) return null;

  const entry = { name: sourceName(snapshot.config), mode: modes[mode], total: items.length,
    state: reviewResumeState(snapshot, n3) };
  if (mode === "flashcard") {
    const progress = n3 ? getN3FlashcardProgress() : getFlashcardProgress();
    return { ...entry, time: progress?.startTime, remaining: Array.isArray(progress?.list) ? progress.list.length : null };
  }
  if (mode === "typing") {
    const progress = readTypingProgress(session.typingSessionId);
    return progress?.completed === true
      ? { ...entry, time: progress.updatedAt, completed: true, correct: null }
      : { ...entry, time: progress?.updatedAt, index: progress?.index };
  }
  const progress = readSavedProgress(createSessionKey(items));
  if (progress?.history.length >= items.length) {
    return { ...entry, time: progress.updatedAt, completed: true,
      correct: progress.history.slice(0, items.length).filter((answer) => answer?.isCorrect === true).length };
  }
  return { ...entry, time: progress?.updatedAt, index: progress?.index };
}

function examIds() {
  try {
    return Object.keys(localStorage).filter((key) => key.startsWith(EXAM_SNAPSHOT_PREFIX))
      .map((key) => key.slice(EXAM_SNAPSHOT_PREFIX.length));
  } catch {
    return [];
  }
}

function examEntry(id) {
  try {
    const snapshot = readExamSnapshot(id);
    const questions = snapshot?.session?.questions;
    if (!Array.isArray(questions) || !questions.length) return null;
    const exam = readExam(snapshot.session.exam);
    const state = reviewResumeState({ examSessionId: id }, snapshot.config?.n3Source === "sou-matome-kanji");
    const entry = { name: sourceName(snapshot.config), mode: "Kiểm tra", total: questions.length, state, id };
    if (exam.status === "submitted") {
      if (!Number.isFinite(exam.submittedAt) || !Number.isInteger(exam.result.correctCount)) return null;
      return { ...entry, correct: exam.result.correctCount, time: exam.submittedAt, completed: true };
    }
    const answered = countAnswered(questions, exam.answers);
    return { ...entry, time: exam.startedAt, answered, deadline: exam.deadlineAt };
  } catch {
    return null;
  }
}

export function readDashboard() {
  const latest = [getReviewSession(), getN3ReviewSession()];
  const ids = new Set([...examIds(), ...latest.map((value) => value?.examSessionId).filter(Boolean)]);
  const entries = [reviewEntry(latest[0], false), reviewEntry(latest[1], true), ...Array.from(ids, examEntry)]
    .filter(Boolean).sort((a, b) => (b.time ?? 0) - (a.time ?? 0));
  const activity = entries.filter((entry) => entry.completed && Number.isFinite(entry.time));
  const results = activity.filter((entry) => Number.isInteger(entry.correct));
  const graded = results.reduce((count, { total }) => count + total, 0);
  const correct = results.reduce((count, entry) => count + entry.correct, 0);
  return {
    resume: entries.find((entry) => !entry.completed),
    activity,
    accuracy: graded ? Math.round(100 * correct / graded) : null,
  };
}
