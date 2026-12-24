import axios from "axios"
import api from "./api"
import { read, write } from "../pages/Grammar/model"

// The shared response interceptor discards ETag and HTTP status.
const client = axios.create({
  baseURL: api.defaults.baseURL.replace(/\/$/, "") + "/grammar/v2/",
  timeout: api.defaults.timeout,
})
const pending = new Map(),
  memory = new Map()
const prefix = "cache:" + client.defaults.baseURL
let version = ""
export const mismatch = () => Object.assign(new Error("Version changed"), { status: 503 })
export function cached(path) {
  const entry =
    memory.get(path) ??
    (["version", "index", "stats", "curricula"].includes(path) ? read(prefix + path, null) : null)
  const body = entry?.body
  if (!body?.success) return
  if (path === "version")
    return body.data?.schemaVersion === 2 && typeof body.data.version === "string" ? entry : undefined
  if (path === "stats" && (!Array.isArray(body.data?.categories) || !body.data?.levels)) return
  if (
    path === "curricula" &&
    (!Array.isArray(body.data) || body.data.some((x) => !x?.key || typeof x.title !== "string"))
  )
    return
  if (
    path === "index" &&
    (!Array.isArray(body.data) ||
      body.data.some(
        (x) =>
          !x?.key ||
          !x.terms ||
          !x.pattern ||
          !Object.values(x.terms).every(
            (list) => Array.isArray(list) && list.every((term) => typeof term === "string"),
          ),
      ))
  )
    return
  if (body.version === version) return entry
}
export function activate(next) {
  if (next !== version) {
    memory.clear()
    version = next
  }
}
async function fetchPath(path, signal) {
  const prev = cached(path)
  const conditional = path === "index" || path === "version"
  const headers = conditional && prev?.etag ? { "If-None-Match": prev.etag } : {}
  const request = (headers) =>
    client.get(path, { signal, headers, validateStatus: (s) => s === 200 || s === 304 })
  let response
  try {
    response = await request(headers)
  } catch (error) {
    if (!headers["If-None-Match"] || error.response || signal.aborted) throw error
    response = await request({})
  }
  const body = response.status === 304 ? prev?.body : response.data
  if (
    !body?.success ||
    body.data == null ||
    (path === "version" && (!body.data.version || body.data.schemaVersion !== 2))
  )
    throw new Error("Invalid response")
  if (path !== "version" && body.version !== version) throw mismatch()
  if (signal.aborted) throw new DOMException("Cancelled", "AbortError")
  const entry = { body, etag: response.status === 304 ? prev.etag : response.headers.etag }
  if (conditional || path === "stats" || path === "curricula") write(prefix + path, entry)
  if (!path.startsWith("suggest?")) {
    if (memory.size >= 100) memory.delete(memory.keys().next().value)
    memory.set(path, entry)
  }
  return body
}
export function subscribe(path, force = false) {
  const hit = cached(path)
  if (hit && !force && path !== "version" && (path !== "index" || memory.has(path)))
    return { promise: Promise.resolve(hit.body), release() {} }
  const id = version + "|" + path
  let job = pending.get(id)
  if (!job) {
    const controller = new AbortController()
    job = {
      controller,
      count: 0,
      promise: fetchPath(path, controller.signal).finally(() => {
        if (pending.get(id) === job) pending.delete(id)
      }),
    }
    pending.set(id, job)
  }
  job.count++
  return {
    promise: job.promise,
    release() {
      job.count--
      queueMicrotask(() => {
        if (!job.count && pending.get(id) === job) {
          pending.delete(id)
          job.controller.abort()
        }
      })
    },
  }
}
