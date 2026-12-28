import { useState } from "react";
import { Japanese, button, panel } from "./KaiwaUi";
import ShadowingPlayer from "./ShadowingPlayer";
import AddSuggestedAnswerDialog from "./AddSuggestedAnswerDialog";

const labels = { short: "Trả lời ngắn", natural: "Trả lời tự nhiên", extended: "Trả lời mở rộng" };
export default function SuggestedAnswers({ answers, player, questionId, follow = [], open }) {
  const [visible, show] = useState(false),
    [adding, add] = useState(false),
    [saved, save] = useState(false);
  if (!answers.length && !questionId) return null;
  return (
    <section className={panel}>
      <button
        className={button + " w-full"}
        aria-expanded={visible}
        onClick={() => {
          player.stop();
          show(!visible);
        }}
      >
        {visible ? "Ẩn câu trả lời tham khảo" : "Xem câu trả lời tham khảo"}
      </button>
      {visible && (
        <>
          <p className="theme-muted text-sm">
            {answers.length
              ? "Bạn có thể trả lời theo cách riêng. Chọn câu gần với ý bạn để luyện tiếp nếu có."
              : "Chưa có câu trả lời tham khảo."}
          </p>
          {answers.map((entry, i) => (
            <article key={entry.id ?? i} className="space-y-2 border-t pt-4">
              <h3 className="text-sm font-semibold text-[var(--color-accent)]">
                {labels[entry.answerType] ?? "Cách trả lời " + (i + 1)}
              </h3>
              <Japanese text={entry.jp} reading={entry.reading || entry.hiragana} showReading />
              {entry.vi && <p>{entry.vi}</p>}
              {entry.explanation && <p className="theme-muted text-sm">{entry.explanation}</p>}
              <ShadowingPlayer compact targetId={"sample:" + (entry.id ?? i)} text={entry} {...player} />
              {follow.map(
                (f, j) =>
                  f.relatedAnswers?.includes(entry.id) && (
                    <button key={j} className={button} onClick={() => open(j)}>
                      Luyện câu hỏi tiếp nối theo ý này {follow.length > 1 ? j + 1 : ""}
                    </button>
                  ),
              )}
            </article>
          ))}
          {questionId && (
            <button
              className={button}
              onClick={() => {
                player.stop();
                add(true);
              }}
            >
              Thêm câu trả lời
            </button>
          )}
          {saved && <p role="status">Đã lưu vào ngân hàng cho phiên mới.</p>}
        </>
      )}
      {adding && (
        <AddSuggestedAnswerDialog
          questionId={questionId}
          onClose={() => add(false)}
          onSaved={() => {
            save(true);
            add(false);
          }}
        />
      )}
    </section>
  );
}
