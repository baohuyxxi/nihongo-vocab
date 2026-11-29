import { ArrowLeft } from "lucide-react";
import { Link, Navigate, useOutletContext } from "react-router-dom";
import { button, panel, primary } from "./KaiwaUi";
import { practiceCounts } from "./kaiwaState";

export default function QuestionResultPage() {
  const { practice } = useOutletContext();
  const { session } = practice;
  if (practice.checking) return <p role="status">Đang tải kết quả…</p>;
  if (!session) return <Navigate to="/kaiwa/questions" replace />;
  if (session.status !== "completed") return <Navigate to="/kaiwa/questions/practice" replace />;

  const { known, retry } = practiceCounts(session.answers);
  const counts = {
    "Tổng số câu": session.questions.length,
    "Đã tự đánh giá": session.answers.length,
    "Đã trả lời được": known,
    "Cần luyện lại": retry,
  };
  return <section className={panel}>
    <Link to="/kaiwa/questions" className={button}><ArrowLeft size={16} /> Cấu hình</Link>
    <h1 className="text-3xl font-bold">Kết quả luyện tập</h1>
    <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {Object.entries(counts).map(([label, count]) => <div key={label} className="rounded-xl bg-slate-500/10 p-4">
        <dt className="theme-muted text-sm">{label}</dt>
        <dd className="text-3xl font-bold tabular-nums">{count}</dd>
      </div>)}
    </dl>
    {retry > 0 ? <Link className={primary} to="/kaiwa/questions/practice?review=retry">Luyện lại câu chưa nhớ</Link>
      : <Link className={primary} to="/kaiwa/questions">Cấu hình phiên mới</Link>}
  </section>;
}
