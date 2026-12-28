import { useState, useCallback, useRef, useEffect } from "react";
import {
  completePractice,
  createPractice,
  getPractice,
  saveAssessment,
  retryPractice,
  cancelPractice,
  isInvalidPractice,
  kaiwaError,
  kaiwaStatus,
} from "../../services/kaiwaApi";
import { isExpired, savedPractice, writeStored, nextUnassessedIndex } from "./kaiwaState";

const key = "kaiwa.practice.v2";
const expired = "Phiên đã hết hạn hoặc không còn truy cập được. Hãy bắt đầu phiên mới.";
function validate(data) {
  if (
    !data?.sessionId ||
    !data.questions?.length ||
    !data.questions.every((q) => q?._id && q.question?.jp) ||
    !Array.isArray(data.answers)
  )
    throw new Error("Invalid session");
  return data;
}
export default function useKaiwaPractice() {
  const [initial] = useState(() => savedPractice(sessionStorage, key));
  const record = useRef(initial),
    pending = useRef(null);
  const [session, setSession] = useState(null);
  const [index, setIndex] = useState(0);
  const [busy, setBusy] = useState(initial ? "lookup" : "");
  const [error, setError] = useState("");
  const [warning, setWarning] = useState("");
  const [unsupported, disable] = useState({});
  const [unavailable, setUnavailable] = useState(false);
  const [attempt, reload] = useState(0);

  const persist = useCallback((next) => {
    const legacy = record.current?.storageKey;
    record.current = next;
    const stored = writeStored(sessionStorage, key, next);
    if (stored && legacy) writeStored(sessionStorage, legacy, null);
    setWarning(stored ? "" : "Không lưu được tham chiếu phiên. Hãy hoàn thành trước khi tải lại.");
  }, []);
  const clear = useCallback(
    (message) => {
      persist(null);
      setSession(null);
      setUnavailable(false);
      setError(message);
    },
    [persist],
  );
  const accept = useCallback(
    (data, token, position) => {
      if (data.status === "cancelled") return clear("Phiên đã hủy.");
      validate(data);
      const { sessionId, startedAt } = data;
      const i = Math.min(data.questions.length - 1, Math.max(0, position ?? data.currentIndex ?? 0));
      persist({ sessionId, startedAt, token, index: i });
      setSession(data);
      setIndex(i);
      setUnavailable(false);
      return true;
    },
    [clear, persist],
  );
  useEffect(() => {
    const saved = record.current;
    if (!saved) return;
    const controller = new AbortController();
    const { signal } = controller;
    async function lookup() {
      await Promise.resolve();
      if (signal.aborted) return;
      try {
        if (isExpired(saved)) return clear(expired);
        const data = await getPractice(saved, signal);
        if (!signal.aborted) accept(data, saved.token, saved.index);
      } catch (err) {
        if (signal.aborted) return;
        if (isInvalidPractice(err)) clear(expired);
        else {
          setUnavailable(true);
          setError(kaiwaError(err));
        }
      } finally {
        if (!signal.aborted) setBusy("");
      }
    }
    void lookup();
    return () => controller.abort();
  }, [attempt, clear, accept]);
  useEffect(() => () => pending.current?.abort(), []);
  function navigate(i) {
    if (pending.current || !session?.questions[i]) return;
    setIndex(i);
    persist({ ...record.current, index: i });
  }
  async function run(kind, operation) {
    if (pending.current || busy) return;
    const controller = new AbortController();
    pending.current = controller;
    const { signal } = controller,
      saved = record.current;
    setBusy(kind);
    setError("");
    try {
      const data = await operation(saved, signal);
      if (signal.aborted) return;
      if (kind === "start" || kind === "retry") {
        const { accessToken, ...snapshot } = data;
        if (!accessToken) throw new Error("Missing token");
        return accept(snapshot, accessToken, 0);
      }
      if (kind === "assess") {
        const answered = new Set(data.answers.map((a) => a.questionId));
        const next = nextUnassessedIndex(
          data.questions.map((q) => q._id),
          answered,
          index,
        );
        return accept(data, saved.token, next < 0 ? index : next);
      }
      return accept(data, saved.token);
    } catch (err) {
      if (signal.aborted) return;
      if (kind !== "start" && kaiwaStatus(err) === 409) {
        try {
          const latest = await getPractice(saved, signal);
          if (signal.aborted) return;
          accept(latest, saved.token);
          setError("Phiên đã thay đổi. Đã tải lại tiến độ từ máy chủ.");
          return;
        } catch (syncError) {
          if (!signal.aborted) setError(kaiwaError(syncError));
          return;
        }
      }
      if (signal.aborted) return;
      if ((kind === "cancel" || kind === "retry") && kaiwaStatus(err) === 404) {
        disable((previous) => ({ ...previous, [kind]: true }));
        setError("Không tìm thấy phiên hoặc máy chủ chưa hỗ trợ thao tác này. Hãy tải lại để kiểm tra.");
      } else if (kind !== "start" && isInvalidPractice(err)) clear(expired);
      else if (kind === "start" && kaiwaStatus(err) === 404)
        setError("Không tìm thấy câu hỏi đang hoạt động trong phạm vi này.");
      else setError(kaiwaError(err));
    } finally {
      pending.current = null;
      if (!signal.aborted) setBusy("");
    }
  }
  return {
    session,
    index,
    unsupported,
    busy,
    saving: !!busy,
    checking: busy === "lookup",
    error,
    warning,
    canRetryLookup: unavailable,
    retryLookup() {
      setBusy("lookup");
      setError("");
      reload((n) => n + 1);
    },
    navigate,
    start: (config) => run("start", (_, signal) => createPractice({ ...config, source: "all" }, signal)),
    assess: (questionId, selfAssessment, userAnswer = "") =>
      run("assess", (saved, signal) =>
        saveAssessment(saved, { questionId, selfAssessment, userAnswer }, signal),
      ),
    complete: () => run("complete", completePractice),
    cancel: () => run("cancel", cancelPractice),
    retry: () => run("retry", retryPractice),
  };
}
