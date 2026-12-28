import { createElement } from "react";
import { Headphones, BookOpen } from "lucide-react";
import { button } from "./KaiwaUi";
export default function PracticeOptions({ config, update }) {
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2">
        {[
          ["read", "Nghe và đọc", BookOpen],
          ["listen", "Chỉ nghe", Headphones],
        ].map(([key, title, Icon]) => (
          <button
            key={key}
            className={button + " theme-selector-option flex-col"}
            aria-pressed={config.mode === key}
            onClick={() => update({ mode: key })}
          >
            {createElement(Icon, { size: 20 })}
            {title}
          </button>
        ))}
      </div>
      <p className="theme-muted text-sm">
        {config.mode === "listen"
          ? "Câu hỏi được ẩn cho đến khi bạn muốn xem."
          : "Nghe và đọc câu hỏi trước khi tự trả lời."}
      </p>
      {Object.entries({
        shuffle: "Xáo trộn câu hỏi",
        autoplay: "Tự động phát khi chuyển câu",
        reading: "Hiện Hiragana",
        translation: "Hiện nghĩa tiếng Việt",
        follow: "Luyện câu hỏi tiếp nối",
      }).map(([key, label]) => (
        <label key={key} className="flex min-h-10 items-center justify-between gap-3 text-sm">
          {label}
          <input
            type="checkbox"
            className="size-5 accent-[var(--color-accent)]"
            checked={config[key]}
            onChange={(e) => update({ [key]: e.target.checked })}
          />
        </label>
      ))}
    </div>
  );
}
