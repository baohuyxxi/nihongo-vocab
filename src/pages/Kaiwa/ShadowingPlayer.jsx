import { Mic, Play, Square } from "lucide-react";
import { Link } from "react-router-dom";
import { button } from "./KaiwaUi";
import { shadowingMatch } from "./shadowingMatch";
import useKaiwaRecognition from "./useKaiwaRecognition";

function Waveform({ active }) {
  return (
    <div className="kaiwa-wave" data-active={active} aria-hidden="true">
      {[12, 22, 34, 22, 12].map((height, index) => (
        <span key={index} style={{ height, animationDelay: index * 85 + "ms" }} />
      ))}
    </div>
  );
}

export default function ShadowingPlayer({
  targetId,
  text,
  voice,
  audio,
  play,
  beforeListen,
  disabled,
  compact,
  renderBelow,
}) {
  const recognition = useKaiwaRecognition();
  const { phase, supported, secure, transcript, error } = recognition;
  const isTarget = audio.activeId === targetId;
  const playing = isTarget && audio.status === "playing";
  const loading = isTarget && audio.status === "loading";
  const listening = phase === "listening";
  const score = phase === "recognized" ? shadowingMatch(text, transcript) : null;
  const playLabel = playing || loading ? "Dừng câu mẫu" : "Phát câu mẫu";
  const micLabel = recognition.active ? "Dừng nhận diện" : "Đọc câu mẫu";
  const status = {
    starting: "Đang mở micro…",
    listening: "Đang nghe…",
    stopping: "Đang xử lý…",
  }[phase];

  function togglePlayback() {
    if (playing || loading) {
      audio.stop();
      return;
    }
    play([{ ...text, id: targetId }]);
  }

  function toggleMicrophone() {
    if (recognition.active) {
      recognition.stop();
      return;
    }
    beforeListen(targetId, recognition.cancel);
    recognition.start();
  }

  return (
    <div className={compact ? "space-y-1" : "space-y-2"}>
      <div
        className={"flex flex-wrap items-center gap-3 " + (compact ? "justify-start" : "justify-center")}
      >
        {!compact && <Waveform active={playing} />}
        <button
          type="button"
          className={"kaiwa-shadowing-control kaiwa-sample" + (compact ? " kaiwa-compact-control" : "")}
          data-active={playing}
          onClick={togglePlayback}
          disabled={disabled}
          aria-label={playLabel}
          title={playLabel}
        >
          {playing || loading ? (
            <Square size={compact ? 17 : 24} fill="currentColor" aria-hidden="true" />
          ) : (
            <Play size={compact ? 19 : 28} fill="currentColor" aria-hidden="true" />
          )}
        </button>
        {!compact && <Waveform active={playing} />}
        <button
          type="button"
          className={"kaiwa-shadowing-control kaiwa-mic" + (compact ? " kaiwa-compact-control" : "")}
          data-active={listening}
          onClick={toggleMicrophone}
          disabled={disabled || !supported || phase === "stopping"}
          aria-label={micLabel}
          title={micLabel}
          aria-pressed={recognition.active}
        >
          {recognition.active ? (
            <Square size={compact ? 17 : 22} aria-hidden="true" />
          ) : (
            <Mic size={compact ? 19 : 25} aria-hidden="true" />
          )}
        </button>
        <output
          className={
            "font-semibold tabular-nums text-[var(--color-accent)] " +
            (compact ? "ml-auto text-xl" : "text-3xl")
          }
          aria-label="Độ khớp văn bản nhận diện"
          title="Độ khớp văn bản nhận diện"
        >
          {score && <span className="text-sm">Độ khớp văn bản nhận diện · {score.percent}%</span>}
        </output>
      </div>
      {(status || loading) && (
        <p role="status" className="theme-muted text-sm">
          {status || "Đang chuẩn bị âm thanh…"}
        </p>
      )}
      {!supported && !compact && (
        <p role="status" className="theme-muted text-sm">
          {secure ? "Trình duyệt chưa hỗ trợ micro." : "Micro cần HTTPS hoặc localhost."}
        </p>
      )}
      {error && (
        <p role="alert" className="theme-muted text-sm">
          {error}
        </p>
      )}
      {isTarget && audio.status === "blocked" && (
        <p role="status" className="theme-muted text-sm">
          Nhấn phát để nghe.
        </p>
      )}
      {!compact && !voice.loading && !voice.selected && (
        <Link className={button} to="/settings">
          Chọn giọng đọc
        </Link>
      )}
      {renderBelow?.(transcript)}
    </div>
  );
}
