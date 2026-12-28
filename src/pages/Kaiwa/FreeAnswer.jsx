import { Mic, Square } from "lucide-react";
import useKaiwaRecognition from "./useKaiwaRecognition";
import { button } from "./KaiwaUi";

export default function FreeAnswer({ player, id, remember }) {
  const mic = useKaiwaRecognition();
  const status = {
    starting: "Đang mở micro…",
    listening: "Đang nghe…",
    stopping: "Đang xử lý…",
    recognized: "Đã nhận diện",
  }[mic.phase];
  return (
    <div className="space-y-2 text-center">
      <button
        className={button + " min-h-12"}
        disabled={!mic.supported || mic.phase === "stopping" || player.disabled}
        aria-pressed={mic.active}
        onClick={() => {
          if (mic.active) return mic.stop();
          player.beforeListen(id, mic.cancel);
          remember?.("");
          mic.start();
        }}
      >
        {mic.active ? (
          <>
            <Square size={18} />
            Dừng nhận diện
          </>
        ) : (
          <>
            <Mic size={18} />
            {mic.transcript || mic.error ? "Thử lại" : "Tự trả lời"}
          </>
        )}
      </button>
      {!mic.supported && (
        <p className="theme-muted text-sm">
          {mic.secure ? "Trình duyệt chưa hỗ trợ nhận diện." : "Micro cần HTTPS hoặc localhost."} Bạn vẫn
          có thể tự nói và chuyển câu.
        </p>
      )}
      {status && (
        <p role="status" className="theme-muted text-sm">
          {status}
        </p>
      )}
      {mic.error && <p role="alert">{mic.error}</p>}
      {mic.transcript && (
        <details>
          <summary className="cursor-pointer text-sm">Xem văn bản nhận diện</summary>
          <p className="my-2" lang="ja">
            {mic.transcript}
          </p>
          {remember && (
            <label className="text-sm">
              <input
                type="checkbox"
                onChange={(e) => remember(e.target.checked ? mic.transcript : "")}
                disabled={mic.active}
              />{" "}
              Lưu cùng tự đánh giá
            </label>
          )}
        </details>
      )}
    </div>
  );
}
