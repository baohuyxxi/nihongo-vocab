import { mkdtempSync, rmSync } from "node:fs"
import { join } from "node:path"
import { tmpdir } from "node:os"
import { createRequire } from "node:module"
import assert from "node:assert/strict"
import { buildSync } from "esbuild"
const require = createRequire(import.meta.url)
const { chromium } = require(process.env.PLAYWRIGHT_PATH || "playwright-core")
const fixture = require("../docs/grammar/GRAMMAR_API_EXAMPLES.json")
const delay = (n) => new Promise((r) => setTimeout(r, n))
// Exercise the real routes with deterministic HTTP fixtures in an isolated browser context.
const { outputFiles } = buildSync({
  stdin: {
    contents: `
import {createRoot} from 'react-dom/client'
import {BrowserRouter,Routes,Route} from 'react-router-dom'
import Grammar from './src/pages/Grammar/index'
import Footer from './src/pages/Settings/SettingsFooter'
import {JapaneseTtsContext} from './src/tts/JapaneseTtsContext'
window.start=performance.now()
createRoot(document.getElementById('root')).render(<JapaneseTtsContext.Provider value={{}}><BrowserRouter><Routes><Route path="/grammar/*" element={<Grammar/>}/><Route path="/settings" element={<Footer/>}/></Routes></BrowserRouter></JapaneseTtsContext.Provider>)`,
    loader: "jsx",
    resolveDir: process.cwd(),
  },
  jsx: "automatic",
  bundle: true,
  define: { "import.meta.env": '{"BUILD_TIME":0}', "process.env.NODE_ENV": '"production"' },
  write: false,
  outfile: "bundle.js",
})

const profile = mkdtempSync(join(tmpdir(), "grammar-swr-"))
const launch = () =>
  chromium.launchPersistentContext(profile, { channel: "chrome", headless: true })
