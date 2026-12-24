import { memo, useState } from "react"
import { ChevronDown, ChevronUp, Pencil } from "lucide-react"
import { displayValue, labels } from "../../utils/vocabTable"
import { TdAudioM } from "./cells"

const primary = ["kana", "kanji", "meaning"]

function VocabRowMobile({ row, index, columns, edit, preview = false }) {
  const [open, setOpen] = useState(false)
  const expanded = preview || open
  const detail = columns.filter(key => !primary.includes(key) && displayValue(row, key))
  const brief = primary.filter(key => columns.includes(key) && displayValue(row, key))
  const summary = brief.length ? brief : detail.splice(0, 1)
  const toggle = () => !preview && setOpen(value => !value)
  const render = key => {
    const value = displayValue(row, key)
    if (key === "image") return <img key={key} loading="lazy" src={value} alt="Minh họa từ vựng" />
    if (primary.includes(key)) return <p key={key} lang={key === "meaning" ? "vi" : "ja"} className={"word-" + key}>{value}</p>
    return <div key={key}><dt>{labels[key]}</dt><dd lang={key === "example.jp" ? "ja" : undefined}>{value}</dd></div>
  }
  return <article className="word-card" onClick={event => {
    if (!event.target.closest("button, a") && detail.length) toggle()
  }}>
    <div className="word-summary">
      <span className="word-number">{row.order || index + 1}</span>
      <div className="min-w-0">{summary.length ? summary.map(key => primary.includes(key) ? render(key) :
        <dl key={key}>{render(key)}</dl>) : <span className="theme-muted">Không có trường hiển thị</span>}</div>
      {!preview && <TdAudioM row={row} />}
    </div>
    {expanded && detail.length > 0 && <dl className="word-details">{detail.map(render)}</dl>}
    {!preview && <footer>
      {detail.length > 0 && <button className="vocab-control" aria-expanded={open} onClick={toggle}>
        {open ? <ChevronUp size={16} /> : <ChevronDown size={16} />}{open ? "Thu gọn" : "Chi tiết"}
      </button>}
      <button className="vocab-control ml-auto" onClick={() => edit(row)}><Pencil size={15} />Chỉnh sửa</button>
    </footer>}
  </article>
}
export default memo(VocabRowMobile)
