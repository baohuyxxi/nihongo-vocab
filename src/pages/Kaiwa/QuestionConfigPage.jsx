import { ArrowLeft, Headphones } from "lucide-react";
import { Link, useNavigate, useOutletContext } from "react-router-dom";
import { button, panel, primary, ResourceState } from "./KaiwaUi";
import LessonRangeSlider from "./LessonRangeSlider";
import { selectionFor, textbooks } from "./lessonRange";
import useKaiwaLessonStats from "./useKaiwaLessonStats";
import PracticeOptions from "./PracticeOptions";
import CustomQuestions from "./CustomQuestions";

export default function QuestionConfigPage() {
  const { practice, config, setConfig } = useOutletContext();
  const navigate = useNavigate();
  const catalog = useKaiwaLessonStats();
  const books = catalog.value ?? [];
  const book =
    books.find((b) => b.textbook === config.textbook) ?? books.find((b) => b.rows.length) ?? books[0];
  const textbook = book?.textbook ?? textbooks[0];
  const range = selectionFor(book, config);
  const { total, options, limit, lessons, valid } = range;
  function update(patch) {
    setConfig((prev) => {
      const next = { ...prev, ...patch };
      const selected = books.find((b) => b.textbook === next.textbook) ?? book;
      const adjusted = selectionFor(selected, next);
      return { ...next, limit: adjusted.limit ?? prev.limit };
    });
  }
  const session = practice.session;
  async function start() {
    if (!valid) return;
    update({ textbook, limit });
    const ok = await practice.start({
      textbook,
      lessons,
      limit: limit === "all" ? limit : Number(limit),
      shuffle: config.shuffle,
    });
    if (ok) navigate("practice");
  }
  return (
    <>
      <header className="flex flex-wrap items-center gap-3">
        <Link to="/kaiwa" className={button}>
          <ArrowLeft size={16} />
          Kaiwa
        </Link>
        <h1 className="text-2xl font-bold">Nghe và trả lời</h1>
      </header>
      {practice.checking ? (
        <p role="status">Đang tải phiên…</p>
      ) : practice.canRetryLookup ? (
        <button className={button} onClick={practice.retryLookup}>
          Thử tải lại phiên
        </button>
      ) : (
        session && (
          <div className={panel + " flex flex-wrap items-center justify-between gap-2 space-y-0"}>
            <span>
              Phiên gần nhất · {session.answers.length}/{session.questions.length} câu
            </span>
            {session.status === "completed" ? (
              <Link className={button} to="result">
                Xem kết quả
              </Link>
            ) : (
              <button disabled={practice.saving} className={button} onClick={() => navigate("practice")}>
                Tiếp tục
              </button>
            )}
          </div>
        )
      )}
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <section className={panel}>
          <h2 className="text-lg font-semibold">Phạm vi luyện tập</h2>
          {catalog.error && catalog.value && (
            <p role="alert">
              {catalog.error} Đang dùng thống kê đã lưu.{" "}
              <button onClick={catalog.retry} className="underline">
                Thử lại
              </button>
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            {textbooks.map((id, i) => (
              <button
                key={id}
                className={button + " theme-selector-option"}
                aria-pressed={id === textbook}
                onClick={() => update({ textbook: id, startLesson: null, endLesson: null })}
              >
                Minna {i + 1}
              </button>
            ))}
          </div>
          {!book?.rows.length ? (
            <ResourceState resource={catalog} empty="Chưa có câu hỏi đang hoạt động trong quyển này." />
          ) : (
            <>
              <LessonRangeSlider
                {...range}
                onChange={(startLesson, endLesson) => update({ textbook, startLesson, endLesson })}
              />
              <p className="theme-muted text-sm">
                {book.rows.length} bài có dữ liệu · Chưa có tổng số bài từ giáo trình
              </p>
              <div className="rounded-xl bg-[var(--color-information-surface)] p-3" role="status">
                <strong>{total} câu khả dụng</strong>
                <p className="text-sm">
                  {range.end - range.start + 1} bài đã chọn ·{" "}
                  {lessons === "all" ? book.rows.length : lessons.length} bài có câu hỏi
                </p>
              </div>
              {!total ? (
                <p>Phạm vi này chưa có câu hỏi. Hãy chọn bài khác.</p>
              ) : !valid ? (
                <p>Chọn tối đa 50 bài hoặc toàn bộ quyển.</p>
              ) : (
                <label className="grid gap-2 text-sm">
                  Số lượng câu hỏi
                  <select
                    className={button + " theme-panel w-full"}
                    value={limit}
                    onChange={(e) => update({ limit: e.target.value })}
                  >
                    {options.map((n) => (
                      <option key={n} value={n}>
                        {n === "all" ? "Tất cả (" + total + ")" : n + " câu"}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </>
          )}
        </section>
        <section className={panel}>
          <h2 className="text-lg font-semibold">Cách luyện tập</h2>
          <PracticeOptions config={config} update={update} />
        </section>
      </div>
      <button
        className={primary + " w-full sm:w-auto"}
        disabled={!valid || practice.saving || practice.canRetryLookup}
        onClick={start}
      >
        <Headphones size={18} />
        {practice.busy === "start" ? "Đang tạo phiên…" : session ? "Bắt đầu phiên mới" : "Bắt đầu"}
      </button>
      <CustomQuestions
        key={textbook}
        textbook={textbook}
        lesson={range.start}
        v2={book?.v2}
        refresh={catalog.retry}
      />
    </>
  );
}
