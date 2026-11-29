const TTL = 30 * 24 * 60 * 60 * 1000;

export function readStored(storage, key, fallback = null) {
  try {
    return JSON.parse(storage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
}

export function writeStored(storage, key, value) {
  try {
    if (value === null) storage.removeItem(key);
    else storage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export const isExpired = (record, now = Date.now()) =>
  !Number.isFinite(Date.parse(record?.startedAt)) || now - Date.parse(record.startedAt) >= TTL;

export function practiceCounts(answers) {
  const known = answers.filter(({ selfAssessment }) => selfAssessment === "known").length;
  return { known, retry: answers.length - known };
}

export function nextUnassessedIndex(ids, answered, after) {
  const later = ids.findIndex((id, index) => index > after && !answered.has(id));
  return later >= 0 ? later : ids.findIndex((id) => !answered.has(id));
}

export function savedPractice(storage, key, now = Date.now()) {
  const current = readStored(storage, key);
  if (current) return current;
  try {
    return Object.keys(storage)
      .filter((name) => name.startsWith("kaiwa.practice.v1:"))
      .map((storageKey) => ({ ...readStored(storage, storageKey), storageKey }))
      .filter((record) => !isExpired(record, now))
      .sort((a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt))[0] ?? null;
  } catch {
    return null;
  }
}
