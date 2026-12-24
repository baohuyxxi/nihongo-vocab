import { Plus } from "lucide-react"
import { useCallback, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react"
import VocabTableDesktop from "./VocabTableDesktop"
import VocabTableMobile from "./VocabTableMobile"
import { isKatakana, isHiragana } from "../../utils/kana"

const media = window.matchMedia("(min-width: 1024px)")
function subscribe(listener) {
  media.addEventListener("change", listener)
  return () => media.removeEventListener("change", listener)
}

export default function VocabTable({ rows, columns, edit, onChange, onAddRow, busy, sou }) {
  const desktop = useSyncExternalStore(subscribe, () => media.matches)
  const [limit, setLimit] = useState(100)
  const page = rows.slice(0, limit)
  const more = rows.length > limit
  const scrollRef = useRef(null)
  const adding = useRef(false)
  useLayoutEffect(() => {
    if (adding.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
      adding.current = false
    }
  }, [rows])

  const changeKana = useCallback((row, text) => {
    const current = row.katakana && (row.defaultScript === "katakana" || !row.hiragana)
      ? "katakana" : "hiragana"
    const key = sou || row.hiragana && row.katakana ? current
      : text && isKatakana(text) ? "katakana" : text && isHiragana(text) ? "hiragana" : current
    const id = row._id || row._key
    // Keep a separately supplied second spelling when editing an existing word.
    if (key !== current && !row[key]) onChange(id, current, "")
    onChange(id, key, text)
    if (!sou && key !== row.defaultScript) onChange(id, "defaultScript", key)
  }, [onChange, sou])

  return <div className="vocab-table-panel">
    <div ref={scrollRef} className="vocab-table-scroll" role="region" aria-label="Dữ liệu từ vựng" tabIndex={0} inert={busy}>
      {desktop ? <VocabTableDesktop rows={page} columns={columns} edit={edit} sou={sou}
        onChange={onChange} onKanaChange={changeKana} /> :
        <VocabTableMobile rows={page} columns={columns} edit={edit} />}
      {more && <button className="vocab-control my-3 mx-auto flex" onClick={() => setLimit(n => n + 100)}>
        Xem thêm ({limit} / {rows.length})
      </button>}
      {!rows.length && <p className="vocab-message text-center py-6">Không có từ vựng phù hợp.</p>}
    </div>
    <div className="vocab-table-footer">
      <button disabled={busy} onClick={() => {
        const inline = desktop && !more && columns.includes("meaning") && columns.includes("kana") && columns.includes("kanji")
        adding.current = inline
        onAddRow(inline)
      }} className="vocab-control"><Plus size={16} />Thêm từ vựng</button>
    </div>
  </div>
}
