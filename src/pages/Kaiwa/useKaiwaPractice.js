import { useEffect, useRef, useState } from "react";
import {
  completePractice, createPractice, getPractice, isInvalidPractice, kaiwaError, kaiwaStatus, saveAssessment,
} from "../../services/kaiwaApi";
import { isExpired, savedPractice, writeStored } from "./kaiwaState";

const EXPIRED = "Phiên luyện tập đã hết hạn hoặc không còn hợp lệ. Bạn có thể bắt đầu phiên mới.";
const STORED_WARNING = "Không lưu được phiên trong tab này. Hãy hoàn thành trước khi tải lại.";

function initialIndex(session, savedIndex) {
  const index = savedIndex ?? session.currentIndex;
  return Math.min(Math.max(0, index), session.questions.length - 1);
}

const key = "kaiwa.practice.v2";

export default function useKaiwaPractice() {
  const [initial] = useState(() => savedPractice(sessionStorage, key));
  const record = useRef(initial);
  const mutation = useRef(null);
  const [session, setSession] = useState(null);
  const [drafts, setDrafts] = useState(initial?.drafts ?? {});
  const [index, setIndex] = useState(0);
  const [order, setOrder] = useState(initial?.order ?? []);
  const [checking, setChecking] = useState(Boolean(initial));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [warning, setWarning] = useState("");
  const [retryCheck, setRetryCheck] = useState(0);
  const [lookupFailed, setLookupFailed] = useState(false);

  useEffect(() => {
    const saved = record.current;
    if (!saved) return;
    const controller = new AbortController();

    async function lookup() {
      try {
        if (isExpired(saved)) {
          await Promise.resolve();
          if (controller.signal.aborted) return;
          record.current = null;
          writeStored(sessionStorage, saved.storageKey ?? key, null);
          setError(EXPIRED);
          return;
        }
        const restored = await getPractice(saved, controller.signal);
        if (controller.signal.aborted) return;
        if (saved.storageKey) {
          const { storageKey, ...next } = saved;
          if (writeStored(sessionStorage, key, next)) {
            writeStored(sessionStorage, storageKey, null);
            record.current = next;
          }
        }
        setLookupFailed(false);
        setSession(restored);
        setIndex(initialIndex(restored, saved.index));
      } catch (failure) {
        if (controller.signal.aborted) return;
        if (isInvalidPractice(failure)) {
          setLookupFailed(false);
          record.current = null;
          writeStored(sessionStorage, saved.storageKey ?? key, null);
          setError(EXPIRED);
        } else {
          setLookupFailed(true);
          setError(kaiwaError(failure));
        }
      } finally {
        if (!controller.signal.aborted) setChecking(false);
      }
    }

    void lookup();
    return () => controller.abort();
  }, [retryCheck]);

  useEffect(() => () => mutation.current?.abort(), []);

  function persist(next) {
    const legacyKey = record.current?.storageKey;
    const { storageKey, ...data } = next ?? {};
    const stored = writeStored(sessionStorage, key, next ? data : null);
    if (stored && legacyKey) writeStored(sessionStorage, legacyKey, null);
    record.current = stored && storageKey ? data : next;
    setWarning(stored ? "" : STORED_WARNING);
  }

  function navigate(nextIndex) {
    setIndex(nextIndex);
    if (record.current) persist({ ...record.current, index: nextIndex });
  }

  function draft(questionId, value) {
    const next = { ...record.current.drafts, [questionId]: value };
    setDrafts(next);
    persist({ ...record.current, drafts: next });
  }

  async function run(operation) {
    if (mutation.current) return;
    const controller = new AbortController();
    mutation.current = controller;
    setSaving(true);
    setError("");
    try {
      return await operation(controller.signal);
    } catch (failure) {
      if (controller.signal.aborted) return;
      if (record.current && isInvalidPractice(failure)) {
        persist(null);
        setSession(null);
        setError(EXPIRED);
      } else {
        setError(kaiwaError(failure));
      }
    } finally {
      mutation.current = null;
      if (!controller.signal.aborted) setSaving(false);
    }
  }

  function start({ textbook, lessons, limit, shuffle }) {
    return run(async (signal) => {
      // A failed creation must not invalidate a previously saved session.
      let created;
      try {
        created = await createPractice({ textbook, lessons, source: "all", limit, shuffle }, signal);
      } catch (failure) {
        if (!signal.aborted) setError(kaiwaError(failure));
        return;
      }
      if (signal.aborted) return;
      const { accessToken: token, ...data } = created;
      if (!data.sessionId || !token) throw new Error("Invalid practice response");
      const nextOrder = data.questions.map(({ _id }) => _id);
      persist({ sessionId: data.sessionId, token, startedAt: data.startedAt, drafts: {}, index: 0, order: nextOrder });
      setOrder(nextOrder);
      setSession(data);
      setDrafts({});
      setIndex(0);
      return true;
    });
  }

  function assess(questionId, selfAssessment) {
    return run(async (signal) => {
      const saved = record.current;
      const userAnswer = saved.drafts[questionId] ?? "";
      let updated;
      try {
        updated = await saveAssessment(saved, { questionId, selfAssessment, userAnswer }, signal);
      } catch (failure) {
        if (signal.aborted || kaiwaStatus(failure) !== 409) throw failure;
        updated = await getPractice(saved, signal);
        if (signal.aborted) return;
        setError("Đã đồng bộ phiên với máy chủ.");
        if (!updated.answers.some((answer) => answer.questionId === questionId &&
            answer.selfAssessment === selfAssessment && (answer.userAnswer ?? "") === userAnswer)) {
          setSession(updated);
          return;
        }
      }
      if (signal.aborted) return;
      setSession(updated);
      const answered = new Set(updated.answers.map((answer) => answer.questionId));
      const ids = order.length ? order : updated.questionIds;
      const later = ids.findIndex((id, i) => i > index && !answered.has(id));
      const first = ids.findIndex((id) => !answered.has(id));
      if (first >= 0) navigate(later >= 0 ? later : first);
    });
  }

  function complete() {
    return run(async (signal) => {
      const saved = record.current;
      try {
        const updated = await completePractice(saved, signal);
        if (!signal.aborted) setSession(updated);
      } catch (failure) {
        if (signal.aborted || kaiwaStatus(failure) !== 409) throw failure;
        const updated = await getPractice(saved, signal);
        if (signal.aborted) return;
        setSession(updated);
        const first = (order.length ? order : updated.questionIds).findIndex((id) =>
          !updated.answers.some(({ questionId }) => questionId === id));
        if (first >= 0) navigate(first);
        if (updated.status !== "completed") setError("Đã đồng bộ phiên. Hãy tự đánh giá các câu còn lại.");
      }
    });
  }

  return {
    session, checking, saving, error, warning, index, drafts,
    questions: order.length && session
      ? order.map((id) => session.questions.find(({ _id }) => _id === id)).filter(Boolean)
      : session?.questions ?? [],
    canRetryLookup: !session && !checking && lookupFailed,
    retryLookup() {
      setError("");
      setChecking(true);
      setRetryCheck((value) => value + 1);
    },
    start, assess, complete, navigate, draft,
  };
}
