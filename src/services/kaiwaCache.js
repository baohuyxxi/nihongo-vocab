import api from "./api";
import { readStored, writeStored } from "../pages/Kaiwa/kaiwaState";
const prefix = "kaiwa:content:v2:";
const namespace = prefix + api.defaults.baseURL + ":";
const pending = new Map(),
  memory = new Map();
export function peek(key) {
  if (!key) return;
  if (!memory.has(key)) memory.set(key, readStored(localStorage, namespace + key));
  return memory.get(key);
}
export function refresh(key, load) {
  if (pending.has(key)) return pending.get(key);
  const job = Promise.resolve()
    .then(() => load())
    .then((value) => {
      if (pending.get(key) === job) {
        memory.set(key, value);
        writeStored(localStorage, namespace + key, value);
      }
      return value;
    })
    .finally(() => {
      if (pending.get(key) === job) pending.delete(key);
    });
  pending.set(key, job);
  return job;
}
export function invalidate(key) {
  pending.delete(key);
}
export function clearKaiwaCache() {
  memory.clear();
  pending.clear();
  for (const k of Object.keys(localStorage)) if (k.startsWith(prefix)) localStorage.removeItem(k);
}
