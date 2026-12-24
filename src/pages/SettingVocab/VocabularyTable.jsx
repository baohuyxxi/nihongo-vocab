import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from "react"
import { useSearchParams } from "react-router-dom"
import { BookOpen, Save, SlidersHorizontal } from "lucide-react"
import { getVocabByTopic, getVocabCurriculum, bulkSaveVocab, bulkCreateVocab, deleteVocab } from "../../services/vocab.service"
import { getCurriculumEntries, saveSouWords } from "../../services/kanjiCurriculum.service"
import useLocalStorage from "../../hooks/useLocalStorage"
import VocabTable from "../../components/vocab-table/VocabTable"
import VocabEditor from "../../components/vocab-table/VocabEditor"
import VocabDialog from "../../components/vocab-table/VocabDialog"
import VocabDisplay from "../../components/vocab-table/VocabDisplay"
import VocabFilters from "../../components/vocab-table/VocabFilters"
import { blankWord, displayValue, fields, souRows, supported, tableScope, updateField, visibility,
  visibilityKey, wordBatches } from "../../utils/vocabTable"
import { N3_TOPICS } from "../../constants/n3Units"
import "./VocabularyTable.css"

export default function VocabularyTable() {
  const [params, navigate] = useSearchParams()
  const scope = useMemo(() => tableScope(params), [params])
  const [settings, setSettings] = useLocalStorage(visibilityKey, {})
  const visible = useMemo(() => visibility(settings), [settings])
  return <WordList key={JSON.stringify(scope)} scope={scope} navigate={navigate}
    visible={visible} setVisible={setSettings} />
}

const normalize = value => String(value).normalize("NFKC").toLowerCase().trim()
const errorMessage = error => error.response?.data?.message || error.message || "Không thể xử lý từ vựng."

async function fetchRows(scope) {
  if (scope.source === "sou_matome") {
    const res = await getCurriculumEntries({ week: scope.week, day: scope.day })
    return souRows(res.data)
  }
  if (scope.topic) {
    const res = await getVocabByTopic(scope.topic)
    return res.data.filter(row => !row.source || ["minna", "custom"].includes(row.source))
  }
  const res = await getVocabCurriculum(scope)
  return res.data.filter(row => row.source === scope.source && row.lesson === scope.lesson &&
    (!scope.chapter || row.chapter === scope.chapter))
}

