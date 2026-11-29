export const STORAGE_KEY = "quizReviewProgress_v2";

const getQuestionIdentity = (q, index) =>
  [
    String(q?.id ?? index),
    String(q?.direction ?? ""),
    JSON.stringify(q?.question ?? ""),
    String(q?.correct ?? ""),
    JSON.stringify(q?.choices ?? []),
  ].join("|");

export const createSessionKey = (questions) =>
  JSON.stringify(
    questions.map((q, index) =>
      getQuestionIdentity(q, index)
    )
  );

export const readSavedProgress = (sessionKey) => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);

    if (!raw) return null;

    const saved = JSON.parse(raw);

    if (
      saved?.sessionKey !== sessionKey ||
      !Array.isArray(saved.history)
    ) {
      return null;
    }

    return saved;
  } catch {
    return null;
  }
};
