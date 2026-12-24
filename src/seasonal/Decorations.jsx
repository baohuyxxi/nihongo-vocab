export function SantaHat() {
  return (
    <svg aria-hidden="true" className="pointer-events-none absolute -top-2 -left-1 h-5 w-6 -rotate-12" viewBox="0 0 36 28">
      <path fill="#cd293d" d="M3 21Q6 2 17 2Q26 0 32 14L24 11L28 21Z" />
      <path fill="#971935" d="M17 18L22 7L28 20Z" />
      <g fill="#fff" stroke="#ccdae4">
        <circle cx="31" cy="14" r="4"/>
        <rect x="1" y="18" width="29" height="8" rx="4"/>
      </g>
    </svg>
  )
}

export function Lights({ small = false }) {
  const count = small ? 3 : 10
  return (
    <div className="festive-lights" aria-hidden="true">
      {Array.from({ length: count }, (_, i) => (
        <i key={i} style={{
          top: Math.sin(Math.PI * (i + 0.5) / count) * 4,
          color: ["#ffbe4a", "#f96c65", "#4dd9ae", "#ffd681"][i % 4],
          animationDelay: -i * 0.7 + "s",
        }} />
      ))}
    </div>
  )
}
