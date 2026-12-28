import { read, write } from "../pages/Grammar/model"

const string = (x) => typeof x === "string"
const id = (x) => string(x) && !!x.trim()
const list = (xs, check) => Array.isArray(xs) && xs.every(check)
const strings = (xs) => list(xs, string)
const named = (x) => id(x?.key) && string(x.title)
const summary = (x) => id(x?.key) && string(x.pattern) && string(x.meaning)
const optionalText = (x) => x == null || string(x)
const preview = (x) =>
  summary(x) &&
  optionalText(x.jlpt) &&
  optionalText(x.groupKey) &&
  strings(x.categories) &&
  list(x.locations, (l) => id(l?.book) && id(l.node))
const group = (x) => named(x) && string(x.contrast) && strings(x.members)
const article = (x) =>
  summary(x) &&
  strings(x.categories) &&
  (!x.locations || preview(x)) &&
  strings(x.formations) &&
  strings(x.notes) &&
  optionalText(x.explanation) &&
  optionalText(x.romaji) &&
  strings(x.aliases) &&
  strings(x.keywords) &&
  list(x.rows, (r) => string(r?.label) && string(r.form)) &&
  list(
    x.examples,
    (e) =>
      string(e?.jp) &&
      optionalText(e.vi) &&
      optionalText(e.hiragana) &&
      (!e.segments || list(e.segments, (s) => string(s?.text) && optionalText(s.reading))),
  ) &&
  ["related", "requires", "siblings", "comparisons"].every(
    (k) =>
      x[k] == null ||
      list(
        x[k],
        (r) =>
          id(r) ||
          (id(r?.key) &&
            optionalText(r.title) &&
            optionalText(r.pattern) &&
            optionalText(r.meaning)),
      ),
  )

export function valid(path, body) {
  if (body?.success !== true) return false
  const x = body.data
  if (path === "version") return x?.schemaVersion === 2 && id(x.version)
  if (!id(body.version)) return false
  if (path === "stats")
    return (
      strings(x?.categories) &&
      x.levels &&
      typeof x.levels === "object" &&
      !Array.isArray(x.levels) &&
      Object.values(x.levels).every(Number.isInteger)
    )
  if (path === "curricula") return list(x, (b) => named(b) && Number.isInteger(b.total))
  if (path === "comparisons") return list(x, group)
  if (path === "index")
    return list(
      x,
      (r) =>
        preview(r) && r.terms && strings(r.terms.pattern) && Object.values(r.terms).every(strings),
    )
  if (/^(items|search|suggest)\?/.test(path))
    return (
      Number.isInteger(body.page) &&
      body.page > 0 &&
      Number.isInteger(body.limit) &&
      body.limit > 0 &&
      Number.isInteger(body.total) &&
      body.total >= 0 &&
      list(x, path.startsWith("suggest?") ? summary : preview) &&
      x.length <= body.total
    )
  if (!id(x?.key) || encodeURIComponent(x.key) !== path.split("/")[1]) return false
  if (path.startsWith("curricula/"))
    return (
      named(x) &&
      list(
        x.nodes,
        (n) =>
          named(n) &&
          strings(n.path || []) &&
          Array.isArray(n.pages || []) &&
          Number.isInteger(n.count),
      )
    )
  if (path.startsWith("comparisons/"))
    return named(x) && string(x.contrast) && list(x.members, article)
  return path.startsWith("items/") && article(x)
}

