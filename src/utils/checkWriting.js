import { writingTolerance as tolerance } from "./writingTolerance.js"
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)
const delta = (p, q) => ({ x: q.x - p.x, y: q.y - p.y })
const { steps } = tolerance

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
function cosine(a, b) {
  const u = delta(a[0], a[steps]),
    v = delta(b[0], b[steps])
  return (u.x * v.x + u.y * v.y) / (Math.hypot(u.x, u.y) * Math.hypot(v.x, v.y) || 1)
}
function compare(actual, reference) {
  const a = actual.points,
    b = reference.points
  let forward = 0,
    reverse = 0
  for (let i = 0; i <= steps; i++) {
    forward += distance(a[i], b[i])
    reverse += distance(a[i], b[steps - i])
  }
  // Match geometry independently from the direction of travel.
  const target = reverse < forward ? [...b].reverse() : b
  const cost = Math.min(forward, reverse) / (steps + 1)
  const endpoint = Math.max(distance(a[0], target[0]), distance(a[steps], target[steps]))
  let bend = 0
  for (let i = 1; i < steps; i++) {
    const offset = (p) => ({
      x: p[i].x - p[0].x - ((p[steps].x - p[0].x) * i) / steps,
      y: p[i].y - p[0].y - ((p[steps].y - p[0].y) * i) / steps,
    })
    bend = Math.max(bend, distance(offset(a), offset(target)))
  }
  const ratio = actual.length / reference.length
  const shape =
    ratio >= tolerance.lengthMin &&
    ratio <= tolerance.lengthMax &&
    cost < tolerance.mean &&
    endpoint < tolerance.endpoint &&
    bend < Math.min(tolerance.bend, tolerance.shortBend + reference.length * tolerance.curveFactor)
  const direction = forward < reverse && cosine(a, b) > tolerance.angleCos
  return { cost, shape, direction, ratio }
}

function retraced(prev, next) {
  const t = tolerance.retrace
  const gap = next.start - prev.end
  if (!Number.isFinite(gap) || gap < 0 || gap > t.gapMs || prev.best !== next.best) return false
  for (const stroke of [prev, next]) {
    const best = stroke.scores[stroke.best]
    if (
      best.cost > t.maxReferenceError ||
      !best.direction ||
      !best.shape ||
      stroke.scores.some((s, j) => j !== stroke.best && s.cost < best.cost + t.referenceMargin)
    )
      return false
  }
  const short = Math.min(prev.length, next.length)
  if (
    short < t.lengthRatio * Math.max(prev.length, next.length) ||
    cosine(prev.points, next.points) < t.cosine
  )
    return false
  const distances = prev.points.map((p, i) => distance(p, next.points[i]))
  return (
    Math.max(distances[0], distances[steps]) <= t.endpoint &&
    distances.filter((d) => d <= t.radius).length >= distances.length * t.overlap &&
    distances.reduce((sum, d) => sum + d, 0) / distances.length <=
      Math.min(t.mean, short * t.relativeDistance)
  )
}

// Minimum-cost one-to-one assignment. Competing strokes cannot both claim the same reference.
// A small penalty favors the expected order when two candidates are almost indistinguishable.
function assign(rows) {
  const n = rows.length
  const zeros = () => Array(n + 1).fill(0)
  const u = zeros(),
    v = zeros(),
    owner = zeros(),
    from = zeros()
  for (let i = 1; i <= n; i++) {
    owner[0] = i
    let j = 0
    const slack = zeros().fill(Infinity),
      used = zeros()
    do {
      used[j] = true
      const r = owner[j]
      let best = Infinity,
        k = 0
      for (let c = 1; c <= n; c++)
        if (!used[c]) {
          const cost =
            rows[r - 1].scores[c - 1].cost + (r === c ? 0 : tolerance.orderPenalty) - u[r] - v[c]
          if (cost < slack[c]) {
            slack[c] = cost
            from[c] = j
          }
          if (slack[c] < best) {
            best = slack[c]
            k = c
          }
        }
      for (let c = 0; c <= n; c++) {
        if (used[c]) {
          u[owner[c]] += best
          v[c] -= best
        } else slack[c] -= best
      }
      j = k
    } while (owner[j])
    do {
      const previous = from[j]
      owner[j] = owner[previous]
      j = previous
    } while (j)
  }
  const result = []
  for (let c = 1; c <= n; c++) result[owner[c] - 1] = c - 1
  return result
}

