import { buildSync } from "esbuild"
import assert from "node:assert/strict"
import { createRequire } from "node:module"
import { resolve, join } from "node:path"
import { japaneseFonts, fontKey, defaultFont } from "../src/contexts/japaneseFont.js"
const { chromium, webkit } = createRequire(import.meta.url)(
  process.env.PLAYWRIGHT_PATH || "playwright-core",
)
const fixtures = buildSync({
  stdin: {
    loader: "jsx",
    resolveDir: process.cwd(),
    contents: `
    import {createRoot} from "react-dom/client"
    import FlashcardJapaneseText from "./src/components/flashcard/FlashcardJapaneseText"
    import KanjiText from "./src/components/flashcard/KanjiText"
    const area=document.createElement("div")
    area.id="font-check"
    area.style.width="80vw"
    document.body.append(area)
    createRoot(area).render(<><KanjiText text="勉強"/><FlashcardJapaneseText text="日本語" hiragana="にほんご"/></>)
  `,
  },
  jsx: "automatic",
  bundle: true,
  write: false,
  outfile: "check.js",
  define: { "process.env.NODE_ENV": '"production"' },
}).outputFiles
const root = resolve(process.argv[2] || "dist")
const origin = "http://localhost:5127"
const sample =
  "泊まる海洗う池注文漢字勉強注目泳ぐ湖日本語毎日休他忙情木林言話あいうえおカキクケコ。"