const dbName = "grammar:v2:cache"
const small = (path) => ["stats", "version", "curricula"].includes(path)
const bucket = (path) => (/^(search|suggest)\?/.test(path) ? "queries" : "resources")
const limits = { queries: 48, resources: 160 }
let connection
function database() {
  if (!connection)
    connection = new Promise((resolve, reject) => {
      const req = indexedDB.open(dbName, 1)
      req.onupgradeneeded = () => {
        for (const name of Object.keys(limits))
          req.result.createObjectStore(name).createIndex("time", "time")
      }
      req.onsuccess = () => {
        const db = req.result
        db.onversionchange = () => {
          db.close()
          connection = null
        }
        db.onclose = () => {
          connection = null
        }
        resolve(db)
      }
      req.onerror = () => reject(req.error)
    }).catch((e) => {
      connection = null
      throw e
    })
  return connection
}
function transaction(db, names, mode, run) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(names, mode)
    tx.oncomplete = () => resolve(request?.result)
    tx.onabort = () => reject(tx.error)
    const request = run(tx)
  })
}
export function storage(base) {
  const prefix = "cache:" + base
  const memory = new Map(),
    reads = new Map()
  let epoch = 0
  const listeners = new Map()
  function watch(path, listener) {
    if (!listeners.has(path)) listeners.set(path, new Set())
    const set = listeners.get(path)
    set.add(listener)
    return () => {
      set.delete(listener)
      if (!set.size) listeners.delete(path)
    }
  }
  function remember(path, entry) {
    memory.delete(path)
    memory.set(path, entry)
    if (memory.size > 110) memory.delete(memory.keys().next().value)
    return entry
  }
  function peek(path) {
    if (!path) return
    if (memory.has(path)) return memory.get(path)
    if (small(path) || path === "index") {
      const entry = read(prefix + path, null)
      if (valid(path, entry?.body)) return remember(path, entry)
    }
  }
  async function persist(path, entry, stamp) {
    if (small(path)) return write(prefix + path, entry)
    const db = await database()
    if (stamp !== epoch) return
    const name = bucket(path)
    await transaction(db, [name], "readwrite", (tx) => {
      const store = tx.objectStore(name)
      store.put(entry, prefix + path)
      const count = store.count()
      count.onsuccess = () => {
        let excess = count.result - limits[name]
        if (excess <= 0) return
        const cursor = store.index("time").openKeyCursor()
        cursor.onsuccess = () => {
          if (cursor.result && excess > 0) {
            excess--
            store.delete(cursor.result.primaryKey)
            cursor.result.continue()
          }
        }
      }
    })
    if (path === "index") localStorage.removeItem("grammar:v2:" + prefix + path)
  }
  function save(path, entry) {
    entry.time = Date.now()
    remember(path, entry)
    for (const listener of listeners.get(path) || []) listener()
    persist(path, entry, epoch).catch(() => {}) // Quota/private mode: keep RAM usable.
  }
  function hydrate(path) {
    const hit = peek(path)
    if (hit) {
      remember(path, hit)
      if (bucket(path) === "queries" && Date.now() - hit.time > 1000) save(path, hit)
      return Promise.resolve(hit)
    }
    if (small(path)) return Promise.resolve()
    if (reads.has(path)) return reads.get(path)
    const stamp = epoch
    const task = database()
      .then((db) =>
        transaction(db, [bucket(path)], "readonly", (tx) =>
          tx.objectStore(bucket(path)).get(prefix + path),
        ),
      )
      .then((entry) => {
        if (stamp !== epoch) return
        if (memory.has(path)) return memory.get(path)
        if (valid(path, entry?.body) && Number.isFinite(entry.time)) {
          if (bucket(path) === "queries") save(path, entry)
          return remember(path, entry)
        }
      })
      .catch(() => undefined)
      .finally(() => {
        if (stamp === epoch) reads.delete(path)
      })
    reads.set(path, task)
    return task
  }
  function reset() {
    epoch++
    memory.clear()
    reads.clear()
  }
  async function clear() {
    reset()
    let storageError
    try {
      for (let i = localStorage.length - 1; i >= 0; i--) {
        const key = localStorage.key(i)
        if (key?.startsWith(dbName + ":")) localStorage.removeItem(key)
      }
    } catch (error) {
      storageError = error
    }
    if (typeof indexedDB !== "undefined") {
      const db = await database()
      await transaction(db, Object.keys(limits), "readwrite", (tx) => {
        for (const name of Object.keys(limits)) tx.objectStore(name).clear()
      })
    }
    if (storageError) throw storageError
  }
  return { peek, save, hydrate, clear, reset, watch }
}
