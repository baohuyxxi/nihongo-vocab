const chunks = new Map()

export async function loadStrokes(char) {
  if (!/^\p{Script=Han}$/u.test(char)) return null
  const key = char.codePointAt(0).toString(16).padStart(5, "0").slice(0, 3)
  if (!chunks.has(key)) {
    chunks.set(
      key,
      fetch("/kanjivg/" + key + ".json")
        .then(async (response) => {
          if (response.status === 404) return {}
          if (!response.ok) throw new Error("Không tải được dữ liệu nét.")
          const { glyphs } = await response.json()
          if (!glyphs) throw new Error("Dữ liệu nét không hợp lệ.")
          return glyphs
        })
        .catch((error) => {
          chunks.delete(key)
          throw error
        }),
    )
  }
  const paths = (await chunks.get(key))[char]
  if (!Array.isArray(paths) || !paths.length) return null
  return paths.map((d) => {
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path")
    path.setAttribute("d", d)
    const length = path.getTotalLength()
    if (!(length > 0)) throw new Error("Không đọc được đường nét.")
    const points = Array.from({ length: 65 }, (_, i) => {
      const { x, y } = path.getPointAtLength((length * i) / 64)
      return { x, y }
    })
    return { d, points }
  })
}
