export const encode = encodeURIComponent
export const itemUrl = (key) => "/grammar/items/" + encode(key)
export const bookUrl = (book, node) =>
  "/grammar/curricula/" + encode(book) + (node ? "/" + encode(node) : "")
export const searchUrl = (params) => "/grammar/search?" + query(params)
export function query(params) {
  return new URLSearchParams(
    Object.entries(params).filter(([, v]) => v != null && String(v).trim()),
  ).toString()
}
export function filters(params) {
  return Object.fromEntries(
    ["jlpt", "category", "book", "lesson", "group"]
      .map((k) => [k, params.get(k)?.trim()])
      .filter(([, v]) => v),
  )
}
export function pageOf(params) {
  const page = Number(params.get("page"))
  return Number.isInteger(page) && page > 0 && page <= 999999 ? page : 1
}
export function normalize(text) {
  return text
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 96))
    .replaceAll("đ", "d")
    .replaceAll("ō", "ou")
    .replaceAll("ū", "uu")
    .normalize("NFD")
    .replace(/([a-z])\p{M}+/gu, "$1")
    .normalize("NFC")
    .replace(/[^\p{L}\p{N}]/gu, "")
}
export function segmentsOf({ jp, segments, grammarHighlight }) {
  const parts = segments?.map((s) => s.text).join("") === jp ? segments : [{ text: jp }]
  const start = grammarHighlight ? jp.indexOf(grammarHighlight) : -1
  const end = start < 0 ? -1 : start + grammarHighlight.length
  let offset = 0
  return parts.map(({ text, reading }) => {
    const left = Math.max(0, start - offset),
      right = Math.min(text.length, end - offset)
    offset += text.length
    return { text, reading, left, right }
  })
}
export function read(key, fallback) {
  try {
    const value = JSON.parse(localStorage.getItem("grammar:v2:" + key))
    if (key === "history")
      return Array.isArray(value)
        ? value.filter(
            (h) =>
              typeof h?.title === "string" &&
              typeof h.url === "string" &&
              h.url.startsWith("/grammar/") &&
              Number.isFinite(h.time),
          )
        : []
    if (Array.isArray(fallback))
      return Array.isArray(value) ? value.filter((x) => typeof x === "string") : []
    return value && typeof value === "object" ? value : fallback
  } catch {
    return fallback
  }
}
export function write(key, value) {
  try {
    localStorage.setItem("grammar:v2:" + key, JSON.stringify(value))
    return true
  } catch {
    return false
  }
}
