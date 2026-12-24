import { createRequire } from "node:module"
import assert from "node:assert/strict"
import { mkdirSync } from "node:fs"
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || "playwright-core")
const browser = await chromium.launch({ channel: "chrome" })
const base = process.env.GRAMMAR_URL || "http://127.0.0.1:5187/grammar"
const dir = "docs/grammar/screens"
mkdirSync(dir, { recursive: true })
try {
  const p = await browser.newPage()
  p.setDefaultTimeout(8000)
  const errors = []
  p.on("pageerror", (e) => errors.push(e.message))
  p.on("requestfailed", (r) => console.log("failed", r.url(), r.failure()))
  await p.addInitScript(() => {
    localStorage.setItem("app:migrations:clear-legacy-storage:2026-12-24", "1")
    localStorage.setItem("seasonal:enabled", "false")
  })
  async function visit(path, selector) {
    await p.goto(base + path)
    await p.waitForSelector(".gv " + selector).catch(async (e) => {
      console.log((await p.locator("body").innerText()).slice(-400))
      throw e
    })
    const overflow = await p.locator(".gv").evaluate((el) => el.scrollWidth - el.clientWidth)
    assert.ok(overflow <= 1, path + " overflow " + overflow)
  }
  for (const [width, height, path, selector, theme] of [
    [1440, 900, "", ".g-book", "light"],
    [375, 812, "/items/tokoro.after", "ruby", "light"],
    [768, 1024, "/curricula/minna-2/46", "article", "dark"],
    [1024, 768, "/compare/evidence", "article", "dark"],
  ]) {
    await p.setViewportSize({ width, height })
    await p.addInitScript(() =>
      localStorage.setItem(
        "nihongo-vocab-theme",
        innerWidth === 768 || innerWidth === 1024 ? "dark" : "light",
      ),
    )
    await visit(path, selector)
    assert.equal(await p.locator("html").getAttribute("data-theme"), theme)
    console.log(width, theme)
    await p.screenshot({ path: dir + "/" + width + ".png" })
  }
  await visit("", ".g-book")
  const input = p.locator(".g-search input")
  await input.dispatchEvent("compositionstart")
  await input.fill("な")
  await input.press("Enter")
  assert.equal(p.url(), base)
  await input.dispatchEvent("compositionend")
  await input.fill("nakereba")
  await p.waitForSelector("[role=option]")
  await input.press("ArrowDown")
  await input.press("Enter")
  await p.waitForURL("**/items/must")
  await visit("/items/tokoro.after", "ruby")
  assert.equal(
    await p.locator(".g-example mark").evaluateAll((ms) =>
      ms
        .map((m) => m.innerText)
        .join("")
        .replace("し", ""),
    ),
    "閉めたところです",
  )
  await p.click('.gv [aria-label="Lưu mẫu"]')
  await visit("/saved", "article")
  await p.click('.gv [aria-label="Bỏ lưu"]')
  await p.getByText("Chưa lưu mẫu nào.").waitFor()
  await visit("/history", ".g-line")
  await p.getByText("Xóa lịch sử ngữ pháp").click()
  await visit("/search?book=minna-2&lesson=46", "article")
  assert.equal(await p.locator(".gv article").count(), 5)
  await p.click(".gv article a")
  await p.goBack()
  await p.waitForSelector(".gv article")
  await p.goForward()
  await p.waitForSelector(".g-example")
  await visit("/items/missing", "[role=alert]")
  for (const q of [
    "ところ",
    "たところ",
    "nakereba",
    "vừa mới",
    "vua moi",
    "phai lam",
    "Bài 46",
    "は",
    "食べなければなりません",
    "日本語が話せるようになりました",
    "雨が降りそうです",
    "雨が降るそうです",
  ]) {
    const mode = q.includes("です") || q.includes("ました") || q.startsWith("食") ? "sentence" : "auto"
    const next = p.waitForResponse((r) => r.url().includes("/grammar/v2/search?"))
    await input.fill(q)
    await p.selectOption('[aria-label="Chế độ tìm"]', mode)
    await input.press("Enter")
    const response = await next
    assert.equal(new URL(response.url()).searchParams.get("mode"), mode)
    const json = await response.json()
    console.log(q, json.total, json.data[0]?.key)
    await p.waitForSelector(".gv article")
    assert.equal(
      await p.locator(".gv article a").first().getAttribute("href"),
      "/grammar/items/" + json.data[0].key,
    )
  }
  for (const n of [1, 25, 26, 46, 50])
    await visit("/curricula/minna-" + (n < 26 ? 1 : 2) + "/" + n, "article")
  await visit("/compare/recent", ".g-example")
  assert.equal(await p.locator(".g-example").count(), 2)
  await visit("/search?category=chia+thể", "article")
  await p.locator(".gv article a").first().click()
  await p.waitForSelector(".gv table")
  await visit("/search?jlpt=N5&page=2", "article")
  assert.equal(await p.locator(".gv article").count(), 20)
  await p.selectOption(".gv select[aria-label=JLPT]", "N4")
  await p.waitForURL("**/search?jlpt=N4")
  await visit("/search?q=zzzzzzzzzzzz", "[role=status]")
  await p.getByText("Không có kết quả.").first().waitFor()
  await visit("/search?q=ところ", "article")
  await input.fill("a".repeat(251))
  await p.waitForSelector(".gv [role=alert]")
  await input.fill("nakereba")
  await p.waitForSelector("[role=option]")
  await input.press("Escape")
  assert.equal(await p.locator("[role=option]").count(), 0)
  await visit("/items/teiru.state", ".g-meta a")
  assert.ok((await p.locator(".g-meta a").count()) >= 3)
  await visit("/search?q=nakereba&mode=keyword", "article")
  await visit("/search?q=は&mode=exact", "article")
  await p.route("**/grammar/v2/suggest?*", async (route) => {
    if (route.request().url().includes("nakereba"))
      await new Promise((resolve) => setTimeout(resolve, 900))
    await route.continue()
  })
  const first = p.waitForRequest("**/suggest?q=nakereba*")
  await input.fill("nakereba")
  await first
  await input.fill("ところ")
  await p.waitForSelector("[role=option]")
  await p.waitForTimeout(950)
  assert.ok((await p.locator("[role=option]").first().textContent()).includes("ところ"))
  await p.setViewportSize({ width: 375, height: 812 })
  await visit("/compare/if", "article")
  await visit("/search?book=minna-2&lesson=46", "article")
  await p.screenshot({ path: dir + "/filters.png" })
  await p.route("**/grammar/v2/**", (route) => route.abort())
  await visit("", ".g-book")
  await p.waitForSelector(".gv [role=alert]")
  await p.unroute("**/grammar/v2/**")
  await p.route("**/api/**", (route) =>
    route.request().method() === "GET" ? route.continue() : route.abort(),
  )
  for (const path of ["/vocabulary", "/kanji-worksheet", "/kaiwa", "/settings"]) {
    await p.goto(new URL(path, base).href)
    await p.waitForFunction(() => document.querySelector("main")?.innerText.trim().length > 25)
    console.log(path, (await p.locator("main.app-main").innerText()).slice(0, 40))
  }
  assert.deepEqual(errors, [])
  console.log("Browser OK")
} finally {
  await browser.close()
}
