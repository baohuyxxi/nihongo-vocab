import test from "node:test"
import assert from "node:assert/strict"
import { checkWriting } from "./checkWriting.js"

const segment = (x, y, X, Y, t = 0) => [
  { x, y, t },
  { x: X, y: Y, t: t + 220 },
]
const lines = [segment(0, 20, 100, 20), segment(0, 23, 100, 23, 300), segment(50, 0, 50, 100, 600)]
test("parallel and crossing strokes keep independent targets", () => {
  assert.equal(checkWriting(lines, lines).grade, "good")
  const reversed = [...lines]
  reversed[1] = [...lines[1]].reverse()
  const result = checkWriting(reversed, lines)
  assert.equal(result.retraces, 0)
  assert.equal(result.grade, "improve")
  assert.equal(result.direction, false)
  assert.equal(result.shape, true)
})
test("a small stray mark is advisory and raw undo history stays intact", () => {
  const raw = [lines[0], segment(2, 20, 5, 21, 240), ...lines.slice(1)]
  const original = structuredClone(raw)
  assert.equal(checkWriting(raw, lines).grade, "improve")
  assert.deepEqual(raw, original)
})
test("a missing or displaced major stroke cannot pass by matching the count", () => {
  assert.equal(checkWriting(lines.slice(1), lines).grade, "failed")
  const wrong = [lines[0], lines[1], segment(0, 0, 0, 100)]
  assert.equal(checkWriting(wrong, lines).grade, "failed")
})
test("retrace requires evidence of time, overlap and direction", () => {
  const sample = [segment(0, 0, 100, 0), segment(50, 0, 50, 100, 900)]
  const repeat = segment(0, 1, 100, 1, 300)
  const result = checkWriting([sample[0], repeat, sample[1]], sample)
  assert.equal(result.grade, "improve")
  assert.equal(result.effectiveCount, 2)
  assert.equal(result.rawCount, 3)
  for (const other of [
    segment(0, 1, 100, 1, 4000),
    segment(100, 1, 0, 1, 300),
    segment(0, 0, 50, 100, 300),
    repeat.map(({ x, y }) => ({ x, y })),
  ]) {
    assert.equal(checkWriting([sample[0], other, sample[1]], sample).retraces, 0)
  }
})