for (const engine of [chromium, webkit]) {
  const browser = await engine.launch(engine === chromium ? { channel: "chrome" } : {})
  try {
    const p = await browser.newPage()
    const errors = [],
      requests = []
    let block = false
    p.setDefaultTimeout(30000)
    p.on("pageerror", (e) => errors.push(e.message))
    await p.route("**/*", (r) => {
      const u = new URL(r.request().url())
      if (u.origin !== origin || u.pathname.startsWith("/api/")) return r.abort()
      if (u.pathname.endsWith(".woff2")) {
        requests.push(u.pathname)
        if (block) return r.abort()
      }
      const file = /^\/(assets|fonts|images)\/[a-zA-Z0-9_./-]+$/.test(u.pathname)
        ? u.pathname
        : "index.html"
      return r.fulfill({ path: join(root, file) })
    })
    await p.addInitScript(() => {
      localStorage.setItem("app:migrations:clear-legacy-storage:2026-12-24", "1")
      localStorage.setItem("seasonal:enabled", "false")
    })
    const section = p.locator('section[aria-labelledby="jp-font-heading"]')
    const status = section.locator("[role=status]")
    const goto = async () => {
      await p.goto(origin + "/settings")
      await section.waitFor()
    }
    await goto()
    console.log(engine.name(), await status.textContent())
    assert.ok(requests.every((url) => /-normal-(6|21)\.woff2$/.test(url)))
    const cdp = engine === chromium ? await p.context().newCDPSession(p) : null
    if (cdp) {
      await cdp.send("DOM.enable")
      await cdp.send("CSS.enable")
    }
    async function rendered(selector) {
      const { root } = await cdp.send("DOM.getDocument")
      const { nodeId } = await cdp.send("DOM.querySelector", { nodeId: root.nodeId, selector })
      return (await cdp.send("CSS.getPlatformFontsForNode", { nodeId })).fonts
    }
    await p.evaluate((sample) => {
      const el = document.createElement("div")
      el.innerHTML =
        '<span id="vi">Tiếng Việt English 🔊</span><span id="jp">' +
        sample +
        '</span><b id="bold">' +
        sample +
        '</b><ruby>泊<rt>と</rt></ruby><span id="rad">氵亻忄木言</span>'
      document.body.append(el)
    }, sample)
    await p.addStyleTag({ content: fixtures.find((f) => f.path.endsWith(".css")).text })
    await p.addScriptTag({ content: fixtures.find((f) => f.path.endsWith(".js")).text })
    const word = p.locator("#font-check .flashcard-jp-fit > span:last-child .flashcard-jp-word")
    await word.waitFor()
    await p.waitForFunction(
      () =>
        [...document.fonts].filter((f) => f.family.endsWith("-sample") && f.status === "loaded")
          .length === 8,
    )
    if (cdp)
      for (let i = 2; i <= 5; i++) {
        const sampleFonts = await rendered(
          '[aria-labelledby="jp-font-heading"] button:nth-child(' + i + ") .font-japanese",
        )
        assert.ok(sampleFonts.length && sampleFonts.every((f) => f.isCustomFont))
      }
    const initial = cdp && (await rendered("#vi"))
    if (cdp)
      console.log("UD", await rendered("#jp"), await rendered("#bold"), await rendered("#rad"))
    for (const font of japaneseFonts) {
      await section.getByRole("button", { name: new RegExp(font.name) }).click()
      if (font.local)
        await status.filter({ hasText: /Đang hiển thị bằng|không truy cập được/ }).waitFor()
      else await status.filter({ hasText: "Đang hiển thị bằng" }).waitFor()
      await p.evaluate(async () => {
        document.body.getBoundingClientRect()
        await document.fonts.ready
      })
      assert.equal(await p.evaluate((key) => localStorage.getItem(key), fontKey), font.id)
      if (cdp && !font.local) {
        assert.deepEqual(await rendered("#vi"), initial)
        const actual = await rendered("#jp")
        console.log(font.name, actual[0].familyName, await rendered("#rad"))
        for (const id of ["#jp", "#bold", "ruby rt", "#rad"]) {
          const fonts = await rendered(id)
          assert.ok(fonts.length && fonts.every((f) => f.isCustomFont), JSON.stringify(fonts))
        }
      }
      for (const [width, height] of [
        [375, 812],
        [768, 1024],
        [1440, 900],
      ]) {
        await p.setViewportSize({ width, height })
        await p.evaluate(
          () =>
            new Promise((resolve) =>
              requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
            ),
        )
        assert.ok(
          await word.evaluate(
            (el) => el.offsetWidth <= el.closest(".flashcard-jp-fit").clientWidth + 1,
          ),
        )
        assert.ok((await word.locator("rt").count()) > 0)
        const size = await p
          .locator("#font-check [lang=ja]")
          .first()
          .evaluate((el) => parseFloat(getComputedStyle(el).fontSize))
        if (width === 768) assert.ok(size >= 90, String(size))
        for (const mode of ["light", "dark"]) {
          await p.evaluate((mode) => (document.documentElement.dataset.theme = mode), mode)
          assert.ok(await section.evaluate((el) => el.scrollWidth <= el.clientWidth + 1))
        }
      }
    }
    if (cdp && process.env.JP_SCREEN) {
      await p.evaluate((fonts) => {
        const sheet = document.createElement("div")
        sheet.id = "sheet"
        sheet.style.cssText =
          "background:white;color:black;font-size:38px;line-height:1.65;width:1020px;padding:18px"
        for (const font of fonts) {
          const row = document.createElement("p")
          row.style.setProperty("--font-japanese", font.family)
          row.className = "font-japanese"
          row.textContent = "泊 海 洗 池 注 泳 湖 休 忙 木 言 あ ア " + font.name
          sheet.append(row)
        }
        document.body.append(sheet)
      }, japaneseFonts)
      await p.locator("#sheet").screenshot({ path: "node_modules/.cache/jp-samples.png" })
      await p.setViewportSize({ width: 375, height: 812 })
      await p.waitForFunction(
        () => document.querySelector("aside").getBoundingClientRect().right <= 0,
      )
      await section.screenshot({ path: "node_modules/.cache/jp-mobile.png" })
    }
    await p.reload()
    await status.filter({ hasText: "BIZ UDPGothic" }).waitFor()
    await p.goto(origin + "/grammar/history")
    assert.equal(
      await p.evaluate(() => document.documentElement.dataset.japaneseFont),
      "biz-udp-gothic",
    )
    await goto()
    await section.getByText("Khôi phục font mặc định").click()
    assert.equal(await p.evaluate((key) => localStorage.getItem(key), fontKey), defaultFont)
    await p.evaluate((key) => localStorage.setItem(key, "missing"), fontKey)
    await p.reload()
    await section.waitFor()
    assert.equal(await p.evaluate(() => document.documentElement.dataset.japaneseFont), defaultFont)
    block = true
    await section.getByRole("button", { name: /Noto Sans JP/ }).click()
    await status.filter({ hasText: "Không tải được" }).waitFor()
    block = false
    await section.getByRole("button", { name: /Noto Sans JP/ }).click()
    await status.filter({ hasText: "Đang hiển thị bằng" }).waitFor()
    await p.addInitScript(() => {
      const SystemFontFace = window.FontFace
      window.FontFace = class extends SystemFontFace {
        constructor(family, src, opts) {
          super(family, src.startsWith("local(") ? 'local("Missing-MinNa-UD-12345")' : src, opts)
        }
      }
    })
    await p.reload()
    await section.getByText("Khôi phục font mặc định").click()
    await status.filter({ hasText: "không truy cập được" }).waitFor()
    assert.deepEqual(errors, [])
    console.log(engine.name(), "passed")
  } finally {
    await browser.close()
  }
}
