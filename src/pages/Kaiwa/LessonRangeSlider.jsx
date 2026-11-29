import { button } from "./KaiwaUi";
import "./LessonRangeSlider.css";

export default function LessonRangeSlider({ min, max, start, end, onChange }) {
  const position = (lesson) => max === min ? 0 : (lesson - min) * 100 / (max - min);
  const left = position(start);
  const right = position(end);

  function thumbHandlers(update) {
    function updateFromPointer(event) {
      const { left, width } = event.currentTarget.getBoundingClientRect();
      const thumbRadius = 12;
      const ratio = (event.clientX - left - thumbRadius) / Math.max(1, width - thumbRadius * 2);
      const lesson = Math.round(min + Math.min(1, Math.max(0, ratio)) * (max - min));
      update(lesson);
    }

    return {
      onChange: (event) => update(Number(event.target.value)),
      onPointerDown: (event) => {
        if (event.pointerType === "mouse" || !event.isPrimary || min === max) return;
        event.preventDefault();
        event.currentTarget.setPointerCapture(event.pointerId);
        updateFromPointer(event);
      },
      onPointerMove: (event) => {
        if (event.currentTarget.hasPointerCapture(event.pointerId)) updateFromPointer(event);
      },
    };
  }

  return <fieldset className="min-w-0 space-y-2">
    <legend className="sr-only">Chọn bài bắt đầu và bài kết thúc</legend>
    <div className="flex flex-wrap items-center justify-between gap-2">
      <p className="font-semibold">{start === end ? "Bài " + start : "Bài " + start + " – " + end}</p>
      <button type="button" className={button} onClick={() => onChange(min, max)}
        disabled={start === min && end === max}>Chọn tất cả</button>
    </div>
    <div className="kaiwa-range">
      <input className="kaiwa-range-input" type="range" aria-label="Bài bắt đầu"
        min={min} max={max} step={1} value={start} aria-valuetext={"Bài " + start} disabled={min === max}
        {...thumbHandlers((lesson) => onChange(Math.min(lesson, end), end))} />
      <div className="kaiwa-range-track" aria-hidden="true">
        <div className="kaiwa-range-selection" style={{ left: left + "%", width: (right - left) + "%" }} />
      </div>
      <input className="kaiwa-range-input" type="range" aria-label="Bài kết thúc"
        min={min} max={max} step={1} value={end} aria-valuetext={"Bài " + end} disabled={min === max}
        {...thumbHandlers((lesson) => onChange(start, Math.max(lesson, start)))} />
    </div>
    <div className="theme-muted flex justify-between text-xs" aria-hidden="true">
      <span>Bài {min}</span><span>Bài {max}</span>
    </div>
  </fieldset>;
}
