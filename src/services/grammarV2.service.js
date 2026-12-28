import axios from "axios"
import api from "./api"
import { storage, valid } from "./grammarV2.cache"

// The shared response interceptor discards ETag and HTTP status.
const client = axios.create({
  baseURL: api.defaults.baseURL.replace(/\/$/, "") + "/grammar/v2/",
  timeout: api.defaults.timeout,
})
const cache = storage(client.defaults.baseURL)
export const watch = cache.watch,
  stale = cache.peek,
  hydrate = cache.hydrate
const pending = new Map()
let version = stale("version")?.body.data.version || ""
let checked = 0
export function activate(next) {
  version = next
}
export function cached(path) {
  const entry = stale(path)
  if (path === "version" || entry?.body.version === version) return entry
}
function reset() {
  for (const job of pending.values()) job.controller.abort()
  pending.clear()
  cache.reset()
  version = ""
  checked = 0
}
const clearKey = "grammar:v2:clear"
if (typeof window !== "undefined")
  window.addEventListener("storage", (e) => {
    if (e.key === clearKey && e.newValue) reset()
  })
export async function clearGrammarCache() {
  reset()
  try {
    localStorage.setItem(clearKey, String(Date.now()))
    localStorage.removeItem(clearKey)
  } finally {
    await cache.clear()
  }
}
async function fetchPath(path, signal) {
  const prev = stale(path)
  const conditional = path === "version" || path === "index"
  const etag = conditional && typeof prev?.etag === "string" && prev.etag
  const request = (headers) =>
    client.get(path, { signal, headers, validateStatus: (s) => s === 200 || s === 304 })
  let response
  try {
    response = await request(etag ? { "If-None-Match": etag } : {})
  } catch (error) {
    if (!etag || error.response || signal.aborted || globalThis.navigator?.onLine === false)
      throw error
    response = await request({})
  }
  if (signal.aborted) throw new axios.CanceledError()
  const unchanged = response.status === 304
  const body = unchanged && etag ? prev.body : response.data
  if ((unchanged && !etag) || !valid(path, body)) throw new Error("Invalid grammar response")
  if (path === "version") {
    checked = Date.now()
    activate(body.data.version)
  } else if (version && body.version !== version) {
    throw Object.assign(new Error("Version changed"), { status: 503 })
  }
  const tag = response.headers?.etag || (unchanged ? etag : undefined)
  const same = unchanged || JSON.stringify(prev?.body) === JSON.stringify(body)
  const result = same ? prev.body : body
  if (!same || prev.etag !== tag || (path === "index" && !prev.time))
    cache.save(path, { body: result, etag: tag })
  else if (path === "index") prev.time = Date.now()
  return result
}
export function subscribe(path, force = false) {
  const hit = cached(path)
  if (hit && !force && path !== "version" && (path !== "index" || Date.now() - hit.time < 15000))
    return { promise: Promise.resolve(hit.body), release() {} }
  let job = pending.get(path)
  if (job?.version && job.version !== version && path !== "version") {
    job.controller.abort()
    pending.delete(path)
    job = null
  }
  if (!job) {
    const controller = new AbortController()
    job = {
      version,
      controller,
      count: 0,
      promise: fetchPath(path, controller.signal).finally(() => {
        if (pending.get(path) === job) pending.delete(path)
      }),
    }
    pending.set(path, job)
  }
  job.count++
  return {
    promise: job.promise,
    release() {
      job.count--
      // Navigation can reuse an in-flight page. Only abandon obsolete searches.
      if (!/^(suggest|search)\?/.test(path)) return
      queueMicrotask(() => {
        if (!job.count && pending.get(path) === job) {
          pending.delete(path)
          job.controller.abort()
        }
      })
    },
  }
}
export const recentlyChecked = () => checked > 0 && Date.now() - checked < 15000
