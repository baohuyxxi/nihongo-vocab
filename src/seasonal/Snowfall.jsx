import { useEffect, useState } from "react"
import { Snowflake } from "lucide-react"

function particles(count) {
  return Array.from({ length: count }, (_, i) => {
    const random = Math.random
    const crystal = i % 6 === 0
    const size = crystal ? 9 + random() * 7 : 2 + random() * 4
    const seconds = 12 + random() * 18
    return (
      <span key={i} style={{
        left: random() * 100 + "%",
        opacity: 0.22 + random() * 0.38,
        animationDuration: seconds + "s",
        animationDelay: -random() * seconds + "s",
        "--drift": (random() - 0.5) * 180 + "px",
        "--wind": 12 + random() * 32 + "px",
        "--period": 3 + random() * 5 + "s",
      }}>
        {crystal ? <Snowflake size={size} /> : <i style={{ width: size, height: size }} />}
      </span>
    )
  })
}

export default function Snowfall({ compact = false }) {
  const [flakes, setFlakes] = useState(null)
  useEffect(() => {
    const queries = ["(prefers-reduced-motion: reduce)", "(max-width: 600px)", "(max-width: 1100px)"]
      .map(query => window.matchMedia(query))
    function update() {
      const count = compact ? 16 : queries[1].matches ? 20 : queries[2].matches ? 34 : 60
      setFlakes(document.hidden || queries[0].matches ? null : particles(count))
    }
    update()
    queries.forEach(query => query.addEventListener("change", update))
    document.addEventListener("visibilitychange", update)
    return () => {
      queries.forEach(query => query.removeEventListener("change", update))
      document.removeEventListener("visibilitychange", update)
    }
  }, [compact])
  return flakes && <div aria-hidden="true" className={compact ? "snow-field compact" : "snow-field"}>{flakes}</div>
}
