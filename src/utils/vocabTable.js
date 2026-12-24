import { YASASHI_CHAPTERS } from "../constants/yasashiN3.js"
import { SOU_MATOME_WEEKS } from "../constants/souMatomeN3.js"
import { PART_OF_SPEECH } from "../constants/partOfSpeech.js"

export const visibilityKey = "vocabTable:visibleFields:v1"
export const books = {
  minna: "Minna no Nihongo",
  mimi_kara: "Mimi Kara Oboeru N3",
  yasashi: "Yasashi Sensei – Từ vựng N3",
  sou_matome: "Sou Matome Kanji N3",
}
export const labels = {
  kana: "Hiragana / Katakana", kanji: "Kanji", romaji: "Romaji", phoneticVi: "Phiên âm tiếng Việt",
  hanViet: "Hán Việt", partOfSpeech: "Từ loại", meaning: "Nghĩa tiếng Việt", english: "Tiếng Anh",
  "example.jp": "Câu ví dụ tiếng Nhật", "example.vi": "Dịch nghĩa ví dụ", image: "Hình ảnh",
  hiragana: "Hiragana", katakana: "Katakana", defaultScript: "Kiểu chữ mặc định",
  audio: "Audio", "video.url": "Video", "video.public_id": "ID video", topic: "Chủ đề",
  section: "Mục", order: "Thứ tự", notes: "Ghi chú",
}
export const groups = [
  ["Thông tin tiếng Nhật", ["kana", "kanji", "romaji", "phoneticVi", "hanViet"]],
  ["Thông tin từ vựng", ["partOfSpeech", "meaning", "english"]],
  ["Thông tin bổ sung", ["example.jp", "example.vi", "image"]],
]
export const fields = groups.flatMap(([, keys]) => keys)
export const supported = (key, sou) => !sou || !["phoneticVi", "english", "defaultScript", "video.url", "video.public_id", "section", "order"].includes(key)
export function visibility(raw) {
  return Object.fromEntries(fields.map(key => [key, typeof raw?.[key] === "boolean" ? raw[key] : true]))
}

export function tableScope(params) {
  const num = (key, max) => {
    const n = Number(params.get(key))
    return Number.isInteger(n) && n >= 1 && n <= max ? n : 1
  }
  const source = params.get("source") || (params.has("unit") ? "mimi_kara" : "minna")
  if (source === "yasashi") {
    const chapter = num("chapter", YASASHI_CHAPTERS.length)
    return { source, chapter, lesson: num("lesson", YASASHI_CHAPTERS[chapter - 1].items.length) }
  }
  if (source === "sou_matome") {
    const week = num("week", SOU_MATOME_WEEKS.length)
    return { source, week, day: num("day", SOU_MATOME_WEEKS[week - 1].items.length) }
  }
  if (source === "mimi_kara") return { source, lesson: num(params.has("unit") ? "unit" : "lesson", 12) }
  const topic = params.get("topic")
  return topic ? { source: "minna", topic } : { source: "minna", lesson: num("lesson", 50) }
}

export function blankWord(scope, rows) {
  const position = scope.source === "sou_matome" ? {} : scope.topic ? { source: "custom", topic: scope.topic } :
    { ...scope, order: rows.reduce((max, r) => Math.max(max, r.order || 0), 0) + 1 }
  return { ...position, meaning: "", hiragana: "", katakana: "", kanji: "", _new: true, _dirty: true }
}

export function fieldValue(row, key) {
  if (key === "kana") return row[row.defaultScript] || row.hiragana || row.katakana || ""
  return key.split(".").reduce((current, part) => current?.[part], row) ?? ""
}

export function updateField(row, key, value) {
  const [parent, child] = key.split(".")
  if (child) return { ...row, [parent]: { ...row[parent], [child]: value } }
  return { ...row, [key]: value }
}

export function displayValue(row, key) {
  const value = fieldValue(row, key)
  if (key === "partOfSpeech") return [value].flat().map(v => PART_OF_SPEECH.find(p => p.key === v)?.label || (v === "particle" ? "Trợ từ" : v)).join(", ")
  if (key === "kana") return [...new Set([value, row.hiragana, row.katakana].filter(Boolean))].join(" / ")
  return value
}

export function wordPayload(row, sou = false) {
  const data = Object.fromEntries(Object.entries(row).filter(([key]) =>
    key === "_id" || (!key.startsWith("_") && !["createdAt", "updatedAt", "unit", "n3Topic", "n3Order"].includes(key))))
  if (data.partOfSpeech === "") data.partOfSpeech = null
  if (data.order === "") delete data.order
  if (sou) {
    data.word = row.kanji
    delete data.kanji
    data.examples = row.example?.jp || row.example?.vi
      ? [row.example, ...(row.examples || []).slice(1)] : (row.examples || []).slice(1)
    delete data.example
  }
  return data
}

export function souRows(entries) {
  const words = new Map()
  for (const entry of entries) {
    for (const word of entry.vocabularyIds || []) {
      if (word?._id) words.set(word._id, { ...word, kanji: word.word, example: word.examples?.[0] })
    }
  }
  return [...words.values()]
}

// Leave room for the Sou Matome envelope below Express's 100 KiB JSON limit.
export function wordBatches(rows, sou = false, maxBytes = 90 * 1024) {
  const encoder = new TextEncoder()
  const batches = []
  let size = 2
  for (const row of rows) {
    const word = wordPayload(row, sou)
    const bytes = encoder.encode(JSON.stringify(word)).length + 1
    if (bytes + 2 > maxBytes) throw new Error("Một từ quá lớn để lưu. Hãy dùng đường dẫn cho tệp đa phương tiện.")
    if (!batches.length || size + bytes > maxBytes) {
      batches.push({ rows: [], payload: [] })
      size = 2
    }
    const batch = batches.at(-1)
    batch.rows.push(row)
    batch.payload.push(word)
    size += bytes
  }
  return batches
}
