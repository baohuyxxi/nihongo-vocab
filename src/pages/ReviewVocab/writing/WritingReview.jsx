import { useEffect, useState, useRef } from "react"
import { useNavigate } from "react-router-dom"
import { Undo2, Redo2, Eraser, Play, Eye, ListOrdered } from "lucide-react"
import { loadStrokes } from "../../../utils/kanjiVG"
import { checkWriting } from "../../../utils/checkWriting"
import { saveWriting } from "../../../services/writingSession"
import WritingPad from "./WritingPad"
import "./writing.css"

const grades = { good: "Tốt", improve: "Cần cải thiện", failed: "Chưa đạt", ungraded: "Chưa chấm" }
const tool = "theme-selector-option inline-flex items-center justify-center gap-1"
const action = "bg-blue-600 text-white hover:bg-blue-700"
const elapsed = (since) => Math.floor((Date.now() - since) / 1000)
function Clock({ start, previous }) {
  const [time, setTime] = useState(0)
  useEffect(() => {
    const timer = setInterval(() => setTime(elapsed(start)), 1000)
    return () => clearInterval(timer)
  }, [start])
  const seconds = previous + time
  return (
    <span className="tabular-nums">
      ⏱ {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}
    </span>
  )
}

function Question({ question: q, submit, next }) {
  const [sample, setSample] = useState()
  const [reload, setReload] = useState(0)
  const [lines, draw] = useState([])
  const [redo, stash] = useState([])
  const [model, show] = useState(false)
  const [guide, number] = useState(false)
  const [animation, play] = useState(0)
  const [feedback, report] = useState(null)
  const [saving, setSaving] = useState(false)
  const [error, warn] = useState("")
  const lock = useRef(false)
  const [start] = useState(Date.now)
  const since = useRef(start)
  const done = feedback?.grade === "good" || feedback?.grade === "ungraded"
  const strokes = sample?.strokes
  useEffect(() => {
    let active = true
    loadStrokes(q.kanji)
      .then((strokes) => {
        if (active) setSample({ strokes })
      })
      .catch(() => {
        if (active) setSample({ error: true })
      })
    return () => {
      active = false
    }
  }, [q.kanji, reload])
  function change(updated, future = []) {
    draw(updated)
    stash(future)
    report(null)
    play(0)
    warn("")
  }
  async function check() {
    if (lock.current || done) return
    const result = strokes
      ? checkWriting(
          lines,
          strokes.map((s) => s.points),
        )
      : {
          grade: "ungraded",
          order: false,
          direction: false,
          shape: false,
          message: "Thiếu mẫu, chưa đánh giá.",
        }
    lock.current = true
    setSaving(true)
    warn("")
    try {
      await submit(q, result, elapsed(since.current))
      since.current = Date.now()
      report(result)
    } catch (e) {
      warn(e.message || "Không thể lưu. Hãy thử lại.")
    } finally {
      lock.current = false
      setSaving(false)
    }
  }
  return (
    <div className="grid min-w-0 gap-4 lg:grid-cols-[1.1fr_1fr] lg:items-start">
      <div className="min-w-0">
        <div className="mb-3 text-center">
          {q.direction !== "reading" && (
            <h2 className="text-xl font-semibold">{q.meanings.join(" · ")}</h2>
          )}
          {q.direction !== "meaning" && (
            <p lang="ja" className="text-xl">
              {[
                q.on.length ? "On " + q.on.join("、") : "",
                q.kun.length ? "Kun " + q.kun.join("、") : "",
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
          )}
        </div>
        <div className="relative">
          {!strokes && model && (
            <span
              lang="ja"
              className="pointer-events-none absolute inset-0 grid place-items-center text-[min(52vw,34vh)] opacity-20"
            >
              {q.kanji}
            </span>
          )}
          <WritingPad
            {...{ lines, model, guide, animation, strokes }}
            highlight={feedback?.index}
            locked={saving || done}
            add={(line) => change([...lines, line])}
          />
        </div>
      </div>
      <div className="writing-tools space-y-3">
        <div className="flex items-center justify-between text-sm">
          <span className="font-medium">Đã viết {lines.length} nét</span>
          {strokes && (model || guide || feedback) && <span>Mẫu {strokes.length} nét</span>}
        </div>
        <div className="grid grid-cols-3 gap-2">
          <button
            className={tool}
            disabled={done || saving || !lines.length}
            onClick={() => change(lines.slice(0, -1), [lines.at(-1), ...redo])}
          >
            <Undo2 size={16} />
            Hoàn tác
          </button>
          <button
            className={tool}
            disabled={done || saving || !redo.length}
            onClick={() => change([...lines, redo[0]], redo.slice(1))}
          >
            <Redo2 size={16} />
            Làm lại
          </button>
          <button
            className={tool}
            disabled={done || saving || !lines.length}
            onClick={() => change([])}
          >
            <Eraser size={16} />
            Xóa hết
          </button>
          <button
            className={tool}
            aria-pressed={model}
            onClick={() => {
              show(!model)
              play(0)
            }}
          >
            <Eye size={16} />
            Mẫu
          </button>
          <button
            className={tool}
            aria-pressed={guide}
            disabled={!strokes}
            onClick={() => number(!guide)}
          >
            <ListOrdered size={16} />
            Thứ tự
          </button>
          <button className={tool} disabled={!strokes} onClick={() => play((n) => n + 1)}>
            <Play size={16} />
            Viết mẫu
          </button>
        </div>
        {!sample && <p role="status">Đang tải mẫu nét…</p>}
        {sample?.error && (
          <p role="alert">
            Không tải được mẫu.{" "}
            <button
              className={tool}
              onClick={() => {
                setSample(undefined)
                setReload((n) => n + 1)
              }}
            >
              Tải lại
            </button>
          </p>
        )}
        {sample && !sample.error && !strokes && (
          <p>
            KanjiVG chưa có mẫu cho chữ này. Bạn có thể tự luyện và chuyển tiếp, chữ này không tính
            đạt.
          </p>
        )}
        {error && <p role="alert">{error}</p>}
        {feedback && (
          <div role="status" className="theme-panel rounded-xl p-3">
            <strong>{grades[feedback.grade]}</strong> · {feedback.message}
          </div>
        )}
        {done ? (
          <button className={action + " w-full"} onClick={next}>
            Câu tiếp theo →
          </button>
        ) : (
          <div className="flex gap-2">
            {feedback && (
              <button className={tool} onClick={() => change([])}>
                Viết lại
              </button>
            )}
            <button
              className={action + " flex-1"}
              disabled={
                saving || !sample || sample.error || !!(strokes && (!lines.length || feedback))
              }
              onClick={check}
            >
              {saving ? "Đang lưu…" : sample && !strokes ? "Lưu là chưa chấm" : "Kiểm tra"}
            </button>
          </div>
        )}
        {(model || done) && (
          <div className="theme-panel rounded-xl p-3">
            <div className="flex items-center gap-3">
              <span lang="ja" className="text-4xl">
                {q.kanji}
              </span>
              <div>
                <b>{q.hanViet.join(" · ")}</b>
                <p>{q.meanings.join(", ")}</p>
                <p lang="ja">{[...q.on, ...q.kun].join("、")}</p>
              </div>
            </div>
            {q.examples.map((e, i) => (
              <p key={i} className="mt-2 text-sm">
                <span lang="ja">
                  {e.word}（{e.hiragana}）
                </span>{" "}
                · {e.meaning}
              </p>
            ))}
          </div>
        )}
        <p className="theme-muted text-xs leading-relaxed">
          So khớp hình học theo thứ tự, hướng và hình dạng tương đối. Mũi tên chỉ hướng đầu nét.
        </p>
      </div>
    </div>
  )
}

export default function WritingReview({ session }) {
  const navigate = useNavigate()
  const [start] = useState(Date.now)
  const [index, move] = useState(0)
  const [current, setCurrent] = useState(session)
  const previous = session.results.reduce((sum, x) => sum + x.seconds, 0)
  const totals = current.results
  const good = totals.filter((x) => x.grade === "good").length
  const question = session.questions[index]
  return (
    <section className="space-y-4 py-2">
      <div className="theme-panel rounded-xl p-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <h1 className="font-semibold">Luyện viết Kanji</h1>
          <span>
            {current.progress.reviewedVocabs}/{current.progress.total} đã xử lý · {good} tốt
          </span>
          {question ? (
            <Clock start={start} previous={previous} />
          ) : (
            <span>{totals.reduce((s, x) => s + x.seconds, 0)} giây</span>
          )}
        </div>
        <progress
          aria-label="Tiến độ"
          className="mt-2 block h-2 w-full accent-blue-600"
          value={current.progress.reviewedVocabs}
          max={current.progress.total}
        />
      </div>
      {question ? (
        <Question
          key={question.id}
          question={question}
          submit={async (q, result, time) =>
            setCurrent(await saveWriting(current, q, result, time))
          }
          next={() => move((i) => i + 1)}
        />
      ) : (
        <div className="text-center">
          <h2 className="text-xl font-semibold">Đã kết thúc phiên</h2>
          <p>
            {good} chữ đạt · {totals.length - good} chữ chưa chấm ·{" "}
            {totals.reduce((s, r) => s + r.attempts, 0)} lượt viết
          </p>
          <button
            className="mt-4 rounded-lg bg-blue-600 px-5 py-3 text-white"
            onClick={() => navigate("/vocabulary")}
          >
            Về cấu hình ôn tập
          </button>
        </div>
      )}
      <footer className="theme-muted text-center text-xs">
        Dữ liệu nét từ{" "}
        <a className="underline" href="https://kanjivg.tagaini.net/">
          KanjiVG
        </a>{" "}
        © Ulrich Apel ·{" "}
        <a className="underline" href="https://creativecommons.org/licenses/by-sa/3.0/">
          CC BY-SA 3.0
        </a>{" "}
        · Đã trích xuất đường SVG
      </footer>
    </section>
  )
}
