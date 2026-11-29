import { useEffect, useRef, useState } from "react";
import { addKaiwaSuggestedAnswer, kaiwaStatus } from "../../services/kaiwaApi";
import { button, primary } from "./KaiwaUi";
import { emptySuggestedAnswer, prepareSuggestedAnswer, suggestedAnswerFields } from "./suggestedAnswerForm";

const field = "w-full rounded-lg border border-[var(--color-input-border)] bg-[var(--color-input-background)] px-3 py-2 text-base";

function newRequestId() {
  if (globalThis.crypto.randomUUID) return globalThis.crypto.randomUUID();
  const hex = Array.from(globalThis.crypto.getRandomValues(new Uint8Array(16)),
    (byte) => byte.toString(16).padStart(2, "0")).join("");
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join("-");
}

export default function AddSuggestedAnswerDialog({ questionId, onClose, onSaved }) {
  const dialog = useRef(null);
  const pending = useRef(null);
  const submission = useRef(null);
  const [draft, setDraft] = useState(emptySuggestedAnswer);
  const [adminKey, setAdminKey] = useState("");
  const [errors, setErrors] = useState({});
  const [failure, setFailure] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const element = dialog.current;
    element.showModal();
    return () => {
      pending.current?.abort();
      element.close();
    };
  }, []);

  async function submit(event) {
    event.preventDefault();
    if (pending.current) return;
    setFailure("");
    const { errors: invalid, body } = prepareSuggestedAnswer(draft);
    if (!adminKey.trim()) invalid.adminKey = "Hãy nhập khóa quản trị.";
    setErrors(invalid);
    if (Object.keys(invalid).length) return;

    const controller = new AbortController();
    pending.current = controller;
    setSaving(true);
    try {
      const fingerprint = JSON.stringify(body);
      if (submission.current?.fingerprint !== fingerprint) {
        submission.current = { fingerprint, id: newRequestId() };
      }
      const saved = await addKaiwaSuggestedAnswer(questionId, body, adminKey.trim(),
        submission.current.id, controller.signal);
      if (saved.questionId !== questionId || !Array.isArray(saved.suggestedAnswers) ||
          !saved.suggestedAnswers.some(({ id }) => id === saved.answer?.id)) {
        throw new Error("Invalid suggested answer response");
      }
      if (!controller.signal.aborted) onSaved(saved.suggestedAnswers);
    } catch (error) {
      if (!controller.signal.aborted) {
        const status = kaiwaStatus(error);
        setFailure({
          400: "Dữ liệu câu trả lời không hợp lệ. Hãy kiểm tra các trường.",
          403: "Khóa quản trị không hợp lệ hoặc máy chủ chưa bật quyền chỉnh sửa.",
          404: "Câu hỏi hiện tại không còn khả dụng.",
          409: "Không thể thêm câu trả lời. Mỗi câu hỏi có tối đa 12 gợi ý.",
        }[status] ?? "Chưa xác nhận được việc lưu. Hãy thử lại.");
      }
    } finally {
      pending.current = null;
      if (!controller.signal.aborted) setSaving(false);
    }
  }

  return <dialog ref={dialog} aria-labelledby="kaiwa-add-answer-title"
    className="theme-panel m-auto max-h-[90dvh] w-[calc(100%-1.5rem)] max-w-lg overflow-y-auto rounded-2xl p-4 backdrop:bg-black/55 sm:p-5"
    onCancel={(event) => { event.preventDefault(); if (!pending.current) onClose(); }}>
    <form onSubmit={submit} className="space-y-4" aria-busy={saving}>
      <h2 id="kaiwa-add-answer-title" className="text-xl font-semibold">Thêm câu trả lời</h2>
      <fieldset disabled={saving} className="min-w-0 space-y-3">
        {suggestedAnswerFields.map(({ name, label, limit }) => <label key={name} className="grid gap-1 text-sm">
          <span>{label}{name === "vi" && " (tùy chọn)"}</span>
          <textarea rows={2} lang={name === "vi" ? "vi" : "ja"} className={field}
            maxLength={limit} value={draft[name]} aria-invalid={Boolean(errors[name])}
            aria-describedby={errors[name] ? "kaiwa-answer-error-" + name : undefined}
            onChange={(event) => {
              const { value } = event.target;
              setDraft((previous) => ({ ...previous, [name]: value }));
            }} />
          {errors[name] && <span id={"kaiwa-answer-error-" + name} className="text-[var(--color-error)]">{errors[name]}</span>}
        </label>)}
        <label className="grid gap-1 text-sm">
          Khóa quản trị
          <input type="password" autoComplete="off" className={field} value={adminKey}
            aria-invalid={Boolean(errors.adminKey)} aria-describedby={errors.adminKey ? "kaiwa-answer-admin-error" : undefined}
            onChange={(event) => setAdminKey(event.target.value)} />
          {errors.adminKey && <span id="kaiwa-answer-admin-error" className="text-[var(--color-error)]">{errors.adminKey}</span>}
        </label>
      </fieldset>
      {failure && <p role="alert" className="text-sm text-[var(--color-error)]">{failure}</p>}
      <div className="flex flex-wrap justify-end gap-2">
        <button type="button" className={button} disabled={saving} onClick={onClose}>Hủy</button>
        <button type="submit" className={primary} disabled={saving}>{saving ? "Đang lưu…" : "Lưu câu trả lời"}</button>
      </div>
    </form>
  </dialog>;
}
