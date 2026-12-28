export const fontKey = "nihongo-vocab-japanese-font"
export const defaultFont = "ud-kyokasho"

// Only Japanese glyphs may take precedence over the app's existing UI font.
const unicodeRange = [
  "U+2E80-2FDF",
  "U+3000-303F",
  "U+3040-30FF",
  "U+31F0-31FF",
  "U+3400-4DBF",
  "U+4E00-9FFF",
  "U+F900-FAFF",
  "U+FF01-FF60",
  "U+FF61-FF9F",
  "U+1B000-1B16F",
  "U+20000-323AF",
].join(", ")

function webFace(name, fileWeight, weight = fileWeight, suffix = "") {
  const file = "/fonts/japanese/" + name + "-japanese-" + fileWeight + "-normal" + suffix + ".woff2"
  return { source: 'url("' + file + '") format("woff2")', weight: String(weight) }
}

// Fontsource's compact Japanese file omits these standalone radicals.
// Register the matching split files only for the code points they supply.
function webFaces(name, fileWeight, weight = fileWeight) {
  return [
    webFace(name, fileWeight, weight),
    ...[
      ["70", "U+4EBB"],
      ["80", "U+5FC4"],
      ["87", "U+6C35"],
    ].map(([part, range]) => ({
      ...webFace(name, fileWeight, weight, "-" + part),
      range,
    })),
  ]
}

function localFace(style, weight) {
  const names = ["N", "NK", "NP"].flatMap((variant) => [
    "UD Digi Kyokasho " + variant + "-" + style,
    "UDDigiKyokasho" + variant + "-" + style,
    "UD デジタル 教科書体 " + variant + "-" + style,
  ])
  return { source: names.map((name) => 'local("' + name + '")').join(", "), weight }
}

export const japaneseFonts = [
  {
    id: defaultFont,
    name: "UD Digi Kyokasho",
    japanese: "UDデジタル教科書体",
    description: "Chữ giáo khoa, nét gần với chữ viết tay",
    local: true,
    faces: [localFace("R", "400"), localFace("B", "700")],
  },
  {
    id: "noto-sans-jp",
    name: "Noto Sans JP",
    japanese: "ゴシック体",
    description: "Không chân, hiện đại và rõ nét",
    faces: webFaces("noto-sans-jp", "wght", "100 900"),
  },
  {
    id: "noto-serif-jp",
    name: "Noto Serif JP",
    japanese: "明朝体",
    description: "Nét thanh đậm như sách in",
    faces: webFaces("noto-serif-jp", "wght", "200 900"),
  },
  {
    id: "klee-one",
    name: "Klee One",
    japanese: "クレー",
    description: "Chữ viết tay mềm mại",
    faces: [...webFaces("klee-one", 400), ...webFaces("klee-one", 600)],
  },
  {
    id: "biz-udp-gothic",
    name: "BIZ UDPGothic",
    japanese: "BIZ UDPゴシック",
    description: "Nét thoáng, dễ phân biệt từng chữ",
    faces: [...webFaces("biz-udpgothic", 400), ...webFaces("biz-udpgothic", 700)],
  },
].map((font) => ({ ...font, family: "Minna-" + font.id }))

export function resolveFont(id) {
  return japaneseFonts.find((font) => font.id === id) ?? japaneseFonts[0]
}

const subscribers = new Set()
const loads = new Map()
let snapshot = { selected: defaultFont, statuses: {}, samples: {}, saved: true }
export const getFontState = () => snapshot
export function subscribeFont(listener) {
  subscribers.add(listener)
  return () => subscribers.delete(listener)
}

function update(change) {
  snapshot = { ...snapshot, ...change }
  subscribers.forEach((listener) => listener())
}

function setStatus(font, status) {
  update({ statuses: { ...snapshot.statuses, [font.id]: status } })
}

// Small Fontsource splits for the Settings cards. Keep them separate from
// the full family so a successful sample cannot mask a failed selection.
export function loadFontSamples() {
  for (const font of japaneseFonts) {
    if (loads.has(font.id)) continue
    if (font.local) {
      load(font)
      continue
    }
    const family = font.family + "-sample"
    if (loads.has(family)) continue
    const task = Promise.all(
      [
        ["6", "U+6D77"],
        ["21", "U+6CCA"],
      ].map(async ([part, range]) => {
        const source = font.faces[0].source.replace(".woff2", "-" + part + ".woff2")
        return new FontFace(family, source, { unicodeRange: range, display: "swap" }).load()
      }),
    )
      .then((faces) => {
        for (const face of faces) document.fonts.add(face)
        update({ samples: { ...snapshot.samples, [font.id]: family } })
      })
      .catch(() => loads.delete(family))
    loads.set(family, task)
  }
}

async function register(font) {
  const faces = font.faces.map(
    ({ source, weight, range }) =>
      new FontFace(font.family, source, {
        weight,
        unicodeRange: range ?? unicodeRange,
        display: "swap",
      }),
  )
  // Verify a real regular face. A successful CSS fallback is not evidence of availability.
  await faces[0].load()
  for (const face of faces) document.fonts.add(face)
  for (const face of faces.slice(1)) {
    // Supplemental glyphs and secondary weights load only when the browser needs them.
    face.loaded.catch(() => setStatus(font, "partial"))
  }
}

function load(font) {
  if (loads.has(font.id)) return
  setStatus(font, "loading")
  const task = register(font)
    .then(() => {
      setStatus(font, "ready")
      if (snapshot.selected === font.id) window.dispatchEvent(new Event("japanese-font-change"))
    })
    .catch(() => {
      loads.delete(font.id)
      setStatus(font, "failed")
    })
  loads.set(font.id, task)
}

function apply(id, saved = true) {
  const font = resolveFont(id)
  const root = document.documentElement
  root.dataset.japaneseFont = font.id
  root.style.setProperty("--font-japanese", '"' + font.family + '"')
  update({ selected: font.id, saved })
  load(font)
  window.dispatchEvent(new Event("japanese-font-change"))
}

export function chooseFont(id) {
  const font = resolveFont(id)
  try {
    localStorage.setItem(fontKey, font.id)
  } catch {
    apply(font.id, false)
    return
  }
  apply(font.id)
}

export function initializeJapaneseFont() {
  let id
  try {
    id = localStorage.getItem(fontKey)
  } catch {
    // Private browsing can disable storage.
  }
  apply(id)
  window.addEventListener("storage", (event) => {
    if (event.key === fontKey || event.key === null) apply(event.newValue)
  })
}
