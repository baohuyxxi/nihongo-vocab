import { Buffer } from "node:buffer"
import { test } from "node:test"
import assert from "node:assert/strict"
import { build } from "esbuild"
import { readFileSync } from "node:fs"
import axios from "axios"

test("cache, ETag, concurrent subscribers, cancellation and version mismatch", async (t) => {
  const fixtures = JSON.parse(
    readFileSync(new URL("../docs/grammar/GRAMMAR_API_EXAMPLES.json", import.meta.url)),
  )
  const store = new Map()
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: {
      getItem: (k) => store.get(k),
      setItem: (k, v) => store.set(k, v),
      get length() {
        return store.size
      },
      key: (i) => [...store.keys()][i],
      removeItem: (k) => store.delete(k),
    },
  })
  const received = []
  const adapter = axios.defaults.adapter
  t.after(() => {
    axios.defaults.adapter = adapter
  })
  axios.defaults.adapter = (config) => respond(config)
  let respond = async (config) => {
    received.push(config.url)
    const hit = config.headers.get("If-None-Match") === config.url
    return {
      status: hit ? 304 : 200,
      data: hit ? "" : fixtures[config.url],
      headers: { etag: config.url },
      config,
    }
  }
  const result = await build({
    entryPoints: ["src/services/grammarV2.service.js"],
    bundle: true,
    write: false,
    format: "esm",
    external: ["axios"],
    define: { "import.meta.env": "{}" },
  })
  const source = result.outputFiles[0].text.replaceAll(
    '"axios"',
    JSON.stringify(import.meta.resolve("axios")),
  )
  const { subscribe, activate, cached, stale, clearGrammarCache } = await import(
    "data:text/javascript;base64," + Buffer.from(source).toString("base64")
  )
  const a = subscribe("version"),
    b = subscribe("version")
  a.release()
  const v = (await b.promise).data.version
  activate(v)
  assert.equal(received.length, 1)
  assert.equal((await subscribe("version").promise).data.version, v)
  await subscribe("index").promise
  assert.deepEqual((await subscribe("index", true).promise).data, fixtures.index.data)
  const path = "items/tokoro.after"
  await subscribe(path).promise
  await subscribe(path).promise
  assert.equal(received.filter((x) => x === path).length, 1)
  const valid = stale(path)
  const original = respond
  respond = async () => ({
    status: 200,
    data: { success: true, version: v, data: { key: "tokoro.after", examples: [null] } },
  })
  await assert.rejects(subscribe(path, true).promise, /Invalid grammar/)
  assert.equal(stale(path), valid)
  respond = original
  activate("next")
  assert.equal(cached(path), undefined)
  assert.equal(cached("index"), undefined)
  await assert.rejects(subscribe(path).promise, { status: 503 })
  assert.equal(stale(path), valid)
  respond = () => Promise.reject(new Error("offline"))
  await assert.rejects(subscribe("version").promise, /offline/)
  assert.equal(cached("version").body.data.version, v)
  respond = (config) =>
    new Promise((_, reject) =>
      config.signal.addEventListener("abort", () => reject(new Error("abort"))),
    )
  const job = subscribe("suggest?q=は")
  job.release()
  await assert.rejects(job.promise, axios.isCancel)
  store.set("grammar:v2:saved", "[]")
  store.set("review-session", "keep")
  await clearGrammarCache()
  assert.equal(stale(path), undefined)
  assert.equal(stale("version"), undefined)
  assert.deepEqual([...store.keys()], ["grammar:v2:saved", "review-session"])
  store.set("grammar:v2:cache:http://localhost:5000/api/grammar/v2/version", "{")
  assert.equal(stale("version"), undefined)
})
