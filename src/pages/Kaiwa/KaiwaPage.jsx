import { ArrowLeft, ArrowRight, Headphones, MessagesSquare } from "lucide-react";
import { Link } from "react-router-dom";
import { button, panel, primary } from "./KaiwaUi";

export default function KaiwaPage({ dialogue = false }) {
  return (
    <main className="mx-auto max-w-5xl space-y-6 px-4 py-5 sm:px-6">
      <header>
        {dialogue && <Link to="/kaiwa" className={button}><ArrowLeft size={16} /> Kaiwa</Link>}
        <h1 className="mt-2 text-3xl font-bold">{dialogue ? "Hội thoại mẫu" : "会話 · Kaiwa"}</h1>
        <p className="theme-muted mt-1">Luyện nghe và giao tiếp tiếng Nhật</p>
      </header>
      <div className="grid gap-4 sm:grid-cols-2">
        <section className={panel}>
          <MessagesSquare className="text-blue-500" aria-hidden="true" />
          <h2 className="text-xl font-bold">Hội thoại mẫu</h2>
          <p className="theme-muted">Nghe các tình huống giao tiếp theo từng bài trong giáo trình.</p>
          {dialogue ? <p className="text-sm font-semibold">Phát triển sau</p> :
            <Link to="/kaiwa/dialogue" className={button}>Phát triển sau <ArrowRight size={16} /></Link>}
        </section>
        {!dialogue && <section className={panel}>
          <Headphones className="text-blue-500" aria-hidden="true" />
          <h2 className="text-xl font-bold">Nghe &amp; trả lời</h2>
          <p className="theme-muted">Nghe câu hỏi và luyện phản xạ trả lời thành tiếng bằng tiếng Nhật.</p>
          <Link to="/kaiwa/questions" className={primary}>Bắt đầu <ArrowRight size={16} /></Link>
        </section>}
      </div>
    </main>
  );
}
