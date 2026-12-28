const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)
const delta = (p, q) => ({ x: q.x - p.x, y: q.y - p.y })
const steps = 24

// Equal arc-length intervals remove the dependence on pointer sampling rate.
function resample(line) {
  const lengths = [0]
  for (let i = 1; i < line.length; i++)
    lengths.push(lengths[i - 1] + distance(line[i - 1], line[i]))
  const length = lengths.at(-1)
  let j = 1
  const points = Array.from({ length: steps + 1 }, (_, i) => {
    if (!length) return line[0]
    const target = (length * i) / steps
    while (j < line.length - 1 && lengths[j] < target) j++
    const t = (target - lengths[j - 1]) / (lengths[j] - lengths[j - 1] || 1)
    const a = line[j - 1],
      b = line[j]
    return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }
  })
  return { length, points }
}

// One translation and uniform scale for the whole character preserve relative stroke positions.
function normalize(lines) {
  let left = Infinity,
    top = Infinity,
    right = -Infinity,
    bottom = -Infinity
  for (const line of lines)
    for (const { x, y } of line) {
      left = Math.min(left, x)
      right = Math.max(right, x)
      top = Math.min(top, y)
      bottom = Math.max(bottom, y)
    }
  const size = Math.max(right - left, bottom - top) || 1
  return lines.map((line) =>
    resample(
      line.map(({ x, y }) => ({
        x: (x - (left + right) / 2) / size,
        y: (y - (top + bottom) / 2) / size,
      })),
    ),
  )
}

function compare(actual, reference) {
  const a = actual.points,
    b = reference.points
  let forward = 0,
    reverse = 0,
    bend = 0
  for (let i = 0; i <= steps; i++) {
    forward += distance(a[i], b[i])
    reverse += distance(a[i], b[steps - i])
    // Compare the interior against the chord, independently of endpoint displacement.
    const offset = (points) => {
      const u = delta(points[0], points[i]),
        v = delta(points[0], points[steps])
      return { x: u.x - (v.x * i) / steps, y: u.y - (v.y * i) / steps }
    }
    bend = Math.max(bend, distance(offset(a), offset(b)))
  }
  const error = forward / (steps + 1)
  const cost = Math.min(forward, reverse) / (steps + 1)
  const start = distance(a[0], b[0]),
    end = distance(a[steps], b[steps])
  const u = delta(a[0], a[steps]),
    v = delta(b[0], b[steps])
  const direction = forward < reverse && u.x * v.x + u.y * v.y > 0
  const ratio = actual.length / reference.length
  const shape =
    ratio > 0.5 &&
    ratio < 1.65 &&
    error < 0.115 &&
    start < 0.16 &&
    end < 0.16 &&
    bend < Math.min(0.145, 0.045 + reference.length * 0.2)
  return { cost, direction, shape }
}

export function checkWriting(lines, reference) {
  if (!reference?.length) throw new Error("Thiếu mẫu KanjiVG.")
  if (lines.length !== reference.length || lines.some((line) => line.length < 2)) {
    return {
      grade: "failed",
      order: false,
      direction: false,
      shape: false,
      message:
        lines.length !== reference.length
          ? "Bạn viết " + lines.length + " nét, mẫu có " + reference.length + " nét."
          : "Có nét quá ngắn. Hãy viết lại.",
    }
  }
  const expected = normalize(reference)
  const matches = normalize(lines).map((line, i) => {
    const scores = expected.map((ref) => compare(line, ref))
    const best = scores.reduce((a, b) => (a.cost < b.cost ? a : b))
    return {
      ...scores[i],
      order: scores[i].cost <= best.cost + 0.018,
      nearest: scores.indexOf(best),
    }
  })
  const order = matches.every((m) => m.order)
  const direction = matches.every((m) => m.direction)
  const shape = matches.every((m) => m.shape)
  const grade = !order ? "failed" : direction && shape ? "good" : "improve"
  const issue = !order ? "order" : !direction ? "direction" : "shape"
  const index = matches.findIndex((m) => !m[issue])
  const message = !order
    ? "Nét " +
      (index + 1) +
      " gần với nét " +
      (matches[index].nearest + 1) +
      " của mẫu. Kiểm tra thứ tự."
    : !direction
      ? "Kiểm tra hướng của nét " + (index + 1) + "."
      : !shape
        ? "Kiểm tra vị trí, độ dài và độ cong của nét " + (index + 1) + "."
        : "Đúng thứ tự, hướng và hình dạng tương đối."
  return { grade, order, direction, shape, message, index }
}
