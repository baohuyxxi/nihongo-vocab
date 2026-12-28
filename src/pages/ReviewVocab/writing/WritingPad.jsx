import { useRef } from "react"

function ink(points) {
  const [start, ...rest] = points
  let d = "M" + start.x + " " + start.y
  for (let i = 0; i < rest.length - 1; i++) {
    const a = rest[i],
      b = rest[i + 1]
    d += " Q" + a.x + " " + a.y + " " + (a.x + b.x) / 2 + " " + (a.y + b.y) / 2
  }
  const last = points.at(-1)
  return d + " L" + last.x + " " + last.y
}

export default function WritingPad({
  lines,
  add,
  strokes,
  model,
  guide,
  animation,
  locked,
  highlight,
}) {
  const pen = useRef(null)
  const live = useRef(null)
  function append(event) {
    const stroke = pen.current
    if (!stroke || event.pointerId !== stroke.id) return
    const { left, top, width } = stroke.rect
    const samples = event.nativeEvent.getCoalescedEvents?.() || []
    for (const e of [...samples, event]) {
      const clamp = (n) => Math.min(109, Math.max(0, (n * 109) / width))
      const point = { t: e.timeStamp, x: clamp(e.clientX - left), y: clamp(e.clientY - top) }
      const prev = stroke.points.at(-1)
      if (!prev || Math.hypot(point.x - prev.x, point.y - prev.y) > 0.2) stroke.points.push(point)
    }
    live.current.setAttribute("d", ink(stroke.points))
  }
  function start(event) {
    if (locked || pen.current || event.button !== 0 || !event.isPrimary) return
    event.preventDefault()
    event.currentTarget.setPointerCapture(event.pointerId)
    pen.current = {
      id: event.pointerId,
      points: [],
      rect: event.currentTarget.getBoundingClientRect(),
    }
    append(event)
  }
  function end(event) {
    if (pen.current?.id !== event.pointerId) return
    if (event.type === "pointerup") {
      append(event)
      if (!locked && pen.current.points.length > 1) add(pen.current.points)
    }
    live.current.removeAttribute("d")
    pen.current = null
  }
  return (
    <svg
      viewBox="0 0 109 109"
      className="writing-pad"
      aria-label="Ô luyện viết Kanji"
      onPointerDown={start}
      onPointerMove={append}
      onPointerUp={end}
      onPointerCancel={end}
      onLostPointerCapture={end}
    >
      <path
        d="M0 54.5H109 M54.5 0V109 M0 0L109 109 M109 0L0 109"
        stroke="currentColor"
        strokeWidth=".3"
        strokeDasharray="2 2"
        opacity=".18"
      />
      <g fill="none" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
        {(model || guide) &&
          strokes?.map(({ d }, i) => (
            <path key={i} d={d} stroke="currentColor" opacity={model ? ".19" : ".09"} />
          ))}
        {animation > 0 && (
          <g key={animation}>
            {strokes?.map(({ d }, i) => (
              <path
                key={i}
                className="writing-demo"
                d={d}
                pathLength="1"
                stroke="var(--color-accent)"
                style={{ animationDelay: i * 0.75 + "s" }}
              />
            ))}
          </g>
        )}
        {lines.map((line, i) => (
          <path key={i} d={ink(line)} stroke={highlight === i ? "#ef4444" : "currentColor"} />
        ))}
        <path ref={live} stroke="currentColor" />
      </g>
      {guide &&
        strokes?.map(({ points }, i) => {
          const a = points[0],
            b = points[12]
          const angle = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI
          return (
            <g key={i} transform={"translate(" + a.x + " " + a.y + ")"}>
              <path
                transform={"rotate(" + angle + ")"}
                d="M4 -1.6L7 0L4 1.6Z"
                fill="var(--color-accent)"
              />
              <circle r="3.1" fill="var(--color-accent)" />
              <text textAnchor="middle" y="1.35" fontSize="4" fill="white">
                {i + 1}
              </text>
            </g>
          )
        })}
    </svg>
  )
}
