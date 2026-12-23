const DB_NAME = "yasashi-kanji-cache";
const DB_VERSION = 1;
const STORE_NAME = "snapshots";
export const YASASHI_CACHE_VERSION = 1;

let dbPromise = null;
const inflight = new Map();
const requestIds = new Map();

function openDb() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    if (!globalThis.indexedDB) {
      reject(new Error("IndexedDB không khả dụng."));
      return;
    }
    const request = globalThis.indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: "key" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  return dbPromise;
}

export async function readYasashiCache(key) {
  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const transaction = db.transaction(STORE_NAME, "readonly");
      const request = transaction.objectStore(STORE_NAME).get(key);
      request.onsuccess = () => resolve(request.result ?? null);
      request.onerror = () => reject(request.error);
    });
  } catch {
    return null;
  }
}

export async function writeYasashiCache(key, value, curriculum = null, selections = null, startedAt = Date.now()) {
  try {
    const db = await openDb();
    await new Promise((resolve, reject) => {
      const transaction = db.transaction(STORE_NAME, "readwrite");
      const store = transaction.objectStore(STORE_NAME);
      const existingRequest = store.get(key);
      existingRequest.onsuccess = () => {
        const existing = existingRequest.result;
        if (existing && existing.timestamp > startedAt) {
          resolve();
          return;
        }
        store.put({
          key,
          value,
          curriculum,
          selections,
          version: YASASHI_CACHE_VERSION,
          timestamp: startedAt,
        });
      };
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
    });
  } catch {
    // Cache is optional; live API data remains usable in memory.
  }
}

export function beginYasashiRequest(key) {
  const id = (requestIds.get(key) || 0) + 1;
  requestIds.set(key, id);
  return id;
}

export function isLatestYasashiRequest(key, id) {
  return requestIds.get(key) === id;
}

export function dedupeYasashiRequest(key, factory) {
  if (inflight.has(key)) return inflight.get(key);
  const promise = Promise.resolve().then(factory).finally(() => inflight.delete(key));
  inflight.set(key, promise);
  return promise;
}

export function yasashiSelectionsKey(selections = []) {
  return selections
    .map(({ chapter, lesson }) => `${chapter}.${lesson}`)
    .sort()
    .join(",");
}
