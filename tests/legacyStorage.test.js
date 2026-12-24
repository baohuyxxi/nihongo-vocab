import { loadConfigFromFile } from "vite"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import test from "node:test"
import { runInNewContext } from "node:vm"
import { getReviewSession, saveReviewSession, getReviewConfig } from "../src/utils/reviewStorage.js"

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8")
const { config } = await loadConfigFromFile({ mode: "production", command: "build" })
const plugin = config.plugins.find(item => item.name === "pre-render-theme")
const script = plugin.transformIndexHtml(html).match(/<script id="legacy-storage-migration">([^]*?)<\/script>/)[1]
const flag = "app:migrations:clear-legacy-storage:2026-12-24"

function boot(window, iso = "2026-12-24T01:00:00Z") {
  const warnings = []
  runInNewContext(script, {
    window: Object.assign(window, { matchMedia: () => ({ matches: false }) }),
    document: { documentElement: window.root = { dataset: {}, style: {} } },
    Date: class extends Date { constructor() { super(iso) } },
    console: { warn: message => warnings.push(message) } })
  return warnings.length
}

function storage(entries = {}) {
  const data = new Map(Object.entries(entries))
  return {
    data,
    getItem: key => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value),
    clear: () => data.clear(),
  }
}

test("cleanup precedes theme and app startup and preserves a new review on reload", t => {
  assert.ok(html.indexOf("legacy-storage-migration") < html.indexOf('type="module"'))
  const localStorage = storage({
    reviewConfig: '{"mode":"typing"}',
    reviewSessionData: '{"reviewId":"stale"}',
    n3ReviewSessionData: '{"sessionId":"old"}',
    "nihongo-vocab-theme": "dark",
    unknown: "legacy",
  })
  globalThis.localStorage = localStorage
  t.after(() => { delete globalThis.localStorage })
  assert.equal(boot({ localStorage }), 0)
  assert.deepEqual([...localStorage.data.keys()], ["nihongo-vocab-theme:before-christmas", flag])
  assert.equal(getReviewSession(), null)
  assert.equal(getReviewConfig(), null)
  const fresh = { reviewId: "fresh", session: { mode: "typing", questions: [] } }
  saveReviewSession(fresh)
  assert.equal(boot({ localStorage }), 0)
  assert.deepEqual(getReviewSession(), fresh)
})

test("empty origin is marked and any existing flag value prevents clearing", () => {
  const localStorage = storage()
  boot({ localStorage })
  assert.ok(localStorage.data.has(flag))
  localStorage.setItem(flag, "")
  localStorage.setItem("preference", "keep")
  boot({ localStorage })
  assert.equal(localStorage.getItem("preference"), "keep")
})

test("blocked storage, failed reads, clears or writes do not crash startup or mark failure as success", () => {
  const fail = () => { throw Error("blocked") }
  assert.equal(boot({ get localStorage() { return fail() } }), 1)
  for (const method of ["getItem", "clear", "setItem"]) {
    const localStorage = storage({ old: "data" })
    localStorage[method] = fail
    assert.equal(boot({ localStorage }), 1)
    assert.equal(localStorage.data.has(flag), false)
    assert.equal(localStorage.data.has("old"), method !== "setItem")
  }
})

test("Christmas default expires at Vietnam midnight and explicit choices win", () => {
  const key = "nihongo-vocab-theme"
  const window = { localStorage: storage({ [key]: "light" }) }
  boot(window)
  assert.equal(window.root.dataset.theme, "dark")
  boot(window, "2026-12-30T17:00:00Z")
  assert.equal(window.root.dataset.theme, "light")
  window.localStorage.setItem(key, "system")
  boot(window)
  assert.equal(window.root.dataset.theme, "light")
})
