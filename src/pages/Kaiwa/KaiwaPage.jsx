import { createElement, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Headphones, MessagesSquare, Drama } from "lucide-react";
import { button, panel, primary, ResourceState } from "./KaiwaUi";
import { listDialogues } from "../../services/kaiwaApi";
import DialoguePlayer from "./DialoguePlayer";
import useKaiwaResource from "./useKaiwaResource";
import "./QuestionPractice.css";
function load(signal) {
  return listDialogues({}, signal);
}
function DialogueList() {
  const list = useKaiwaResource("dialogues", load);
  const [choice, choose] = useState("");
  const id = list.value?.find((d) => d._id === choice)?._id ?? list.value?.[0]?._id;
  if (!id) return <ResourceState resource={list} empty="Chưa có hội thoại mẫu đang hoạt động." />;
  return (
    <>
      {list.error && (
        <p role="alert">
          {list.error} Đang dùng danh sách đã lưu.{" "}
          <button className={button} onClick={list.retry}>
            Thử lại
          </button>
        </p>
      )}
      <label className="grid gap-2">
        Chọn hội thoại
        <select
          className={button + " theme-panel w-full min-w-0"}
          value={id}
          onChange={(e) => choose(e.target.value)}
        >
          {list.value.map((d) => (
            <option value={d._id} key={d._id}>
              {d.textbook === "minna_2" ? "Minna 2" : "Minna 1"} · Bài {d.lesson} · {d.title}
            </option>
          ))}
        </select>
      </label>
      <DialoguePlayer key={id} dialogueId={id} />
    </>
  );
}
export default function KaiwaPage({ dialogue = false }) {
  return (
    <main className="kaiwa-body mx-auto w-full max-w-5xl space-y-5 px-4 py-5 [overflow-wrap:anywhere]">
      {dialogue && (
        <Link className={button} to="/kaiwa">
          <ArrowLeft size={16} /> Kaiwa
        </Link>
      )}
      <h1 className="text-3xl font-bold">
        {dialogue ? "Hội thoại mẫu" : "Kaiwa"}{" "}
        <span className="theme-muted text-xl" lang="ja">
          会話
        </span>
      </h1>
      {dialogue ? (
        <DialogueList />
      ) : (
        <div className="grid gap-4 md:grid-cols-3">
          {[
            [
              MessagesSquare,
              "Hội thoại mẫu",
              "会話",
              "Nghe từng vai và luyện đọc theo hội thoại trong bài.",
              "dialogue",
            ],
            [
              Headphones,
              "Nghe và trả lời",
              "質問と回答",
              "Tự trả lời bằng tiếng Nhật rồi nghe các cách diễn đạt khác.",
              "questions",
            ],
            [
              Drama,
              "Hội thoại tình huống",
              "ロールプレイ",
              "Luyện giao tiếp theo vai trong tình huống thực tế.",
            ],
          ].map(([Icon, title, jp, desc, path]) => (
            <section className={panel + " flex flex-col"} key={title}>
              {createElement(Icon, { className: "text-[var(--color-accent)]" })}
              <h2 className="text-xl font-bold">
                {title}
                <span lang="ja" className="theme-muted mt-1 block text-base font-normal">
                  {jp}
                </span>
              </h2>
              <p className="theme-muted flex-1">{desc}</p>
              {path ? (
                <Link to={"/kaiwa/" + path} className={path === "questions" ? primary : button}>
                  {path === "questions" ? "Bắt đầu" : "Chọn bài"}
                </Link>
              ) : (
                <span className="theme-muted py-3 text-sm">Đang phát triển</span>
              )}
            </section>
          ))}
        </div>
      )}
    </main>
  );
}
