import { ArrowLeft, Headphones } from "lucide-react";
import { Link, useNavigate, useOutletContext } from "react-router-dom";
import { button, panel, primary, ResourceState } from "./KaiwaUi";
import KaiwaVoiceSettings from "./KaiwaVoiceSettings";
import LessonRangeSlider from "./LessonRangeSlider";
import { selectedLessonStats, textbookForLesson } from "./lessonRange";
import useKaiwaAudio from "./useKaiwaAudio";
import useKaiwaLessonStats from "./useKaiwaLessonStats";

const options = ["10", "20", "30", "50", "all"];

function getRange(stats, config) {
  if (!stats.length) return {};
  const min = stats[0].lesson;
  const max = stats.at(-1).lesson;
  const firstBook = textbookForLesson(min);
  const defaultEnd = stats.filter(({ lesson }) => textbookForLesson(lesson) === firstBook).at(-1).lesson;
  const clamp = (value) => Math.max(min, Math.min(max, value));
  const start = clamp(config.startLesson ?? min);
  const end = Math.max(start, clamp(config.endLesson ?? defaultEnd));
  return { min, max, start, end };
}

export default function QuestionConfigPage() {
  const { practice, voice, config, setConfig } = useOutletContext();
  const navigate = useNavigate();
  const audio = useKaiwaAudio();
  const catalog = useKaiwaLessonStats();
  const stats = catalog.value ?? [];
  const range = getRange(stats, config);
  const selection = selectedLessonStats(stats, range.start, range.end);
  const limit = config.limit === "all" ? "all" : Number(config.limit);
  const update = (patch) => setConfig((previous) => ({ ...previous, ...patch }));

  async function start() {
    if (!selection.textbook) return;
    audio.stop();
    const started = await practice.start({
      textbook: selection.textbook, lessons: selection.lessons, limit, shuffle: config.shuffle,
    });
    if (started) navigate("practice");
  }

  return <>
    <header>
      <Link to="/kaiwa" className={button}><ArrowLeft size={16} /> Kaiwa</Link>
      <h1 className="mt-3 text-3xl font-bold">Nghe &amp; trả lời</h1>
    </header>
    <div className="grid items-start gap-4 lg:grid-cols-2">
      <section className={panel}>
        <h2 className="text-lg font-bold">Phạm vi luyện tập</h2>
        {!stats.length ? <ResourceState resource={catalog} empty="Chưa có bài nào có câu hỏi." /> : <>
          <LessonRangeSlider {...range} onChange={(startLesson, endLesson) => update({ startLesson, endLesson })} />
          <p className="theme-muted text-sm" role="status">
            {selection.lessons.length} bài có dữ liệu · {selection.total} câu khả dụng
          </p>
          {selection.crossesTextbooks && <p className="text-sm font-medium" role="status">
            Mỗi phiên chỉ luyện được một giáo trình. Hãy chọn phạm vi trong bài 1–25 hoặc bài 26–50.
          </p>}
        </>}
        <label className="grid gap-1 text-sm font-medium">
          Số lượng câu hỏi
          <select className={button + " theme-panel w-full"} value={config.limit}
            onChange={(event) => update({ limit: event.target.value })}>
            {options.map((option) => <option key={option} value={option}>
              {option === "all" ? "Tất cả" : option}
            </option>)}
          </select>
        </label>
      </section>
      <section className={panel}>
        <h2 className="text-lg font-bold">Âm thanh</h2>
        <KaiwaVoiceSettings voice={voice} audio={audio} />
        <label className="flex min-h-10 items-center gap-2">
          <input type="checkbox" checked={config.shuffle}
            onChange={(event) => update({ shuffle: event.target.checked })} />
          Xáo trộn câu hỏi
        </label>
        <label className="flex min-h-10 items-center gap-2">
          <input type="checkbox" checked={config.autoplay}
            onChange={(event) => update({ autoplay: event.target.checked })} />
          Tự động phát khi chuyển câu
        </label>
      </section>
    </div>
    <footer className="flex flex-wrap items-center gap-2">
      <button type="button" className={primary}
        disabled={!selection.textbook || practice.saving || practice.checking || practice.canRetryLookup}
        onClick={start}><Headphones size={18} /> {practice.saving ? "Đang tạo phiên…" : "Bắt đầu luyện tập"}</button>
      {practice.checking && <p role="status">Đang kiểm tra phiên đã lưu…</p>}
      {practice.canRetryLookup &&
        <button type="button" className={button} onClick={practice.retryLookup}>Thử tải lại phiên đã lưu</button>}
      {practice.session && !practice.saving && (practice.session.status === "completed"
        ? <Link className={button} to="result">Xem kết quả phiên trước</Link>
        : <Link className={button} to="practice">Tiếp tục phiên chưa hoàn thành</Link>)}
    </footer>
  </>;
}