export function checkWriting(lines, reference) {
  if (!reference?.length) throw new Error("Thiếu mẫu KanjiVG.")
  const rawCount = lines.length
  const invalid = lines.some(
    (line) => line.length < 2 || line.some((p) => !Number.isFinite(p.x) || !Number.isFinite(p.y)),
  )
  const failed = {
    grade: "failed",
    order: false,
    direction: false,
    shape: false,
    rawCount,
    effectiveCount: rawCount,
    retraces: 0,
  }
  if (invalid || !rawCount) return { ...failed, message: "Chưa đủ dữ liệu nét. Hãy viết tiếp." }
  const expected = normalize(reference)
  const effective = []
  for (const [index, line] of normalize(lines).entries()) {
    const scores = expected.map((ref) => compare(line, ref))
    const best = scores.reduce((j, s, i) => (s.cost < scores[j].cost ? i : j), 0)
    const row = {
      ...line,
      index,
      scores,
      best,
      start: lines[index][0].t,
      end: lines[index].at(-1).t,
    }
    if (effective.length && retraced(effective.at(-1), row)) effective.pop()
    effective.push(row)
  }
  const effectiveCount = effective.length,
    retraces = rawCount - effectiveCount
  const counts = { rawCount, effectiveCount, retraces }
  const note = retraces ? "Đã nhận diện " + retraces + " lượt đồ lại. " : ""
  const extra = effectiveCount - expected.length
  // Ignore a small stray mark only when all target strokes can still be matched.
  if (extra > 0 && extra <= tolerance.extraCount) {
    const stray = effective.findIndex(
      (r) => r.length < tolerance.extraLength && r.scores[r.best].cost > tolerance.mean,
    )
    if (stray >= 0) effective.splice(stray, 1)
    else {
      const shortest = effective.reduce((a, b) => (a.length < b.length ? a : b))
      if (shortest.length < tolerance.extraLength) effective.splice(effective.indexOf(shortest), 1)
    }
  }
  if (effective.length !== expected.length)
    return {
      ...failed,
      ...counts,
      message:
        note +
        "Bạn viết " +
        effectiveCount +
        " nét, mẫu có " +
        expected.length +
        " nét. " +
        (extra < 0 ? "Hãy bổ sung nét còn thiếu." : "Kiểm tra lại các nét thừa."),
    }
  const ids = assign(effective)
  const matches = ids.map((id, i) => ({
    ...effective[i].scores[id],
    index: effective[i].index,
    position: i,
    id,
    order: i === id,
    major: expected[id].length >= tolerance.majorLength,
  }))
  const mean = matches.reduce((sum, m) => sum + m.cost, 0) / matches.length
  const order = matches.every((m) => m.order),
    direction = matches.every((m) => m.direction)
  const shape = matches.every((m) => m.shape) && mean < tolerance.overallGood && !extra
  const missing = matches.find(
    (m) => m.major && (m.cost > tolerance.majorError || m.ratio < tolerance.lengthMin / 2),
  )
  const poor = mean > tolerance.structureMean || !!missing
  const grade = poor ? "failed" : order && direction && shape && !retraces ? "good" : "improve"
  const issue =
    missing ??
    matches.find((m) => !m.order) ??
    matches.find((m) => !m.direction) ??
    matches.find((m) => !m.shape)
  let message = ""
  if (poor) message = "Cấu trúc khác mẫu khá nhiều. Hãy xem lại vị trí và độ dài các nét."
  else if (!order)
    message = "Kiểm tra thứ tự nét " + (issue.position + 1) + " và " + (issue.id + 1) + "."
  else if (!direction) message = "Chú ý hướng của nét " + (issue.id + 1) + "."
  else if (issue)
    message =
      "Nét " +
      (issue.id + 1) +
      (issue.ratio < tolerance.lengthMin
        ? " hơi ngắn."
        : issue.ratio > tolerance.lengthMax
          ? " hơi dài."
          : " cần chỉnh vị trí hoặc độ cong.")
  else if (extra) message = "Có một nét thừa nhỏ."
  else if (!shape) message = "Thử căn lại vị trí các nét theo mẫu."
  else message = "Hình dáng, hướng và thứ tự nét phù hợp."
  return {
    ...counts,
    grade,
    order,
    direction,
    shape: shape && !poor,
    message: note + message,
    index: issue?.index,
  }
}
