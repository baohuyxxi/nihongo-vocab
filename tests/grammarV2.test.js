import test from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import {
  bookUrl,
  filters,
  query,
  pageOf,
  segmentsOf,
  normalize,
  read,
  write,
} from "../src/pages/Grammar/model.js"
const examples = JSON.parse(
  readFileSync(new URL("../docs/grammar/GRAMMAR_API_EXAMPLES.json", import.meta.url)),
)
test("stable lesson keys, filters and pagination", () => {
  assert.equal(bookUrl("new", "w1-d2"), "/grammar/curricula/new/w1-d2")
  const p = new URLSearchParams("lesson=c2-l3&book=new&book=other&page=1000000&junk=1")
  assert.deepEqual(filters(p), { book: "new", lesson: "c2-l3" })
  assert.equal(pageOf(p), 1)
  assert.equal(query({ q: "は", lesson: "", mode: null }), "q=%E3%81%AF")
})
test("highlight preserves original text and readings, including fallback", () => {
  for (const member of examples["comparisons/recent"].data.members) {
    const ex = member.examples[0]
    const parts = segmentsOf(ex)
    assert.equal(parts.map((p) => p.text).join(""), ex.jp)
    assert.equal(
      parts.map((p) => (p.right > p.left ? p.text.slice(p.left, p.right) : "")).join(""),
      ex.grammarHighlight || "",
    )
    assert.equal(parts.find((p) => p.text === "閉")?.reading, ex.segments ? "し" : undefined)
  }
  assert.equal(
    segmentsOf({ jp: "日本語", segments: [{ text: "日", reading: "ひ" }] })[0].reading,
    undefined,
  )
})
test("saved terms preserve Japanese voicing", () => {
  assert.equal(normalize("Vừa mới Đō"), "vuamoidou")
  assert.equal(normalize("ガ"), "が")
  assert.equal(normalize("Tính từ đuôi い"), examples.index.data[0].terms.meaning[0])
})
test("isolated storage and corrupt data", () => {
  const data = new Map([
    ["grammar_cache", "untouched"],
    ["grammar:v2:saved", "{"],
  ])
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: { getItem: (k) => data.get(k), setItem: (k, v) => data.set(k, v) },
  })
  assert.deepEqual(read("saved", []), [])
  write("saved", ["sou.look", "sou.report"])
  write("history", [])
  assert.deepEqual(read("saved", []), ["sou.look", "sou.report"])
  assert.equal(data.get("grammar_cache"), "untouched")
})
