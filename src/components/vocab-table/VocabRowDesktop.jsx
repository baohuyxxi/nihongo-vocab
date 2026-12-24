import { memo, useLayoutEffect, useRef } from "react"
import { Pencil } from "lucide-react"
import { TdAudio, TdCenter, TdInput, TdJPInput, TdImage } from "./cells"
import { PART_OF_SPEECH } from "../../constants/partOfSpeech"
import { displayValue, fieldValue, labels } from "../../utils/vocabTable"

function VocabRowDesktop({ index, row, columns, onChange, onKanaChange, edit, sou }) {
  const meaningRef = useRef(null)
  useLayoutEffect(() => {
    const el = meaningRef.current
    if (!el) return
    el.style.height = "auto"
    el.style.height = el.scrollHeight + "px"
  }, [row.meaning, columns])
  const cell = key => {
    const value = fieldValue(row, key)
    const change = next => onChange(row._id || row._key, key, next)
    switch (key) {
      case "kana": return <TdJPInput key={key} value={value} onChange={v => onKanaChange(row, v)} />
      case "partOfSpeech": return <td key={key}>{sou ?
        <button className="vocab-control" onClick={() => edit(row)}>{displayValue(row, key) || "Chọn"}</button> :
        <select aria-label={labels[key]} value={value} onChange={e => change(e.target.value)} className="vocab-field vocab-pos">
          <option value="">Chọn</option>
          {PART_OF_SPEECH.map(p => <option key={p.key} value={p.key}>{p.label}</option>)}
        </select>}</td>
      case "meaning": return <td key={key}><textarea aria-label="Nghĩa" ref={meaningRef}
        className="vocab-field vocab-meaning" rows={1} value={value} onChange={e => change(e.target.value)} /></td>
      case "image": return <TdImage key={key} value={value} onChange={change} />
      default: return <TdInput key={key} label={labels[key]} value={value}
        className={["kanji", "example.jp"].includes(key) ? "vocab-japanese" : ""} onChange={change} />
    }
  }
  return <tr>
    <TdCenter>{row.order || index + 1}</TdCenter>
    {columns.map(cell)}
    <TdAudio row={row} />
    <td className="text-center"><button aria-label="Chỉnh sửa" className="vocab-control" onClick={() => edit(row)}>
      <Pencil size={15} />
    </button></td>
  </tr>
}
export default memo(VocabRowDesktop)
