import { useEffect, useState, useRef } from "react";
import { Play, Square } from "lucide-react";
import { button, primary, panel, Japanese } from "./KaiwaUi";
import usePracticeMedia from "./usePracticeMedia";
import FreeAnswer from "./FreeAnswer";
import SuggestedAnswers from "./SuggestedAnswers";

function Prompt({ text, id, config, player, remember, autoplay }) {
  const [shown, show] = useState(config.mode !== "listen");
  const [reading, read] = useState(config.reading),
    [translation, translate] = useState(config.translation);
  const { audio, voice, interacted } = player;
  const { choose, selected } = voice;
  const { play } = audio;
  const jp = text.reading || text.hiragana || text.jp;
  const playing = audio.activeId === id && ["loading", "playing"].includes(audio.status);
  useEffect(() => {
    if (!autoplay || (!selected && !text.audioUrl)) return;
    const timer = setTimeout(() => {
      if (interacted.current) return;
      const choice = choose();
      if (choice || text.audioUrl) {
        interacted.current = true;
        play([{ id, jp, audioUrl: text.audioUrl, voice: text.audioUrl ? null : choice }]);
      }
    }, 0);
    return () => clearTimeout(timer);
  }, [autoplay, choose, selected, play, id, jp, interacted, text.audioUrl]);
  return (
    <section className={panel + " text-center sm:py-8"}>
      <button
        className="kaiwa-shadowing-control kaiwa-sample mx-auto"
        data-active={playing}
        aria-label={playing ? "Dừng nghe" : "Nghe câu hỏi"}
        onClick={() => (playing ? player.stop() : player.play([{ ...text, id }]))}
      >
        {playing ? <Square size={24} /> : <Play size={30} fill="currentColor" />}
      </button>
      {audio.status === "blocked" && <p role="status">Chạm nút phát để nghe.</p>}
      {audio.error && (
        <p role="alert">Không phát được âm thanh. Hãy kiểm tra giọng tiếng Nhật trong Cài đặt.</p>
      )}
      {shown && (
        <div className="space-y-2">
          <Japanese text={text.jp} reading={text.reading || text.hiragana} showReading={reading} />
          {translation && text.vi && <p>{text.vi}</p>}
        </div>
      )}
      <div className="flex flex-wrap items-center justify-center gap-2 text-sm">
        <button className={button} aria-expanded={shown} onClick={() => show(!shown)}>
          {shown ? "Ẩn" : "Hiện"} câu hỏi
        </button>
        {shown && (text.reading || text.hiragana) && (
          <button
            className={button + " theme-selector-option"}
            aria-pressed={reading}
            onClick={() => read(!reading)}
          >
            Hiragana
          </button>
        )}
        {shown && text.vi && (
          <button
            className={button + " theme-selector-option"}
            aria-pressed={translation}
            onClick={() => translate(!translation)}
          >
            Nghĩa Việt
          </button>
        )}
      </div>
      <FreeAnswer player={player} id={id} remember={remember} />
    </section>
  );
}

export default function QuestionCard({ item, practice, config, assessment, move }) {
  const [branch, setBranch] = useState(null);
  const follow = config.follow ? (item.followUps ?? []).filter((f) => f?.jp) : [];
  const sub = follow[branch],
    id = sub ? "follow:" + branch : item._id;

  const player = usePracticeMedia(practice.saving);
  const answer = useRef("");
  function open(next) {
    player.reset();
    setBranch(next);
  }
  function assess(value) {
    player.stop();
    practice.assess(item._id, value, answer.current);
  }
  const suggestions = (sub ?? item).suggestedAnswers ?? [];
  return (
    <>
      {sub && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <b>Câu hỏi tiếp nối</b>
          <button className={button} onClick={() => open(null)}>
            Quay lại câu chính
          </button>
        </div>
      )}
      <div hidden={!!sub}>
        <Prompt
          id={item._id}
          text={{ ...item.question, audioUrl: item.audioUrl }}
          config={config}
          player={player}
          autoplay={!sub && config.autoplay}
          remember={
            assessment
              ? null
              : (value) => {
                  answer.current = value;
                }
          }
        />
      </div>
      {sub && (
        <Prompt key={id} id={id} text={sub} config={config} player={player} autoplay={config.autoplay} />
      )}
      {!sub &&
        follow.map(
          (f, j) =>
            !f.relatedAnswers?.length && (
              <button key={j} className={button} onClick={() => open(j)}>
                Luyện câu hỏi tiếp nối {follow.length > 1 ? j + 1 : ""}
              </button>
            ),
        )}
      <SuggestedAnswers
        key={"samples:" + id}
        player={player}
        answers={suggestions}
        questionId={sub ? null : item._id}
        follow={sub ? [] : follow}
        open={open}
      />
      {sub ? (
        <button className={button + " w-full"} onClick={() => open(null)}>
          Bỏ qua câu tiếp nối
        </button>
      ) : assessment ? (
        <p className="theme-muted text-center text-sm">
          Đã lưu · {assessment === "known" ? "Đã trả lời được" : "Cần luyện lại"}
        </p>
      ) : (
        <div className="grid grid-cols-2 gap-2" aria-label="Tự đánh giá">
          <button className={button} disabled={practice.saving} onClick={() => assess("retry")}>
            Cần luyện lại
          </button>
          <button className={primary} disabled={practice.saving} onClick={() => assess("known")}>
            Đã trả lời được
          </button>
        </div>
      )}
      {!sub && move}
    </>
  );
}
