import { readdirSync, readFileSync, writeFileSync, mkdirSync } from "node:fs"
import { join } from "node:path"

// Extract base glyphs only from KanjiVG r20260714. No markup is shipped or injected.
const dir = process.argv[2]
const out = "public/kanjivg"
const chunks = new Map()
let count = 0
for (const file of readdirSync(dir).sort()) {
  if (!/^[a-f0-9]{5}\.svg$/.test(file)) continue
  const char = String.fromCodePoint(parseInt(file, 16))
  if (!/^\p{Script=Han}$/u.test(char)) continue
  const svg = readFileSync(join(dir, file), "utf8")
  const paths = [...svg.matchAll(/<path\b[^>]*\bid="kvg:[a-f0-9]+-s(\d+)"[^>]*\sd="([^"]+)"/g)]
  if (
    !paths.length ||
    paths.length !== (svg.match(/<path\b/g) || []).length ||
    paths.some(
      ([, n, d], i) => Number(n) !== i + 1 || !/^[Mm][\d\s.,CcSsQqTtLlHhVvZzEe+-]+$/.test(d),
    )
  ) {
    console.warn("Skipped", file)
    continue
  }
  const key = file.slice(0, 3)
  if (!chunks.has(key)) chunks.set(key, {})
  chunks.get(key)[char] = paths.map((m) => m[2])
  count++
}
mkdirSync(out, { recursive: true })
const credit =
  "KanjiVG r20260714 © Ulrich Apel https://kanjivg.tagaini.net/ · ordered paths extracted from SVG · CC BY-SA 3.0 https://creativecommons.org/licenses/by-sa/3.0/"
for (const [key, glyphs] of chunks)
  writeFileSync(join(out, key + ".json"), JSON.stringify({ credit, glyphs }))
console.log(count, "glyphs in", chunks.size, "chunks")
