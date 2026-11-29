import { Plus } from "lucide-react"
import { useCallback, useLayoutEffect, useRef } from "react"
import VocabTableDesktop from "./VocabTableDesktop"
import { isHiragana, isKatakana } from "../../utils/kana"

export default function VocabTable({ rows, onChange, onAddRow }) {
  const scrollRef = useRef(null)
  const addingRow = useRef(false)

  useLayoutEffect(() => {
    if (!addingRow.current) return
    addingRow.current = false
    const scroll = scrollRef.current
    scroll.scrollTop = scroll.scrollHeight
  }, [rows.length])

  const handleKanaChange = useCallback((index, value, meta = {}) => {
    if (meta.composing) return

    if (isHiragana(value)) {
      onChange(index, "hiragana", value)
      onChange(index, "katakana", "")
    } else if (isKatakana(value)) {
      onChange(index, "katakana", value)
      onChange(index, "hiragana", "")
    } else {
      onChange(index, "hiragana", value)
      onChange(index, "katakana", "")
    }
  }, [onChange])

  return (
    <div className="vocab-table-panel">
      <div ref={scrollRef} className="vocab-table-scroll" role="region" aria-label="Dữ liệu từ vựng" tabIndex={0}>
        <VocabTableDesktop
          rows={rows}
          onChange={onChange}
          onKanaChange={handleKanaChange}
        />
      </div>

      <div className="vocab-table-footer">
        <button
          type="button"
          onClick={() => {
            addingRow.current = true
            onAddRow()
          }}
          className="vocab-control"
        >
          <Plus size={16} aria-hidden="true" />
          Thêm từ vựng
        </button>
      </div>
    </div>
  )
}
