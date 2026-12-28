import { useEffect, useRef } from "react";
import { ArrowLeft, ChevronLeft, ChevronRight } from "lucide-react";
import { Link, Navigate, useOutletContext } from "react-router-dom";
import { button, primary } from "./KaiwaUi";
import QuestionCard from "./QuestionCard";
import "./QuestionPractice.css";

export default function QuestionPractice() {
  const { practice, config } = useOutletContext();
  const { session, index, saving, navigate } = practice;
  const top = useRef(null);
  const count = session?.questions.length ?? 0;
  useEffect(() => {
    top.current?.scrollIntoView({ block: "nearest" });
  }, [index, count]);
  useEffect(() => {
    function keydown(e) {
      if (
        saving ||
        e.repeat ||
        e.defaultPrevented ||
        e.altKey ||
        e.ctrlKey ||
        e.metaKey ||
        e.shiftKey ||
        document.querySelector("dialog[open]") ||
        e.target.isContentEditable ||
        e.target.closest("input,select,textarea,button,a")
      )
        return;
      if (["ArrowLeft", "ArrowRight"].includes(e.key)) {
        e.preventDefault();
        navigate(index + (e.key === "ArrowLeft" ? -1 : 1));
      }
    }
    document.addEventListener("keydown", keydown);
    return () => document.removeEventListener("keydown", keydown);
  }, [saving, index, navigate]);
  if (practice.checking) return <p role="status">Đang tải phiên…</p>;
  if (!session) return <Navigate to="/kaiwa/questions" replace />;
  if (session.status === "completed") return <Navigate to="/kaiwa/questions/result" replace />;
  const item = session.questions[index],
    answered = session.answers.length;
  const assessed = session.answers.find((a) => a.questionId === item._id)?.selfAssessment;
  const remaining = session.questions.findIndex(
    (q) => !session.answers.some((a) => a.questionId === q._id),
  );
  const navigation = (
    <nav className="flex flex-wrap justify-between gap-2">
      <button className={button} disabled={saving || !index} onClick={() => navigate(index - 1)}>
        <ChevronLeft size={16} />
        Câu trước
      </button>
      {index < count - 1 ? (
        <button className={button} disabled={saving} onClick={() => navigate(index + 1)}>
          Câu tiếp theo
          <ChevronRight size={16} />
        </button>
      ) : (
        remaining >= 0 &&
        remaining !== index && (
          <button className={button} disabled={saving} onClick={() => navigate(remaining)}>
            Câu chưa đánh giá
          </button>
        )
      )}
    </nav>
  );
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <header ref={top} className="space-y-2 scroll-mt-20">
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <Link className={button} to="/kaiwa/questions">
            <ArrowLeft size={16} />
            Quay lại
          </Link>
          <b aria-live="polite">
            Bài {item.lesson} · Câu {index + 1}/{count}
          </b>
          <span className="theme-muted">
            {answered}/{count} đã đánh giá
          </span>
        </div>
        <progress
          aria-label="Tiến độ"
          className="block h-2 w-full accent-[var(--color-accent)]"
          max={count}
          value={answered}
        />
      </header>
      {answered === count && (
        <button className={primary + " w-full"} disabled={saving} onClick={practice.complete}>
          Hoàn thành phiên
        </button>
      )}
      <QuestionCard
        key={session.sessionId + item._id}
        item={item}
        practice={practice}
        config={config}
        assessment={assessed}
        move={navigation}
      />
      <button
        className={button + " theme-muted"}
        disabled={saving || practice.unsupported.cancel || !session.config}
        onClick={() => {
          if (window.confirm("Hủy phiên này? Bạn sẽ không thể tiếp tục phiên đã hủy."))
            practice.cancel();
        }}
      >
        Hủy phiên
      </button>
    </div>
  );
}
