import { useState, useRef } from "react";
import { createQuestion, listQuestions, kaiwaError, kaiwaStatus } from "../../services/kaiwaApi";
import { button, primary, panel } from "./KaiwaUi";
import { suggestedAnswerFields } from "./suggestedAnswerForm";

const field = "theme-panel w-full min-w-0 rounded-lg border px-3 py-2 text-base";
function TextFields({ prefix, label }) {
  return (
    <fieldset className="grid min-w-0 gap-2">
      <legend className="mb-2 font-medium">{label}</legend>
      {suggestedAnswerFields.map(({ name, label, limit }) => (
        <input
          key={name}
          className={field}
          aria-label={label}
          placeholder={label}
          lang={name === "vi" ? "vi" : "ja"}
          required={name === "jp"}
          name={prefix + name}
          maxLength={limit}
        />
      ))}
    </fieldset>
  );
}
export default function CustomQuestions({ textbook, lesson, v2, refresh }) {
  const [answers, setAnswers] = useState([]),
    [follow, setFollow] = useState([]);
  const [busy, setBusy] = useState(false),
    [notice, setNotice] = useState("");
  const [rows, setRows] = useState(null);
  const serial = useRef(0),
    lock = useRef(false);
  function fields(ids, set, label) {
    return (
      <>
        {ids.map((id, i) => (
          <div key={id} className="space-y-2 rounded-xl border p-3">
            <TextFields label={label + " " + (i + 1)} prefix={id} />
            <button type="button" className={button} onClick={() => set(ids.filter((n) => n !== id))}>
              Xóa {label.toLowerCase()}
            </button>
          </div>
        ))}
        <button
          className={button}
          type="button"
          disabled={ids.length >= 12}
          onClick={() => set([...ids, ++serial.current])}
        >
          + Thêm {label.toLowerCase()}
        </button>
      </>
    );
  }
  async function search(form) {
    const { lesson, q = "" } = Object.fromEntries(new FormData(form));
    setRows(
      await listQuestions({
        textbook,
        ...(lesson && { lesson }),
        ...(q.trim() && { q: q.trim() }),
        limit: 50,
      }),
    );
  }
  async function submit(e) {
    e.preventDefault();
    if (lock.current) return;
    const form = e.currentTarget,
      adding = e.nativeEvent.submitter?.value === "add";
    const data = new FormData(form);
    const text = (prefix) =>
      Object.fromEntries(
        suggestedAnswerFields
          .map(({ name }) => [name, data.get(prefix + name)?.trim()])
          .filter(([, v]) => v),
      );
    lock.current = true;
    setBusy(true);
    setNotice("");
    try {
      if (adding) {
        await createQuestion(
          {
            textbook,
            source: "custom",
            lesson: Number(data.get("lesson")),
            ...(v2 && { topic: data.get("topic").trim() }),
            question: text("question"),
            suggestedAnswers: answers.map((id) => ({ ...text(id), id: String(id) })),
            ...(follow.length && { followUps: follow.map(text) }),
          },
          data.get("key").trim(),
        );
        refresh();
        setNotice("Đã thêm câu hỏi. Phiên đang luyện giữ nguyên nội dung.");
        setAnswers([]);
        setFollow([]);
        form.elements.key.value = "";
        for (const input of form.querySelectorAll('[name^="question"],[name="topic"],[name="q"]'))
          input.value = "";
      }
      try {
        await search(form);
      } catch (err) {
        setRows(null);
        setNotice((prev) => prev + " " + kaiwaError(err));
      }
    } catch (err) {
      setNotice([401, 403].includes(kaiwaStatus(err)) ? "Khóa quản trị không hợp lệ." : kaiwaError(err));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <details className={panel}>
      <summary className="cursor-pointer font-semibold">Tra cứu và thêm câu hỏi</summary>
      <form onSubmit={submit} className="grid gap-3">
        <label>
          Bài học
          <input
            type="number"
            key={lesson}
            name="lesson"
            min="1"
            defaultValue={lesson || ""}
            className={field}
            required
          />
        </label>
        <label>
          Tìm trong bài
          <input
            className={field}
            name="q"
            maxLength={100}
            disabled={!v2}
            placeholder={v2 ? "Nhập từ khóa" : "Tìm theo số bài"}
          />
        </label>
        <button formNoValidate className={button} disabled={busy}>
          Xem danh sách
        </button>
        {rows && (
          <ul className="max-h-64 overflow-auto">
            {!rows.length ? (
              <li>Không có câu phù hợp.</li>
            ) : (
              rows.map((r) => (
                <li className="border-b py-2" lang="ja" key={r._id}>
                  {r.question?.jp}
                </li>
              ))
            )}
          </ul>
        )}
        {rows?.length === 50 && <p>Hiển thị tối đa 50 câu.</p>}
        <details>
          <summary className="cursor-pointer py-2">Tạo câu hỏi · Quản trị viên</summary>
          <div className="grid gap-3">
            <label>
              Chủ đề
              <input name="topic" disabled={!v2} maxLength={120} className={field} />
            </label>
            <TextFields prefix="question" label="Câu hỏi" />
            {fields(answers, setAnswers, "Câu trả lời mẫu")}
            {v2 && fields(follow, setFollow, "Câu hỏi tiếp nối")}
            <label>
              Khóa quản trị
              <input className={field} type="password" name="key" autoComplete="off" required />
            </label>
            <button value="add" disabled={busy} className={primary}>
              Tạo câu hỏi
            </button>
          </div>
        </details>
        {notice && <p role="status">{notice}</p>}
      </form>
    </details>
  );
}