let browser = await launch()
try {
  let p
  const calls = [],
    errors = []
  let fail = false,
    next = false

  const origin = "http://localhost:5000"
  const route = async (r) => {
    const url = new URL(r.request().url())
    const asset = outputFiles.find((file) => file.path.endsWith(url.pathname.slice(1)))
    if (asset)
      return r.fulfill({
        contentType: url.pathname.endsWith(".js") ? "application/javascript" : "text/css",
        body: asset.text,
      })
    if (!url.pathname.startsWith("/api/"))
      return r.fulfill({
        contentType: "text/html",
        body: '<meta charset="utf-8"><link rel="stylesheet" href="/bundle.css"><div id="root"></div><script src="/bundle.js"></script>',
      })
    const key = url.pathname.split("/v2/")[1]
    calls.push(key)
    if (key === "search") assert.equal(url.searchParams.get("mode"), "sentence")
    await delay(150)
    if (fail === "offline") return r.abort()
    if (fail) return r.fulfill({ status: 500 })
    const data = structuredClone(
      fixture[key] || fixture[Object.keys(fixture).find((k) => k.startsWith(key + "?"))],
    )
    if (!data) return r.fulfill({ status: 404 })
    if (next) {
      if (key === "version") data.data.version = "v3"
      else data.version = "v3"
      if (key === "curricula") data.data.push({ title: "N3 New", key: "n3", total: 7 })
    }
    const etag = '"' + key + next + '"'
    if (r.request().headers()["if-none-match"] === etag)
      return r.fulfill({ status: 304, headers: { etag } })
    return r.fulfill({ json: data, headers: { etag } })
  }
  async function openPage() {
    p = await browser.newPage()
    p.setDefaultTimeout(6500)
    p.on("pageerror", (e) => errors.push(e.message))
    await p.route("**/*", route)
  }
  await openPage()
  await p.addInitScript(() => {
    new MutationObserver(() => {
      if (!window.elapsed && document.querySelector(".g-book"))
        window.elapsed = performance.now() - window.start
    }).observe(document, { childList: true, subtree: true })
  })
  const visit = async (path, sel) => {
    await p.goto(origin + path)
    await p.waitForSelector(sel)
  }
  const bytes = () =>
    p.evaluate(async () => {
      let entries = Object.entries(localStorage).filter(([k]) => k.startsWith("grammar:v2:cache:"))
      for (const { name } of await indexedDB.databases()) {
        const db = await new Promise((resolve) => {
          const req = indexedDB.open(name)
          req.onsuccess = () => resolve(req.result)
        })
        for (const k of db.objectStoreNames) {
          const store = db.transaction(k).objectStore(k)
          const get = (req) => new Promise((resolve) => (req.onsuccess = () => resolve(req.result)))
          const [keys, values] = await Promise.all([get(store.getAllKeys()), get(store.getAll())])
          entries.push(...keys.map((k, i) => [k, JSON.stringify(values[i])]))
        }
        db.close()
      }
      return new Blob(entries.flat()).size
    })
  for (let i = 0; i < 2; i++) {
    if (i === 0) await visit("/grammar", ".g-book")
    else {
      await p.reload()
      await p.waitForSelector(".g-book")
    }
    await delay(350)
    console.log(i, await p.evaluate(() => window.elapsed), calls.splice(0), await bytes())
  }
  for (let i = 0; i < 2; i++) {
    for (const path of ["compare", "history", "saved", "search", "compare"])
      await p.locator('nav a[href="/grammar/' + path + '"]').click()
    await p.waitForSelector('a[href="/grammar/compare/evidence"]')
    console.log("tabs", calls.splice(0))
  }
  await visit("/grammar/items/tokoro.after", "article")
  await delay(300)
  console.log("detail bytes", await bytes())

  for (const [width, height, path, sel] of [
    [375, 812, "items/tokoro.after", "article"],
    [768, 1024, "curricula/minna-2/46", "article"],
    [1024, 768, "compare/recent", "article"],
  ]) {
    await p.addInitScript(() => {
      document.addEventListener("DOMContentLoaded", () => {
        document.documentElement.dataset.theme = innerWidth >= 768 ? "dark" : "light"
      })
    })
    await p.setViewportSize({ width, height })
    await visit("/grammar/" + path, sel)
    assert.ok(
      await p.locator(".gv").evaluate((e) => e.scrollWidth - e.clientWidth <= 1),
      String(width),
    )
  }
  await browser.close()
  browser = await launch()
  await openPage()
  fail = "offline"
  await visit("/grammar/items/tokoro.after", "article")
  await delay(400)
  assert.equal(await p.locator("article").count(), 1)
  fail = true
  await visit("/grammar/compare/recent", "article")
  await delay(400)
  assert.ok(await p.locator("article").count())
  fail = false
  await visit("/grammar", ".g-book")
  await delay(300)
  calls.splice(0)
  const input = p.locator(".g-search input")
  for (const v of ["n", "na", "nakereba"]) await input.fill(v)
  await p.waitForSelector("[role=option]")
  assert.equal(calls.filter((x) => x === "suggest").length, 1)
  await input.fill("ikeiyoushi")
  await p.locator("[role=option]").filter({ hasText: "Aい＋N" }).waitFor()
  await input.press("Escape")
  await input.fill("表示")
  next = true
  await p.evaluate(() => window.dispatchEvent(new Event("online")))
  await p.getByText("N3 New").waitFor()
  assert.equal(await input.inputValue(), "表示")
  await p.evaluate(async () => {
    const db = await new Promise((resolve) => {
      const req = indexedDB.open("grammar:v2:cache")
      req.onsuccess = () => resolve(req.result)
    })
    const tx = db.transaction("resources", "readwrite")
    const store = tx.objectStore("resources")
    const keys = store.getAllKeys()
    keys.onsuccess = () =>
      store.put(
        { body: { success: true, data: null } },
        keys.result.find((k) => k.endsWith("items/tokoro.after")),
      )
    await new Promise((resolve) => (tx.oncomplete = resolve))
    db.close()
  })
  calls.splice(0)
  await visit("/grammar/items/tokoro.after", "article")
  assert.ok(calls.includes("items/tokoro.after"))
  await visit("/grammar/search?q=test&mode=sentence", "article")
  assert.ok(calls.includes("search"))
  fail = true
  await p.reload()
  await p.waitForSelector("article")
  fail = false
  console.log("corrupt + sentence passed")
  await p.evaluate(() => {
    localStorage.setItem("grammar:v2:saved", '["adj.i"]')
    localStorage.setItem("review", "keep")
  })
  await visit("/settings", "footer")
  await p.locator("footer>button").click()
  await p.locator("dialog button").last().click()
  await p.locator("dialog").waitFor({ state: "hidden" })
  assert.equal(await bytes(), 0)
  assert.deepEqual(
    await p.evaluate(() => [localStorage.review, localStorage["grammar:v2:saved"]]),
    ["keep", '["adj.i"]'],
  )
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  rmSync(profile, { recursive: true, force: true })
}
