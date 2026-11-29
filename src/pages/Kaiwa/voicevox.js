// Legacy VOICEVOX integration, retained outside the active playback path.
import { requestSpeechEngine, resolveLocalEngineUrl } from "../../tts/localSpeechEngine.js";

const loopbackUrl = "http://127.0.0.1:50021";
const cache = new Map();
const maxEntries = 40;

export function resolveVoicevoxUrl(value, location) {
  return resolveLocalEngineUrl(value, location, loopbackUrl);
}

const engine = resolveVoicevoxUrl(
  import.meta.env?.VITE_VOICEVOX_URL,
  globalThis.location,
) || (import.meta.env ? "" : loopbackUrl);

export const voicevoxUrl = engine;

function endpoint() {
  if (!engine) throw new Error("Chưa cấu hình VITE_VOICEVOX_URL cho môi trường này.");
  let url;
  try {
    url = new URL(engine);
    if (!["http:", "https:"].includes(url.protocol) || url.username || url.password || url.search || url.hash) {
      throw new Error("Invalid engine URL");
    }
  } catch {
    throw new Error("VITE_VOICEVOX_URL phải là địa chỉ HTTP hoặc HTTPS hợp lệ.");
  }
  if (globalThis.location?.protocol === "https:" && url.protocol !== "https:") {
    throw new Error("Trang đang dùng HTTPS. Hãy cấu hình URL VOICEVOX HTTPS hoặc chọn giọng hệ thống.");
  }
  return engine;
}

function request(...args) {
  return requestSpeechEngine(endpoint(), "VOICEVOX", ...args);
}

export async function loadSpeakers(signal) {
  const version = await request("/version", signal, (response) => response.json());
  const speakers = await request("/speakers", signal, (response) => response.json());
  if (typeof version !== "string" || !Array.isArray(speakers)) {
    throw new Error("URL đã cấu hình không trả dữ liệu VOICEVOX hợp lệ.");
  }
  return {
    version,
    speakers: speakers.filter((speaker) => speaker?.speaker_uuid && speaker.name && Array.isArray(speaker.styles)).map((speaker) => ({
      id: speaker.speaker_uuid,
      name: speaker.name,
      styles: speaker.styles.filter((style) =>
        style?.name && (!style.type || style.type === "talk") && Number.isInteger(style.id)),
    })).filter(({ styles }) => styles.length),
  };
}

export async function synthesize(text, speaker, speed, signal) {
  if (signal.aborted) throw new DOMException("Request aborted", "AbortError");
  const key = JSON.stringify([engine, text, speaker, speed]);
  const cached = cache.get(key);
  if (cached) {
    cache.delete(key);
    cache.set(key, cached);
    return cached;
  }

  const queryParams = new URLSearchParams({ text, speaker });
  const query = await request("/audio_query?" + queryParams, signal, (response) => response.json(), { method: "POST" });
  const audio = await request("/synthesis?" + new URLSearchParams({ speaker }), signal, (response) => response.blob(), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...query, speedScale: speed }),
  }, 30000);
  cache.set(key, audio);
  if (cache.size > maxEntries) cache.delete(cache.keys().next().value);
  return audio;
}
