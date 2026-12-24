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