function mergeSavedRows(rows, submitted, saved) {
  const replacements = new Map(submitted.map((r, i) => [r._id || r._key, saved[i]]))
  const next = rows.map(row => {
    const id = row._id || row._key
    const updated = replacements.get(id)
    replacements.delete(id)
    return updated || row
  })
  return next.concat([...replacements.values()])
}
function WordList({ scope, navigate, visible, setVisible }) {
  const sou = scope.source === "sou_matome"
  const [rows, setRows] = useState([])
  const nextId = useRef(0)
  const [loadError, setLoadError] = useState("")
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const [saved, setSaved] = useState(false)
  const [search, setSearch] = useState("")
  const [display, setDisplay] = useState(false)
  const [editor, edit] = useState(null)
  const [pending, setPending] = useState(null)
  const columns = useMemo(() => fields.filter(key => visible[key] && supported(key, sou)), [visible, sou])
  const query = useDeferredValue(normalize(search))
  const filtered = useMemo(() => query ? rows.filter(row => row._dirty ||
    fields.some(key => key !== "image" && normalize(displayValue(row, key)).includes(query))) : rows, [rows, query])
  const dirty = rows.some(row => row._dirty)
  const unit = scope.source === "mimi_kara" && N3_TOPICS.find(t => t.unit === scope.lesson)

  useEffect(() => {
    let cancelled = false
    const timer = setTimeout(() => {
      fetchRows(scope).then(data => { if (!cancelled) setRows(data) })
        .catch(err => { if (!cancelled) setLoadError(errorMessage(err)) })
        .finally(() => { if (!cancelled) setLoading(false) })
    }, 0)
    return () => { clearTimeout(timer); cancelled = true }
  }, [scope])

  const change = params => {
    const next = tableScope(new URLSearchParams(params))
    if (JSON.stringify(next) === JSON.stringify(scope)) return
    if (!dirty || window.confirm("Bỏ các thay đổi chưa lưu và chuyển bộ lọc?")) navigate(next)
  }
  const update = useCallback((id, key, value) => {
    setRows(old => old.map(row => (row._id || row._key) === id
      ? { ...updateField(row, key, value), _dirty: true } : row))
    setSaved(false)
  }, [])
  function add(inline) {
    const row = { ...blankWord(scope, rows), _key: "draft-" + ++nextId.current }
    if (inline) {
      setRows(old => [...old, row])
      setSearch("")
    } else edit(row)
    setSaved(false)
  }

  async function persist(changes, deleting = false, adminKey) {
    if (busy || !changes.length) return
    setError("")
    setSaved(false)
    if (!deleting && changes.some(r => !r.meaning?.trim() || (sou && (!r.kanji?.trim() || !r.hiragana?.trim())))) {
      setError(sou ? "Cần nhập từ tiếng Nhật, Hiragana và nghĩa." : "Vui lòng nhập nghĩa tiếng Việt.")
      return
    }
    if (sou && !adminKey) { setPending({ changes, deleting }); return }
    setPending(null)
    setBusy(true)
    try {
      if (deleting) {
        const id = changes[0]._id
        if (sou) await saveSouWords(scope, [{ _id: id }], true, adminKey)
        else await deleteVocab(id)
        setRows(old => old.filter(r => r._id !== id))
      } else {
        const groups = sou ? [changes] : [changes.filter(r => r._id), changes.filter(r => !r._id)]
        const batches = groups.flatMap(group => wordBatches(group, sou))
        for (const batch of batches) {
          let stored
          if (sou) {
            const res = await saveSouWords(scope, batch.payload, false, adminKey)
            stored = souRows([{ vocabularyIds: res.data }])
          } else if (batch.rows[0]._id) {
            await bulkSaveVocab(batch.payload)
            stored = batch.payload
          } else {
            stored = (await bulkCreateVocab(batch.payload)).data
          }
          if (stored?.length !== batch.rows.length || stored.some(row => !row._id)) {
            throw new Error("Phản hồi lưu không đầy đủ. Hãy kiểm tra lại danh sách.")
          }
          setRows(old => mergeSavedRows(old, batch.rows, stored))
        }
      }
      edit(null)
      setSaved(true)
    } catch (err) { setError(errorMessage(err)) }
    finally { setBusy(false) }
  }

  return <div className="vocab-table-page">
    <h1 className="vocab-page-title"><BookOpen size={21} />Bảng từ vựng</h1>
    <div className="vocab-toolbar">
      <VocabFilters scope={scope} change={change} busy={busy} />
      <div className="word-search">
        <input type="search" aria-label="Tìm kiếm" placeholder="Tìm từ vựng…" value={search}
          onChange={e => setSearch(e.target.value)} />
        <button className="vocab-control" onClick={() => setDisplay(true)}><SlidersHorizontal size={16} />Hiển thị</button>
      </div>
      <span className="vocab-message" aria-live="polite">{filtered.length}{query && " / " + rows.length} từ</span>
      {!dirty && !busy && !loading && !loadError &&
        <button className="vocab-control vocab-primary word-mobile-only" onClick={() => add(false)}>+ Thêm từ</button>}
      <button className={dirty || busy ? "vocab-control vocab-save" : "vocab-control vocab-save word-desktop-only"} disabled={!dirty || busy || loading}
        onClick={() => persist(rows.filter(r => r._dirty))}><Save size={16} />{busy ? "Đang lưu…" : "Lưu"}</button>
    </div>
    {unit && <p className="vocab-unit">Unit {unit.unit} — {unit.label} · {unit.meaning}</p>}
    {error && !editor && <div role="alert" className="vocab-message vocab-error">{error}</div>}
    {saved && !dirty && <p role="status" className="vocab-message vocab-success">Đã lưu từ vựng.</p>}
    {loadError ? <p role="alert" className="vocab-message vocab-error">{loadError}</p> : loading ? <p role="status">Đang tải từ vựng…</p> :
      <VocabTable rows={filtered} columns={columns} edit={edit} onChange={update} onAddRow={add} busy={busy} sou={sou} />}
    {display && <VocabDisplay visible={visible} setVisible={setVisible} columns={columns}
      row={filtered[0] || rows[0]} sou={sou} close={() => setDisplay(false)} />}
    {editor && <VocabEditor row={editor} sou={sou} busy={busy} error={error}
      close={() => { edit(null); setError("") }} save={draft => persist([draft])}
      remove={row => { if (window.confirm(sou ? "Gỡ từ khỏi ngày đang chọn?" : "Xóa từ vựng này?")) persist([row], true) }} />}
    {pending && <VocabDialog title="Xác nhận thay đổi Sou Matome" close={() => setPending(null)}>
      <form onSubmit={e => {
        e.preventDefault()
        persist(pending.changes, pending.deleting, e.currentTarget.elements.admin.value.trim())
      }}>
        <label className="word-editor">Khóa quản trị<input type="password" name="admin" required autoComplete="off" /></label>
        <footer><button className="vocab-control vocab-primary">Xác nhận</button></footer>
      </form>
    </VocabDialog>}
  </div>
}
