import FlashcardControls from "../../../components/flashcard/FlashcardControls"
import { useEffect, useState, useRef } from "react"
import { useNavigate } from "react-router-dom"
import { Undo2, Redo2, Eraser, Play, Eye, ListOrdered } from "lucide-react"
import { loadStrokes } from "../../../utils/kanjiVG"
import { checkWriting } from "../../../utils/checkWriting"
import { saveWriting, moveWriting } from "../../../services/writingSession"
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

function Question({ question: q, submit, saving }) {
  const [sample, setSample] = useState()
  const [reload, setReload] = useState(0)
  const [lines, draw] = useState([])
  const [redo, stash] = useState([])
  const [model, show] = useState(false)
  const [guide, number] = useState(false)
  const [animation, play] = useState(0)
  const [feedback, report] = useState(null)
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
  }
  function check() {
    if (saving) return
    if (!strokes) return
    const result = checkWriting(
      lines,
      strokes.map((s) => s.points),
    )
    report(result)
    void submit("check", result)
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
            locked={saving}
            add={(line) => change([...lines, line])}
          />
        </div>
      </div>
      <div className="writing-tools space-y-3">
        <div className="flex items-center justify-between text-sm">
          <span className="font-medium">
            Đã viết {lines.length} nét
            {feedback?.retraces > 0 && <> · Tính {feedback.effectiveCount} nét</>}
          </span>
          {strokes && (model || guide || feedback) && <span>Mẫu {strokes.length} nét</span>}
        </div>
        <div className="grid grid-cols-3 gap-2">
          <button
            className={tool}
            disabled={saving || !lines.length}
            onClick={() => change(lines.slice(0, -1), [lines.at(-1), ...redo])}
          >
            <Undo2 size={16} />
            Hoàn tác
          </button>
          <button
            className={tool}
            disabled={saving || !redo.length}
            onClick={() => change([...lines, redo[0]], redo.slice(1))}
          >
            <Redo2 size={16} />
            Làm lại
          </button>
          <button className={tool} disabled={saving || !lines.length} onClick={() => change([])}>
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
          <p>KanjiVG chưa có mẫu cho chữ này. Bạn vẫn có thể tự đánh giá.</p>
        )}

        {feedback && (
          <div role="status" className="theme-panel rounded-xl p-3">
            <strong>{grades[feedback.grade]}</strong> · {feedback.message}
          </div>
        )}
        <div className="flex gap-2">
          {feedback && (
            <button className={tool} onClick={() => change([])}>
              Viết lại
            </button>
          )}
          <button
            className={action + " flex-1"}
            disabled={saving || !strokes || !lines.length || !!feedback}
            onClick={check}
          >
            {saving ? "Đang lưu…" : "Kiểm tra"}
          </button>
        </div>
        {(model || feedback) && (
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
          Kiểm tra chỉ để tham khảo. Chọn Đã nhớ để hoàn thành chữ hoặc Chưa nhớ để luyện lại.
        </p>
      </div>
    </div>
  )
}

