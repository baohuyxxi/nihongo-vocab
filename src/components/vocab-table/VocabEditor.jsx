import { useState } from "react"
import { PART_OF_SPEECH } from "../../constants/partOfSpeech"
import { fieldValue, labels, supported, updateField } from "../../utils/vocabTable"
import { uploadMedia } from "../../services/upload.service"
import VocabDialog from "./VocabDialog"

const inputs = ["kanji", "hiragana", "katakana", "defaultScript", "romaji", "phoneticVi", "hanViet",
  "partOfSpeech", "meaning", "english", "example.jp", "example.vi", "audio", "image", "video.url",
  "video.public_id", "section", "topic", "order"]

export default function VocabEditor({ row, sou, busy, close, save, remove, error }) {
  const [draft, setDraft] = useState(row)
  const [uploading, setUploading] = useState(false)
  const [uploadError, setUploadError] = useState("")
  const update = (key, value) => setDraft(old => updateField(old, key, value))
  async function upload(event) {
    const file = event.target.files[0]
    if (!file) return
    setUploading(true)
    setUploadError("")
    try {
      const { url } = await uploadMedia(file)
      if (!url) throw new Error()
      update("image", url)
    } catch { setUploadError("Không thể tải ảnh lên. Hãy thử lại.") }
    finally { setUploading(false) }
  }
  const render = key => {
    const value = fieldValue(draft, key)
    const props = { value, onChange: e => update(key, e.target.value) }
    if (key === "defaultScript") return <select {...props} value={value || "hiragana"}>
      <option value="hiragana">Hiragana</option><option value="katakana">Katakana</option>
    </select>
    if (key === "partOfSpeech") return <select {...props} multiple={sou}
      value={sou ? value || [] : value} onChange={e => update(key, sou
        ? Array.from(e.target.selectedOptions, option => option.value) : e.target.value)}>
      {!sou && <option value="">Chưa chọn</option>}
      {PART_OF_SPEECH.map(p => <option key={p.key} value={p.key}>{p.label}</option>)}
      {sou && <option value="particle">Trợ từ</option>}
    </select>
    if (key === "order") return <input type="number" min="1" required={!!row.order}
      value={value} onChange={e => update(key, e.target.value ? Number(e.target.value) : "")} />
    if (key === "meaning" || key.startsWith("example.") || key === "notes")
      return <textarea {...props} rows={2} required={key === "meaning" || (sou && key === "example.jp" && !!draft.example?.vi)} />
    return <input {...props} required={sou && ["kanji", "hiragana"].includes(key)} />
  }
  const locked = busy || uploading
  return <VocabDialog title={row._new ? "Thêm từ vựng" : "Chỉnh sửa từ vựng"} close={close} busy={locked}>
    <form onSubmit={e => { e.preventDefault(); save(draft) }}>
      <fieldset disabled={locked} className="word-editor">
        {[...inputs, ...(sou ? ["notes"] : [])].filter(key => supported(key, sou)).map(key =>
          <label key={key}>{labels[key]}{render(key)}</label>)}
        <label>Tải ảnh lên<input type="file" accept="image/*" onChange={upload} /></label>
        {draft.image && <img src={draft.image} alt="Ảnh từ vựng" />}
        {sou && <p>Chỉnh sửa chỉ áp dụng cho ngày đang chọn. Khóa quản trị không được lưu.</p>}
      </fieldset>
      <footer>
        {(error || uploadError) && <p className="vocab-error" role="alert">{error || uploadError}</p>}
        {row._id && <button type="button" className="vocab-control word-delete" disabled={locked}
          onClick={() => remove(row)}>Xóa</button>}
        <button className="vocab-control" type="button" disabled={locked} onClick={close}>Hủy</button>
        <button className="vocab-control vocab-primary" disabled={locked}>{busy ? "Đang lưu…" : "Lưu"}</button>
      </footer>
    </form>
  </VocabDialog>
}
