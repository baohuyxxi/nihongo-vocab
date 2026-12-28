import { Link, Navigate, useNavigate, useOutletContext } from "react-router-dom";
import { panel, primary, button } from "./KaiwaUi";
import { practiceCounts } from "./kaiwaState";
export default function QuestionResultPage() {
  const { practice } = useOutletContext();
  const { session, saving } = practice;
  const navigate = useNavigate();
  if (practice.checking) return <p role="status">Đang tải kết quả…</p>;
  if (!session) return <Navigate to="/kaiwa/questions" replace />;
  if (session.status !== "completed") return <Navigate to="/kaiwa/questions/practice" replace />;
  const { known, retry } = practiceCounts(session.answers);
  const ids = new Set(
    session.answers.filter((a) => a.selfAssessment === "retry").map((a) => a.questionId),
  );
  const counts = {
    "Tổng số câu": session.questions.length,
    "Đã luyện": session.answers.length,
    "Đã trả lời được": known,
    "Cần luyện lại": retry,
  };
  return (
    <section className={panel}>
      <h1 className="text-2xl font-bold">Đã hoàn thành phiên</h1>
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {Object.entries(counts).map(([name, n]) => (
          <div key={name} className="rounded-xl bg-[var(--color-information-surface)] p-3">
            <dt className="text-sm">{name}</dt>
            <dd className="text-3xl font-bold">{n}</dd>
          </div>
        ))}
      </dl>
      {retry > 0 && (
        <>
          <h2 className="font-semibold">Câu cần luyện lại</h2>
          <ol>
            {session.questions
              .filter((q) => ids.has(q._id))
              .map((q) => (
                <li className="border-t py-3" key={q._id}>
                  <span className="theme-muted text-sm">Bài {q.lesson}</span>
                  <p className="text-lg" lang="ja">
                    {q.question.jp}
                  </p>
                </li>
              ))}
          </ol>
          <button
            className={primary}
            disabled={saving || practice.unsupported.retry || !session.config}
            onClick={async () => {
              if (await practice.retry()) navigate("/kaiwa/questions/practice", { replace: true });
            }}
          >
            Luyện lại câu chưa nhớ
          </button>
        </>
      )}
      <div className="flex flex-wrap gap-2">
        <Link className={button} to="/kaiwa/questions">
          Luyện tập mới
        </Link>
        <Link className={button} to="/kaiwa">
          Quay về Kaiwa
        </Link>
      </div>
    </section>
  );
}