export default function WritingReview({ session }) {
  const navigate = useNavigate()
  const [start] = useState(Date.now)
  const since = useRef(start)
  const [current, setCurrent] = useState(() => ({
    ...session,
    deck: session.deck ?? session.questions,
    index: session.index ?? 0,
  }))
  const [turn, newTurn] = useState(0)
  const [saving, setSaving] = useState(false)
  const [error, warn] = useState("")
  const lock = useRef(false)
  const { deck, index, progress, results } = current
  const question = progress.completed ? null : deck[index]
  const previous = session.results.reduce((sum, r) => sum + r.seconds, 0)
  const memory = results.find((r) => r.kanjiId === question?.id)?.memory
  const retry = results.filter((r) => r.memory === "retry").length
  function move(to) {
    if (lock.current || !deck[to]) return
    try {
      setCurrent(moveWriting(current, to))
      since.current = Date.now()
      warn("")
    } catch (e) {
      warn(e.message)
    }
  }
  async function submit(action, assessment) {
    if (lock.current || !question) return
    lock.current = true
    setSaving(true)
    warn("")
    try {
      const next = await saveWriting(current, question, action, assessment, elapsed(since.current))
      since.current = Date.now()
      setCurrent(next)
      if (action !== "check") newTurn((n) => n + 1)
    } catch (e) {
      if (e.response?.status === 409) warn("Phiên đã thay đổi. Hãy tải lại để tiếp tục.")
      else if (e.response?.status === 410) warn("Phiên đã hết hạn. Hãy quay lại chọn bài.")
      else warn(e.message || "Không thể lưu. Hãy thử lại.")
    } finally {
      lock.current = false
      setSaving(false)
    }
  }
  useEffect(() => {
    function shortcut(e) {
      if (
        !question ||
        e.repeat ||
        e.defaultPrevented ||
        e.ctrlKey ||
        e.altKey ||
        e.metaKey ||
        e.shiftKey ||
        e.target.isContentEditable ||
        e.target.closest?.("input,button,textarea,select,a,summary,[role=button],[role=slider]") ||
        document.querySelector("dialog[open]")
      )
        return
      if (e.key === "1" || e.key === "2") {
        e.preventDefault()
        void submit(e.key === "1" ? "retry" : "known")
      }
    }
    document.addEventListener("keydown", shortcut)
    return () => document.removeEventListener("keydown", shortcut)
  })
  return (
    <section className="space-y-4 py-2">
      <div className="theme-panel rounded-xl p-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <h1 className="font-semibold">Luyện viết Kanji</h1>
          <span>
            Đã hoàn thành {progress.reviewedVocabs}/{progress.total} · Chưa nhớ {retry}
          </span>
          {question ? (
            <Clock start={start} previous={previous} />
          ) : (
            <span>{results.reduce((s, r) => s + r.seconds, 0)} giây</span>
          )}
        </div>
        <progress
          aria-label="Tiến độ"
          className="mt-2 block h-2 w-full accent-blue-600"
          value={progress.reviewedVocabs}
          max={progress.total}
        />
      </div>
      {error && <p role="alert">{error}</p>}
      {question ? (
        <fieldset disabled={saving} className="min-w-0 space-y-4">
          <nav className="theme-panel mx-auto flex max-w-md items-center justify-between gap-2 rounded-full p-2 text-sm">
            <button
              className={tool + " min-h-11 rounded-full px-3 disabled:opacity-40"}
              aria-label="Kanji trước"
              disabled={index === 0}
              onClick={() => move(index - 1)}
            >
              ← Trước
            </button>
            <span aria-live="polite" className="text-center font-semibold">
              {index + 1} / {deck.length}
              {memory && (
                <span className="block text-xs">{memory === "known" ? "Đã nhớ" : "Chưa nhớ"}</span>
              )}
            </span>
            <button
              className={tool + " min-h-11 rounded-full px-3 disabled:opacity-40"}
              aria-label="Kanji tiếp theo"
              disabled={index === deck.length - 1}
              onClick={() => move(index + 1)}
            >
              Tiếp theo →
            </button>
          </nav>
          <Question
            key={question.id + ":" + turn}
            question={question}
            saving={saving}
            submit={submit}
          />
          <div className="mx-auto flex justify-center pb-2">
            <FlashcardControls onKnown={() => submit("known")} onUnknown={() => submit("retry")} />
          </div>
        </fieldset>
      ) : (
        <div className="space-y-3 text-center">
          <h2 className="text-xl font-semibold">Đã kết thúc phiên</h2>
          <p>
            {results.filter((r) => r.memory === "known").length} chữ đã nhớ ·{" "}
            {results.filter((r) => r.grade === "good").length} chữ viết tốt ·{" "}
            {results.reduce((s, r) => s + r.attempts, 0)} lượt kiểm tra
          </p>
          <button
            className={action + " rounded-lg px-5 py-3"}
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
